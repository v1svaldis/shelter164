// Pure server rules. Persist only the returned JSON, never send it to a client.
const categories = ['Профессия','Увлечение','Багаж','Здоровье','Факт']
const decks = [
 ['Энергетик','Фельдшер','Гидролог','Сварщик','Агроном','Картограф','Техник связи','Психолог','Химик','Механик','Спасатель','Геолог','Врач','Строитель','Биолог','Повар'],
 ['Кондитерское дело','Ремонт часов','Пешие походы','Пчеловодство','Туризм','Радиоспорт','Скалолазание','Столярное дело'],
 ['Аптечка','Мультиметр','Палатка','Фильтр воды','Набор ключей','Компас','Перевязочный набор','Фонарь','Спальный мешок'],
 ['Разбирается в протезах','Ночное зрение','Знает первую помощь','Выносливость','Лечит ожоги','Умеет чинить слуховые аппараты'],
 ['Обустроил зимовку','Стажировка в госпитале','Починил лифт','Жил без электричества','Прошёл курсы медбрата','Обслуживал насосы']
]
const odd = [
 ['Мастер по ремонту граблей','Врач кукольного театра','Проводник по барам','Инженер самогонного аппарата','Диетолог вампиров','Контрабандист тапочек','Настройщик вибраторов','Патологоанатом на удалёнке','Гид по кладбищу','Слесарь стриптиз-клуба','Нарколог у барной стойки','Искатель вчерашних носков','Электрик в сауне','Проктолог для манекенов','Следопыт по запаху перегара','Ремонтник вечных двигателей'],
 ['Лечит похмелье рассолом','Разбирает чужие тостеры','Бегает от алиментов'],
 ['Пластырь для разбитых сердец','Ключ от несуществующей двери','Надувная женщина вместо плота'],
 ['Слышит искру в розетке','Бегает во сне','Иммунитет к стыду'],
 ['Пережил три корпоратива в тайге','Откачал тамаду','Подключил биде к Wi-Fi']
]
const worlds=[
 ['Красный прилив','Токсичный туман накрыл город на 90 суток. Внутри нужен исправный фильтр, снаружи — маршрут к чистому воздуху.','Станция очистки • 90 суток',0,2],
 ['Полярная ночь','Мороз продержится 120 суток. Внутри важнее лечение обморожений, снаружи — ремонт обогревателей.','Подземная клиника • 120 суток',1,0]]
const skills=['Техника','Медицина','Разведка']
const descriptions=[
 ['Обслуживает подстанции и возвращает свет в жилой блок.','Останавливает кровотечения и проводит сортировку раненых.','Ищет источники воды и оценивает риск затопления.','Заделывает трещины в переборках.','Выращивает зелень в условиях дефицита света.','Наносит на карту безопасные выходы.','Восстанавливает связь с внешними постами.','Помогает группе справляться с паникой.','Проверяет пробы воздуха на токсины.','Перебирает двигатели и насосы.','Эвакуирует раненых из завалов.','Находит устойчивые участки грунта.','Ставит диагноз и назначает лечение.','Укрепляет стены и аварийные выходы.','Распознаёт опасные организмы в воде.','Распределяет скудные продукты на всю смену.'],
 ['Может превратить сухпаёк в съедобный десерт.','Умеет работать с мелкими деталями.','Помнит, как идти по азимуту.','Знает, как обращаться с пчёлами и добыть воск.','Организует лагерь до наступления темноты.','Ловит слабые сигналы дальних станций.','Страхует напарников на отвесном спуске.','Собирает ящики и чинит нары.'],
 ['Стерильные салфетки и запас медикаментов.','Поможет найти обрыв в сети питания.','Временное укрытие для ночёвки отряда.','Удаляет взвесь из воды перед кипячением.','Подходит к болтам на старом генераторе.','Укажет север, даже когда отказал навигатор.','Бинты и жгуты на случай травмы.','Освещает тоннель на одной зарядке.','Сохраняет тепло во время ночной вахты.'],
 ['Помогает подогнать протез под владельца.','Замечает движение при слабом свете.','Умеет действовать до прибытия медика.','Может нести груз целый переход.','Умеет наложить повязку на повреждённую кожу.','Заменит контакты в миниатюрной электронике.'],
 ['Знает, сколько топлива уходит за холодную ночь.','Знаком с порядком работы приёмного отделения.','Уже выбирался из заблокированной шахты.','Умеет обходиться без электрических приборов.','Знает правила ухода за лежачими больными.','Может вернуть воду в пересохшие трубы.']]
