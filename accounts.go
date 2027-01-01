package main

import (
 "crypto/rand"
 "crypto/subtle"
 "runtime"
 "crypto/sha256"
 "encoding/hex"
 "encoding/json"
 "net/http"
 "os"
 "strings"
 "sync"
 "time"
 "unicode/utf8"
 "golang.org/x/crypto/bcrypt"
)

const accountDDL=`
CREATE TABLE IF NOT EXISTS accounts(
 id text PRIMARY KEY, login text UNIQUE NOT NULL, password_hash text NOT NULL,
 nick text NOT NULL, avatar integer NOT NULL,
 games integer NOT NULL DEFAULT 0, wins integer NOT NULL DEFAULT 0,
 outside integer NOT NULL DEFAULT 0, total integer NOT NULL DEFAULT 0);
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS banned boolean NOT NULL DEFAULT false;
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS is_admin boolean NOT NULL DEFAULT false;
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS photo text NOT NULL DEFAULT '';
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS picture bytea;
CREATE TABLE IF NOT EXISTS catalog164(pack text,section text,data text NOT NULL,PRIMARY KEY(pack,section));
CREATE TABLE IF NOT EXISTS sessions(
 token text PRIMARY KEY, account text REFERENCES accounts(id) ON DELETE CASCADE,
 expires bigint NOT NULL);
CREATE TABLE IF NOT EXISTS history164(
 account text REFERENCES accounts(id) ON DELETE CASCADE,finished bigint, duration bigint, mode text, pack text, won boolean, score integer, outside boolean);
CREATE INDEX IF NOT EXISTS history_owner ON history164(account,finished DESC);
CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires);`

type profile struct {
 Banned bool `json:"banned"`
 Admin bool `json:"admin"`
 Photo string `json:"photo"`
 ID string `json:"-"`
 Login string `json:"login"`
 Nick string `json:"nick"`
 Avatar int `json:"avatar"`
 Games int `json:"games"`
 Wins int `json:"wins"`
 Outside int `json:"outside"`
 Total int `json:"total"`
}
func randomID()string{
 var b [32]byte
 rand.Read(b[:])
 return hex.EncodeToString(b[:])
}
func tokenHash(token string)string{
 digest:=sha256.Sum256([]byte(token))
 return hex.EncodeToString(digest[:])
}
func current(token string)*profile{
 if token==""{return nil}
 var p profile
 err:=db.QueryRow("SELECT is_admin,photo,id,login,nick,avatar,games,wins,outside,total FROM accounts JOIN sessions ON account=id WHERE token=$1 AND expires>$2 AND NOT banned",token,time.Now().Unix()).Scan(&p.Admin,&p.Photo,&p.ID,&p.Login,&p.Nick,&p.Avatar,&p.Games,&p.Wins,&p.Outside,&p.Total)
 if err!=nil{return nil}
 return &p
}
func cookieID(r *http.Request)string{
 c,err:=r.Cookie("s164")
 if err!=nil{return ""}
 return tokenHash(c.Value)
}

