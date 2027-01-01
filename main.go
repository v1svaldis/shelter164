package main

import (
 "context"
 "crypto/rand"
 "crypto/sha256"
 "encoding/hex"
 "database/sql"
 "embed"
 "encoding/json"
 "io/fs"
 "log"
 "math/big"
 "net/http"
 "os"
 "regexp"
 "sync"
 "time"

 "github.com/dop251/goja"
 "github.com/gorilla/websocket"
 _ "github.com/lib/pq"
)

//go:embed packs.json
var packData string
//go:embed engine.js
var rules string
//go:embed web/*
var files embed.FS

type client struct {
 conn *websocket.Conn
 key,code,token string
 out chan string
}
var clients=map[*client]bool{}
var mu sync.Mutex
var db *sql.DB
var run func(string,string,string,int64,string) string
var codeRE=regexp.MustCompile("^[0-9]{6}$")
var tokenRE=regexp.MustCompile("^[a-f0-9]{64}$")
var upgrader=websocket.Upgrader{CheckOrigin:func(r *http.Request) bool{
 origin:=r.Header.Get("Origin")
 return origin=="https://"+r.Host || origin=="http://"+r.Host
}}
func (c *client) send(s string){
 select{case c.out<-s:default:c.conn.Close()}
}
func save(code,s string,now int64)bool{
 err:=persist(code,s,now)
 if err!=nil{log.Print(err);return false}
 if gojaEnd(s)==0{go narrate(code,s)}
 for c:=range clients{if c.code==code{c.send(run(s,c.key,`{"op":"view"}`,now,code))}}
 return true
}
func gojaEnd(s string)int64{
 var x struct{Ends int64}
 json.Unmarshal([]byte(s),&x)
 return x.Ends
}
func handle(c *client,b []byte){
 var a struct{Op,Code,Key string}
 if json.Unmarshal(b,&a)!=nil||!tokenRE.MatchString(a.Key)||a.Op=="tick"{return}
 // Match the exact JSON names used by the embedded engine.
 var fields map[string]any
 if json.Unmarshal(b,&fields)!=nil||fields["op"]!=a.Op||fields["key"]!=a.Key||fields["op"]=="tick"{return}
 digest:=sha256.Sum256([]byte(a.Key));a.Key=hex.EncodeToString(digest[:])
 mu.Lock();defer mu.Unlock()
 if c.token!=""{
 p:=current(c.token);if p==nil{c.send(`{"error":"Сессия истекла, войдите снова"}`);return}
 a.Key="user:"+p.ID;fields["name"]=p.Nick;fields["avatar"]=p.Avatar;fields["photo"]=p.Photo;b,_=json.Marshal(fields)
 }
 now:=time.Now().Unix()
 if a.Op=="create"{
 n,err:=rand.Int(rand.Reader,big.NewInt(900000));if err!=nil{return}
 a.Code=n.Add(n,big.NewInt(100000)).String()
 }
 if !codeRE.MatchString(a.Code){c.send(`{"error":"Проверьте код"}`);return}
 var raw string
 err:=db.QueryRow("SELECT state FROM rooms WHERE code=$1",a.Code).Scan(&raw)
 if err!=nil&&err!=sql.ErrNoRows{return}
 s:=run(raw,a.Key,string(b),now,a.Code)
 var msg struct{Error string}
 if json.Unmarshal([]byte(s),&msg)!=nil{return}
 if msg.Error!=""{c.send(s);return}
 c.key=a.Key;c.code=a.Code
 if a.Op=="view"{c.send(s);return}
 if !save(a.Code,s,now){c.send(`{"error":"Ошибка сохранения"}`)}
}
func socket(w http.ResponseWriter,r *http.Request){
 conn,err:=upgrader.Upgrade(w,r,nil);if err!=nil{return}
 c:=&client{token:cookieID(r),conn:conn,out:make(chan string,8)}
 mu.Lock()
 if len(clients)>=96{mu.Unlock();conn.Close();return}
 clients[c]=true;mu.Unlock()
 defer func(){mu.Lock();delete(clients,c);close(c.out);mu.Unlock();conn.Close()}()
 go func(){
 defer conn.Close()
 t:=time.NewTicker(25*time.Second);defer t.Stop()
 for{select{
 case s,ok:=<-c.out:
 if !ok{return}
 conn.SetWriteDeadline(time.Now().Add(4*time.Second))
 if conn.WriteMessage(websocket.TextMessage,[]byte(s))!=nil{return}
 case <-t.C:if conn.WriteControl(websocket.PingMessage,nil,time.Now().Add(4*time.Second))!=nil{return}
 }}
 }()
 conn.SetReadLimit(4096)
 refresh:=func(string)error{return conn.SetReadDeadline(time.Now().Add(70*time.Second))}
 refresh("");conn.SetPongHandler(refresh)
 for{_,b,err:=conn.ReadMessage();if err!=nil{return};handle(c,b);time.Sleep(80*time.Millisecond)}
}
func tick(now int64){
 mu.Lock();defer mu.Unlock()
 rows,err:=db.Query("SELECT code,state FROM rooms WHERE ends BETWEEN 1 AND $1 LIMIT 32",now)
 if err!=nil{return}
 due:=map[string]string{}
 for rows.Next(){var code,s string;if rows.Scan(&code,&s)==nil{due[code]=s}}
 rows.Close()
 for code,s:=range due{
 next:=run(s,"",`{"op":"tick"}`,now,code)
 if next!=""{save(code,next,now)}
 }
 if now%3600==0{db.Exec("DELETE FROM sessions WHERE expires<$1",now);db.Exec("DELETE FROM rooms WHERE updated < $1",now-86400*7)}
}
func main(){
 if len(os.Args)==2 && os.Args[1]=="healthcheck" {
  c:=http.Client{Timeout:3*time.Second}
  res,err:=c.Get("http://127.0.0.1:8164/healthz")
  if err!=nil{os.Exit(1)}
  res.Body.Close()
  if res.StatusCode!=http.StatusNoContent{os.Exit(1)}
  return
 }
 vm:=goja.New()
 if _,err:=vm.RunString("const packs="+packData+";"+rules);err!=nil{log.Fatal(err)}
 if err:=vm.ExportTo(vm.Get("run"),&run);err!=nil{log.Fatal(err)}
 path:=os.Getenv("DATABASE_URL")
 var err error
 db,err=sql.Open("postgres",path);if err!=nil{log.Fatal(err)}
 db.SetMaxOpenConns(3);db.SetMaxIdleConns(1)
 if _,err=db.Exec("CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY,state TEXT,updated BIGINT,ends BIGINT);CREATE INDEX IF NOT EXISTS deadlines ON rooms(ends)");err!=nil{log.Fatal(err)}

 root,_:=fs.Sub(files,"web")
 http.Handle("/",http.FileServer(http.FS(root)))
 if _,err=db.Exec(accountDDL);err!=nil{log.Fatal(err)}
 if _,err=db.Exec("CREATE TABLE IF NOT EXISTS finale(id int PRIMARY KEY, settings text NOT NULL)");err!=nil{log.Fatal(err)}
 if err:=vm.ExportTo(vm.Get("catalog"),&catalog);err!=nil{log.Fatal(err)}
 rows,e:=db.Query("SELECT pack,section,data FROM catalog164");if e!=nil{log.Fatal(e)}
 for rows.Next(){var a,b,c string;if err:=rows.Scan(&a,&b,&c);err!=nil{log.Fatal(err)};catalog(a,b,c)}
 if rows.Err()!=nil{log.Fatal(rows.Err())};rows.Close()
 go func(){for t:=range time.Tick(time.Second){tick(t.Unix())}}()
 http.HandleFunc("/scenarios.js",func(w http.ResponseWriter,r *http.Request){
 w.Header().Set("Content-Type","text/javascript; charset=utf-8")
 w.Header().Set("Cache-Control","no-cache")
 var updates=map[string][]string{}
 rows,e:=db.Query("SELECT pack,data FROM catalog164 WHERE section IN ('apocalypseNames','disasters') ORDER BY section")
 if e==nil{defer rows.Close();for rows.Next(){var pack,raw string;var cards []struct{A string};if rows.Scan(&pack,&raw)==nil&&json.Unmarshal([]byte(raw),&cards)==nil{updates[pack]=nil;for _,c:=range cards{updates[pack]=append(updates[pack],c.A)}}}}
 original,_:=files.ReadFile("web/scenarios.js")
 w.Write(original);w.Write([]byte(";Object.assign(window.scenarios,"));data,_:=json.Marshal(updates);w.Write(data);w.Write([]byte(");"))
 })
 http.HandleFunc("/avatar/",avatarFile)
 http.HandleFunc("/ai",aiControl)
 http.HandleFunc("/account",account)
 http.HandleFunc("/healthz",func(w http.ResponseWriter,r *http.Request){
  ctx,cancel:=context.WithTimeout(r.Context(),2*time.Second)
  defer cancel()
  w.Header().Set("Cache-Control","no-store")
  if db.PingContext(ctx)!=nil{w.WriteHeader(http.StatusServiceUnavailable);return}
  w.WriteHeader(http.StatusNoContent)
 })
 http.HandleFunc("/ws",socket)
 log.Fatal((&http.Server{Addr:":8164",ReadHeaderTimeout:5*time.Second}).ListenAndServe())
}
