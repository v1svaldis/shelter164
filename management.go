package main
import (
 "bytes"
 "encoding/json"
 "time"
 "encoding/base64"
 "errors"
 "image/jpeg"
 "net/http"
 "os"
 "strconv"
 "strings"
)
var catalog func(string,string,string)string
func connected()int{mu.Lock();defer mu.Unlock();return len(clients)}
func containerMemory()int64{
 b,_:=os.ReadFile("/sys/fs/cgroup/memory.current")
 n,_:=strconv.ParseInt(strings.TrimSpace(string(b)),10,64)
 return n>>20
}
func avatarUpload(input,old string)([]byte,string,error){
 if input==""||input==old{return nil,input,nil}
 invalid:=errors.New("invalid image")
 b,e:=base64.StdEncoding.DecodeString(strings.TrimPrefix(input,"data:image/jpeg;base64,"))
 if e!=nil||len(b)>65536{return nil,"",invalid}
 c,e:=jpeg.DecodeConfig(bytes.NewReader(b))
 if e!=nil||c.Width!=c.Height||c.Width>192{return nil,"",invalid}
 img,e:=jpeg.Decode(bytes.NewReader(b));if e!=nil{return nil,"",invalid}
 var out bytes.Buffer
 if e=jpeg.Encode(&out,img,&jpeg.Options{Quality:86});e!=nil{return nil,"",e}
 return out.Bytes(),tokenHash(out.String()),nil
}
func avatarFile(w http.ResponseWriter,r *http.Request){
 id:=strings.TrimPrefix(r.URL.Path,"/avatar/")
 var b []byte
 if !tokenRE.MatchString(id)||db.QueryRow("SELECT picture FROM accounts WHERE photo=$1 LIMIT 1",id).Scan(&b)!=nil{http.NotFound(w,r);return}
 w.Header().Set("Content-Type","image/jpeg")
 w.Header().Set("Cache-Control","private, max-age=86400")
 w.Write(b)
}

func blockAccount(login string,ban bool)bool{
 mu.Lock();defer mu.Unlock()
 tx,err:=db.Begin();if err!=nil{return false};defer tx.Rollback()
 var id string
 if tx.QueryRow("UPDATE accounts SET banned=$1 WHERE login=$2 AND NOT is_admin RETURNING id",ban,login).Scan(&id)!=nil{return false}
 if !ban{return tx.Commit()==nil}
 if _,err=tx.Exec("DELETE FROM sessions WHERE account=$1",id);err!=nil{return false}
 key:="user:"+id
 rows,err:=tx.Query("SELECT code,state FROM rooms WHERE state::jsonb->>'phase'<>'end' AND state::jsonb->'players' @> jsonb_build_array(jsonb_build_object('key',$1::text))",key)
 if err!=nil{return false}
 changed:=map[string]string{}
 for rows.Next(){
 var code,raw string
 if rows.Scan(&code,&raw)!=nil{rows.Close();return false}
 var g map[string]any
 if json.Unmarshal([]byte(raw),&g)!=nil{rows.Close();return false}
 players:=g["players"].([]any)
 leader:=0;if n,ok:=g["leader"].(float64);ok{leader=int(n)}
 for i,x:=range players{
 player:=x.(map[string]any)
 if player["key"]!=key{continue}
 if g["phase"]=="lobby"{players=append(players[:i],players[i+1:]...);g["players"]=players;leader=0
 }else{
 player["blocked"]=true
 if i==leader{for j,y:=range players{if y.(map[string]any)["blocked"]!=true{leader=j;break}}}
 }
 break
 }
 if len(players)==0{changed[code]="";continue}
 g["leader"]=leader
 data,e:=json.Marshal(g);if e!=nil{rows.Close();return false};changed[code]=string(data)
 }
 rows.Close();if rows.Err()!=nil{return false}
 for code,s:=range changed{
 if s==""{_,err=tx.Exec("DELETE FROM rooms WHERE code=$1",code)}else{_,err=tx.Exec("UPDATE rooms SET state=$1 WHERE code=$2",s,code)}
 if err!=nil{return false}
 }
 if tx.Commit()!=nil{return false}
 for c:=range clients{
 if c.key==key{c.conn.Close();continue}
 if s:=changed[c.code];s!=""{c.send(run(s,c.key,`{"op":"view"}`,time.Now().Unix(),c.code))}
 }
 return true
}