const strange=[
 ['Чинит то, на что группа наступает снова и снова.','Ещё ни один плюшевый пациент не пожаловался.','Помнит каждый подвал в радиусе трёх кварталов.','Собирает перегонный куб из двух кастрюль.','Работал исключительно в ночную смену.','Проведёт груз через самый строгий досмотр.','Знает всё о маленьких моторах и больших ожиданиях.','Даже вскрытие проводит по видеосвязи.','Знает тихие маршруты без очередей.','Чинит любую трубу под музыку.','Изучает зависимость методом погружения.','Находит пропажу по едва уловимому следу.','Привык работать при высокой влажности.','Практиковался на абсолютно невозмутимых пациентах.','Знает, где отряд ночевал вчера.','Не сдаётся даже перед законами физики.'],
 ['Берегите банку огурцов до утра.','Собирает обратно через раз.','Отличная подготовка к погоне.'],
 ['Лечит душевные раны исключительно на словах.','Есть шанс, что дверь ещё построят.','Плавучесть никто не проверял.'],
 ['Распознаёт неисправность ещё до запаха дыма.','Ночью спальник лучше привязывать.','Спокойно признаётся в самых нелепых ошибках.'],
 ['Умеет вернуться в лагерь без карты и достоинства.','Однажды спас праздник ценой собственного слуха.','Теперь даже сантехника требует пароль.']]
