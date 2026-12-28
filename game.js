(()=>{const m={"app/main.js"(require,exports){"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const config_1 = require("core/config.js");
const data_1 = require("core/data.js");
const map_1 = require("core/map.js");
const path_1 = require("core/path.js");
const sim_1 = require("core/sim.js");
const art_1 = require("app/art.js");
const chat_1 = require("app/chat.js");
const dom_1 = require("app/dom.js");
const render_1 = require("app/render.js");
const party_1 = require("app/party.js");
const save_1 = require("app/save.js");
const session_1 = require("app/session.js");
const sound_1 = require("app/sound.js");
const atlas_1 = require("app/atlas.js");
const walker_1 = require("app/walker.js");
const mk = (w, hh) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; return c; };
const $ = (id) => document.getElementById(id);
const ERAS = ['石器と火', '土器と農業', '銅と青銅', '鉄', '水車と風車', '石炭と蒸気', '鋼・電気・石油', '電子', '核融合発電', '月の工場', '宇宙エレベーター', '太陽を囲む発電所'];
const time = (ms) => { const m = Math.floor(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)}時間${m % 60 ? `${m % 60}分` : ''}` : `${Math.max(1, m)}分`; };
const gi = (id) => data_1.GOALS.findIndex(g => g.id === id);
const num = (n) => n.toLocaleString('ja-JP');
const short = (t, n) => { const a = [...t]; return a.length > n ? a.slice(0, n).join('') + '…' : t; };
class App {
    constructor() {
        this.canvas = $('view');
        this.ui = $('ui');
        this.art = (0, art_1.makeArt)(mk);
        this.r = new render_1.Renderer(this.canvas.getContext('2d', { alpha: false }), this.art, mk);
        this.store = new save_1.LocalStore();
        this.v = { cx: 0, cy: 0, k: 5, w: 0, h: 0, dpr: 1 };
        this.snd = new sound_1.Sound(save_1.prefs.vol);
        this.atlas = new atlas_1.Atlas(mk);
        this.fx = [];
        this.hits = new Map();
        this.mark = null;
        this.markAt = 0;
        this.stick = null;
        this.tool = null;
        this.sheet = null;
        this.touching = false;
        this.last = 0;
        this.now = 0;
        this.posAt = 0;
        this.started = false;
        this.urls = {};
        this.goalSig = '';
        this.goalShown = -1;
        this.hintOpen = true;
        this.bagSig = '';
        this.lastNo = '';
        this.lastNoAt = 0;
        this.tab = (0, save_1.rid)(6);
        this.netSig = '';
        this.shareAt = 0;
        this.hiddenAt = 0;
        this.lock = null;
        this.topY = 120;
        // ---- 上の帯と持ち物 ----
        this.news = false;
        this.lineSig = '';
        this.lineOk = false;
        // ---- 全体の地図 ----
        this.mapOn = false;
        this.mapBox = null;
        // ---- 文字で話す ----
        this.chatOn = false;
        this.unread = 0;
        this.typing = false;
        this.camY = 0;
        this.fullH = 0;
        this.fullW = 0;
        this.says = new Map();
        this.raw = [];
    }
    get sim() { return this.s.sim; }
    get me() { return this.sim.w.players[this.s.me]; }
    // ---- 始まり ----
    start() {
        document.title = config_1.APP_NAME;
        this.layout();
        this.resize();
        addEventListener('resize', () => { this.resize(); this.fit(); });
        for (const n of ['resize', 'scroll'])
            window.visualViewport?.addEventListener(n, () => this.fit());
        this.input();
        for (const n of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'])
            addEventListener(n, () => this.snd.touch(), true);
        addEventListener('contextmenu', e => e.preventDefault());
        document.addEventListener('gesturestart', e => e.preventDefault());
        document.addEventListener('dblclick', e => e.preventDefault());
        document.addEventListener('visibilitychange', () => this.visible(!document.hidden));
        addEventListener('pagehide', () => { if (!this.started)
            return; this.sync(true); this.party?.leave(); this.s.save(); });
        addEventListener('storage', e => { if (e.key === `${save_1.NS}.open` && e.newValue && e.newValue !== this.tab && this.started)
            this.elsewhere(); });
        addEventListener('hashchange', () => { if (this.linkId())
            location.reload(); });
        const link = this.linkId();
        if (link) {
            const f = this.store.loadNow(link);
            history.replaceState(null, '', location.pathname + location.search.replace(/[?&]openExternalBrowser=1/, ''));
            if (f) {
                f.shared = true;
                this.play(f);
            }
            else
                this.invited(link);
            return;
        }
        const id = save_1.prefs.last, f = id ? this.store.loadNow(id) : null;
        if (f)
            this.play(f);
        else if (id)
            this.store.load(id).then(g => (g ? this.play(g) : this.title()));
        else
            this.title();
    }
    title() {
        this.begin((0, save_1.rid)(16), (0, sim_1.newWorld)(7), 1);
        this.s.paused = true;
        const c = this.cover((0, dom_1.h)('h1', {}, config_1.APP_NAME), (0, dom_1.h)('p', {}, (0, dom_1.h)('span', { class: 'nb' }, '何も持たない所から、'), (0, dom_1.h)('span', { class: 'nb' }, '工場を広げていくゲームです。')), (0, dom_1.h)('div', { class: 'btns' }, (0, dom_1.h)('button', { class: 'go', onclick: () => { c.remove(); this.s.paused = false; this.started = true; this.claim(); this.s.save(); save_1.prefs.last = this.s.id; this.goalSig = ''; } }, 'はじめる')));
    }
    linkId() { return (location.hash.match(/^#w=([a-z0-9]{12,24})$/) || [])[1] || ''; }
    // 招待リンクから初めて来た時
    invited(id) {
        this.begin(id, (0, sim_1.newWorld)(7), 0);
        this.s.paused = true;
        const name = (0, dom_1.h)('input', { id: 'name', maxlength: '8', autocomplete: 'off', placeholder: '8文字まで', value: save_1.prefs.name });
        name.value = save_1.prefs.name;
        const c = this.cover((0, dom_1.h)('h1', {}, config_1.APP_NAME), (0, dom_1.h)('p', {}, '友だちの世界に招待されました。'), (0, dom_1.h)('label', { for: 'name' }, 'あなたの名前'), name, (0, dom_1.h)('p', { class: 'dim' }, 'スマホ同士を直接つなぐため、ネット上の番号（IPアドレス）が友だちに伝わります。'), (0, dom_1.h)('div', { class: 'btns' }, (0, dom_1.h)('button', { class: 'go', onclick: () => { save_1.prefs.name = name.value.trim() || '名なし'; c.remove(); this.started = true; this.claim(); this.s.shared = true; this.join(false); } }, '入る'), save_1.prefs.last ? (0, dom_1.h)('button', { class: 'quiet', onclick: () => location.reload() }, '自分の世界に戻る') : null));
    }
    play(f) { save_1.prefs.last = f.id; this.begin(f.id, f.world, f.epoch); this.s.savedAt = f.at; this.started = true; this.claim(); if (f.shared) {
        this.s.shared = true;
        this.join(true);
        return;
    } this.s.catchUp(f.at); this.showAway(); }
    // ---- 友だち ----
    get party() { return this.s?.party || null; }
    join(has) {
        const s = this.s;
        let first = true;
        new party_1.Party(s, save_1.prefs.name || '名なし', has, {
            adopt: (w, why) => { const x = this.w.x, y = this.w.y, stay = s.sim.w.players[s.me] && why !== 'join'; s.sim = new sim_1.Sim(w); this.goalSig = this.bagSig = ''; if (!this.me)
                return; if (!stay) {
                this.w.x = this.me.x / 100;
                this.w.y = this.me.y / 100;
                this.v.cx = this.w.x;
                this.v.cy = this.w.y;
                this.goalShown = w.goal;
            }
            else {
                this.w.x = x;
                this.w.y = y;
            } this.w.stop(); this.w.unstick(); save_1.prefs.last = s.id; s.save(); if (why === 'newer')
                this.toast('進んでいる方の世界に合わせました。前の世界は控えに残っています'); },
            lead: () => { const at = this.hiddenAt || (first ? s.savedAt : 0); this.hiddenAt = 0; if (at)
                s.catchUp(at); this.showAway(); s.save(); if (!first && this.party.count > 1)
                this.toast('世界を引きつぎました'); first = false; }, status: () => this.netHud(), toast: t => { if (this.started)
                this.toast(t); }, chat: (l, old) => this.heard(l, old)
        });
        this.netHud();
    }
    netHud() {
        const p = this.party, el = $('net'), n = p ? p.count : 1, st = p ? p.status : '';
        if (p && p.role !== 'seek')
            this.hiddenAt = this.party.hidden ? this.hiddenAt : 0;
        const slow = !!st && !!p && Date.now() - p.seeking > 6000, sig = [!!p, n, st, slow, this.started, !!this.tool, this.unread, this.chatOn].join();
        if (sig === this.netSig)
            return;
        this.netSig = sig;
        el.hidden = !p || !this.started || !!this.tool;
        el.replaceChildren(p ? `${n}人` : '');
        const tk = $('talk');
        tk.hidden = el.hidden || this.chatOn;
        tk.replaceChildren('話す', this.unread ? (0, dom_1.h)('span', { class: 'badge' }, this.unread > 9 ? '9+' : String(this.unread)) : '');
        const w = $('wait');
        w.hidden = !st || !this.started;
        if (!st)
            return;
        if (p.newer) {
            w.replaceChildren((0, dom_1.h)('div', { class: 't' }, st), (0, dom_1.h)('div', { class: 'btns' }, (0, dom_1.h)('button', { class: 'go', onclick: () => this.reopen() }, '開き直す')));
            return;
        }
        w.replaceChildren((0, dom_1.h)('div', { class: 't' }, st), ...(slow && !p.full ? [(0, dom_1.h)('div', { class: 'btns' }, (0, dom_1.h)('button', { onclick: () => { p.net.retryAll(); p.seeking = Date.now(); if (!p.net.ready)
                    p.net.open(); this.netSig = ''; } }, 'もう一度つなぐ'), p.has ? (0, dom_1.h)('button', { class: 'quiet', onclick: () => this.confirm('1人で続けますか？', '友だちが遊んでいる時は、世界が2つに分かれます。次につながった時に、長く遊んだ方の世界に合わせます。もう片方は控えに残ります。', '1人で続ける', () => p.alone()) }, '1人で続ける') : save_1.prefs.worlds().length ? (0, dom_1.h)('button', { class: 'quiet', onclick: () => { const o = save_1.prefs.worlds().find(q => q.id !== this.s.id); if (o)
                    save_1.prefs.last = o.id; location.reload(); } }, '自分の世界に戻る') : null)] : []));
    }
    invite() {
        const url = `${location.origin}${location.pathname}?openExternalBrowser=1#w=${this.s.id}`, send = async () => { const n = navigator; if (n.share) {
            try {
                await n.share({ title: config_1.APP_NAME, text: '一緒に遊ぼう', url });
                return;
            }
            catch (e) {
                if (e.name === 'AbortError')
                    return;
            }
        } const out = (0, dom_1.h)('textarea', { readonly: true, rows: '3' }); out.value = url; const c = this.cover((0, dom_1.h)('h2', {}, '招待リンク'), (0, dom_1.h)('p', {}, 'このリンクを友だちに送ってください。'), out, (0, dom_1.h)('div', { class: 'btns' }, (0, dom_1.h)('button', { class: 'go', onclick: async () => { try {
                await n.clipboard.writeText(url);
                this.toast('コピーしました');
            }
            catch {
                out.select();
                this.toast('長押しでコピーしてください');
            } c.remove(); } }, 'コピーする'))); };
        if (this.s.shared && save_1.prefs.name) {
            void send();
            return;
        }
        const name = (0, dom_1.h)('input', { id: 'name', maxlength: '8', autocomplete: 'off', placeholder: '8文字まで' });
        name.value = save_1.prefs.name;
        const c = this.cover((0, dom_1.h)('h2', {}, '友だちと遊ぶ'), (0, dom_1.h)('p', {}, '招待リンクを知っている人が、この世界に入れます。4人までです。'), (0, dom_1.h)('label', { for: 'name' }, 'あなたの名前'), name, (0, dom_1.h)('p', { class: 'dim' }, 'スマホ同士を直接つなぐため、ネット上の番号（IPアドレス）が相手に伝わります。知っている友だちにだけ送ってください。'), (0, dom_1.h)('div', { class: 'btns' }, (0, dom_1.h)('button', { class: 'go', onclick: () => { save_1.prefs.name = name.value.trim() || '名なし'; c.remove(); this.setName(); if (!this.party) {
                this.s.shared = true;
                this.s.save();
                this.join(true);
            } void send(); } }, '招待リンクを送る'), (0, dom_1.h)('button', { class: 'quiet', onclick: () => c.remove() }, 'やめる')));
    }
    // 新しい版で開き直す。今の世界の続きから始まる
    reopen() { this.sync(true); this.party?.leave(); this.s.save(); const q = new URLSearchParams(location.search); q.set('r', Date.now().toString(36)); location.replace(`${location.pathname}?${q}${this.s.shared ? '#w=' + this.s.id : ''}`); }
    setName() { const n = save_1.prefs.name || '名なし'; this.s.send({ k: 'join', name: n }); this.party?.rename(n); }
    begin(id, world, epoch) {
        this.closeChat();
        this.unread = 0;
        this.says.clear();
        this.s = new session_1.Session(id, world, save_1.prefs.me(), this.store, epoch);
        if (!this.me) {
            this.s.send({ k: 'join', name: save_1.prefs.name || 'あなた' });
            this.sim.step(this.s.queue.splice(0));
            this.sim.events = [];
        }
        this.closeMap();
        this.w = new walker_1.Walker(() => this.sim);
        this.w.x = this.me.x / 100;
        this.w.y = this.me.y / 100;
        this.w.unstick();
        this.v.cx = this.w.x;
        this.v.cy = this.w.y;
        this.goalShown = this.sim.w.goal;
        this.goalSig = this.bagSig = '';
        if (!this.last) {
            this.last = performance.now();
            requestAnimationFrame(t => this.frame(t));
        }
    }
    claim() { try {
        localStorage.setItem(`${save_1.NS}.open`, this.tab);
    }
    catch { /* 書けない */ } }
    elsewhere() { this.party?.stop(); this.s.paused = true; this.started = false; this.cover((0, dom_1.h)('h2', {}, 'ほかの画面で開いています'), (0, dom_1.h)('p', {}, '同じ世界を2つの画面で同時に進めると、セーブがずれます。'), (0, dom_1.h)('div', { class: 'btns' }, (0, dom_1.h)('button', { class: 'go', onclick: () => location.reload() }, 'ここで続ける'))); }
    visible(on) {
        this.snd.hide(!on);
        if (!this.started)
            return;
        const p = this.party;
        if (!on) {
            if (!this.hiddenAt)
                this.hiddenAt = Date.now();
            this.sync(true);
            p?.leave();
            this.s.save();
            this.s.paused = true;
            return;
        }
        if (p) {
            p.back(Date.now() - (this.hiddenAt || Date.now()));
            this.awake();
            return;
        }
        this.s.paused = false;
        if (this.hiddenAt) {
            this.s.catchUp(this.hiddenAt);
            this.hiddenAt = 0;
            this.showAway();
        }
        this.awake();
    }
    async awake() { try {
        this.lock = await navigator.wakeLock.request('screen');
    }
    catch { /* 使えない端末 */ } }
    // ---- 1コマ ----
    frame(t) {
        const dt = Math.min(.1, (t - this.last) / 1000);
        this.last = t;
        this.now += dt;
        requestAnimationFrame(n => this.frame(n));
        const alpha = this.s.update(dt);
        if (!this.s.paused) {
            this.w.update(dt, this.stick && !this.tool ? [this.stick.dx, this.stick.dy] : null, { hit: i => this.hit(i), open: id => this.openMachine(id) });
            this.sync();
            for (const e of this.s.events.splice(0))
                this.event(e);
        }
        if (this.party) {
            this.party.glide(dt);
            if (this.now - this.shareAt > .1 && !this.s.paused) {
                this.shareAt = this.now;
                const q = this.self()[0];
                this.party.net.fastAll({ t: 'p', x: Math.round(q.x * 100) / 100, y: Math.round(q.y * 100) / 100, d: q.dir, m: q.moving ? 1 : 0, s: q.swing > .7 ? 1 : 0, o: q.tool });
            }
        }
        for (const f of this.fx)
            f.t -= dt * .9;
        this.fx = this.fx.filter(f => f.t > 0);
        for (const [i, v] of this.hits) {
            if (v - dt * 3 <= 0)
                this.hits.delete(i);
            else
                this.hits.set(i, v - dt * 3);
        }
        if (!this.tool) {
            const q = 1 - Math.pow(.002, dt);
            this.v.cx += (this.w.x - this.v.cx) * q;
            this.v.cy += (this.w.y + this.camY / (16 * this.v.k) - this.v.cy) * q;
        }
        if (this.now - this.markAt > .4) {
            this.markAt = this.now;
            this.mark = this.tool || !this.started ? null : this.findMark();
            this.hud();
            this.refresh();
            this.around();
            if (this.mapOn)
                this.drawMap();
        }
        this.snd.tick(dt);
        if (this.mapOn)
            return;
        this.r.draw({ sim: this.sim, view: this.v, alpha, time: this.now, people: this.people(), ghost: this.tool?.ghost || null, mark: this.typing ? null : this.mark, fx: this.fx, hits: this.hits, stick: this.stick && !this.tool ? this.stick : null, top: this.topY, far: false });
    }
    people() { const friends = this.party ? [...this.party.mates.values()].map(m => ({ x: m.x, y: m.y, dir: m.dir, step: m.step, moving: m.moving, swing: m.swing, look: this.look(m.pid), name: m.name, me: false, dim: !this.party.net.alive(m.slot), tool: m.tool, say: this.saying(m.pid) })) : []; return [...friends, ...this.self()]; }
    self() { const w = this.w, a = w.act, o = a && a.t === 'gather' ? this.sim.objAt(a.i) : 0; return [{ x: w.x, y: w.y, dir: w.dir, step: w.step, moving: w.moving, swing: w.swing, look: this.look(this.s.me), name: this.me.name, me: true, say: this.saying(this.s.me), tool: o === data_1.O.tree || (w.swing > 0 && w.last === data_1.O.tree) ? 'axe' : o >= data_1.O.boulder || (w.swing > 0 && w.last >= data_1.O.boulder && w.last < 100) ? (this.me.tools.pick ? 'pick' : 'hammer') : undefined }]; }
    look(id) { return Math.max(0, Object.keys(this.sim.w.players).indexOf(id)) % 4; }
    sync(force = false) { if (!force && this.now - this.posAt < 5)
        return; this.posAt = this.now; const x = Math.round(this.w.x * 100), y = Math.round(this.w.y * 100); if (this.me && (this.me.x !== x || this.me.y !== y)) {
        if (force) {
            this.me.x = x;
            this.me.y = y;
        }
        else
            this.s.send({ k: 'pos', x, y });
    } }
    hit(i) { this.hits.set(i, 1); const o = this.sim.objAt(i), need = o ? data_1.OBJS[o].tool : undefined; if (!need || this.me.tools[need])
        this.snd.play(!o ? 'clay' : o === data_1.O.tree ? 'chop' : o >= data_1.O.boulder ? 'rock' : o === data_1.O.vine ? 'grass' : 'pick'); this.s.send({ k: 'hit', i }); }
    event(e) {
        if (e.k === 'goal') {
            this.snd.play('goal');
            const g = data_1.GOALS[e.g];
            this.toast(g.got, true);
            if (this.tool)
                this.endTool();
            const parts = (data_1.GOALS[e.g + 1]?.unlock || []).filter(u => data_1.BELTS.has(u) && u !== 'belt');
            if (parts.length) {
                save_1.prefs.see('belts');
                this.toast(`${parts.map(u => data_1.BUILDS[u].name).join('と')}を使えるようになりました`);
            }
            this.goalSig = '';
            if (g.id === 'big' || g.id === 'blast' || g.id === 'works')
                this.finish(g.id);
            return;
        }
        if (e.k === 'done')
            return;
        if (e.k === 'up') {
            this.snd.play('up');
            const m = this.sim.byId.get(e.id);
            if (m)
                this.fx.push({ t: 1.4, x: m.x + data_1.BUILDS[m.b].w / 2, y: m.y, text: `レベル${e.lv}`, color: '#ffd75e' });
            if (this.sheet?.kind === 'machine' && this.sheet.id)
                this.openSheet('machine', this.sheet.id);
            this.toast(`${e.p === this.s.me ? '' : `${this.sim.w.players[e.p]?.name || '友だち'}さんが`}${data_1.BUILDS[e.b].name}をレベル${e.lv}に強化しました`, e.p === this.s.me);
            return;
        }
        if (e.k === 'built' || e.k === 'removed' || e.k === 'made') {
            if (e.p === this.s.me)
                this.snd.play(e.k === 'built' ? 'build' : e.k === 'made' ? 'craft' : 'remove');
        }
        if (e.k === 'no' && e.p === this.s.me)
            this.snd.play('no', 1, 600);
        if (e.k === 'moved' && e.p === this.s.me)
            this.snd.play('put');
        if (e.p !== this.s.me) {
            const n = this.sim.w.players[e.p]?.name || '友だち';
            if (e.k === 'built' && !data_1.LINE.has(e.b))
                this.toast(`${n}さんが${data_1.BUILDS[e.b].name}を置きました`);
            if (e.k === 'made' && data_1.RECIPES[e.r].tool)
                this.toast(`${n}さんが${data_1.RECIPES[e.r].name}を作りました`);
            this.w.unstick();
            return;
        }
        const pop = (x, y, icon, text) => { const same = this.fx.filter(f => f.t > .75 && Math.abs(f.x - x) < 1).length; this.fx.push({ t: 1.2 + same * .15, x, y: y - same * .55, icon, text }); };
        if (e.k === 'got')
            pop(this.w.x, this.w.y - .9, e.item, `+${e.n}`);
        if (e.k === 'moved') {
            const m = this.sim.byId.get(e.id);
            if (m)
                pop(m.x + data_1.BUILDS[m.b].w / 2, m.y, e.item, `${e.put ? '−' : '+'}${e.n}`);
            this.refresh(true);
        }
        if (e.k === 'made') {
            const r = data_1.RECIPES[e.r];
            pop(this.w.x, this.w.y - .9, r.item || r.tool, r.item ? `+${e.n * r.n}` : r.name);
            if (r.tool)
                this.toast(`${r.name}を作りました。${r.note}`);
            this.refresh(true);
        }
        if (e.k === 'built') {
            if (this.tool) {
                if (e.ids.length)
                    this.tool.undo.push(e.ids);
                if (data_1.LINE.has(e.b)) {
                    this.tool.ghost.path = [];
                    this.tool.line = [];
                    this.tool.sug = false;
                    this.toolbar();
                }
                else
                    this.endTool();
            }
            this.w.unstick();
            if (e.b === 'sort' || e.b === 'outlet')
                this.openSheet('machine', e.ids[0]);
            else if (e.b === 'split' && this.sheet?.kind === 'machine')
                this.closeSheet();
        }
        if (e.k === 'removed') {
            this.refresh(true);
            this.toolbar();
        }
        if (e.k === 'no') {
            if (e.full)
                this.w.stop();
            if (e.msg !== this.lastNo || this.now - this.lastNoAt > 2)
                this.toast(e.full && !this.sim.w.m.some(m => m.b === 'store') ? e.msg : e.full ? `${e.msg}。倉庫にしまえます` : e.msg);
            this.lastNo = e.msg;
            this.lastNoAt = this.now;
            if (/必要です/.test(e.msg))
                this.w.stop();
        }
    }
    // ---- 次に行く所 ----
    lack(cost) {
        const have = {};
        for (const i of data_1.ITEM_IDS)
            have[i] = this.sim.have(this.me, i);
        let out = null;
        const take = (i, n) => { const k = Math.min(n, have[i]); have[i] -= k; n -= k; if (!n || out)
            return; const r = Object.values(data_1.RECIPES).find(q => q.item === i); if (r)
            for (const [j, m] of (0, sim_1.costList)(r.cost))
                take(j, m * Math.ceil(n / r.n));
        else
            out = i; };
        for (const [i, n] of (0, sim_1.costList)(cost))
            take(i, n);
        return out;
    }
    near(f) { const s = this.w; let hit = -1; s.route((x, y) => { for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++)
            if ((0, map_1.inMap)(x + dx, y + dy) && f((0, map_1.at)(x + dx, y + dy))) {
                hit = (0, map_1.at)(x + dx, y + dy);
                return true;
            } return false; }); return hit < 0 ? null : { x: hit % map_1.W + .5, y: ((hit / map_1.W) | 0) + .5 }; }
    spotOf(m) { return m ? { x: m.x + data_1.BUILDS[m.b].w / 2, y: m.y + data_1.BUILDS[m.b].h / 2, big: data_1.BUILDS[m.b].w > 1 } : null; }
    source(i) {
        if (i === 'brick') {
            const ms = this.sim.w.m, f = ms.find(m => m.b === 'kiln') || ms.find(m => m.b === 'fire');
            if (!f)
                return null;
            if ((0, sim_1.total)(f.out))
                return this.spotOf(f);
            if (this.sim.busy(f))
                return null;
            const clay = f.in.clay || 0;
            if (!clay && !this.sim.have(this.me, 'clay'))
                return this.near(j => this.sim.map.terr[j] === data_1.T.clay && !this.sim.grid[j]);
            if (!f.fuel && !this.sim.have(this.me, 'twig') && !this.sim.have(this.me, 'log'))
                return this.near(j => this.sim.objAt(j) === data_1.O.twig);
            return this.spotOf(f);
        }
        if (i === 'clay')
            return this.near(j => this.sim.map.terr[j] === data_1.T.clay && !this.sim.grid[j]);
        if (i === 'charcoal') {
            const ms = this.sim.w.m.filter(m => m.b === 'pit'), f = ms.find(m => (0, sim_1.total)(m.out)) || ms[0];
            if (!f)
                return null;
            if ((0, sim_1.total)(f.out))
                return this.spotOf(f);
            if (this.sim.busy(f))
                return null;
            return this.sim.have(this.me, 'log') ? this.spotOf(f) : this.source('log');
        }
        const melt = Object.keys(data_1.MELTS).find(k => data_1.MELTS[k].to === i);
        if (melt) {
            const c = data_1.MELTS[melt], ms = this.sim.w.m.filter(m => data_1.BUILDS[m.b].kind === 'smelt'), f = ms.find(m => m.out[i]) || ms.find(m => (data_1.BUILDS[m.b].hide || (m.lv || 1) >= (c.lv || 1)) && data_1.BUILDS[m.b].melts.includes(melt));
            if (!f)
                return null;
            if (f.out[i])
                return this.spotOf(f);
            if (f.r === melt && this.sim.busy(f))
                return null;
            for (const [j, n] of (0, sim_1.costList)(c.cost))
                if ((f.r === melt ? f.in[j] || 0 : 0) + this.sim.have(this.me, j) < n)
                    return this.source(j);
            return this.spotOf(f);
        }
        const ore = { cuore: data_1.O.copper, tinore: data_1.O.tin, ironore: data_1.O.iron, coal: data_1.O.coal }[i];
        if (ore)
            return this.near(j => this.sim.objAt(j) === ore);
        const o = i === 'log' ? data_1.O.tree : i === 'twig' ? data_1.O.twig : i === 'vine' ? data_1.O.vine : data_1.O.pebble;
        return this.near(j => this.sim.objAt(j) === o || (o === data_1.O.pebble && !!this.me.tools.hammer && this.sim.objAt(j) === data_1.O.boulder));
    }
    findMark() {
        const g = data_1.GOALS[this.sim.w.goal], s = this.sim;
        if (!g || this.w.act)
            return null;
        const mach = (b) => s.w.m.find(m => m.b === b);
        if (g.id === 'rock' && this.me.tools.hammer)
            return this.near(j => s.objAt(j) === data_1.O.boulder);
        if (g.id === 'shaft')
            return this.sim.have(this.me, 'plank') < 3 ? (this.lack({ plank: 3 }) ? this.source('log') : null) : this.spotOf(mach('crusher'));
        if (g.id === 'belt')
            return this.sim.have(this.me, 'plank') < 4 ? (this.lack({ plank: 4 }) ? this.source('log') : null) : this.spotOf(mach('crusher'));
        const st = this.siteOf(g), own = this.ownOf(g);
        if (st)
            return this.spotOf(st);
        if (own && data_1.BUILDS[own.b].kind === 'steam') {
            const m = this.unlit(own);
            return !m ? this.spotOf(own) : s.have(this.me, 'coal') ? this.spotOf(m) : this.source('coal');
        }
        if (own)
            return data_1.BUILDS[own.b].kind === 'smelt' || own.b === 'pit' ? this.source(g.count.s.slice(4)) : this.spotOf(own);
        if (g.id === 'bronze')
            return this.source('bronze');
        if (g.id === 'iron') {
            const f = this.upTarget('iron');
            if (!f)
                return this.source('iron');
            const l = this.lack(s.upgrade(f).cost);
            return l ? this.source(l) : this.spotOf(f);
        }
        const t = this.upTarget(g.id);
        if (t) {
            const u = s.upgrade(t), l = this.lack(u.cost);
            return l && l !== 'stone' ? this.source(l) : this.spotOf(t);
        }
        const cost = g.make ? data_1.RECIPES[g.make].cost : g.build ? data_1.BUILDS[g.build].cost : null;
        if (cost) {
            const l = this.lack(cost);
            return l ? this.source(l) : null;
        }
        if (g.id === 'brick')
            return this.source('brick');
        if (g.mark && 'obj' in g.mark) {
            const o = g.mark.obj;
            return this.near(j => s.objAt(j) === o);
        }
        return null;
    }
    // 強化の目標で、最初にすすめる装置
    // 目標の大きな建物の土台と、目標のために置いた装置
    siteOf(g) { return g.build && data_1.BUILDS[g.build].kind === 'site' ? this.sim.w.m.find(m => m.b === g.build && !m.done) : undefined; }
    ownOf(g) { if (!g.build || data_1.LINE.has(g.build) || data_1.BUILDS[g.build].kind === 'site' || g.count.s.startsWith('built.'))
        return undefined; const ms = this.sim.w.m.filter(m => m.b === g.build); if (g.build === 'station')
        return ms.some(m => m.r === 'drop') ? ms.find(m => m.r === 'load') : undefined; return ms.find(m => (0, sim_1.drains)(data_1.BUILDS[m.b]) && !this.sim.net.get(m.id)) || ms[0]; }
    // 石炭がなくて止まっている蒸気の機械。蒸気機関なら、水を送るポンプも見る
    unlit(m) { const out = (q) => !q.on && !q.in.coal && !q.p; if (m.b === 'engine' && !this.sim.wet.has(m.id))
        return this.sim.w.m.find(q => q.b === 'pump' && out(q)); return out(m) ? m : undefined; }
    upTarget(goal) { if (goal === 'iron') {
        const f = this.sim.w.m.filter(m => m.b === 'furnace');
        return f.length && f.every(m => (m.lv || 1) === 1) ? f[0] : undefined;
    } return goal !== 'up' && goal !== 'upstore' ? undefined : this.sim.w.m.find(m => m.b === (goal === 'up' ? 'crusher' : 'store') && (m.lv || 1) === 1); }
    // ---- 部品 ----
    icon(id, cls = '') { const sp = this.art.icons[id]; if (!this.urls[id])
        this.urls[id] = sp.c.toDataURL(); return (0, dom_1.h)('img', { class: 'ic ' + cls, src: this.urls[id], alt: '', draggable: 'false' }); }
    pic(b) { const n = b === 'blast' ? 'blaston' : b === 'works' ? 'workson' : b === 'pipe' || b === 'rail' ? b + '10' : b === 'station' ? 'stationload' : b === 'under' ? 'hoodpic' : b === 'bridge' ? 'bridge' : b === 'shaft' ? 'shaft10_0' : this.art.s[b] ? b : b + '0', key = 's:' + n; if (!this.urls[key])
        this.urls[key] = this.art.s[n].c.toDataURL(); return (0, dom_1.h)('img', { class: 'ic pic', src: this.urls[key], alt: '', draggable: 'false' }); }
    chips(cost, mult = 1, got, short = false) { return (0, dom_1.h)('div', { class: 'chips' }, ...(0, sim_1.costList)(cost).map(([i, n]) => { const v = got ? got(i) : this.sim.have(this.me, i), ok = v >= n * mult; return (0, dom_1.h)('span', { class: 'chip ' + (ok ? 'ok' : 'ng'), 'aria-label': `${data_1.ITEMS[i].name} ${v}/${n * mult}` }, this.icon(i), `${short ? '' : data_1.ITEMS[i].name + ' '}${v > 99999 ? '99999+' : v}/${n * mult}`); })); }
    toast(t, gold = false) { const e = (0, dom_1.h)('div', { class: 'toast' + (gold ? ' gold' : '') }, t), box = $('toasts'); box.append(e); while (box.children.length > 3)
        box.firstChild.remove(); setTimeout(() => e.remove(), gold ? 3800 : 2600); }
    cover(...kids) { const c = (0, dom_1.h)('div', { class: 'cover' }, (0, dom_1.h)('div', { class: 'card' }, ...kids)); document.body.append(c); return c; }
    layout() {
        this.ui.append((0, dom_1.h)('section', { id: 'goal', hidden: true, onclick: () => { this.hintOpen = !this.hintOpen; this.goalSig = ''; this.hud(); } }), (0, dom_1.h)('button', { id: 'menu', hidden: true, 'aria-label': '設定', onclick: () => this.openSheet('menu') }, '≡'), (0, dom_1.h)('button', { id: 'atlas', hidden: true, 'aria-label': '地図', onclick: () => this.openMap() }, this.icon('map')), (0, dom_1.h)('button', { id: 'net', hidden: true, 'aria-label': '友だち', onclick: () => this.openSheet('menu') }), (0, dom_1.h)('button', { id: 'talk', hidden: true, 'aria-label': 'チャット', onclick: () => this.openChat() }), (0, dom_1.h)('div', { id: 'toasts' }), (0, dom_1.h)('div', { id: 'wait', hidden: true }), (0, dom_1.h)('footer', { id: 'foot', hidden: true }, (0, dom_1.h)('div', { id: 'bag', 'aria-label': '持ち物' }), (0, dom_1.h)('nav', { id: 'bar' }, (0, dom_1.h)('button', { id: 'b-craft', onclick: () => this.openSheet('craft') }, '作る'), (0, dom_1.h)('button', { id: 'b-build', class: 'go', onclick: () => this.openSheet('build') }, '建てる'), (0, dom_1.h)('button', { id: 'b-tech', onclick: () => this.openSheet('tech') }, '技術'))), (0, dom_1.h)('div', { id: 'build', hidden: true }), (0, dom_1.h)('section', { id: 'sheet', hidden: true }), (0, dom_1.h)('section', { id: 'chat', hidden: true, 'aria-label': 'チャット' }), (0, dom_1.h)('section', { id: 'map', hidden: true, 'aria-label': '地図' }));
    }
    hud() {
        if (!this.news && this.started && !this.s.paused && this.me) {
            this.news = true;
            this.beltNews();
        }
        const me = this.me, sim = this.sim, g = data_1.GOALS[sim.w.goal], el = $('goal'), cap = sim.cap(me);
        el.hidden = !this.started || !!this.tool;
        $('foot').hidden = !!this.tool || !this.started;
        $('menu').hidden = $('atlas').hidden = !this.started || !!this.tool;
        this.netHud();
        const bag = (0, sim_1.costList)(me.bag), sig = JSON.stringify([bag, cap]);
        if (sig !== this.bagSig) {
            this.bagSig = sig;
            $('bag').replaceChildren(...bag.map(([i, n]) => (0, dom_1.h)('span', { class: 'chip' + (n >= cap ? ' full' : ''), 'aria-label': `${data_1.ITEMS[i].name} ${n}` }, this.icon(i), n >= cap ? `${n} 満` : String(n))));
        }
        if (sim.w.goal !== this.goalShown) {
            this.goalShown = sim.w.goal;
            this.hintOpen = true;
            el.classList.remove('new');
            void el.offsetWidth;
            el.classList.add('new');
        }
        if (!g) {
            const s2 = 'end';
            if (this.goalSig !== s2) {
                this.goalSig = s2;
                el.replaceChildren((0, dom_1.h)('div', { class: 'why' }, '今の試作の目標は、全部達成しました。'), (0, dom_1.h)('div', { class: 'todo' }, '自由に工場を広げられます'));
            }
            return;
        }
        const n = Math.min(g.count.n, sim.w.stats[g.count.s] || 0), site = this.siteOf(g), own = this.ownOf(g), ut = this.upTarget(g.id), cost = ut ? sim.upgrade(ut).cost : g.make && !me.tools[g.make] ? data_1.RECIPES[g.make].cost : g.build && !own ? data_1.BUILDS[g.build].cost : null, act = own ? this.ownAct(own) : ut ? ['見に行く', () => { this.w.open(ut.id); }] : this.goalAct(g, cost, site);
        const gs = JSON.stringify([g.id, n, cost && (0, sim_1.costList)(cost).map(([i]) => sim.have(me, i)), site?.in, act && act[0], own?.id, this.hintOpen]);
        if (gs === this.goalSig || this.touching)
            return;
        this.goalSig = gs;
        el.replaceChildren((0, dom_1.h)('div', { class: 'why' }, g.problem), (0, dom_1.h)('div', { class: 'todo' }, g.todo), ...(this.hintOpen ? [(0, dom_1.h)('div', { class: 'hint' }, g.hint)] : []), (0, dom_1.h)('div', { class: 'row' }, site ? this.chips(data_1.BUILDS[site.b].needs, 1, i => site.in[i] || 0, true) : cost ? this.chips(cost, 1, undefined, true) : g.count.n > 1 ? (0, dom_1.h)('span', { class: 'n' }, ['auto.air', 'auto.water', 'auto.steam'].includes(g.count.s) ? `${Math.floor((100 * n) / g.count.n)}%` : `${n} / ${g.count.n}`) : (0, dom_1.h)('span', {}), act ? (0, dom_1.h)('button', { class: 'go', onclick: (e) => { e.stopPropagation(); act[1](); } }, act[0]) : null));
        const craft = Object.entries(data_1.RECIPES).some(([k, r]) => r.tool && sim.unlocked(k) && !me.tools[r.tool] && sim.can(me, r.cost)), build = !!g.build && sim.can(me, data_1.BUILDS[g.build].cost) && !site && !own;
        this.topY = el.getBoundingClientRect().bottom + 24;
        this.dot('b-craft', craft);
        this.dot('b-build', build);
    }
    // 目標の装置を置いたあとの次の一歩。力が届いていなければ、軸か水車をすすめる
    ownAct(m) {
        const s = this.sim, d = data_1.BUILDS[m.b], see = (q, t) => [t, () => { if (!this.w.open(q.id))
                this.toast('そこへは歩いて行けません'); }];
        if (d.kind === 'steam') {
            const q = this.unlit(m);
            if (q)
                return see(q, q.b === m.b ? '石炭を入れに行く' : 'ポンプに石炭を入れる');
            if (m.b === 'engine' && !s.wet.has(m.id))
                return this.joined(m) ? ['ポンプを置く', () => this.beginTool('pump')] : ['パイプを引く', () => this.beginTool('pipe', m)];
        }
        if (d.kind === 'station' && !s.lines.has(m.id))
            return ['線路を引く', () => this.beginTool('rail')];
        if (d.deep) {
            if (!s.dry.has(m.id)) {
                const q = s.w.m.find(p => p.b === 'pump' && Math.max(Math.abs(p.x - m.x), Math.abs(p.y - m.y)) <= data_1.DRY);
                return q ? see(q, 'ポンプに石炭を入れる') : ['ポンプを置く', () => this.beginTool('pump', m)];
            }
            if (!s.net.get(m.id)) {
                const net = s.netInfo.get(m.id), e = s.w.m.find(q => q.b === 'engine' && s.netInfo.get(q.id) === net);
                if (e) {
                    const q = this.unlit(e);
                    if (q)
                        return see(q, `${data_1.BUILDS[q.b].name}に石炭を入れる`);
                    if (!s.wet.has(e.id))
                        return ['パイプを引く', () => this.beginTool('pipe', e)];
                }
            }
        }
        if ((0, sim_1.drains)(data_1.BUILDS[m.b]) && !this.sim.net.get(m.id)) {
            const sig = `${this.sim.rev},${m.id},${this.sim.w.tick / 100 | 0}`;
            if (sig !== this.lineSig) {
                this.lineSig = sig;
                this.lineOk = !!(0, path_1.suggestLine)(this.sim, 'shaft', m);
            }
            return this.lineOk ? ['軸を引く', () => this.beginTool('shaft', m)] : d.deep ? ['蒸気機関を置く', () => this.beginTool('engine', m)] : ['水車を置く', () => this.beginTool('wheel', m)];
        }
        return ['見に行く', () => { if (!this.w.open(m.id))
                this.toast('そこへは歩いて行けません'); }];
    }
    // パイプがもうポンプにつながっているか。つながっていて水が来ないのは、ポンプが足りない時
    joined(m) { const s = this.sim, seen = new Set([m.id]), q = [m]; while (q.length)
        for (const [x, y] of s.around(q.pop())) {
            const n = s.machineAt(x, y);
            if (!n || seen.has(n.id) || (n.b !== 'pipe' && data_1.BUILDS[n.b].kind !== 'steam'))
                continue;
            if (n.b === 'pump')
                return true;
            seen.add(n.id);
            q.push(n);
        } return false; }
    dot(id, on) { const b = $(id), d = b.querySelector('.dot'); if (on && !d)
        b.append((0, dom_1.h)('span', { class: 'dot' })); if (!on && d)
        d.remove(); }
    // 上の帯のボタン。今すぐできる次の一歩だけを出す
    goalAct(g, cost, site) {
        const sim = this.sim, me = this.me;
        if (site)
            return ['運び込む', () => this.w.open(site.id)];
        if (!cost)
            return null;
        if (sim.can(me, cost))
            return g.make ? ['作る', () => this.s.send({ k: 'craft', r: g.make, n: data_1.RECIPES[g.make].item ? 10 : 1 })] : [data_1.LINE.has(g.build) ? '引く' : '置く', () => this.beginTool(g.build)];
        // 途中の部品が作れるなら、それを先に
        const step = (c, mult) => { for (const [i, n] of (0, sim_1.costList)(c)) {
            const need = n * mult - sim.have(me, i);
            if (need <= 0)
                continue;
            const id = Object.keys(data_1.RECIPES).find(k => data_1.RECIPES[k].item === i);
            if (!id || !sim.unlocked(id))
                continue;
            const r = data_1.RECIPES[id], t = Math.ceil(need / r.n);
            const deep = step(r.cost, t);
            if (deep)
                return deep;
            if (sim.can(me, r.cost))
                return [id, t];
        } return null; };
        const st = step(cost, g.build && data_1.LINE.has(g.build) ? 4 : 1);
        return st ? [`${data_1.RECIPES[st[0]].name}を作る`, () => this.s.send({ k: 'craft', r: st[0], n: st[1] })] : null;
    }
    // ---- 下の一覧 ----
    openSheet(kind, id) { this.closeChat(); this.closeMap(); this.snd.play('open'); this.sheet = { kind, id, sig: '' }; this.w.stop(); $('sheet').hidden = false; $('sheet').replaceChildren(); this.refresh(true); }
    closeSheet() { this.sheet = null; $('sheet').hidden = true; }
    refresh(force = false) {
        const sh = this.sheet;
        if (!sh || (this.touching && !force))
            return;
        const sim = this.sim, me = this.me, m = sh.id ? sim.byId.get(sh.id) : undefined;
        if (sh.id && !m) {
            this.closeSheet();
            return;
        }
        // 設定は、工場の数字が変わっても作り直さない。スクロールが上に戻ってしまうため
        const sig = JSON.stringify(sh.kind === 'menu' ? ['menu', [save_1.prefs.name, this.s.shared, this.party && [this.party.role, ...[...this.party.hi].map(([k, v]) => [v.name, this.party.net.alive(k)])]]] : [sh.kind, me.bag, me.tools, sim.w.goal, m && [m.b, sim.tun.get(m.id), m.in, m.out, m.fuel, m.done, m.lv, m.r, m.air !== undefined && m.air > 0, sim.net.get(m.id), sim.busy(m), m.on, m.s, m.c, sim.wet.has(m.id), sim.dry.has(m.id), sim.lines.get(m.id)?.to, data_1.BELTS.has(m.b) ? sim.rev : 0], sim.w.m.filter(x => x.b === 'store').map(x => x.in)]);
        if (sig === sh.sig) {
            this.tickSheet(m);
            return;
        }
        const same = !!sh.sig;
        sh.sig = sig;
        const el = $('sheet');
        const [title, body] = sh.kind === 'craft' ? this.craftSheet() : sh.kind === 'build' ? this.buildSheet() : sh.kind === 'tech' ? this.techSheet() : sh.kind === 'menu' ? this.menuSheet() : this.machineSheet(m);
        const next = (0, dom_1.h)('div', { class: 'body' }, ...body), old = el.querySelector('.body');
        if (same && old && sh.kind !== 'menu')
            (0, dom_1.morph)(old, next);
        else
            el.replaceChildren((0, dom_1.h)('div', { class: 'head' }, (0, dom_1.h)('h2', {}, title), (0, dom_1.h)('button', { class: 'quiet', onclick: () => this.closeSheet() }, '閉じる')), next);
        this.tickSheet(m);
    }
    tickSheet(m) { const wind = document.querySelector('#sheet .gauge.wind i'); if (wind && m)
        wind.style.width = `${Math.round((100 * m.air) / data_1.AIR_MAX)}%`; const g = document.querySelector('#sheet .gauge.live i'); if (g && m) {
        const d = (0, data_1.defOf)(m), l = this.sim.lines.get(m.id);
        g.style.width = d.kind === 'station' ? `${l ? Math.round((100 * (m.s === 0 ? (0, sim_1.total)(m.c) / d.cap : m.p / l.path.length / 10))) : 0}%` : `${Math.round((100 * m.p) / (d.kind === 'smelt' ? data_1.MELTS[m.r].time * 100 : d.time * (d.kind === 'maker' ? 100 : 1)))}%`;
    } }
    craftSheet() {
        const sim = this.sim, me = this.me, list = Object.entries(data_1.RECIPES).filter(([k, r]) => sim.unlocked(k) && !(r.tool && me.tools[r.tool])), tools = Object.keys(me.tools);
        return ['作る', [...list.reverse().map(([k, r]) => { const can = sim.can(me, r.cost), go = (n) => () => this.s.send({ k: 'craft', r: k, n }); return (0, dom_1.h)('div', { class: 'item', 'data-k': k }, this.icon(r.item || r.tool, 'big'), (0, dom_1.h)('div', {}, (0, dom_1.h)('div', { class: 't' }, r.name + (r.item ? `　${sim.have(me, r.item)}` : '')), (0, dom_1.h)('div', { class: 's' }, r.note), this.chips(r.cost)), (0, dom_1.h)('div', { class: 'acts' }, (0, dom_1.h)('button', { class: 'go', disabled: !can, onclick: go(1) }, '作る'), r.item ? (0, dom_1.h)('button', { disabled: !can, onclick: go(10) }, 'まとめて') : null)); }),
                ...(list.length ? [] : [(0, dom_1.h)('p', { class: 'msg' }, 'まだ作れる物はありません。先に石ころを拾いましょう。')]), ...(tools.length ? [(0, dom_1.h)('div', { class: 'item' }, (0, dom_1.h)('span', {}), (0, dom_1.h)('div', { class: 's' }, `持っている道具: ${tools.map(t => data_1.RECIPES[t].name).join('、')}`))] : [])]];
    }
    buildSheet() {
        const sim = this.sim, me = this.me, list = Object.entries(data_1.BUILDS).filter(([k]) => sim.unlocked(k)).reverse();
        if (!list.length)
            return ['建てる', [(0, dom_1.h)('p', { class: 'msg' }, 'まだ建てられる物はありません。上の目標を進めると増えます。')]];
        return ['建てる', [...list.map(([k, d]) => (0, dom_1.h)('div', { class: 'item', 'data-k': k }, this.pic(k), (0, dom_1.h)('div', {}, (0, dom_1.h)('div', { class: 't' }, d.name), (0, dom_1.h)('div', { class: 's' }, d.note), this.chips(d.cost)), (0, dom_1.h)('div', { class: 'acts' }, (0, dom_1.h)('button', { class: sim.can(me, d.cost) ? 'go' : '', onclick: () => this.beginTool(k) }, data_1.LINE.has(k) ? '引く' : '置く')))),
                ...(sim.w.m.length ? [(0, dom_1.h)('div', { class: 'btns' }, (0, dom_1.h)('button', { class: 'quiet', onclick: () => this.beginTool('erase') }, 'なぞって片付ける（材料は全部戻る）'))] : [])]];
    }
    techSheet() {
        const g = this.sim.w.goal;
        return ['技術', [(0, dom_1.h)('p', { class: 'dim msg' }, '困りごとを解くと、次の技術が見つかります。'), (0, dom_1.h)('ul', { class: 'chain' }, ...data_1.GOALS.slice(0, g + 1).map((q, i) => (0, dom_1.h)('li', { class: i < g ? 'done' : 'now' }, (0, dom_1.h)('div', { class: 'q' }, q.problem), (0, dom_1.h)('div', { class: 'a' }, i < g ? q.got : q.todo))), ...(g < data_1.GOALS.length - 1 ? [(0, dom_1.h)('li', {}, (0, dom_1.h)('div', { class: 'q' }, `この先に、あと${data_1.GOALS.length - 1 - g}個の困りごと`))] : [])),
                (0, dom_1.h)('p', { class: 'dim' }, `これからの時代: ${ERAS.map((e, i) => `${i + 1} ${e}`).join('、')}。この試作では、6の石炭と蒸気までを遊べます。水車は、銅と鉄より先に出てきます。`)]];
    }
    // 強化する所。ベルトは、つながっている分をまとめて強化する
    upBlock(m) {
        const sim = this.sim, all = data_1.BUILDS[m.b].up;
        if (!all || !sim.unlocked('upgrade') || (data_1.BUILDS[m.b].kind === 'site' && !m.done))
            return [];
        const u = sim.upgrade(m);
        if (!u)
            return [(0, dom_1.h)('p', { class: 'dim', 'data-k': 'max' }, '最高のレベルまで強化しました。')];
        const can = sim.can(this.me, u.cost);
        return [(0, dom_1.h)('div', { class: 'upg', 'data-k': 'up' + u.lv }, (0, dom_1.h)('div', { class: 't' }, `レベル${u.lv}に強化　${u.note}`), data_1.BELTS.has(m.b) ? (0, dom_1.h)('div', { class: 's' }, `つながっているベルト${u.all.length}マスを、まとめて強化します`) : null, this.chips(u.cost), (0, dom_1.h)('button', { class: 'go', disabled: !can, onclick: () => this.s.send({ k: 'up', id: m.id, lv: u.lv }) }, can ? '強化する' : '材料が足りません'))];
    }
    machineSheet(m) {
        const sim = this.sim, me = this.me, d = (0, data_1.defOf)(m), lv = m.lv || 1, name = d.name + (lv > 1 ? `　レベル${lv}` : ''), put = (item, n) => () => this.s.send({ k: 'put', id: m.id, item, n }), take = (item, n) => () => this.s.send({ k: 'take', id: m.id, item, n });
        const up = this.upBlock(m), row = (i, label, v) => (0, dom_1.h)('div', { class: 'line' }, this.icon(i), label, (0, dom_1.h)('b', {}, v));
        const net = sim.netInfo.get(m.id), rate = sim.net.get(m.id) || 0;
        if (d.kind === 'burner') {
            const from = d.from || data_1.BAKE.from, to = d.to || data_1.BAKE.to, A = data_1.ITEMS[from].name, Z = data_1.ITEMS[to].name, own = !!d.self, clay = m.in[from] || 0, out = m.out[to] || 0, hc = sim.have(me, from), room = sim.room(m, from), busy = sim.busy(m), st = busy ? '焼いています' : out >= d.capOut ? `焼けた${Z}を取り出してください` : clay && !m.fuel && !own ? '燃料がなくて止まっています' : !clay ? `${A}を入れてください` : '';
            const fuels = own ? [] : Object.keys(data_1.FUEL).filter(i => sim.have(me, i) > 0);
            return [name, [(0, dom_1.h)('p', { class: 'msg ' + (busy ? 'good' : clay && !m.fuel && !own ? 'badt' : '') }, st), (0, dom_1.h)('div', { class: 'gauge live' }, (0, dom_1.h)('i', {})), row(from, A, `${num(clay)} / ${num(d.capIn)}`), own ? null : row(m.b === 'fire' ? 'twig' : 'log', '燃料', `あと${m.fuel + (m.p > 0 ? 1 : 0)}個ぶん`), row(to, `焼けた${Z}`, `${num(out)} / ${num(d.capOut)}`),
                    (0, dom_1.h)('div', { class: 'btns' }, out ? (0, dom_1.h)('button', { class: 'go', 'data-k': 'take', onclick: take(to, 9999) }, `${Z}を取り出す`) : null, (0, dom_1.h)('button', { class: out ? '' : 'go', 'data-k': 'clay', disabled: !hc || room <= 0, onclick: put(from, 9999) }, hc ? `${A}を入れる（${num(Math.min(hc, Math.max(0, room)))}）` : `${A}を持っていません`), ...fuels.map(i => (0, dom_1.h)('button', { 'data-k': i, disabled: sim.room(m, i) <= 0, onclick: put(i, m.b === 'fire' ? 2 : 5 * [1, 4, 20][lv - 1]) }, `${data_1.ITEMS[i].name}をくべる`)), fuels.length || own ? null : (0, dom_1.h)('button', { 'data-k': 'none', disabled: true }, '燃料の枝か丸太がありません')), ...up].filter(Boolean)];
        }
        if (d.kind === 'smelt') {
            const c = data_1.MELTS[m.r], cost = (0, sim_1.costList)(c.cost), out = (0, sim_1.total)(m.out), air = m.air || 0, wind = !d.power, busy = sim.busy(m), short = cost.filter(([i, n]) => (m.in[i] || 0) < n), full = out + c.n > d.capOut, list = d.melts.filter(k => k === 'ironc' ? !!sim.w.stats['got.coal'] : data_1.BUILDS[m.b].hide || sim.w.goal >= gi(k));
            const st = busy ? `${c.name}をとかしています` : full ? `できた${c.name}を取り出してください` : short.length ? `${short.map(([i]) => data_1.ITEMS[i].name).join('と')}が足りません` : wind ? '風がなくて止まっています' : '力が届いていません。木の軸でつなぎます';
            // 今ある材料で、いっぺんに何回ぶん入れられるか
            let sets = 1e9;
            for (const [i, n] of cost)
                sets = Math.min(sets, Math.floor(((m.in[i] || 0) + sim.have(me, i)) / n), Math.floor(d.capIn / n));
            const add = cost.map(([i, n]) => [i, Math.max(0, n * sets - (m.in[i] || 0))]).filter(q => q[1] > 0), miss = cost.filter(([i, n]) => (m.in[i] || 0) + sim.have(me, i) < n);
            return [name, [list.length > 1 ? (0, dom_1.h)('div', { class: 'tabs' }, ...list.map(k => (0, dom_1.h)('button', { 'data-k': 'm-' + k, class: m.r === k ? 'go' : 'quiet', onclick: () => this.s.send({ k: 'set', id: m.id, r: k }) }, this.icon(data_1.MELTS[k].to), data_1.MELTS[k].name))) : null,
                    (0, dom_1.h)('p', { class: 'msg ' + (busy ? 'good' : 'badt') }, st), (0, dom_1.h)('div', { class: 'gauge live' }, (0, dom_1.h)('i', {})), ...cost.map(([i, n]) => row(i, `${data_1.ITEMS[i].name}　1回に${n}`, `${num(m.in[i] || 0)} / ${num(d.capIn)}`)), row(c.to, `できた${c.name}　1回に${c.n}`, `${num(m.out[c.to] || 0)} / ${num(d.capOut)}`),
                    ...(wind ? [(0, dom_1.h)('div', { class: 'line' }, this.icon('wind'), '風', (0, dom_1.h)('b', {}, air ? '届いています' : 'ありません')), (0, dom_1.h)('div', { class: 'gauge wind' }, (0, dom_1.h)('i', {}))] : net ? [row('power', '使う力 / 届く力', `${net.use} / ${net.have}`)] : []),
                    (0, dom_1.h)('div', { class: 'btns' }, wind ? (0, dom_1.h)('button', { 'data-k': 'pump', class: !short.length && !air ? 'go' : '', onclick: () => { this.s.send({ k: 'pump', id: m.id }); this.snd.play('pump', 1, 90); } }, 'ふいごを押す') : null, out ? (0, dom_1.h)('button', { class: 'go', 'data-k': 'take', onclick: () => { for (const [i] of (0, sim_1.costList)(this.sim.byId.get(m.id)?.out || {}))
                            this.s.send({ k: 'take', id: m.id, item: i, n: 9999 }); } }, '取り出す') : null, (0, dom_1.h)('button', { 'data-k': 'fill', class: short.length && add.length ? 'go' : '', disabled: !add.length, onclick: () => { for (const [i, n] of add)
                            this.s.send({ k: 'put', id: m.id, item: i, n }); } }, add.length ? `材料を入れる（${num(sets)}回ぶん）` : miss.length ? `${miss.map(([i]) => data_1.ITEMS[i].name).join('と')}がありません` : '材料はいっぱいです')), ...up].filter(Boolean)];
        }
        if (d.kind === 'bellows') {
            const next = sim.around(m).some(([x, y]) => { const n = sim.machineAt(x, y); return !!n && n.air !== undefined && !data_1.BUILDS[n.b].power; });
            return [name, [(0, dom_1.h)('p', { class: 'msg ' + (next && rate ? 'good' : 'badt') }, !next ? '炉がとなりにありません。炉にくっつけて置き直します' : !rate ? '水車の力が届いていません。木の軸でつなぎます' : rate < 100 ? `力が足りず、${rate}%の速さで風を送っています` : '炉に風を送っています'), net ? row('power', '使う力 / 届く力', `${net.use} / ${net.have}`) : null].filter(Boolean)];
        }
        if (d.kind === 'store') {
            const items = (0, sim_1.costList)(m.in), mine = (0, sim_1.costList)(me.bag), fits = mine.some(([i]) => sim.room(m, i) > 0);
            return [name, [(0, dom_1.h)('div', { class: 'line' }, 'しまえる数', (0, dom_1.h)('b', {}, `1種類につき ${num(d.cap)}個`)), items.length ? (0, dom_1.h)('div', { class: 'grid' }, ...items.map(([i, k]) => (0, dom_1.h)('button', { 'data-k': i, onclick: take(i, 10) }, this.icon(i), (0, dom_1.h)('span', {}, data_1.ITEMS[i].name, (0, dom_1.h)('b', { class: k >= d.cap ? 'fullt' : '' }, k >= d.cap ? `${num(k)} 満` : num(k)))))) : (0, dom_1.h)('p', { class: 'msg' }, 'まだ空です。'), items.length ? (0, dom_1.h)('p', { class: 'dim' }, '触ると10個ずつ取り出します。中の材料は、取り出さなくても作る時に使えます。') : null,
                    (0, dom_1.h)('div', { class: 'btns' }, (0, dom_1.h)('button', { class: 'go', disabled: !fits, onclick: () => { for (const [i, k] of (0, sim_1.costList)(this.me.bag))
                            this.s.send({ k: 'put', id: m.id, item: i, n: k }); } }, '持ち物を全部しまう')), ...up].filter(Boolean)];
        }
        if (d.kind === 'site' && !m.done) {
            const needs = (0, sim_1.costList)(d.needs).filter(([i, n]) => (m.in[i] || 0) < n), ready = needs.filter(([i]) => sim.have(me, i) > 0);
            return [name, [(0, dom_1.h)('p', { class: 'msg' }, 'みんなで材料を運び込むと完成します。倉庫の中の材料も使えます。'), ...(0, sim_1.costList)(d.needs).map(([i, n]) => { const v = m.in[i] || 0; return (0, dom_1.h)('div', {}, row(i, data_1.ITEMS[i].name, `${v} / ${n}`), (0, dom_1.h)('div', { class: 'gauge' }, (0, dom_1.h)('i', { style: `width:${(100 * v) / n}%` }))); }), (0, dom_1.h)('div', { class: 'btns' }, (0, dom_1.h)('button', { class: 'go', disabled: !ready.length, onclick: () => { for (const [i, n] of (0, sim_1.costList)(d.needs))
                            if (this.sim.have(this.me, i) > 0 && this.sim.room(this.sim.byId.get(m.id) || m, i) > 0)
                                this.s.send({ k: 'put', id: m.id, item: i, n }); } }, ready.length ? 'ある分を運び込む' : '運び込める材料がありません')), ...up]];
        }
        if (data_1.BELTS.has(m.b)) {
            const known = data_1.ITEM_IDS.filter(i => i === m.r || (sim.w.stats['got.' + i] || 0) > 0 || (sim.w.stats['auto.' + i] || 0) > 0 || sim.w.m.some(q => q.b === 'store' && q.in[i])), at0 = (dx, dy) => sim.machineAt(m.x + dx, m.y + dy), side = [at0(0, -1), at0(1, 0), at0(0, 1), at0(-1, 0)];
            const pick = () => (0, dom_1.h)('div', { class: 'grid' }, ...known.map(i => (0, dom_1.h)('button', { 'data-k': 'r-' + i, class: m.r === i ? 'on' : '', 'aria-pressed': m.r === i ? 'true' : 'false', onclick: () => this.s.send({ k: 'set', id: m.id, r: sim.byId.get(m.id)?.r === i ? 'none' : i }) }, this.icon(i), (0, dom_1.h)('span', {}, data_1.ITEMS[i].name, m.b === 'outlet' ? (0, dom_1.h)('b', {}, num(sim.w.m.reduce((n, q) => n + (q.b === 'store' && sim.around(m).some(([x, y]) => sim.machineAt(x, y) === q) ? q.in[i] || 0 : 0), 0))) : null)))), who = m.r && data_1.ITEMS[m.r] ? data_1.ITEMS[m.r].name : '';
            if (m.b === 'split') {
                const n = side.filter((q, a) => !!q && (sim.flows(m, q, a) || (!data_1.BELTS.has(q.b) && !!q.in))).length;
                return [name, [(0, dom_1.h)('p', { class: 'msg ' + (n > 1 ? 'good' : 'badt') }, n > 1 ? `${n}つの先へ、1つずつ順番に流します。詰まった先は飛ばします。` : '分ける先が足りません。ここから横へ、ベルトをなぞって引きます。'), (0, dom_1.h)('div', { class: 'btns' }, (0, dom_1.h)('button', { class: n > 1 ? '' : 'go', 'data-k': 'draw', onclick: () => this.beginTool('belt') }, 'ベルトを引く')), ...up]];
            }
            if (m.b === 'sort')
                return [name, [(0, dom_1.h)('p', { class: 'msg ' + (who ? 'good' : 'badt') }, who ? `${who}だけを横へ出し、ほかはまっすぐ流します。` : '横へ出す素材を選んでください。'), pick(), (0, dom_1.h)('div', { class: 'btns' }, (0, dom_1.h)('button', { 'data-k': 'draw', onclick: () => this.beginTool('belt') }, 'ベルトを引く')), ...up]];
            if (m.b === 'outlet') {
                const st = side.some(q => q?.b === 'store'), to = side.some((q, a) => !!q && q.b !== 'store' && (sim.flows(m, q, a) || (!data_1.BELTS.has(q.b) && !!q.in && (!m.r || (0, path_1.accepts)(sim, q, m.r)))));
                return [name, [(0, dom_1.h)('p', { class: 'msg ' + (st && who && to ? 'good' : 'badt') }, !st ? 'となりに倉庫がありません。倉庫にくっつけて置き直します。' : !who ? '倉庫から出す素材を選んでください。' : !to ? `${who}を出す先がありません。ここからベルトを引きます。` : `${who}を、倉庫から出し続けます。`), pick(), (0, dom_1.h)('p', { class: 'dim' }, '炉へ材料を送る時は、材料ごとに別のベルトにすると詰まりません。'), (0, dom_1.h)('div', { class: 'btns' }, (0, dom_1.h)('button', { class: st && who && !to ? 'go' : '', 'data-k': 'draw', onclick: () => this.beginTool('belt', sim.byId.get(m.id)) }, 'ベルトを引く')), ...up]];
            }
            if (m.b === 'under') {
                const e = sim.byId.get(sim.tun.get(m.id)), n = e ? Math.abs(e.x - m.x) + Math.abs(e.y - m.y) - 1 : 0;
                return [name, [(0, dom_1.h)('p', { class: 'msg ' + (e ? 'good' : 'badt') }, e ? `${m.r === 'in' ? '入り口' : '出口'}です。地下を${n}マスくぐっています。` : m.r === 'in' ? '出口が見つかりません。ここから先へ、もう一度なぞって引きます。' : '入り口が見つかりません。もう一度なぞって引きます。'), (0, dom_1.h)('p', { class: 'dim' }, `このレベルでは${d.reach}マスまでくぐれます。強化した分だけ、遠くまでくぐれます。`), ...up]];
            }
            const can = (b) => sim.unlocked(b) ? (0, dom_1.h)('div', { class: 'item', 'data-k': 'to-' + b }, this.pic(b), (0, dom_1.h)('div', {}, (0, dom_1.h)('div', { class: 't' }, `ここを${data_1.BUILDS[b].name}にする`), this.chips(data_1.BUILDS[b].cost)), (0, dom_1.h)('div', { class: 'acts' }, (0, dom_1.h)('button', { disabled: !sim.can(me, data_1.BUILDS[b].cost), onclick: () => this.s.send({ k: 'build', b, x: m.x, y: m.y }) }, '置く'))) : null;
            return [name, [(0, dom_1.h)('p', { class: 'msg' }, lv > 1 ? `${d.up[lv - 2].note}になっています。` : `${d.note}。`), can('split'), can('sort'), ...up].filter(Boolean)];
        }
        if (d.kind === 'steam') {
            const coal = m.in.coal || 0, hc = sim.have(me, 'coal'), room = sim.room(m, 'coal'), pump = m.b === 'pump', wet = pump || sim.wet.has(m.id), lit = coal || m.p, use = pump || !!net?.use;
            const st = !wet ? (!lit ? '水も石炭もありません' : this.joined(m) ? 'つながっているポンプが止まっているか、足りません' : '水が届いていません。ポンプからパイプを引きます') : !lit ? '石炭がなくて止まっています' : pump ? '地下の水をくみ上げています' : use ? '力を出しています' : '湯がわいています。木の軸で機械につなぎます';
            const near = pump ? sim.w.m.filter(q => data_1.BUILDS[q.b].deep && sim.dry.has(q.id) && Math.max(Math.abs(q.x - m.x), Math.abs(q.y - m.y)) <= data_1.DRY).length : 0;
            return [name, [(0, dom_1.h)('p', { class: 'msg ' + (wet && lit ? 'good' : 'badt') }, st), (0, dom_1.h)('div', { class: 'gauge live' }, (0, dom_1.h)('i', {})), row('coal', '石炭', `${num(coal)} / ${num(d.capIn)}`), pump ? (0, dom_1.h)('div', { class: 'line' }, '送れる水', (0, dom_1.h)('b', {}, `蒸気機関${data_1.WET}台分`)) : (0, dom_1.h)('div', { class: 'line' }, this.icon('pipe'), '水', (0, dom_1.h)('b', {}, wet ? '届いています' : 'ありません')), pump ? (0, dom_1.h)('div', { class: 'line' }, '水をぬいている採掘機', (0, dom_1.h)('b', {}, `${near}台`)) : row('power', '使う力 / 届く力', `${net?.use || 0} / ${net?.have || 0}`),
                    (0, dom_1.h)('div', { class: 'btns' }, (0, dom_1.h)('button', { class: lit ? '' : 'go', 'data-k': 'coal', disabled: !hc || room <= 0, onclick: put('coal', 9999) }, room <= 0 ? '石炭はいっぱいです' : hc ? `石炭を入れる（${num(Math.min(hc, room))}）` : '石炭を持っていません')), (0, dom_1.h)('p', { class: 'dim' }, pump ? `石炭1個で1分動きます。まわり${data_1.DRY}マスまでの採掘機が、深く掘れるようになります。` : '石炭1個で20秒動きます。力を使う機械がない時は、石炭を使いません。くっついたポンプと、石炭を分け合います。'), ...up].filter(Boolean)];
        }
        if (d.kind === 'station') {
            const load = m.r === 'load', l = sim.lines.get(m.id), box = (load ? m.in : m.out), items = (0, sim_1.costList)(box), from = load ? 0 : sim.w.m.filter(q => sim.lines.get(q.id)?.to === m.id).length, mine = (0, sim_1.costList)(me.bag).some(([i]) => sim.room(m, i) > 0);
            const st = load ? (!l ? '線路が、降ろす駅までつながっていません' : m.s === 1 ? '機関車が荷物を運んでいます' : m.s === 2 ? '機関車が帰ってきます' : (0, sim_1.total)(m.c) ? '荷物を積んでいます' : '荷物が届くのを待っています') : from ? 'つながっています。届いた物を、となりの倉庫や機械に入れます' : '線路が、積む駅までつながっていません';
            return [name, [(0, dom_1.h)('div', { class: 'tabs' }, ...[['load', '積む駅'], ['drop', '降ろす駅']].map(([k, t]) => (0, dom_1.h)('button', { 'data-k': 's-' + k, class: m.r === k ? 'go' : 'quiet', onclick: () => this.s.send({ k: 'set', id: m.id, r: k }) }, t))), (0, dom_1.h)('p', { class: 'msg ' + (l || from ? 'good' : 'badt') }, st), load ? (0, dom_1.h)('div', { class: 'gauge live' }, (0, dom_1.h)('i', {})) : null,
                    load ? (0, dom_1.h)('div', { class: 'line' }, '機関車の荷物', (0, dom_1.h)('b', {}, `${num((0, sim_1.total)(m.c))} / ${num(d.cap)}`)) : null, items.length ? (0, dom_1.h)('div', { class: 'grid' }, ...items.map(([i, k]) => (0, dom_1.h)('button', { 'data-k': i, onclick: take(i, 9999) }, this.icon(i), (0, dom_1.h)('span', {}, data_1.ITEMS[i].name, (0, dom_1.h)('b', {}, num(k)))))) : (0, dom_1.h)('p', { class: 'dim' }, load ? '採掘機やベルトをくっつけると、荷物が集まります。' : '今は空です。'),
                    load ? (0, dom_1.h)('div', { class: 'btns' }, (0, dom_1.h)('button', { class: 'go', disabled: !mine, onclick: () => { for (const [i, k] of (0, sim_1.costList)(this.me.bag))
                            this.s.send({ k: 'put', id: m.id, item: i, n: k }); } }, '持ち物を全部のせる')) : null, ...up].filter(Boolean)];
        }
        if (d.kind === 'maker') {
            const it = (0, sim_1.itemOf)(m), out = m.out[it] || 0, full = out >= d.capOut, dry = !d.deep || sim.dry.has(m.id), st = !dry ? `地下の水がぬけていません。${data_1.DRY}マス以内で蒸気ポンプを動かします` : !rate ? (d.deep ? '力が届いていません。蒸気機関から木の軸でつなぎます' : '力が届いていません。木の軸でつなぎます') : full ? (d.deep ? 'いっぱいで止まっています。ベルトか駅をくっつけて運びます' : 'いっぱいで止まっています。ベルトで倉庫へ運びます') : rate < 100 ? `力が足りず、${rate}%の速さで動いています` : '動いています';
            return [name, [(0, dom_1.h)('p', { class: 'msg ' + (rate && dry && !full ? 'good' : 'badt') }, st), (0, dom_1.h)('div', { class: 'gauge live' }, (0, dom_1.h)('i', {})), row(it, `できた${data_1.ITEMS[it].name}`, `${out} / ${d.capOut}`), row(it, '1分に作る数', `${dry ? Math.round((600 / d.time) * rate / 100) : 0}個`), net && net.have ? row('power', '使う力 / 届く力', `${net.use} / ${net.have}`) : null, (0, dom_1.h)('div', { class: 'btns' }, (0, dom_1.h)('button', { class: 'go', disabled: !out, onclick: take(it, 9999) }, '取り出す')), ...up].filter(Boolean)];
        }
        return [name, [(0, dom_1.h)('p', { class: 'msg' }, lv > 1 ? `${d.up[lv - 2].note}${d.power ? 'を出しています' : 'になっています'}。` : `${d.note}。`), net ? row('power', '使う力 / 届く力', `${net.use} / ${net.have}`) : null, net && net.use > net.have && net.have ? (0, dom_1.h)('p', { class: 'badt msg' }, '機械が多くて力が足りません。水車か蒸気機関を強化するか、増やしてつなぎます。') : null, ...up].filter(Boolean)];
    }
    menuSheet() {
        const slots = (0, dom_1.h)('div', {});
        this.store.list(this.s.id).then(l => slots.append(...(l.length ? l.map(i => (0, dom_1.h)('div', { class: 'item' }, (0, dom_1.h)('span', {}), (0, dom_1.h)('div', {}, (0, dom_1.h)('div', { class: 't' }, new Date(i.at).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' })), (0, dom_1.h)('div', { class: 's' }, `遊んだ時間 ${time(i.play * 100)}`)), (0, dom_1.h)('div', { class: 'acts' }, (0, dom_1.h)('button', { onclick: () => this.confirm('このセーブに戻しますか？', this.s.shared ? '全員の世界が戻ります。今の世界は、控えとして残ります。' : '今の世界は、控えとして残ります。', '戻す', async () => { const f = await this.store.load(this.s.id, i.slot); if (!f)
                return this.toast('このセーブは読めませんでした'); this.closeSheet(); const q = this.party; if (q && q.role !== 'host')
                return this.toast('今は友だちのスマホが世界を進めているので、戻せません'); this.s.backup(); const now = this.sim.w.play; if (q) {
                this.s.sim = new sim_1.Sim(f.world);
                this.sim.w.play = now;
                q.restart();
                this.goalSig = this.bagSig = '';
                this.w.unstick();
            }
            else {
                this.begin(f.id, f.world, this.s.epoch + 1);
                this.sim.w.play = now;
            } this.s.save(); this.toast('前のセーブに戻しました'); }) }, '戻す')))) : [(0, dom_1.h)('p', { class: 'dim' }, '控えは、遊んでいる間に5分ごとに自動で残ります。')])));
        const p = this.party, friends = p ? [...p.hi].filter(([k]) => p.net.peers.has(k)).map(([k, v]) => { const q = p.net.peers.get(k); return (0, dom_1.h)('div', { class: 'line' }, `${v.name}さん`, (0, dom_1.h)('b', { class: p.net.alive(k) ? 'good' : 'dim' }, p.net.alive(k) ? 'つながっています' : q.away ? '画面を離れています' : 'つなぎ直しています')); }) : [];
        const others = save_1.prefs.worlds().filter(w => w.id !== this.s.id);
        return ['設定', [(0, dom_1.h)('h2', {}, '友だちと遊ぶ'), ...friends, (0, dom_1.h)('p', { class: 'dim' }, this.s.shared ? '誰かが遊んでいる時に、招待リンクから入れます。全員が閉じている間も、機械は8時間まで働きます。右上の「話す」で、文字を送り合えます。' : '招待リンクを送ると、4人まで同じ世界で遊べます。'), (0, dom_1.h)('div', { class: 'btns' }, (0, dom_1.h)('button', { class: 'go', onclick: () => { this.closeSheet(); this.invite(); } }, this.s.shared ? '招待リンクを送る' : '友だちを招待する'), this.s.shared ? (0, dom_1.h)('button', { onclick: () => { const name = (0, dom_1.h)('input', { id: 'name', maxlength: '8' }); name.value = save_1.prefs.name; const c = this.cover((0, dom_1.h)('h2', {}, '名前を変える'), name, (0, dom_1.h)('div', { class: 'btns' }, (0, dom_1.h)('button', { class: 'go', onclick: () => { save_1.prefs.name = name.value.trim() || '名なし'; c.remove(); this.setName(); } }, '決定'))); } }, `名前: ${save_1.prefs.name}`) : null), (0, dom_1.h)('h2', {}, 'セーブ'), (0, dom_1.h)('p', { class: 'dim' }, `遊んだ時間 ${time(this.sim.w.play * 100)}。約20秒ごとと、画面を閉じる時に、この端末へ自動で保存します。`), (0, dom_1.h)('div', { class: 'btns' }, (0, dom_1.h)('button', { onclick: () => { this.sync(true); this.toast(this.s.save() ? '保存しました' : '保存できませんでした。端末の空きを確かめてください'); } }, '今すぐ保存'), (0, dom_1.h)('button', { onclick: () => { this.v.k = this.zoom0(); save_1.prefs.zoom = 0; this.closeSheet(); } }, '大きさを元に戻す')), (0, dom_1.h)('p', { class: 'dim' }, '2本の指で広げると大きく、つまむと小さく見えます。'), ...this.volBlock(), (0, dom_1.h)('h2', {}, '前のセーブ'), slots,
                ...(others.length ? [(0, dom_1.h)('h2', {}, 'ほかの世界'), ...others.map(w => (0, dom_1.h)('div', { class: 'item' }, (0, dom_1.h)('span', {}), (0, dom_1.h)('div', {}, (0, dom_1.h)('div', { class: 't' }, w.shared ? '友だちとの世界' : '1人の世界'), (0, dom_1.h)('div', { class: 's' }, `遊んだ時間 ${time(w.play * 100)}、最後は${new Date(w.at).toLocaleDateString('ja-JP')}`)), (0, dom_1.h)('div', { class: 'acts' }, (0, dom_1.h)('button', { onclick: () => { this.s.save(); save_1.prefs.last = w.id; location.reload(); } }, '開く'))))] : []),
                (0, dom_1.h)('div', { class: 'btns' }, (0, dom_1.h)('button', { class: 'warn', onclick: () => this.confirm('新しい世界を始めますか？', '最初から始まります。今の世界は「ほかの世界」から開けます。', '始める', () => { this.closeSheet(); this.s.save(); this.party?.stop(); this.begin((0, save_1.rid)(16), (0, sim_1.newWorld)(7), 1); save_1.prefs.last = this.s.id; this.s.save(); }) }, '新しい世界を始める')), (0, dom_1.h)('p', { class: 'dim' }, `${config_1.APP_NAME} 試作 版 0e7967af`), (0, dom_1.h)('div', { class: 'btns' }, (0, dom_1.h)('button', { class: 'quiet', onclick: () => this.reopen() }, '開き直す（新しい版にする）'))]];
    }
    volBlock() {
        const LV = [['切', 0], ['小', 30], ['中', 60], ['大', 100]], names = [['se', '効果音'], ['env', '機械と川の音'], ['bgm', 'BGM']], box = (0, dom_1.h)('div', { id: 'vols' });
        const draw = () => box.replaceChildren(...names.map(([k, n]) => (0, dom_1.h)('div', { class: 'vol' }, (0, dom_1.h)('span', {}, n), (0, dom_1.h)('div', { class: 'tabs' }, ...LV.map(([t, v]) => (0, dom_1.h)('button', { 'data-k': k + v, class: this.snd.vol[k] === v ? 'go' : 'quiet', 'aria-label': `${n} ${t}`, onclick: () => { const q = { ...this.snd.vol, [k]: v }; save_1.prefs.vol = q; this.snd.set(q); draw(); if (k === 'se')
                this.snd.play('put'); } }, t))))));
        draw();
        return [(0, dom_1.h)('h2', {}, '音'), box, (0, dom_1.h)('p', { class: 'dim' }, 'スマホを消音にしていると、鳴らないことがあります。')];
    }
    confirm(title, text, yes, f) { const c = this.cover((0, dom_1.h)('h2', {}, title), (0, dom_1.h)('p', {}, text), (0, dom_1.h)('div', { class: 'btns' }, (0, dom_1.h)('button', { class: 'warn', onclick: () => { c.remove(); f(); } }, yes), (0, dom_1.h)('button', { class: 'quiet', onclick: () => c.remove() }, 'やめる'))); }
    // ベルトの新しい部品の案内。使えるようになっている人に、一度だけ見せる
    beltNews() {
        if (save_1.prefs.seen('belts') || !this.sim.unlocked('split'))
            return;
        save_1.prefs.see('belts');
        const row = (b, t) => (0, dom_1.h)('div', { class: 'item' }, this.pic(b), (0, dom_1.h)('div', {}, (0, dom_1.h)('div', { class: 't' }, data_1.BUILDS[b].name), (0, dom_1.h)('div', { class: 's' }, t)), (0, dom_1.h)('span', {}));
        const c = this.cover((0, dom_1.h)('h2', {}, 'ベルトの部品が増えました'), row('split', 'ベルトの途中に置くと、先が分かれます。'), row('under', '線がほかのベルトと交わると、自動で地下をくぐります。'), ...(this.sim.unlocked('sort') ? [row('sort', '選んだ素材だけを、横へ出します。'), row('outlet', '選んだ素材を、倉庫からベルトへ出します。')] : []), (0, dom_1.h)('p', { class: 'dim' }, '「建てる」の木のベルトを開くと、ほかの部品へも切りかえられます。'), (0, dom_1.h)('div', { class: 'btns' }, (0, dom_1.h)('button', { class: 'go', onclick: () => c.remove() }, 'わかった')));
    }
    showAway() { const a = this.s.awayInfo; if (!a)
        return; this.s.awayInfo = null; this.goalSig = ''; const c = this.cover((0, dom_1.h)('h2', {}, '留守の間にできた物'), (0, dom_1.h)('p', {}, `${time(a.ms)}ぶん、機械が働きました。${a.capped ? '（進むのは8時間までです）' : ''}`), (0, dom_1.h)('div', { class: 'chips' }, ...a.gain.map(([i, n]) => (0, dom_1.h)('span', { class: 'chip ok' }, this.icon(i), `${data_1.ITEMS[i].name} +${num(n)}`))), a.full ? (0, dom_1.h)('p', { class: 'dim' }, '途中で倉庫がいっぱいになった物があります。倉庫を触って強化すると、もっとたまります。') : null, a.noFuel ? (0, dom_1.h)('p', { class: 'dim' }, 'かまどは燃料が切れて止まっています。') : null, a.noCoal ? (0, dom_1.h)('p', { class: 'dim' }, '石炭が切れて止まった、蒸気の機械があります。採掘機にくっつけて置くと、石炭がそのまま入ります。') : null, (0, dom_1.h)('div', { class: 'btns' }, (0, dom_1.h)('button', { class: 'go', onclick: () => c.remove() }, '続ける'))); }
    // 時代の終わりの画面
    finish(id) {
        const st = this.sim.w.stats, chip = (i, t) => (0, dom_1.h)('span', { class: 'chip' }, this.icon(i), t), stone = chip('stone', `機械が割った石 ${num(st['auto.stone'] || 0)}`), iron = chip('iron', `作った鉄 ${num(st['got.iron'] || 0)}`);
        const [title, text, chips, next] = {
            big: ['大水車が回り始めました！', '何も持っていなかった所から、川の力で動く工場ができました。次は、装置を触って強化できます。', [stone], '大水車には、機械を10台つなげます。'],
            blast: ['製鉄炉に火が入りました！', '石ころを拾う所から始めて、鉄をたくさん作れる工場になりました。次は、地面の下の黒い石を探します。', [stone, iron], '木の軸で水車の力を届け、鉄鉱石と木炭を入れると動きます。'],
            works: ['蒸気の工場が動き始めました！', '川のない所でも、石炭と水で工場が動くようになりました。今の試作の目標は、これで全部です。', [chip('coal', `機械が掘った石炭 ${num(st['auto.coal'] || 0)}`), chip('part', `鉄道で運んだ荷物 ${num(st['rail.moved'] || 0)}`), iron], '蒸気機関の力を届け、鉄と青銅を入れると、部品とパイプを作り続けます。このまま工場を広げて遊べます。'],
        }[id];
        const c = this.cover((0, dom_1.h)('h2', {}, title), (0, dom_1.h)('p', {}, text), (0, dom_1.h)('div', { class: 'chips' }, (0, dom_1.h)('span', { class: 'chip' }, `遊んだ時間 ${time(this.sim.w.play * 100)}`), ...chips), (0, dom_1.h)('p', { class: 'dim' }, next), (0, dom_1.h)('div', { class: 'btns' }, (0, dom_1.h)('button', { class: 'go', onclick: () => c.remove() }, '続けて遊ぶ')));
    }
    openMachine(id) { const m = this.sim.byId.get(id); if (!m)
        return; if (m.b === 'shaft' || m.b === 'bridge' || m.b === 'pipe' || m.b === 'rail')
        return; if (m.b === 'belt' && !this.sim.unlocked('upgrade'))
        return; this.openSheet('machine', id); }
    openMap() {
        this.closeSheet();
        this.closeChat();
        this.w.stop();
        this.stick = null;
        this.mapOn = true;
        this.snd.play('open');
        const el = $('map'), c = mk(this.atlas.size, this.atlas.size);
        this.mapBox = c;
        c.className = 'atlas';
        c.addEventListener('click', e => { const r = c.getBoundingClientRect(); this.goTo(Math.floor(((e.clientX - r.left) / r.width) * map_1.W), Math.floor(((e.clientY - r.top) / r.height) * map_1.H)); });
        const key = (color, t) => (0, dom_1.h)('span', {}, (0, dom_1.h)('i', { style: `background:${color}` }), t), C = this.atlas.key;
        el.replaceChildren((0, dom_1.h)('div', { class: 'head' }, (0, dom_1.h)('h2', {}, '地図'), (0, dom_1.h)('button', { class: 'quiet', onclick: () => this.closeMap() }, '閉じる')), (0, dom_1.h)('div', { class: 'frame' }, c), (0, dom_1.h)('div', { class: 'keys' }, key(C.me, '自分'), this.party && this.party.count > 1 ? key(C.mate, '友だち') : null, this.mark ? key(C.goal, '次に行く所') : null, key(C.mach, '装置'), key(C.copper, '銅鉱石'), key(C.tin, 'すず鉱石'), key(C.iron, '鉄鉱石'), key(C.coal, '石炭'), this.sim.unlocked('rail') ? key(C.rail, '線路') : null, key(C.rock, '石'), key(C.clay, '粘土')), (0, dom_1.h)('p', { class: 'dim' }, '行きたい所を触ると、そこまで歩きます。'));
        el.hidden = false;
        this.drawMap();
    }
    closeMap() { if (!this.mapOn)
        return; this.mapOn = false; this.mapBox = null; $('map').hidden = true; $('map').replaceChildren(); }
    drawMap() { if (this.mapBox)
        this.atlas.draw(this.mapBox.getContext('2d'), this.sim, this.people(), this.mark); }
    goTo(x, y) { const p = this.w.route((a, b) => Math.hypot(a - x, b - y) < 1) || this.w.route((a, b) => Math.hypot(a - x, b - y) < 4); this.closeMap(); if (!p) {
        this.toast('そこへは歩いて行けません');
        return;
    } this.w.stop(); this.w.path = p; this.w.act = { t: 'go' }; }
    // まわりの音。近い物ほど大きい
    around() {
        const out = {};
        if (!this.started || this.s.paused || !this.snd.on || !this.snd.vol.env) {
            this.snd.around(out);
            return;
        }
        const s = this.sim, x0 = this.w.x, y0 = this.w.y, R = 11;
        const add = (k, d, v) => { const q = d < R ? v * (1 - d / R) ** 1.6 : 0; out[k] = 1 - (1 - (out[k] || 0)) * (1 - q); };
        for (const m of s.w.m) {
            if (Math.abs(m.x - x0) > R + 3 || Math.abs(m.y - y0) > R + 3)
                continue;
            const d = data_1.BUILDS[m.b];
            if (d.w < 2 && m.b !== 'fire')
                continue;
            const l = Math.max(0, Math.hypot(m.x + d.w / 2 - x0, m.y + d.h / 2 - y0) - 1.5);
            if (d.kind === 'source' || (d.kind === 'site' && m.done))
                add('wheel', l, .55);
            else if (d.kind === 'maker') {
                if (s.busy(m))
                    add(m.b === 'logger' ? 'saw' : 'crusher', l, m.b === 'digger' ? .25 : .45);
            }
            else if (d.kind === 'steam') {
                if (m.on && (!d.power || s.netInfo.get(m.id).use > 0))
                    add('steam', l, d.power ? .5 : .35);
            }
            else if (d.kind === 'burner' || d.kind === 'smelt') {
                if (s.busy(m))
                    add('fire', l, m.b === 'fire' ? .35 : .5);
            }
            else if (d.kind === 'bellows' && s.net.get(m.id))
                add('bellows', l, .4);
        }
        for (const [id, l] of s.lines) {
            const m = s.byId.get(id);
            if (!m.s)
                continue;
            const i = l.path[Math.max(0, Math.min(l.path.length - 1, Math.floor((m.s === 2 ? l.path.length * 10 - m.p : m.p) / 10)))];
            add('train', Math.hypot((i % map_1.W) + .5 - x0, ((i / map_1.W) | 0) + .5 - y0), .55);
        }
        let wd = 99;
        const cx = Math.floor(x0), cy = Math.floor(y0);
        for (let y = cy - 9; y <= cy + 9; y++)
            for (let x = cx - 9; x <= cx + 9; x++)
                if ((0, map_1.inMap)(x, y) && (s.map.terr[(0, map_1.at)(x, y)] === data_1.T.water || s.map.terr[(0, map_1.at)(x, y)] === data_1.T.shallow))
                    wd = Math.min(wd, Math.hypot(x + .5 - x0, y + .5 - y0));
        if (wd < 99)
            add('river', wd, .6);
        this.snd.around(out);
    }
    saying(pid) { const q = this.says.get(pid); if (!q)
        return undefined; if (q.until < this.now) {
        this.says.delete(pid);
        return undefined;
    } return q.s; }
    bubble(l) { this.says.set(l.by, { s: short(l.s, 14), until: this.now + 6 }); }
    heard(l, old) {
        if (!old) {
            this.bubble(l);
            if (l.by !== this.s.me)
                this.snd.play('talk');
        }
        if (this.chatOn) {
            if (old)
                this.fillChat();
            else
                this.addLine(l);
            return;
        }
        if (l.by !== this.s.me)
            this.unread++;
        this.netHud();
        if (old || !this.started)
            return;
        // 同じ人の知らせは1つだけ出す。続けて来ても画面をふさがない
        const box = $('toasts'), key = 'talk-' + l.by;
        for (const c of [...box.children])
            if (c.getAttribute('data-k') === key)
                c.remove();
        const e = (0, dom_1.h)('div', { class: 'toast talk', 'data-k': key, onclick: () => this.openChat() }, (0, dom_1.h)('b', {}, l.name), short(l.s, 48));
        box.append(e);
        while (box.children.length > 3)
            box.firstChild.remove();
        setTimeout(() => e.remove(), 6000);
    }
    openChat() {
        if (!this.party || this.chatOn)
            return;
        this.closeSheet();
        this.closeMap();
        this.w.stop();
        this.stick = null;
        this.chatOn = true;
        this.unread = 0;
        for (const c of [...$('toasts').children])
            if (c.getAttribute('data-k'))
                c.remove();
        const el = $('chat'), box = (0, dom_1.h)('input', { id: 'words', maxlength: String(chat_1.MAX_TEXT), autocomplete: 'off', enterkeyhint: 'send', placeholder: '友だちに送る言葉', 'aria-label': '友だちに送る言葉' }), keep = (e) => e.preventDefault();
        const send = () => { const p = this.party; if (!p || !box.value.trim())
            return; const l = p.say(box.value); if (l === 'empty') {
            box.value = '';
            return;
        } if (l === 'fast') {
            this.toast('少し待ってから送ってください');
            return;
        } box.value = ''; this.bubble(l); this.addLine(l); box.focus(); };
        // 変換を決めるためのEnterでは送らない
        box.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) {
            e.preventDefault();
            send();
        } });
        for (const n of ['focus', 'blur'])
            box.addEventListener(n, () => setTimeout(() => { if (n === 'blur' && !this.focused())
                scrollTo(0, 0); this.fit(); }, 60));
        el.replaceChildren((0, dom_1.h)('div', { class: 'head' }, (0, dom_1.h)('h2', {}, 'チャット'), (0, dom_1.h)('button', { class: 'quiet', onclick: () => this.closeChat() }, '閉じる')), (0, dom_1.h)('div', { class: 'log' }), (0, dom_1.h)('div', { class: 'say' }, box, (0, dom_1.h)('button', { class: 'go', onmousedown: keep, onclick: send }, '送る')));
        el.hidden = false;
        this.fillChat();
        this.netSig = '';
        this.netHud();
        this.fit();
    }
    closeChat() { if (!this.chatOn)
        return; this.chatOn = false; const w = $('words'); w?.blur(); $('chat').hidden = true; $('chat').replaceChildren(); this.fit(); this.netSig = ''; this.netHud(); }
    focused() { return !!document.activeElement && document.activeElement.id === 'words'; }
    line(l) { const t = new Date(l.at); return (0, dom_1.h)('div', { class: 'say1' + (l.by === this.s.me ? ' mine' : ''), 'data-k': l.id }, (0, dom_1.h)('div', { class: 'who' }, `${l.by === this.s.me ? '' : l.name + '　'}${t.getHours()}:${String(t.getMinutes()).padStart(2, '0')}`), (0, dom_1.h)('div', { class: 'what' }, l.s)); }
    fillChat() { const el = document.querySelector('#chat .log'), p = this.party; if (!el || !p)
        return; el.replaceChildren((0, dom_1.h)('p', { class: 'dim' }, p.count > 1 ? '全員が画面を閉じると、書いた言葉は消えます。' : '今は1人です。ここに書いておくと、あなたが遊んでいる間に来た友だちに届きます。'), ...p.chat.lines.map(l => this.line(l))); el.scrollTop = el.scrollHeight; }
    addLine(l) { const el = document.querySelector('#chat .log'); if (!el)
        return; const low = el.scrollHeight - el.scrollTop - el.clientHeight < 60 || l.by === this.s.me; el.append(this.line(l)); while (el.children.length > 61)
        el.children[1].remove(); if (low)
        el.scrollTop = el.scrollHeight; }
    // キーボードで隠れない所に、入力欄と自分の人を置く
    fit() {
        const vv = window.visualViewport, box = this.ui.getBoundingClientRect(), H0 = box.height || innerHeight, see = vv ? vv.height : innerHeight, top = vv ? vv.offsetTop : 0;
        if (innerWidth !== this.fullW) {
            this.fullW = innerWidth;
            this.fullH = 0;
        }
        this.fullH = Math.max(this.fullH, H0, see);
        const kb = this.chatOn && this.focused() && see < this.fullH - 120, el = $('chat');
        this.typing = kb;
        document.body.classList[kb ? 'add' : 'remove']('typing');
        if (!this.chatOn) {
            this.camY = 0;
            return;
        }
        el.style.bottom = `${Math.max(0, Math.round(H0 - top - see))}px`;
        el.style.maxHeight = `${Math.round(see * (kb ? .5 : .55))}px`;
        const low = document.querySelector('#chat .log');
        if (low)
            low.scrollTop = low.scrollHeight;
        const y0 = kb ? top : Math.max(top, this.topY - 24), y1 = top + see - el.getBoundingClientRect().height;
        this.camY = (innerHeight / 2 - (y0 + Math.max(y1, y0 + 40)) / 2) * this.v.dpr;
    }
    // ---- 建てる ----
    beginTool(b, by) {
        this.closeSheet();
        this.closeMap();
        this.closeChat();
        this.w.stop();
        this.stick = null;
        const line = data_1.LINE.has(b) || b === 'erase', g = { b, x: -1, y: -1, ok: false };
        if (line) {
            g.path = [];
            g.bad = new Set();
        }
        if (b === 'erase')
            g.erase = new Set();
        this.tool = { b, ghost: g, undo: [] };
        if (!line) {
            const s = (0, path_1.suggestSpot)(this.sim, b, by ? by.x + 1 : this.w.x, by ? by.y + 1 : this.w.y);
            if (s) {
                this.setGhost(s[0], s[1]);
                this.v.cx = s[0] + data_1.BUILDS[b].w / 2;
                this.v.cy = s[1] + data_1.BUILDS[b].h / 2 + 1;
                this.tool.sug = true;
            }
        }
        else if (b !== 'erase') {
            const p = (0, path_1.suggestLine)(this.sim, b, b === 'shaft' || b === 'pipe' || b === 'belt' ? by : undefined);
            if (p) {
                g.path = p;
                this.tool.line = p;
                this.tool.sug = true;
                const mid = p[p.length >> 1];
                this.v.cx = mid[0] + .5;
                this.v.cy = mid[1] + 1.5;
            }
        }
        $('build').hidden = false;
        this.hud();
        this.toolbar();
    }
    endTool() { this.tool = null; $('build').hidden = true; this.goalSig = ''; this.hud(); }
    setGhost(x, y) { const t = this.tool, d = data_1.BUILDS[t.b]; t.ghost.x = Math.max(0, Math.min(map_1.W - d.w, x)); t.ghost.y = Math.max(0, Math.min(map_1.H - d.h, y)); t.ghost.ok = !this.sim.blocked(t.b, t.ghost.x, t.ghost.y); t.sug = false; }
    toolbar() {
        const t = this.tool;
        if (!t)
            return;
        const g = t.ghost, sim = this.sim, me = this.me, el = $('build'), small = (this.v.k * 16) / this.v.dpr < 20;
        let title, msg = '', cost = null, ok = false, good = true, run = () => { };
        if (t.b === 'erase') {
            const n = g.erase.size;
            title = '片付ける';
            msg = n ? `${n}個を片付けます。材料と中身は全部戻ります` : '片付けたい物を、触るかなぞります';
            ok = n > 0;
            run = () => { this.s.send({ k: 'remove', ids: [...g.erase] }); g.erase = new Set(); this.toolbar(); };
        }
        else {
            const d = data_1.BUILDS[t.b];
            title = d.name;
            if (t.b === 'belt' || t.b === 'under') {
                const raw = t.line || [], pl = t.b === 'belt' ? (0, path_1.planBelt)(sim, raw) : { t: raw, why: raw.length === 1 ? '出口にする所まで、まっすぐなぞります' : '', at: 0, split: false, under: raw.length > 1 ? 1 : 0 }, l = sim.lay(pl.t), why = pl.why || l.why, n = pl.t.length, can = (0, sim_1.costList)(l.cost).every(([i, k]) => sim.have(me, i) >= k), bad = pl.why ? raw[pl.at] : l.why ? pl.t[l.i] : undefined;
                g.path = pl.why ? raw : pl.t;
                g.bad = new Set(bad ? [(0, map_1.at)(bad[0], bad[1])] : []);
                const same = !raw.length;
                cost = this.chips(same ? d.cost : l.cost);
                good = !why && can;
                ok = n > 0 && good;
                const far = data_1.BUILDS.under.up[Math.max(0, l.lv - 2)].set.reach;
                msg = same ? (t.b === 'belt' ? '始まりから終わりへなぞります。物はなぞった向きに流れます' : '入り口から出口まで、まっすぐなぞります') : why ? (bad && raw.length > 1 ? `赤いマス: ${why}` : why) : !can ? '材料が足りません' : l.lv > 1 ? `レベル${l.lv}の地下ベルトを使い、${far}マスまでくぐります` : t.sug ? 'おすすめの線です。なぞると引き直せます' : [pl.split ? '始まりに分岐を置きます' : '', pl.under && t.b === 'belt' ? `交わる所${pl.under > 1 ? pl.under + 'か所' : ''}は地下をくぐります` : ''].filter(Boolean).join('。') || '「決定」を押すと作ります';
                run = () => this.s.send({ k: 'line', b: t.b, t: g.path });
            }
            else if (data_1.LINE.has(t.b)) {
                const p = g.path, fresh = p;
                g.bad = new Set(fresh.filter(q => sim.blocked(t.b, q[0], q[1])).map(q => (0, map_1.at)(q[0], q[1])));
                const can = (0, sim_1.costList)(d.cost).every(([i, n]) => sim.have(me, i) >= n * fresh.length);
                cost = p.length ? this.chips(d.cost, Math.max(1, fresh.length)) : this.chips(d.cost);
                ok = p.length > 0 && !g.bad.size && can;
                good = !g.bad.size && can;
                const b0 = p.find(q => g.bad.has((0, map_1.at)(q[0], q[1])));
                msg = !p.length ? (t.b === 'shaft' ? '水車や蒸気機関から、機械までなぞります' : t.b === 'pipe' ? 'ポンプから蒸気機関までなぞります' : t.b === 'rail' ? '積む駅から降ろす駅までなぞります。少しずつ引いてもつながります' : '川の上をなぞります') : b0 ? `赤いマス${g.bad.size > 1 ? g.bad.size + 'か所' : ''}: ${sim.blocked(t.b, b0[0], b0[1])}` : !can ? '材料が足りません' : t.sug ? 'おすすめの線です。なぞると引き直せます' : '「決定」を押すと作ります';
                run = () => this.s.send({ k: 'line', b: t.b, t: p });
            }
            else {
                const why = g.x < 0 ? (t.b === 'split' ? '分けたい所のベルトを触ってください' : t.b === 'sort' ? '仕分けたい所のベルトを触ってください' : t.b === 'outlet' ? '倉庫のとなりを触ってください' : '置ける場所を触ってください') : sim.blocked(t.b, g.x, g.y), can = sim.can(me, d.cost);
                g.ok = !why;
                cost = this.chips(d.cost);
                ok = !why && can;
                good = ok;
                const ore = !why && d.on === 'ore' ? data_1.ORE[sim.map.terr[(0, map_1.at)(g.x, g.y)]] : null, lone = !why && d.kind === 'bellows' && !sim.around({ id: 0, b: t.b, x: g.x, y: g.y, d: 0 }).some(([x, y]) => sim.machineAt(x, y)?.b === 'furnace');
                if (lone)
                    good = false;
                const far = !why && d.deep && !sim.w.m.some(m => m.b === 'pump' && Math.max(Math.abs(m.x - g.x), Math.abs(m.y - g.y)) <= data_1.DRY);
                if (far)
                    good = false;
                msg = why || (!can ? '材料が足りません' : far ? `${data_1.DRY}マス以内に蒸気ポンプがないと、水がたまって掘れません` : t.b === 'pump' ? 'ここの地下の水をくみ上げます' : t.b === 'station' ? `${t.sug ? 'おすすめの場所です。' : 'ここは、'}荷物を${sim.w.m.reduce((q, m) => q + (m.b !== 'station' ? 0 : m.r === 'load' ? 1 : -1), 0) > 0 ? '降ろす' : '積む'}駅になります` : lone ? '炉のとなりに置かないと、風が届きません' : ore ? `ここでは${data_1.ITEMS[ore].name}が掘れます` : t.sug ? 'おすすめの場所です。ほかの場所を触ると動かせます' : '「決定」を押すと置きます');
                run = () => this.s.send({ k: 'build', b: t.b, x: g.x, y: g.y });
            }
        }
        if (small) {
            ok = false;
            good = false;
            msg = '2本の指で広げて、もう少し大きくすると置けます';
        }
        el.replaceChildren((0, dom_1.h)('div', { class: 't' }, title), ...this.parts(t.b), (0, dom_1.h)('div', { class: 'w ' + (good ? '' : 'badt') }, msg), ...(cost ? [cost] : []), (0, dom_1.h)('div', { class: 'btns' }, (0, dom_1.h)('button', { class: 'quiet', onclick: () => this.endTool() }, t.undo.length ? 'おわる' : 'やめる'), t.undo.length ? (0, dom_1.h)('button', { onclick: () => { const ids = t.undo.pop(); this.s.send({ k: 'remove', ids }); this.toolbar(); } }, '1つ戻す') : null, (0, dom_1.h)('button', { class: 'go', disabled: !ok, onclick: run }, '決定')));
    }
    // ベルトを引いている時に、ほかの部品へすぐ切りかえるボタン
    parts(b) {
        const l = ['belt', 'split', 'under', 'sort', 'outlet'].filter(k => this.sim.unlocked(k));
        if (!data_1.BELTS.has(b) || l.length < 2)
            return [];
        return [(0, dom_1.h)('div', { class: 'parts' }, ...l.map(k => (0, dom_1.h)('button', { 'data-k': 'p-' + k, class: k === b ? 'go' : 'quiet', onclick: () => { if (k === this.tool?.b)
                    return; const u = this.tool?.undo || []; const { cx, cy } = this.v; this.beginTool(k); if (this.tool) {
                    this.tool.undo = u;
                    if (k === 'under' || k === 'split' || k === 'sort') {
                        this.v.cx = cx;
                        this.v.cy = cy;
                    }
                    this.toolbar();
                } } }, this.pic(k), k === 'under' ? '地下' : k === 'outlet' ? '出口' : k === 'belt' ? 'ベルト' : data_1.BUILDS[k].name)))];
    }
    // なぞった通りにマスをつなぐ。戻ると短くなる
    trace(x, y, first) {
        const t = this.tool, g = t.ghost;
        if (!(0, map_1.inMap)(x, y))
            return;
        t.sug = false;
        if (t.b === 'erase') {
            const m = this.sim.machineAt(x, y);
            if (m) {
                if (first && g.erase.has(m.id))
                    g.erase.delete(m.id);
                else
                    g.erase.add(m.id);
            }
            this.toolbar();
            return;
        }
        if (first) {
            this.raw = [[x, y]];
        }
        else {
            let [px, py] = this.raw[this.raw.length - 1];
            let guard = 0;
            while ((px !== x || py !== y) && guard++ < 80) {
                if (Math.abs(x - px) >= Math.abs(y - py))
                    px += Math.sign(x - px);
                else
                    py += Math.sign(y - py);
                const k = this.raw.findIndex(r => r[0] === px && r[1] === py);
                if (k >= 0)
                    this.raw.length = k + 1;
                else if (this.raw.length < 120)
                    this.raw.push([px, py]);
            }
        }
        if (t.b === 'under') {
            const [a, b] = this.raw[0], z = this.raw[this.raw.length - 1], dx = z[0] - a, dy = z[1] - b, d = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 3 : 1) : dy < 0 ? 0 : 2, n = Math.min(data_1.BUILDS.under.up[1].set.reach + 1, Math.max(Math.abs(dx), Math.abs(dy)));
            t.line = n ? [[a, b, 4 + d], [a + sim_1.DX[d] * n, b + sim_1.DY[d] * n, 8 + d]] : [[a, b, 5]];
            this.toolbar();
            return;
        }
        // 機械の上から始めたり終えたりした分は、向きだけに使う
        const own = (q) => { const m = this.sim.machineAt(q[0], q[1]); return !!m && (t.b === 'belt' ? m.b !== 'belt' && m.b !== 'split' && m.b !== 'sort' : m.b !== t.b); };
        let a = 0, b = this.raw.length;
        while (a < b && own(this.raw[a]))
            a++;
        while (b > a && own(this.raw[b - 1]))
            b--;
        g.path = this.raw.slice(a, b).map((q, i) => { const n = this.raw[a + i + 1], p = this.raw[a + i - 1]; return [q[0], q[1], n ? (0, path_1.dirOf)(q[0], q[1], n[0], n[1]) : p ? (0, path_1.dirOf)(p[0], p[1], q[0], q[1]) : 1]; });
        if (t.b === 'belt')
            t.line = g.path;
        if (t.b === 'shaft' || t.b === 'pipe' || t.b === 'rail')
            g.path = g.path.filter(q => this.sim.machineAt(q[0], q[1])?.b !== t.b);
        this.toolbar();
    }
    // ---- 指 ----
    tileAt(x, y) { const S = 16 * this.v.k; return [Math.floor((x * this.v.dpr - this.v.w / 2) / S + this.v.cx), Math.floor((y * this.v.dpr - this.v.h / 2) / S + this.v.cy)]; }
    zoom0() { return Math.max(2, Math.round((40 * this.v.dpr) / 16)); }
    resize() { const d = Math.min(3, devicePixelRatio || 1), w = Math.round(innerWidth * d), hh = Math.round(innerHeight * d), first = !this.v.w; this.v.dpr = d; this.v.w = this.canvas.width = w; this.v.h = this.canvas.height = hh; if (first)
        this.v.k = save_1.prefs.zoom || this.zoom0(); }
    input() {
        const c = this.canvas, pts = new Map();
        let mode = '', dist = 0, k0 = 5, mid = [0, 0], grab = [0, 0], holding = false;
        const S = () => (16 * this.v.k) / this.v.dpr, clamp = () => { this.v.cx = Math.max(0, Math.min(map_1.W, this.v.cx)); this.v.cy = Math.max(0, Math.min(map_1.H, this.v.cy)); };
        addEventListener('pointerdown', () => { this.touching = true; }, true);
        for (const n of ['pointerup', 'pointercancel'])
            addEventListener(n, () => { setTimeout(() => { this.touching = false; }, 60); }, true);
        c.addEventListener('pointerdown', e => {
            e.preventDefault();
            if (!this.started || this.s.paused)
                return;
            if (this.chatOn) {
                this.closeChat();
                return;
            }
            if (this.sheet) {
                this.closeSheet();
                return;
            }
            try {
                c.setPointerCapture(e.pointerId);
            }
            catch { /* 離れたあと */ }
            pts.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() });
            const p = [...pts.values()];
            if (p.length === 2) {
                if (mode === 'trace' && this.tool) {
                    this.tool.ghost.path = [];
                    this.tool.line = [];
                    this.toolbar();
                }
                mode = 'pinch';
                this.stick = null;
                if (holding)
                    this.w.stop();
                holding = false;
                dist = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
                k0 = this.v.k;
                mid = [(p[0].x + p[1].x) / 2, (p[0].y + p[1].y) / 2];
                return;
            }
            if (p.length > 2)
                return;
            const [x, y] = this.tileAt(e.clientX, e.clientY);
            if (this.tool) {
                const t = this.tool, g = t.ghost;
                if (g.path || g.erase) {
                    mode = 'trace';
                    this.trace(x, y, true);
                }
                else {
                    const d = data_1.BUILDS[t.b];
                    if (g.x >= 0 && x >= g.x && x < g.x + d.w && y >= g.y && y < g.y + d.h) {
                        mode = 'ghost';
                        grab = [x - g.x, y - g.y];
                    }
                    else
                        mode = 'pan';
                }
                return;
            }
            mode = 'tap';
            const i = this.pick(e.clientX, e.clientY);
            holding = false;
            const pid = e.pointerId;
            if (i >= 0)
                setTimeout(() => { if (mode === 'tap' && pts.has(pid)) {
                    holding = this.w.gather(i, true);
                } }, 260);
        });
        c.addEventListener('pointermove', e => {
            const p = pts.get(e.pointerId);
            if (!p)
                return;
            const px = p.x, py = p.y;
            p.x = e.clientX;
            p.y = e.clientY;
            if (mode === 'pinch') {
                const q = [...pts.values()];
                if (q.length < 2)
                    return;
                const d = Math.hypot(q[0].x - q[1].x, q[0].y - q[1].y), m = [(q[0].x + q[1].x) / 2, (q[0].y + q[1].y) / 2];
                const lo = Math.ceil(this.v.dpr), hi = Math.round(this.v.dpr * 5);
                this.v.k = Math.max(lo, Math.min(hi, Math.round((k0 * d) / Math.max(20, dist))));
                if (this.tool) {
                    this.v.cx -= (m[0] - mid[0]) / S();
                    this.v.cy -= (m[1] - mid[1]) / S();
                    clamp();
                }
                mid = m;
                save_1.prefs.zoom = this.v.k;
                return;
            }
            if (mode === 'trace') {
                const [x, y] = this.tileAt(e.clientX, e.clientY), l = this.raw[this.raw.length - 1];
                if (this.tool?.b === 'erase' || !l || l[0] !== x || l[1] !== y)
                    this.trace(x, y, false);
                return;
            }
            if (mode === 'pan') {
                if (Math.hypot(p.x - p.sx, p.y - p.sy) > 8) {
                    this.v.cx -= (p.x - px) / S();
                    this.v.cy -= (p.y - py) / S();
                    clamp();
                }
                return;
            }
            if (mode === 'ghost') {
                const [x, y] = this.tileAt(e.clientX, e.clientY), g = this.tool.ghost;
                if (x - grab[0] !== g.x || y - grab[1] !== g.y) {
                    this.setGhost(x - grab[0], y - grab[1]);
                    this.toolbar();
                }
                return;
            }
            const dx = p.x - p.sx, dy = p.y - p.sy, l = Math.hypot(dx, dy);
            if (mode === 'tap' && l > (holding ? 24 : 11)) {
                mode = 'walk';
                holding = false;
                this.w.stop();
            }
            if (mode === 'walk') {
                const m = Math.min(1, l / 42), d = this.v.dpr;
                this.stick = { x: p.sx * d, y: p.sy * d, dx: l ? (dx / l) * m : 0, dy: l ? (dy / l) * m : 0 };
            }
        });
        const up = (e, cancel) => {
            const p = pts.get(e.pointerId);
            if (!p)
                return;
            pts.delete(e.pointerId);
            if (mode === 'pinch') {
                if (!pts.size)
                    mode = '';
                if (this.tool)
                    this.toolbar();
                return;
            }
            if (pts.size)
                return;
            const m = mode, tap = Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 12;
            mode = '';
            this.stick = null;
            if (cancel) {
                if (holding)
                    this.w.stop();
                holding = false;
                return;
            }
            if (this.tool) {
                if (m === 'pan' && tap) {
                    const d = data_1.BUILDS[this.tool.b], [x, y] = this.tileAt(e.clientX, e.clientY);
                    this.setGhost(x - (d.w > 2 ? 1 : 0), y - (d.h > 2 ? 1 : 0));
                    this.toolbar();
                }
                return;
            }
            if (m !== 'tap')
                return;
            if (holding) {
                holding = false;
                const a = this.w.act;
                if (a && a.t === 'gather')
                    a.hold = false;
                return;
            }
            const [x, y] = this.tileAt(e.clientX, e.clientY), i = this.pick(e.clientX, e.clientY);
            if (i >= 0) {
                if (!this.w.gather(i, false))
                    this.toast('そこへは歩いて行けません');
                return;
            }
            const mm = this.sim.machineAt(x, y) || this.sim.machineAt(x, y + 1);
            if (mm && (!data_1.BUILDS[mm.b].walk || (data_1.BELTS.has(mm.b) && this.sim.machineAt(x, y) === mm && (mm.b !== 'belt' || this.sim.unlocked('upgrade'))))) {
                if (!this.w.open(mm.id))
                    this.toast('そこへは歩いて行けません');
                return;
            }
            this.w.go(x, y);
        };
        c.addEventListener('pointerup', e => up(e, false));
        c.addEventListener('pointercancel', e => up(e, true));
    }
    // 指の下にある、集められる物。木は背が高いので、葉の所を触ってもよい
    pick(cx, cy) {
        const [x, y] = this.tileAt(cx, cy), s = this.sim;
        if (!(0, map_1.inMap)(x, y))
            return -1;
        const direct = (0, map_1.at)(x, y);
        if (s.grid[direct])
            return -1;
        if (s.objAt(direct))
            return direct;
        if ((0, map_1.inMap)(x, y + 1) && s.objAt((0, map_1.at)(x, y + 1)) === data_1.O.tree)
            return (0, map_1.at)(x, y + 1);
        if (s.map.terr[direct] === data_1.T.clay)
            return direct;
        // 小さい物は、少しずれて触っても拾える
        const S = 16 * this.v.k, fx = (cx * this.v.dpr - this.v.w / 2) / S + this.v.cx, fy = (cy * this.v.dpr - this.v.h / 2) / S + this.v.cy;
        let best = -1, bd = .85;
        for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
                if (!(0, map_1.inMap)(x + dx, y + dy))
                    continue;
                const o = s.objAt((0, map_1.at)(x + dx, y + dy));
                if (!o)
                    continue;
                const d = Math.hypot(x + dx + .5 - fx, y + dy + .5 - fy);
                if (d < bd) {
                    bd = d;
                    best = (0, map_1.at)(x + dx, y + dy);
                }
            }
        return best;
    }
}
const app = new App();
app.start();
if (new URLSearchParams(location.search).has('debug'))
    Object.assign(window, { app: Object.assign(app, { data: { GOALS: data_1.GOALS, BUILDS: data_1.BUILDS, RECIPES: data_1.RECIPES, O: data_1.O, MELTS: data_1.MELTS, defOf: data_1.defOf } }) });

},
"core/config.js"(require,exports){"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RULES = exports.AWAY_MAX_MS = exports.TPS = exports.KEY = exports.APP_NAME = void 0;
// 画面に出る名前はここだけで決める。セーブや通信の識別には使わない。
exports.APP_NAME = 'Craftory';
// 識別用。名前を変えてもここは変えない。
exports.KEY = 'g2d';
exports.TPS = 10; // 世界は1秒に10回進む
exports.AWAY_MAX_MS = 8 * 3600 * 1000; // 留守の間に進む上限
// 世界の計算の決まりを変えたら増やす。番号が違う人どうしは、同じ世界を一緒に進めない
exports.RULES = 5;

},
"core/data.js"(require,exports){"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GOALS = exports.LINE = exports.BELTS = exports.defOf = exports.BUILDS = exports.BAKE = exports.MELTS = exports.AIR_PUMP = exports.AIR_MAX = exports.WET = exports.DRY = exports.FUEL = exports.RECIPES = exports.BAG_CART = exports.BAG_BASKET = exports.BAG = exports.OBJS = exports.O = exports.ORE = exports.T = exports.TOOLS = exports.ITEM_IDS = exports.ITEMS = void 0;
exports.ITEMS = {
    stone: { name: '石', from: '足もとの石ころ、岩場' },
    twig: { name: '枝', from: '地面に落ちている' },
    vine: { name: 'つる', from: '草むら' },
    flake: { name: '石のかけら', from: '石を割って作る' },
    log: { name: '丸太', from: '石おので木を切る' },
    plank: { name: '板', from: '丸太から作る' },
    gear: { name: '木の歯車', from: '板から作る' },
    clay: { name: '粘土', from: '川岸の赤茶色の地面' },
    brick: { name: 'レンガ', from: '粘土を焼く' },
    charcoal: { name: '木炭', from: '丸太を炭焼きがまで焼く' },
    cuore: { name: '銅鉱石', from: '緑色の岩場' },
    tinore: { name: 'すず鉱石', from: '白い岩場' },
    copper: { name: '銅', from: '銅鉱石をとかす' },
    bronze: { name: '青銅', from: '銅とすずをとかして混ぜる' },
    ironore: { name: '鉄鉱石', from: '赤い岩場' },
    iron: { name: '鉄', from: '鉄鉱石をとかす' },
    coal: { name: '石炭', from: '黒い岩場' },
    pipe: { name: 'パイプ', from: '鉄から作る' },
    part: { name: '機械の部品', from: '鉄と青銅から作る' },
};
exports.ITEM_IDS = Object.keys(exports.ITEMS);
exports.TOOLS = { axe: { name: '石おの' }, hammer: { name: '石づち' }, basket: { name: '背負いかご' }, pick: { name: '青銅のつるはし' }, cart: { name: '手おし車' } };
// 地面
exports.T = { grass: 0, water: 1, shallow: 2, sand: 3, clay: 4, rock: 5, copper: 6, tin: 7, iron: 8, coal: 9 };
exports.ORE = { 6: 'cuore', 7: 'tinore', 8: 'ironore', 9: 'coal' }; // 鉱石の地面で、ほり機が掘る物
exports.O = { none: 0, pebble: 1, twig: 2, vine: 3, tree: 4, boulder: 5, copper: 6, tin: 7, iron: 8, coal: 9 };
exports.OBJS = {
    1: { name: '石ころ', hits: 1, give: { stone: 1 }, regrow: 900 },
    2: { name: '枝', hits: 1, give: { twig: 1 }, regrow: 900 },
    3: { name: '草むら', hits: 1, give: { vine: 1 }, regrow: 900 },
    4: { name: '木', hits: 4, give: { log: 3, twig: 1 }, tool: 'axe', regrow: 3000, solid: true, need: '素手では切れません。石おのが必要です' },
    5: { name: '大きな岩', hits: 3, give: { stone: 4 }, tool: 'hammer', regrow: 1800, solid: true, need: '素手では割れません。石づちが必要です' },
    6: { name: '銅の岩', hits: 3, give: { cuore: 2 }, tool: 'hammer', regrow: 1800, solid: true, need: '素手では割れません。石づちが必要です' },
    7: { name: 'すずの岩', hits: 3, give: { tinore: 2 }, tool: 'hammer', regrow: 1800, solid: true, need: '素手では割れません。石づちが必要です' },
    8: { name: '鉄の岩', hits: 3, give: { ironore: 2 }, tool: 'pick', regrow: 1800, solid: true, need: '石づちでは割れません。青銅のつるはしが必要です' },
    9: { name: '石炭の岩', hits: 3, give: { coal: 3 }, tool: 'pick', regrow: 1800, solid: true, need: '石づちでは割れません。青銅のつるはしが必要です' },
};
exports.BAG = 20, exports.BAG_BASKET = 50, exports.BAG_CART = 300;
exports.RECIPES = {
    flake: { name: '石のかけら', cost: { stone: 1 }, item: 'flake', n: 1, note: '石どうしをぶつけて割る' },
    axe: { name: '石おの', cost: { flake: 2, twig: 2, vine: 2 }, tool: 'axe', note: '木を切れるようになる' },
    hammer: { name: '石づち', cost: { stone: 4, twig: 2, vine: 2 }, tool: 'hammer', note: '岩場の大きな岩を割れるようになる' },
    basket: { name: '背負いかご', cost: { vine: 10, twig: 6 }, tool: 'basket', note: '1種類につき50個まで持てるようになる' },
    plank: { name: '板', cost: { log: 1 }, item: 'plank', n: 2, note: '丸太を割って平らにする' },
    gear: { name: '木の歯車', cost: { plank: 2 }, item: 'gear', n: 1, note: '力を伝える部品' },
    pick: { name: '青銅のつるはし', cost: { bronze: 8, plank: 4 }, tool: 'pick', note: '鉄の岩を割れて、どの岩も1回で割れるようになる' },
    part: { name: '機械の部品', cost: { iron: 2, bronze: 1 }, item: 'part', n: 2, note: '強い力に耐える、金属の歯車と軸' },
    pipe: { name: 'パイプ', cost: { iron: 1 }, item: 'pipe', n: 2, note: '水を通す。蒸気機関に水を届ける' },
    cart: { name: '手おし車', cost: { bronze: 6, plank: 30, gear: 8 }, tool: 'cart', note: '1種類につき300個まで持てるようになる' },
};
exports.FUEL = { twig: 1, log: 5, charcoal: 10, coal: 20 };
exports.DRY = 9, exports.WET = 3; // ポンプが水をぬける広さと、1台で水を送れる蒸気機関の数
exports.AIR_MAX = 600, exports.AIR_PUMP = 50; // 炉に送った風。手で1回押すと5秒ぶん
exports.MELTS = {
    copper: { name: '銅', cost: { cuore: 2, charcoal: 1 }, to: 'copper', n: 2, time: 60 },
    bronze: { name: '青銅', cost: { copper: 3, tinore: 1, charcoal: 1 }, to: 'bronze', n: 4, time: 80 },
    iron: { name: '鉄', cost: { ironore: 2, charcoal: 2 }, to: 'iron', n: 2, time: 80, lv: 2 },
    ironc: { name: '鉄（石炭で）', cost: { ironore: 2, coal: 2 }, to: 'iron', n: 2, time: 80, lv: 2 },
    part: { name: '機械の部品', cost: { iron: 2, bronze: 1 }, to: 'part', n: 2, time: 40 },
    pipe: { name: 'パイプ', cost: { iron: 1 }, to: 'pipe', n: 2, time: 30 },
};
exports.BAKE = { from: 'clay', to: 'brick' };
// ベルトの仲間の強化は、どれも同じ費用にする。ベルトから分岐などへ置きかえても、強化の分が増えも減りもしない
const BELT_UP = (a = {}, b = {}, x = '', y = '') => [{ cost: { stone: 5, plank: 1 }, set: { time: 2, ...a }, note: '運ぶ速さが2倍' + x }, { cost: { stone: 30, gear: 1 }, set: { time: 1, ...b }, note: '運ぶ速さが3倍' + y }];
exports.BUILDS = {
    fire: { name: 'たき火', kind: 'burner', w: 1, h: 1, cost: { stone: 4, twig: 4 }, time: 70, capIn: 2, capOut: 2, fuelCap: 4, note: '粘土を焼ける。一度に2つまで' },
    kiln: { name: 'かまど', kind: 'burner', w: 2, h: 2, cost: { stone: 10, clay: 8, brick: 4 }, time: 30, capIn: 30, capOut: 60, fuelCap: 60, batch: 1, up: [{ cost: { stone: 80, brick: 24 }, set: { time: 15, capIn: 200, capOut: 200, fuelCap: 400 }, note: '焼く速さが2倍' }, { cost: { stone: 600, brick: 100, gear: 10 }, set: { time: 15, batch: 2, capIn: 1000, capOut: 1000, fuelCap: 2000 }, note: '焼く速さが4倍' }],
        note: '燃料と粘土を入れておけば、勝手に焼き続ける' },
    store: { name: '倉庫', kind: 'store', w: 2, h: 2, cost: { log: 8, brick: 6 }, cap: 5000, up: [{ cost: { stone: 150, plank: 20, brick: 16 }, set: { cap: 50000 }, note: '1種類につき5万個まで' }, { cost: { stone: 1500, plank: 60, gear: 16, brick: 60 }, set: { cap: 600000 }, note: '1種類につき60万個まで' }],
        note: '1種類につき5,000個までしまえる。中の材料は、作る時と建てる時に使える' },
    wheel: { name: '水車', kind: 'source', w: 2, h: 2, on: 'water', power: 2, cost: { plank: 10, log: 4, gear: 2 }, up: [{ cost: { stone: 40, plank: 16, gear: 4 }, set: { power: 4 }, note: '機械4台分の力' }, { cost: { stone: 400, plank: 50, gear: 16 }, set: { power: 8 }, note: '機械8台分の力' }],
        note: '川岸の水の上に置く。機械2台分の力を出す' },
    crusher: { name: '石割り機', kind: 'maker', w: 2, h: 2, on: 'rock', power: 1, item: 'stone', time: 20, capOut: 10, cost: { plank: 6, gear: 2, brick: 6 }, up: [{ cost: { stone: 60, plank: 8, gear: 3, brick: 8 }, set: { time: 10, capOut: 40 }, note: '割る速さが2倍' }, { cost: { stone: 500, plank: 24, gear: 10, brick: 30 }, set: { time: 5, capOut: 160 }, note: '割る速さが4倍' }],
        note: '岩場に置く。力が届くと、石を割り続ける' },
    shaft: { name: '木の軸', kind: 'shaft', w: 1, h: 1, walk: true, cost: { plank: 1 }, note: '水車の力を機械に伝える。なぞって引く' },
    belt: { name: '木のベルト', kind: 'belt', w: 1, h: 1, walk: true, cost: { plank: 1 }, time: 5, up: BELT_UP(),
        note: '物をのせて運ぶ。なぞって引く' },
    split: { name: '分岐', kind: 'split', w: 1, h: 1, walk: true, cost: { plank: 3, gear: 1 }, time: 5, up: BELT_UP(),
        note: 'ベルトの途中に置く。来た物を、つながった先へ1つずつ順番に分ける。詰まった先は飛ばす' },
    under: { name: '地下ベルト', kind: 'under', w: 1, h: 1, walk: true, cost: { plank: 3, stone: 4 }, time: 5, reach: 3, up: BELT_UP({ reach: 7 }, { reach: 15 }, '、7マスくぐれる', '、15マスくぐれる'),
        note: '入り口から出口までなぞる。間にあるベルトや建物、川の下をくぐる' },
    digger: { name: '粘土ほり機', kind: 'maker', w: 2, h: 2, on: 'clay', power: 1, item: 'clay', time: 30, capOut: 10, cost: { plank: 6, gear: 2, brick: 4 }, up: [{ cost: { stone: 60, plank: 8, gear: 3, brick: 8 }, set: { time: 15, capOut: 40 }, note: '掘る速さが2倍' }, { cost: { stone: 500, plank: 24, gear: 10, brick: 30 }, set: { time: 7.5, capOut: 160 }, note: '掘る速さが4倍' }],
        note: '粘土の地面に置く。力が届くと、粘土を掘り続ける' },
    bridge: { name: '木の橋', kind: 'bridge', w: 1, h: 1, on: 'water', walk: true, cost: { log: 1 }, note: '川の上を歩けるようになる。なぞって引く' },
    bigwheel: { name: '大水車', kind: 'site', w: 3, h: 3, on: 'water', power: 10, cost: { log: 4 }, needs: { stone: 200, plank: 40, brick: 40, gear: 10 }, up: [{ cost: { stone: 1000, plank: 80, gear: 30, brick: 80 }, set: { power: 20 }, note: '機械20台分の力' }, { cost: { stone: 6000, plank: 200, gear: 80, brick: 250 }, set: { power: 40 }, note: '機械40台分の力' }],
        note: '材料をみんなで運び込んで完成させる。機械10台分の力を出す' },
};
Object.assign(exports.BUILDS, {
    pit: { name: '炭焼きがま', kind: 'burner', w: 2, h: 2, cost: { stone: 60, clay: 20, brick: 20 }, from: 'log', to: 'charcoal', self: true, time: 30, capIn: 50, capOut: 50, up: [{ cost: { stone: 300, brick: 60, bronze: 6 }, set: { time: 15, capIn: 500, capOut: 500 }, note: '焼く速さが2倍' }, { cost: { stone: 1200, brick: 150, iron: 12 }, set: { time: 15, batch: 2, capIn: 3000, capOut: 3000 }, note: '焼く速さが4倍' }],
        note: '丸太を入れると、燃料なしで木炭になる' },
    furnace: { name: '炉', kind: 'smelt', w: 2, h: 2, cost: { stone: 100, brick: 40, clay: 20 }, melts: ['copper', 'bronze', 'iron'], speed: 1, capIn: 60, capOut: 40, up: [{ cost: { stone: 300, brick: 60, bronze: 20 }, set: { speed: 2, capIn: 600, capOut: 400 }, note: 'とかす速さが2倍になり、鉄もとかせる' }, { cost: { stone: 1200, brick: 150, iron: 24 }, set: { speed: 4, capIn: 4000, capOut: 3000 }, note: 'とかす速さが4倍' }],
        note: '木炭と風の力で、鉱石をとかす。風は、ふいごで送る' },
    sort: { name: '仕分け', kind: 'sort', w: 1, h: 1, walk: true, cost: { plank: 4, gear: 1, bronze: 1 }, time: 5, up: BELT_UP(),
        note: 'ベルトの途中に置く。選んだ素材だけを横へ出し、ほかはまっすぐ流す' },
    outlet: { name: '倉庫の出口', kind: 'outlet', w: 1, h: 1, walk: true, cost: { plank: 6, gear: 2, bronze: 2 }, time: 5, up: BELT_UP(),
        note: '倉庫にくっつけて置く。選んだ素材を、ベルトやとなりの機械へ出し続ける' },
    bellows: { name: '水車ふいご', kind: 'bellows', w: 2, h: 2, power: 1, cost: { plank: 20, gear: 6, copper: 4 }, note: '炉のとなりに置く。水車の力が届くと、風を送り続ける' },
    miner: { name: '鉱石ほり機', kind: 'maker', w: 2, h: 2, on: 'ore', power: 2, time: 30, capOut: 20, cost: { plank: 20, gear: 8, bronze: 8 }, up: [{ cost: { stone: 300, gear: 8, bronze: 12 }, set: { time: 15, capOut: 80 }, note: '掘る速さが2倍' }, { cost: { stone: 1200, gear: 20, iron: 12 }, set: { time: 7.5, capOut: 320 }, note: '掘る速さが4倍' }],
        note: '銅、すず、鉄の岩場に置く。力が届くと、その鉱石を掘り続ける' },
    logger: { name: '水車のこぎり', kind: 'maker', w: 2, h: 2, on: 'wood', power: 2, item: 'log', time: 30, capOut: 20, cost: { plank: 24, gear: 8, bronze: 8 }, up: [{ cost: { stone: 300, gear: 8, bronze: 12 }, set: { time: 15, capOut: 80 }, note: '切る速さが2倍' }, { cost: { stone: 1200, gear: 20, iron: 12 }, set: { time: 7.5, capOut: 320 }, note: '切る速さが4倍' }],
        note: '森の中に置く。力が届くと、丸太を切り出し続ける' },
    blast: { name: '大きな製鉄炉', kind: 'site', w: 3, h: 3, cost: { stone: 100 }, needs: { stone: 2000, brick: 200, bronze: 40, iron: 40 }, into: 'blaston', note: '材料をみんなで運び込んで完成させる。炉8台分の速さで鉄を作る' },
    blaston: { name: '大きな製鉄炉', kind: 'smelt', w: 3, h: 3, hide: true, power: 4, cost: { stone: 100 }, needs: { stone: 2000, brick: 200, bronze: 40, iron: 40 }, melts: ['iron', 'ironc'], speed: 8, capIn: 8000, capOut: 8000, note: '水車の力で風を送り、炉8台分の速さで鉄を作る' },
    // ---- 石炭と蒸気 ----
    pump: { name: '蒸気ポンプ', kind: 'steam', w: 2, h: 2, on: 'ore', time: 600, capIn: 100, cost: { iron: 16, part: 4, brick: 30 }, note: '岩場に置き、石炭で動く。まわりの地下の水をくみ上げ、蒸気機関3台分の水を送る' },
    engine: { name: '蒸気機関', kind: 'steam', w: 3, h: 2, power: 16, time: 200, capIn: 100, cost: { iron: 24, part: 8, copper: 8, brick: 30 }, up: [{ cost: { iron: 60, part: 20, copper: 20 }, set: { power: 32, capIn: 400 }, note: '機械32台分の力' }, { cost: { iron: 200, part: 60, copper: 50 }, set: { power: 64, capIn: 1000 }, note: '機械64台分の力' }],
        note: '川がなくても、石炭と水で機械16台分の力を出す。木の軸で機械につなぐ' },
    pipe: { name: 'パイプ', kind: 'pipe', w: 1, h: 1, walk: true, cost: { pipe: 1 }, note: 'ポンプの水を蒸気機関に届ける。なぞって引く' },
    deep: { name: '採掘機', kind: 'maker', w: 3, h: 3, on: 'ore', deep: true, power: 6, time: 4, capOut: 100, cost: { iron: 30, part: 12, plank: 20 }, up: [{ cost: { iron: 80, part: 30, stone: 500 }, set: { time: 2, capOut: 400 }, note: '掘る速さが2倍' }, { cost: { iron: 240, part: 80, stone: 2000 }, set: { time: 1, capOut: 1600 }, note: '掘る速さが4倍' }],
        note: '動いているポンプの近くの岩場に置く。鉱石ほり機の7倍の速さで、深い所から掘る' },
    station: { name: '駅', kind: 'station', w: 2, h: 2, cost: { iron: 8, part: 2, plank: 16 }, cap: 200, speed: 6, batch: 4, capIn: 2000, capOut: 2000, up: [{ cost: { iron: 40, part: 12, plank: 40 }, set: { cap: 600, speed: 10, batch: 10, capIn: 6000, capOut: 6000 }, note: '1回に600個、速さは約2倍' }, { cost: { iron: 160, part: 40, plank: 120 }, set: { cap: 2000, speed: 16, batch: 24, capIn: 20000, capOut: 20000 }, note: '1回に2,000個、速さは約3倍' }],
        note: '線路でつなぐと、機関車が積む駅から降ろす駅へ運ぶ' },
    rail: { name: '線路', kind: 'rail', w: 1, h: 1, walk: true, cost: { iron: 1, plank: 1 }, note: '駅と駅をつなぐ。川の上にも引ける。なぞって引く' },
    works: { name: '蒸気の工場', kind: 'site', w: 4, h: 4, cost: { stone: 200 }, needs: { stone: 3000, brick: 200, iron: 100, pipe: 40, part: 40 }, into: 'workson', note: '材料をみんなで運び込んで完成させる。部品とパイプを自動で作る' },
    workson: { name: '蒸気の工場', kind: 'smelt', w: 4, h: 4, hide: true, power: 12, cost: { stone: 200 }, needs: { stone: 3000, brick: 200, iron: 100, pipe: 40, part: 40 }, melts: ['part', 'pipe'], speed: 8, capIn: 8000, capOut: 8000, note: '蒸気の力で、部品とパイプを作り続ける' },
});
// レベルごとの数字を先に作っておく
const EFF = {};
for (const [k, d] of Object.entries(exports.BUILDS)) {
    EFF[k] = [d];
    for (const u of d.up || [])
        EFF[k].push({ ...EFF[k][EFF[k].length - 1], ...u.set });
}
const defOf = (m) => EFF[m.b][(m.lv || 1) - 1] || EFF[m.b][EFF[m.b].length - 1];
exports.defOf = defOf;
exports.BELTS = new Set(['belt', 'split', 'under', 'sort', 'outlet']); // 物をのせて運ぶ部品
exports.LINE = new Set(['under', 'shaft', 'belt', 'bridge', 'pipe', 'rail']); // なぞって引く物
// 困りごと → 技術で解く → 次の困りごと
exports.GOALS = [
    { id: 'stone', problem: '何も持っていない。使えるのは両手だけ。', todo: '石ころを3つ拾う', hint: '地面をなぞると歩き、石ころを触ると拾います。', count: { s: 'got.stone', n: 3 }, mark: { obj: 1 }, got: '石を手に入れた' },
    { id: 'axe', problem: '大きな木は、素手では切れない。', todo: '石おのを作る', hint: '石は「作る」で割って、かけらにします。枝とつるは地面で集めます。', count: { s: 'made.axe', n: 1 }, make: 'axe', unlock: ['flake', 'axe'], got: '木を切れるようになった' },
    { id: 'log', problem: '枝だけでは、大きな物を作れない。', todo: '木を切って、丸太を6本集める', hint: '木を触ると切ります。押し続けると、近くの木も続けて切ります。', count: { s: 'got.log', n: 6 }, mark: { obj: 4 }, got: '丸太がそろった' },
    { id: 'fire', problem: '川岸の粘土は、ぬれるとくずれてしまう。', todo: 'たき火を置く', hint: '「建てる」で選び、置く場所を触って「決定」を押します。', count: { s: 'built.fire', n: 1 }, build: 'fire', unlock: ['fire'], got: '火を手に入れた' },
    { id: 'brick', problem: '火で焼けば、粘土は水に負けなくなるはず。', todo: 'たき火で粘土を焼き、レンガを4つ作る', hint: '川岸の赤茶色の地面で粘土を集め、たき火を触って粘土と枝を入れます。', count: { s: 'got.brick', n: 4 }, mark: { terr: 4 }, got: '水に強いレンガができた' },
    { id: 'kiln', problem: 'たき火は2つずつしか焼けず、そばを離れられない。', todo: 'かまどを作る', hint: 'かまどは燃料を入れておけば、離れていても焼き続けます。', count: { s: 'built.kiln', n: 1 }, build: 'kiln', unlock: ['kiln', 'basket'], got: '離れていても焼けるようになった' },
    { id: 'store', problem: '持ち物がすぐいっぱいになる。', todo: '倉庫を作る', hint: 'かまどでレンガを焼きながら、丸太を集めます。', count: { s: 'built.store', n: 1 }, build: 'store', unlock: ['store'], got: '材料をためておけるようになった' },
    { id: 'rock', problem: '落ちている石ころだけでは、もう足りない。', todo: '石づちを作り、岩場で石を16個割る', hint: '石づちを作ったら、灰色の岩場にある大きな岩を触ります。', count: { s: 'mined.stone', n: 16 }, make: 'hammer', unlock: ['hammer'], mark: { obj: 5 }, got: '石をたくさん取れるようになった' },
    { id: 'wheel', problem: '割っても割っても石が足りない。手も疲れた。でも、川はずっと流れている。', todo: '川に水車を置く', hint: '丸太から板を、板から歯車を作ります。水車は岩場の近くの川岸がおすすめです。', count: { s: 'built.wheel', n: 1 }, build: 'wheel', unlock: ['plank', 'gear', 'wheel'], got: '川の力を手に入れた' },
    { id: 'crusher', problem: '水車は回っているのに、まだ誰の役にも立っていない。', todo: '岩場に石割り機を置く', hint: '石割り機は灰色の岩場にだけ置けます。', count: { s: 'built.crusher', n: 1 }, build: 'crusher', unlock: ['crusher'], got: '石を割る機械ができた' },
    { id: 'shaft', problem: '水車の力が、石割り機まで届いていない。', todo: '木の軸で、水車と石割り機をつなぐ', hint: '「建てる」で木の軸を選び、水車から石割り機までなぞります。', count: { s: 'auto.stone', n: 1 }, build: 'shaft', unlock: ['shaft'], got: '機械が石を割り始めた' },
    { id: 'belt', problem: '石割り機の中に石がたまると、止まってしまう。', todo: 'ベルトで倉庫へ、石を10個運ぶ', hint: '石割り機から倉庫までなぞります。倉庫が遠ければ、近くにもう1つ建てます。', count: { s: 'stored.stone', n: 10 }, build: 'belt', unlock: ['belt'], got: '手を離しても、石が増えていく！' },
    { id: 'big', problem: '機械を増やしたいのに、水車の力が足りない。', todo: '大水車を完成させる', hint: '川に土台を置き、材料を運び込みます。装置を触ると、強化もできるようになりました。', count: { s: 'done.bigwheel', n: 1 }, build: 'bigwheel', unlock: ['digger', 'bridge', 'bigwheel', 'upgrade', 'split', 'under'], got: '大水車が回り始めた！' },
    // ここから下は後から足した目標。前のセーブの続きから始まるように、順番は変えずに後ろへ足す
    { id: 'up', problem: '材料はたまるのに、機械はまだゆっくり。', todo: '装置を1つ強化する', hint: '石割り機や倉庫を触って「強化する」を押します。', count: { s: 'up.any', n: 1 }, got: '装置が強くなった' },
    { id: 'upstore', problem: '機械が速くなると、倉庫がすぐいっぱいになる。', todo: '倉庫をレベル2にする', hint: '倉庫を触って「強化する」を押します。1種類につき5万個まで入ります。', count: { s: 'up.store', n: 1 }, got: '留守の間の分も、しまえるようになった' },
    { id: 'lv3', problem: 'もっと速く、もっとたくさん作りたい。', todo: 'レベル3の装置を3つ作る', hint: '機械を速くしたら、ベルトも触って強化すると、運ぶ所でつまりません。', count: { s: 'up.lv3', n: 3 }, got: '大きな工場になった！' },
    { id: 'cuore', problem: '木と石の機械は、これ以上強くならない。', todo: '緑色の岩から、銅鉱石を10個集める', hint: '世界が広がりました。右上の「地図」に、鉱石の場所が出ています。', count: { s: 'got.cuore', n: 10 }, mark: { obj: 6 }, got: '緑色の石を手に入れた' },
    { id: 'charcoal', problem: 'まきの火では、この石はとけない。', todo: '炭焼きがまを作り、木炭を8個焼く', hint: '丸太をむし焼きにした木炭は、まきよりずっと熱く燃えます。', count: { s: 'got.charcoal', n: 8 }, build: 'pit', unlock: ['pit'], got: 'もっと熱い火を手に入れた' },
    { id: 'copper', problem: '木炭の火でも、まだ少し足りない。風を送れば……。', todo: '炉を作り、銅を6個とかす', hint: '炉に銅鉱石と木炭を入れ、「ふいごを押す」で風を送ります。', count: { s: 'got.copper', n: 6 }, build: 'furnace', unlock: ['furnace'], got: '初めての金属、銅ができた！' },
    { id: 'tinore', problem: '銅の道具は、やわらかくてすぐ曲がる。', todo: '白い岩から、すず鉱石を6個集める', hint: '白い岩場は、大きな川の向こうにあります。浅瀬か橋で渡れます。', count: { s: 'got.tinore', n: 6 }, mark: { obj: 7 }, got: 'まぜる金属が見つかった' },
    { id: 'bronze', problem: '銅にすずを少し混ぜると、かたくなるらしい。', todo: '炉で青銅を12個作る', hint: '炉を触って「青銅」を選び、銅、すず鉱石、木炭を入れます。', count: { s: 'got.bronze', n: 12 }, got: 'かたくて曲がらない、青銅ができた！' },
    { id: 'bellows', problem: 'ふいごを押し続けて、腕が動かない。でも、川は休まず流れている。', todo: '炉のとなりに水車ふいごを置き、水車の力を届ける', hint: '炉にくっつけて置き、水車から木の軸でつなぎます。', count: { s: 'auto.air', n: 300 }, build: 'bellows', unlock: ['bellows', 'sort', 'outlet'], got: '水車が、休まず風を送り始めた' },
    { id: 'pick', problem: '赤い岩は、石づちでは傷もつかない。', todo: '青銅のつるはしを作る', hint: '炉で作った青銅を使います。手おし車も作れるようになりました。', count: { s: 'made.pick', n: 1 }, make: 'pick', unlock: ['pick', 'cart'], got: 'どんな岩も割れるようになった' },
    { id: 'miner', problem: '鉱石を取りに行くたびに、工場から離れてしまう。', todo: '鉱石ほり機を置き、鉱石を20個掘る', hint: '鉱石の岩場に置き、近くの小川に水車を置いて、軸でつなぎます。', count: { s: 'auto.ore', n: 20 }, build: 'miner', unlock: ['miner'], got: '機械が鉱石を掘り始めた' },
    { id: 'logger', problem: '木炭を焼く丸太が、いくらあっても足りない。', todo: '水車のこぎりを置き、丸太を20本切る', hint: '木が多い森の中で、水車の力が届く所に置きます。', count: { s: 'auto.log', n: 20 }, build: 'logger', unlock: ['logger'], got: '木も機械が切ってくれるようになった' },
    { id: 'iron', problem: 'すずは少ししか取れず、青銅をたくさん作れない。', todo: '炉をレベル2に強化し、鉄を10個作る', hint: '赤い岩場の鉄鉱石は、強い炉でだけとけます。炉を触って強化し、「鉄」を選びます。', count: { s: 'got.iron', n: 10 }, got: '鉄を手に入れた！' },
    { id: 'blast', problem: '小さな炉では、鉄が少しずつしかできない。', todo: '大きな製鉄炉を完成させる', hint: '土台を置き、材料を運び込みます。機械を強化しながら集めましょう。', count: { s: 'done.blast', n: 1 }, build: 'blast', unlock: ['blast'], got: '大きな製鉄炉に火が入った！' },
    { id: 'coal', problem: '製鉄炉が木炭をどんどん食べて、森の木が追いつかない。', todo: '黒い岩から、石炭を20個集める', hint: '「地図」に、黒い岩場が出ています。石炭は、大きな製鉄炉で木炭のかわりに使えます。', count: { s: 'got.coal', n: 20 }, mark: { obj: 9 }, got: '木よりずっと長く燃える石を見つけた' },
    { id: 'part', problem: '木の歯車は、強い力をかけると割れてしまう。', todo: '機械の部品を10個作る', hint: '鉄と青銅から作ります。このあとの機械は、どれもこの部品で動きます。', count: { s: 'got.part', n: 10 }, make: 'part', unlock: ['part'], got: '金属の部品を作れるようになった' },
    { id: 'pump', problem: '地面の下には、まだたくさんの石炭がある。でも、掘ると水がわいてくる。', todo: '黒い岩場に蒸気ポンプを置き、石炭を入れて動かす', hint: '石炭で湯をわかし、蒸気の力で地下の水をくみ上げます。', count: { s: 'auto.water', n: 100 }, build: 'pump', unlock: ['pump'], got: '地下の水をくみ出せるようになった' },
    { id: 'engine', problem: '川から遠い岩場には、水車の力が届かない。', todo: 'ポンプの近くに蒸気機関を置き、水と石炭を届けて動かす', hint: 'ポンプにくっつけると、水が届き、石炭も分け合います。離れている時は、パイプでつなぎます。', count: { s: 'auto.steam', n: 100 }, build: 'engine', unlock: ['engine', 'pipe'], got: 'どこでも使える力を手に入れた！' },
    { id: 'deep', problem: '鉱石ほり機では、浅い所しか掘れない。', todo: '採掘機を置き、深い所から100個掘る', hint: '蒸気機関から木の軸でつなぎます。石炭の岩場でポンプや蒸気機関にくっつけると、掘った石炭がそのまま入ります。', count: { s: 'auto.deep', n: 100 }, build: 'deep', unlock: ['deep'], got: '深い所から、どんどん掘れるようになった' },
    { id: 'rail', problem: '石炭は山ほど掘れるのに、工場まで運ぶのが間に合わない。', todo: '駅を2つ置いて線路でつなぎ、100個運ぶ', hint: '1つ目が積む駅、2つ目が降ろす駅です。線路がつながると、機関車が走り出します。', count: { s: 'rail.moved', n: 100 }, build: 'station', unlock: ['station', 'rail'], got: '機関車が走り出した！' },
    { id: 'works', problem: '部品もパイプも、手で作っていては追いつかない。', todo: '蒸気の工場を完成させる', hint: '土台を置き、材料を運び込みます。採掘機と製鉄炉を鉄道でつなぐと、早く集まります。', count: { s: 'done.works', n: 1 }, build: 'works', unlock: ['works'], got: '蒸気の工場が動き始めた！' },
];

},
"core/map.js"(require,exports){"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SPAWN = exports.inMap = exports.at = exports.OFF = exports.OLD = exports.H = exports.W = void 0;
exports.hash = hash;
exports.makeMap = makeMap;
// 地図を種の番号から作る。どの端末でも同じ結果になるように、整数だけで計算する
const data_1 = require("core/data.js");
exports.W = 128, exports.H = 128;
// 前の版の地図(64×64)は、新しい地図の真ん中にそのまま入れる。OFF は、そのずれ
exports.OLD = 64, exports.OFF = 32;
const at = (x, y) => y * exports.W + x;
exports.at = at;
const inMap = (x, y) => x >= 0 && y >= 0 && x < exports.W && y < exports.H;
exports.inMap = inMap;
exports.SPAWN = { x: 27 + exports.OFF, y: 31 + exports.OFF };
function hash(a, b, c) {
    let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35) ^ Math.imul(c + 0x165667b1, 0x27d4eb2f);
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
    h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
    return (h ^ (h >>> 15)) >>> 0;
}
// この中の x、y は、前の版の地図の座標。-32から95まである。
// 0から63の中は、前の版と同じ順番と同じ数字で作るので、地形も石も木も変わらない
function makeMap(seed) {
    const terr = new Uint8Array(exports.W * exports.H), obj = new Uint8Array(exports.W * exports.H), A = -exports.OFF, B = exports.OLD + exports.OFF, i0 = (x, y) => (0, exports.at)(x + exports.OFF, y + exports.OFF), inside = (x, y) => (0, exports.inMap)(x + exports.OFF, y + exports.OFF);
    const r = (x, y, k, n) => hash(seed + k * 7919, x, y) % n;
    // 川。上から下へ、少しずつ曲がる。始まりの場所の近くではまっすぐ
    const left = {};
    let cx = 34;
    const bend = (y) => { const out = y < 0 || y >= exports.OLD; cx = Math.max(out ? 26 : 30, Math.min(out ? 46 : 40, cx + r(0, y, 1, 3) - 1)); };
    for (let y = 31; y >= A; y--) {
        if (y < 21 && y % 2 === 0)
            bend(y);
        left[y] = cx;
    }
    cx = 34;
    for (let y = 32; y < B; y++) {
        if (y > 41 && y % 2 === 0)
            bend(y);
        left[y] = cx;
    }
    const RW = 6;
    for (let y = A; y < B; y++) {
        for (let x = left[y]; x < left[y] + RW; x++)
            terr[i0(x, y)] = data_1.T.water;
        for (const x of [left[y] - 1, left[y] + RW])
            terr[i0(x, y)] = data_1.T.sand;
        if (r(1, y, 2, 3) === 0)
            terr[i0(left[y] - 2, y)] = data_1.T.sand;
        if (r(2, y, 2, 3) === 0)
            terr[i0(left[y] + RW + 1, y)] = data_1.T.sand;
    }
    // 外側の小川。鉱石の近くでも水車を回せるように、大きな川へ流れこむ
    const creek = (from, to, y0, k) => { let y = y0; for (let x = from; x <= to; x++) {
        if (x % 3 === 0)
            y = Math.max(y0 - 2, Math.min(y0 + 2, y + r(x, y0, k, 3) - 1));
        for (let q = -1; q <= 4; q++) {
            const i = i0(x, y + q);
            if (terr[i] === data_1.T.water)
                continue;
            if (q < 0 || q > 3)
                terr[i] = data_1.T.sand;
            else
                terr[i] = Math.abs(x - from) % 17 > 14 ? data_1.T.shallow : data_1.T.water;
        }
    } };
    creek(A, left[-15] - 1, -17, 21);
    creek(left[75] + RW, B - 1, 73, 22);
    // 歩いて渡れる浅瀬
    for (const y0 of [-24, 14, 49, 84])
        for (let y = y0; y < y0 + 2; y++)
            for (let x = left[y]; x < left[y] + RW; x++)
                terr[i0(x, y)] = data_1.T.shallow;
    // かたまり。中心から離れるほど減る
    const blob = (bx, by, rx, ry, t, k) => {
        for (let y = by - ry; y <= by + ry; y++)
            for (let x = bx - rx; x <= bx + rx; x++) {
                if (!inside(x, y))
                    continue;
                const i = i0(x, y);
                if (terr[i] === data_1.T.water || terr[i] === data_1.T.shallow)
                    continue;
                const d = ((x - bx) * (x - bx) * 100) / (rx * rx) + ((y - by) * (y - by) * 100) / (ry * ry);
                if (d < 85 + r(x, y, k, 30))
                    terr[i] = t;
            }
    };
    blob(28, 23, 4, 3, data_1.T.rock, 3);
    blob(31, 38, 2, 3, data_1.T.clay, 4);
    blob(left[7] - 6, 7, 5, 3, data_1.T.rock, 5);
    blob(left[54] - 6, 56, 4, 3, data_1.T.rock, 6);
    blob(left[26] + RW + 6, 25, 4, 4, data_1.T.rock, 7);
    blob(left[52] + RW + 7, 46, 4, 3, data_1.T.rock, 8);
    blob(left[17] - 3, 18, 2, 2, data_1.T.clay, 9);
    blob(left[36] + RW + 2, 36, 2, 3, data_1.T.clay, 10);
    blob(left[57] + RW + 2, 57, 2, 3, data_1.T.clay, 11);
    // 石炭は、あとの版で足した。ほかの岩場や川には重ねず、草の上にだけ置く
    const seam = (bx, by, rx, ry, k) => { for (let y = by - ry; y <= by + ry; y++)
        for (let x = bx - rx; x <= bx + rx; x++) {
            if (!inside(x, y) || (x >= 0 && y >= 0 && x < exports.OLD && y < exports.OLD) || terr[i0(x, y)] !== data_1.T.grass)
                continue;
            if (((x - bx) * (x - bx) * 100) / (rx * rx) + ((y - by) * (y - by) * 100) / (ry * ry) < 85 + r(x, y, k, 30))
                terr[i0(x, y)] = data_1.T.coal;
        } };
    // 外側の鉱石。銅は北の小川の手前、すずは川の向こう、鉄は小川の奥
    const j = (k, n) => r(k, 77, 23, n * 2 + 1) - n;
    blob(8 + j(1, 3), -8, 5, 4, data_1.T.copper, 31);
    blob(12 + j(2, 3), 73, 5, 4, data_1.T.copper, 32);
    blob(63 + j(3, 3), 67, 4, 3, data_1.T.tin, 33);
    blob(58 + j(4, 3), -9, 4, 4, data_1.T.tin, 34);
    blob(-3 + j(5, 3), -25, 6, 4, data_1.T.iron, 35);
    blob(80 + j(6, 3), 83, 6, 4, data_1.T.iron, 36);
    blob(-20, 33 + j(7, 4), 4, 5, data_1.T.iron, 37);
    blob(-16, -8 + j(8, 2), 5, 4, data_1.T.rock, 38);
    blob(80, 25 + j(9, 5), 5, 5, data_1.T.rock, 39);
    blob(-14, 62 + j(10, 4), 5, 4, data_1.T.rock, 40);
    blob(74, -24, 5, 3, data_1.T.rock, 41);
    blob(20, -12, 2, 2, data_1.T.clay, 42);
    blob(74, 68, 2, 2, data_1.T.clay, 43);
    blob(-18, 12, 3, 3, data_1.T.clay, 44);
    blob(84, 48, 3, 3, data_1.T.clay, 45);
    // 木は森ごとにまとめる
    seam(-19 + r(1, 5, 31, 3), 12 + r(2, 5, 31, 5), 7, 6, 32);
    seam(79 + r(3, 5, 31, 5), 9 + r(4, 5, 31, 5), 6, 6, 33);
    seam(55 + r(5, 5, 31, 5), 87 + r(6, 5, 31, 3), 6, 5, 34);
    const forest = (x, y) => {
        const s = 8, gx = Math.floor(x / s), gy = Math.floor(y / s), fx = x - gx * s, fy = y - gy * s;
        const v = (a, b) => r(a, b, 12, 100);
        return (v(gx, gy) * (s - fx) * (s - fy) + v(gx + 1, gy) * fx * (s - fy) + v(gx, gy + 1) * (s - fx) * fy + v(gx + 1, gy + 1) * fx * fy) / (s * s);
    };
    const ORE = { [data_1.T.copper]: data_1.O.copper, [data_1.T.tin]: data_1.O.tin, [data_1.T.iron]: data_1.O.iron, [data_1.T.coal]: data_1.O.coal };
    for (let y = A; y < B; y++)
        for (let x = A; x < B; x++) {
            const i = i0(x, y), t = terr[i], n = r(x, y, 13, 1000), dx = Math.abs(x + exports.OFF - exports.SPAWN.x), dy = Math.abs(y + exports.OFF - exports.SPAWN.y), near = dx < 5 && dy < 5;
            if (ORE[t]) {
                if (n < 420)
                    obj[i] = ORE[t];
                continue;
            }
            if (t === data_1.T.rock) {
                if (n < 330)
                    obj[i] = data_1.O.boulder;
                else if (n < 430)
                    obj[i] = data_1.O.pebble;
                continue;
            }
            if (t === data_1.T.sand) {
                if (n < 120)
                    obj[i] = data_1.O.pebble;
                continue;
            }
            if (t !== data_1.T.grass)
                continue;
            const f = forest(x, y), edge = x < A + 2 || y < A + 2 || x > B - 3 || y > B - 3, wild = x < 0 || y < 0 || x >= exports.OLD || y >= exports.OLD;
            if (!near && (edge ? n < 700 : n < (f > 58 ? (wild ? 420 : 300) : f > 42 ? (wild ? 130 : 90) : 18)))
                obj[i] = data_1.O.tree;
            else if (n > 962)
                obj[i] = data_1.O.pebble;
            else if (n > 920)
                obj[i] = data_1.O.twig;
            else if (n > 872)
                obj[i] = data_1.O.vine;
        }
    // 始まりの場所に、最初に使う物を必ず置く
    const put = (x, y, o) => { const i = (0, exports.at)(exports.SPAWN.x + x, exports.SPAWN.y + y); if (terr[i] === data_1.T.grass || terr[i] === data_1.T.sand)
        obj[i] = o; };
    for (let y = -1; y <= 1; y++)
        for (let x = -1; x <= 1; x++)
            obj[(0, exports.at)(exports.SPAWN.x + x, exports.SPAWN.y + y)] = data_1.O.none;
    put(2, 0, data_1.O.pebble);
    put(3, -2, data_1.O.pebble);
    put(-2, 1, data_1.O.pebble);
    put(1, 3, data_1.O.pebble);
    put(-3, -2, data_1.O.pebble);
    put(4, 2, data_1.O.pebble);
    put(-2, -1, data_1.O.twig);
    put(2, 2, data_1.O.twig);
    put(-1, 3, data_1.O.twig);
    put(3, 1, data_1.O.twig);
    put(0, -3, data_1.O.vine);
    put(-3, 2, data_1.O.vine);
    put(2, -2, data_1.O.vine);
    put(-4, 0, data_1.O.vine);
    put(-5, -3, data_1.O.tree);
    put(-6, 1, data_1.O.tree);
    put(-5, 3, data_1.O.tree);
    put(-6, -1, data_1.O.tree);
    put(-4, 5, data_1.O.tree);
    put(-6, 4, data_1.O.tree);
    return { terr, obj };
}

},
"core/path.js"(require,exports){"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dirOf = void 0;
exports.linePath = linePath;
exports.tunnelPath = tunnelPath;
exports.planBelt = planBelt;
exports.accepts = accepts;
exports.suggestLine = suggestLine;
exports.suggestSpot = suggestSpot;
// 軸やベルトの「おすすめの線」と「おすすめの場所」を探す
const data_1 = require("core/data.js");
const map_1 = require("core/map.js");
const sim_1 = require("core/sim.js");
const RIVER = 34 + map_1.OFF;
const dirOf = (ax, ay, bx, by) => (by < ay ? 0 : bx > ax ? 1 : by > ay ? 2 : 3);
exports.dirOf = dirOf;
// from のどれかから to まで、一番短い線を1回で探す
function linePath(s, b, from, to, trees = false) {
    const free = (x, y) => { if (!(0, map_1.inMap)(x, y))
        return false; const w = s.blocked(b, x, y); return !w || (trees && w === sim_1.CUT); }, ends = new Map(s.around(to).map(c => [(0, map_1.at)(c[0], c[1]), c[2]])), prev = new Map(), q = [];
    for (const f of from)
        for (const [x, y] of s.around(f))
            if (free(x, y) && !prev.has((0, map_1.at)(x, y))) {
                prev.set((0, map_1.at)(x, y), -1);
                q.push((0, map_1.at)(x, y));
            }
    for (let h = 0; h < q.length; h++) {
        const i = q[h], x = i % map_1.W, y = (i / map_1.W) | 0;
        if (ends.has(i)) {
            const p = [];
            for (let k = i; k >= 0; k = prev.get(k))
                p.unshift(k);
            return p.map((j, n) => { const a = j % map_1.W, c = (j / map_1.W) | 0, nx = p[n + 1]; return [a, c, nx === undefined ? (ends.get(i) + 2) % 4 : (0, exports.dirOf)(a, c, nx % map_1.W, (nx / map_1.W) | 0)]; });
        }
        // まっすぐ進む向きを先に調べて、曲がり角を減らす
        const pv = prev.get(i), d0 = pv >= 0 ? (0, exports.dirOf)(pv % map_1.W, (pv / map_1.W) | 0, x, y) : 1;
        for (const t of [0, 1, 3, 2]) {
            const d = (d0 + t) % 4, nx = x + [0, 1, 0, -1][d], ny = y + [-1, 0, 1, 0][d];
            if (free(nx, ny) && !prev.has((0, map_1.at)(nx, ny))) {
                prev.set((0, map_1.at)(nx, ny), i);
                q.push((0, map_1.at)(nx, ny));
            }
        }
    }
    return null;
}
// 積む駅と、そこからもう引いてある線路
function joinedRails(s, load) { const out = [...load], seen = new Set(load.map(m => m.id)); for (let h = 0; h < out.length; h++)
    for (const [x, y] of s.around(out[h])) {
        const n = s.machineAt(x, y);
        if (n && n.b === 'rail' && !seen.has(n.id)) {
            seen.add(n.id);
            out.push(n);
        }
    } return out; }
// ベルトの線。ふさがれた所は、3マスまで地下をくぐる。くぐる前と後は、まっすぐに進む
function tunnelPath(s, from, to) {
    const free = (x, y) => (0, map_1.inMap)(x, y) && !s.blocked('belt', x, y), ends = new Map(s.around(to).map(c => [(0, map_1.at)(c[0], c[1]), (c[2] + 2) % 4])), HOP = data_1.BUILDS.under.reach, best = new Map(), prev = new Map(), bucket = [];
    const put = (i, f, cost, p) => { const k = i * 5 + f; if (cost > 90 || (best.has(k) && best.get(k) <= cost))
        return; best.set(k, cost); prev.set(k, p); (bucket[cost] ||= []).push(k); };
    for (const f of from)
        for (const [x, y] of s.around(f))
            if (free(x, y))
                put((0, map_1.at)(x, y), 4, 0, -1);
    for (let c = 0; c < bucket.length; c++)
        for (const k of bucket[c] || []) {
            if (best.get(k) !== c)
                continue;
            const i = (k / 5) | 0, f = k % 5, x = i % map_1.W, y = (i / map_1.W) | 0;
            if (ends.has(i) && (f === 4 || ends.get(i) === f)) {
                const list = [];
                for (let q = k; q >= 0; q = prev.get(q))
                    list.unshift((q / 5) | 0);
                const p = [];
                for (const q of list) {
                    const a = q % map_1.W, b = (q / map_1.W) | 0;
                    while (p.length) {
                        const [u, v] = p[p.length - 1];
                        if (Math.abs(u - a) + Math.abs(v - b) <= 1)
                            break;
                        p.push([u + Math.sign(a - u), v + Math.sign(b - v)]);
                    }
                    p.push([a, b]);
                }
                return p.map(([a, b], n) => [a, b, p[n + 1] ? (0, exports.dirOf)(a, b, p[n + 1][0], p[n + 1][1]) : ends.get(i)]);
            }
            for (let d = 0; d < 4; d++) {
                if (f !== 4 && f !== d)
                    continue;
                const nx = x + sim_1.DX[d], ny = y + sim_1.DY[d];
                if (free(nx, ny)) {
                    put((0, map_1.at)(nx, ny), 4, c + 1, k);
                    continue;
                }
                for (let g = 2; g <= HOP + 1; g++) {
                    const a = x + sim_1.DX[d] * g, b = y + sim_1.DY[d] * g;
                    if (!(0, map_1.inMap)(a, b))
                        break;
                    if (free(a, b)) {
                        put((0, map_1.at)(a, b), d, c + g + 4, k);
                        break;
                    }
                }
            }
        }
    return null;
}
// なぞった線を、ベルトの部品に分ける。ほかの物と交わる所は地下にし、流れているベルトの途中から出る線は分岐にする
function planBelt(s, path) {
    const n = path.length, m = path.map(q => s.machineAt(q[0], q[1])), inD = (i) => path[i ? i - 1 : 0][2], can = s.unlocked('under'), out = [], res = { t: out, why: '', at: -1, split: false, under: 0 };
    const wall = (i) => { const o = m[i], d = path[i][2]; if (!o) {
        const t = s.map.terr[(0, map_1.at)(path[i][0], path[i][1])];
        return t === data_1.T.water || t === data_1.T.shallow;
    } if (o.b === 'belt')
        return i > 0 && i < n - 1 && inD(i) === d && o.d % 2 !== d % 2; return o.b !== 'split' && o.b !== 'sort'; };
    const stop = (why, i) => { if (!res.why) {
        res.why = why;
        res.at = i;
    } };
    for (let i = 0; i < n; i++) {
        const [x, y, d] = path[i], o = m[i];
        if (i + 1 < n && can && wall(i + 1) && !wall(i)) {
            let j = i + 1;
            while (j < n && (wall(j) || (j + 1 < n && wall(j + 1))))
                j++;
            if (j < n) {
                let ok = true;
                for (let k = i; k < j; k++)
                    if (path[k][2] !== d)
                        ok = false;
                if (path[j][2] !== d || !ok)
                    stop('くぐる前と後は、まっすぐに引きます', i);
                else if (o && o.b !== 'belt')
                    stop('分岐や仕分けのすぐとなりからは、くぐれません', i);
                else {
                    out.push([x, y, 4 + d], [path[j][0], path[j][1], 8 + d]);
                    res.under++;
                    i = j;
                    continue;
                }
            }
            else
                stop('くぐった先に、出口を置く場所がありません', i);
        }
        if (o && o.b === 'belt' && n > 1) {
            if (i === 0 && !m[1] && s.unlocked('split') && o.d % 2 !== d % 2) {
                const f = s.machineAt(x + sim_1.DX[o.d], y + sim_1.DY[o.d]);
                if (f && (data_1.BELTS.has(f.b) ? s.flows(o, f, o.d) : !!f.in)) {
                    out.push([x, y, 16 + d]);
                    res.split = true;
                    continue;
                }
            }
            if (i === n - 1 && !m[i - 1] && o.d !== (d + 2) % 4)
                continue; // ほかのベルトの横に合流する
        }
        out.push([x, y, d]);
    }
    return res;
}
const soft = (m) => m.b !== 'fire' && (data_1.BUILDS[m.b].kind === 'burner' || data_1.BUILDS[m.b].kind === 'smelt'); // 機械の次に、かまどや炉をつなぐ
const near = (l, a) => l.map(m => [Math.hypot(m.x - a.x, m.y - a.y), m]).sort((p, q) => p[0] - q[0]).map(q => q[1]);
// 今いっぱいかどうかに関わらず、その素材を使う機械か
function accepts(s, m, it) { return s.room({ ...m, in: {}, fuel: 0 }, it) > 0; }
function suggestLine(s, b, only) {
    let best = null;
    const tryIt = (a, c, trees = false) => { const p = linePath(s, b, a, c, trees); if (p && p.length < (b === 'rail' ? 160 : 40) && (!best || p.length < best.length))
        best = p; };
    if (b === 'shaft') {
        const dst = only ? [only] : s.w.m.filter(m => (0, sim_1.drains)(data_1.BUILDS[m.b]) && !(s.netInfo.get(m.id)?.have));
        for (const c of dst.slice(0, 8)) {
            const spare = (n) => s.w.m.filter(m => { const q = s.isPower(m) && s.netInfo.get(m.id); return !!q && q.have > 0 && q.have - q.use >= n; });
            tryIt(spare(data_1.BUILDS[c.b].power || 1), c);
            if (!only && !best)
                tryIt(spare(-1e9), c);
        }
    }
    if (b === 'pipe') {
        const near = s.w.m.filter(m => m.b === 'pump' || m.b === 'pipe' || (m.b === 'engine' && s.wet.has(m.id)));
        for (const c of (only ? [only] : s.w.m.filter(m => m.b === 'engine' && !s.wet.has(m.id))).slice(0, 4))
            tryIt(near, c);
    }
    if (b === 'rail') {
        const st = s.w.m.filter(m => m.b === 'station'), load = st.filter(m => m.r === 'load' && !s.lines.has(m.id)), drop = st.filter(m => m.r === 'drop');
        const from = joinedRails(s, load);
        for (const trees of [false, true])
            if (!best)
                for (const c of drop.slice(0, 4))
                    tryIt(from, c, trees);
    } // 森でふさがれていたら、切る木がわかるように通す
    if (b === 'belt' && only) {
        const it = only.r, dst = s.w.m.filter(m => m.id !== only.id && m.b !== 'store' && !data_1.BELTS.has(m.b) && !!m.in && (!it || accepts(s, m, it)));
        for (const c of near(dst, only).slice(0, 6))
            tryIt([only], c);
        if (!best && s.unlocked('under'))
            for (const c of near(dst, only).slice(0, 3)) {
                const p = tunnelPath(s, [only], c);
                if (p && (!best || p.length < best.length))
                    best = p;
            }
        return best;
    }
    if (b === 'belt') {
        const src = s.w.m.filter(m => (data_1.BUILDS[m.b].kind === 'maker' || soft(m)) && !s.around(m).some(([x, y, side]) => { const n = s.machineAt(x, y); return !!n && (n.b === 'store' || (n.b === 'belt' && n.d !== (side + 2) % 4) || (data_1.BELTS.has(n.b) && n.b !== 'belt' && n.b !== 'outlet')); })), dst = s.w.m.filter(m => m.b === 'store');
        for (const late of [false, true])
            if (!best)
                for (const a of src.filter(m => soft(m) === late).slice(0, 8))
                    for (const c of dst.slice(0, 8))
                        tryIt([a], c);
        if (!best && s.unlocked('under'))
            for (const a of [...src.filter(m => !soft(m)), ...src.filter(soft)].slice(0, 6)) {
                for (const c of near(dst, a).slice(0, 2)) {
                    const p = tunnelPath(s, [a], c);
                    if (p && p.length < 40 && (!best || p.length < best.length))
                        best = p;
                }
                if (best)
                    break;
            }
    }
    return best;
}
function suggestSpot(s, b, px, py) {
    const d = data_1.BUILDS[b], pts = [[px, py, .5]];
    const mk = (f) => s.w.m.filter(f).map(m => [m.x + .5, m.y + .5]);
    let near = [];
    if (b === 'engine') {
        near = mk(m => m.b === 'pump');
        if (near.length) {
            px = near[near.length - 1][0];
            py = near[near.length - 1][1];
            near = [];
            pts[0] = [px, py, 1];
        }
    }
    if (b === 'split' || b === 'sort')
        return null; // どのベルトの上かは、自分で選ぶ
    if (b === 'outlet') { // 倉庫のとなりで、材料を使う機械に近い所
        let best = null, bs = 1e9;
        const use = s.w.m.filter(m => data_1.BUILDS[m.b].kind === 'smelt' || data_1.BUILDS[m.b].kind === 'burner');
        for (const m of s.w.m)
            if (m.b === 'store')
                for (const [x, y] of s.around(m)) {
                    if (s.blocked(b, x, y))
                        continue;
                    const open = [0, 1, 2, 3].filter(d => (0, map_1.inMap)(x + sim_1.DX[d], y + sim_1.DY[d]) && !s.grid[(0, map_1.at)(x + sim_1.DX[d], y + sim_1.DY[d])]).length, v = (open ? 0 : 30) - open + Math.hypot(x - px, y - py) * .3 + (use.length ? Math.min(...use.map(q => Math.hypot(q.x + .5 - x, q.y + .5 - y))) : 0);
                    if (v < bs) {
                        bs = v;
                        best = [x, y];
                    }
                }
        return best;
    }
    if (b === 'station') { // 1つ目は採掘機の横、2つ目は大きな製鉄炉か倉庫の横
        const n = s.w.m.reduce((q, m) => q + (m.b !== 'station' ? 0 : m.r === 'load' ? 1 : -1), 0), to = n > 0 ? s.w.m.find(m => m.b === 'store') : [...s.w.m].reverse().find(m => m.b === 'deep') || [...s.w.m].reverse().find(m => m.b === 'miner');
        if (to)
            return (n > 0 ? beside(s, b, to, px, py, reach(s)) : null) || beside(s, b, to, px, py, null);
    }
    if (b === 'wheel') {
        near = mk(m => (0, sim_1.drains)(data_1.BUILDS[m.b]) && !(s.netInfo.get(m.id)?.have));
        if (!near.length) {
            let bd = 1e9, c = null;
            for (let y = 0; y < map_1.H; y++)
                for (let x = 0; x < map_1.W; x++)
                    if (s.map.terr[(0, map_1.at)(x, y)] === data_1.T.rock) {
                        const q = Math.hypot(x - px, y - py) + Math.abs(x - RIVER);
                        if (q < bd) {
                            bd = q;
                            c = [x, y];
                        }
                    }
            if (c)
                near = [c];
        }
    }
    if (d.on === 'ore' || d.on === 'wood' || d.kind === 'bellows')
        return farSpot(s, b, px, py);
    if (d.kind === 'maker')
        near = mk(m => (m.b === 'wheel' || !!m.done) && s.netInfo.get(m.id).use < s.netInfo.get(m.id).have);
    if (b === 'furnace' || b === 'works')
        near = mk(m => (data_1.BUILDS[m.b].kind === 'source' || !!m.done)); // あとで水車ふいごをつなげるように、水車の近く
    if (b === 'store') {
        near = mk(m => data_1.BUILDS[m.b].kind === 'maker');
        // まだ機械がなければ、これから機械を置く岩場の近くにする。ベルトが短く済む
        if (!near.length) {
            let bd = 1e9;
            for (let y = 0; y < map_1.H; y++)
                for (let x = 0; x < map_1.W; x++)
                    if (s.map.terr[(0, map_1.at)(x, y)] === data_1.T.rock) {
                        const q = Math.hypot(x - px, y - py) + Math.abs(x - RIVER);
                        if (q < bd) {
                            bd = q;
                            near = [[x, y]];
                        }
                    }
        }
    }
    if (near.length) {
        near.sort((a, c) => Math.hypot(a[0] - px, a[1] - py) - Math.hypot(c[0] - px, c[1] - py));
        pts.push([near[0][0], near[0][1], 2]);
    }
    let best = null, bs = 1e9;
    for (let y = 0; y < map_1.H; y++)
        for (let x = 0; x < map_1.W; x++) {
            if (Math.abs(x - px) > 26 || Math.abs(y - py) > 26 || s.blocked(b, x, y))
                continue;
            if (x <= px && px < x + d.w && y <= py && py < y + d.h)
                continue; // 自分の足もとは避ける
            let v = 0;
            for (const [a, c, w] of pts)
                v += Math.hypot(x + d.w / 2 - a, y + d.h / 2 - c) * w;
            if (b === 'engine' || b === 'station')
                for (let c = 0; c < d.h; c++)
                    for (let a = 0; a < d.w; a++)
                        if (data_1.ORE[s.map.terr[(0, map_1.at)(x + a, y + c)]])
                            v += 3; // 鉱石の上は、採掘機のために空けておく
            // 機械どうしがくっつきすぎると、軸やベルトを引けない
            if (d.w > 1)
                for (const m of s.w.m)
                    if (data_1.BUILDS[m.b].w > 1 && Math.abs(m.x - x) < 3 && Math.abs(m.y - y) < 3)
                        v += 3;
            if (v < bs) {
                bs = v;
                best = [x, y];
            }
        }
    return best;
}
// 地図全体から探す物。ほり機は水の近くの鉱石、のこぎりは水車の近くの森、ふいごは炉のとなり
function farSpot(s, b, px, py) {
    const d = data_1.BUILDS[b], pw = s.w.m.filter(m => data_1.BUILDS[m.b].kind === 'source' || !!m.done && !!data_1.BUILDS[m.b].power && !(0, sim_1.drains)(data_1.BUILDS[m.b]));
    let best = null, bs = 1e9;
    const toPower = (x, y) => { let q = 40; for (const m of pw)
        q = Math.min(q, Math.hypot(m.x - x, m.y - y)); return q; };
    const toWater = (x, y) => { for (let r = 1; r < 16; r++)
        for (let k = -r; k <= r; k++)
            for (const [a, c] of [[x + k, y - r], [x + k, y + r], [x - r, y + k], [x + r, y + k]])
                if ((0, map_1.inMap)(a, c) && s.map.terr[(0, map_1.at)(a, c)] === data_1.T.water)
                    return r; return 16; };
    const test = (x, y, v) => { if (v < bs && !s.blocked(b, x, y)) {
        bs = v;
        best = [x, y];
    } };
    if (d.kind === 'bellows') {
        for (const f of s.w.m)
            if (f.air !== undefined && !data_1.BUILDS[f.b].power) {
                const fed = s.around(f).some(([x, y]) => s.machineAt(x, y)?.b === b);
                for (let y = f.y - d.h; y <= f.y + 2; y++)
                    for (let x = f.x - d.w; x <= f.x + 2; x++) {
                        const cornerX = x === f.x - d.w || x === f.x + 2, cornerY = y === f.y - d.h || y === f.y + 2;
                        if (cornerX === cornerY)
                            continue;
                        test(x, y, toPower(x, y) + (fed ? 200 : 0) + Math.hypot(x - px, y - py) * .1);
                    }
            }
        return best;
    }
    const terr = (x, y) => ((0, map_1.inMap)(x, y) ? s.map.terr[(0, map_1.at)(x, y)] : 0), rich = (x, y) => { let n = 0, t = terr(x, y); for (let c = -2; c < d.h + 2; c++)
        for (let a = -2; a < d.w + 2; a++)
            if (terr(x + a, y + c) === t)
                n++; return n; };
    if (d.deep) {
        const pumps = s.w.m.filter(m => m.b === 'pump');
        if (pumps.length) {
            for (let y = 1; y < map_1.H - d.h; y++)
                for (let x = 1; x < map_1.W - d.w; x++) {
                    if (!data_1.ORE[terr(x, y)])
                        continue;
                    for (const p of pumps)
                        if (Math.max(Math.abs(p.x - x), Math.abs(p.y - y)) <= data_1.DRY)
                            test(x, y, Math.hypot(p.x - x, p.y - y) - 8 * touch(s, b, x, y) + ((0, sim_1.itemOf)(p) === data_1.ORE[terr(x, y)] ? 0 : 20) - (p.on ? 30 : 0));
                }
            if (best)
                return best;
        }
    }
    // 水がぬけていない採掘機があれば、その近くに置く
    if (b === 'pump') {
        const wetDeep = s.w.m.filter(m => data_1.BUILDS[m.b].deep && !s.dry.has(m.id) && !s.w.m.some(p => p.b === 'pump' && Math.max(Math.abs(p.x - m.x), Math.abs(p.y - m.y)) <= data_1.DRY));
        for (const m of wetDeep)
            for (let y = m.y - data_1.DRY; y <= m.y + data_1.DRY; y++)
                for (let x = m.x - data_1.DRY; x <= m.x + data_1.DRY; x++)
                    if (data_1.ORE[terr(x, y)])
                        test(x, y, Math.hypot(x - m.x, y - m.y));
        if (best)
            return best;
    }
    // ポンプは石炭の岩場のはしに置き、真ん中を採掘機に残す
    if (b === 'pump') {
        for (let y = 1; y < map_1.H - d.h; y++)
            for (let x = 1; x < map_1.W - d.w; x++)
                if (terr(x, y) === data_1.T.coal)
                    test(x, y, Math.hypot(x - px, y - py) * .5 + rich(x, y) * .6);
        if (best)
            return best;
    }
    for (let y = 1; y < map_1.H - d.h; y++)
        for (let x = 1; x < map_1.W - d.w; x++) {
            if (d.on === 'ore') {
                const t = s.map.terr[(0, map_1.at)(x, y)];
                if (!data_1.ORE[t] || (t === data_1.T.coal && !s.w.stats['got.coal']))
                    continue;
                test(x, y, Math.min(toWater(x, y) * 1.5, toPower(x, y)) + Math.hypot(x - px, y - py));
            }
            else {
                const v = toPower(x, y) * 1.5 + Math.hypot(x - px, y - py) * .3;
                if (v < bs)
                    test(x, y, v);
            }
        }
    return best;
}
// 採掘機がくっつくポンプと蒸気機関の数。くっつくと、掘った石炭がそのまま入る
const touch = (s, b, x, y) => new Set(s.around({ id: 0, b, x, y, d: 0 }).map(([a, c]) => s.machineAt(a, c)).filter(m => m && data_1.BUILDS[m.b].kind === 'steam')).size;
// まだつながっていない積む駅から、線路を引いて行ける所
function reach(s) {
    const open = (x, y) => { const w = s.blocked('rail', x, y); return !w || w === sim_1.CUT; };
    const seen = new Set(), q = [];
    for (const m of s.w.m)
        if (m.b === 'station' && m.r === 'load' && !s.lines.has(m.id))
            for (const [x, y] of s.around(m))
                if (open(x, y) && !seen.has((0, map_1.at)(x, y))) {
                    seen.add((0, map_1.at)(x, y));
                    q.push((0, map_1.at)(x, y));
                }
    for (let h = 0; h < q.length; h++) {
        const x = q[h] % map_1.W, y = (q[h] / map_1.W) | 0;
        for (const [a, c] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]])
            if ((0, map_1.inMap)(a, c) && !seen.has((0, map_1.at)(a, c)) && open(a, c)) {
                seen.add((0, map_1.at)(a, c));
                q.push((0, map_1.at)(a, c));
            }
    }
    return seen;
}
// 相手の建物にくっつく場所。自分に近い側を選ぶ
function beside(s, b, to, px, py, ok) {
    const d = data_1.BUILDS[b], q = data_1.BUILDS[to.b];
    let best = null, bs = 1e9;
    for (let gap = 0; gap < 24 && !best; gap++)
        for (let y = to.y - d.h - gap; y <= to.y + q.h + gap; y++)
            for (let x = to.x - d.w - gap; x <= to.x + q.w + gap; x++) {
                const ax = x + d.w > to.x && x < to.x + q.w, ay = y + d.h > to.y && y < to.y + q.h;
                if (gap === 0 && !(ax !== ay))
                    continue;
                if (s.blocked(b, x, y))
                    continue;
                let open = 0;
                for (const [a, c] of s.around({ id: 0, b, x, y, d: 0 }))
                    if (ok ? ok.has((0, map_1.at)(a, c)) && !s.blocked('rail', a, c) : !s.blocked('rail', a, c))
                        open++;
                if (ok && open < 2)
                    continue;
                const v = Math.hypot(x - px, y - py) * .2 - open;
                if (v < bs) {
                    bs = v;
                    best = [x, y];
                }
            }
    return best;
}

},
"core/sim.js"(require,exports){"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TOOLS = exports.Sim = exports.drains = exports.CUT = exports.itemOf = exports.costList = exports.total = exports.DY = exports.DX = void 0;
exports.newWorld = newWorld;
exports.migrate = migrate;
// 世界の計算。画面にも通信にも触らない。同じ世界に同じ操作を同じ順で入れると、必ず同じ結果になる
const data_1 = require("core/data.js");
Object.defineProperty(exports, "TOOLS", { enumerable: true, get: function () { return data_1.TOOLS; } });
const map_1 = require("core/map.js");
exports.DX = [0, 1, 0, -1], exports.DY = [-1, 0, 1, 0]; // 上、右、下、左
const add = (b, i, n) => { const v = (b[i] || 0) + n; if (v > 0)
    b[i] = v;
else
    delete b[i]; };
const total = (b) => { let n = 0; if (b)
    for (const k of data_1.ITEM_IDS)
        n += b[k] || 0; return n; };
exports.total = total;
const costList = (c) => data_1.ITEM_IDS.filter(k => c[k]).map(k => [k, c[k]]);
exports.costList = costList;
function newWorld(seed) {
    return { v: 2, seed, tick: 0, play: 0, next: 1, goal: 0, stats: {}, players: {}, objs: {}, m: [] };
}
// 前の版(地図が64×64)のセーブを、広い地図の真ん中へ移す
function migrate(w) {
    if (w.v !== 1)
        return w;
    for (const m of w.m) {
        m.x += map_1.OFF;
        m.y += map_1.OFF;
    }
    for (const p of Object.values(w.players)) {
        p.x += map_1.OFF * 100;
        p.y += map_1.OFF * 100;
    }
    const objs = {};
    for (const [k, v] of Object.entries(w.objs)) {
        const i = +k;
        objs[(0, map_1.at)((i % map_1.OLD) + map_1.OFF, Math.floor(i / map_1.OLD) + map_1.OFF)] = v;
    }
    w.objs = objs;
    w.v = 2;
    return w;
}
const itemOf = (m) => m.o || data_1.BUILDS[m.b].item; // ほり機などが作る物
exports.itemOf = itemOf;
const LAP = 'ほかの物と重なっています';
exports.CUT = '先に木を切ってください';
const drains = (d) => d.kind === 'maker' || d.kind === 'bellows' || (d.kind === 'smelt' && !!d.power); // 力を使う機械
exports.drains = drains;
class Sim {
    constructor(w) {
        this.w = w;
        this.grid = new Int32Array(map_1.W * map_1.H);
        this.byId = new Map();
        this.events = [];
        this.net = new Map(); // 機械の番号 → 届いている力の割合(0〜100)
        this.netInfo = new Map();
        this.wet = new Set();
        this.dry = new Set(); // 水が届いている蒸気機関と、水がぬけた採掘機
        this.tun = new Map(); // 地下ベルトの入り口と出口の組
        this.lines = new Map(); // 積む駅から降ろす駅までの線路
        this.rev = 0; // 建物が変わるたびに増える。画面が作り直す合図
        this.map = (0, map_1.makeMap)(w.seed);
        this.reindex();
    }
    reindex() {
        this.grid.fill(0);
        this.byId.clear();
        for (const m of this.w.m) {
            this.byId.set(m.id, m);
            this.cells(m, i => { this.grid[i] = m.id; });
        }
        this.tunnels();
        this.routes();
        this.power();
        this.rev++;
    }
    cells(m, f) {
        const d = data_1.BUILDS[m.b];
        for (let y = m.y; y < m.y + d.h; y++)
            for (let x = m.x; x < m.x + d.w; x++)
                f((0, map_1.at)(x, y), x, y);
    }
    // 機械のまわりのマス
    around(m) {
        const d = data_1.BUILDS[m.b], o = [];
        for (let x = 0; x < d.w; x++) {
            o.push([m.x + x, m.y - 1, 0]);
        }
        for (let y = 0; y < d.h; y++) {
            o.push([m.x + d.w, m.y + y, 1]);
        }
        for (let x = 0; x < d.w; x++) {
            o.push([m.x + x, m.y + d.h, 2]);
        }
        for (let y = 0; y < d.h; y++) {
            o.push([m.x - 1, m.y + y, 3]);
        }
        return o.filter(c => (0, map_1.inMap)(c[0], c[1]));
    }
    machineAt(x, y) { return (0, map_1.inMap)(x, y) ? this.byId.get(this.grid[(0, map_1.at)(x, y)]) : undefined; }
    // 今そこにある物。取ったあとは、時間がたつとまた生える
    objAt(i) {
        const o = this.map.obj[i];
        if (!o || this.grid[i])
            return 0;
        const s = this.w.objs[i];
        if (!s)
            return o;
        if (s[1] === 0)
            return o;
        return s[1] > 0 && this.w.tick >= s[1] ? o : 0;
    }
    solid(x, y) {
        if (!(0, map_1.inMap)(x, y))
            return true;
        const i = (0, map_1.at)(x, y), m = this.byId.get(this.grid[i]);
        if (m)
            return !data_1.BUILDS[m.b].walk;
        if (this.map.terr[i] === data_1.T.water)
            return true;
        const o = this.objAt(i);
        return !!o && !!data_1.OBJS[o].solid;
    }
    // ---- 力の計算 ----
    isPower(m) { const k = data_1.BUILDS[m.b].kind; return k === 'source' || k === 'shaft' || (0, exports.drains)(data_1.BUILDS[m.b]) || (k === 'site' && !!m.done) || (k === 'steam' && !!data_1.BUILDS[m.b].power); }
    // 動いているポンプから、パイプで水が届く蒸気機関と、水がぬけて掘れる採掘機を調べる
    water() {
        this.wet.clear();
        this.dry.clear();
        const seen = new Set(), pipes = (m) => data_1.BUILDS[m.b].kind === 'pipe' || data_1.BUILDS[m.b].kind === 'steam', pumps = this.w.m.filter(m => m.b === 'pump' && m.on);
        for (const s of pumps) {
            if (seen.has(s.id))
                continue;
            const q = [s], eng = [];
            let n = 0;
            seen.add(s.id);
            while (q.length) {
                const m = q.pop();
                if (m.b === 'pump')
                    n += m.on ? data_1.WET : 0;
                else if (m.b === 'engine')
                    eng.push(m.id);
                for (const [x, y] of this.around(m)) {
                    const o = this.machineAt(x, y);
                    if (o && !seen.has(o.id) && pipes(o)) {
                        seen.add(o.id);
                        q.push(o);
                    }
                }
            }
            eng.sort((a, b) => a - b).slice(0, n).forEach(i => this.wet.add(i));
        }
        for (const m of this.w.m)
            if (data_1.BUILDS[m.b].deep && pumps.some(p => Math.max(Math.abs(p.x - m.x), Math.abs(p.y - m.y)) <= data_1.DRY))
                this.dry.add(m.id);
    }
    // 積む駅ごとに、線路でつながった一番近い降ろす駅を探す
    routes() {
        this.lines.clear();
        for (const s of this.w.m) {
            if (s.b !== 'station' || s.r !== 'load')
                continue;
            const prev = new Map(), q = [];
            for (const [x, y] of this.around(s))
                if (this.machineAt(x, y)?.b === 'rail' && !prev.has((0, map_1.at)(x, y))) {
                    prev.set((0, map_1.at)(x, y), -1);
                    q.push((0, map_1.at)(x, y));
                }
            for (let h = 0; h < q.length; h++) {
                const i = q[h], x = i % map_1.W, y = (i / map_1.W) | 0;
                let end = 0;
                for (let d = 0; d < 4; d++) {
                    const o = this.machineAt(x + exports.DX[d], y + exports.DY[d]);
                    if (!o)
                        continue;
                    if (o.b === 'station' && o.r === 'drop') {
                        end = o.id;
                        break;
                    }
                    const j = (0, map_1.at)(x + exports.DX[d], y + exports.DY[d]);
                    if (o.b === 'rail' && !prev.has(j)) {
                        prev.set(j, i);
                        q.push(j);
                    }
                }
                if (end) {
                    const path = [];
                    for (let k = i; k >= 0; k = prev.get(k))
                        path.unshift(k);
                    this.lines.set(s.id, { to: end, path });
                    break;
                }
            }
        }
    }
    // 地下ベルトの入り口ごとに、同じ向きの一番近い出口を探す
    tunnels() {
        this.tun.clear();
        for (const m of this.w.m) {
            if (m.b !== 'under' || m.r !== 'in')
                continue;
            const far = (0, data_1.defOf)(m).reach + 1;
            for (let g = 1; g <= far; g++) {
                const n = this.machineAt(m.x + exports.DX[m.d] * g, m.y + exports.DY[m.d] * g);
                if (!n || n.b !== 'under' || n.d !== m.d)
                    continue;
                if (n.r === 'out' && !this.tun.has(n.id)) {
                    this.tun.set(m.id, n.id);
                    this.tun.set(n.id, m.id);
                }
                break;
            }
        }
    }
    power() {
        this.water();
        this.net.clear();
        this.netInfo.clear();
        const seen = new Set();
        for (const s of this.w.m) {
            if (seen.has(s.id) || !this.isPower(s))
                continue;
            const group = [], q = [s];
            seen.add(s.id);
            while (q.length) {
                const m = q.pop();
                group.push(m);
                for (const [x, y] of this.around(m)) {
                    const n = this.machineAt(x, y);
                    if (n && !seen.has(n.id) && this.isPower(n)) {
                        seen.add(n.id);
                        q.push(n);
                    }
                }
            }
            let have = 0, use = 0;
            for (const m of group) {
                const d = (0, data_1.defOf)(m);
                if ((0, exports.drains)(d))
                    use += d.power;
                else if (d.kind === 'source' || d.kind === 'site' || (d.kind === 'steam' && m.on && this.wet.has(m.id)))
                    have += d.power;
            }
            const rate = !have ? 0 : !use ? 100 : Math.min(100, Math.floor((have * 100) / use));
            for (const m of group) {
                this.net.set(m.id, rate);
                this.netInfo.set(m.id, { have, use });
            }
        }
    }
    // ---- 材料 ----
    cap(p) { return p.tools.cart ? data_1.BAG_CART : p.tools.basket ? data_1.BAG_BASKET : data_1.BAG; }
    have(p, i) { let n = p.bag[i] || 0; for (const m of this.w.m)
        if (m.b === 'store')
            n += m.in[i] || 0; return n; }
    can(p, c) { return (0, exports.costList)(c).every(([i, n]) => this.have(p, i) >= n); }
    pay(p, i, n) {
        const a = Math.min(n, p.bag[i] || 0);
        add(p.bag, i, -a);
        n -= a;
        for (const m of this.w.m) {
            if (!n)
                break;
            if (m.b !== 'store')
                continue;
            const t = Math.min(n, m.in[i] || 0);
            if (t) {
                add(m.in, i, -t);
                n -= t;
            }
        }
    }
    missing(p, c) { return (0, exports.costList)(c).filter(([i, n]) => this.have(p, i) < n).map(([i, n]) => `${data_1.ITEMS[i].name}があと${n - this.have(p, i)}`).join('、'); }
    stat(k, n = 1) { this.w.stats[k] = (this.w.stats[k] || 0) + n; }
    // 使えるようになった物
    unlocked(id) { for (let g = 0; g <= this.w.goal && g < data_1.GOALS.length; g++)
        if (data_1.GOALS[g].unlock?.includes(id))
            return true; return false; }
    // ---- 置けるかどうか。だめな時は理由を返す ----
    blocked(b, x, y) {
        const d = data_1.BUILDS[b];
        for (let yy = y; yy < y + d.h; yy++)
            for (let xx = x; xx < x + d.w; xx++) {
                if (!(0, map_1.inMap)(xx, yy))
                    return '地図の外には置けません';
                const i = (0, map_1.at)(xx, yy), t = this.map.terr[i];
                if (this.grid[i]) {
                    if ((d.kind === 'split' || d.kind === 'sort') && this.machineAt(xx, yy).b === 'belt')
                        return '';
                    return LAP;
                }
                if (d.on === 'water') {
                    if (t !== data_1.T.water)
                        return '川の深い所に置きます';
                }
                else if ((t === data_1.T.water || t === data_1.T.shallow) && d.kind !== 'rail')
                    return '水の上には置けません';
                if (d.on === 'rock' && t !== data_1.T.rock)
                    return '灰色の岩場に置きます';
                if (d.on === 'clay' && t !== data_1.T.clay)
                    return '赤茶色の粘土の上に置きます';
                if (d.on === 'ore' && !data_1.ORE[t])
                    return '鉱石か石炭の岩場に置きます';
                if (d.on === 'ore' && t !== this.map.terr[(0, map_1.at)(x, y)])
                    return '1種類の岩場の上だけに置きます';
                const o = this.objAt(i);
                if (o && data_1.OBJS[o].tool === 'axe' && d.on !== 'wood')
                    return exports.CUT;
            }
        if (d.kind === 'outlet' && !this.around({ id: 0, b, x, y, d: 0 }).some(([xx, yy]) => this.machineAt(xx, yy)?.b === 'store'))
            return '倉庫のとなりに置きます';
        if (d.on === 'wood' && this.trees(x, y, d) < 8)
            return '木が多い森の中に置きます';
        if (d.on === 'water' && d.kind !== 'bridge') {
            const land = this.around({ id: 0, b, x, y, d: 0 }).some(([xx, yy]) => { const t = this.map.terr[(0, map_1.at)(xx, yy)]; return t !== data_1.T.water && t !== data_1.T.shallow; });
            if (!land)
                return '川岸につくように置きます';
        }
        return '';
    }
    // まわりに生えている木の数。切ったばかりの木も数える
    trees(x, y, d) { let n = 0; for (let yy = y - 3; yy < y + d.h + 3; yy++)
        for (let xx = x - 3; xx < x + d.w + 3; xx++)
            if ((0, map_1.inMap)(xx, yy) && this.map.obj[(0, map_1.at)(xx, yy)] === data_1.O.tree && this.w.objs[(0, map_1.at)(xx, yy)]?.[1] !== -1)
                n++; return n; }
    place(b, x, y, d) {
        const def = data_1.BUILDS[b], m = { id: this.w.next++, b, x, y, d };
        if (def.kind === 'burner')
            Object.assign(m, { in: {}, out: {}, fuel: 0, p: 0, rr: 0 });
        if (def.kind === 'store')
            m.in = {};
        if (def.kind === 'maker')
            Object.assign(m, { out: {}, p: 0, rr: 0 });
        if (def.on === 'ore')
            m.o = data_1.ORE[this.map.terr[(0, map_1.at)(x, y)]];
        if (def.kind === 'smelt')
            this.fire(m);
        if (def.kind === 'bellows')
            m.p = 0;
        if (def.kind === 'steam')
            Object.assign(m, { in: {}, p: 0, on: 0 });
        if (def.kind === 'station') {
            let n = 0;
            for (const o of this.w.m)
                if (o.b === 'station')
                    n += o.r === 'load' ? 1 : -1;
            Object.assign(m, { in: {}, out: {}, r: n > 0 ? 'drop' : 'load', s: 0, p: 0, w: 0, rr: 0, c: {} });
        }
        if (def.kind === 'belt')
            Object.assign(m, { it: '', p: 0, f: (d + 2) % 4 });
        if (def.kind === 'split' || def.kind === 'sort' || def.kind === 'outlet')
            Object.assign(m, { it: '', p: 0, rr: 0 });
        if (def.kind === 'sort' || def.kind === 'outlet')
            m.r = '';
        if (def.kind === 'under')
            Object.assign(m, { it: '', p: 0, f: (d + 2) % 4, r: 'in' });
        if (def.kind === 'site')
            Object.assign(m, { in: {}, done: 0 });
        this.cells(m, i => { if (this.map.obj[i])
            this.w.objs[i] = [0, -1]; });
        this.w.m.push(m);
        this.stat('built.' + b);
        return m;
    }
    // 引いてあるベルトを、分岐などに置きかえる。強化と、のっている物は残す
    swap(m, b, d = m.d) { m.b = b; m.d = d; m.rr = 0; delete m.rt; m.p = 0; if (m.f === undefined)
        m.f = (d + 2) % 4; if (b === 'sort')
        m.r = ''; if (b === 'under')
        m.r = 'in'; this.stat('built.' + b); }
    // ベルトの線の見積もり。3つ目の数は、向き(0〜3)と、部品(0 ベルト、1 地下の入り口、2 地下の出口、4 分岐)×4
    lay(t) {
        const cost = {}, back = {}, jobs = [], seen = new Set(), out = new Map();
        let top = 1;
        const plus = (o, c) => { for (const [i, n] of (0, exports.costList)(c))
            o[i] = (o[i] || 0) + n; }, bad = (why, i) => ({ why, i, cost, back, lv: top, run: () => [] });
        for (let i = 0; i < t.length; i++) {
            const [x, y, c] = t[i], d = c & 3, op = c >> 2, b = op === 0 ? 'belt' : op === 1 || op === 2 ? 'under' : op === 4 ? 'split' : '';
            if (!b || !this.unlocked(b))
                return bad('まだ使えません', i);
            if (!(0, map_1.inMap)(x, y))
                return bad('地図の外には置けません', i);
            if (seen.has((0, map_1.at)(x, y)))
                return bad('同じ所を2回通っています', i);
            seen.add((0, map_1.at)(x, y));
            let lv = 1;
            if (op === 1) {
                const j = t.findIndex((q, k) => k > i && q[2] >> 2 === 2), q = t[j];
                if (!q || (q[2] & 3) !== d)
                    return bad('地下の出口がありません', i);
                const g = (q[0] - x) * exports.DX[d] + (q[1] - y) * exports.DY[d];
                if (g < 1 || q[0] !== x + exports.DX[d] * g || q[1] !== y + exports.DY[d] * g)
                    return bad('地下は、まっすぐにだけ通せます', i);
                const ups = data_1.BUILDS.under.up, far = [data_1.BUILDS.under.reach, ...ups.map(u => u.set.reach)], n = far.findIndex(r => r >= g - 1);
                if (n < 0)
                    return bad(`地下でくぐれるのは${far[far.length - 1]}マスまでです`, i);
                if (n && !this.unlocked('upgrade'))
                    return bad(`今くぐれるのは${far[0]}マスまでです`, i);
                lv = n + 1;
                for (let k = 1; k < g; k++) {
                    const m = this.machineAt(x + exports.DX[d] * k, y + exports.DY[d] * k);
                    if (m && m.b === 'under' && m.d === d)
                        return bad('同じ向きの地下ベルトと重なっています', i);
                }
                out.set(j, lv);
            }
            else if (op === 2) {
                if (!out.has(i))
                    return bad('地下の入り口がありません', i);
                lv = out.get(i);
            }
            if (op === 1 || op === 2)
                for (let k = 1; k < 17; k++) {
                    const m = this.machineAt(x - exports.DX[d] * k, y - exports.DY[d] * k), e = m && m.b === 'under' && m.d === d && m.r === 'in' && this.byId.get(this.tun.get(m.id));
                    if (e && (e.x - x) * exports.DX[d] + (e.y - y) * exports.DY[d] > 0)
                        return bad('同じ向きの地下ベルトと重なっています', i);
                }
            top = Math.max(top, lv);
            const o = this.machineAt(x, y), ups = (from, to) => { for (let l = from; l < to; l++)
                plus(cost, data_1.BUILDS[b].up[l - 1].cost); };
            if (o && o.b === 'belt') {
                if (!op) {
                    jobs.push(() => { o.d = d; return 0; });
                    continue;
                }
                plus(cost, data_1.BUILDS[b].cost);
                plus(back, data_1.BUILDS.belt.cost);
                const L = Math.max(o.lv || 1, lv);
                ups(o.lv || 1, L);
                jobs.push(() => { this.swap(o, b, b === 'split' ? o.d : d); if (op === 2)
                    o.r = 'out'; if (L > 1)
                    o.lv = L; return 0; });
                continue;
            }
            if (o && !op && (o.b === 'split' || o.b === 'sort'))
                continue;
            const why = this.blocked(b === 'under' ? 'under' : 'belt', x, y);
            if (why)
                return bad(why, i);
            plus(cost, data_1.BUILDS[b].cost);
            ups(1, lv);
            jobs.push(() => { const m = this.place(b, x, y, d); if (op === 2)
                m.r = 'out'; if (lv > 1)
                m.lv = lv; return m.id; });
        }
        return { why: '', i: -1, cost, back, lv: top, run: () => jobs.map(f => f()).filter(n => n) };
    }
    // 炉の中身を用意する
    fire(m) { Object.assign(m, { in: {}, out: {}, p: 0, rr: 0, air: 0, r: data_1.BUILDS[m.b].melts[0] }); }
    // 材料を返す。持てる分は持ち物へ、残りは倉庫へ。どちらにも入らない分は、あふれても持ち物に残す
    giveBack(p, back) { for (const [i, k] of (0, exports.costList)(back)) {
        let left = k;
        const a = Math.min(left, Math.max(0, this.cap(p) - (p.bag[i] || 0)));
        add(p.bag, i, a);
        left -= a;
        for (const m of this.w.m) {
            if (!left)
                break;
            if (m.b !== 'store')
                continue;
            const t = Math.min(left, Math.max(0, this.room(m, i)));
            if (t) {
                add(m.in, i, t);
                left -= t;
            }
        }
        if (left)
            add(p.bag, i, left);
    } }
    // ---- 操作 ----
    apply(c) {
        const w = this.w, no = (msg, full = false) => { this.events.push({ k: 'no', p: c.p, msg, full }); };
        if (c.k === 'join') {
            const name = String(c.name || '').slice(0, 8) || '名なし';
            if (w.players[c.p])
                w.players[c.p].name = name;
            else
                w.players[c.p] = { name, bag: {}, tools: {}, x: map_1.SPAWN.x * 100 + 50, y: map_1.SPAWN.y * 100 + 50, hit: -99 };
            this.events.push({ k: 'join', p: c.p });
            return;
        }
        const p = w.players[c.p];
        if (!p)
            return;
        switch (c.k) {
            case 'pos':
                if ((0, map_1.inMap)(Math.floor(c.x / 100), Math.floor(c.y / 100))) {
                    p.x = c.x | 0;
                    p.y = c.y | 0;
                }
                return;
            case 'hit': return this.hit(p, c, no);
            case 'craft': {
                const r = data_1.RECIPES[c.r];
                if (!r || !this.unlocked(c.r))
                    return;
                const n = Math.max(1, Math.min(50, c.n | 0));
                let made = 0;
                if (r.tool) {
                    if (p.tools[r.tool])
                        return no(`${r.name}はもう持っています`);
                    if (!this.can(p, r.cost))
                        return no(this.missing(p, r.cost));
                    for (const [i, k] of (0, exports.costList)(r.cost))
                        this.pay(p, i, k);
                    p.tools[r.tool] = 1;
                    made = 1;
                }
                else
                    while (made < n) {
                        if (!this.can(p, r.cost)) {
                            if (!made)
                                no(this.missing(p, r.cost));
                            break;
                        }
                        const over = (p.bag[r.item] || 0) + r.n > this.cap(p), st = over ? w.m.find(m => m.b === 'store' && this.room(m, r.item) >= r.n) : undefined;
                        if (over && !st) {
                            if (!made)
                                no(`${data_1.ITEMS[r.item].name}はもう持てません`, true);
                            break;
                        }
                        for (const [i, k] of (0, exports.costList)(r.cost))
                            this.pay(p, i, k);
                        add(st ? st.in : p.bag, r.item, r.n);
                        made++;
                    }
                if (made) {
                    this.stat('made.' + c.r, made);
                    if (r.item)
                        this.stat('got.' + r.item, made * r.n);
                    this.events.push({ k: 'made', p: c.p, r: c.r, n: made });
                }
                return;
            }
            case 'build': {
                const d = data_1.BUILDS[c.b];
                if (!d || d.hide || !this.unlocked(c.b) || d.kind === 'belt' || d.kind === 'shaft' || d.kind === 'under')
                    return;
                const why = this.blocked(c.b, c.x, c.y);
                if (why)
                    return no(why === LAP ? '先に置かれました' : why);
                if (!this.can(p, d.cost))
                    return no(this.missing(p, d.cost));
                for (const [i, k] of (0, exports.costList)(d.cost))
                    this.pay(p, i, k);
                const on = d.w === 1 ? this.machineAt(c.x, c.y) : undefined;
                if (on) {
                    this.swap(on, c.b);
                    this.giveBack(p, data_1.BUILDS.belt.cost);
                }
                const m = on || this.place(c.b, c.x, c.y, 0);
                this.reindex();
                this.events.push({ k: 'built', p: c.p, b: c.b, ids: [m.id] });
                return;
            }
            case 'line': {
                const d = data_1.BUILDS[c.b];
                if (!d || !LINEABLE(d) || !this.unlocked(c.b) || !Array.isArray(c.t) || c.t.length > 200)
                    return;
                if (d.kind === 'belt' || d.kind === 'under') {
                    const l = this.lay(c.t);
                    if (l.why)
                        return no(l.why === LAP ? '先に置かれました' : l.why);
                    if (!this.can(p, l.cost))
                        return no(this.missing(p, l.cost));
                    for (const [i, k] of (0, exports.costList)(l.cost))
                        this.pay(p, i, k);
                    const ids = l.run();
                    this.giveBack(p, l.back);
                    this.reindex();
                    this.events.push({ k: 'built', p: c.p, b: c.b, ids });
                    return;
                }
                const ids = [], fresh = c.t;
                for (const t of fresh) {
                    const why = this.blocked(c.b, t[0], t[1]);
                    if (why)
                        return no(why === LAP ? '先に置かれました' : why);
                }
                const cost = {};
                for (const [i, k] of (0, exports.costList)(d.cost))
                    cost[i] = k * fresh.length;
                if (!this.can(p, cost))
                    return no(this.missing(p, cost));
                for (const [i, k] of (0, exports.costList)(cost))
                    this.pay(p, i, k);
                for (const [x, y, dir] of c.t) {
                    if (this.machineAt(x, y))
                        continue;
                    const m = this.place(c.b, x, y, dir & 3);
                    ids.push(m.id);
                    this.grid[(0, map_1.at)(x, y)] = m.id;
                    this.byId.set(m.id, m);
                }
                this.reindex();
                this.events.push({ k: 'built', p: c.p, b: c.b, ids });
                return;
            }
            case 'remove': {
                if (!Array.isArray(c.ids))
                    return;
                let n = 0;
                const back = {};
                for (const id of c.ids) {
                    const m = this.byId.get(id);
                    if (!m)
                        continue;
                    n++;
                    for (const q of [data_1.BUILDS[m.b].cost, m.in, m.out, m.c, m.done ? data_1.BUILDS[m.b].needs : undefined, ...(data_1.BUILDS[m.b].up || []).slice(0, (m.lv || 1) - 1).map(u => u.cost)])
                        if (q)
                            for (const [i, k] of (0, exports.costList)(q))
                                add(back, i, k);
                    if (m.it)
                        add(back, m.it, 1);
                    w.m.splice(w.m.indexOf(m), 1);
                    this.byId.delete(id);
                    this.cells(m, i => { if (w.objs[i] && w.objs[i][1] === -1)
                        w.objs[i] = [0, w.tick + 600]; });
                }
                this.giveBack(p, back);
                if (n) {
                    this.reindex();
                    this.events.push({ k: 'removed', p: c.p });
                }
                return;
            }
            case 'up': {
                const m = this.byId.get(c.id);
                if (!m)
                    return no('もうありません');
                const u = this.upgrade(m);
                if (!u || u.lv !== c.lv || !this.unlocked('upgrade'))
                    return; // 2回続けて押した分は、次のレベルに使わない
                if (!this.can(p, u.cost))
                    return no(this.missing(p, u.cost));
                for (const [i, k] of (0, exports.costList)(u.cost))
                    this.pay(p, i, k);
                for (const q of u.all)
                    q.lv = u.lv;
                this.stat('up.any');
                this.stat('up.' + m.b);
                if (u.lv === 3 && !data_1.BELTS.has(m.b))
                    this.stat('up.lv3');
                this.tunnels();
                this.power();
                this.rev++;
                this.events.push({ k: 'up', p: c.p, b: m.b, id: m.id, lv: u.lv, n: u.all.length });
                return;
            }
            case 'pump': {
                const m = this.byId.get(c.id);
                if (!m || m.air === undefined || data_1.BUILDS[m.b].power)
                    return;
                m.air = Math.min(data_1.AIR_MAX, m.air + data_1.AIR_PUMP);
                this.stat('pump');
                return;
            }
            case 'set': {
                const m = this.byId.get(c.id), d = m && data_1.BUILDS[m.b];
                if (m && m.b === 'station') {
                    if ((c.r !== 'load' && c.r !== 'drop') || m.r === c.r)
                        return;
                    this.giveBack(p, m.c);
                    Object.assign(m, { r: c.r, in: m.out, out: m.in, c: {}, s: 0, p: 0, w: 0 });
                    this.routes();
                    this.rev++;
                    return;
                }
                if (m && (m.b === 'sort' || m.b === 'outlet')) {
                    const r = c.r === 'none' ? '' : c.r;
                    if (r && !data_1.ITEMS[r])
                        return;
                    m.r = r;
                    return;
                }
                if (!m || !d.melts?.includes(c.r) || m.r === c.r)
                    return;
                if (!d.hide && (data_1.MELTS[c.r].lv || 1) > (m.lv || 1))
                    return no(`炉をレベル${data_1.MELTS[c.r].lv}に強化すると、${data_1.MELTS[c.r].name}をとかせます`);
                m.r = c.r;
                m.p = 0;
                const back = {};
                for (const [i, k] of (0, exports.costList)(m.in))
                    if (!data_1.MELTS[c.r].cost[i]) {
                        add(back, i, k);
                        add(m.in, i, -k);
                    }
                this.giveBack(p, back);
                return;
            }
            case 'put': {
                const m = this.byId.get(c.id);
                if (!m || !data_1.ITEMS[c.item])
                    return no('もうありません');
                const store = m.b === 'store', have = store ? p.bag[c.item] || 0 : this.have(p, c.item), room = this.room(m, c.item);
                const n = Math.min(c.n | 0, have, room);
                if (n <= 0)
                    return no(!have ? `${data_1.ITEMS[c.item].name}を持っていません` : 'これ以上は入りません');
                if (store)
                    add(p.bag, c.item, -n);
                else
                    this.pay(p, c.item, n);
                this.insert(m, c.item, n);
                this.events.push({ k: 'moved', p: c.p, put: true, item: c.item, n, id: m.id });
                return;
            }
            case 'take': {
                const m = this.byId.get(c.id);
                if (!m)
                    return no('もうありません');
                const from = m.b === 'store' || (m.b === 'station' && m.r === 'load') ? m.in : m.out;
                if (!from)
                    return;
                const room = this.cap(p) - (p.bag[c.item] || 0), n = Math.min(c.n | 0, from[c.item] || 0, room);
                if (n <= 0) {
                    if (from[c.item])
                        no('持ち物がいっぱいです', true);
                    return;
                }
                add(from, c.item, -n);
                add(p.bag, c.item, n);
                this.events.push({ k: 'moved', p: c.p, put: false, item: c.item, n, id: m.id });
                return;
            }
        }
    }
    hit(p, c, no) {
        const w = this.w, i = c.i | 0;
        if (i < 0 || i >= map_1.W * map_1.H || w.tick - p.hit < 2)
            return;
        const give = (g, mined = false) => {
            for (const [it, k] of (0, exports.costList)(g)) {
                const n = Math.min(k, this.cap(p) - (p.bag[it] || 0));
                if (n <= 0)
                    continue;
                add(p.bag, it, n);
                this.stat('got.' + it, n);
                if (mined)
                    this.stat('mined.' + it, n);
                this.events.push({ k: 'got', p: c.p, item: it, n, i });
            }
        };
        const o = this.objAt(i);
        if (!o) {
            if (this.map.terr[i] !== data_1.T.clay || this.grid[i])
                return;
            if ((p.bag.clay || 0) >= this.cap(p))
                return no('粘土はもう持てません', true);
            p.hit = w.tick;
            give({ clay: 1 });
            return;
        }
        const d = data_1.OBJS[o];
        if (d.tool && !p.tools[d.tool])
            return no(d.need);
        const main = (0, exports.costList)(d.give)[0][0], first = Object.keys(d.give)[0] || main;
        if ((p.bag[first] || 0) >= this.cap(p))
            return no(`${data_1.ITEMS[first].name}はもう持てません`, true);
        p.hit = w.tick;
        const s = w.objs[i] && w.objs[i][1] === 0 ? w.objs[i] : [0, 0];
        s[0]++;
        if (s[0] >= d.hits || (p.tools.pick && d.tool && d.tool !== 'axe')) {
            w.objs[i] = [0, w.tick + d.regrow];
            give(d.give, !!d.tool && d.tool !== 'axe');
        }
        else {
            w.objs[i] = s;
            this.events.push({ k: 'hit', p: c.p, i });
        }
    }
    // 次の強化の中身。ベルトは、つながっている分をまとめて強化する
    upgrade(m) {
        const ups = data_1.BUILDS[m.b].up;
        if (!ups || (data_1.BUILDS[m.b].kind === 'site' && !m.done))
            return null;
        let all = [m];
        if (data_1.BELTS.has(m.b)) {
            const seen = new Set([m.id]);
            all = [];
            const q = [m];
            while (q.length) {
                const a = q.pop();
                all.push(a);
                const e = this.tun.get(a.id);
                if (e && !seen.has(e)) {
                    seen.add(e);
                    q.push(this.byId.get(e));
                }
                for (let d = 0; d < 4; d++) {
                    const n = this.machineAt(a.x + exports.DX[d], a.y + exports.DY[d]);
                    if (!n || seen.has(n.id) || !(this.flows(a, n, d) || this.flows(n, a, (d + 2) % 4)))
                        continue;
                    seen.add(n.id);
                    q.push(n);
                }
            }
            const low = Math.min(...all.map(a => a.lv || 1));
            all = all.filter(a => (a.lv || 1) === low);
        }
        const lv = (all[0].lv || 1) + 1, u = ups[lv - 2];
        if (!u)
            return null;
        const cost = {};
        for (const [i, n] of (0, exports.costList)(u.cost))
            cost[i] = n * all.length;
        return { all, lv, cost, note: u.note };
    }
    // ベルトの仲間 a から、d の向きのとなり n へ物が流れるつながりか
    flows(a, n, d) { return data_1.BELTS.has(a.b) && data_1.BELTS.has(n.b) && n.b !== 'outlet' && !(n.b === 'under' && n.r === 'out') && !(a.b === 'under' && a.r === 'in') && ((a.b !== 'belt' && a.b !== 'under') || a.d === d) && ((n.b !== 'belt' && n.b !== 'under') || n.d !== (d + 2) % 4); }
    // ---- 物の出し入れ ----
    room(m, i) {
        const d = (0, data_1.defOf)(m);
        if (d.kind === 'store')
            return d.cap - (m.in[i] || 0);
        if (d.kind === 'site')
            return m.done ? 0 : (d.needs[i] || 0) - (m.in[i] || 0);
        if (d.kind === 'smelt')
            return data_1.MELTS[m.r].cost[i] ? d.capIn - (m.in[i] || 0) : 0;
        if (d.kind === 'steam')
            return i === 'coal' ? d.capIn - (m.in.coal || 0) : 0;
        if (d.kind === 'station')
            return m.r === 'load' ? d.capIn - (m.in[i] || 0) : 0;
        if (d.kind === 'burner') {
            if (i === (d.from || data_1.BAKE.from))
                return d.capIn - (m.in[i] || 0);
            if (data_1.FUEL[i] && !d.self)
                return Math.ceil((d.fuelCap - m.fuel) / data_1.FUEL[i]);
        }
        return 0;
    }
    insert(m, i, n) {
        const d = data_1.BUILDS[m.b];
        if (d.kind === 'burner' && data_1.FUEL[i] && !d.self) {
            m.fuel = m.fuel + data_1.FUEL[i] * n;
            return;
        }
        add(m.in, i, n);
        if (d.kind === 'site' && (0, exports.costList)(d.needs).every(([k, v]) => (m.in[k] || 0) >= v)) {
            this.stat('done.' + m.b);
            const was = m.b;
            m.done = 1;
            m.in = {};
            if (d.into) {
                m.b = d.into;
                this.fire(m);
            }
            this.power();
            this.rev++;
            this.events.push({ k: 'done', b: was, id: m.id });
        }
    }
    // 物を受け取れるか。side は、受け取る側から見て物が来る向き
    takes(n, it, side) {
        switch (n.b) {
            case 'belt': return !n.it && n.d !== side && !(n.f === side && this.waiting(n, side));
            case 'under': return n.r === 'in' && !n.it && n.d !== side && !(n.f === side && this.waiting(n, side));
            case 'split':
            case 'sort': return !n.it;
            case 'outlet': return false;
        }
        return this.room(n, it) > 0;
    }
    // 合流する所で、ほかの向きにも待っている物があるか。同じ向きばかりが先に進まないように、順番に入れる
    waiting(n, side) { for (let q = 0; q < 4; q++) {
        if (q === side || q === n.d)
            continue;
        const o = this.machineAt(n.x + exports.DX[q], n.y + exports.DY[q]);
        if (o && o.it && (o.b === 'belt' || (o.b === 'under' && o.r === 'out')) && o.d === (q + 2) % 4 && o.p >= (0, data_1.defOf)(o).time)
            return true;
    } return false; }
    give(n, it, side) { if (data_1.BELTS.has(n.b)) {
        n.it = it;
        n.p = 0;
        n.f = side;
    }
    else {
        if (n.b === 'store')
            this.stat('stored.' + it);
        this.insert(n, it, 1);
    } }
    // 今のっている物が、次に出て行く向き。行き先がなければ -1
    aim(m) {
        const it = m.it;
        if (!it)
            return -1;
        const ok = (d) => { const n = this.machineAt(m.x + exports.DX[d], m.y + exports.DY[d]); return !!n && !(m.b === 'outlet' && n.b === 'store') && this.takes(n, it, (d + 2) % 4); };
        if (m.b === 'belt' || m.b === 'under')
            return ok(m.d) ? m.d : -1;
        const f = m.f ?? (m.d + 2) % 4;
        if (m.b === 'sort') {
            if (m.r !== it)
                return ok((f + 2) % 4) ? (f + 2) % 4 : -1;
            for (let k = 0; k < 2; k++) {
                const d = (f + 1 + 2 * ((m.rr + k) % 2)) % 4;
                if (ok(d))
                    return d;
            }
            return -1;
        }
        const r0 = m.b === 'split' ? m.rt?.[it] || 0 : m.rr; // 分岐は素材ごとに順番を持つ。まざった材料が、片方ずつにかたよらない
        for (let k = 0; k < 4; k++) {
            const d = (r0 + k) % 4;
            if ((m.b === 'outlet' || d !== f) && ok(d))
                return d;
        }
        return -1;
    }
    // 倉庫の出口が、となりの倉庫から1つ取り出す
    draw(m) { const r = m.r; if (!r)
        return; for (let d = 0; d < 4; d++) {
        const n = this.machineAt(m.x + exports.DX[d], m.y + exports.DY[d]);
        if (n && n.b === 'store' && n.in[r]) {
            add(n.in, r, -1);
            m.it = r;
            m.p = 0;
            m.f = d;
            return;
        }
    } }
    // 機械が作った物を、となりのベルトか倉庫へ1つ出す。蒸気の機械には石炭を直接、駅からはどの機械にも直接入れられる
    eject(m) {
        const a = this.around(m), drop = m.b === 'station';
        for (const it of data_1.ITEM_IDS) {
            if (!m.out[it])
                continue;
            for (let k = 0; k < a.length; k++) {
                const [x, y, side] = a[(m.rr + k) % a.length], n = this.machineAt(x, y);
                if (!n)
                    continue;
                const kd = data_1.BUILDS[n.b].kind;
                if (data_1.BELTS.has(n.b)) {
                    if (!this.takes(n, it, (side + 2) % 4))
                        continue;
                    this.give(n, it, (side + 2) % 4);
                }
                else if ((n.b === 'store' || kd === 'site' || kd === 'steam' || (kd === 'station' && !drop) || (drop && (kd === 'smelt' || kd === 'burner'))) && this.room(n, it) > 0) {
                    this.insert(n, it, 1);
                    if (n.b === 'store')
                        this.stat('stored.' + it);
                }
                else
                    continue;
                add(m.out, it, -1);
                m.rr = (m.rr + k + 1) % a.length;
                return true;
            }
        }
        return false;
    }
    // 機関車を進める。積み終わるか、しばらく待っても増えなければ出発する
    train(m, d) {
        const l = this.lines.get(m.id);
        if (!l)
            return;
        const c = m.c, long = l.path.length * 10;
        if (m.s === 0) {
            let k = d.batch * 4;
            for (const i of data_1.ITEM_IDS) {
                const n = Math.min(k, m.in[i] || 0, d.cap - (0, exports.total)(c));
                if (n > 0) {
                    add(m.in, i, -n);
                    add(c, i, n);
                    k -= n;
                    m.w = 0;
                }
            }
            if ((0, exports.total)(c) >= d.cap || ((0, exports.total)(c) && ++m.w > 40)) {
                m.s = 1;
                m.p = 0;
                m.w = 0;
            }
            return;
        }
        m.p = Math.min(long, m.p + d.speed);
        if (m.p < long)
            return;
        if (m.s === 2) {
            m.s = 0;
            m.p = 0;
            return;
        }
        const to = this.byId.get(l.to);
        let room = (0, data_1.defOf)(to).capOut - (0, exports.total)(to.out);
        for (const i of data_1.ITEM_IDS) {
            const n = Math.min(room, c[i] || 0);
            if (n > 0) {
                add(c, i, -n);
                add(to.out, i, n);
                room -= n;
                this.stat('rail.moved', n);
            }
        }
        if (!(0, exports.total)(c)) {
            m.s = 2;
            m.p = 0;
        }
    }
    // ---- 1回ぶん進める ----
    step(cmds = []) {
        const w = this.w;
        w.tick++;
        w.play++;
        for (const c of cmds)
            this.apply(c);
        if (w.tick % 1200 === 0)
            for (const k of Object.keys(w.objs)) {
                const t = w.objs[k][1];
                if (t > 0 && w.tick >= t)
                    delete w.objs[k];
            } // また生えた場所の記録は消して、世界を軽くする
        this.machines();
        while (w.goal < data_1.GOALS.length && (w.stats[data_1.GOALS[w.goal].count.s] || 0) >= data_1.GOALS[w.goal].count.n) {
            this.events.push({ k: 'goal', g: w.goal });
            w.goal++;
        }
    }
    machines() {
        let flip = false;
        for (const m of this.w.m) {
            const d = (0, data_1.defOf)(m), fast = (m.lv || 1) > 1;
            if (data_1.BELTS.has(m.b)) {
                if (!m.it) {
                    if (m.b === 'outlet')
                        this.draw(m);
                    continue;
                }
                if (m.p < d.time) {
                    m.p++;
                    continue;
                }
                if (m.b === 'under' && m.r === 'in') {
                    const e = this.byId.get(this.tun.get(m.id));
                    if (e && !e.it) {
                        e.it = m.it;
                        e.p = 0;
                        e.f = (m.d + 2) % 4;
                        m.it = '';
                    }
                    continue;
                }
                const to = this.aim(m);
                if (to < 0)
                    continue;
                const it = m.it;
                m.it = '';
                this.give(this.machineAt(m.x + exports.DX[to], m.y + exports.DY[to]), it, (to + 2) % 4);
                if (m.b === 'split')
                    (m.rt ||= {})[it] = (to + 1) % 4;
                else if (m.b !== 'belt' && m.b !== 'under') {
                    m.rr = m.b === 'sort' ? (it === m.r ? (to === ((m.f ?? 0) + 1) % 4 ? 1 : 0) : m.rr) : (to + 1) % 4;
                    if (m.b === 'outlet')
                        this.draw(m);
                }
            }
            else if (d.kind === 'burner') {
                const from = d.from || data_1.BAKE.from, to = d.to || data_1.BAKE.to;
                if ((m.in[from] || 0) > 0 && (0, exports.total)(m.out) < d.capOut && (m.p > 0 || d.self || m.fuel > 0)) {
                    if (m.p === 0) {
                        const n = Math.min(d.batch || 1, m.in[from], d.self ? 99 : m.fuel);
                        if (!d.self)
                            m.fuel -= n;
                        if (n > 1)
                            m.n = n;
                        else
                            delete m.n;
                    }
                    if (++m.p >= d.time) {
                        const n = Math.min(m.n || 1, m.in[from]);
                        m.p = 0;
                        add(m.in, from, -n);
                        add(m.out, to, n);
                        this.stat('got.' + to, n);
                    }
                }
                if (fast || this.w.tick % 5 === 0)
                    this.eject(m);
            }
            else if (d.kind === 'maker') {
                const r = d.deep && !this.dry.has(m.id) ? 0 : this.net.get(m.id) || 0;
                if (r && (0, exports.total)(m.out) < d.capOut) {
                    m.p += r;
                    if (m.p >= d.time * 100) {
                        m.p -= d.time * 100;
                        add(m.out, (0, exports.itemOf)(m), 1);
                        this.stat('auto.' + (0, exports.itemOf)(m));
                        if (m.o)
                            this.stat('auto.ore');
                        if (d.deep)
                            this.stat('auto.deep');
                        if (m.o === 'coal')
                            this.stat('got.coal');
                    }
                }
                if (fast || this.w.tick % 5 === 0)
                    this.eject(m);
            }
            else if (d.kind === 'smelt') {
                const c = data_1.MELTS[m.r], rate = d.power ? this.net.get(m.id) || 0 : m.air > 0 ? 100 : 0;
                if (rate && this.fed(m, d)) {
                    if (!d.power)
                        m.air--;
                    m.p += rate * d.speed;
                    if (m.p >= c.time * 100) {
                        m.p -= c.time * 100;
                        for (const [i, n] of (0, exports.costList)(c.cost))
                            add(m.in, i, -n);
                        add(m.out, c.to, c.n);
                        this.stat('got.' + c.to, c.n);
                    }
                }
                if (fast || d.power || this.w.tick % 5 === 0)
                    this.eject(m);
            }
            else if (d.kind === 'bellows') {
                const r = this.net.get(m.id) || 0;
                if (!r)
                    continue;
                m.p += r;
                if (m.p < 100)
                    continue;
                m.p -= 100;
                let hit = false;
                for (const [x, y] of this.around(m)) {
                    const n = this.machineAt(x, y);
                    if (n && n.air !== undefined && !data_1.BUILDS[n.b].power) {
                        hit = true;
                        if (n.air < data_1.AIR_MAX)
                            n.air++;
                    }
                }
                if (hit)
                    this.stat('auto.air');
            }
            else if (d.kind === 'steam') {
                // くっついている蒸気の機械どうしは、石炭を分け合う
                if (this.w.tick % 20 === 0 && m.in.coal > 1)
                    for (const [x, y] of this.around(m)) {
                        const n = this.machineAt(x, y);
                        if (!n || n.id === m.id || data_1.BUILDS[n.b].kind !== 'steam')
                            continue;
                        const k = Math.min(((m.in.coal || 0) - (n.in.coal || 0)) >> 1, this.room(n, 'coal'));
                        if (k > 0) {
                            add(m.in, 'coal', -k);
                            add(n.in, 'coal', k);
                        }
                    }
                // 力を使う相手がいない蒸気機関は、石炭を燃やさずに待つ
                const ok = !d.power || this.wet.has(m.id), use = !d.power || this.netInfo.get(m.id).use > 0;
                if (ok && use && !m.p && m.in.coal) {
                    add(m.in, 'coal', -1);
                    m.p = d.time;
                }
                const on = ok && (m.p > 0 || !!m.in.coal) ? 1 : 0;
                if (on) {
                    if (use && m.p > 0)
                        m.p--;
                    this.stat(d.power ? 'auto.steam' : 'auto.water');
                }
                if (on !== m.on) {
                    m.on = on;
                    flip = true;
                }
            }
            else if (d.kind === 'station') {
                if (m.r === 'load')
                    this.train(m, d);
                else
                    for (let k = 0; k < d.batch && this.eject(m); k++)
                        ;
            }
        }
        if (flip) {
            this.power();
            this.rev++;
        }
    }
    // 炉に材料がそろっていて、できた物を置く場所もあるか
    fed(m, d) { const c = data_1.MELTS[m.r]; return (0, exports.total)(m.out) + c.n <= d.capOut && (0, exports.costList)(c.cost).every(([i, n]) => (m.in[i] || 0) >= n); }
    busy(m) {
        const d = (0, data_1.defOf)(m);
        if (d.kind === 'burner')
            return (m.in[d.from || data_1.BAKE.from] || 0) > 0 && (0, exports.total)(m.out) < d.capOut && (m.p > 0 || !!d.self || m.fuel > 0);
        if (d.kind === 'smelt')
            return this.fed(m, d) && (d.power ? (this.net.get(m.id) || 0) > 0 : m.air > 0);
        if (d.kind === 'steam')
            return !!m.on;
        if (d.kind === 'station')
            return m.r === 'load' ? this.lines.has(m.id) && ((0, exports.total)(m.in) > 0 || (0, exports.total)(m.c) > 0 || m.s > 0) : (0, exports.total)(m.out) > 0;
        if (d.kind === 'maker')
            return (this.net.get(m.id) || 0) > 0 && (!d.deep || this.dry.has(m.id)) && (0, exports.total)(m.out) < d.capOut;
        return false;
    }
    // 答え合わせ用の数字
    sum() {
        let h = this.w.tick | 0;
        const s = JSON.stringify([this.w.m, this.w.stats, this.w.players, this.w.objs, this.w.goal]);
        for (let i = 0; i < s.length; i++)
            h = Math.imul(h ^ s.charCodeAt(i), 16777619);
        return h >>> 0;
    }
}
exports.Sim = Sim;
const LINEABLE = (d) => d.kind === 'belt' || d.kind === 'shaft' || d.kind === 'bridge' || d.kind === 'pipe' || d.kind === 'rail' || d.kind === 'under';

},
"app/art.js"(require,exports){"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CHUNK = exports.SHIRTS = void 0;
exports.makeArt = makeArt;
exports.groundArt = groundArt;
const map_1 = require("core/map.js");
const data_1 = require("core/data.js");
const K = '#2b2433'; // 線の色
function text(mk, rows, pal) {
    const w = Math.max(...rows.map(r => r.length)), h = rows.length, c = mk(w, h), g = c.getContext('2d');
    rows.forEach((r, y) => [...r].forEach((ch, x) => { const v = ch === '#' ? K : pal[ch]; if (v) {
        g.fillStyle = v;
        g.fillRect(x, y, 1, 1);
    } }));
    return { c, w, h };
}
function draw(mk, w, h, f) {
    const c = mk(w, h), g = c.getContext('2d');
    f((x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(x, y, ww, hh); }, g);
    return { c, w, h };
}
const ICONS = {
    stone: [['............', '....####....', '..##llmm##..', '.#lllmmmmd#.', '.#llmmmmmd#.', '#llmmmmmmdd#', '#lmmmmdmmdd#', '#mmmmddmddd#', '.#mmmmmddd#.', '..##dddd##..', '....####....', '............'], { l: '#c9ccd2', m: '#a0a5ae', d: '#777c88' }],
    twig: [['.........##.', '........#lb#', '.......#lb#.', '..##..#lb#..', '.#gg##lb#...', '..#ggbb#....', '...#lbb##...', '..#lb##bb#..', '.#lb#..#b#..', '#lb#....#...', '#b#.........', '.#..........'], { l: '#b98a55', b: '#8a5f36', g: '#7fb055' }],
    vine: [['....#....#..', '...#g#..#g#.', '.#.#g#.#gd#.', '#g##gd##gd#.', '#gd#gd#gd#..', '.#gdgdggd#..', '..#gggdg#...', '..#yyyyy#...', '..#gdgdg#...', '.#gd#g#gd#..', '.#d#.#.#d#..', '..#.....#...'], { g: '#8cc152', d: '#5b8f3a', y: '#d8c46a' }],
    flake: [['............', '.......##...', '......#wl#..', '.....#wwl#..', '....#wwlm#..', '...#wwlmd#..', '..#wwlmmd#..', '..#wlmmd#...', '.#wlmmdd#...', '.#lmddd#....', '..#####.....', '............'], { w: '#eef0f4', l: '#c9ccd2', m: '#9aa0ac', d: '#6d7280' }],
    log: [['............', '......####..', '....##bbbb#.', '..##bbbblb##', '.#bbblbbb#c#', '#bblbbbb#cy#', '#bbbbbl#cyc#', '#dbblbb#yc#.', '#ddbbb##c#..', '.#dddd###...', '..####......', '............'], { b: '#9c6b3f', l: '#7a4f2c', d: '#6b4426', c: '#e3bd84', y: '#c4935a' }],
    plank: [['............', '........###.', '......##ll#.', '....##llll#.', '..##llllmm#.', '##llllmm##m#', '#llmm##ll#d#', '#mm##lllld#.', '.##llllmm#..', '.#llmmdd#...', '.#mdd###....', '..###.......'], { l: '#e3bd84', m: '#c4935a', d: '#a4753f' }],
    gear: [['.....##.....', '..#.#ll#.#..', '.#l##ll##l#.', '..#llllll#..', '.##ll##ll##.', '#lll#..#mmm#', '#lll#..#mmm#', '.##lm##mm##.', '..#mmmmmm#..', '.#m##mm##m#.', '..#.#mm#.#..', '.....##.....'], { l: '#e0b374', m: '#b5814a' }],
    clay: [['............', '............', '....####....', '..##llll##..', '.#lllmmmm#..', '.#llmmmmmm#.', '#llmmmmmmm#.', '#lmmmmdmmmd#', '#mmmdmmmddd#', '.#mmmmdddd#.', '..########..', '............'], { l: '#dd9068', m: '#c06f48', d: '#95502f' }],
    brick: [['............', '............', '...########.', '..#llllllm#.', '.#llllllmd#.', '##########d#', '#mmmmmmmm#d#', '#mmdmmmmm#d#', '#mmmmmdmm##.', '#dddddddd#..', '##########..', '............'], { l: '#e58a63', m: '#c65f3f', d: '#8f3f2b' }],
    charcoal: [['............', '......####..', '....##mmmm#.', '..##mmmmlm##', '.#mmmlmmm#g#', '#mmlmmmm#gr#', '#mmmmml#grg#', '#ddlmmm#rg#.', '#dddmm##g#..', '.#dddd###...', '..####......', '............'], { m: '#4a4552', l: '#6a6474', d: '#35303d', g: '#7b7585', r: '#e2703a' }],
    axe: [['............', '...###......', '..#wwl##....', '.#wwllmb#...', '.#wllmbb##..', '.#llmbyb#l#.', '..##bb#yb##.', '....#bb#....', '.....#bb#...', '......#bb#..', '.......#b#..', '........#...'], { w: '#e4e7ec', l: '#b9bec8', m: '#8d93a0', b: '#9c6b3f', y: '#d8c46a' }],
    hammer: [['...####.....', '..#llmm#....', '.#llmmmd#...', '.#lmmmdd##..', '.#mmmddyb#..', '..#mddbyb#..', '...##byb#...', '.....#bb#...', '......#bb#..', '.......#bb#.', '........#b#.', '.........#..'], { l: '#c9ccd2', m: '#a0a5ae', d: '#777c88', b: '#9c6b3f', y: '#d8c46a' }],
    basket: [['...######...', '..#......#..', '.#........#.', '############', '#yoyoyoyoyo#', '#oyoyoyoyoy#', '.#yoyoyoyo#.', '.#oyoyoyoy#.', '.#yoyoyoyo#.', '..#yoyoyo#..', '..########..', '............'], { y: '#d9b36a', o: '#a97c3c' }],
    power: [['............', '.....##.....', '..##bbbb##..', '.#bbwbbbbb#.', '.#bwbbbbbb#.', '#bbbb##bbbb#', '#bbbb##bbbb#', '.#bbbbbbwb#.', '.#bbbbbwbb#.', '..##bbbb##..', '.....##.....', '............'], { b: '#5fa0cc', w: '#d7ecf7' }],
};
const ORE_ROWS = ['............', '....####....', '..##llmp##..', '.#lppmmmpd#.', '.#lpqmmmmd#.', '#llmmmppmdd#', '#lmmmdpqmdd#', '#mppmddmddd#', '.#pqmmmppd#.', '..##dddq##..', '....####....', '............'], BAR_ROWS = ['............', '............', '....#######.', '...#lllllm#.', '..#lwwllmd#.', '.########dd#', '#mmmmmmm#dd#', '#mlmmmmmd#d#', '#mmmmmmdd##.', '#########...', '............', '............'];
const rock = { l: '#c9ccd2', m: '#a0a5ae', d: '#777c88' }, bar = (w, l, m, d) => ({ w, l, m, d });
Object.assign(ICONS, {
    cuore: [ORE_ROWS, { ...rock, p: '#4fb39a', q: '#2f7f72' }], tinore: [ORE_ROWS, { ...rock, m: '#b9bdc6', p: '#ffffff', q: '#dfe6f2' }], ironore: [ORE_ROWS, { l: '#b7a7a3', m: '#94807d', d: '#6c5a5a', p: '#c4553a', q: '#8f3527' }],
    copper: [BAR_ROWS, bar('#ffd9b8', '#f0a070', '#d97c48', '#a8562c')], bronze: [BAR_ROWS, bar('#fff0b0', '#e6bd5a', '#c4963a', '#8f6a22')], iron: [BAR_ROWS, bar('#ffffff', '#c3cad6', '#949cab', '#666e7e')],
    coal: [ORE_ROWS, { l: '#6a6474', m: '#45404f', d: '#2f2b38', p: '#8a8496', q: '#5a5466' }],
    pipe: [['............', '.####.......', '#wllm#......', '#llmm######.', '.#lmlllllll#', '.#lmmmmmmmm#', '.#lmdddddddd', '.#lm########', '.#lm#.......', '#wllm#......', '#lmmd#......', '.####.......'], { w: '#eef1f6', l: '#c3cad6', m: '#949cab', d: '#666e7e' }],
    part: [['.....##.....', '..##.wl#.##.', '.#wl#ll#lm#.', '.#lllllllm#.', '..#ll##mm#..', '##ll#..#mm##', '#lll#..#mmd#', '##ll#..#mm##', '..#ll##mm#..', '.#lmmmmmmd#.', '.#mm#mm#dd#.', '..##.##.##..'], { w: '#ffffff', l: '#d5dbe6', m: '#a3abb9', d: '#6f7787' }],
    pick: [['...######...', '..#lwwlll##.', '.#lm####mml#', '.###.#bb##m#', '......#bb##.', '.....#bb#...', '....#bb#....', '...#bb#.....', '..#bb#......', '.#bb#.......', '#bb#........', '.##.........'], { w: '#fff0b0', l: '#e6bd5a', m: '#c4963a', b: '#9c6b3f' }],
    cart: [['............', '............', '#...........', '##########..', '.#yoyoyoy##.', '.#oyoyoyo#b#', '.#yoyoyoy#.#', '..########..', '...#gg##gg#.', '..#g##gg##g#', '..#g##gg##g#', '...#gg##gg#.'], { y: '#d9b36a', o: '#a97c3c', b: '#9c6b3f', g: '#c4963a' }],
    wind: [['............', '......###...', '.....#www#..', '......###w#.', '.#######ww#.', '#wwwwwwww#..', '.########...', '.######.....', '#wwwwww##...', '.#####ww#...', '....#ww#....', '.....##.....'], { w: '#d7ecf7' }],
    map: [['............', '.###....###.', '#ggg####ggg#', '#gggwwggggg#', '#ggwwgggrgg#', '#gwwggggggg#', '#gwwgyggggg#', '#ggwwgggggg#', '#gggwwgggrg#', '#ggg####ggg#', '.###....###.', '............'], { g: '#8dbb5d', w: '#4487bb', r: '#d9634c', y: '#ffd75e' }],
});
const FRONT = ['...####...', '..#hhhh#..', '.#hhhhhh#.', '.#hssssh#.', '.#s#ss#s#.', '.#ssssss#.', '..#ssss#..', '.#cccccc#.', '#sccccccs#', '#sccCCccs#', '.#pppppp#.', '.#pp##pp#.', '.#bb##bb#.', '..##..##..'];
const BACK = ['...####...', '..#hhhh#..', '.#hhhhhh#.', '.#hhhhhh#.', '.#hhhhhh#.', '.#shhhhs#.', '..#hhhh#..', '.#cccccc#.', '#sccccccs#', '#sccCCccs#', '.#pppppp#.', '.#pp##pp#.', '.#bb##bb#.', '..##..##..'];
const SIDE = ['...####...', '..#hhhh#..', '.#hhhhhh#.', '.#hhhsss#.', '.#hhss#s#.', '.#hsssss#.', '..#ssss#..', '..#cccc#..', '.#ccsscc#.', '.#ccssCc#.', '..#pppp#..', '..#pppp#..', '..#bbbb#..', '...####...'];
const legs = (r, k, side) => { const o = r.slice(); if (side) {
    if (k) {
        o[11] = '.#pp#pp#..';
        o[12] = '#bb#.#bb#.';
        o[13] = '.##...##..';
    }
}
else if (k === 1) {
    o[12] = '.#bb#pp#..';
    o[13] = '..##.bb#..';
}
else if (k === 2) {
    o[12] = '..#pp#bb#.';
    o[13] = '..#bb.##..';
} return o; };
exports.SHIRTS = [['#e2703a', '#b9502a'], ['#3f8fd0', '#2c6da6'], ['#e5b93c', '#b98d22'], ['#9a62c4', '#754498']];
function makeArt(mk) {
    const icons = {}, s = {};
    for (const k of Object.keys(ICONS))
        icons[k] = text(mk, ICONS[k][0], ICONS[k][1]);
    // ---- 地面にある物 ----
    s.pebble = text(mk, ['................', '....###.........', '...#llm#........', '..#llmmd#..##...', '..#lmmmd#.#lm#..', '..#mmddd#.#md#..', '...#####...##...'], { l: '#d3d6dc', m: '#a7acb6', d: '#7a808c' });
    s.pebble2 = text(mk, ['................', '.........###....', '..##....#llm#...', '.#lm#..#llmmd#..', '.#md#..#lmmdd#..', '..##...#mmddd#..', '........#####...'], { l: '#d3d6dc', m: '#a7acb6', d: '#7a808c' });
    s.twig = text(mk, ['...........##...', '..##......#lb#..', '.#gg#...##lb#...', '..#gg##llbb#....', '....#lbbb##.....', '..##bbb##b#.....', '.#lbb##..#b#....', '..###.....#.....'], { l: '#c4955d', b: '#8a5f36', g: '#8cc152' });
    s.vine = text(mk, ['....g......l....', '.l..gd..g..ld...', '.ld.gd..gd.ld.g.', '.gdygd.lgd.gdygd', '..gdgdggdygdgd..', '..ggdgdgdggdgd..', '.dgdggdgdgdgdd..', '..dddddddddddd..'], { g: '#8cc152', l: '#a9d66a', d: '#4d8036', y: '#f2d45c' });
    const tree = (k) => draw(mk, 24, 32, p => {
        p(3, 28, 18, 3, 'rgba(30,40,25,.28)');
        p(10, 20, 4, 10, K);
        p(9, 28, 6, 2, K);
        p(11, 20, 2, 9, '#8a5f36');
        p(12, 20, 1, 9, '#6b4426');
        const rows = k ? [[8, 8], [6, 12], [4, 16], [3, 18], [2, 20], [2, 20], [1, 22], [1, 22], [1, 22], [1, 22], [2, 20], [2, 20], [3, 18], [4, 16], [5, 14], [7, 10]] : [[9, 6], [7, 10], [6, 12], [6, 12], [4, 16], [4, 16], [5, 14], [3, 18], [2, 20], [2, 20], [3, 18], [1, 22], [1, 22], [0, 24], [0, 24], [1, 22], [2, 20], [4, 16]];
        const y0 = k ? 5 : 3;
        rows.forEach(([x, w], y) => p(x, y0 + y, w, 1, K));
        p(rows[0][0], y0 - 1, rows[0][1], 1, K);
        const e = rows[rows.length - 1];
        p(e[0] + 1, y0 + rows.length, e[1] - 2, 1, K);
        rows.forEach(([x, w], y) => { for (let i = 1; i < w - 1; i++) {
            const n = (0, map_1.hash)(k + 5, x + i, y) % 100, u = (i / w) * 0.9 + (y / rows.length) * 1.1;
            p(x + i, y0 + y, 1, 1, n < 7 ? '#a9d66a' : u < 0.55 ? (n < 55 ? '#7dbb4e' : '#6aa844') : u < 1.15 ? (n < 40 ? '#6aa844' : '#4f8f3a') : n < 35 ? '#4f8f3a' : '#3b7433');
        } });
    });
    s.tree = tree(0);
    s.tree2 = tree(1);
    s.stump = text(mk, ['................', '................', '.....######.....', '....#cyyyyc#....', '....#yccccy#....', '....#bcyycb#....', '....#bbbbbd#....', '...#bbdbbdd##...', '....########....'], { c: '#e3bd84', y: '#c4935a', b: '#8a5f36', d: '#6b4426' });
    s.boulder = draw(mk, 16, 17, p => {
        p(1, 14, 14, 3, 'rgba(30,30,40,.3)');
        const r = [[5, 6], [3, 10], [2, 12], [1, 14], [1, 14], [0, 16], [0, 16], [0, 16], [0, 16], [0, 16], [0, 16], [1, 14], [1, 14]];
        r.forEach(([x, w], y) => p(x, 2 + y, w, 1, K));
        p(5, 1, 6, 1, K);
        r.forEach(([x, w], y) => { for (let i = 1; i < w - 1; i++) {
            const u = i / w + y / 13;
            p(x + i, 2 + y, 1, 1, u < 0.6 ? '#ced2d9' : u < 1.15 ? '#a7acb6' : '#7d8390');
        } });
        p(6, 5, 1, 3, '#7d8390');
        p(7, 8, 1, 2, '#7d8390');
        p(11, 6, 2, 1, '#ced2d9');
        p(4, 11, 3, 1, '#7d8390');
    });
    // 鉱石の岩。大きな岩に、鉱石の色の点を足す
    for (const [n, a, b, c] of [['orecopper', '#4fb39a', '#2f7f72', ''], ['oretin', '#ffffff', '#d5deee', ''], ['oreiron', '#c4553a', '#8f3527', 'rgba(110,50,40,.35)'], ['orecoal', '#1f1b27', '#8a8496', 'rgba(40,34,48,.72)']])
        s[n] = draw(mk, 16, 17, (p, g) => { g.drawImage(s.boulder.c, 0, 0); if (c) {
            g.globalCompositeOperation = 'source-atop';
            p(0, 0, 16, 14, c);
            g.globalCompositeOperation = 'source-over';
        } for (const [x, y, w] of [[5, 4, 2], [9, 3, 2], [3, 8, 3], [8, 7, 3], [12, 9, 2], [5, 12, 3], [10, 12, 2]]) {
            p(x, y, w, 2, a);
            p(x + w - 1, y + 1, 1, 1, b);
        } });
    s.crack1 = text(mk, ['......#.........', '......##........', '.......#........', '........#.......', '.......##.......'], {});
    s.crack2 = text(mk, ['......#.........', '......##...#....', '.......#..#.....', '...##...##......', '..#..#.##.......', '......##.#......', '......#...#.....', '.....#.....#....'], {});
    // ---- 機械 ----
    s.fire = text(mk, ['................', '................', '................', '................', '................', '................', '................', '...##......##...', '..#lm######lm#..', '..#md#bbbb#md#..', '...##bdddb##....', '.##.#bddddb#.##.', '#lm##db##bd##lm#', '#mdd########mdd#', '.##.#lm##lm#.##.', '....#md##md#....'], { l: '#c9ccd2', m: '#8d93a0', b: '#8a5f36', d: '#5e3c22' });
    for (let k = 0; k < 2; k++)
        s['flame' + k] = text(mk, k ? ['.....r....', '....rr....', '...rroo.r.', '..rroyorr.', '..royyyor.', '..roywyor.', '...oyyo...'] : ['...r......', '...rr.r...', '.r.roorr..', '.rrooyor..', '.royyyor..', '.royywor..', '..oyyoo...'], { r: '#e5502e', o: '#f59a35', y: '#ffd75e', w: '#fff5c4' });
    const box = (p, x, y, w, h, c) => { p(x, y, w, h, K); p(x + 1, y + 1, w - 2, h - 2, c); };
    s.kiln = draw(mk, 32, 38, p => {
        p(2, 35, 28, 3, 'rgba(30,30,25,.3)');
        const rows = [[12, 8], [9, 14], [7, 18], [5, 22], [4, 24], [3, 26], [3, 26], [2, 28], [2, 28]];
        p(20, 0, 7, 12, K);
        p(21, 1, 5, 11, '#b0563a');
        p(21, 1, 5, 2, '#7d3a28');
        p(24, 3, 2, 9, '#8f4530');
        rows.forEach(([x, w], y) => p(x, 6 + y, w, 1, K));
        p(2, 15, 28, 21, K);
        for (let y = 7; y < 35; y++) {
            const r = y < 15 ? rows[y - 6] : [2, 28];
            for (let i = 1; i < r[1] - 1; i++) {
                const x = r[0] + i, row = y >> 2, mortar = y % 4 === 3 || (x + (row % 2) * 4) % 8 === 0, u = x / 32;
                p(x, y, 1, 1, mortar ? '#8f4530' : (0, map_1.hash)(3, (x + (row % 2) * 4) >> 3, row) % 3 ? (u < 0.4 ? '#d97a55' : '#c4633f') : (u < 0.4 ? '#cc6b48' : '#b0563a'));
            }
        }
        p(9, 20, 14, 16, K);
        p(10, 19, 12, 1, K);
        p(10, 21, 12, 14, '#2b1a1c');
        p(11, 20, 10, 1, '#2b1a1c');
        p(8, 35, 16, 1, '#8d93a0');
    });
    s.glow = draw(mk, 12, 10, p => { p(0, 4, 12, 6, '#e5502e'); p(1, 2, 10, 7, '#f59a35'); p(3, 0, 6, 9, '#f59a35'); p(3, 4, 6, 6, '#ffd75e'); p(5, 6, 3, 4, '#fff5c4'); });
    s.store = draw(mk, 32, 40, p => {
        p(1, 37, 30, 3, 'rgba(30,30,25,.3)');
        box(p, 2, 14, 28, 24, '#b5814a');
        for (let x = 3; x < 29; x += 4) {
            p(x, 15, 1, 22, '#8a5f36');
            p(x + 1, 15, 1, 22, '#c99657');
        }
        for (let y = 0; y < 14; y++) {
            const x = 14 - y;
            p(Math.max(0, x), 2 + y, 32 - 2 * Math.max(0, x), 1, K);
            if (y)
                for (let i = Math.max(0, x) + 1; i < 32 - Math.max(0, x) - 1; i++) {
                    const m = (y % 4 === 3) || (i + (y >> 2) * 3) % 6 === 0;
                    p(i, 2 + y, 1, 1, m ? '#9c7a35' : i < 16 ? '#e0c06a' : '#c9a550');
                }
        }
        p(0, 16, 32, 1, K);
        box(p, 9, 21, 14, 17, '#7a4f2c');
        p(15, 22, 2, 15, K);
        p(10, 22, 5, 1, '#9c6b3f');
        p(17, 22, 5, 1, '#9c6b3f');
        p(13, 29, 1, 2, '#ffd75e');
        p(18, 29, 1, 2, '#ffd75e');
        p(3, 36, 6, 1, '#6b4426');
        p(23, 36, 6, 1, '#6b4426');
    });
    // 上から見た水車: 軸のまわりに羽根板が並び、流れで回る
    const wheel = (n, k, big) => draw(mk, n, n, p => {
        const m = big ? 5 : 3, sp = big ? 6 : 5;
        p(0, n / 2 - 2, n, 4, K);
        p(1, n / 2 - 1, n - 2, 2, '#8a5f36');
        p(m, 1, n - 2 * m, n - 2, K);
        for (let y = 2; y < n - 2; y++) {
            const e = Math.min(y, n - 1 - y) / (n / 2);
            p(m + 1, y, n - 2 * m - 2, 1, e < 0.25 ? '#6b4426' : e < 0.6 ? '#8a5f36' : '#a4753f');
        }
        for (let y = -sp; y < n; y += sp) {
            const yy = y + Math.floor((k * sp) / 4);
            if (yy < 2 || yy > n - 4)
                continue;
            p(m, yy, n - 2 * m, 2, '#e3bd84');
            p(m, yy + 1, n - 2 * m, 1, K);
        }
        p(m, 1, 2, n - 2, K);
        p(n - m - 2, 1, 2, n - 2, K);
        for (let y = 2; y < n - 2; y++) {
            p(m + 1, y, 1, 1, '#c4935a');
            p(n - m - 2, y, 1, 1, '#c4935a');
        }
        if (big) {
            p(n / 2 - 2, 2, 4, n - 4, K);
            p(n / 2 - 1, 2, 2, n - 4, '#d9893f');
        }
        const c = big ? 5 : 3;
        p(n / 2 - c, n / 2 - c, 2 * c, 2 * c, K);
        p(n / 2 - c + 1, n / 2 - c + 1, 2 * c - 2, 2 * c - 2, '#c4935a');
        p(n / 2 - 1, n / 2 - 1, 2, 2, K);
    });
    for (let k = 0; k < 4; k++) {
        s['wheel' + k] = wheel(32, k, false);
        s['bigwheel' + k] = wheel(48, k, true);
    }
    // 炭焼きがま。土をかぶせた山
    s.pit = draw(mk, 32, 32, p => {
        p(2, 28, 28, 4, 'rgba(30,30,25,.3)');
        const w = [[12, 8], [9, 14], [7, 18], [6, 20], [5, 22], [4, 24], [3, 26], [3, 26], [2, 28], [2, 28], [1, 30], [1, 30], [1, 30], [0, 32], [0, 32], [0, 32], [0, 32], [0, 32], [0, 32], [0, 32], [1, 30]];
        w.forEach(([x, n], i) => { const y = 9 + i; p(x, y, n, 1, K); if (i && i < w.length - 1)
            for (let q = 1; q < n - 1; q++) {
                const h = (0, map_1.hash)(12, x + q, y) % 9, u = (x + q) / 32;
                p(x + q, y, 1, 1, h === 0 ? '#6f8f46' : h === 1 ? '#5a4030' : u < .45 ? '#9a7250' : '#7d5a3e');
            } });
        p(13, 6, 6, 5, K);
        p(14, 7, 4, 3, '#2b1a1c');
        p(11, 19, 10, 11, K);
        p(12, 20, 8, 9, '#2b1a1c');
        p(10, 28, 12, 2, '#8d93a0');
    });
    // 炉。石の台に、レンガの高い筒
    s.furnace = draw(mk, 32, 44, p => {
        p(1, 41, 30, 3, 'rgba(30,30,25,.3)');
        box(p, 0, 30, 32, 12, '#a0a5ae');
        for (let y = 31; y < 41; y++)
            for (let x = 1; x < 31; x++) {
                const r = y >> 2;
                if (y % 4 === 3 || (x + (r % 2) * 4) % 9 === 0)
                    p(x, y, 1, 1, '#777c88');
            }
        for (let y = 2; y < 31; y++) {
            const q = y < 5 ? 7 : 7 - Math.floor((y - 5) / 6);
            p(q, y, 32 - 2 * q, 1, K);
            for (let x = q + 1; x < 31 - q; x++) {
                const r = y >> 2, mo = y % 4 === 3 || (x + (r % 2) * 4) % 8 === 0;
                p(x, y, 1, 1, mo ? '#8f4530' : x < 14 ? '#d97a55' : '#b0563a');
            }
        }
        p(6, 1, 20, 4, K);
        p(7, 2, 18, 2, '#7d3a28');
        p(9, 2, 14, 1, '#2b1a1c');
        p(10, 25, 12, 16, K);
        p(11, 26, 10, 14, '#2b1a1c');
        p(9, 39, 14, 2, '#c9ccd2');
    });
    s.melt = draw(mk, 10, 12, p => { p(0, 4, 10, 8, '#e5502e'); p(1, 1, 8, 10, '#f59a35'); p(2, 4, 6, 8, '#ffd75e'); p(3, 7, 4, 5, '#fff5c4'); });
    for (let k = 0; k < 4; k++) {
        const q = [0, 3, 6, 3][k];
        // ふいご。革の袋がふくらんで、しぼむ
        s['bellows' + k] = draw(mk, 32, 34, p => { p(1, 30, 30, 4, 'rgba(30,30,30,.35)'); box(p, 1, 20, 30, 12, '#9c6b3f'); p(2, 21, 28, 2, '#c99657'); p(2, 28, 28, 3, '#6b4426'); box(p, 3, 6 + q, 26, 16 - q, '#7a4f2c'); for (let y = 9 + q; y < 21; y += 3) {
            p(4, y, 24, 1, '#5a3620');
            p(4, y + 1, 24, 1, '#a4753f');
        } box(p, 2, 4 + q, 28, 5, '#e3bd84'); p(3, 7 + q, 26, 1, '#c4935a'); box(p, 13, Math.max(0, q - 1), 6, 7, '#8a5f36'); p(12, 26, 8, 4, K); p(13, 27, 6, 2, '#d97c48'); });
        // 鉱石ほり機。青銅の歯が上下に動く
        s['miner' + k] = draw(mk, 32, 36, p => { p(1, 32, 30, 4, 'rgba(30,30,30,.35)'); box(p, 1, 8, 30, 26, '#8a5f36'); p(2, 9, 28, 2, '#c99657'); p(2, 29, 28, 4, '#6b4426'); box(p, 6, 14, 20, 15, '#40434d'); for (const [x, y] of [[8, 25], [13, 26], [19, 25], [22, 27]])
            p(x, y, 3, 2, '#a7acb6'); box(p, 12, q, 8, 16, '#c4935a'); p(13, 1 + q, 2, 14, '#e3bd84'); box(p, 10, 15 + q, 12, 5, '#c4963a'); p(11, 16 + q, 10, 1, '#ffe08a'); for (const x of [11, 15, 19]) {
            p(x, 20 + q, 3, 2, K);
            p(x + 1, 20 + q, 1, 1, '#e6bd5a');
        } for (const x of [3, 27])
            for (const y of [11, 26])
                p(x, y, 2, 2, '#e6bd5a'); });
        // 水車のこぎり。丸太の上を、丸い刃が回る
        s['logger' + k] = draw(mk, 32, 34, p => { p(1, 30, 30, 4, 'rgba(30,30,30,.35)'); box(p, 1, 14, 30, 18, '#9c6b3f'); p(2, 15, 28, 2, '#c99657'); p(2, 27, 28, 4, '#6b4426'); box(p, 3, 18, 26, 9, '#8a5f36'); p(4, 19, 22, 2, '#a97c4c'); p(4, 24, 22, 2, '#6b4426'); p(25, 19, 3, 7, '#e3bd84'); const c = [[13, 6], [10, 12], [8, 16], [7, 18], [7, 18], [7, 18], [8, 16], [10, 12]]; c.forEach(([x, w], y) => { p(x, 5 + y * 2, w, 2, K); p(x + 1, 5 + y * 2, w - 2, 2, y < 3 ? '#e6bd5a' : '#c4963a'); }); for (let i = 0; i < 6; i++) {
            const a = (i / 6 + k / 24) * Math.PI * 2, x = Math.round(16 + Math.cos(a) * 9), y = Math.round(13 + Math.sin(a) * 9);
            p(x - 1, y - 1, 3, 3, K);
            p(x, y, 1, 1, '#ffe08a');
        } box(p, 13, 10, 6, 6, '#8a5f36'); });
    }
    // 大きな製鉄炉
    s.blaston = draw(mk, 48, 68, p => {
        p(1, 64, 46, 4, 'rgba(30,30,25,.35)');
        box(p, 0, 46, 48, 20, '#a0a5ae');
        for (let y = 47; y < 65; y++)
            for (let x = 1; x < 47; x++) {
                const r = y >> 2;
                if (y % 4 === 3 || (x + (r % 2) * 5) % 11 === 0)
                    p(x, y, 1, 1, '#777c88');
            }
        for (let y = 6; y < 47; y++) {
            const q = 12 - Math.floor((y - 6) / 5);
            p(q, y, 48 - 2 * q, 1, K);
            for (let x = q + 1; x < 47 - q; x++) {
                const r = y >> 2, mo = y % 4 === 3 || (x + (r % 2) * 4) % 8 === 0;
                p(x, y, 1, 1, mo ? '#7d3a28' : x < 20 ? '#d97a55' : x < 32 ? '#c4633f' : '#a04c34');
            }
        }
        for (const y of [16, 30, 43]) {
            const q = 12 - Math.floor((y - 6) / 5) - 1;
            p(q, y, 48 - 2 * q, 4, K);
            p(q + 1, y + 1, 46 - 2 * q, 2, '#949cab');
            p(q + 1, y + 1, 46 - 2 * q, 1, '#d5dbe6');
        }
        p(10, 2, 28, 7, K);
        p(11, 3, 26, 4, '#666e7e');
        p(14, 3, 20, 2, '#2b1a1c');
        p(15, 44, 18, 21, K);
        p(16, 45, 16, 19, '#2b1a1c');
        p(13, 62, 22, 3, '#c9ccd2');
        box(p, 1, 52, 11, 8, '#d97c48');
        box(p, 36, 52, 11, 8, '#d97c48');
    });
    const st = '#c9ccd2', sd = '#8d93a0', rd = '#c65f3f', rl = '#e58a63', gd = '#ffd75e';
    const over = (n, f) => { for (const l of [2, 3])
        s[n + '@' + l] = draw(mk, s[n].w, s[n].h, (p, g) => { g.drawImage(s[n].c, 0, 0); f(p, l === 3); }); };
    // ---- 石炭と蒸気 ----
    const IRON = '#949cab', IL = '#d5dbe6', ID = '#5d6575', bricks = (p, x, y, w, h) => { p(x, y, w, h, K); for (let b = y + 1; b < y + h - 1; b++)
        for (let a = x + 1; a < x + w - 1; a++) {
            const r = b >> 2;
            p(a, b, 1, 1, b % 4 === 3 || (a + (r % 2) * 4) % 8 === 0 ? '#7d3a28' : a - x < w * .4 ? '#c9674a' : '#a84f38');
        } };
    const spoke = (p, cx, cy, r, turn, rim) => { for (let y = -r; y <= r; y++)
        for (let x = -r; x <= r; x++) {
            const d = Math.hypot(x, y);
            if (d <= r + .4 && d > r - 4.2)
                p(cx + x, cy + y, 1, 1, d > r - .7 || d < r - 3.2 ? K : rim);
        } for (let i = 0; i < 6; i++) {
        const a = turn + (i * Math.PI) / 3;
        for (let q = 0; q < r - 3; q++)
            p(Math.round(cx + Math.cos(a) * q), Math.round(cy + Math.sin(a) * q), 1, 1, K);
    } p(cx - 2, cy - 2, 5, 5, K); p(cx - 1, cy - 1, 3, 3, '#ffd75e'); };
    for (let k = 0; k < 4; k++) {
        const q = [0, 2, 4, 2][k];
        // 蒸気ポンプ。小屋の上で、長いうでがゆれる
        s['pump' + k] = draw(mk, 32, 44, p => { p(1, 40, 30, 4, 'rgba(30,30,30,.35)'); bricks(p, 10, 16, 21, 26); p(9, 13, 23, 5, K); p(10, 14, 21, 3, '#5d6575'); p(10, 14, 21, 1, IL); box(p, 16, 27, 9, 14, '#2b1a1c'); p(17, 34, 7, 6, '#e5502e'); p(18, 36, 5, 4, '#ffd75e'); box(p, 25, 4, 6, 11, '#7d3a28'); p(26, 5, 4, 1, '#2b1a1c'); box(p, 0, 32, 11, 10, IRON); p(1, 33, 9, 2, IL); p(3, 37, 5, 3, '#4487bb'); p(4, 14 + q, 3, 19 - q, K); p(5, 14 + q, 1, 18 - q, IL); for (let i = 0; i < 24; i++) {
            const y = Math.round(10 + q - (i * q) / 11);
            p(2 + i, y, 1, 5, K);
            p(2 + i, y + 1, 1, 3, i % 6 === 5 ? '#8a5f36' : '#c4935a');
        } box(p, 13, 8, 5, 8, IRON); });
        // 蒸気機関。横に長いかまと、大きなはずみ車
        s['engine' + k] = draw(mk, 48, 46, p => { p(1, 42, 46, 4, 'rgba(30,30,30,.35)'); bricks(p, 1, 32, 46, 12); box(p, 3, 14, 30, 20, '#3f4a5c'); p(4, 15, 28, 3, '#6f7d94'); p(4, 18, 28, 1, '#55627a'); p(4, 30, 28, 3, '#2f3746'); for (const x of [10, 18, 26]) {
            p(x, 14, 2, 20, K);
            p(x, 16, 1, 16, '#c4963a');
        } box(p, 5, 2, 7, 14, '#2f3746'); p(4, 1, 9, 4, K); p(5, 2, 7, 2, '#c4963a'); box(p, 5, 34, 10, 8, '#2b1a1c'); p(6, 37, 8, 4, '#e5502e'); p(8, 38, 4, 3, '#ffd75e'); box(p, 20, 9, 7, 7, '#c4963a'); p(21, 10, 5, 1, '#ffe08a'); spoke(p, 37, 26, 10, (k * Math.PI) / 12, '#c65f3f'); const a = 27 + [0, 3, 6, 3][k]; p(26, 24, a - 22, 4, K); p(27, 25, a - 24, 2, IL); });
        // 採掘機。鉄のやぐらの中で、太いドリルが回る
        s['deep' + k] = draw(mk, 48, 66, p => {
            p(1, 62, 46, 4, 'rgba(30,30,30,.35)');
            box(p, 1, 40, 46, 24, '#5d6575');
            p(2, 41, 44, 2, IL);
            p(2, 58, 44, 5, '#434a58');
            box(p, 12, 45, 24, 14, '#2b2433');
            for (const [x, y] of [[14, 55], [20, 56], [29, 55], [32, 56]])
                p(x, y, 3, 2, '#a7acb6');
            for (let y = 4; y < 42; y++) {
                const e = Math.round(18 - ((y - 4) * 13) / 38);
                p(e, y, 4, 1, K);
                p(e + 1, y, 2, 1, IRON);
                p(44 - e, y, 4, 1, K);
                p(45 - e, y, 2, 1, ID);
            }
            for (const y of [14, 26, 38]) {
                const e = Math.round(18 - ((y - 4) * 13) / 38);
                p(e, y, 48 - 2 * e, 3, K);
                p(e + 1, y + 1, 46 - 2 * e, 1, IL);
            }
            box(p, 16, 1, 16, 6, '#c4963a');
            p(17, 2, 14, 1, '#ffe08a');
            p(21, 7, 6, 36, K);
            p(22, 7, 4, 36, IRON);
            p(22, 7, 1, 36, IL);
            box(p, 18, 40 + (k % 2), 12, 6, '#c4963a');
            for (let i = 0; i < 4; i++) {
                const w = 11 - i * 3;
                p(24 - (w >> 1) - 1, 46 + i * 3 + (k % 2), w + 2, 3, K);
                p(24 - (w >> 1), 46 + i * 3 + (k % 2), w, 2, (i + k) % 2 ? '#ffffff' : IRON);
            }
            for (const x of [3, 39]) {
                box(p, x, 46, 6, 10, '#ffd75e');
                p(x + 1, 48, 4, 2, K);
                p(x + 1, 52, 4, 2, K);
            }
        });
    }
    for (const [n, c, l] of [['load', '#3f8fd0', '#8cc6ee'], ['drop', '#d9634c', '#ffb09c']])
        s['station' + n] = draw(mk, 32, 40, p => { p(1, 36, 30, 4, 'rgba(30,30,30,.3)'); box(p, 0, 24, 32, 14, '#a0a5ae'); p(1, 25, 30, 2, '#c9ccd2'); for (let x = 7; x < 31; x += 8)
            p(x, 27, 1, 10, '#777c88'); for (const x of [4, 25]) {
            p(x, 11, 3, 16, K);
            p(x + 1, 11, 1, 15, '#c4935a');
        } p(0, 6, 32, 8, K); for (let x = 1; x < 31; x++)
            p(x, 7, 1, 5, (x >> 2) % 2 ? c : l); p(1, 12, 30, 1, '#fff7df'); box(p, 11, 15, 10, 10, '#b5814a'); p(12, 16, 8, 1, '#e3bd84'); p(12, 20, 8, 1, '#8a5f36'); const up = n === 'load'; p(15, 0, 2, 5, K); for (let i = 0; i < 3; i++)
            p(15 - i, up ? i : 5 - i, 2 + 2 * i, 1, K); });
    over('stationload', (p, l3) => { p(0, 4, 32, 3, K); p(1, 5, 30, 1, l3 ? gd : st); for (const x of [0, 26]) {
        box(p, x, 28, 6, 9, l3 ? '#c4963a' : IRON);
        p(x + 1, 29, 4, 1, '#ffffff');
    } });
    over('stationdrop', (p, l3) => { p(0, 4, 32, 3, K); p(1, 5, 30, 1, l3 ? gd : st); for (const x of [0, 26]) {
        box(p, x, 28, 6, 9, l3 ? '#c4963a' : IRON);
        p(x + 1, 29, 4, 1, '#ffffff');
    } });
    for (let k = 0; k < 4; k++) {
        over('engine' + k, (p, l3) => { p(3, 22, 30, 3, K); p(4, 23, 28, 1, l3 ? gd : IL); for (const x of [0, 42]) {
            box(p, x, 36, 6, 8, l3 ? '#c4963a' : IRON);
            p(x + 1, 37, 4, 1, '#ffffff');
        } if (l3) {
            box(p, 13, 4, 6, 12, '#2f3746');
            p(14, 5, 4, 1, gd);
        } });
        over('deep' + k, (p, l3) => { for (const x of [0, 41]) {
            box(p, x, 57, 7, 8, l3 ? '#c65f3f' : IL);
            p(x + 1, 58, 5, 1, l3 ? gd : '#ffffff');
        } p(9, 61, 30, 3, K); p(9, 62, 30, 1, l3 ? gd : IL); if (l3)
            p(17, 2, 14, 4, '#c65f3f'); });
    }
    for (let mask = 0; mask < 16; mask++) {
        const m = mask || 10;
        s['pipe' + mask] = draw(mk, 16, 16, p => { const arm = (d) => { const [x, y, w, h] = [[5, 0, 6, 8], [8, 5, 8, 6], [5, 8, 6, 8], [0, 5, 8, 6]][d]; p(x, y, w, h, K); if (d % 2) {
            p(x, 6, w, 4, IRON);
            p(x, 6, w, 1, IL);
            p(x, 9, w, 1, ID);
        }
        else {
            p(6, y, 4, h, IRON);
            p(6, y, 1, h, IL);
            p(9, y, 1, h, ID);
        } }; for (let d = 0; d < 4; d++)
            if (m & (1 << d))
                arm(d); if (m === 5) {
            p(4, 6, 8, 4, K);
            p(5, 7, 6, 2, IL);
        }
        else if (m === 10) {
            p(6, 4, 4, 8, K);
            p(7, 5, 2, 6, IL);
        }
        else {
            box(p, 4, 4, 8, 8, IRON);
            p(5, 5, 6, 1, IL);
            p(7, 7, 2, 2, K);
        } });
        s['rail' + mask] = draw(mk, 16, 16, p => {
            const tie = '#7a4f2c', td = '#5a3620';
            const arm = (d, f) => f(...[[0, 0, 16, 8], [8, 0, 8, 16], [0, 8, 16, 8], [0, 0, 8, 16]][d]);
            // 曲がり角は、角を中心にした丸い線で描く
            const cv = { 3: [16, 0], 6: [16, 16], 12: [0, 16], 9: [0, 0] }[m];
            if (cv) {
                for (let y = 0; y < 16; y++)
                    for (let x = 0; x < 16; x++) {
                        const a = x + .5 - cv[0], b = y + .5 - cv[1], d = Math.hypot(a, b), t = (Math.atan2(Math.abs(b), Math.abs(a)) * 8) / Math.PI;
                        if ((d > 4.3 && d < 6) || (d > 10.3 && d < 12))
                            p(x, y, 1, 1, d < 5.2 || (d > 10 && d < 11.2) ? IL : IRON);
                        else if (d > 2 && d < 14 && t % 1 > .25 && t % 1 < .75)
                            p(x, y, 1, 1, tie);
                    }
                return;
            }
            const straight = m === 5 || m === 10 || !(m & (m - 1));
            const v = m & 5, hz = m & 10;
            for (let d = 0; d < 4; d++)
                if (m & (1 << d))
                    arm(d, (x, y, w, h) => { if (d % 2)
                        for (let a = x + 1; a < x + w; a += 4) {
                            p(a, 2, 2, 12, tie);
                            p(a, 13, 2, 1, td);
                        }
                    else
                        for (let a = y + 1; a < y + h; a += 4) {
                            p(2, a, 12, 2, tie);
                            p(2, a + 1, 12, 1, td);
                        } });
            if (!straight)
                p(3, 3, 10, 10, td);
            for (let d = 0; d < 4; d++)
                if (m & (1 << d)) {
                    const a = d === 0 || d === 3 ? 0 : straight ? 8 : 4, n = straight ? 8 : 12;
                    for (const o of [4, 10])
                        if (d % 2) {
                            p(a, o, n, 2, IRON);
                            p(a, o, n, 1, IL);
                        }
                        else {
                            p(o, a, 2, n, IRON);
                            p(o, a, 1, n, IL);
                        }
                }
            void v;
            void hz;
        });
    }
    // 機関車と貨車。横向き(右)と、上下の向き
    s.locor = draw(mk, 24, 22, p => { p(1, 19, 22, 3, 'rgba(30,30,30,.3)'); box(p, 0, 3, 9, 14, '#c65f3f'); p(1, 3, 7, 2, '#e58a63'); box(p, 2, 6, 5, 5, '#d7ecf7'); box(p, 8, 7, 14, 9, '#2f3746'); p(9, 8, 12, 2, '#55627a'); p(12, 7, 1, 9, '#c4963a'); p(17, 7, 1, 9, '#c4963a'); box(p, 17, 0, 5, 8, '#2f3746'); p(18, 1, 3, 1, '#c4963a'); p(22, 13, 2, 4, K); for (const x of [2, 9, 16]) {
        box(p, x, 14, 6, 6, '#949cab');
        p(x + 2, 16, 2, 2, K);
    } });
    s.locod = draw(mk, 16, 24, p => { p(1, 21, 14, 3, 'rgba(30,30,30,.3)'); box(p, 1, 0, 14, 10, '#c65f3f'); p(2, 1, 12, 2, '#e58a63'); box(p, 2, 8, 12, 14, '#2f3746'); p(3, 9, 10, 2, '#55627a'); box(p, 5, 3, 6, 7, '#2f3746'); p(6, 4, 4, 1, '#c4963a'); box(p, 5, 12, 6, 6, '#ffd75e'); p(6, 13, 2, 2, '#ffffff'); p(1, 19, 14, 3, K); p(2, 20, 12, 1, '#c65f3f'); });
    s.locou = draw(mk, 16, 24, p => { p(1, 21, 14, 3, 'rgba(30,30,30,.3)'); box(p, 5, 0, 6, 7, '#2f3746'); p(6, 1, 4, 1, '#c4963a'); box(p, 2, 4, 12, 8, '#2f3746'); box(p, 1, 9, 14, 12, '#c65f3f'); p(2, 10, 12, 2, '#e58a63'); box(p, 4, 12, 8, 5, '#d7ecf7'); p(2, 18, 12, 2, '#8f3f2b'); });
    for (const [n, w] of [['wagonr', 18], ['wagond', 14]])
        s[n] = draw(mk, w, 16, p => { p(1, 13, w - 2, 3, 'rgba(30,30,30,.3)'); box(p, 0, 3, w, 10, '#8a5f36'); p(1, 4, w - 2, 1, '#c99657'); p(2, 5, w - 4, 3, '#4a3328'); p(1, 9, w - 2, 1, '#6b4426'); for (const x of [2, w - 6]) {
            box(p, x, 10, 4, 4, '#949cab');
        } });
    // 蒸気の工場。のこぎり屋根と、2本のえんとつ
    s.workson = draw(mk, 64, 84, p => {
        p(1, 80, 62, 4, 'rgba(30,30,25,.35)');
        for (const x of [6, 18]) {
            bricks(p, x, 2, 9, 34);
            p(x - 1, 1, 11, 4, K);
            p(x, 2, 9, 2, '#5d6575');
            p(x + 2, 2, 5, 1, '#2b1a1c');
        }
        bricks(p, 0, 38, 64, 44);
        for (let i = 0; i < 4; i++) {
            for (let y = 0; y < 15; y++) {
                const w = 1 + y;
                p(i * 16 + 15 - y, 25 + y, w + 1, 1, K);
                if (y > 1) {
                    p(i * 16 + 16 - y, 25 + y, w - 1, 1, y % 4 === 0 ? '#434a58' : '#5d6575');
                }
            }
            p(i * 16 + 13, 28, 2, 11, '#d7ecf7');
        }
        p(0, 39, 64, 2, K);
        for (const x of [5, 17, 41, 53]) {
            box(p, x, 46, 8, 11, '#ffd75e');
            p(x + 3, 47, 1, 9, K);
            p(x + 1, 51, 6, 1, K);
        }
        box(p, 24, 52, 16, 30, '#434a58');
        p(31, 53, 2, 28, K);
        p(25, 53, 6, 1, IL);
        p(33, 53, 6, 1, IL);
        p(22, 79, 20, 3, '#c9ccd2');
        box(p, 4, 64, 16, 12, '#3f4a5c');
        spoke(p, 12, 70, 5, 0, '#c4963a');
        box(p, 44, 64, 16, 12, '#3f4a5c');
        spoke(p, 52, 70, 5, .5, '#c4963a');
    });
    // 強化した見た目。レベル2は石、レベル3はレンガと金で飾る
    const flag = (p, x, y) => { p(x, y, 1, 10, K); p(x + 1, y, 7, 5, K); p(x + 1, y + 1, 6, 3, gd); };
    s.site = draw(mk, 48, 48, p => { for (const [x, y, w, h] of [[2, 2, 44, 4], [2, 42, 44, 4], [2, 2, 4, 44], [42, 2, 4, 44], [2, 22, 44, 4]]) {
        p(x, y, w, h, K);
        p(x + 1, y + 1, w - 2, h - 2, '#b5814a');
    } for (const x of [2, 42])
        for (const y of [2, 42])
            box(p, x - 1, y - 1, 6, 6, '#e3bd84'); });
    const frame = (p) => { p(1, 30, 30, 4, 'rgba(30,30,30,.35)'); box(p, 1, 4, 30, 28, '#9c6b3f'); p(2, 5, 28, 2, '#c99657'); p(2, 27, 28, 4, '#6b4426'); p(2, 26, 28, 1, K); for (const x of [3, 27])
        for (const y of [7, 22])
            p(x, y, 2, 2, '#e3bd84'); };
    for (let k = 0; k < 4; k++) {
        const dy = [0, 2, 5, 2][k];
        s['crusher' + k] = draw(mk, 32, 34, p => { frame(p); box(p, 7, 14, 18, 11, '#5b5f6b'); p(8, 20, 16, 4, '#40434d'); for (const [x, y] of [[9, 20], [13, 21], [18, 20], [21, 22]])
            p(x, y, 3, 2, '#a7acb6'); box(p, 9, dy, 6, 15, '#c4935a'); box(p, 17, 5 - dy, 6, 15, '#c4935a'); box(p, 8, 12 + dy, 8, 5, '#a7acb6'); box(p, 16, 17 - dy, 8, 5, '#a7acb6'); p(9, 13 + dy, 6, 1, '#d3d6dc'); p(17, 18 - dy, 6, 1, '#d3d6dc'); });
        s['digger' + k] = draw(mk, 32, 34, p => { frame(p); box(p, 6, 9, 20, 16, '#7d3f26'); p(7, 18, 18, 6, '#c06f48'); p(7, 18, 18, 1, '#dd9068'); box(p, 4, 14, 24, 4, '#c4935a'); for (let i = 0; i < 4; i++) {
            const x = 7 + ((i * 5 + k * 5 / 4) | 0) % 19;
            box(p, x, 11, 4, 10, '#d3d6dc');
            p(x + 1, 18, 2, 2, '#8d93a0');
        } });
    }
    for (let k = 0; k < 4; k++) {
        for (const n of ['crusher', 'digger'])
            over(n + k, (p, l3) => { for (const [x, y] of [[0, 3], [26, 3], [0, 27], [26, 27]]) {
                box(p, x, y, 6, 6, l3 ? rd : st);
                p(x + 1, y + 1, 4, 1, l3 ? rl : '#eef0f4');
                p(x + 2, y + 3, 2, 1, l3 ? gd : sd);
            } p(6, 28, 20, 2, l3 ? rd : sd); p(6, 28, 20, 1, l3 ? gd : st); if (l3)
                p(6, 5, 20, 1, gd); });
        for (const n of ['miner', 'logger'])
            over(n + k, (p, l3) => { const h = n === 'miner' ? 2 : 0; for (const x of [0, 26]) {
                box(p, x, 26 + h, 6, 6, l3 ? '#949cab' : '#c4963a');
                p(x + 1, 27 + h, 4, 1, l3 ? '#ffffff' : '#ffe08a');
            } p(6, 28 + h, 20, 2, l3 ? '#666e7e' : '#8f6a22'); p(6, 28 + h, 20, 1, l3 ? '#d5dbe6' : '#e6bd5a'); });
        over('wheel' + k, (p, l3) => { p(4, 2, 1, 28, l3 ? gd : st); p(27, 2, 1, 28, l3 ? gd : st); p(2, 2, 2, 28, l3 ? rd : sd); p(28, 2, 2, 28, l3 ? rd : sd); box(p, 11, 11, 10, 10, l3 ? rd : sd); box(p, 13, 13, 6, 6, l3 ? gd : st); });
        over('bigwheel' + k, (p, l3) => { for (const x of [4, 41]) {
            p(x, 2, 3, 44, l3 ? rd : sd);
            p(x + 1, 2, 1, 44, l3 ? gd : st);
        } box(p, 16, 16, 16, 16, l3 ? rd : sd); box(p, 19, 19, 10, 10, l3 ? gd : st); p(23, 23, 2, 2, K); });
    }
    over('store', (p, l3) => { box(p, 1, 31, 8, 7, l3 ? rd : st); box(p, 23, 31, 8, 7, l3 ? rd : st); p(2, 34, 6, 1, l3 ? rl : sd); p(24, 34, 6, 1, l3 ? rl : sd); p(3, 17, 26, 2, l3 ? rd : sd); p(3, 17, 26, 1, l3 ? gd : st); if (l3) {
        for (let y = 4; y < 14; y += 3) {
            const x = Math.max(0, 14 - y) + 1;
            p(x, 2 + y, 32 - 2 * x, 1, rd);
            p(x, 1 + y, 32 - 2 * x, 1, rl);
        }
        flag(p, 16, 0);
    } });
    over('kiln', (p, l3) => { p(3, 16, 26, 2, l3 ? gd : st); p(3, 18, 26, 1, l3 ? '#c79a2c' : sd); for (const x of [2, 24]) {
        box(p, x, 28, 6, 8, l3 ? rd : st);
        p(x + 1, 29, 4, 1, l3 ? gd : '#eef0f4');
    } p(20, 0, 7, 3, K); p(21, 1, 5, 1, l3 ? gd : st); if (l3) {
        p(5, 2, 7, 9, K);
        p(6, 3, 5, 8, '#b0563a');
        p(6, 3, 5, 1, gd);
    } });
    over('furnace', (p, l3) => { for (const y of [10, 22]) {
        const q = 7 - Math.floor((y - 5) / 6) - 1;
        p(q, y, 32 - 2 * q, 4, K);
        p(q + 1, y + 1, 30 - 2 * q, 2, l3 ? '#949cab' : '#c4963a');
        p(q + 1, y + 1, 30 - 2 * q, 1, l3 ? '#eef1f6' : '#ffe08a');
    } if (l3) {
        p(6, 1, 20, 4, K);
        p(7, 2, 18, 2, '#949cab');
        p(9, 2, 14, 1, '#2b1a1c');
    } });
    over('pit', (p, l3) => { p(10, 17, 12, 3, K); p(11, 18, 10, 1, l3 ? '#d5dbe6' : '#e6bd5a'); for (const x of [2, 24]) {
        box(p, x, 23, 6, 7, l3 ? '#949cab' : st);
        p(x + 1, 24, 4, 1, '#eef0f4');
    } if (l3) {
        p(12, 4, 8, 7, K);
        p(13, 5, 6, 5, '#949cab');
        p(14, 6, 4, 3, '#2b1a1c');
    } });
    // 軸とベルトは、つながる向きごとに描く
    for (let mask = 0; mask < 16; mask++)
        for (let k = 0; k < 2; k++)
            s[`shaft${mask}_${k}`] = draw(mk, 16, 16, p => {
                const m = mask || 10, arm = (d) => { const [x, y, w, h] = [[6, 0, 4, 8], [8, 6, 8, 4], [6, 8, 4, 8], [0, 6, 8, 4]][d]; if (d % 2) {
                    p(x, y, w, h, K);
                    p(x, y + 1, w, 2, k ? '#c4935a' : '#a4753f');
                    p(x, y + 1, w, 1, k ? '#a4753f' : '#e3bd84');
                }
                else {
                    p(x, y, w, h, K);
                    p(x + 1, y, 2, h, k ? '#c4935a' : '#a4753f');
                    p(x + 1, y, 1, h, k ? '#a4753f' : '#e3bd84');
                } };
                for (let d = 0; d < 4; d++)
                    if (m & (1 << d))
                        arm(d);
                const straight = m === 5 || m === 10;
                if (straight) {
                    box(p, 5, 5, 6, 6, '#8a5f36');
                    p(k ? 6 : 9, 6, 1, 4, '#e3bd84');
                }
                else {
                    box(p, 3, 3, 10, 10, '#c4935a');
                    for (const [x, y] of k ? [[7, 2], [7, 12], [2, 7], [12, 7]] : [[3, 3], [11, 3], [3, 11], [11, 11]])
                        p(x, y, 2, 2, K);
                    p(7, 7, 2, 2, K);
                }
            });
    // 右向きのベルト。回して使う。曲がり角は手前(左)ではなく上か下から来る形
    for (const [lv, hi, lo] of [['', '#c99657', '#a4753f'], ['@2', st, sd], ['@3', gd, rd]])
        for (let k = 0; k < 4; k++) {
            // 山形の印は、流れる先へ動く。曲がり角では、弧にそって動く
            const MARK = '#dcb67f', chev = (u, v) => Math.abs(v) < 4 && ((((u + Math.abs(v) - 3 - 2 * k) % 8) + 8) % 8) < 2;
            s['belt' + k + lv] = draw(mk, 16, 16, p => { p(0, 1, 16, 14, K); p(0, 2, 16, 12, '#6f5238'); p(0, 2, 16, 1, hi); p(0, 13, 16, 1, lo); for (let y = 3; y < 13; y++)
                for (let x = 0; x < 16; x++)
                    if (chev(x, y - 7.5))
                        p(x, y, 1, 1, MARK); });
            s['bend' + k + lv] = draw(mk, 16, 16, p => { for (let y = 0; y < 16; y++)
                for (let x = 0; x < 16; x++) {
                    const a = x + .5 - 16, b = y + .5, r = Math.hypot(a, b);
                    if (r > 15 || r < 1)
                        continue;
                    const u = ((Math.PI - Math.atan2(b, a)) / (Math.PI / 2)) * 16, c = r > 14 || r < 2 ? K : r > 13 ? (u < 8 ? hi : lo) : r < 3 ? (u < 8 ? lo : hi) : chev(u - .5, r - 8) ? MARK : '#6f5238';
                    p(x, y, 1, 1, c);
                } });
            if (k)
                continue;
            // 横から合流する口。上から来る形
            s['join' + lv] = draw(mk, 16, 5, p => { p(1, 0, 14, 4, K); p(2, 0, 12, 5, '#6f5238'); p(2, 0, 1, 3, hi); p(13, 0, 1, 3, lo); for (const [x, y] of [[5, 0], [6, 1], [7, 2], [8, 2], [9, 1], [10, 0]])
                p(x, y, 1, 2, MARK); });
            const frame = (p, c) => { p(1, 0, 14, 16, K); p(0, 1, 16, 14, K); p(1, 1, 14, 14, c); p(1, 1, 14, 1, hi); p(1, 14, 14, 1, lo); };
            s['split' + lv] = draw(mk, 16, 16, p => { frame(p, '#8a5f36'); p(3, 3, 10, 10, '#6f5238'); for (let i = 0; i < 3; i++) {
                p(8 - 1 - i, 2 + i, 2 + 2 * i, 1, '#ffd75e');
                p(8 - 1 - i, 13 - i, 2 + 2 * i, 1, '#ffd75e');
                p(2 + i, 8 - 1 - i, 1, 2 + 2 * i, '#ffd75e');
                p(13 - i, 8 - 1 - i, 1, 2 + 2 * i, '#ffd75e');
            } box(p, 6, 6, 4, 4, '#c4963a'); });
            s['sort' + lv] = draw(mk, 16, 16, p => { frame(p, '#3f6f9a'); p(2, 2, 12, 12, '#2f5478'); p(3, 3, 10, 10, '#fff7df'); for (const [x, y] of [[1, 7], [13, 7], [7, 1], [7, 13]])
                p(x, y, 2, 2, '#ffd75e'); });
            s['outlet' + lv] = draw(mk, 16, 16, p => { frame(p, '#b5814a'); p(2, 2, 12, 12, '#6b4426'); p(3, 3, 10, 10, '#fff7df'); for (const x of [1, 13])
                for (const y of [1, 13])
                    p(x, y, 2, 2, '#c9ccd2'); });
            // 地下ベルト。右へ流れる向き。穴の上に、屋根を重ねて描く
            s['under' + lv] = draw(mk, 16, 16, p => { p(0, 1, 16, 14, K); p(0, 2, 16, 12, '#6f5238'); p(0, 2, 16, 1, hi); p(0, 13, 16, 1, lo); for (let y = 3; y < 13; y++)
                for (let x = 0; x < 9; x++)
                    if (chev(x, y - 7.5))
                        p(x, y, 1, 1, MARK); p(9, 2, 7, 12, '#1f1a26'); });
            s['hoodin' + lv] = draw(mk, 16, 16, p => { p(9, 0, 7, 16, K); p(10, 1, 6, 14, '#8a8f99'); p(10, 1, 6, 2, '#c9ccd2'); p(10, 13, 6, 2, '#5f646e'); p(10, 1, 1, 14, hi); for (let i = 0; i < 3; i++)
                p(12 + i, 5 + i, 1, 6 - 2 * i, '#ffd75e'); });
            s['hoodout' + lv] = draw(mk, 16, 16, p => { p(0, 0, 7, 16, K); p(0, 1, 6, 14, '#8a8f99'); p(0, 1, 6, 2, '#c9ccd2'); p(0, 13, 6, 2, '#5f646e'); p(5, 1, 1, 14, hi); for (let i = 0; i < 3; i++)
                p(1 + i, 5 + i, 1, 6 - 2 * i, '#ffd75e'); });
        }
    s.hoodpic = draw(mk, 16, 16, (p, g) => { void p; g.drawImage(s.under.c, 0, 0); g.drawImage(s.hoodin.c, 0, 0); });
    s.bridge = draw(mk, 16, 16, p => { p(0, 0, 16, 16, '#6b4426'); for (let y = 0; y < 16; y += 4) {
        p(0, y, 16, 3, '#b5814a');
        p(0, y, 16, 1, '#d3a468');
        p(1, y + 1, 1, 1, K);
        p(14, y + 1, 1, 1, K);
    } });
    const people = exports.SHIRTS.map(([c, C]) => {
        const pal = { h: '#5a3b2a', s: '#f0c39a', c, C, p: '#5c6788', b: '#4a3328' }, o = {};
        for (let k = 0; k < 3; k++) {
            o['d' + k] = text(mk, legs(FRONT, k, false), pal);
            o['u' + k] = text(mk, legs(BACK, k, false), pal);
            o['r' + k] = text(mk, legs(SIDE, k % 2, true), pal);
        }
        return o;
    });
    return { icons, s, people };
}
// 地面の絵。マスの境目を少しゆらして、自然な形に見せる
const RGB = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
// 広いので、16マス四方ずつ、見える所だけを描く
exports.CHUNK = 16;
function groundArt(mk, map, seed) {
    const S = 16, w = map_1.W * S, N = exports.CHUNK * S, E = 4, M = N + 2 * E, kind = new Uint8Array(M * M);
    const noise = (k, cell) => {
        const n = Math.ceil(w / cell) + 2, v = new Int16Array(n * n);
        for (let y = 0; y < n; y++)
            for (let x = 0; x < n; x++)
                v[y * n + x] = (0, map_1.hash)(seed + k, x, y) % 256;
        return (x, y) => { const a = Math.floor(x / cell), b = Math.floor(y / cell), fx = (x % cell) / cell, fy = (y % cell) / cell, i = b * n + a; return (v[i] * (1 - fx) + v[i + 1] * fx) * (1 - fy) + (v[i + n] * (1 - fx) + v[i + n + 1] * fx) * fy; };
    };
    const nx = noise(1, 7), ny = noise(2, 7), big = noise(3, 40);
    let x0 = 0, y0 = 0;
    const DARK = { 5: ['#6c707b', '#7d818b', '#bcc0c8'].map(RGB), 6: ['#4f7068', '#648a80', '#bcd4ca'].map(RGB), 7: ['#8d929e', '#a3a8b3', '#f0f2f6'].map(RGB), 8: ['#6b4a45', '#815d57', '#c4a6a0'].map(RGB), 9: ['#2e2a36', '#3c3745', '#847e8f'].map(RGB) };
    const C = { grass: ['#7fae52', '#75a44b', '#6b9a46', '#8dbb5d'].map(RGB), water: ['#3d7eb3', '#4487bb', '#3876a9'].map(RGB), shallow: ['#6db3d2', '#7cc0db', '#61a7c8'].map(RGB), sand: ['#e0ca94', '#d6bd84', '#e9d6a6'].map(RGB), clay: ['#bd6c47', '#ad5f3c', '#cc7d57'].map(RGB), rock: ['#989ca4', '#8b8f98', '#a6aab2'].map(RGB), copper: ['#86a096', '#5f9486', '#a3b8ae'].map(RGB), tin: ['#c3c7cf', '#d9dde5', '#b0b5bf'].map(RGB), iron: ['#a08480', '#a8604c', '#8c706d'].map(RGB), coal: ['#5a5563', '#423d4b', '#6c6676'].map(RGB) };
    const list = [C.grass, C.water, C.shallow, C.sand, C.clay, C.rock, C.copper, C.tin, C.iron, C.coal], at2 = (x, y) => (x < 0 || y < 0 || x >= w || y >= w ? 255 : kind[(y - y0) * M + x - x0]), wet = (t) => t === data_1.T.water || t === data_1.T.shallow;
    return (cx, cy) => {
        x0 = cx * N - E;
        y0 = cy * N - E;
        const c = mk(N, N), g = c.getContext('2d'), img = g.createImageData(N, N), d = img.data;
        for (let v = 0; v < M; v++)
            for (let u = 0; u < M; u++) {
                const x = Math.max(0, Math.min(w - 1, u + x0)), y = Math.max(0, Math.min(w - 1, v + y0)), tx = Math.floor((x + (nx(x, y) - 128) / 26) / S), ty = Math.floor((y + (ny(x, y) - 128) / 26) / S);
                kind[v * M + u] = map.terr[(0, map_1.inMap)(tx, ty) ? (0, map_1.at)(tx, ty) : (0, map_1.at)(Math.min(map_1.W - 1, x >> 4), Math.min(map_1.H - 1, y >> 4))];
            }
        for (let y = cy * N; y < cy * N + N; y++)
            for (let x = cx * N; x < cx * N + N; x++) {
                const t = at2(x, y), n = (0, map_1.hash)(seed + 9, x, y) % 1000, b = big(x, y);
                let col = list[t][0];
                if (t === data_1.T.grass) {
                    col = b > 150 ? list[0][0] : b > 105 ? list[0][1] : list[0][2];
                    if (n < 18)
                        col = list[0][3];
                    else if (n < 40)
                        col = list[0][2];
                }
                else if (n < 45)
                    col = list[t][1];
                else if (n < 80)
                    col = list[t][2];
                if (t >= data_1.T.rock) {
                    const cr = (0, map_1.hash)(seed, x >> 3, y >> 3) % 7;
                    if (cr === 0 && ((x + y) & 7) === 0)
                        col = list[t][1];
                    if (at2(x, y + 1) !== t)
                        col = DARK[t][0];
                    else if (at2(x, y + 2) !== t)
                        col = DARK[t][1];
                    else if (at2(x, y - 1) !== t)
                        col = DARK[t][2];
                }
                if (t === data_1.T.clay && at2(x, y - 1) !== data_1.T.clay)
                    col = list[4][2];
                else if (t === data_1.T.clay && at2(x, y + 1) !== data_1.T.clay)
                    col = RGB('#8f4a2d');
                if (wet(t)) {
                    let near = 9;
                    for (let k = 1; k < 5; k++)
                        if (!wet(at2(x, y - k)) || !wet(at2(x - k, y)) || !wet(at2(x + k, y)) || !wet(at2(x, y + k))) {
                            near = k;
                            break;
                        }
                    if (near === 1)
                        col = RGB('#d7ecf2');
                    else if (near < 4 && t === data_1.T.water)
                        col = RGB('#5b9fc9');
                    if (!wet(at2(x, y - 1)))
                        col = RGB('#2f6592');
                }
                else if (wet(at2(x, y + 1)) && t < data_1.T.rock)
                    col = RGB(t === data_1.T.clay ? '#8f4a2d' : t === data_1.T.sand ? '#b99f68' : '#55823a');
                const i = ((y - cy * N) * N + x - cx * N) * 4;
                d[i] = col[0];
                d[i + 1] = col[1];
                d[i + 2] = col[2];
                d[i + 3] = 255;
            }
        g.putImageData(img, 0, 0);
        return c;
    };
}

},
"app/chat.js"(require,exports){"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.wire = exports.ChatLog = exports.MAX_LINES = exports.MAX_TEXT = void 0;
exports.tidy = tidy;
exports.parse = parse;
// 友だちとの文字のやりとりの形。世界の計算には入れない。届いた物は、必ずここで形を確かめる
const save_1 = require("app/save.js");
exports.MAX_TEXT = 100, exports.MAX_LINES = 60;
// 見えない文字、向きを変える文字、重ねすぎた記号を取り、100文字までにする
function tidy(v) {
    if (typeof v !== 'string')
        return '';
    const s = v.slice(0, 1000).normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u061c\u200b\u200c\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff]+/g, ' ').replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(/\s+/g, ' ').trim();
    return [...s].slice(0, exports.MAX_TEXT).join('').trim();
}
function parse(m) {
    const s = tidy(m.s), id = String(m.id || ''), by = String(m.by || '');
    if (!s || !/^[a-z0-9]{4,16}$/.test(id) || !by || by.length > 16)
        return null;
    const ago = Number(m.ago) || 0;
    return { id, by, name: tidy(m.name).slice(0, 8) || '名なし', s, at: Date.now() - Math.max(0, Math.min(864e5, ago)) };
}
class ChatLog {
    constructor() {
        this.lines = [];
        this.times = new Map();
    }
    // 続けて送りすぎた分は受け取らない
    ok(by, max) { const now = Date.now(), t = (this.times.get(by) || []).filter(x => now - x < 5000); if (t.length >= max)
        return false; t.push(now); this.times.set(by, t); return true; }
    has(id) { return this.lines.some(l => l.id === id); }
    write(by, name, text) { const s = tidy(text); if (!s)
        return 'empty'; if (!this.ok(by, 5))
        return 'fast'; const l = { id: (0, save_1.rid)(8), by, name, s, at: Date.now() }; this.put(l); return l; }
    hear(l) { if (this.has(l.id) || !this.ok('>' + l.by, 10))
        return false; this.put(l); return true; }
    put(l) { this.lines.push(l); if (this.lines.length > 1 && l.at < this.lines[this.lines.length - 2].at)
        this.lines.sort((a, b) => a.at - b.at); if (this.lines.length > exports.MAX_LINES)
        this.lines.splice(0, this.lines.length - exports.MAX_LINES); }
}
exports.ChatLog = ChatLog;
const wire = (l) => ({ id: l.id, by: l.by, name: l.name, s: l.s, ago: Date.now() - l.at });
exports.wire = wire;

},
"app/save.js"(require,exports){"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.prefs = exports.rid = exports.LocalStore = exports.NS = void 0;
// セーブの置き場所。今は端末の中だけ。後でネット上の置き場所を、同じ形(Store)で足す
const config_1 = require("core/config.js");
const sim_1 = require("core/sim.js");
// 確認用: ?as=b を付けると、1台の中で別の人として動く
const as = (new URLSearchParams(location.search).get('as') || '').replace(/[^a-z0-9]/g, '');
exports.NS = as ? `${config_1.KEY}@${as}` : config_1.KEY;
const BACKUPS = 10, BACKUP_MS = 5 * 60 * 1000;
// 世界に新しい種類の物が増えた時は、置き場所を分ける。前の版のセーブは書きかえずに残し、読む時に移しかえる。
// 控えの名前の '2:' は2つ目の置き場所、'1:' は最初の置き場所を表す
const NOW = '4.', OLDS = [['3:', '3.'], ['2:', '2.'], ['1:', '']];
class LocalStore {
    k(id, slot) { const o = OLDS.find(q => slot.startsWith(q[0])); return `${exports.NS}.w.${id}.${o ? o[1] + slot.slice(2) : NOW + slot}`; }
    // 画面を閉じる瞬間にも間に合うように、待たずに書く
    saveNow(f) {
        const s = JSON.stringify(f), k = this.k(f.id, 'cur');
        try {
            localStorage.setItem(k, s);
        }
        catch {
            this.prune(f.id);
            try {
                localStorage.setItem(k, s);
            }
            catch {
                return false;
            }
        }
        exports.prefs.note(f);
        const idx = this.index(f.id);
        if (!idx.length || f.at - idx[0].at >= BACKUP_MS || f.at < idx[0].at)
            this.backupNow(f);
        return true;
    }
    index(id, old = '') { try {
        const l = JSON.parse(localStorage.getItem(this.k(id, old + 'list')) || '[]');
        return Array.isArray(l) ? l.map(i => ({ ...i, slot: old + i.slot })) : [];
    }
    catch {
        return [];
    } }
    backupNow(f) {
        const idx = this.index(f.id), slot = 'b' + ((idx.length ? +idx[0].slot.slice(1) + 1 : 0) % BACKUPS);
        try {
            localStorage.setItem(this.k(f.id, slot), JSON.stringify(f));
            localStorage.setItem(this.k(f.id, 'list'), JSON.stringify([{ slot, at: f.at, play: f.world.play, goal: f.world.goal }, ...idx.filter(i => i.slot !== slot)].slice(0, BACKUPS)));
        }
        catch { /* 控えが書けなくても、最新は残っている */ }
    }
    // 端末の空きが足りない時は、ほかの世界の古い控えから消す。最新のセーブは消さない
    prune(keep) { for (const w of exports.prefs.worlds()) {
        for (const o of [...OLDS].reverse())
            for (const i of this.index(w.id, o[0]).slice(w.id === keep ? 1 : 0))
                try {
                    localStorage.removeItem(this.k(w.id, i.slot));
                }
                catch { /* なし */ }
        const l = this.index(w.id), n = w.id === keep ? 2 : 0;
        for (const i of l.slice(n))
            try {
                localStorage.removeItem(this.k(w.id, i.slot));
            }
            catch { /* なし */ }
        try {
            localStorage.setItem(this.k(w.id, 'list'), JSON.stringify(l.slice(0, n)));
        }
        catch { /* なし */ }
    } }
    // 前の版の画面でもっと遊んでいた時は、そちらの続きから始める
    loadNow(id, slot = 'cur') { let f = this.read(id, slot); if (slot === 'cur')
        for (const q of OLDS) {
            const o = this.read(id, q[0] + slot);
            if (o && (!f || o.world.play > f.world.play))
                f = o;
        } return f; }
    read(id, slot) {
        try {
            const f = JSON.parse(localStorage.getItem(this.k(id, slot)) || 'null');
            return f && f.v === 1 && f.world && Array.isArray(f.world.m) ? ((0, sim_1.migrate)(f.world), f) : null;
        }
        catch {
            return null;
        }
    }
    async load(id, slot) { return this.loadNow(id, slot) || (slot ? null : this.newest(id)); }
    async save(f) { return this.saveNow(f); }
    async list(id) { return this.all(id); }
    all(id) { return [...this.index(id), ...OLDS.flatMap(o => this.index(id, o[0])).filter(i => { try {
            return localStorage.getItem(this.k(id, i.slot)) !== null;
        }
        catch {
            return false;
        } })]; }
    newest(id) { for (const i of this.all(id)) {
        const f = this.loadNow(id, i.slot);
        if (f)
            return f;
    } return null; }
}
exports.LocalStore = LocalStore;
const get = (k) => { try {
    return localStorage.getItem(`${exports.NS}.${k}`);
}
catch {
    return null;
} };
const set = (k, v) => { try {
    localStorage.setItem(`${exports.NS}.${k}`, v);
}
catch { /* 書けない */ } };
const rid = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
exports.rid = rid;
exports.prefs = {
    me() { let id = get('me'); if (!id) {
        id = (0, exports.rid)(8);
        set('me', id);
    } return id; },
    get name() { return get('name') || ''; }, set name(v) { set('name', v.slice(0, 8)); },
    get last() { return get('last') || ''; }, set last(v) { set('last', v); },
    // この端末で遊んだ世界の一覧
    worlds() { try {
        const l = JSON.parse(get('worlds') || '[]');
        return Array.isArray(l) ? l : [];
    }
    catch {
        return [];
    } },
    note(f) { set('worlds', JSON.stringify([{ id: f.id, at: f.at, play: f.world.play, shared: !!f.shared }, ...exports.prefs.worlds().filter(w => w.id !== f.id)].slice(0, 12))); },
    // 音の大きさ。0から100
    get vol() { const v = { se: 60, env: 60, bgm: 60 }; try {
        const o = JSON.parse(get('vol') || '{}');
        for (const k of ['se', 'env', 'bgm'])
            if (typeof o[k] === 'number' && o[k] >= 0 && o[k] <= 100)
                v[k] = o[k];
    }
    catch { /* 初めの大きさ */ } return v; }, set vol(v) { set('vol', JSON.stringify(v)); },
    // 一度だけ見せる案内を、もう見たか
    seen(k) { return get('seen.' + k) === '1'; }, see(k) { set('seen.' + k, '1'); },
    get zoom() { return +(get('zoom') || 0); }, set zoom(v) { set('zoom', String(v)); },
};

},
"app/dom.js"(require,exports){"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.h = h;
exports.morph = morph;
function h(tag, a = {}, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(a)) {
        if (v === undefined || v === false)
            continue;
        if (k.startsWith('on'))
            e.addEventListener(k.slice(2), v);
        else if (k === 'class')
            e.className = String(v);
        else
            e.setAttribute(k, v === true ? '' : String(v));
    }
    for (const c of kids)
        if (c)
            e.append(c);
    return e;
}
// 中身が変わった所だけを書きかえる。作り直さないので、スクロールや押している途中のボタンが途切れない。
// ボタンの働きは元のままなので、行の意味が変わる物には data-k で印を付ける
function morph(a, b) {
    for (const n of a.getAttributeNames())
        if (!b.hasAttribute(n))
            a.removeAttribute(n);
    for (const n of b.getAttributeNames()) {
        const v = b.getAttribute(n);
        if (a.getAttribute(n) !== v)
            a.setAttribute(n, v);
    }
    const x = [...a.childNodes], y = [...b.childNodes];
    if (x.length !== y.length) {
        a.replaceChildren(...y);
        return;
    }
    x.forEach((p, i) => {
        const q = y[i];
        if (p.nodeType === 3 && q.nodeType === 3) {
            if (p.nodeValue !== q.nodeValue)
                p.nodeValue = q.nodeValue;
            return;
        }
        if (p.nodeType === 1 && q.nodeType === 1 && p.tagName === q.tagName && p.getAttribute('data-k') === q.getAttribute('data-k'))
            morph(p, q);
        else
            a.replaceChild(q, p);
    });
}

},
"app/render.js"(require,exports){"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Renderer = void 0;
// 世界を描く。計算はしない
const data_1 = require("core/data.js");
const map_1 = require("core/map.js");
const sim_1 = require("core/sim.js");
const art_1 = require("app/art.js");
class Renderer {
    constructor(g, art, mk, font = 'system-ui, sans-serif') {
        this.g = g;
        this.art = art;
        this.mk = mk;
        this.font = font;
        this.tiles = new Map();
        this.seed = -1;
        this.sorted = [];
    }
    setMap(sim) { if (this.seed === sim.w.seed)
        return; this.seed = sim.w.seed; this.tiles.clear(); this.ground = (0, art_1.groundArt)(this.mk, sim.map, sim.w.seed); }
    tile(x, y) { const k = y * 99 + x; let c = this.tiles.get(k); if (!c)
        this.tiles.set(k, c = this.ground(x, y)); return c; }
    draw(s) {
        const { g, art } = this, { sim, view: v, time } = s, k = v.k, S = 16 * k;
        this.setMap(sim);
        const ox = Math.round(v.w / 2 - v.cx * S), oy = Math.round(v.h / 2 - v.cy * S), X = (x) => ox + Math.round(x * 16) * k, Y = (y) => oy + Math.round(y * 16) * k;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalAlpha = 1;
        g.imageSmoothingEnabled = false;
        g.fillStyle = '#4f7a3a';
        g.fillRect(0, 0, v.w, v.h);
        const x0 = Math.max(0, Math.floor(-ox / S)), y0 = Math.max(0, Math.floor(-oy / S)), x1 = Math.min(map_1.W, Math.ceil((v.w - ox) / S)), y1 = Math.min(map_1.H, Math.ceil((v.h - oy) / S));
        if (x1 <= x0 || y1 <= y0)
            return;
        const a0 = Math.floor(x0 / art_1.CHUNK), b0 = Math.floor(y0 / art_1.CHUNK), a1 = Math.floor((x1 - 1) / art_1.CHUNK), b1 = Math.floor((y1 - 1) / art_1.CHUNK), C = art_1.CHUNK * S;
        for (let b = b0; b <= b1; b++)
            for (let a = a0; a <= a1; a++)
                g.drawImage(this.tile(a, b), ox + a * C, oy + b * C, C, C);
        // 次に見えそうな所を、1コマに1つだけ先に描いておく
        ahead: for (let b = Math.max(0, b0 - 1); b <= Math.min(map_1.H / art_1.CHUNK - 1, b1 + 1); b++)
            for (let a = Math.max(0, a0 - 1); a <= Math.min(map_1.W / art_1.CHUNK - 1, a1 + 1); a++)
                if (!this.tiles.has(b * 99 + a)) {
                    this.tile(a, b);
                    break ahead;
                }
        const put = (sp, x, y) => g.drawImage(sp.c, x, y, sp.w * k, sp.h * k);
        // 川の流れ
        g.fillStyle = '#8fc6e2';
        const fl = time * 14;
        for (let y = y0 - 1; y < y1; y++)
            for (let x = x0; x < x1; x++) {
                if (y < 0)
                    continue;
                const i = (0, map_1.at)(x, y), t = sim.map.terr[i];
                if ((t !== data_1.T.water && t !== data_1.T.shallow) || sim.grid[i])
                    continue;
                const h = (0, map_1.hash)(5, x, y);
                if (h % 3)
                    continue;
                const yy = (h % 160) / 10 + (fl % 16), ly = yy % 16;
                const lx = 2 + (h >> 8) % 11;
                g.fillRect(ox + (x * 16 + lx) * k, oy + Math.floor(y * 16 + ly) * k, k, 3 * k);
            }
        this.sorted.length = 0;
        const over = [];
        const bframe = Math.floor(time * 8) % 4, spin = Math.floor(time * 6);
        // 平らな物
        const seen = new Set();
        for (let y = Math.max(0, y0 - 3); y < Math.min(map_1.H, y1 + 3); y++)
            for (let x = Math.max(0, x0 - 3); x < Math.min(map_1.W, x1 + 3); x++) {
                const i = (0, map_1.at)(x, y), id = sim.grid[i];
                if (id) {
                    if (seen.has(id))
                        continue;
                    seen.add(id);
                    const m = sim.byId.get(id);
                    if (m)
                        this.machine(s, m, X, Y, S, put, bframe, spin, over);
                    continue;
                }
                const o = sim.objAt(i), px = ox + x * S, py = oy + y * S, h = (0, map_1.hash)(9, x, y);
                if (!o) {
                    const st = sim.w.objs[i];
                    if (st && st[1] > 0 && sim.map.obj[i] === data_1.O.tree)
                        put(art.s.stump, px, py + 4 * k);
                    continue;
                }
                const shake = s.hits.get(i) || 0, sx = shake > 0 ? Math.round(Math.sin(shake * 40) * 1.5) * k : 0;
                if (o === data_1.O.pebble)
                    put(h & 1 ? art.s.pebble : art.s.pebble2, px, py + 6 * k);
                else if (o === data_1.O.twig)
                    put(art.s.twig, px, py + 5 * k);
                else if (o === data_1.O.vine)
                    put(art.s.vine, px, py + 6 * k);
                else if (o === data_1.O.tree)
                    this.sorted.push({ y: y + .95, f: () => { const hide = s.people.some(p => p.me && Math.abs(p.x - x - .5) < .75 && p.y < y + .9 && p.y > y - .9); if (hide)
                            g.globalAlpha = .5; put(h & 1 ? art.s.tree : art.s.tree2, px - 4 * k + sx, py - 16 * k); g.globalAlpha = 1; } });
                else if (o >= data_1.O.boulder)
                    this.sorted.push({ y: y + .9, f: () => { put(o === data_1.O.boulder ? art.s.boulder : art.s[o === data_1.O.copper ? 'orecopper' : o === data_1.O.tin ? 'oretin' : o === data_1.O.iron ? 'oreiron' : 'orecoal'], px + sx, py - k); const st = sim.w.objs[i]; if (st && st[1] === 0 && st[0])
                            put(st[0] > 1 ? art.s.crack2 : art.s.crack1, px + sx, py + 3 * k); } });
            }
        for (const p of s.people)
            this.sorted.push({ y: p.y, f: () => this.person(p, X, Y, k) });
        this.sorted.sort((a, b) => a.y - b.y);
        for (const o of this.sorted)
            o.f();
        for (const f of over)
            f();
        for (const p of s.people)
            if (p.say)
                this.bubble(p, X, Y, k);
        if (s.ghost)
            this.ghost(s, s.ghost, ox, oy, S, time);
        if (s.mark)
            this.mark(s.mark, X, Y, v, time, s.top);
        for (const f of s.fx) {
            const a = Math.min(1, f.t * 2.5), px = X(f.x), py = Y(f.y) - (1.2 - f.t) * 22 * k;
            g.globalAlpha = a;
            this.label(f.text, px + (f.icon ? 7 * k : 0), py, k, f.color || '#fff');
            if (f.icon && art.icons[f.icon]) {
                g.font = `700 ${this.fs(v)}px ${this.font}`;
                const w = g.measureText(f.text).width;
                put(art.icons[f.icon], px + 6 * k - w / 2 - 13 * k, py - 9 * k);
            }
            g.globalAlpha = 1;
        }
        if (s.stick) {
            const q = s.stick, r = 46 * v.dpr;
            g.strokeStyle = 'rgba(255,255,255,.35)';
            g.lineWidth = 2 * v.dpr;
            g.beginPath();
            g.arc(q.x, q.y, r, 0, 7);
            g.stroke();
            g.fillStyle = 'rgba(255,255,255,.45)';
            g.beginPath();
            g.arc(q.x + q.dx * r, q.y + q.dy * r, 18 * v.dpr, 0, 7);
            g.fill();
        }
    }
    fs(v) { return Math.round(14 * v.dpr); }
    label(t, x, y, k, col) { const g = this.g; g.font = `700 ${Math.round(5.4 * k)}px ${this.font}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineWidth = Math.max(2, k * 1.2); g.lineJoin = 'round'; g.strokeStyle = '#2b2433'; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); }
    person(p, X, Y, k) {
        const g = this.g, look = this.art.people[p.look % this.art.people.length], f = p.moving ? [1, 0, 2, 0][Math.floor(p.step) % 4] : 0, d = p.dir === 'l' ? 'r' : p.dir, sp = look[d + f], bob = p.moving && f === 0 ? 1 : 0;
        const px = X(p.x) - 5 * k, py = Y(p.y) - (13 + bob) * k;
        g.globalAlpha = p.dim ? .4 : 1;
        g.fillStyle = 'rgba(30,35,25,.3)';
        g.fillRect(X(p.x) - 4 * k, Y(p.y) - k, 8 * k, 2 * k);
        const tool = p.swing > 0 && p.tool ? this.art.icons[p.tool] : null, drawTool = () => { if (!tool)
            return; g.save(); const s = p.dir === 'l' ? -1 : 1; g.translate(X(p.x) + s * 5 * k, Y(p.y) - 5 * k); g.scale(s, 1); g.rotate(-1.2 + (1 - p.swing) * 2.4); g.drawImage(tool.c, -2 * k, -11 * k, 12 * k, 12 * k); g.restore(); };
        if (p.dir === 'u')
            drawTool();
        if (p.dir === 'l') {
            g.save();
            g.translate(px + 10 * k, py);
            g.scale(-1, 1);
            g.drawImage(sp.c, 0, 0, sp.w * k, sp.h * k);
            g.restore();
        }
        else
            g.drawImage(sp.c, px + (p.swing > 0 && !p.tool ? Math.round(Math.sin(p.swing * 9)) * k : 0), py, sp.w * k, sp.h * k);
        if (p.dir !== 'u')
            drawTool();
        if (!p.me)
            this.label(p.name, X(p.x), py - 2 * k, k, '#fff');
        g.globalAlpha = 1;
    }
    bubble(p, X, Y, k) {
        const g = this.g, py = Y(p.y) - 13 * k;
        g.font = `700 ${Math.round(5.4 * k)}px ${this.font}`;
        g.textAlign = 'center';
        g.textBaseline = 'alphabetic';
        const w = g.measureText(p.say).width / 2 + 4 * k, x = X(p.x), y = py - (p.me ? 13 : 20) * k;
        g.fillStyle = '#2b2433';
        g.fillRect(x - w - k, y - k, 2 * w + 2 * k, 11 * k);
        g.fillRect(x - 2 * k, y + 10 * k, 4 * k, 2 * k);
        g.fillStyle = '#fff7df';
        g.fillRect(x - w, y, 2 * w, 9 * k);
        g.fillRect(x - k, y + 9 * k, 2 * k, 2 * k);
        g.fillStyle = '#2b2433';
        g.fillText(p.say, x, y + 6.8 * k);
    }
    machine(s, m, X, Y, S, put, bf, spin, over) {
        const { g, art } = this, { sim } = s, k = S / 16, d = (0, data_1.defOf)(m), lv = (m.lv || 1) > 1 ? '@' + m.lv : '', px = X(m.x), py = Y(m.y), pw = sim.net.get(m.id) || 0;
        if (d.kind === 'bridge') {
            put(art.s.bridge, px, py);
            return;
        }
        if (data_1.BELTS.has(m.b)) {
            this.belt(s, m, X, Y, S, bf, over);
            return;
        }
        if (d.kind === 'shaft') {
            let mask = 0;
            for (let a = 0; a < 4; a++) {
                const n = sim.machineAt(m.x + sim_1.DX[a], m.y + sim_1.DY[a]);
                if (n && sim.isPower(n))
                    mask |= 1 << a;
            }
            put(art.s[`shaft${mask}_${pw && sim.netInfo.get(m.id).have ? spin & 1 : 0}`], px, py);
            return;
        }
        if (d.kind === 'pipe' || d.kind === 'rail') {
            let mask = 0;
            for (let a = 0; a < 4; a++) {
                const n = sim.machineAt(m.x + sim_1.DX[a], m.y + sim_1.DY[a]);
                if (n && (n.b === m.b || (d.kind === 'rail' ? n.b === 'station' : data_1.BUILDS[n.b].kind === 'steam')))
                    mask |= 1 << a;
            }
            const t = sim.map.terr[(0, map_1.at)(m.x, m.y)];
            if (d.kind === 'rail' && (t === data_1.T.water || t === data_1.T.shallow)) {
                g.fillStyle = '#2b2433';
                const up = mask & 5 && !(mask & 10);
                g.fillRect(px + (up ? k : 0), py + (up ? 0 : k), S - (up ? 2 * k : 0), S - (up ? 0 : 2 * k));
                g.fillStyle = '#6b4426';
                g.fillRect(px + (up ? 2 * k : 0), py + (up ? 0 : 2 * k), S - (up ? 4 * k : 0), S - (up ? 0 : 4 * k));
            }
            put(art.s[d.kind + mask], px, py);
            return;
        }
        if (d.kind === 'source' || d.kind === 'site') {
            if (d.kind === 'site' && !m.done) {
                g.drawImage(art.s.site.c, px, py, d.w * S, d.h * S);
                const need = Object.values(d.needs).reduce((a, b) => a + b, 0), v = (0, sim_1.total)(m.in) / need;
                over.push(() => this.bar(px + 6 * k, py + (d.h * 8 - 3) * k, (d.w * 16 - 12) * k, v, k));
                return;
            }
            put(art.s[(d.kind === 'site' ? 'bigwheel' : 'wheel') + (spin % 4) + lv], px, py);
            return;
        }
        if (d.kind === 'station')
            this.train(s, m, X, Y, k, put);
        const steam = d.kind === 'steam', go = steam ? !!m.on && (!d.power || sim.netInfo.get(m.id).use > 0) : false;
        const sprite = steam ? art.s[m.b + (go ? Math.floor(s.time * (m.b === 'pump' ? 4 : 9)) % 4 : 0) + lv] : d.kind === 'station' ? art.s['station' + m.r + lv] : d.kind === 'store' ? art.s['store' + lv] : m.b === 'kiln' ? art.s['kiln' + lv] : d.kind === 'burner' || d.kind === 'smelt' ? art.s[m.b + lv] : art.s[m.b + (pw && (!d.deep || sim.dry.has(m.id)) && (d.kind === 'bellows' || (0, sim_1.total)(m.out) < d.capOut) ? Math.floor(s.time * (2 + pw / 20) * (1 + ((m.lv || 1) - 1) * .5)) % 4 : 0) + lv];
        const busy = sim.busy(m), top = py + d.h * S - (sprite.h - (m.b === 'fire' ? 0 : 2)) * k;
        this.sorted.push({ y: m.y + d.h - .1, f: () => {
                put(sprite, px, top);
                if (m.b === 'kiln') {
                    if (busy) {
                        g.globalAlpha = .85 + .15 * Math.sin(s.time * 9);
                        put(art.s.glow, px + 10 * k, top + 25 * k);
                        g.globalAlpha = 1;
                        for (let i = 0; i < 3; i++) {
                            const t = (s.time * .5 + i / 3) % 1;
                            g.globalAlpha = .5 * (1 - t);
                            g.fillStyle = '#e9e6e0';
                            const r = Math.round(2 + t * 4) * k;
                            g.fillRect(px + Math.round(22 + Math.sin(t * 5 + i) * 2) * k, top - Math.round(t * 16) * k, r, r);
                            g.globalAlpha = 1;
                        }
                    }
                }
                if (m.b === 'pit' && busy) {
                    g.globalAlpha = .7 + .2 * Math.sin(s.time * 7);
                    g.fillStyle = '#e5502e';
                    g.fillRect(px + 13 * k, top + 26 * k, 6 * k, 3 * k);
                    for (let i = 0; i < 4; i++) {
                        const t = (s.time * .35 + i / 4) % 1;
                        g.globalAlpha = .55 * (1 - t);
                        g.fillStyle = '#cfc9c4';
                        const r = Math.round(3 + t * 5) * k;
                        g.fillRect(px + Math.round(13 + Math.sin(t * 4 + i) * 4) * k, top + Math.round(6 - t * 20) * k, r, r);
                    }
                    g.globalAlpha = 1;
                }
                const puff = (x, y, n, sp, big, col) => { for (let i = 0; i < n; i++) {
                    const t = (s.time * sp + i / n) % 1;
                    g.globalAlpha = .6 * (1 - t);
                    g.fillStyle = col;
                    const r = Math.round(3 + t * big) * k;
                    g.fillRect(px + Math.round(x + Math.sin(t * 4 + i) * 3 + t * 4) * k - (r >> 1), top + Math.round(y - t * 24) * k, r, r);
                } g.globalAlpha = 1; };
                if (go) {
                    if (m.b === 'pump')
                        puff(28, 4, 4, .5, 5, '#e9e6e0');
                    else
                        puff(8, 1, 6, .9, 7, '#d8d3d0');
                }
                if (m.b === 'workson') {
                    if (busy) {
                        puff(10, 1, 5, .5, 8, '#bdb6b4');
                        puff(22, 1, 5, .45, 8, '#bdb6b4');
                    }
                }
                else if (d.kind === 'smelt' && busy) {
                    const big = m.b === 'blaston', q = .8 + .2 * Math.sin(s.time * 13);
                    g.globalAlpha = q;
                    if (big)
                        g.drawImage(art.s.melt.c, px + 17 * k, top + 48 * k, 14 * k, 15 * k);
                    else
                        put(art.s.melt, px + 11 * k, top + 28 * k);
                    g.fillStyle = '#ffd75e';
                    g.fillRect(px + (big ? 15 : 10) * k, top + 2 * k, (big ? 18 : 12) * k, 2 * k);
                    for (let i = 0; i < 4; i++) {
                        const t = (s.time * .8 + i / 4) % 1;
                        g.globalAlpha = 1 - t;
                        g.fillStyle = i & 1 ? '#ffd75e' : '#f59a35';
                        g.fillRect(px + Math.round((big ? 23 : 15) + Math.sin(i * 9 + Math.floor(s.time * .8 + i / 4) * 5) * 6) * k, top - Math.round(t * 14) * k, 2 * k, 2 * k);
                    }
                    g.globalAlpha = 1;
                }
                if (m.b === 'fire' && (busy || m.fuel > 0))
                    put(art.s['flame' + (Math.floor(s.time * 7) & 1)], px + 3 * k, top + 3 * k);
            } });
        if (busy && !steam && d.kind !== 'station')
            over.push(() => { const v = d.kind === 'burner' ? m.p / d.time : m.p / ((d.kind === 'smelt' ? data_1.MELTS[m.r].time : d.time) * 100); this.bar(px + 3 * k, py + d.h * S + k, d.w * S - 6 * k, v, k); });
        // 困っている時の吹き出し
        let need = '';
        if (d.kind === 'maker')
            need = d.deep && !sim.dry.has(m.id) ? 'pipe' : !pw ? 'power' : (0, sim_1.total)(m.out) >= d.capOut ? (0, sim_1.itemOf)(m) : '';
        if (d.kind === 'bellows' && !pw)
            need = 'power';
        if (d.kind === 'smelt' && !busy && ((0, sim_1.total)(m.in) || (0, sim_1.total)(m.out))) {
            const c = data_1.MELTS[m.r], lack = Object.keys(c.cost).find(i => (m.in[i] || 0) < c.cost[i]);
            need = (0, sim_1.total)(m.out) + c.n > d.capOut ? c.to : lack || (d.power ? 'power' : 'wind');
        }
        if (m.b === 'pit' && !busy && (0, sim_1.total)(m.out))
            need = 'charcoal';
        if (d.kind === 'burner' && !d.self && m.in.clay && !busy)
            need = (0, sim_1.total)(m.out) >= d.capOut ? 'brick' : m.b === 'fire' ? 'twig' : 'log';
        if (d.kind === 'burner' && !d.self && !need && !busy && (0, sim_1.total)(m.out))
            need = 'brick';
        if (steam && !m.on)
            need = m.in.coal || m.p ? 'pipe' : 'coal';
        if (need)
            over.push(() => { const bx = px + (d.w * S) / 2 - 9 * k, by = top - 15 * k + Math.round(Math.sin(s.time * 4)) * k; g.fillStyle = '#2b2433'; g.fillRect(bx + k, by, 16 * k, 17 * k); g.fillRect(bx, by + k, 18 * k, 15 * k); g.fillRect(bx + 7 * k, by + 17 * k, 4 * k, 2 * k); g.fillStyle = need === 'power' || steam || (0, sim_1.total)(m.out) < d.capOut && need !== 'brick' ? '#ffd9c9' : '#fff7df'; g.fillRect(bx + k, by + k, 16 * k, 15 * k); put(art.icons[need], bx + 3 * k, by + 2 * k); });
    }
    // ベルトの仲間。向きのある物は、右向きの絵を回して描く
    belt(s, m, X, Y, S, bf, over) {
        const { g, art } = this, { sim } = s, k = S / 16, d = (0, data_1.defOf)(m), lv = (m.lv || 1) > 1 ? '@' + m.lv : '', px = X(m.x), py = Y(m.y), fr = lv ? Math.floor(s.time * 8 * m.lv) % 4 : bf;
        const turn = (n, a, flip = false, x = -8, y = -8) => { const sp = art.s[n]; g.save(); g.translate(px + S / 2, py + S / 2); g.rotate((a * Math.PI) / 2); if (flip)
            g.scale(1, -1); g.drawImage(sp.c, x * k, y * k, sp.w * k, sp.h * k); g.restore(); };
        const flat = m.b === 'belt' || m.b === 'under', out = m.b === 'under' && m.r === 'out';
        if (m.b === 'belt') {
            const back = (m.d + 2) % 4, feeds = (dir) => { const n = sim.machineAt(m.x + sim_1.DX[dir], m.y + sim_1.DY[dir]); return !!n && (n.b === 'outlet' ? n.r !== '' : n.b === 'under' && n.r === 'out' ? n.d === (dir + 2) % 4 : sim.flows(n, m, (dir + 2) % 4)); };
            const l = feeds((m.d + 3) % 4), r = feeds((m.d + 1) % 4), bend = !feeds(back) && l !== r;
            if (bend)
                turn('bend' + fr + lv, m.d - 1, r);
            else {
                turn('belt' + fr + lv, m.d - 1);
                if (l)
                    turn('join' + lv, m.d - 1);
                if (r)
                    turn('join' + lv, m.d - 1, true);
            }
        }
        else if (m.b === 'under')
            turn(out ? 'belt' + fr + lv : 'under' + lv, m.d - 1);
        else {
            const sp = art.s[m.b + lv];
            g.drawImage(sp.c, px, py, S, S);
        }
        if (m.it) {
            const it = m.it, t = Math.min(1, (Math.min(m.p, d.time) + (m.p < d.time ? s.alpha : 0)) / d.time), f = m.f ?? (m.d + 2) % 4, to = flat ? m.d : t < .5 ? -1 : sim.aim(m);
            over.unshift(() => { const a = t < .5 ? f : to, q = a < 0 || (m.b === 'outlet' && t < .5) ? 0 : t < .5 ? .5 - t : t - .5; g.drawImage(art.icons[it].c, Math.round(px + (8 - 6 + (a < 0 ? 0 : sim_1.DX[a]) * q * 16) * k), Math.round(py + (8 - 7 + (a < 0 ? 0 : sim_1.DY[a]) * q * 16) * k), 12 * k, 12 * k); });
        }
        if (m.b === 'under')
            over.push(() => { turn((out ? 'hoodout' : 'hoodin') + lv, m.d - 1); if (!sim.tun.has(m.id))
                this.label('!', px + S / 2, py - k, k, '#ff8d7d'); });
        if (m.b === 'sort' || m.b === 'outlet') {
            const ic = m.r && art.icons[m.r];
            if (!ic)
                over.push(() => this.label('?', px + S / 2, py + 11 * k, k, '#ffd75e'));
            else if (m.b === 'sort' || !m.it)
                g.drawImage(ic.c, px + 3 * k, py + 3 * k, 10 * k, 10 * k);
            if (m.b === 'sort' && ic)
                over.push(() => { g.fillStyle = '#2b2433'; g.fillRect(px + 9 * k, py - 3 * k, 9 * k, 9 * k); g.fillStyle = '#fff7df'; g.fillRect(px + 10 * k, py - 2 * k, 7 * k, 7 * k); g.drawImage(ic.c, px + 10 * k, py - 2 * k, 7 * k, 7 * k); });
        }
    }
    // 機関車と貨車。線路の道の上の、今の位置に描く。友だちの画面でも同じ位置になる
    train(s, m, X, Y, k, put) {
        const l = s.sim.lines.get(m.id);
        if (!l || m.r !== 'load')
            return;
        const { art } = this, d = (0, data_1.defOf)(m), n = l.path.length, long = n * 10, run = Math.min(long, m.p + (m.p < long && m.s ? s.alpha * d.speed : 0)), back = m.s === 2, pos = m.s === 0 ? 0 : back ? long - run : run;
        const spot = (q) => { q = Math.max(0, Math.min(n - 1, q / 10 - .5)); const i = Math.floor(q), f = q - i, a = l.path[i], b = l.path[Math.min(n - 1, i + 1)]; return [(a % map_1.W) * (1 - f) + (b % map_1.W) * f + .5, ((a / map_1.W) | 0) * (1 - f) + ((b / map_1.W) | 0) * f + .5]; };
        const load = Object.keys(m.c).find(i => m.c[i]), cars = Math.min(n - 1, 1 + (m.lv || 1));
        for (let c = cars; c >= 0; c--) {
            const at0 = pos + (back ? c : -c) * 11 + (back ? 0 : 0), q = Math.max(0, Math.min(long, at0)), [x, y] = spot(q), [x1, y1] = spot(q + (back ? -4 : 4)), [x2, y2] = spot(q - (back ? -4 : 4)), dx = x1 - x2, dy = y1 - y2, flat = Math.abs(dx) >= Math.abs(dy), left = flat && dx < 0;
            this.sorted.push({ y: y + .3, f: () => {
                    const g = this.g, sp = c ? art.s[flat ? 'wagonr' : 'wagond'] : art.s[flat ? 'locor' : dy > 0 ? 'locod' : 'locou'], px = X(x) - Math.round(sp.w / 2) * k, py = Y(y) + 7 * k - sp.h * k;
                    if (left) {
                        g.save();
                        g.translate(px + sp.w * k, py);
                        g.scale(-1, 1);
                        g.drawImage(sp.c, 0, 0, sp.w * k, sp.h * k);
                        g.restore();
                    }
                    else
                        put(sp, px, py);
                    if (c && load)
                        put(art.icons[load], X(x) - 6 * k, py - 4 * k);
                    if (!c && m.s)
                        for (let i = 0; i < 4; i++) {
                            const t = (s.time * .9 + i / 4) % 1;
                            g.globalAlpha = .55 * (1 - t);
                            g.fillStyle = '#e9e6e0';
                            const r = Math.round(2 + t * 6) * k;
                            g.fillRect(px + (flat ? (left ? 3 : 18) : 6) * k - Math.round(dx * t * 14) * k, py - Math.round(2 + t * 16) * k, r, r);
                        }
                    g.globalAlpha = 1;
                } });
        }
    }
    bar(x, y, w, v, k) { const g = this.g; g.fillStyle = '#2b2433'; g.fillRect(x, y, w, 4 * k); g.fillStyle = '#5a5263'; g.fillRect(x + k, y + k, w - 2 * k, 2 * k); g.fillStyle = '#ffd75e'; g.fillRect(x + k, y + k, Math.round(((w - 2 * k) / k) * Math.max(0, Math.min(1, v))) * k, 2 * k); }
    ghost(s, h, ox, oy, S, time) {
        const { g, art } = this, k = S / 16, d = data_1.BUILDS[h.b], v = s.view, cell = (x, y, c) => { g.fillStyle = c; g.fillRect(ox + x * S, oy + y * S, S, S); };
        // マス目
        g.fillStyle = 'rgba(255,255,255,.14)';
        for (let x = Math.floor(-ox / S); x <= (v.w - ox) / S; x++)
            g.fillRect(ox + x * S, 0, Math.max(1, k / 2), v.h);
        for (let y = Math.floor(-oy / S); y <= (v.h - oy) / S; y++)
            g.fillRect(0, oy + y * S, v.w, Math.max(1, k / 2));
        if (h.erase) {
            for (const id of h.erase) {
                const m = s.sim.byId.get(id);
                if (m)
                    s.sim.cells(m, (_, x, y) => cell(x, y, 'rgba(220,60,50,.5)'));
            }
            return;
        }
        if (!d)
            return;
        // 置ける地面を光らせる
        const want = d.on === 'rock' ? data_1.T.rock : d.on === 'clay' ? data_1.T.clay : d.on === 'water' ? data_1.T.water : d.on === 'ore' ? 99 : -1;
        if (want >= 0) {
            const a = .16 + .1 * Math.sin(time * 4);
            for (let y = Math.max(0, Math.floor(-oy / S)); y < Math.min(map_1.H, (v.h - oy) / S); y++)
                for (let x = Math.max(0, Math.floor(-ox / S)); x < Math.min(map_1.W, (v.w - ox) / S); x++)
                    if ((0, map_1.inMap)(x, y) && (want === 99 ? !!data_1.ORE[s.sim.map.terr[(0, map_1.at)(x, y)]] : s.sim.map.terr[(0, map_1.at)(x, y)] === want) && !s.sim.grid[(0, map_1.at)(x, y)])
                        cell(x, y, `rgba(255,240,150,${a})`);
        }
        if (data_1.LINE.has(h.b)) {
            // 地下を通る所は、点線で見せる
            if (h.b === 'belt' || h.b === 'under') {
                const p = h.path || [];
                for (let i = 0; i + 1 < p.length; i++)
                    if (p[i][2] >> 2 === 1) {
                        const [x, y] = p[i], [a, b] = p[i + 1], n = Math.abs(a - x) + Math.abs(b - y);
                        for (let q = 1; q < n; q++) {
                            const cx = x + (Math.sign(a - x) * q), cy = y + (Math.sign(b - y) * q);
                            cell(cx, cy, 'rgba(255,215,94,.22)');
                            g.fillStyle = '#ffd75e';
                            g.fillRect(ox + (cx + .5) * S - 3 * k, oy + (cy + .5) * S - 3 * k, 6 * k, 6 * k);
                            g.fillStyle = '#2b2433';
                            g.fillRect(ox + (cx + .5) * S - k, oy + (cy + .5) * S - k, 2 * k, 2 * k);
                        }
                    }
            }
            for (const [x, y, dir] of h.path || []) {
                const bad = h.bad.has((0, map_1.at)(x, y));
                g.globalAlpha = .8;
                if (h.b === 'belt' || h.b === 'under') {
                    const op = dir >> 2, lay = (n) => g.drawImage(art.s[n].c, -S / 2, -S / 2, S, S);
                    g.save();
                    g.translate(ox + (x + .5) * S, oy + (y + .5) * S);
                    if (op !== 4)
                        g.rotate((((dir & 3) - 1) * Math.PI) / 2);
                    if (op === 4)
                        lay('split');
                    else if (op === 1) {
                        lay('under');
                        lay('hoodin');
                    }
                    else {
                        lay('belt' + (Math.floor(time * 8) % 4));
                        if (op === 2)
                            lay('hoodout');
                    }
                    g.restore();
                }
                else if (h.b === 'bridge')
                    g.drawImage(art.s.bridge.c, ox + x * S, oy + y * S, S, S);
                else if (h.b === 'rail' || h.b === 'pipe') {
                    const on = new Set(h.path.map(p => (0, map_1.at)(p[0], p[1])));
                    let m = 0;
                    for (let a = 0; a < 4; a++) {
                        const nx = x + sim_1.DX[a], ny = y + sim_1.DY[a], n = s.sim.machineAt(nx, ny);
                        if (on.has((0, map_1.at)(nx, ny)) || (n && (n.b === h.b || (h.b === 'rail' ? n.b === 'station' : data_1.BUILDS[n.b].kind === 'steam'))))
                            m |= 1 << a;
                    }
                    g.drawImage(art.s[h.b + m].c, ox + x * S, oy + y * S, S, S);
                }
                else {
                    const on = new Set(h.path.map(p => (0, map_1.at)(p[0], p[1])));
                    let m = 0;
                    for (let a = 0; a < 4; a++) {
                        const nx = x + sim_1.DX[a], ny = y + sim_1.DY[a], n = s.sim.machineAt(nx, ny);
                        if (on.has((0, map_1.at)(nx, ny)) || (n && s.sim.isPower(n)))
                            m |= 1 << a;
                    }
                    g.drawImage(art.s[`shaft${m}_0`].c, ox + x * S, oy + y * S, S, S);
                }
                g.globalAlpha = 1;
                cell(x, y, bad ? 'rgba(230,60,50,.5)' : 'rgba(120,220,120,.28)');
            }
            return;
        }
        if (h.x < 0)
            return;
        const sp = d.kind === 'site' ? art.s.site : h.b === 'station' ? art.s['station' + (s.sim.w.m.reduce((q, m) => q + (m.b !== 'station' ? 0 : m.r === 'load' ? 1 : -1), 0) > 0 ? 'drop' : 'load')] : h.b === 'wheel' ? art.s.wheel0 : art.s[h.b] || art.s[h.b + '0'];
        for (let y = 0; y < d.h; y++)
            for (let x = 0; x < d.w; x++)
                cell(h.x + x, h.y + y, h.ok ? 'rgba(120,230,120,.45)' : 'rgba(230,60,50,.5)');
        g.globalAlpha = .75;
        if (d.kind === 'site')
            g.drawImage(sp.c, ox + h.x * S, oy + h.y * S, d.w * S, d.h * S);
        else
            g.drawImage(sp.c, ox + h.x * S, oy + (h.y + d.h) * S - (sp.h - (sp.h > d.h * 16 ? 2 : 0)) * k, sp.w * k, sp.h * k);
        g.globalAlpha = 1;
        g.strokeStyle = h.ok ? '#fff' : '#ff8d7d';
        g.lineWidth = 2 * v.dpr;
        g.strokeRect(ox + h.x * S, oy + h.y * S, d.w * S, d.h * S);
    }
    // 次に行く所の矢印。画面の外なら、端で向きを示す
    mark(m, X, Y, v, time, topCss) {
        const g = this.g, k = v.k, px = X(m.x), py = Y(m.y), pad = 30 * v.dpr, top = topCss * v.dpr, bot = 150 * v.dpr, bob = Math.round((Math.sin(time * 5) + 1) * 2) * k;
        const inside = px > pad && px < v.w - pad && py > top && py < v.h - bot, r = 5 * k;
        const tri = (a, x, y, z, far = false) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); if (far) {
            g.moveTo(0, z * 1.25);
            g.lineTo(-z * .85, -z * .75);
            g.lineTo(0, -z * .25);
            g.lineTo(z * .85, -z * .75);
        }
        else {
            g.moveTo(0, z);
            g.lineTo(-z * .9, -z * .6);
            g.lineTo(z * .9, -z * .6);
        } g.closePath(); g.lineWidth = 2.5 * k; g.lineJoin = 'round'; g.strokeStyle = '#2b2433'; g.stroke(); g.fillStyle = '#ffd75e'; g.fill(); g.restore(); };
        if (inside) {
            tri(0, px, py - (m.big ? 30 : 16) * k - bob, r);
            return;
        }
        const cx = v.w / 2, cy = (top + v.h - bot) / 2, a = Math.atan2(py - cy, px - cx), sx = (v.w / 2 - pad) / Math.abs(Math.cos(a) || 1e-6), sy = ((v.h - bot - top) / 2) / Math.abs(Math.sin(a) || 1e-6), q = Math.min(sx, sy) - bob;
        tri(a - Math.PI / 2, cx + Math.cos(a) * q, cy + Math.sin(a) * q, r * 1.6, true);
    }
}
exports.Renderer = Renderer;

},
"app/party.js"(require,exports){"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.newRoom = exports.Party = void 0;
// 友だちと遊ぶ係。親を1人に決め、親が操作に順番を付けて配る。全員が同じ計算をする
const map_1 = require("core/map.js");
const cmd_1 = require("core/cmd.js");
const config_1 = require("core/config.js");
const chat_1 = require("app/chat.js");
const net_1 = require("app/net.js");
const save_1 = require("app/save.js");
const LOST_MS = 3500;
class Party {
    constructor(s, name, has, on) {
        this.s = s;
        this.name = name;
        this.has = has;
        this.on = on;
        this.role = 'seek';
        this.host = 0;
        this.hi = new Map();
        this.mates = new Map();
        this.synced = new Set();
        this.fresh = new Set();
        this.frames = [];
        this.full = false;
        this.signal = 'wait';
        this.since = Date.now();
        this.nextTry = 0;
        this.errors = 0;
        this.asked = false;
        this.hidden = false;
        this.wantWorld = 0;
        this.led = false;
        this.seeking = 0;
        this.odd = new Map(); // 計算の決まりが違う版の人。同じ世界は進めない
        this.chat = new chat_1.ChatLog();
        this.lock = new net_1.Lock(s.id);
        let kept = null;
        const key = `${save_1.NS}.slot-${s.id}`;
        try {
            kept = JSON.parse(sessionStorage.getItem(key) || 'null');
        }
        catch { /* なし */ }
        this.net = new net_1.Net(s.id, { open: x => this.opened(x), close: x => this.gone(x), msg: (x, m) => this.msg(x, m), change: () => this.on.status(), signal: v => { if (v === 'full')
                this.full = true; if (v === 'open')
                this.signal = 'ok'; if (v === 'fail')
                this.signal = 'bad'; this.on.status(); } }, { get: () => kept, set: v => { try {
                sessionStorage.setItem(key, JSON.stringify(v));
            }
            catch { /* 書けない */ } } });
        s.party = this;
        s.paused = true;
        this.seeking = Date.now();
        this.net.open();
        this.timer = setInterval(() => this.tick(), 250);
    }
    get status() {
        if (this.full)
            return 'この世界は4人でいっぱいです';
        if (this.role !== 'seek')
            return '';
        if (this.newer)
            return '新しい版が出ています。開き直すと、友だちと遊べます';
        if (this.odd.size)
            return '友だちの画面が前の版のままです。友だちが画面を開き直すと、一緒に遊べます';
        if (this.signal === 'bad' || this.errors > 2)
            return 'ネットにつながりません。通信を確かめています';
        if (this.net.anyFail && !this.has)
            return '友だちのスマホと直接つながりませんでした';
        if (this.net.joining)
            return '友だちとつないでいます';
        if (!this.has && Date.now() - this.seeking > 9000)
            return '今は誰も遊んでいません。友だちが開いている時に入れます';
        return 'つないでいます';
    }
    get newer() { return [...this.odd.values()].some(v => v > config_1.RULES); }
    get count() { return 1 + [...this.mates.values()].filter(m => this.net.alive(m.slot)).length; }
    // ---- 親を決める ----
    tick() {
        const now = Date.now();
        if (this.hidden)
            return;
        if (this.role === 'guest' && !this.net.alive(this.host) && now - (this.net.peers.get(this.host)?.last || 0) > LOST_MS)
            this.seek(this.net.slot * 200);
        if (this.role === 'seek' && now >= this.nextTry)
            this.claim();
        if (this.role === 'host' && this.lock.lost && now >= this.nextTry)
            this.claim();
        if (this.role === 'guest' && this.lock.held)
            this.lock.release();
        this.on.status();
    }
    seek(wait = 0) { if (this.role !== 'seek')
        this.seeking = Date.now(); this.role = 'seek'; this.host = 0; this.frames = []; this.synced.clear(); this.fresh.clear(); this.s.paused = true; this.nextTry = Date.now() + wait; this.on.status(); }
    claim() {
        if (this.lock.trying || !this.has || this.full)
            return;
        this.nextTry = Date.now() + 2500;
        this.lock.claim(r => {
            if (this.hidden) {
                this.lock.release();
                return;
            }
            if (r === 'error') {
                this.errors++;
                this.on.status();
                return;
            }
            this.errors = 0;
            if (r === 'got') {
                if (this.role === 'seek')
                    this.lead();
                return;
            }
            // ほかの人が親。直接つながっていれば、世界をもらう
            if (this.role === 'seek')
                this.hello();
        });
    }
    lead() {
        let e = this.s.epoch;
        for (const h of this.hi.values())
            e = Math.max(e, h.e);
        this.s.epoch = e + 1;
        this.role = 'host';
        this.host = this.net.slot;
        this.frames = [];
        this.synced.clear();
        this.fresh.clear();
        const first = !this.led;
        this.led = true;
        this.s.paused = false;
        this.on.lead(first);
        for (const [slot] of this.hi)
            if (this.net.alive(slot)) {
                this.net.send(slot, { t: 'lead', e: this.s.epoch });
                this.welcome(slot);
            }
        this.on.status();
    }
    // ネットにつながらない時に、自分で選んで1人で開く
    alone() { this.lead(); }
    // ---- 出入り ----
    hello(slot) { const m = { t: 'hi', v: config_1.RULES, pid: this.s.me, name: this.name, host: this.role === 'host', lock: this.lock.held, e: this.s.epoch, play: this.has ? this.s.sim.w.play : 0, has: this.has }; if (slot)
        this.net.send(slot, m);
    else
        for (const p of this.net.peers.values())
            if (!this.odd.has(p.slot))
                this.net.send(p.slot, m); }
    rename(n) { this.name = n; this.hello(); }
    opened(slot) { this.odd.delete(slot); this.synced.delete(slot); this.hello(slot); }
    gone(slot) { this.odd.delete(slot); this.synced.delete(slot); this.fresh.delete(slot); if (slot === this.host && this.role === 'guest')
        this.seek(this.net.slot * 200); }
    welcome(slot) { const h = this.hi.get(slot); if (!h)
        return; this.s.queue.push({ k: 'join', p: h.pid, name: h.name }); this.fresh.add(slot); }
    // 親が前のセーブに戻した時。全員に配り直す
    restart() { this.s.epoch++; this.synced.clear(); this.fresh.clear(); this.welcome0(); }
    welcome0() { if (!this.s.sim.w.players[this.s.me])
        this.s.queue.push({ k: 'join', p: this.s.me, name: this.name }); for (const [slot] of this.hi)
        if (this.net.alive(slot)) {
            this.net.send(slot, { t: 'lead', e: this.s.epoch });
            this.welcome(slot);
        } }
    // 親が1回進めるたびに呼ばれる
    stepped(c) {
        const w = this.s.sim.w, f = { t: 'f', e: this.s.epoch, n: w.tick, c };
        if (w.tick % 100 === 0)
            f.h = this.s.sim.sum();
        for (const slot of this.synced)
            this.net.send(slot, f);
        if (this.fresh.size) {
            const m = { t: 'snap', e: this.s.epoch, w };
            for (const slot of this.fresh) {
                this.net.send(slot, m);
                if (this.chat.lines.length)
                    this.net.send(slot, { t: 'log', l: this.chat.lines.slice(-30).map(chat_1.wire) });
                this.synced.add(slot);
            }
            this.fresh.clear();
        }
    }
    // 参加者が、届いた順番どおりに進める
    follow(dt) {
        const s = this.s, q = this.frames;
        s.acc += dt * 10 * (q.length > 4 ? 1.6 : 1);
        if (q.length > 30)
            s.acc = q.length;
        while (s.acc >= 1 && q.length) {
            s.acc -= 1;
            const f = q.shift();
            s.sim.step(f.c);
            if (f.h !== undefined && f.h !== s.sim.sum() && !this.asked) {
                this.asked = true;
                this.net.send(this.host, { t: 'resync' });
            }
        }
        s.acc = Math.min(1, s.acc);
        return s.acc;
    }
    send(c) { if (this.role === 'guest')
        this.net.send(this.host, { t: 'c', c });
    else if (this.role === 'host')
        this.s.queue.push(c); }
    msg(slot, m) {
        const s = this.s;
        if (this.odd.has(slot) && m.t !== 'hi')
            return;
        switch (m.t) {
            case 'hi': {
                const v = Number(m.v) || 1;
                if (v !== config_1.RULES) {
                    const seen = this.odd.has(slot);
                    this.odd.set(slot, v);
                    this.hi.delete(slot);
                    this.mates.delete(slot);
                    this.synced.delete(slot);
                    this.fresh.delete(slot);
                    if (!seen && this.role !== 'seek')
                        this.on.toast(v > config_1.RULES ? '新しい版が出ています。設定の「開き直す」を押すと、友だちが入れます' : `${String(m.name || '').slice(0, 8) || '友だち'}さんの画面は前の版です。開き直すように伝えてください`);
                    this.on.status();
                    return;
                }
                this.odd.delete(slot);
                const h = { pid: String(m.pid).slice(0, 16), name: String(m.name || '').slice(0, 8) || '名なし', host: !!m.host, lock: !!m.lock, e: Number(m.e) || 0, play: Number(m.play) || 0, has: !!m.has }, was = this.hi.get(slot);
                this.hi.set(slot, h);
                if (!was || was.pid !== h.pid) {
                    this.mates.delete(slot);
                    this.on.toast(`${h.name}さんが来ました`);
                }
                const mate = this.mates.get(slot);
                if (mate)
                    mate.name = h.name;
                if (this.role === 'host') {
                    if (h.host) {
                        const win = this.lock.held !== h.lock ? this.lock.held : this.net.slot < slot;
                        if (win)
                            this.hello(slot);
                        else {
                            s.backup();
                            this.lock.release();
                            this.seek(1500);
                            this.hello(slot);
                        }
                        return;
                    }
                    // 相手の世界の方が1分以上進んでいたら、そちらに合わせる。今の世界は控えに残す
                    if (h.has && h.play > s.sim.w.play + 600 && !this.wantWorld) {
                        this.wantWorld = slot;
                        this.net.send(slot, { t: 'give' });
                        setTimeout(() => { if (this.wantWorld === slot) {
                            this.wantWorld = 0;
                            this.welcome(slot);
                        } }, 8000);
                        return;
                    }
                    this.welcome(slot);
                }
                else if (h.host && this.role === 'seek')
                    this.hello(slot);
                this.on.status();
                return;
            }
            case 'lead':
                if (this.role === 'host') {
                    this.hello(slot);
                    return;
                }
                if (m.e >= s.epoch) {
                    this.host = slot;
                    this.frames = [];
                }
                return;
            case 'give':
                this.net.send(slot, { t: 'world', w: s.sim.w, at: s.savedAt, pid: s.me });
                return;
            case 'world': {
                if (this.role !== 'host' || this.wantWorld !== slot || !(0, cmd_1.okWorld)(m.w))
                    return;
                this.wantWorld = 0;
                s.backup();
                this.on.adopt(m.w, 'newer');
                s.epoch++;
                const at = Number(m.at) || 0;
                if (at > 0)
                    s.catchUp(at);
                this.synced.clear();
                for (const [x] of this.hi)
                    if (this.net.alive(x))
                        this.welcome(x);
                return;
            }
            case 'snap': {
                if (this.role === 'host' || !(0, cmd_1.okWorld)(m.w) || typeof m.e !== 'number' || m.e < s.epoch && this.role === 'guest')
                    return;
                const first = this.role !== 'guest';
                const w = m.w;
                if (first && this.has && s.sim.w.play > w.play)
                    s.backup();
                this.role = 'guest';
                this.host = slot;
                this.frames = [];
                this.asked = false;
                s.epoch = m.e;
                this.on.adopt(w, this.has ? 'sync' : 'join');
                this.has = true;
                s.paused = false;
                s.acc = 0;
                this.lock.release();
                this.on.status();
                for (const l of this.chat.lines.filter(l => l.by === s.me && Date.now() - l.at < 300000).slice(-5))
                    this.net.send(slot, { t: 'say', ...(0, chat_1.wire)(l) });
                return; // 切れている間に書いた分
            }
            case 'f': {
                if (this.role !== 'guest' || slot !== this.host || m.e !== s.epoch || !Array.isArray(m.c))
                    return;
                const want = s.sim.w.tick + this.frames.length + 1, n = m.n;
                if (n < want)
                    return;
                if (n > want) {
                    if (!this.asked) {
                        this.asked = true;
                        this.net.send(slot, { t: 'resync' });
                    }
                    return;
                }
                this.frames.push({ n, c: m.c, h: m.h });
                return;
            }
            case 'c': {
                const h = this.hi.get(slot);
                if (this.role !== 'host' || !h || !this.synced.has(slot))
                    return;
                const c = (0, cmd_1.clean)(m.c, h.pid);
                if (c)
                    s.queue.push(c);
                return;
            }
            case 'say': { // 親は、直接つながっていない人にも配る。ほかの人のふりはできない
                const h = this.hi.get(slot), l = (0, chat_1.parse)(m);
                if (!h || !l || l.by === s.me || (l.by !== h.pid && (slot !== this.host || this.role !== 'guest')))
                    return;
                if (l.by === h.pid)
                    l.name = h.name;
                if (!this.chat.hear(l))
                    return;
                if (this.role === 'host')
                    for (const x of this.synced)
                        if (x !== slot)
                            this.net.send(x, { t: 'say', ...(0, chat_1.wire)(l) });
                this.on.chat(l, false);
                return;
            }
            case 'log':
                if (this.role !== 'guest' || slot !== this.host || !Array.isArray(m.l))
                    return;
                for (const q of m.l.slice(-30)) {
                    const l = q && typeof q === 'object' ? (0, chat_1.parse)(q) : null;
                    if (l && !this.chat.has(l.id)) {
                        this.chat.put(l);
                        this.on.chat(l, true);
                    }
                }
                return;
            case 'resync':
                if (this.role === 'host') {
                    this.synced.delete(slot);
                    this.fresh.add(slot);
                }
                return;
            case 'bye':
            case 'hide':
                if (slot === this.host && this.role === 'guest') {
                    this.host = 0;
                    if (typeof m.key === 'string')
                        this.lock.key(m.key);
                    this.seek(typeof m.key === 'string' ? 0 : 1500 + this.net.slot * 200);
                }
                this.synced.delete(slot);
                return;
            case 'p': {
                const h = this.hi.get(slot), x = Number(m.x), y = Number(m.y);
                if (!h || !(x >= 0 && x <= map_1.W && y >= 0 && y <= map_1.H))
                    return;
                const o = this.mates.get(slot);
                const dir = 'udlr'.includes(String(m.d)) ? String(m.d) : 'd';
                const n = o || { slot, pid: h.pid, name: h.name, x, y, tx: x, ty: y, dir, moving: false, step: 0, swing: 0, seen: 0 };
                Object.assign(n, { tx: x, ty: y, dir, moving: !!m.m, tool: m.o === 'axe' || m.o === 'hammer' || m.o === 'pick' ? m.o : undefined, seen: Date.now() });
                if (m.s)
                    n.swing = 1;
                if (Math.hypot(n.x - x, n.y - y) > 4) {
                    n.x = x;
                    n.y = y;
                }
                this.mates.set(slot, n);
                return;
            }
        }
    }
    say(text) { const l = this.chat.write(this.s.me, this.name, text); if (typeof l === 'object')
        for (const p of this.net.peers.values())
            if (!this.odd.has(p.slot))
                this.net.send(p.slot, { t: 'say', ...(0, chat_1.wire)(l) }); return l; }
    glide(dt) { for (const m of this.mates.values()) {
        const q = 1 - Math.pow(.0005, dt);
        m.x += (m.tx - m.x) * q;
        m.y += (m.ty - m.y) * q;
        m.swing = Math.max(0, m.swing - dt * 3.2);
        if (m.moving)
            m.step += dt * 7;
    } }
    // ---- 画面を離れる、戻る ----
    // 親の権利は、つながっている人のうち1人だけに手渡す。離れる知らせが紹介役に届かなくても、すぐ引きつげる
    goodbye() { if (this.role !== 'host')
        return; const next = [...this.synced].filter(x => this.net.alive(x)).sort()[0], key = this.lock.held ? this.lock.pass : undefined; for (const x of this.synced)
        this.net.send(x, { t: 'bye', e: this.s.epoch, key: x === next ? key : undefined }); this.lock.release(); }
    leave() { if (this.hidden)
        return; this.hidden = true; this.goodbye(); this.net.all({ t: 'hide' }); this.seek(); }
    back(away) { if (!this.hidden)
        return; this.hidden = false; this.seeking = Date.now(); this.net.resume(away); this.nextTry = Date.now() + 300; setTimeout(() => { if (!this.hidden && this.role === 'seek')
        this.hello(); }, 1100); }
    stop() { this.goodbye(); this.hidden = true; clearInterval(this.timer); this.lock.release(); setTimeout(() => this.net.stop(), 200); this.s.party = null; }
}
exports.Party = Party;
const newRoom = () => (0, save_1.rid)(16);
exports.newRoom = newRoom;

},
"core/cmd.js"(require,exports){"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.okWorld = void 0;
exports.clean = clean;
// 友だちから届いた操作の形を確かめる。おかしな物は捨てる
const data_1 = require("core/data.js");
const int = (v, lo = -9999, hi = 1e6) => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
function clean(c, p) {
    if (!c || typeof c !== 'object')
        return null;
    const o = c;
    switch (o.k) {
        case 'pos': return int(o.x) && int(o.y) ? { k: 'pos', p, x: o.x, y: o.y } : null;
        case 'hit': return int(o.i, 0) ? { k: 'hit', p, i: o.i } : null;
        case 'craft': return own(data_1.RECIPES, o.r) && int(o.n, 1) ? { k: 'craft', p, r: o.r, n: o.n } : null;
        case 'build': return own(data_1.BUILDS, o.b) && int(o.x) && int(o.y) ? { k: 'build', p, b: o.b, x: o.x, y: o.y } : null;
        case 'line': return own(data_1.BUILDS, o.b) && Array.isArray(o.t) && o.t.length <= 200 && o.t.every(q => Array.isArray(q) && q.length === 3 && q.every(v => int(v))) ? { k: 'line', p, b: o.b, t: o.t } : null;
        case 'remove': return Array.isArray(o.ids) && o.ids.length <= 500 && o.ids.every(v => int(v, 0)) ? { k: 'remove', p, ids: o.ids } : null;
        case 'up': return int(o.id, 0) && int(o.lv, 2, 9) ? { k: 'up', p, id: o.id, lv: o.lv } : null;
        case 'pump': return int(o.id, 0) ? { k: 'pump', p, id: o.id } : null;
        case 'set': return int(o.id, 0) && (own(data_1.MELTS, o.r) || own(data_1.ITEMS, o.r) || o.r === 'load' || o.r === 'drop' || o.r === 'none') ? { k: 'set', p, id: o.id, r: o.r } : null;
        case 'put':
        case 'take': return own(data_1.ITEMS, o.item) && int(o.id, 0) && int(o.n, 1) ? { k: o.k, p, id: o.id, item: o.item, n: o.n } : null;
        case 'join': return typeof o.name === 'string' ? { k: 'join', p, name: o.name.slice(0, 8) } : null;
    }
    return null;
}
const okWorld = (w) => { const o = w; return !!o && o.v === 2 && typeof o.seed === 'number' && typeof o.tick === 'number' && Array.isArray(o.m) && o.m.every((m) => m && own(data_1.BUILDS, m.b) && (m.rt === undefined || (!!m.rt && typeof m.rt === 'object' && Object.entries(m.rt).every(([i, n]) => own(data_1.ITEMS, i) && int(n, 0, 3)))) && (m.lv === undefined || int(m.lv, 1, 9)) && (data_1.BUILDS[m.b].kind !== 'smelt' || own(data_1.MELTS, m.r)) && (m.b !== 'station' || m.r === 'load' || m.r === 'drop') && (m.b !== 'under' || m.r === 'in' || m.r === 'out') && ((m.b !== 'sort' && m.b !== 'outlet') || m.r === '' || own(data_1.ITEMS, m.r))) && !!o.players && !!o.objs && !!o.stats; };
exports.okWorld = okWorld;

},
"app/net.js"(require,exports){"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Lock = exports.Net = exports.SLOTS = void 0;
// スマホ同士の直接通信。つながるか試すページで確かめた作りを、ゲーム用に直した物。
// 紹介役(PeerServer)には接続の相談だけを送る。ゲームの中身は通らない
const config_1 = require("core/config.js");
const save_1 = require("app/save.js");
exports.SLOTS = 4;
const FAIL_MS = 20000, SILENT_MS = 3000, RETRY_MS = 8000, MAX_RETRY = 8, GLARE_MS = 2000, CHECK_MS = 1000, CHUNK = 12000;
const SIGNAL = 'wss://0.peerjs.com/peerjs?key=peerjs&version=1.5.5';
const ICE = { iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }] };
const quiet = (ws) => { if (!ws)
    return; ws.onclose = ws.onmessage = ws.onopen = ws.onerror = null; try {
    ws.close();
}
catch { /* もう閉じている */ } };
class Net {
    constructor(room, on, keep) {
        this.room = room;
        this.on = on;
        this.keep = keep;
        this.peers = new Map();
        this.slot = 1;
        this.token = (0, save_1.rid)(16);
        this.ready = false;
        this.closed = false;
        this.fails = 0;
        this.ws = null;
        this.queue = [];
        this.beat = 0;
        this.mid = 0;
        const s = keep.get();
        if (s) {
            this.slot = s.slot;
            this.token = s.token;
        }
        this.timer = setInterval(() => this.watch(), 500);
    }
    id(slot) { return `${config_1.KEY}-${this.room}-${slot}`; }
    // ---- 紹介役 ----
    open() {
        if (this.closed)
            return;
        clearTimeout(this.wsTimer);
        quiet(this.ws);
        this.ready = false;
        const ws = this.ws = new WebSocket(`${SIGNAL}&id=${this.id(this.slot)}&token=${this.token}`);
        this.wsTimer = setTimeout(() => { if (ws === this.ws && !this.ready)
            this.lost(); }, 10000);
        ws.onmessage = e => { if (ws !== this.ws)
            return; let m; try {
            m = JSON.parse(e.data);
        }
        catch {
            return;
        } this.signal(m); };
        ws.onclose = () => { if (ws === this.ws)
            this.lost(); };
    }
    lost() { if (this.closed)
        return; clearTimeout(this.wsTimer); const was = this.ready; this.ready = false; quiet(this.ws); this.ws = null; this.fails++; if (!was)
        this.on.signal(this.fails > 2 ? 'fail' : 'retry'); this.wsTimer = setTimeout(() => this.open(), Math.min(1000 * 2 ** this.fails, 15000)); }
    signal(m) {
        if (m.type === 'OPEN') {
            clearTimeout(this.wsTimer);
            this.ready = true;
            this.fails = 0;
            this.keep.set({ slot: this.slot, token: this.token });
            this.on.signal('open');
            this.queue.splice(0).forEach(x => this.raw(x));
            for (let s = 1; s <= exports.SLOTS; s++)
                if (s !== this.slot && !this.alive(s) && !this.checking(s))
                    this.ask(s);
            return;
        }
        if (m.type === 'ID-TAKEN') {
            clearTimeout(this.wsTimer);
            quiet(this.ws);
            this.ws = null;
            if (this.slot >= exports.SLOTS) {
                this.closed = true;
                this.on.signal('full');
                return;
            }
            this.slot++;
            this.token = (0, save_1.rid)(16);
            this.open();
            return;
        }
        if (m.type === 'ERROR' || m.type === 'INVALID-KEY') {
            this.lost();
            return;
        }
        const pre = `${config_1.KEY}-${this.room}-`;
        if (!m.src || !m.src.startsWith(pre))
            return;
        const slot = +m.src.slice(pre.length);
        if (!(slot >= 1 && slot <= exports.SLOTS) || slot === this.slot)
            return;
        const p = this.peers.get(slot), d = m.payload;
        if (m.type === 'EXPIRE') {
            if (p && !p.connected && !p.hasRemote)
                this.drop(p);
            return;
        }
        if (!d)
            return;
        if (m.type === 'OFFER' && d.sdp && d.connectionId) {
            if (p && this.waiting(p, GLARE_MS) && this.slot > slot)
                return;
            if (p)
                p.away = false;
            void this.answer(slot, d.connectionId, d.sdp);
            return;
        }
        if (!p || p.cid !== d.connectionId || !p.pc)
            return;
        if (m.type === 'ANSWER' && d.sdp)
            this.remote(p, d.sdp).catch(() => this.fail(p));
        if (m.type === 'CANDIDATE' && d.candidate) {
            if (p.hasRemote)
                p.pc.addIceCandidate(d.candidate).catch(() => { });
            else
                p.ice.push(d.candidate);
        }
    }
    raw(o) { if (this.ready && this.ws.readyState === 1)
        this.ws.send(JSON.stringify(o));
    else if (this.queue.length < 100)
        this.queue.push(o); }
    tell(slot, type, payload) { this.raw({ type, dst: this.id(slot), payload }); }
    // ---- 相手ごと ----
    peer(slot) { let p = this.peers.get(slot); if (!p) {
        p = { slot, state: 'wait', connected: false, last: 0, silent: false, away: false, cid: null, mine: false, hasRemote: false, ice: [], began: 0, asked: 0, retry: 0, hideAt: 0, parts: new Map(), wait: 0 };
        this.peers.set(slot, p);
    } return p; }
    alive(slot) { const p = this.peers.get(slot); return !!p && p.state === 'open' && Date.now() - p.last < SILENT_MS; }
    waiting(p, ms = RETRY_MS) { return p.mine && !p.hasRemote && Date.now() - p.began < ms; }
    checking(slot) { const p = this.peers.get(slot); return !!p && p.state === 'open' && !!p.wait && Date.now() - p.wait < CHECK_MS; }
    // 紹介役に接続できていて、つながる途中の相手がいるか
    get joining() { for (const p of this.peers.values())
        if (p.state === 'connecting' || p.state === 'back')
            return true; return false; }
    get anyFail() { for (const p of this.peers.values())
        if (p.state === 'fail')
            return true; return false; }
    shut(p) { if (p.pc) {
        p.pc.onicecandidate = p.pc.ondatachannel = null;
        for (const d of [p.r, p.u])
            if (d)
                d.onmessage = d.onopen = null;
        try {
            p.pc.close();
        }
        catch { /* 済み */ }
    } p.r = p.u = undefined; p.parts.clear(); }
    drop(p) { p.cid = null; this.shut(p); this.peers.delete(p.slot); this.on.change(); }
    make(slot, cid) {
        const p = this.peer(slot);
        this.shut(p);
        if (p.state === 'open')
            this.on.close(slot);
        Object.assign(p, { cid, ice: [], hasRemote: false, state: p.connected ? 'back' : 'connecting', began: Date.now() });
        const pc = p.pc = new RTCPeerConnection(ICE);
        pc.onicecandidate = e => { if (e.candidate)
            this.tell(slot, 'CANDIDATE', { candidate: e.candidate.toJSON ? e.candidate.toJSON() : e.candidate, type: 'data', connectionId: cid }); };
        this.on.change();
        return p;
    }
    async offer(slot) {
        const cid = 'dc_' + (0, save_1.rid)(12), p = this.make(slot, cid);
        p.mine = true;
        this.wire(p, p.pc.createDataChannel('r', { ordered: true }));
        this.wire(p, p.pc.createDataChannel('u', { ordered: false, maxRetransmits: 0 }));
        try {
            const o = await p.pc.createOffer();
            await p.pc.setLocalDescription(o);
            if (p.cid === cid)
                this.tell(slot, 'OFFER', { sdp: { type: o.type, sdp: o.sdp }, type: 'data', connectionId: cid, label: cid, reliable: true, serialization: 'json' });
        }
        catch {
            if (p.cid === cid)
                this.fail(p);
        }
    }
    async answer(slot, cid, sdp) {
        const p = this.make(slot, cid);
        p.mine = false;
        p.pc.ondatachannel = e => this.wire(p, e.channel);
        try {
            await this.remote(p, sdp);
            if (p.cid !== cid)
                return;
            const a = await p.pc.createAnswer();
            await p.pc.setLocalDescription(a);
            if (p.cid === cid)
                this.tell(slot, 'ANSWER', { sdp: { type: a.type, sdp: a.sdp }, type: 'data', connectionId: cid });
        }
        catch {
            if (p.cid === cid)
                this.fail(p);
        }
    }
    async remote(p, sdp) { const pc = p.pc; await pc.setRemoteDescription(sdp); if (p.pc !== pc)
        return; p.hasRemote = true; p.ice.splice(0).forEach(c => pc.addIceCandidate(c).catch(() => { })); }
    wire(p, dc) {
        const cid = p.cid;
        if (dc.label === 'u')
            p.u = dc;
        else
            p.r = dc;
        const up = () => { if (p.cid !== cid || p.state === 'open' || p.r?.readyState !== 'open' || p.u?.readyState !== 'open')
            return; Object.assign(p, { state: 'open', connected: true, retry: 0, last: Date.now(), silent: false, away: false, asked: 0 }); this.on.open(p.slot); this.on.change(); };
        dc.onopen = up;
        if (dc.readyState === 'open')
            up();
        dc.onmessage = e => { if (p.cid !== cid)
            return; up(); let m; try {
            m = JSON.parse(e.data);
        }
        catch {
            return;
        } this.take(p, m); };
    }
    take(p, m) {
        const now = Date.now();
        p.last = now;
        p.wait = 0;
        if (p.silent) {
            p.silent = false;
            this.on.change();
        }
        if (m.t !== 'hide' && now - p.hideAt > 1500)
            p.away = false;
        if (m.t === 'ping') {
            this.fast(p.slot, { t: 'pong', at: m.at });
            return;
        }
        if (m.t === 'pong') {
            p.rtt = Math.max(0, now - m.at);
            return;
        }
        if (m.t === 'hide') {
            p.away = true;
            p.hideAt = now;
            this.on.change();
            this.on.msg(p.slot, m);
            return;
        }
        // 長い物は分けて届く。全部そろったら1つに戻す
        if (m.t === '#') {
            const id = m.id, a = p.parts.get(id) || [];
            a[m.i] = String(m.s);
            p.parts.set(id, a);
            if (p.parts.size > 4)
                p.parts.delete([...p.parts.keys()][0]);
            if (Object.keys(a).length === m.n) {
                p.parts.delete(id);
                let x;
                try {
                    x = JSON.parse(a.join(''));
                }
                catch {
                    return;
                }
                this.on.msg(p.slot, x);
            }
            return;
        }
        this.on.msg(p.slot, m);
    }
    // 必ず順番どおり届ける
    send(slot, m) {
        const p = this.peers.get(slot);
        if (!p || p.r?.readyState !== 'open')
            return;
        const s = JSON.stringify(m);
        try {
            if (s.length <= CHUNK) {
                p.r.send(s);
                return;
            }
            const id = ++this.mid, n = Math.ceil(s.length / CHUNK);
            for (let i = 0; i < n; i++)
                p.r.send(JSON.stringify({ t: '#', id, i, n, s: s.slice(i * CHUNK, (i + 1) * CHUNK) }));
        }
        catch { /* 切れた直後 */ }
    }
    all(m) { for (const p of this.peers.values())
        if (p.state === 'open')
            this.send(p.slot, m); }
    // 届かなくてもよい、新しさが大事な物
    fast(slot, m) { const p = this.peers.get(slot); if (p?.u?.readyState === 'open' && p.u.bufferedAmount < 65536)
        try {
            p.u.send(JSON.stringify(m));
        }
        catch { /* 切れた直後 */ } }
    fastAll(m) { for (const p of this.peers.values())
        if (p.state === 'open')
            this.fast(p.slot, m); }
    fail(p) { p.state = 'fail'; this.on.close(p.slot); this.on.change(); }
    ask(slot) { const p = this.peer(slot); if (this.waiting(p))
        return; p.asked = Date.now(); void this.offer(slot); }
    retryAll() { for (const p of [...this.peers.values()])
        if (p.state === 'fail') {
            p.retry = 0;
            p.connected = false;
            this.ask(p.slot);
        } }
    watch() {
        const now = Date.now();
        if (this.ready && now - this.beat > 5000) {
            this.beat = now;
            this.raw({ type: 'HEARTBEAT' });
        }
        for (const p of [...this.peers.values()]) {
            if (p.state === 'open') {
                this.fast(p.slot, { t: 'ping', at: now });
                if (!p.silent && now - p.last > SILENT_MS) {
                    p.silent = true;
                    this.on.change();
                }
            }
            if ((p.state === 'connecting' || p.state === 'back') && now - p.began > FAIL_MS) {
                if (p.connected && p.retry < MAX_RETRY && !p.away)
                    p.began = now;
                else if (p.connected)
                    this.drop(p);
                else if (p.hasRemote)
                    this.fail(p);
                else
                    this.drop(p);
                continue;
            }
            const mute = p.connected && !p.away && now - p.last > RETRY_MS;
            if (mute && this.ready && !document.hidden && now - p.asked > RETRY_MS) {
                if (p.retry < MAX_RETRY) {
                    p.retry++;
                    this.ask(p.slot);
                }
                else
                    this.drop(p);
            }
            if (p.away && now - p.last > 120000)
                this.drop(p);
        }
    }
    resume(away) {
        const at = Date.now();
        if (away > 3000 || !this.ready)
            this.open();
        for (const p of this.peers.values()) {
            if (!p.connected)
                continue;
            p.retry = 0;
            p.wait = at;
            this.fast(p.slot, { t: 'ping', at });
            setTimeout(() => { if (p.wait === at && !(p.state !== 'open' && this.waiting(p)))
                this.ask(p.slot); }, CHECK_MS);
        }
    }
    stop() { this.closed = true; clearInterval(this.timer); clearTimeout(this.wsTimer); quiet(this.ws); this.ws = null; for (const p of this.peers.values())
        this.shut(p); this.peers.clear(); }
}
exports.Net = Net;
// 親になる権利。紹介役は同じ番号を1人にしか渡さないので、親は必ず1人になる
class Lock {
    constructor(room) {
        this.room = room;
        this.ws = null;
        this.token = (0, save_1.rid)(16);
        this.held = false;
        this.trying = false;
    }
    claim(done) {
        if (this.trying)
            return;
        if (this.held && this.ws?.readyState === 1) {
            done('got');
            return;
        }
        this.trying = true;
        quiet(this.ws);
        const ws = this.ws = new WebSocket(`${SIGNAL}&id=${config_1.KEY}-${this.room}-host&token=${this.token}`);
        let over = false;
        const end = (r) => { if (over)
            return; over = true; clearTimeout(this.timer); this.trying = false; if (r !== 'got') {
            quiet(ws);
            if (this.ws === ws)
                this.ws = null;
        } done(r); };
        this.timer = setTimeout(() => end('error'), 8000);
        ws.onmessage = e => { let m; try {
            m = JSON.parse(e.data);
        }
        catch {
            return;
        } if (m.type === 'OPEN') {
            this.held = true;
            clearInterval(this.beat);
            this.beat = setInterval(() => { if (ws.readyState === 1)
                ws.send('{"type":"HEARTBEAT"}'); }, 5000);
            end('got');
        }
        else if (m.type === 'ID-TAKEN') {
            this.held = false;
            end('taken');
        }
        else if (m.type === 'ERROR' || m.type === 'INVALID-KEY')
            end('error'); };
        ws.onclose = () => { if (this.ws !== ws)
            return; if (!over)
            end('error');
        else
            this.ws = null; };
    }
    get pass() { return this.token; }
    key(k) { this.token = k.slice(0, 32); }
    get lost() { return this.held && (!this.ws || this.ws.readyState > 1) && !this.trying; }
    release() { if (this.held)
        this.token = (0, save_1.rid)(16); this.held = false; this.trying = false; clearTimeout(this.timer); clearInterval(this.beat); quiet(this.ws); this.ws = null; }
}
exports.Lock = Lock;

},
"app/session.js"(require,exports){"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Session = void 0;
// 世界を進める係。操作は必ずここを通す。親は順番を付けて進め、友だちには同じ順番を配る
const config_1 = require("core/config.js");
const away_1 = require("core/away.js");
const sim_1 = require("core/sim.js");
class Session {
    constructor(id, world, me, store, epoch = 1) {
        this.id = id;
        this.me = me;
        this.store = store;
        this.queue = [];
        this.events = [];
        this.acc = 0;
        this.lastSave = 0;
        this.paused = false;
        this.awayInfo = null;
        this.party = null;
        this.shared = false;
        this.savedAt = 0;
        this.sim = new sim_1.Sim(world);
        this.epoch = epoch;
    }
    send(c) { const x = { ...c, p: this.me }; if (this.party)
        this.party.send(x);
    else
        this.queue.push(x); }
    // 描く前に毎回呼ぶ。進んだ割合(0〜1)を返す
    update(dt) {
        if (this.paused)
            return 0;
        const guest = this.party?.role === 'guest';
        if (guest)
            this.party.follow(dt);
        else {
            this.acc += Math.min(dt, 1) * config_1.TPS;
            while (this.acc >= 1) {
                this.acc -= 1;
                const c = this.queue;
                this.queue = [];
                this.sim.step(c);
                this.party?.stepped(c);
            }
        }
        if (this.sim.events.length) {
            this.events.push(...this.sim.events);
            this.sim.events = [];
        }
        if (Date.now() - this.lastSave > 20000)
            this.save();
        return this.acc;
    }
    file() { return { v: 1, id: this.id, epoch: this.epoch, at: this.savedAt, shared: this.shared, world: this.sim.w }; }
    // 友だちの世界をまだ受け取っていない時は、空の世界を保存しない
    save() { if (this.party && !this.party.has)
        return false; this.lastSave = this.savedAt = Date.now(); return this.store.saveNow(this.file()); }
    // ほかの世界に合わせる前に、今の世界を控えに残す
    backup() { this.store.backupNow({ ...this.file(), at: this.savedAt || Date.now() }); }
    // 誰も遊んでいなかった時間の分を、1回だけまとめて進める
    catchUp(since) {
        const ms = Date.now() - since;
        if (ms < 5000)
            return;
        const r = (0, away_1.away)(this.sim, ms);
        this.events.push(...this.sim.events);
        this.sim.events = [];
        if (ms >= 60000 && r.gain.length)
            this.awayInfo = r;
        this.save();
    }
}
exports.Session = Session;

},
"core/away.js"(require,exports){"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.away = away;
// 留守の間の分をまとめて計算する。1分ぶん動かして増え方を測り、同じ増え方が続く所まで一気に進める
const data_1 = require("core/data.js");
const config_1 = require("core/config.js");
const sim_1 = require("core/sim.js");
const SHORT = 600, LONG = 3000; // 機関車がいる時は、何往復もした平均で測る
const sums = (s) => { const o = {}; for (const m of s.w.m)
    for (const b of [m.in, m.out, m.c])
        if (b)
            for (const k of data_1.ITEM_IDS)
                if (b[k])
                    o[k] = (o[k] || 0) + b[k]; return o; };
const plus = (a, b) => { const o = { ...a }; if (b)
    for (const k of data_1.ITEM_IDS)
        if (b[k])
            o[k] = (o[k] || 0) + b[k]; return o; }; // 機関車の荷物は、積む駅の中身として数える
const snap = (s) => new Map(s.w.m.filter(m => m.in || m.out).map(m => [m.id, { in: plus(m.in, m.c), out: { ...m.out }, fuel: m.fuel || 0 }]));
function away(sim, elapsedMs) {
    const ms = Math.max(0, Math.min(config_1.AWAY_MAX_MS, elapsedMs));
    let left = Math.floor((ms * config_1.TPS) / 1000);
    const w = sim.w, before = sums(sim), WIN = w.m.some(m => m.b === 'station') ? LONG : SHORT, MANY = WIN === LONG ? 40 : 150;
    const play = w.play;
    let runs = 0, odd = 0;
    while (left > 0) {
        if (!w.m.some(m => sim.busy(m) || m.it)) {
            w.tick += left;
            left = 0;
            break;
        } // 何も動いていない
        if (left < WIN || runs > MANY) {
            const n = Math.min(left, WIN);
            for (let i = 0; i < n; i++)
                sim.step();
            left -= n;
            if (runs > MANY) {
                w.tick += left;
                left = 0;
            }
            continue;
        }
        const a = snap(sim), st = { ...w.stats }, flow = belts(sim);
        for (let i = 0; i < WIN; i++)
            sim.step();
        left -= WIN;
        runs++;
        // あと何回、同じ1分をくり返しても、空にも満杯にもならないか
        let k = Math.floor(left / WIN);
        const same = flow === belts(sim);
        if (!same && ++odd < 3)
            continue; // 動き始めは待つ。そのあとは、荷物1つぶんのゆれは気にしない
        for (const m of w.m) {
            const s = a.get(m.id);
            if (s)
                k = Math.min(k, reps(m, s));
        }
        if (k <= 0)
            continue;
        for (const m of w.m) {
            const s = a.get(m.id);
            if (!s)
                continue;
            for (const key of ['in', 'out']) {
                const b = m[key];
                if (!b)
                    continue;
                const now = key === 'in' ? plus(b, m.c) : { ...b };
                for (const i of data_1.ITEM_IDS) {
                    const d = (now[i] || 0) - (s[key][i] || 0);
                    if (!d)
                        continue;
                    const v = (b[i] || 0) + d * k;
                    if (v > 0)
                        b[i] = v;
                    else
                        delete b[i];
                }
            }
            if (m.fuel !== undefined)
                m.fuel += (m.fuel - s.fuel) * k;
        }
        for (const key of Object.keys(w.stats))
            w.stats[key] += (w.stats[key] - (st[key] || 0)) * k;
        w.tick += WIN * k;
        left -= WIN * k;
    }
    w.play = play;
    const goalEvents = sim.events;
    sim.events = goalEvents.filter(e => e.k === 'goal' || e.k === 'done');
    const after = sums(sim), gain = data_1.ITEM_IDS.map(i => [i, (after[i] || 0) - (before[i] || 0)]).filter(g => g[1] > 0);
    return { ms, capped: elapsedMs > config_1.AWAY_MAX_MS, gain,
        full: w.m.some(m => m.b === 'store' && data_1.ITEM_IDS.some(i => sim.room(m, i) <= 0)),
        noFuel: w.m.some(m => m.b === 'kiln' && !m.fuel && !m.p && !!m.in.clay), noCoal: w.m.some(m => data_1.BUILDS[m.b].kind === 'steam' && !m.in.coal && !m.p) };
}
const belts = (s) => { let n = 0; for (const m of s.w.m) {
    if (m.it)
        n += m.id;
    if (m.air !== undefined && m.air < 540)
        n += (m.air + 1) * 7;
} return n; };
function reps(m, s) {
    const d = (0, data_1.defOf)(m);
    let k = 1e9;
    const lim = (cur, was, cap) => { const v = cur - was; if (v > 0)
        k = Math.min(k, Math.floor((cap - cur) / v) - 1); if (v < 0)
        k = Math.min(k, Math.floor(cur / -v) - 1); };
    if (d.kind === 'store') {
        for (const i of data_1.ITEM_IDS)
            lim(m.in[i] || 0, s.in[i] || 0, d.cap);
    }
    else if (d.kind === 'site') {
        for (const i of data_1.ITEM_IDS)
            if (d.needs[i])
                lim(m.in[i] || 0, s.in[i] || 0, d.needs[i]);
    }
    else {
        const now = plus(m.in, m.c);
        for (const i of data_1.ITEM_IDS)
            if (s.in[i] || now[i]) {
                const cur = m.in?.[i] || 0;
                lim(cur, cur - ((now[i] || 0) - (s.in[i] || 0)), d.capIn || 1e9);
            }
        lim((0, sim_1.total)(m.out), (0, sim_1.total)(s.out), d.capOut || 1e9);
        if (m.fuel !== undefined)
            lim(m.fuel, s.fuel, 1e9);
    }
    return k;
}

},
"app/sound.js"(require,exports){"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Sound = void 0;
// 音を鳴らす係。iPhoneは最初に画面を触るまで鳴らせないので、触るたびに確かめる
const synth_1 = require("app/synth.js");
class Sound {
    constructor(vol) {
        this.vol = vol;
        this.ctx = null;
        this.hidden = false;
        this.bufs = new Map();
        this.loops = new Map();
        this.want = {};
        this.bar = 0;
        this.next = 0;
        this.lastT = -1;
        this.stuck = 0;
        this.lastPlay = new Map();
        this.tried = 0;
    }
    // 指が触れた時に呼ぶ。ここでだけ、音を始められる
    touch() {
        if (this.hidden)
            return;
        const C = window;
        const Ctx = C.AudioContext || C.webkitAudioContext;
        if (!Ctx)
            return;
        // 動いているはずなのに時計が進んでいない時は、作り直す(ほかのアプリから戻ったあとに起きることがある)
        if (this.ctx && this.ctx.state === 'running') {
            const n = performance.now();
            if (n - this.stuck > 1500) {
                if (this.ctx.currentTime === this.lastT)
                    this.drop();
                else
                    this.lastT = this.ctx.currentTime;
                this.stuck = n;
            }
        }
        if (this.ctx && this.ctx.state === 'closed')
            this.drop();
        if (!this.ctx) {
            try {
                const a = navigator.audioSession;
                if (a)
                    a.type = 'ambient';
            }
            catch { /* 選べない端末 */ }
            try {
                this.ctx = new Ctx();
            }
            catch {
                return;
            }
            this.wire();
            this.stuck = performance.now();
            this.lastT = -1;
        }
        if (this.ctx.state !== 'running')
            void this.ctx.resume().catch(() => { });
    }
    drop() { try {
        void this.ctx?.close();
    }
    catch { /* 済み */ } this.ctx = null; this.loops.clear(); this.bufs.clear(); this.next = 0; }
    wire() {
        const c = this.ctx, comp = c.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.ratio.value = 6;
        comp.connect(c.destination);
        this.bus = {};
        for (const k of ['se', 'env', 'bgm']) {
            const g = c.createGain();
            g.connect(comp);
            this.bus[k] = g;
        }
        this.apply();
    }
    apply() { if (!this.ctx)
        return; const f = (v) => (v / 100) ** 1.6; this.bus.se.gain.value = f(this.vol.se) * .9; this.bus.env.gain.value = f(this.vol.env) * .8; this.bus.bgm.gain.value = f(this.vol.bgm) * .7; }
    set(v) { this.vol = v; this.apply(); }
    buf(k, make) { let b = this.bufs.get(k); if (!b) {
        const x = make();
        b = this.ctx.createBuffer(1, x.length, synth_1.RATE);
        b.getChannelData(0).set(x);
        this.bufs.set(k, b);
    } return b; }
    get on() { return !!this.ctx && this.ctx.state === 'running' && !this.hidden; }
    play(k, v = 1, gap = 40) {
        if (!this.on || !this.vol.se || !synth_1.SFX[k])
            return;
        const n = performance.now();
        if (n - (this.lastPlay.get(k) || -1e9) < gap)
            return;
        this.lastPlay.set(k, n);
        const c = this.ctx, s = c.createBufferSource(), g = c.createGain();
        s.buffer = this.buf(k, synth_1.SFX[k]);
        s.playbackRate.value = .94 + Math.random() * .12;
        g.gain.value = v;
        s.connect(g);
        g.connect(this.bus.se);
        s.start();
    }
    // まわりの音の大きさ。0から1
    around(w) { this.want = w; }
    // 毎コマ呼ぶ
    tick(dt) {
        if (!this.on)
            return;
        const c = this.ctx;
        if (this.vol.env)
            for (const k of Object.keys(synth_1.LOOP)) {
                const w = Math.min(1, this.want[k] || 0);
                let l = this.loops.get(k);
                if (!l) {
                    if (w < .02)
                        continue;
                    const s = c.createBufferSource(), g = c.createGain();
                    s.buffer = this.buf('~' + k, synth_1.LOOP[k]);
                    s.loop = true;
                    g.gain.value = 0;
                    s.connect(g);
                    g.connect(this.bus.env);
                    s.start(0, Math.random() * s.buffer.duration);
                    l = { s, g, v: 0, quiet: 0 };
                    this.loops.set(k, l);
                }
                l.v += (w - l.v) * Math.min(1, dt * 2.5);
                l.g.gain.value = l.v;
                l.quiet = l.v < .01 ? l.quiet + dt : 0;
                if (l.quiet > 3) {
                    l.s.stop();
                    this.loops.delete(k);
                }
            }
        else if (this.loops.size) {
            for (const l of this.loops.values())
                l.s.stop();
            this.loops.clear();
        }
        if (!this.vol.bgm) {
            this.next = 0;
            return;
        }
        if (this.next < c.currentTime)
            this.next = c.currentTime + (this.tried++ ? .4 : 2);
        if (this.next - c.currentTime < 1) {
            for (const n of (0, synth_1.song)(this.bar)) {
                const s = c.createBufferSource(), g = c.createGain();
                s.buffer = this.buf('*' + n.k, synth_1.VOICE[n.k]);
                s.playbackRate.value = n.hz / synth_1.BASE;
                g.gain.value = n.v;
                s.connect(g);
                g.connect(this.bus.bgm);
                s.start(this.next + n.t);
            }
            this.bar++;
            this.next += synth_1.BAR;
        }
    }
    hide(on) { this.hidden = on; if (!this.ctx)
        return; if (on)
        void this.ctx.suspend().catch(() => { });
    else {
        this.lastT = -1;
        void this.ctx.resume().catch(() => { });
    } }
}
exports.Sound = Sound;

},
"app/synth.js"(require,exports){"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SONG = exports.BAR = exports.VOICE = exports.BASE = exports.LOOP = exports.SFX = exports.RATE = void 0;
exports.song = song;
// 音をすべて計算で作る。音の素材ファイルは使わない。曲もここで組み立てた物で、ほかの曲を写していない
const map_1 = require("core/map.js");
exports.RATE = 22050;
const len = (sec) => new Float32Array(Math.floor(sec * exports.RATE)), TAU = Math.PI * 2;
const noise = (k) => { let s = (0, map_1.hash)(k, 7, 7) | 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 2147483648 - 1; }; };
const env = (t, a, d) => (t < 0 ? 0 : t < a ? t / a : Math.exp(-(t - a) / d));
// 低い所だけを通す
const low = (x, hz) => { const a = 1 - Math.exp((-TAU * hz) / exports.RATE); let y = 0; for (let i = 0; i < x.length; i++) {
    y += a * (x[i] - y);
    x[i] = y;
} return x; };
const high = (x, hz) => { const c = low(x.slice(), hz); for (let i = 0; i < x.length; i++)
    x[i] -= c[i]; return x; };
const mix = (o, x, at, v, wrap = false) => { const s = Math.floor(at * exports.RATE); for (let i = 0; i < x.length; i++) {
    let j = s + i;
    if (j >= o.length) {
        if (!wrap)
            break;
        j %= o.length;
    }
    o[j] += x[i] * v;
} return o; };
// 一番大きい所をそろえ、始まりと終わりのプツッという音を消す
const fit = (x, peak, loop = false) => { let m = 1e-9; for (const v of x)
    m = Math.max(m, Math.abs(v)); const n = Math.min(x.length >> 1, 80); for (let i = 0; i < x.length; i++) {
    x[i] *= peak / m;
    if (!loop) {
        if (i < n)
            x[i] *= Math.min(1, (i + 4) / n);
        if (i > x.length - n)
            x[i] *= (x.length - i) / n;
    }
} return x; };
const tone = (sec, f, a, d, harm = [1]) => { const o = len(sec); let ph = 0; for (let i = 0; i < o.length; i++) {
    const t = i / exports.RATE;
    ph += (TAU * f(t)) / exports.RATE;
    let v = 0;
    for (let h = 0; h < harm.length; h++)
        v += harm[h] * Math.sin(ph * (h + 1));
    o[i] = v * env(t, a, d);
} return o; };
const hiss = (sec, k, a, d) => { const o = len(sec), n = noise(k); for (let i = 0; i < o.length; i++)
    o[i] = n() * env(i / exports.RATE, a, d); return o; };
// 終わりと始まりがつながるように、重ねて輪にする
const ring = (x, over) => { const n = Math.floor(over * exports.RATE), o = x.slice(0, x.length - n); for (let i = 0; i < n; i++) {
    const q = i / n;
    o[i] = x[i] * Math.sqrt(q) + x[x.length - n + i] * Math.sqrt(1 - q);
} return o; };
const wood = (hz, k) => mix(tone(.16, t => hz * (1 + .5 * Math.exp(-t * 60)), .001, .03, [1, .4, .25]), low(hiss(.06, k, .001, .012), 2600), 0, .9);
const stone = (hz, k) => { const o = tone(.2, () => hz, .001, .03, [1, 0, .3]); mix(o, tone(.2, () => hz * 1.52, .001, .022), 0, .6); return mix(o, high(hiss(.09, k, .001, .014), 1200), 0, .9); };
const bell = (hz, d, sec = d * 4) => { const o = tone(sec, () => hz, .003, d); mix(o, tone(sec, () => hz * 2.01, .002, d * .5), 0, .35); return mix(o, tone(sec, () => hz * 3.99, .001, d * .22), 0, .16); };
const seq = (sec, notes, d) => { const o = len(sec); for (const [t, hz, v] of notes)
    mix(o, bell(hz, d), t, v); return o; };
exports.SFX = {
    pick: () => fit(tone(.11, t => 420 + 2600 * t, .004, .035, [1, .2]), .5),
    grass: () => fit(high(hiss(.12, 3, .02, .03), 1500), .35),
    chop: () => fit(wood(170, 1), .75), rock: () => fit(stone(900, 2), .55),
    clay: () => fit(low(hiss(.16, 4, .02, .04), 700), .6),
    craft: () => { const o = len(.34); mix(o, wood(260, 5), 0, 1); mix(o, wood(320, 6), .11, .9); mix(o, bell(784, .05), .2, .5); return fit(o, .6); },
    build: () => { const o = len(.42); mix(o, wood(110, 7), 0, 1); mix(o, low(hiss(.3, 8, .002, .07), 500), 0, .9); mix(o, wood(190, 9), .14, .6); return fit(o, .8); },
    up: () => fit(seq(.95, [[0, 523, .8], [.09, 659, .8], [.18, 784, .9], [.27, 1047, 1]], .16), .6),
    goal: () => fit(seq(1.9, [[0, 587, .8], [.14, 740, .8], [.28, 880, .9], [.5, 1175, 1], [.5, 740, .5]], .34), .6),
    open: () => fit(tone(.07, t => 520 + 900 * t, .003, .02), .3),
    put: () => { const o = len(.2); mix(o, wood(230, 10), 0, 1); mix(o, wood(280, 11), .06, .7); return fit(o, .5); },
    no: () => fit(tone(.2, t => (t < .09 ? 233 : 196), .004, .08, [1, .3, .15]), .4),
    remove: () => fit(tone(.22, t => 520 - 1500 * t, .004, .07, [1, .25]), .45),
    talk: () => fit(seq(.4, [[0, 880, .9], [.08, 1319, .7]], .06), .45),
    pump: () => { const o = hiss(.5, 12, .16, .1); return fit(low(o, 900), .6); },
};
// 鳴り続ける音
exports.LOOP = {
    river: () => { const n = noise(21), x = len(7); for (let i = 0; i < x.length; i++)
        x[i] = n(); const a = high(low(x.slice(), 900), 160), b = high(low(x, 2600), 1300); for (let i = 0; i < a.length; i++) {
        const t = i / exports.RATE;
        a[i] = a[i] * (.8 + .2 * Math.sin(t * 1.9)) + b[i] * .3 * (.6 + .4 * Math.sin(t * 3.1 + 1));
    } return fit(ring(a, 1), .5, true); },
    wheel: () => { const o = len(3); for (let i = 0; i < 6; i++)
        mix(o, low(hiss(.4, 30 + i, .08, .09), 1100), i * .5, .6 + (i % 3) * .12, true); for (const [t, f] of [[.35, 210], [1.85, 190]])
        mix(o, tone(.42, q => f + 46 * Math.sin(q * 9), .12, .11, [1, .5, .5, .25]), t, .16, true); return fit(o, .5, true); },
    crusher: () => { const o = len(2); for (let i = 0; i < 4; i++) {
        mix(o, tone(.2, t => 95 * (1 + Math.exp(-t * 50)), .001, .05), i * .5, .9, true);
        mix(o, stone(700 + i * 60, 40 + i), i * .5, .3, true);
    } return fit(o, .6, true); },
    saw: () => { const o = len(2); for (let i = 0; i < 2; i++) {
        const h = hiss(.9, 50 + i, .25, .3);
        for (let j = 0; j < h.length; j++)
            h[j] *= .6 + .4 * Math.sin((j / exports.RATE) * TAU * 38);
        mix(o, high(low(h, 3200), 500), i, .8, true);
    } return fit(o, .4, true); },
    fire: () => { const n = noise(60), x = len(5); for (let i = 0; i < x.length; i++)
        x[i] = n(); const a = low(x, 260), r = noise(61); for (let i = 0; i < 46; i++)
        mix(a, high(hiss(.03, 70 + i, .001, .004 + .004 * Math.abs(r())), 1400), Math.abs(r()) * 4.9, .22 + .3 * Math.abs(r())); return fit(ring(a, .6), .5, true); },
    steam: () => { const o = len(2); for (let i = 0; i < 4; i++) {
        mix(o, high(low(hiss(.36, 120 + i, .02, .09), 2400), 300), i * .5, i % 2 ? .6 : .9, true);
        mix(o, tone(.24, () => 72, .01, .07, [1, .4]), i * .5 + .04, .55, true);
    } return fit(o, .5, true); },
    train: () => { const o = len(1.6); for (let i = 0; i < 4; i++) {
        mix(o, low(hiss(.26, 140 + i, .01, .06), 1700), i * .4, i % 2 ? .55 : .9, true);
        for (const d of [0, .09])
            mix(o, stone(520, 150 + i), i * .4 + .18 + d, .22, true);
    } return fit(o, .5, true); },
    bellows: () => { const o = len(2.4); mix(o, low(hiss(1.1, 90, .45, .25), 800), 0, 1, true); mix(o, high(low(hiss(.9, 91, .35, .2), 1800), 500), 1.2, .5, true); return fit(o, .45, true); },
};
// ---- 曲 ----
// 楽器は2つ。はじく音と、のばす音。高さは再生する速さで変える(もとは261.6Hz)
exports.BASE = 261.63;
exports.VOICE = {
    pluck: () => fit(tone(2.2, () => exports.BASE, .004, .5, [1, .42, .2, .1, .05]), .8),
    pad: () => { const o = len(5); for (const [d, v] of [[1, 1], [1.004, .8], [2, .25], [.5, .5]]) {
        let ph = 0;
        for (let i = 0; i < o.length; i++) {
            const t = i / exports.RATE;
            ph += (TAU * exports.BASE * d) / exports.RATE;
            o[i] += v * Math.sin(ph) * Math.min(1, t / 1.1) * Math.min(1, (5 - t) / 1.8);
        }
    } return fit(o, .6); },
};
exports.BAR = 3.2, exports.SONG = 40; // 1小節の秒数。32小節ひいて、8小節休む
const deg = (n) => { const s = [0, 2, 4, 7, 9], o = Math.floor(n / 5), i = ((n % 5) + 5) % 5; return exports.BASE * 1.12246 * Math.pow(2, o + s[i] / 12); };
const CHORD = [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [0, 4, 7], [-3, 0, 4], [-10, -5, -3], [-5, 2, 7], [0, 4, 7]]; // 半音の数
function song(bar) {
    const b = bar % exports.SONG;
    if (b >= 32)
        return [];
    const o = [], c = CHORD[b % 8], root = exports.BASE * 1.12246, hz = (n) => root * Math.pow(2, n / 12), round = Math.floor(bar / exports.SONG), part = b >> 3;
    for (const n of c)
        o.push({ t: 0, hz: hz(n - 12), v: .3, k: 'pad' });
    if (part > 0)
        o.push({ t: 0, hz: hz(c[0] - 12), v: .5, k: 'pluck' });
    if (part > 1)
        o.push({ t: exports.BAR / 2, hz: hz(c[1] - 12), v: .3, k: 'pluck' });
    // 旋律。4小節のかたまりをくり返し、最後だけ変える
    const seed = 100 + (part === 2 ? 50 : 0) + (round % 3) * 7, q = b % 8 === 7 ? 90 : b % 4;
    let at = 5 + ((0, map_1.hash)(seed, q, 0) % 3) + (part === 2 ? 2 : 0);
    if (part > 0 || b % 2 === 0)
        for (let i = 0; i < 8; i++) {
            const r = (0, map_1.hash)(seed, q, i + 1) % 100;
            if (i % 2 ? r < 72 : r < 34)
                continue;
            at = Math.max(3, Math.min(12, at + ((0, map_1.hash)(seed, q, i + 20) % 5) - 2));
            o.push({ t: (i * exports.BAR) / 8, hz: b % 8 === 7 && i > 3 ? deg(5) : deg(at), v: i % 4 ? .42 : .55, k: 'pluck' });
        }
    return o;
}

},
"app/atlas.js"(require,exports){"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Atlas = void 0;
// 全体の地図。1マスを4点で描く。地面と木は1回だけ描いて、建物と人だけを描き直す
const data_1 = require("core/data.js");
const map_1 = require("core/map.js");
const P = 4;
class Atlas {
    constructor(mk) {
        this.mk = mk;
        this.size = map_1.W * P;
        this.base = null;
        this.seed = -1;
        this.key = { me: '#ffe14d', mate: '#ff8fd0', mach: '#ffa93b', goal: '#ffffff', copper: '#2fa98c', tin: '#f1f4fb', iron: '#a8433a', rock: '#8d8a99', clay: '#c9683f', coal: '#15121a', rail: '#c9a2ff' };
    }
    ground(s) {
        const c = this.mk(this.size, this.size), g = c.getContext('2d'), C = { [data_1.T.grass]: '#7cab4d', [data_1.T.water]: '#3b7db6', [data_1.T.shallow]: '#7dc0d8', [data_1.T.sand]: '#dcc78e', [data_1.T.clay]: this.key.clay, [data_1.T.rock]: this.key.rock, [data_1.T.copper]: this.key.copper, [data_1.T.tin]: this.key.tin, [data_1.T.iron]: this.key.iron, [data_1.T.coal]: this.key.coal };
        for (let y = 0; y < map_1.H; y++)
            for (let x = 0; x < map_1.W; x++) {
                const i = (0, map_1.at)(x, y);
                g.fillStyle = C[s.map.terr[i]];
                g.fillRect(x * P, y * P, P, P);
                if (s.map.obj[i] === data_1.O.tree) {
                    g.fillStyle = '#44762f';
                    g.fillRect(x * P, y * P, P, P);
                    g.fillStyle = '#5a9140';
                    g.fillRect(x * P + 1, y * P, 2, 2);
                }
            }
        return c;
    }
    draw(g, s, people, mark) {
        if (!this.base || this.seed !== s.w.seed) {
            this.base = this.ground(s);
            this.seed = s.w.seed;
        }
        g.drawImage(this.base, 0, 0);
        for (const m of s.w.m) {
            const d = data_1.BUILDS[m.b];
            if (data_1.LINE.has(m.b) || data_1.BELTS.has(m.b)) {
                g.fillStyle = m.b === 'bridge' ? '#b98552' : m.b === 'rail' ? this.key.rail : '#5a3f2a';
                g.fillRect(m.x * P + 1, m.y * P + 1, P - 2, P - 2);
                if (m.b === 'bridge')
                    g.fillRect(m.x * P, m.y * P, P, P);
                continue;
            }
            g.fillStyle = '#2b2433';
            g.fillRect(m.x * P - 1, m.y * P - 1, d.w * P + 2, d.h * P + 2);
            g.fillStyle = this.key.mach;
            g.fillRect(m.x * P, m.y * P, d.w * P, d.h * P);
        }
        const dot = (x, y, r, c) => { g.fillStyle = '#2b2433'; g.beginPath(); g.arc(x * P, y * P, r + 3, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x * P, y * P, r, 0, 7); g.fill(); };
        if (mark) {
            g.strokeStyle = '#2b2433';
            g.lineWidth = 7;
            g.beginPath();
            g.arc(mark.x * P, mark.y * P, 11, 0, 7);
            g.stroke();
            g.strokeStyle = this.key.goal;
            g.lineWidth = 4;
            g.beginPath();
            g.arc(mark.x * P, mark.y * P, 11, 0, 7);
            g.stroke();
        }
        for (const p of people)
            dot(p.x, p.y, p.me ? 8 : 7, p.me ? this.key.me : this.key.mate);
    }
}
exports.Atlas = Atlas;

},
"app/walker.js"(require,exports){"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Walker = void 0;
// 自分の人を動かす。位置は画面側の都合なので、世界の計算には入れない
const map_1 = require("core/map.js");
const data_1 = require("core/data.js");
const R = 0.28, SPEED = 4.6;
class Walker {
    constructor(sim) {
        this.sim = sim;
        this.x = 0;
        this.y = 0;
        this.dir = 'd';
        this.moving = false;
        this.step = 0;
        this.swing = 0; // swing: 1から0へ減る
        this.path = [];
        this.act = null;
        this.wait = 0;
        this.stuck = 0;
        this.last = 0;
    }
    free(x, y) { const s = this.sim(); for (const [a, b] of [[-R, -R], [R, -R], [-R, R * .6], [R, R * .6]])
        if (s.solid(Math.floor(x + a), Math.floor(y + b)))
            return false; return true; }
    // 埋まった時は、近くの空いた所へ出す
    unstick() { if (this.free(this.x, this.y))
        return; for (let r = 1; r < 12; r++)
        for (let dy = -r; dy <= r; dy++)
            for (let dx = -r; dx <= r; dx++) {
                const x = Math.floor(this.x) + dx + .5, y = Math.floor(this.y) + dy + .5;
                if (this.free(x, y)) {
                    this.x = x;
                    this.y = y;
                    return;
                }
            } }
    face(dx, dy) { this.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : dy > 0 ? 'd' : 'u'; }
    move(dx, dy, dt) {
        const l = Math.hypot(dx, dy);
        if (l < 1e-6)
            return false;
        const v = SPEED * dt * Math.min(1, l);
        dx = (dx / l) * v;
        dy = (dy / l) * v;
        this.face(dx, dy);
        let ok = false;
        if (this.free(this.x + dx, this.y)) {
            this.x += dx;
            ok = Math.abs(dx) > v * .2;
        }
        else {
            const s = Math.sign(dx);
            for (const e of [.12, -.12])
                if (Math.abs(dx) > v * .5 && this.free(this.x + s * .1, this.y + e * 3)) {
                    if (this.free(this.x, this.y + Math.sign(e) * v)) {
                        this.y += Math.sign(e) * v;
                        ok = true;
                    }
                    break;
                }
        }
        if (this.free(this.x, this.y + dy)) {
            this.y += dy;
            ok = ok || Math.abs(dy) > v * .2;
        }
        else {
            const s = Math.sign(dy);
            for (const e of [.12, -.12])
                if (Math.abs(dy) > v * .5 && this.free(this.x + e * 3, this.y + s * .1)) {
                    if (this.free(this.x + Math.sign(e) * v, this.y)) {
                        this.x += Math.sign(e) * v;
                        ok = true;
                    }
                    break;
                }
        }
        this.moving = true;
        this.step += dt * 7;
        return ok;
    }
    // 目的のマスのとなりまでの道。着けない時は null
    route(goal) {
        const s = this.sim(), sx = Math.floor(this.x), sy = Math.floor(this.y), prev = new Int32Array(map_1.W * map_1.H).fill(-2), q = [(0, map_1.at)(sx, sy)];
        prev[q[0]] = -1;
        for (let h = 0; h < q.length; h++) {
            const i = q[h], x = i % map_1.W, y = (i / map_1.W) | 0;
            if (goal(x, y)) {
                const p = [];
                for (let k = i; k >= 0 && prev[k] !== -1; k = prev[k])
                    p.unshift([k % map_1.W + .5, ((k / map_1.W) | 0) + .5]);
                return p;
            }
            for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
                const nx = x + dx, ny = y + dy;
                if (!(0, map_1.inMap)(nx, ny) || prev[(0, map_1.at)(nx, ny)] !== -2 || s.solid(nx, ny))
                    continue;
                if (dx && dy && (s.solid(x + dx, y) || s.solid(x, y + dy)))
                    continue;
                prev[(0, map_1.at)(nx, ny)] = i;
                q.push((0, map_1.at)(nx, ny));
            }
        }
        return null;
    }
    gatherable(i) { const s = this.sim(); return !!s.objAt(i) || (s.map.terr[i] === data_1.T.clay && !s.grid[i]); }
    kind(i) { const s = this.sim(); return s.objAt(i) || (s.map.terr[i] === data_1.T.clay ? 100 : 0); }
    gather(i, hold) {
        const x = i % map_1.W, y = (i / map_1.W) | 0, p = this.route((a, b) => Math.max(Math.abs(a - x), Math.abs(b - y)) <= 1 && (!!this.sim().objAt(i) || true));
        if (!p)
            return false;
        this.path = p;
        this.act = { t: 'gather', i, hold, left: this.kind(i) === 100 ? 4 : 99 };
        return true;
    }
    open(id) { const m = this.sim().byId.get(id); if (!m)
        return false; const cells = this.sim().around(m), p = this.route((a, b) => cells.some(c => Math.abs(c[0] - a) + Math.abs(c[1] - b) <= 1)); if (!p)
        return false; this.path = p; this.act = { t: 'open', id }; return true; }
    go(x, y) { const p = this.route((a, b) => a === x && b === y); if (p) {
        this.path = p;
        this.act = { t: 'go' };
    } return !!p; }
    stop() { this.path = []; this.act = null; }
    next(i, kind) {
        const x0 = i % map_1.W, y0 = (i / map_1.W) | 0;
        let best = -1, bd = 99;
        for (let dy = -7; dy <= 7; dy++)
            for (let dx = -7; dx <= 7; dx++) {
                const x = x0 + dx, y = y0 + dy;
                if (!(0, map_1.inMap)(x, y))
                    continue;
                const j = (0, map_1.at)(x, y);
                if (j === i && kind !== 100)
                    continue;
                if (this.kind(j) !== kind)
                    continue;
                const d = Math.hypot(x + .5 - this.x, y + .5 - this.y);
                if (d < bd) {
                    bd = d;
                    best = j;
                }
            }
        return bd < 8 ? best : -1;
    }
    // stick: 指でなぞっている向き。何かに届いたら f を呼ぶ
    update(dt, stick, f) {
        this.unstick(); // 立っている所に、木が生えたり友だちが機械を置いたりした時
        this.moving = false;
        this.swing = Math.max(0, this.swing - dt * 3.2);
        this.wait -= dt;
        if (stick) {
            this.stop();
            this.move(stick[0], stick[1], dt);
            return;
        }
        if (this.path.length) {
            const [tx, ty] = this.path[0], dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy);
            if (d < .09) {
                this.path.shift();
                this.stuck = 0;
            }
            else {
                const bx = this.x, by = this.y;
                this.move(dx / Math.min(1, d), dy / Math.min(1, d), Math.min(dt, d / SPEED));
                this.stuck = Math.hypot(this.x - bx, this.y - by) < .2 * SPEED * Math.min(dt, d / SPEED) ? this.stuck + dt : 0;
                if (this.stuck > .5)
                    this.stop();
            }
            return;
        }
        const a = this.act;
        if (!a)
            return;
        if (a.t === 'go') {
            this.act = null;
            return;
        }
        if (a.t === 'open') {
            this.act = null;
            const m = this.sim().byId.get(a.id);
            if (m) {
                this.face(m.x + .5 - this.x, m.y + .5 - this.y);
                f.open(a.id);
            }
            return;
        }
        const x = a.i % map_1.W, y = (a.i / map_1.W) | 0, k = this.kind(a.i);
        if (!k || a.left <= 0) {
            if (a.hold && this.last) {
                const n = this.next(a.i, this.last);
                if (n >= 0) {
                    this.gather(n, true);
                    return;
                }
            }
            this.act = null;
            return;
        }
        if (this.wait <= 0) {
            this.last = k;
            this.face(x + .5 - this.x, y + .5 - this.y);
            this.swing = 1;
            this.wait = k >= 4 ? .42 : .3;
            if (k === 100) {
                this.wait = .5;
                if (!a.hold)
                    a.left--;
            }
            f.hit(a.i);
        }
    }
    needsTool(i) { const o = this.sim().objAt(i); return o ? data_1.OBJS[o].tool : undefined; }
}
exports.Walker = Walker;

}},c={};const r=k=>{if(c[k])return c[k];const e=c[k]={};m[k](r,e);return e};r("app/main.js")})();
