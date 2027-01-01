// Isolated loopback test harness only, all records expire at process exit.
const crypto=require('node:crypto')
const accounts=new Map(),tokens=new Map()
const cookie=req=>(req.headers.cookie||'').match(/(?:^|; )s164=([a-f0-9]+)/)?.[1]
const who=req=>tokens.get(cookie(req))
async function auth(req,res,catalog,rooms,wss){
 const send=data=>res.end(JSON.stringify(data))
 try{
 if(req.headers.origin!=='http://'+req.headers.host)throw Error()
 let raw=''
 for await(const buf of req){raw+=buf;if(raw.length>98304)throw Error()}
 const a=JSON.parse(raw),login=a.login.toLowerCase(),nick=a.nick.trim()
 let u=who(req)
 if(['register','login'].includes(a.op)){
 if(a.website||a.password.length<8||login.length<3)throw Error()
 if(a.op==='register'){
 if(accounts.has(login))throw Error()
 const salt=crypto.randomBytes(16)
 accounts.set(login,{login,nick,avatar:a.avatar,key:'user:'+crypto.randomUUID(),salt,hash:crypto.scryptSync(a.password,salt,32),history:[],games:0,outside:0,wins:0,total:0})
 }
 u=accounts.get(login)
 if(!u||u.banned||!crypto.timingSafeEqual(u.hash,crypto.scryptSync(a.password,u.salt,32)))throw Error()
 const t=crypto.randomBytes(32).toString('hex')
 tokens.set(t,u);res.setHeader('Set-Cookie','s164='+t+'; HttpOnly; SameSite=Strict; Path=/')
 }else if(a.op==='logout'){tokens.delete(cookie(req));u=null}
 else if(a.op==='profile'){if(!nick)throw Error();u.nick=nick;u.avatar=a.avatar;if(a.photo?.startsWith('data:image/jpeg;base64,')){u.picture=Buffer.from(a.photo.split(',')[1],'base64');u.photo=crypto.createHash('sha256').update(u.picture).digest('hex')}else if(!a.photo)u.photo=''}
 const {salt,hash,key,picture,...profile}=u||{}
 if(a.op==='admin'&&u&&process.env.ADMIN_KEY&&process.env.ADMIN_KEY===a.adminKey)u.admin=true
 if(u?.admin){
 if(['ban','unban'].includes(a.op)){
 const target=accounts.get(login);if(!target||target.admin)throw Error()
 target.banned=a.op==='ban'
 if(target.banned){
 for(let [t,v] of tokens)if(target===v)tokens.delete(t)
 for(let c of wss.clients)if(c.key===target.key)c.close()
 }
 return send({ok:true})
 }
 if(a.op==='admin')return send({rooms:[...rooms.values()].map(s=>{
 const g=JSON.parse(s);return {phase:g.phase,code:g.code,paused:g.paused,members:g.players.map(p=>{
 const a=[...accounts.values()].find(x=>x.key===p.key)
 return {name:p.name,login:a?.login,out:p.out,admin:a?.admin,banned:a?.banned}
 })}}),users:accounts.size,heap:0,connections:0,online:0})
 if(a.op==='userEdit')Object.assign(accounts.get(login),{nick,avatar:a.avatar,photo:a.photo})
 if(['userEdit','users'].includes(a.op))return send({accounts:[...accounts.values()].map(({nick,login,avatar,photo,admin,banned,games,wins})=>({nick,login,avatar,photo,admin,banned,games,wins}))})
 if(['cards','cardEdit'].includes(a.op)){
 const items=JSON.parse(catalog(a.pack,a.section,''))
 if(a.op==='cardEdit'){let i=a.index<0?items.length:a.index;if(a.section==='disasters'){
 if(i<0||!items[i]||items[i].revision!==a.revision||!a.story.trim())throw Error()
 Object.assign(items[i],{inside:a.inside,outside:a.outside,shelter:a.shelter,story:a.story,revision:a.revision+1})
 }
 items[i]={...items[i],a:a.text,mode:a.mode};catalog(a.pack,a.section,JSON.stringify(items))}
 return send({items})}
 }
 send({history:u?.history||[],profile:u?profile:null,lan:process.env.LAN_IP||''})
 }catch{send({error:'Проверьте данные'})}
}
module.exports={auth,accounts,who}