function describe(c,i){
 let n=decks[i].indexOf(c.title)
 return n>=0?descriptions[i][n]:strange[i][odd[i].indexOf(c.title)]||'Личная характеристика участника.'
}
function check(ok,msg='Действие недоступно'){if(!ok)throw Error(msg)}
function pick(a){return a[Math.floor(Math.random()*a.length)]}
function member(name,key,avatar,photo){name=String(name||'').trim();check(name&&name.length<=22,'Ник от 1 до 22 символов');return {name,key,photo:typeof photo==='string'&&/^[a-f0-9]{64}$/.test(photo)?photo:'',avatar:Number.isInteger(avatar)&&avatar>=0&&avatar<16?avatar:0,cards:[],out:0,vote:-1,ready:false}}
function create(code,key,a){
 let w=worldFor(localSet,a.world===1?1:0,'')
 const g={code,pack:typeof a.pack==='string'?a.pack:'local',scenario:a.scenario,elya:a.elya===true,players:[member(a.name,key,a.avatar,a.photo)],phase:'lobby',turn:-1,round:0,ends:0,paused:0,anti:!!a.anti,public:!!a.public,level:[0,25,50,75,100].includes(a.level)?a.level:50,world:w,log:[],seats:0}
 if(apk(g)){contents(g);g.slots=[0,1,2,3,4,5,6,7,8];g.labels=g.slots.map(i=>labels[i])}
 return g
}
function briefing(g,now){
 g.supplies=g.supplies||[]
 const theme=g.world[0].toLowerCase()
 const location=/красный прилив/.test(theme)?'во время смены воздушного фильтра':
 /холод|мороз|поляр|ледник|зима|лёд/.test(theme)?'пока все пытались согреться':
 /потоп|цунами|наводн|прилив/.test(theme)?'пока все спасали припасы от воды':
 /эпидем|вирус|зараз|(?:^| )мор(?: |,|$)|оспа|чума|пандем/.test(theme)?'во время карантина':
 /радиа|ядер|атом/.test(theme)?'после сигнала дозиметра':
 ({deepspace:'пока корабль дрейфовал без связи',stoneage:'у входа в пещеру',western:'на привале',siege:'в осаждённой крепости',wizardry:'после неудачного заклинания',cyberpunk:'при перезагрузке сети',halloween:'сразу после полуночи',anime:'во время эвакуации'})[g.pack]||'на дежурстве'
 const old=['stoneage','siege','wizardry','western'].includes(g.pack)
 const events=[
 [14,'Макароны с дымком','поставил макароны на огонь и ушёл слушать спор о пайках. Теперь ужин можно пилить ножовкой.'],
 [12,'Нож вместо ключа','вскрыл заевший замок складным ножом. За дверью нашлись сухие одеяла.'],
 [10,'Снова первый класс','признался, что пять раз оставался на второй год в начальной школе. Зато план эвакуации нарисовал так, что поняли все.'],
 [13,'Сто баллов','вспомнил, как сдал ЕГЭ по физике на 100 баллов, и собрал антенну из проволоки. В эфире впервые услышали соседей.'],
 [15,'Перепутанные провода','подключил к резервному питанию чайник вместо вентиляции. Чай готов. Воздух закончится раньше сахара.'],
 [14,'Тайный запас','обнаружил под двойным дном ящика вторую порцию еды. Внезапно все вспомнили, что они друзья.'],
 [10,'Карта вверх ногами','провёл отряд по запасному пути и вывел всех обратно к исходной двери.'],
 [12,'Последняя спичка','развёл огонь с одной спички. Впервые за сутки у всех сухие носки.'],
 [10,'Ночная смена','проспал свою смену. К счастью, храп отпугнул незваных гостей.'],
 [14,'Повар от бога','перепутал соль с сахаром. Утром кашей заделали щели в стене.']]
 const specials=[
 [/обезьян|хищник|титан|кайдзю|дракон|звер/,10,'На живца','изобразил брачный крик чудовища. На зов пришло сразу три. Вопрос о ночной разведке снят.'],
 [/мёртв|мертв|нежит|зомби|кладбищ|похорон/,12,'Чужой стук','услышал условный стук и едва не открыл дверь. Пароль помнят даже покойники.'],
 [/вулкан|пепел|пыль|туман|красный прилив/,10,'Чистый воздух','заткнул щели последней чистой рубашкой. Теперь внутри пахнет только носками, зато все дышат.'],
 [/мороз|зима|поляр|лёд|холод/,14,'Обед на льду','отбил кусок замёрзшего супа. Пока искали котелок, успели сыграть им в хоккей.'],
 [/оспа|мор(?: |,|$)|чума|вирус|эпидем/,10,'Первый симптом','чихнул на перекличке. За секунду у него появилась отдельная комната.'],
 [/ядер|радиа|атом/,10,'Горячая точка','нашёл источник треска дозиметра в собственном ботинке. Ботинок выселили единогласно.'],
 [/засух|голод|саранч|урожай|житниц/,14,'Добавка','разделил последнюю лепёшку так тонко, что сквозь ужин видно соседей.'],
 [/блэкаут|сеть|энерг|связь/,15,'Ручная зарядка','приделал к генератору педали. Первым крутить отправили того, кто просил включить музыку.']
 ]
 const matching=specials.filter(e=>e[0].test(theme)&&!g.supplies.some(x=>x[1]===e[2])).map(e=>e.slice(1))
 const pool=events.filter(e=>!g.supplies.some(x=>x[1]===e[1])&&(!old||![0,2,3,4].includes(events.indexOf(e))))
 const priority=/голод|урожай|засух|еда/.test(theme)?14:/ток|блэкаут|энерг|связь|вспышк/.test(theme)?13:/пожар|холод|поляр|ледник|зима/.test(theme)?12:null
 const relevant=pool.filter(x=>x[0]===priority||priority===13&&x[0]===15)
 const scene=pick(matching.length?[...matching,...matching,pick(relevant.length?relevant:pool)]:relevant.length?relevant:pool)
 const prop=({12:'Походный нож',13:'Коротковолновая рация',14:'Запас провизии',15:'Аварийный генератор',10:'Журнал дежурного'})[scene[0]]
 const flavor=({stoneage:'Летопись на стене пещеры',siege:'Запись из осаждённой крепости',western:'Запись шерифа',wizardry:'Запись из гримуара',deepspace:'Бортовой журнал',cyberpunk:'Сообщение из сети',anime:'Дневник отряда',halloween:'Запись с ночного дежурства'})[g.pack]||'Журнал убежища'
 
 const live=g.players.filter(p=>!p.out&&!p.blocked)
 const actor=pick(live.filter(p=>!g.supplies.some(x=>x[3]===p.name)))||pick(live)||pick(g.players.filter(p=>!p.out))
 const text=location[0].toUpperCase()+location.slice(1)+' участник '+scene[2]
 g.supplies.push([scene[0],scene[1],text,actor.name,prop,flavor+' · '+g.world[0]])
 g.log.unshift(actor.name+' · '+scene[1])
 stage(g,'brief',now,20)
}
function deal(g){
 const used=[]
 for(const p of g.players){
 const kind=Math.floor(Math.random()*abilities.length)
 p.ability={kind,...abilities[kind],used:false}
 if(apk(g)){
 p.cards=g.slots.map((_,i)=>draw(g,i,i?[]:used));used.push(p.cards[0].title);continue
 }
 p.cards=decks.map((d,i)=>{
 const funny=Math.random()*100<g.level
 const options=eligible(localSet[types[i]],g)
 const deck=options.filter(c=>!!c.odd===funny).map(c=>c.a)
 if(!deck.some(t=>i||!used.includes(t)))deck.push(...options.map(c=>c.a))
 let title=pick(deck.filter(t=>i||!used.includes(t)))||pick(deck)
 if(!i)used.push(title)
 return {title,skill:(deck.indexOf(title)+[0,1,1,0,2][i])%3,power:1+Math.floor(Math.random()*3),open:false}
 })
 }
 g.phase='setup'
}
function alive(g){return g.players.map((p,i)=>p.out?-1:i).filter(i=>i>=0)}
function stage(g,phase,now,seconds,turn=-1){g.phase=phase;g.turn=turn;g.ends=seconds?now+seconds:0;g.paused=0}
function nextTurn(g,now){
 let i=alive(g).find(i=>i>g.turn)
 if(i==null)stage(g,'talk',now,90)
 else stage(g,'turn',now,45,i)
}
function settle(g){
 if(apk(g))g.epilogue=pick(apk(g).endings);g.results=[false,true].map(out=>{
 let team=g.players.filter(p=>!!p.out===out)
 let main=g.world[out?4:3]
 let parts=skills.map((name,i)=>{
 let points=0
 for(let p of team)for(let c of p.cards)if(c.skill===i)points+=g.anti&&!out?4-c.power:c.power
 let max=i===main?50:25
 return {name,max,points,value:Math.round(max*Math.min(1,points/(team.length*team[0].cards.length)))}
 })
 const score=parts.reduce((s,p)=>s+p.value,0)
 const won=score>=60
 return {out,parts,score,won,stories:team.map(p=>({name:p.name,text:p.cards[0].title+' • '+(out?'С раунда '+p.out+' в отряде. ':'Внутри станции. ')+(won?'Пережил кризис.':'Не смог пережить кризис.')+' '+pick(p.cards.filter(c=>c.open)).title+'.'}))}
 })
}
function progress(g,now){
 let count=alive(g).length
 if(count<=2){stage(g,'end',now,0);settle(g);g.log.unshift('Остались двое. Игра завершена');return}
 let due=Math.ceil((g.players.length-g.seats)*(g.round-1)/4)
 if(g.players.length-count<due){
 for(let p of g.players)p.vote=-1
 if(g.elya){
  g.voteLine=pick(['Кикнем Элю нахуй!!','Эля, иди нахуй!'])
  stage(g,'preVote',now,4)
 }else stage(g,'vote',now,60)
 }else if(g.round===5){stage(g,'last',now,30)}
 else {g.round++;briefing(g,now)}
}
function advance(g,now,index){
 if(g.phase==='preVote'){delete g.voteLine;stage(g,'vote',now,60);return}
 if(g.phase==='brief'){nextTurn(g,now);return}
 if(g.phase==='last'){stage(g,'end',now,0);settle(g);g.log.unshift('Конец игры');return}
 if(g.phase==='turn'){
 let p=g.players[g.turn],c=p.cards[index==null?p.cards.findIndex(c=>!c.open):index]
 check(c&&!c.open&&(g.round!==1||c===p.cards[0]),'Сначала откройте профессию')
 c.open=true;g.log.unshift(p.name+' • '+c.title);nextTurn(g,now)
 }else if(g.phase==='talk')progress(g,now)
 else if(g.phase==='vote'){
 let ids=alive(g),tally=g.players.map(()=>0)
 for(let i of ids){let j=g.players[i].vote;if(j<0)j=i;tally[j]++;if(g.public)g.log.unshift(g.players[i].name+' → '+g.players[j].name)}
 let tied=ids.filter(i=>tally[i]===Math.max(...tally)),p=g.players[pick(tied)]
 p.out=g.round;g.exitText=p.name+pick([' берёт мыло и пиздует наружу!',' — нахуй с пляжа!',' отправляется нюхать свежую радиацию!',' забирает манатки и валит за периметр!']);g.log.unshift('Снаружи • '+p.name+(tied.length>1?' (жребий)':''))
 progress(g,now)
 }else check(false)
}
function change(g,key,a,now){
 let id=g.players.findIndex(p=>p.key===key),p=g.players[id],host=id===(g.leader||0)
 if(a.op==='join'){
 if(p)return
 check(g.phase==='lobby'&&g.players.length<16,'Комната закрыта')
 let q=member(a.name,key,a.avatar,a.photo);check(!g.players.some(p=>p.name.toLowerCase()===q.name.toLowerCase()),'Ник занят')
 g.players.push(q);return
 }
 check(p,'Нет доступа')
 if(a.op==='elya'){
  check(host&&g.phase!=='end'&&typeof a.enabled==='boolean')
  g.elya=a.enabled
  if(!g.elya&&g.phase==='preVote'){
   const paused=g.paused
   advance(g,now)
   if(paused){g.paused=60;g.ends=0}
  }
  return
 }
 if(a.op==='ability'){playAbility(g,p,a);return}
 if(a.op==='ready'){check(g.phase==='lobby');p.ready=!p.ready;return}
 if(a.op==='pack'){
 check(host&&g.phase==='lobby'&&(a.pack==='local'||apk(a))&&typeof a.pack==='string')
 let fresh=create(g.code,p.key,{...a,name:p.name,elya:g.elya,anti:g.anti,public:g.public,level:g.level})
 fresh.players=g.players;fresh.log=g.log
 for(const q of g.players)q.ready=false
 for(const k of Object.keys(g))delete g[k]
 Object.assign(g,fresh);return
 }
 if(a.op==='deal'){check(host&&g.phase==='lobby'&&g.players.length>=3&&g.players.every((q,i)=>i===id||q.ready),'Ждём от 3 игроков и готовность гостей');deal(g);return}
 if(a.op==='start'){check(host&&g.phase==='setup');g.seats=Math.max(2,Math.floor(g.players.length/2));g.started=now;g.log.unshift('Начало игры');g.round=1;briefing(g,now);return}
 if(a.op==='pause'){check(host&&(g.ends||g.paused));if(g.paused){g.ends=now+g.paused;g.paused=0}else{g.paused=Math.max(1,g.ends-now);g.ends=0}g.log.unshift(g.paused?'Ведущий поставил игру на паузу':'Ведущий продолжил игру');return}
 check(g.ends&&!g.paused)
 if(a.op==='next'){check(host);g.log.unshift('Ведущий завершил этап');advance(g,now);return}
 if(a.op==='open'){check(g.phase==='turn'&&id===g.turn&&Number.isInteger(a.index));advance(g,now,a.index);return}
 if(a.op==='vote'){check(g.phase==='vote'&&!p.out&&alive(g).includes(a.id)&&a.id!==id);p.vote=a.id;return}
 check(false)
}
function view(g,key){
 let me=g.players.findIndex(p=>p.key===key); check(me>=0)
 return {...g,food:undefined,bonus:undefined,me,categories:g.labels||categories,skills,log:g.log.slice(0,250),players:g.players.map((p,i)=>({
 ability:me===i||g.phase==='end'?p.ability:null,name:p.name,photo:p.photo,avatar:p.avatar||0,ready:p.ready,out:p.out,vote:i===me?p.vote:-1,cards:p.cards.map((c,j)=>c.open||i===me||g.phase==='end'?{...c,description:g.labels?['Опыт работы до катастрофы.','Навык, приобретённый в свободное время.','Предмет, который вы успели взять с собой.','Состояние на момент эвакуации.','Эпизод из вашего прошлого.','Страх, который придётся преодолеть.','Как вы ведёте себя в группе.','Личные данные персонажа.','Что вы знаете лучше остальных.'][j]:describe(c,j)}:null)
 }))}
}
function run(raw,key,action,now,code){
 try{
 let a=JSON.parse(action),g=raw?JSON.parse(raw):null
 if(a.op==='create'){check(!g);g=create(code,key,a)}
 else{
 check(g,'Комната не найдена')
 if(a.op==='tick'){if(g.ends&&g.ends<=now)advance(g,now);else return ''}
 else if(a.op==='view')return JSON.stringify(view(g,key))
 else {check(!g.ends||g.ends>now,'Этап завершён');change(g,key,a,now)}
 }
 return JSON.stringify(g)
 }catch(e){return JSON.stringify({error:e.message})}
}

