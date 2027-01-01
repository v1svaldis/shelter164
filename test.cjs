const test=require('node:test'),assert=require('node:assert/strict')
const run=require('node:vm').runInNewContext(require('fs').readFileSync('engine.js','utf8')+';run',{packs:require('./packs.json')})
for(let n=3;n<=16;n++)for(const anti of [true,false])test(n+' players, anti '+anti,()=>{
 let raw='',now=100
 function action(op,id=0,data={}){
 const next=run(raw,'secret_'+id,JSON.stringify({op,...data}),now,'123456')
 const g=JSON.parse(next);assert.ok(!g.error,g.error)
 if(op!=='view')raw=next
 return g
 }
 action('create',0,{name:'host',anti,level:n%2?100:0})
 for(let i=1;i<n;i++){action('join',i,{name:'user'+i});action('ready',i)}
 action('deal')
 assert.ok(action('view',1).players[1].cards[0]);assert.ok(action('view',0).players[1].cards.every(c=>c===null))
 const title=action('view').players[0].cards[0].title; assert.match(run(raw,'secret_0','{"op":"edit","id":1,"index":0,"title":"X","power":3,"skill":1}',now,''),/error/)
 action('start');action('next')
 const v=action('view',1)
 assert.equal(v.players[0].cards[0],null)
 assert.ok(!JSON.stringify(v).includes('secret_'))
 assert.match(run(raw,'secret_1','{"op":"next"}',now,''),/error/)
 assert.match(run(raw,'secret_0','{"op":"open","index":2}',now,''),/error/)
 action('pause');now+=500
 assert.equal(run(raw,'','{"op":"tick"}',now,''),'')
 action('pause')
 let g=action('open',0,{index:0})
 assert.equal(action('view',1).players[0].cards[0].title,title)
 let cycles=0
 while(g.phase!=='end'){
 assert.ok(++cycles<140)
 if(g.phase==='vote'){
 let ids=g.players.map((p,i)=>p.out?-1:i).filter(i=>i>=0)
 action('vote',ids[0],{id:ids[1]})
 assert.equal(action('view',ids[1]).players[ids[0]].vote,-1)
 }
 now=g.ends;g=action('tick')
 }
 assert.equal(g.players.filter(p=>!p.out).length,Math.max(2,Math.floor(n/2)))
 assert.equal(g.results.flatMap(r=>r.stories).length,n)
 for(const r of g.results)assert.ok(r.score>=0&&r.score<=100)
})

const packs=require('./packs.json')
function setup(pack='vanilla'){
 let state=''
 function act(op,id=0,extra={}){
 let next=run(state,'p'+id,JSON.stringify({op,...extra}),10,'123456')
 let g=JSON.parse(next)
 if(op!=='view'&&!g.error)state=next
 return g
 }
 act('create',0,{pack,name:'host'})
 for(let i=1;i<3;i++){act('join',i,{name:'guest'+i});act('ready',i)}
 act('deal')
 return {act,edit:fn=>{let s=JSON.parse(state);fn(s);state=JSON.stringify(s)}}
}
for(const id in packs)test('APK '+id,()=>{
 const {act}=setup(id)
 let g=act('view')
 assert.equal(g.players[0].cards.length,9)
 assert.ok(g.players[0].cards.every(c=>c.title&&c.description))
 assert.equal(g.players[1].ability,null)
 assert.ok(packs[id].apocalypseNames.includes(g.world[0]))
 g=act('start')
 for(let j=0;j<40&&g.phase!=='end';j++)g=act('next')
 assert.equal(g.phase,'end')
 assert.ok(act('view').players.every(p=>p.cards.every(Boolean)))
})
test('swap requires two open cards, allows expelled players, never twice',()=>{
 const {act,edit}=setup()
 act('start');act('next')
 edit(g=>{g.players[1].out=2;g.players[1].ability.kind=1;g.players[0].cards[2].open=true})
 assert.equal(act('view').players[1].cards[2],null)
 assert.ok(act('ability',1,{target:0}).error)
 edit(g=>g.players[1].cards[2].open=true)
 let before=act('view').players[1].cards[2]
 act('pause')
 assert.ok(act('ability',1,{target:0}).error)
 act('pause')
 assert.ok(!act('ability',1,{target:0}).error)
 assert.deepEqual(act('view').players[0].cards[2],before)
 assert.ok(act('ability',1,{target:0}).error)
})
test('power windows, target validation and privacy',()=>{
 const {act,edit}=setup()
 edit(g=>{g.players.forEach((p,i)=>p.ability.kind=[4,0,3][i])})
 assert.ok(act('ability',0,{target:1}).error)
 assert.ok(!act('ability',0,{target:0}).error)
 assert.ok(!act('ability',1,{target:2}).error)
 assert.ok(act('view',1).players[2].cards.every(c=>c===null))
 assert.ok(act('ability',2,{target:2}).error)
 edit(g=>{g.phase='last';g.players[2].out=3;Object.assign(g.players[2].cards[3],{power:1,open:true})})
 assert.equal(act('ability',2,{target:2}).players[2].cards[3].power,2)
})