var passwordSlot=make(chan struct{},1)
var attempts struct{sync.Mutex; minute int64; count int}
func allowAttempt()bool{
 attempts.Lock();defer attempts.Unlock()
 m:=time.Now().Unix()/60
 if attempts.minute!=m{attempts.minute=m;attempts.count=0}
 attempts.count++
 return attempts.count<=40
}
func account(w http.ResponseWriter,r *http.Request){
 w.Header().Set("Content-Type","application/json")
 w.Header().Set("Cache-Control","no-store")
 reply:=func(v any){json.NewEncoder(w).Encode(v)}
 fail:=func(s string){reply(map[string]string{"error":s})}
 token:=cookieID(r)
 var a struct{Op,Login,Password,Nick,Website,AdminKey,Code,Photo,Pack,Section,Text,Old,Mode,Story,Shelter string;Avatar,Index,Inside,Outside,Revision int}
 if r.Method!="POST"||!upgrader.CheckOrigin(r)||r.Header.Get("Content-Type")!="application/json"||json.NewDecoder(http.MaxBytesReader(w,r.Body,98304)).Decode(&a)!=nil||a.Website!=""{fail("Неверный запрос");return}
 a.Login=strings.ToLower(strings.TrimSpace(a.Login));a.Nick=strings.TrimSpace(a.Nick)
 if a.Op=="register"||a.Op=="profile"{
 if a.Nick==""||utf8.RuneCountInString(a.Nick)>22||a.Avatar<0||a.Avatar>=16{fail("Проверьте ник и аватар");return}
 }
 cookie:=func(s string,age int){
 http.SetCookie(w,&http.Cookie{Name:"s164",Path:"/",Value:s,MaxAge:age,HttpOnly:true,SameSite:http.SameSiteStrictMode,Secure:r.TLS!=nil||r.Header.Get("X-Forwarded-Proto")=="https"})
 }
 switch a.Op{
 case "admin","ban","unban","toggle","users","userEdit","cards","cardEdit":
 secret:=os.Getenv("ADMIN_KEY")
 p:=current(token)
 if p==nil{fail("Сначала войдите в аккаунт");return}
 if !p.Admin{
 if a.Op!="admin"||len(secret)<24||subtle.ConstantTimeCompare([]byte(secret),[]byte(a.AdminKey))!=1{fail("Проверьте ключ администратора");return}
 if _,err:=db.Exec("UPDATE accounts SET is_admin=true WHERE id=$1",p.ID);err!=nil{fail("Ошибка назначения прав");return}
 }
 if a.Op=="ban"||a.Op=="unban"{
 if a.Login==p.Login||!blockAccount(a.Login,a.Op=="ban"){fail("Нельзя заблокировать администратора или неизвестную учётную запись");return}
 reply(map[string]bool{"ok":true});return
 }
 if a.Op=="userEdit"{
 if a.Nick==""||utf8.RuneCountInString(a.Nick)>22||a.Avatar<0||a.Avatar>=16{fail("Проверьте ник и аватар");return}
 result,e:=db.Exec("UPDATE accounts SET nick=$1,avatar=$2,photo=CASE WHEN $3='' THEN '' ELSE photo END WHERE login=$4",a.Nick,a.Avatar,a.Photo,a.Login)
 if e!=nil{fail("Ошибка сохранения");return};if n,_:=result.RowsAffected();n!=1{fail("Аккаунт не найден");return}
 }
 if a.Op=="users"||a.Op=="userEdit"{
 rows,e:=db.Query("SELECT login,nick,avatar,photo,is_admin,banned,games,wins FROM accounts ORDER BY login")
 if e!=nil{fail("Список недоступен");return};defer rows.Close()
 users:=[]profile{}
 for rows.Next(){var u profile;if rows.Scan(&u.Login,&u.Nick,&u.Avatar,&u.Photo,&u.Admin,&u.Banned,&u.Games,&u.Wins)==nil{users=append(users,u)}}
 reply(map[string]any{"accounts":users});return
 }
 if a.Op=="cards"||a.Op=="cardEdit"{
 mu.Lock();defer mu.Unlock()
 raw:=catalog(a.Pack,a.Section,"")
 if raw==""{fail("Нет такой категории");return}
 if a.Op=="cardEdit"{
 if a.Section=="apocalypseNames"||a.Section=="apocalypseDescriptions"{fail("Откройте раздел «Катастрофы»");return}
 var items []map[string]any
 if json.Unmarshal([]byte(raw),&items)!=nil||strings.TrimSpace(a.Text)==""||utf8.RuneCountInString(a.Text)>4000||a.Index < -1||a.Index>=len(items)||(a.Mode!="all"&&a.Mode!="anti"&&a.Mode!="classic"){fail("Проверьте данные карточки");return}
 if a.Section=="disasters"{
  if a.Index<0||strings.TrimSpace(a.Story)==""||utf8.RuneCountInString(a.Story)>4000||utf8.RuneCountInString(a.Shelter)>500||a.Inside<0||a.Inside>2||a.Outside<0||a.Outside>2{fail("Проверьте описание и навыки");return}
  item:=items[a.Index]
  if item["revision"]!=float64(a.Revision){fail("Катастрофа уже изменена. Обновите список");return}
  item["revision"]=a.Revision+1
  item["story"]=strings.TrimSpace(a.Story)
  item["shelter"]=strings.TrimSpace(a.Shelter)
  item["inside"]=a.Inside
  item["outside"]=a.Outside
 }
 if a.Index<0{a.Index=len(items);items=append(items,map[string]any{"b":0})}else if items[a.Index]["a"]!=a.Old{fail("Запись изменилась. Обновите список");return}
 items[a.Index]["a"]=strings.TrimSpace(a.Text);items[a.Index]["mode"]=a.Mode
 supported:=false
 for _,cat:=range []string{"jobs","hobbies","baggages","healths","backstories","phobias","personalities","sexAge","informations"}{if cat==a.Section{supported=true}}
 if !supported&&a.Mode!="all"{fail("Этот раздел общий");return}
 if supported{
 for _,mode:=range []string{"classic","anti"}{
 ok:=false;for _,it:=range items{if it["mode"]==nil||it["mode"]=="all"||it["mode"]==mode{ok=true;break}}
 if !ok{fail("Оставьте хотя бы одну карту для каждого режима");return}
 }}
 data,_:=json.Marshal(items)
 if _,e:=db.Exec("INSERT INTO catalog164 VALUES($1,$2,$3) ON CONFLICT(pack,section) DO UPDATE SET data=excluded.data",a.Pack,a.Section,string(data));e!=nil{fail("Ошибка сохранения");return}
 raw=catalog(a.Pack,a.Section,string(data))
 }
 reply(map[string]any{"items":json.RawMessage(raw)});return
 }
 if a.Op=="toggle"&&!toggleRoom(a.Code){fail("Комната недоступна");return}
 rows,err:=db.Query(`SELECT code,updated,state::jsonb->>'phase',COALESCE((state::jsonb->>'paused')::int,0),
 (SELECT json_agg(json_build_object('name',player->>'name','login',a.login,'admin',a.is_admin,'banned',a.banned,'out',(player->>'out')::int) ORDER BY idx)
 FROM jsonb_array_elements(state::jsonb->'players') WITH ORDINALITY AS t(player,idx)
 LEFT JOIN accounts a ON 'user:'||a.id=player->>'key')
 FROM rooms ORDER BY (state::jsonb->>'phase'='end'),updated DESC LIMIT 60`)
 if err!=nil{fail("Ошибка чтения комнат");return}
 defer rows.Close()
 list:=[]any{}
 for rows.Next(){var code,phase string;var updated int64;var paused int;var members []byte
 if rows.Scan(&code,&updated,&phase,&paused,&members)==nil{list=append(list,map[string]any{"code":code,"phase":phase,"updated":updated,"members":json.RawMessage(members),"paused":paused})}}
 var users int;db.QueryRow("SELECT count(*) FROM accounts").Scan(&users)
 var mem runtime.MemStats;runtime.ReadMemStats(&mem)
 reply(map[string]any{"rooms":list,"users":users,"heap":mem.Alloc/1048576,"threads":runtime.NumGoroutine(),"memory":containerMemory(),"connections":db.Stats().OpenConnections,"online":connected()});return
 case "me":
 case "logout":
 if _,err:=db.Exec("DELETE FROM sessions WHERE token=$1",token);err!=nil{fail("Не удалось выйти");return}
 cookie("",-1);token=""
 case "profile":
 p:=current(token);if p==nil{fail("Войдите снова");return}
 picture,photo,e:=avatarUpload(a.Photo,p.Photo)
 if e!=nil{fail("Нужен квадратный снимок до 192 пикселей");return}
 if _,err:=db.Exec("UPDATE accounts SET nick=$1,avatar=$2,photo=$3,picture=COALESCE($4,picture) WHERE id=$5",a.Nick,a.Avatar,photo,picture,p.ID);err!=nil{fail("Не удалось сохранить");return}
 case "register","login":
 if !allowAttempt(){fail("Подождите минуту");return}
 if len(a.Login)<3||len(a.Login)>64||utf8.RuneCountInString(a.Password)<8||len(a.Password)>72{fail("Логин от 3 символов, пароль от 8 символов до 72 байт");return}
 select{case passwordSlot<-struct{}{}:defer func(){<-passwordSlot}();default:fail("Сервер занят, повторите вход");return}
 var id,hash string
 if a.Op=="register"{
 h,err:=bcrypt.GenerateFromPassword([]byte(a.Password),bcrypt.DefaultCost)
 if err!=nil{fail("Проверьте пароль");return}
 id=randomID()
 if _,err=db.Exec("INSERT INTO accounts(id,login,password_hash,nick,avatar) VALUES($1,$2,$3,$4,$5)",id,a.Login,string(h),a.Nick,a.Avatar);err!=nil{fail("Не удалось зарегистрировать этот логин");return}
 }else{
 err:=db.QueryRow("SELECT id,password_hash FROM accounts WHERE login=$1 AND NOT banned",a.Login).Scan(&id,&hash)
 if err!=nil||bcrypt.CompareHashAndPassword([]byte(hash),[]byte(a.Password))!=nil{fail("Проверьте логин и пароль");return}
 }
 raw:=randomID();token=tokenHash(raw)
 if _,err:=db.Exec("INSERT INTO sessions VALUES($1,$2,$3)",token,id,time.Now().Unix()+2592000);err!=nil{fail("Ошибка сессии");return}
 cookie(raw,2592000)
 default:fail("Неверный запрос");return
 }
 p:=current(token)
 items:=[]any{}
 if p!=nil{
 rows,err:=db.Query("SELECT finished,duration,mode,pack,won,score,outside FROM history164 WHERE account=$1 ORDER BY finished DESC LIMIT 100",p.ID)
 if err==nil{defer rows.Close();for rows.Next(){
 var t,d int64;var mode,pack string;var won,out bool;var score int
 if rows.Scan(&t,&d,&mode,&pack,&won,&score,&out)==nil{items=append(items,[]any{t,d,mode,pack,won,score,out})}
 }}
 }
 reply(map[string]any{"profile":p,"history":items,"lan":os.Getenv("LAN_IP")})
}