const types=['jobs','hobbies','baggages','healths','backstories','phobias','personalities','sexAge','informations']
const labels=['Профессия','Увлечение','Багаж','Здоровье','Факт','Фобия','Характер','Биология','Знания']
const abilities=[
 {name:'Перетасовка',text:'После раздачи и до подсчёта замените случайную характеристику себе или другому игроку. Открытая карта остаётся открытой.'},
 {name:'Обмен багажа',text:'Обменяйтесь багажом с другим игроком. Оба багажа должны быть раскрыты.'},
 {name:'Обмен профессий',text:'Обменяйтесь профессиями с другим игроком после того, как вы оба их открыли.'},
 {name:'Аптечка',text:'В последнем окне перед итогами увеличьте на 1 вклад открытого здоровья выбранного игрока. Максимум силы 3. В Антибункере внутри станции сила уменьшается.'},
 {name:'Новая жизнь',text:'Только до начала первого хода замените случайную личную характеристику.'},
 {name:'Рокировка',text:'Поменяйте местами одну открытую характеристику любых двух разных игроков. Категория должна быть открыта у обоих.'}
]
function apk(g){return typeof packs!=='undefined'&&Object.prototype.hasOwnProperty.call(packs,g.pack)?packs[g.pack]:null}
function disaster(d,i){
 if(d.disasters)return d.disasters[i]
 const w=d===localSet?worlds[i]:[d.apocalypseNames[i],d.apocalypseDescriptions[i],'',i%3,(i+2)%3]
 return {a:w[0],story:w[1],shelter:w[2],inside:w[3],outside:w[4],revision:0}
}
function worldFor(d,i,fallback){
 const c=disaster(d,i)
 return [c.a,c.story,c.shelter||fallback,c.inside,c.outside]
}
function contents(g){
 const d=apk(g)
 if(!d)return
 const i=Number.isInteger(g.scenario)&&d.apocalypseNames[g.scenario]?g.scenario:Math.floor(Math.random()*d.apocalypseNames.length)
 g.world=worldFor(d,i,pick(d.bunkerNames)+' · '+pick(d.bunkerLocations)+' · '+pick(d.bunkerTimesInBunker))
 g.food=pick(d.bunkerFoods);g.bonus=pick(d.bunkerBonusResources)
 g.shelter=[pick(d.bunkerStates),pick(d.bunkerSquares),pick(d.bunkerDescriptions1),pick(d.bunkerDescriptions2),pick(d.bunkerRoomNames)+' — '+pick(d.bunkerRoomStates)].join(' · ')
}
function draw(g,i,banned){
 const d=apk(g),k=g.slots?g.slots[i]:i
 let pool=d?eligible(d[types[k]],g).map(o=>o.a):eligible(localSet[types[k]],g).map(c=>c.a)

 let title=pick(pool.filter(t=>t&&!banned.includes(t)))||pick(pool)
 return {title,skill:Math.floor(Math.random()*3),power:1+Math.floor(Math.random()*3),open:false}
}
function playAbility(g,p,a){
 const b=p.ability,x=g.players[a.target],y=g.players[a.other],i=a.index
 check(b&&!b.used&&!g.paused&&['setup','turn','talk','vote','last'].includes(g.phase),'Способность недоступна')
 check(Number.isInteger(a.target)&&x,'Выберите игрока')
 let detail=x.name
 if(b.kind===0||b.kind===4){
 if(b.kind===4)check(g.phase==='setup'&&x===p,'Только себе до начала игры')
 const j=Math.floor(Math.random()*x.cards.length),old=x.cards[j],fresh=draw(g,j,[old.title])
 fresh.open=old.open;x.cards[j]=fresh
 detail+=' · '+(g.labels||categories)[j]+(fresh.open?' → '+fresh.title:'')
 }else if(b.kind===3){
 const c=x.cards[3]
 check(g.phase==='last'&&c.open,'Только перед итогами и при открытом здоровье')
 const delta=g.anti&&!x.out?-1:1
 check(c.power+delta>=1&&c.power+delta<=3,'Вклад уже максимальный')
 c.power+=delta
 }else{
 const peer=b.kind===5?y:p,j=b.kind===5?i:b.kind===1?2:0
 check(peer&&peer!==x&&Number.isInteger(j)&&j>=0&&j<x.cards.length&&(b.kind!==5||Number.isInteger(a.other)),'Нужны два разных игрока')
 check(x.cards[j].open&&peer.cards[j].open,'Оба игрока должны раскрыть эту категорию')
 const temp=x.cards[j];x.cards[j]=peer.cards[j];peer.cards[j]=temp
 detail+=' ↔ '+peer.name+' · '+(g.labels||categories)[j]
 }
 b.used=true;g.log.unshift(p.name+' · '+b.name+' · '+detail)
}

