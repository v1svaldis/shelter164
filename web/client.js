const faces = ['🧑‍🚀', '🦊', '🐻', '🐺', '🐱', '🐸', '🦉', '🐼', '🦝', '🤖', '👽', '💀', '🐶', '🫎', '🪿', 'Капибара'];
function qr(text) {
    const q = new QRCode(0, 0);
    q.addData(text);
    q.make();
    const c = document.createElement('canvas'), size = q.moduleCount + 8;
    c.width = c.height = size * 8;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#101719';
    for (let i = 0; i < q.moduleCount; i++)
        for (let j = 0; j < q.moduleCount; j++)
            if (q.isDark(i, j))
                ctx.fillRect((j + 4) * 8, (i + 4) * 8, 8, 8);
    return c.toDataURL();
}
const dictionary = { jobs: 'Профессии', sexAge: 'Биология', sexAgeGenders: 'Варианты пола', healths: 'Здоровье', hobbies: 'Увлечения', phobias: 'Фобии', personalities: 'Характеры', backstories: 'Факты', informations: 'Знания', baggages: 'Багаж', actionCards: 'Тексты способностей', eventCards: 'События', bunkerNames: 'Названия убежищ', bunkerTimesInBunker: 'Срок проживания', bunkerSquares: 'Площадь', bunkerLocations: 'Расположение', bunkerStates: 'Состояние', bunkerDescriptions1: 'Особенности', bunkerDescriptions2: 'История постройки', bunkerFoods: 'Продукты', bunkerBonusResources: 'Ресурсы', bunkerRoomNames: 'Помещения', bunkerRoomStates: 'Состояние помещений', endings: 'Варианты концовок' };
const sets = { vanilla: 'Базовый', premium: 'Расширенный', halloween: 'Хэллоуин', cyberpunk: 'Киберпанк', anime: 'Аниме', deepspace: 'Космос', siege: 'Осада', stoneage: 'Каменный век', western: 'Вестерн', wizardry: 'Магия', local: 'Сектор 164' };
const query = new URLSearchParams(location.search);
let key = localStorage.s164key;
if (!key) {
    key = Array.from(crypto.getRandomValues(new Uint8Array(32)), x => x.toString(16).padStart(2, '0')).join('');
    localStorage.s164key = key;
}
let socket;
const app = Vue.createApp({
    data: () => ({ elya: true, priorities: ['Техника', 'Медицина', 'Разведка'], dictionary, screen: location.hash === '#rules' ? 'rules' : location.hash === '#create' ? 'create' : query.has('room') || location.hash === '#join' ? 'join' : 'home', photo: '', users: [], items: [], filter: 'all', edit: null, userEdit: null, page: 0, phases: { lobby: 'Сбор команды', setup: 'Подготовка', brief: 'Карта убежища', turn: 'Ход', preVote: 'Перед голосованием', talk: 'Обсуждение', vote: 'Голосование', last: 'Последний шанс', end: 'Завершена' }, g: null, now: Date.now() / 1000, online: false, nick: localStorage.s164nick || '', code: query.get('room') || '', join: query.has('room') || location.hash === '#join', anti: true, world: 0, sets, scenarios: window.scenarios, pack: 'vanilla', scenario: -1, alerts: [], history: [], adminPage: location.hash === '#admin', adminTab: 'Комнаты', ai: { Enabled: false, Endpoint: '', Model: '', Key: '', Prompt: '' }, aiBusy: false, hasKey: false, status: '', intro: false, item: 0, adminKey: '', admin: null, section: 'jobs', catalog: 'vanilla', search: '', target: 0, other: 1, slot: 0, level: 50, showVotes: false, tab: 'team', notice: '', faces, modal: '', error: '', profile: null, login: '', password: '', website: '', avatar: 0, lan: '', cardIndex: 0, cardOwner: 0, saving: false, busy: false, decision: null, roomFilter: "live", roomQuery: "", adult: !!localStorage.s164adult }),
    computed: {
        modeCard() { return ['jobs', 'hobbies', 'baggages', 'healths', 'backstories', 'phobias', 'personalities', 'sexAge', 'informations'].includes(this.section); },
        filtered() { return this.items.map((c, index) => ({ ...c, index })).filter(c => (c.a + ' ' + (c.story || '')).toLowerCase().includes(this.search.toLowerCase()) && (this.filter === 'all' || !c.mode || c.mode === 'all' || c.mode === this.filter)); },
        rooms() {
            const q = this.roomQuery.trim().toLowerCase();
            return this.admin.rooms.filter(r => (this.roomFilter === 'all' || (this.roomFilter === 'live' ? r.phase !== 'end' : r.phase === 'end')) && [r.code, ...r.members.map(m => m.name + ' ' + (m.login || ''))].join(' ').toLowerCase().includes(q));
        },
        visibleUsers() { return this.users.filter(u => (u.nick + ' ' + u.login).toLowerCase().includes(this.search.toLowerCase())); },
        inviteURL() {
            const url = new URL('/', location.origin);
            if (['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) && this.lan)
                url.hostname = this.lan;
            url.searchParams.set('room', this.g.code);
            return url.href;
        },
        qrImage() { return qr(this.inviteURL); },
        card() { return this.g.players[this.cardOwner]?.cards[this.cardIndex]; },
        hint() {
            const g = this.g;
            if (g.paused)
                return 'Ведущий поставил игру на паузу';
            switch (g.phase) {
                case 'lobby': return this.host ? 'Пригласите друзей и дождитесь готовности всех гостей.' : 'Нажмите «Я готов» и дождитесь раздачи.';
                case 'setup': return this.host ? 'Изучите предысторию и свои карты перед первым раундом.' : 'Изучите свои карты. О начале раунда объявит ведущий.';
                case 'turn': return g.turn === g.me ? (g.round === 1 ? 'Ваш ход. Нажмите на профессию и подтвердите раскрытие.' : 'Ваш ход. Выберите одну закрытую карту.') : 'Сейчас ходит ' + g.players[g.turn].name + '. Можно изучить карты.';
                case 'preVote': return 'Голосование скоро откроется.';
                case 'talk': return 'Обсудите открытые карты и условия выживания.';
                case 'brief': return 'Карта убежища открыта. Раунд начнётся по таймеру или по команде ведущего.';
                case 'last': return 'Последние 30 секунд для способностей обеих групп.';
                case 'vote': return this.me.out ? 'Вы в отряде снаружи. Дождитесь решения группы.' : 'Выберите участника, который выйдет наружу.';
                default: return 'Партия завершена. Сравните результаты групп.';
            }
        },
        allowed() {
            const g = this.g, b = this.me.ability, t = g.players[this.target], o = g.players[this.other];
            if (!b || b.used || g.paused || !t)
                return false;
            if (b.kind === 4)
                return g.phase === 'setup' && this.target === g.me;
            if (b.kind === 3)
                return g.phase === 'last' && t.cards[3]?.open && (g.anti && !t.out ? t.cards[3].power > 1 : t.cards[3].power < 3);
            if (b.kind === 0)
                return true;
            let i = b.kind === 5 ? this.slot : b.kind === 1 ? 2 : 0;
            let peer = b.kind === 5 ? o : this.me;
            return peer && peer !== t && t.cards[i]?.open && peer.cards[i]?.open;
        },
        host() { return this.g.me === (this.g.leader || 0); },
        me() { return this.g.players[this.g.me]; },
        timer() { let t = this.g.paused || Math.max(0, Math.ceil(this.g.ends - this.now)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); },
        phase() { return ({ lobby: 'Сбор команды', setup: 'Подготовка', brief: 'Карта убежища №' + this.g.round, turn: 'Ход • ' + this.g.players[this.g.turn]?.name, preVote: 'Перед голосованием', talk: 'Обсуждение', vote: 'Голосование', last: 'Последний шанс', end: 'Итоги партии' })[this.g.phase]; },
        active() { return ['turn', 'talk', 'vote', 'last', 'brief', 'preVote'].includes(this.g.phase); }
    },
    methods: {
        go(screen) {
            this.screen = screen;
            this.join = screen === 'join';
            this.adminPage = screen === 'admin';
            this.modal = '';
            location.hash = screen;
            window.scrollTo(0, 0);
        },
        async upload(e) {
            const f = e.target.files[0];
            if (!f)
                return;
            try {
                if (f.size > 8388608 || !['image/png', 'image/jpeg', 'image/webp'].includes(f.type))
                    throw Error();
                const img = await createImageBitmap(f), n = Math.min(img.width, img.height), c = document.createElement('canvas');
                c.width = c.height = 192;
                c.getContext('2d').drawImage(img, (img.width - n) / 2, (img.height - n) / 2, n, n, 0, 0, 192, 192);
                img.close();
                this.photo = c.toDataURL('image/jpeg', .84);
                this.error = '';
            }
            catch {
                this.error = 'Выберите изображение в формате JPG, PNG или WebP до 8 МБ';
            }
        },
        async manage(op, data = {}) {
            this.error = '';
            this.saving = true;
            const disaster = this.adminTab === 'Катастрофы';
            try {
                const reply = await (await fetch('/account', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login: '', nick: '', op, pack: this.catalog, section: disaster ? 'disasters' : this.section, ...data }) })).json();
                if (reply.error) {
                    this.error = reply.error;
                    return;
                }
                if (reply.accounts)
                    this.users = reply.accounts;
                if (reply.items) {
                    this.items = reply.items;
                    if (disaster)
                        this.scenarios[this.catalog] = reply.items.map(c => c.a);
                }
                if (op === 'userEdit' || op === 'cardEdit') {
                    this.flash('Сохранено');
                    this.userEdit = null;
                    this.edit = null;
                    if (op === 'userEdit')
                        await this.account('me');
                }
            }
            catch {
                this.error = 'Сервер недоступен';
            }
            finally {
                this.saving = false;
            }
        },
        editDisaster(c) {
            this.edit = { ...c, old: c.a };
            Vue.nextTick(() => window.scrollTo(0, 0));
        },
        adminSection(tab) {
            if (this.saving)
                return;
            this.adminTab = tab;
            this.userEdit = null;
            this.edit = null;
            this.page = 0;
            this.search = '';
            this.error = '';
            if (tab === 'Катастрофы') {
                this.items = [];
                this.filter = 'all';
                this.manage('cards');
            }
            if (tab === 'Пользователи')
                this.manage('users');
            if (tab === 'Карточки') {
                if (this.catalog === 'local' && !['jobs', 'hobbies', 'baggages', 'healths', 'backstories'].includes(this.section))
                    this.section = 'jobs';
                this.items = [];
                this.manage('cards');
            }
            if (tab === 'ИИ финал')
                this.api('get');
        },
        panel(open) {
            this.modal = '';
            location.hash = open ? 'admin' : '';
            this.adminPage = open;
            window.scrollTo(0, 0);
        },
        async api(op) {
            this.aiBusy = true;
            this.status = '';
            try {
                const res = await fetch('/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op, adminKey: this.adminKey, config: this.ai }) });
                const data = await res.json();
                if (data.error) {
                    this.status = data.error;
                    return;
                }
                if (op !== 'test') {
                    this.ai = data.config;
                    this.hasKey = data.hasKey;
                }
                this.status = op === 'test' ? 'API ответил. Нажмите «Сохранить», чтобы применить настройки.' : op === 'save' ? 'Настройки сохранены' : '';
            }
            catch {
                this.status = 'Сервис ИИ недоступен';
            }
            finally {
                this.aiBusy = false;
            }
        },
        art(i) { return { backgroundPosition: (i % 4 * 100 / 3) + '% ' + (Math.floor(i / 4) * 100 / 3) + '%' }; },
        pickPack(id) {
            if (this.g) {
                if (this.host && id !== this.g.pack)
                    this.send('pack', { pack: id, scenario: -1 });
            }
            else {
                this.pack = id;
                this.scenario = -1;
            }
        },
        async loadAdmin(code = '') {
            this.error = '';
            try {
                const data = await (await fetch('/account', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: code ? 'toggle' : 'admin', adminKey: this.adminKey, code, login: '', nick: '' }) })).json();
                if (!data.rooms)
                    this.error = data.error || 'Проверьте ключ';
                else {
                    this.admin = data;
                    this.adminKey = '';
                    this.profile.admin = true;
                }
            }
            catch {
                this.error = 'Нет связи с сервером';
            }
        },
        power() {
            this.target = this.me.ability.kind === 4 ? this.g.me : 0;
            this.other = 1;
            this.slot = 0;
            this.modal = 'power';
        },
        ask(title, body, button, action, game = true) {
            this.decision = { title, body, button, action, game };
            Vue.nextTick(() => { if (this.decision)
                this.$refs.question.showModal(); });
        },
        dismiss() { this.$refs.question?.close(); this.decision = null; },
        approve() { const action = this.decision.action; this.dismiss(); action(); },
        applyPower() {
            if (!this.allowed)
                return;
            const payload = { target: this.target, other: this.other, index: this.slot };
            const names = this.g.players[this.target].name + (this.me.ability.kind === 5 ? ' и ' + this.g.players[this.other].name + ' · ' + this.g.categories[this.slot] : '');
            this.ask(this.me.ability.name + '?', names + '. Способность можно сыграть только один раз.', 'Применить', () => { this.send('ability', payload); this.modal = ''; });
        },
        vote(j) { this.ask('Отправить наружу?', this.g.players[j].name + '. Голос можно изменить до конца таймера.', 'Голосовать', () => this.send('vote', { id: j })); },
        block(u) {
            const op = u.banned ? 'unban' : 'ban';
            this.ask((u.banned ? 'Разблокировать ' : 'Заблокировать ') + u.login + '?', u.banned ? 'Игрок снова сможет войти в аккаунт.' : 'Сеансы будут закрыты во всех комнатах. Блокировка действует до её снятия.', u.banned ? 'Разблокировать' : 'Заблокировать', async () => {
                this.error = '';
                try {
                    const result = await (await fetch('/account', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op, login: u.login, nick: '' }) })).json();
                    if (!result.ok) {
                        this.error = result.error || 'Не удалось изменить доступ';
                        return;
                    }
                    if (this.adminTab === 'Пользователи')
                        await this.manage('users');
                    await this.loadAdmin();
                    this.flash(u.banned ? 'Блокировка снята' : 'Аккаунт заблокирован');
                }
                catch {
                    this.error = 'Нет ответа сервера';
                }
            }, false);
        },
        deepseek() {
            if (this.ai.Endpoint !== 'https://api.deepseek.com/chat/completions') {
                this.ai.Key = '';
                this.hasKey = false;
            }
            this.ai.Endpoint = 'https://api.deepseek.com/chat/completions';
            this.ai.Model = 'deepseek-flash';
            this.status = 'Введите ключ DeepSeek и проверьте подключение.';
        },
        async account(op) {
            this.error = '';
            this.saving = true;
            try {
                const res = await fetch('/account', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op, login: this.login, nick: this.nick, photo: this.photo, avatar: this.avatar, password: this.password, website: this.website }) });
                const data = await res.json();
                if (data.error) {
                    this.error = data.error;
                    return;
                }
                this.history = data.history || [];
                this.profile = data.profile;
                this.lan = data.lan;
                if (this.profile) {
                    this.nick = this.profile.nick;
                    this.avatar = this.profile.avatar;
                    this.photo = this.profile.photo || '';
                    localStorage.s164nick = this.nick;
                }
                if (op === 'me')
                    return;
                if (op === 'profile') {
                    this.modal = '';
                    this.flash('Профиль сохранён');
                    return;
                }
                delete localStorage.s164room;
                delete sessionStorage.s164room;
                if (op === 'logout') {
                    delete localStorage.s164nick;
                    delete localStorage.s164key;
                }
                location.reload();
            }
            catch {
                this.error = 'Не удалось связаться с сервером';
            }
            finally {
                this.saving = false;
            }
        },
        show(page) { this.modal = page; this.error = ''; this.password = ''; this.website = ''; if (this.profile) {
            this.nick = this.profile.nick;
            this.avatar = this.profile.avatar;
            this.photo = this.profile.photo || '';
        } },
        switchTab(page) { this.tab = page; Vue.nextTick(() => window.scrollTo(0, 0)); },
        inspect(i, who = this.g.me) { this.cardOwner = who; this.cardIndex = i; this.modal = 'card'; },
        connect() {
            socket = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
            socket.onopen = () => { this.online = true; const c = this.g?.code || sessionStorage.s164room || localStorage.s164room; if (c && (!this.code || this.code === c))
                this.send('view', { code: c }); };
            socket.onclose = () => { this.online = false; this.busy = false; setTimeout(() => this.connect(), 1800); };
            socket.onmessage = e => {
                this.busy = false;
                const s = JSON.parse(e.data);
                if (s.error) {
                    if (s.error.includes('Сессия истекла')) {
                        socket.onclose = null;
                        socket.close();
                        this.g = null;
                        this.profile = null;
                        delete sessionStorage.s164room;
                        delete localStorage.s164room;
                        this.go('home');
                        this.flash('Вход недоступен. Проверьте доступ к аккаунту.');
                        return;
                    }
                    if (!this.g && ['Нет доступа', 'Комната не найдена'].includes(s.error)) {
                        delete sessionStorage.s164room;
                        delete localStorage.s164room;
                    }
                    return this.flash(s.error);
                }
                if (s.phase === 'setup' && this.g?.phase !== 'setup')
                    this.intro = true;
                else if (s.phase !== 'setup')
                    this.intro = false;
                if (this.g) {
                    if (s.paused && this.decision?.game)
                        this.dismiss();
                    if (s.players.some((p, i) => p.out && !this.g.players[i]?.out))
                        this.alerts.push(s.exitText || 'Игрок покинул убежище');
                    if (s.phase === 'end' && this.g.phase !== 'end')
                        this.alerts.push('Конец игры! Время узнать, кто выжил.');
                    if (s.phase !== this.g.phase && ['card', 'power'].includes(this.modal))
                        this.modal = '';
                }
                if (s.phase !== this.g?.phase || s.turn !== this.g?.turn) {
                    if (this.decision?.game)
                        this.dismiss();
                    if (this.modal === 'card')
                        this.modal = '';
                    this.tab = s.phase === 'setup' || (s.phase === 'turn' && s.me === s.turn) ? 'me' : 'team';
                    if (s.phase !== 'turn' || s.me === s.turn || this.g?.phase !== 'turn')
                        Vue.nextTick(() => window.scrollTo(0, 0));
                }
                if (s.phase === 'end' && this.g?.phase !== 'end' && this.profile)
                    this.account('me');
                this.g = s;
                sessionStorage.s164room = localStorage.s164room = s.code;
            };
        },
        flash(t) { this.notice = t; setTimeout(() => { if (this.notice === t)
            this.notice = ''; }, 3500); },
        send(op, data = {}) {
            if (!this.online)
                return this.flash('Нет связи');
            socket.send(JSON.stringify({ op, key, code: this.g?.code || this.code, ...data }));
        },
        enter() {
            if (!this.adult || !this.nick.trim())
                return;
            localStorage.s164nick = this.nick;
            localStorage.s164adult = '1';
            this.busy = true;
            this.send(this.join ? 'join' : 'create', { name: this.nick, anti: this.anti, world: this.world, pack: this.pack, scenario: this.scenario, level: this.level, elya: this.elya, public: this.showVotes });
        },
        async copy(text) { try {
            await navigator.clipboard.writeText(text);
            this.flash('Скопировано');
        }
        catch {
            prompt('Скопируйте текст', text);
        } },
        invite() { this.show('invite'); },
        share() { this.copy('Убежище №164 • ' + this.g.world[0] + '\n' + this.g.results.map(r => (r.out ? 'Снаружи' : 'Внутри') + ' — ' + r.score + '%\n' + r.stories.map(s => s.name + ': ' + s.text).join('\n')).join('\n\n')); },
        home() { const leave = () => { delete localStorage.s164room; delete sessionStorage.s164room; location.assign('/'); }; if (this.active)
            this.ask('Выйти из комнаты?', 'Партия продолжится. Код для возврата — ' + this.g.code, 'Выйти', leave);
        else
            leave(); },
        reveal() { const index = this.cardIndex, title = this.card.title; this.ask('Раскрыть карту?', '«' + title + '» увидят все игроки. Отменить ход нельзя.', 'Раскрыть', () => { if (this.me.cards[index].title !== title)
            return this.flash('Карта изменилась. Выберите заново.'); this.send('open', { index }); this.modal = ''; }); }
    },
    async mounted() { window.addEventListener('hashchange', () => { this.adminPage = location.hash === '#admin'; this.screen = location.hash.slice(1) || 'home'; this.join = this.screen === 'join'; this.modal = ''; if (this.adminPage && this.profile?.admin)
        this.loadAdmin(); }); await this.account('me'); if (this.adminPage && this.profile?.admin)
        await this.loadAdmin(); this.connect(); setInterval(() => this.now = Date.now() / 1000, 500); }
});
app.mount('#app');
if ('serviceWorker' in navigator)
    navigator.serviceWorker.register('/sw.js').catch(() => console.warn('Не удалось подключить автономный экран'));