// Persist the final scores in the same transaction as the last room snapshot.
func persist(code,s string,now int64)error{
 tx,err:=db.Begin();if err!=nil{return err};defer tx.Rollback()
 var state struct{Phase,Pack string;Started int64;Anti bool;Players []struct{Key string;Out int};Results []struct{Score int;Won bool}}
 if err=json.Unmarshal([]byte(s),&state);err!=nil{return err}
 if state.Phase=="end"&&len(state.Results)==2{
 var already bool
 if err=tx.QueryRow("SELECT EXISTS(SELECT 1 FROM rooms WHERE code=$1 AND state::jsonb->>'phase'='end')",code).Scan(&already);err!=nil{return err}
 if !already{
 for _,player:=range state.Players{
 if !strings.HasPrefix(player.Key,"user:"){continue}
 out,win:=0,0;if player.Out>0{out=1};result:=state.Results[out];if result.Won{win=1}
 mode:="Классика";if state.Anti{mode="Антибункер"}
 d:=now-state.Started;if state.Started==0{d=0}
 if _,err=tx.Exec("INSERT INTO history164 VALUES($1,$2,$3,$4,$5,$6,$7,$8)",strings.TrimPrefix(player.Key,"user:"),now,d,mode,state.Pack,result.Won,result.Score,out==1);err!=nil{return err}
 if _,err=tx.Exec("UPDATE accounts SET games=games+1,wins=wins+$1,outside=outside+$2,total=total+$3 WHERE id=$4",win,out,result.Score,strings.TrimPrefix(player.Key,"user:"));err!=nil{return err}
 }
 }
 }
 if _,err=tx.Exec("INSERT INTO rooms VALUES($1,$2,$3,$4) ON CONFLICT(code) DO UPDATE SET state=excluded.state,updated=excluded.updated,ends=excluded.ends",code,s,now,gojaEnd(s));err!=nil{return err}
 return tx.Commit()
}

func toggleRoom(code string)bool{
 mu.Lock();defer mu.Unlock()
 var raw string
 if db.QueryRow("SELECT state FROM rooms WHERE code=$1",code).Scan(&raw)!=nil{return false}
 var game struct{Leader int;Players []struct{Key string}}
 if json.Unmarshal([]byte(raw),&game)!=nil||len(game.Players)==0{return false}
 now:=time.Now().Unix()
 next:=run(raw,game.Players[game.Leader].Key,`{"op":"pause"}`,now,code)
 var result struct{Phase string}
 return json.Unmarshal([]byte(next),&result)==nil&&result.Phase!=""&&save(code,next,now)
}