if(typeof packs!=='undefined'){
 for(const d of Object.values(packs))for(const animal of ['Бобр','Гусь'])for(const age of [19,23,31,42,55,67]){
 d.sexAge.push({a:animal+' / '+age+' '+(age===31?'год':age===23||age===42?'года':'лет'),b:0})
 }
}
function eligible(list,g){
 const pool=list.filter(c=>!c.mode||c.mode==='all'||c.mode===(g.anti?'anti':'classic'))
 return pool.length?pool:list.filter(c=>!c.mode||c.mode==='all')
}
const localSet={}
decks.forEach((list,i)=>{localSet[types[i]]=list.map(a=>({a})).concat(odd[i].map(a=>({a,odd:true})))})
function catalog(pack,section,update){
 const d=pack==='local'?localSet:apk({pack})
 if(d&&section==='disasters'){
  if(update)d.disasters=JSON.parse(update)
  return JSON.stringify((d===localSet?worlds:d.apocalypseNames).map((_,i)=>disaster(d,i)))
 }
 if(!d||!Object.prototype.hasOwnProperty.call(d,section)||!Array.isArray(d[section]))return ''
 if(update){
 const items=JSON.parse(update)
 d[section]=typeof d[section][0]==='string'?items.map(c=>c.a):items
 }
 return JSON.stringify(d[section].map(c=>typeof c==='string'?{a:c}:c))
}