test('two remaining ends immediately, no extra briefing, log or reveal',()=>{
 const {act}=setup()
 let g=act('start')
 assert.equal(g.phase,'brief')
 assert.equal(g.supplies.length,1)
 while(g.phase!=='vote'){g=act('next');assert.ok(g.phase&&!g.error)}
 const opened=g.players.map(p=>p.cards.map(c=>c.open))
 const count=g.supplies.length
 g=act('next')
 assert.equal(g.phase,'end')
 assert.equal(g.ends,0)
 assert.equal(g.supplies.length,count)
 assert.deepEqual(g.players.map(p=>p.cards.map(c=>c.open)),opened)
 assert.ok(act('next').error)
})

test('catalog updates, availability, animal ages',()=>{
 const api=require('node:vm').runInNewContext(require('fs').readFileSync('engine.js','utf8')+';({catalog,eligible})',{packs:JSON.parse(require('fs').readFileSync('packs.json','utf8'))})
 for(const pack of Object.keys(packs)){
 let list=JSON.parse(api.catalog(pack,'sexAge',''))
 for(const animal of ['Бобр','Гусь'])assert.ok(list.filter(c=>c.a.startsWith(animal+' /')).length>=6)
 }
 for(const pack of ['vanilla','local']){
 const cards=[{a:'Тест',mode:'classic'},{a:'Тест 2',mode:'anti'}]
 api.catalog(pack,'jobs',JSON.stringify(cards))
 let result=JSON.parse(api.catalog(pack,'jobs',''))
 assert.equal(api.eligible(result,{anti:true})[0].a,'Тест 2')
 assert.equal(api.eligible(result,{anti:false})[0].a,'Тест')
 }
})

test('shelter events follow the scenario and rotate active participants',()=>{
 const brief=require('node:vm').runInNewContext(require('fs').readFileSync('engine.js','utf8')+';briefing')
 for(const pack of ['local','stoneage','siege','western','wizardry','deepspace']){
 const g={pack,world:['Полярная ночь'],log:[],players:[{name:'A'},{name:'B'},{name:'C',out:1},{name:'D',blocked:true}]}
 for(let i=0;i<5;i++)brief(g,100)
 assert.equal(new Set(g.supplies.map(x=>x[1])).size,5)
 assert.notEqual(g.supplies[0][3],g.supplies[1][3])
 for(const x of g.supplies){
 assert.match(x[3],/^[AB]$/)
 assert.match(x[2],/согреться/)
 if(['stoneage','siege','western','wizardry'].includes(pack))assert.doesNotMatch(x[2],/ЕГЭ|чайник|макароны|школе/)
 }
 }
})

test('host controls a synchronized pre-vote, including consecutive votes',()=>{
 const state={phase:'talk',round:5,ends:120,players:['a','b','c','d','e'].map(key=>({key,name:key,out:0,vote:-1})),seats:2,log:[]}
 const act=(g,op,key='a',args={},now=100)=>JSON.parse(run(JSON.stringify(g),key,JSON.stringify({op,...args}),now,'123456'))
 assert.ok(act(state,'elya','b',{enabled:true}).error)
 assert.equal(act(state,'next').phase,'vote')
 const start=act(act(state,'elya','a',{enabled:true}),'next')
 assert.equal(start.phase,'preVote')
 assert.equal(start.ends,104)
 assert.equal(act(start,'view','b').voteLine,act(start,'view','a').voteLine)
 assert.ok(act(start,'vote','b',{id:1}).error)
 const vote=act(start,'tick','',{},104)
 assert.equal(vote.phase,'vote');assert.equal(vote.ends,164)
 assert.equal(act(vote,'next').phase,'preVote')
 assert.equal(act(act(vote,'elya','a',{enabled:false}),'next').phase,'vote')
})
test('editing disasters affects only new rooms, including the local pack',()=>{
 const api=require('node:vm').runInNewContext(require('fs').readFileSync('engine.js','utf8')+';({run,catalog})',{packs:JSON.parse(JSON.stringify(require('./packs.json')))})
 for(const pack of ['local',...Object.keys(require('./packs.json'))]){
 const create=()=>JSON.parse(api.run('','a',JSON.stringify({op:'create',pack,scenario:0,name:'a'}),100,'123456'))
 const room=create()
 const items=JSON.parse(api.catalog(pack,'disasters',''))
 assert.equal(items[0].a,room.world[0])
 assert.equal(items[0].story,room.world[1])
 Object.assign(items[0],{a:'Тест',story:'История',shelter:'Станция',inside:2,outside:1})
 api.catalog(pack,'disasters',JSON.stringify(items))
 assert.deepEqual(create().world,['Тест','История','Станция',2,1])
 assert.notEqual(room.world[0],'Тест')
 }
})
