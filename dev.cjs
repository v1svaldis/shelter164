const {auth,accounts,who}=require('./dev-account.cjs')
// Local integration harness only. Production server is main.go.
const fs=require('node:fs'),http=require('node:http'),crypto=require('node:crypto')
const {run,catalog}=require('node:vm').runInNewContext(fs.readFileSync('engine.js','utf8')+';({run,catalog})',{packs:require('./packs.json')})
const rooms=new Map()
const now=()=>Math.floor(Date.now()/1000)
const server=http.createServer((req,res)=>{
 if(req.url==='/account')return auth(req,res,catalog,rooms,wss)
 if(req.url.startsWith('/avatar/')){const u=[...accounts.values()].find(x=>x.photo===req.url.slice(8));res.setHeader('Content-Type','image/jpeg');res.end(u?.picture);return}
 const path=req.url.split('?')[0],file={'/sw.js':'sw.js','/icon-180.png':'icon-180.png','/icon-192.png':'icon-192.png','/icon-512.png':'icon-512.png','/':'index.html','/scenarios.js':'scenarios.js','/update.css':'update.css','/qr.js':'qr.js','/cap.webp':'cap.webp','/scenes.webp':'scenes.webp','/station.css':'station.css','/logo.webp':'logo.webp','/blue.css':'blue.css','/art.webp':'art.webp','/game.css':'game.css','/vue.js':'vue.js','/client.js':'client.js','/style.css':'style.css','/manifest.webmanifest':'manifest.webmanifest','/icon.svg':'icon.svg'}[path]
 if(!file){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type',({'png':'image/png','webp':'image/webp','html':'text/html','js':'text/javascript','css':'text/css','webmanifest':'application/manifest+json','svg':'image/svg+xml'})[file.split('.')[1]]+'; charset=utf-8')
 res.end(fs.readFileSync('web/'+file))
})
const wss=new (require('ws').WebSocketServer)({server,path:'/ws',maxPayload:4096,verifyClient:({origin,req})=>!origin||origin==='http://'+req.headers.host})
function read(code){return rooms.get(code)||''}
function send(ws,data){if(ws.readyState===1)ws.send(data)}
function save(code,s){
 const game=JSON.parse(s)
 if(game.phase==='end'&&JSON.parse(read(code)||'{}').phase!=='end')for(const p of game.players){
 const u=[...accounts.values()].find(x=>x.key===p.key)
 if(!u)continue
 const out=Number(!!p.out),r=game.results[out]
 u.history.unshift([now(),now()-game.started,game.anti?'Антибункер':'Классика',game.pack,r.won,r.score,!!out]);u.games++;u.outside+=out;u.wins+=Number(r.won);u.total+=r.score
 }
 rooms.set(code,s)
 for(const c of wss.clients)if(c.code===code)send(c,run(s,c.key,'{"op":"view"}',now(),code))
}
wss.on('connection',(ws,req)=>ws.on('message',buf=>{
 try{
 let a=JSON.parse(buf),code=a.op==='create'?String(crypto.randomInt(100000,1000000)):a.code
 if(!/^[a-f0-9]{64}$/.test(a.key)||!/^\d{6}$/.test(code)||a.op==='tick')throw Error()
 const user=who(req)
 if(user){a.key=user.key;a.name=user.nick;a.avatar=user.avatar;a.photo=user.photo}
 let s=run(read(code),a.key,JSON.stringify(a),now(),code)
 if(JSON.parse(s).error)return send(ws,s)
 ws.key=a.key;ws.code=code
 if(a.op==='view')send(ws,s);else save(code,s)
 }catch{send(ws,'{"error":"Неверный запрос"}')}
}))
setInterval(()=>{
 for(const [code,state] of rooms){
 let s=run(state,'','{"op":"tick"}',now(),code);if(s)save(code,s)
 }
},1000)
server.listen(Number(process.env.PORT||8164),'127.0.0.1',()=>console.log("http://127.0.0.1:"+server.address().port))
