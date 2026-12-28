import { APP_NAME } from '../core/config';
import { BELTS, AIR_MAX, BAKE, BUILDS, Cost, defOf, DRY, FUEL, GOALS, Item, ITEM_IDS, ITEMS, LINE, MELTS, O, OBJS, ORE, RECIPES, T, Tool, WET } from '../core/data';
import { at, H, inMap, W } from '../core/map';
import { accepts, dirOf, planBelt, suggestLine, suggestSpot, Tile } from '../core/path';
import { costList, drains, DX, DY, Ev, itemOf, Machine, newWorld, Sim, total } from '../core/sim';
import { makeArt, Mk } from './art';
import { Line, MAX_TEXT } from './chat';
import { h, morph } from './dom';
import { Fx, Ghost, Person, Renderer, View } from './render';
import { Party } from './party';
import { LocalStore, NS, prefs, rid, SaveFile } from './save';
import { Session } from './session';
import { Sound, Vol } from './sound';
import { Atlas } from './atlas';
import { Walker } from './walker';

const mk: Mk = (w, hh) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; return c; };
const $ = (id: string) => document.getElementById(id)!;
const ERAS = ['石器と火', '土器と農業', '銅と青銅', '鉄', '水車と風車', '石炭と蒸気', '鋼・電気・石油', '電子', '核融合発電', '月の工場', '宇宙エレベーター', '太陽を囲む発電所'];
const time = (ms: number) => { const m = Math.floor(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)}時間${m % 60 ? `${m % 60}分` : ''}` : `${Math.max(1, m)}分`; };

const gi = (id: string) => GOALS.findIndex(g => g.id === id);
const num = (n: number) => n.toLocaleString('ja-JP');
const short = (t: string, n: number) => { const a = [...t]; return a.length > n ? a.slice(0, n).join('') + '…' : t; };

class App {
  canvas = $('view') as HTMLCanvasElement; ui = $('ui'); art = makeArt(mk); r = new Renderer(this.canvas.getContext('2d', { alpha: false })!, this.art, mk);
  store = new LocalStore(); s!: Session; w!: Walker; v: View = { cx: 0, cy: 0, k: 5, w: 0, h: 0, dpr: 1 };
  snd = new Sound(prefs.vol); atlas = new Atlas(mk);
  fx: Fx[] = []; hits = new Map<number, number>(); mark: { x: number; y: number; big?: boolean } | null = null; markAt = 0;
  stick: { x: number; y: number; dx: number; dy: number } | null = null; tool: { b: string; ghost: Ghost; undo: number[][]; sug?: boolean; line?: Tile[] } | null = null;
  sheet: { kind: string; id?: number; sig: string } | null = null; touching = false; last = 0; now = 0; posAt = 0; started = false; urls: Record<string, string> = {};
  goalSig = ''; goalShown = -1; hintOpen = true; bagSig = ''; lastNo = ''; lastNoAt = 0; tab = rid(6);

  get sim() { return this.s.sim; }
  get me() { return this.sim.w.players[this.s.me]; }

  // ---- 始まり ----
  start() {
    document.title = APP_NAME; this.layout(); this.resize(); addEventListener('resize', () => { this.resize(); this.fit(); }); for (const n of ['resize', 'scroll']) window.visualViewport?.addEventListener(n, () => this.fit()); this.input(); for (const n of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(n, () => this.snd.touch(), true);
    addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('dblclick', e => e.preventDefault());
    document.addEventListener('visibilitychange', () => this.visible(!document.hidden)); addEventListener('pagehide', () => { if (!this.started) return; this.sync(true); this.party?.leave(); this.s.save(); });
    addEventListener('storage', e => { if (e.key === `${NS}.open` && e.newValue && e.newValue !== this.tab && this.started) this.elsewhere(); });
    addEventListener('hashchange', () => { if (this.linkId()) location.reload(); });
    const link = this.linkId(); if (link) { const f = this.store.loadNow(link); history.replaceState(null, '', location.pathname + location.search.replace(/[?&]openExternalBrowser=1/, '')); if (f) { f.shared = true; this.play(f); } else this.invited(link); return; }
    const id = prefs.last, f = id ? this.store.loadNow(id) : null;
    if (f) this.play(f); else if (id) this.store.load(id).then(g => (g ? this.play(g) : this.title())); else this.title();
  }
  title() {
    this.begin(rid(16), newWorld(7), 1); this.s.paused = true;
    const c = this.cover(h('h1', {}, APP_NAME), h('p', {}, h('span', { class: 'nb' }, '何も持たない所から、'), h('span', { class: 'nb' }, '工場を広げていくゲームです。')), h('div', { class: 'btns' }, h('button', { class: 'go', onclick: () => { c.remove(); this.s.paused = false; this.started = true; this.claim(); this.s.save(); prefs.last = this.s.id; this.goalSig = ''; } }, 'はじめる')));
  }
  linkId() { return (location.hash.match(/^#w=([a-z0-9]{12,24})$/) || [])[1] || ''; }
  // 招待リンクから初めて来た時
  invited(id: string) {
    this.begin(id, newWorld(7), 0); this.s.paused = true; const name = h('input', { id: 'name', maxlength: '8', autocomplete: 'off', placeholder: '8文字まで', value: prefs.name }); name.value = prefs.name;
    const c = this.cover(h('h1', {}, APP_NAME), h('p', {}, '友だちの世界に招待されました。'), h('label', { for: 'name' }, 'あなたの名前'), name, h('p', { class: 'dim' }, 'スマホ同士を直接つなぐため、ネット上の番号（IPアドレス）が友だちに伝わります。'), h('div', { class: 'btns' }, h('button', { class: 'go', onclick: () => { prefs.name = name.value.trim() || '名なし'; c.remove(); this.started = true; this.claim(); this.s.shared = true; this.join(false); } }, '入る'), prefs.last ? h('button', { class: 'quiet', onclick: () => location.reload() }, '自分の世界に戻る') : null));
  }
  play(f: SaveFile) { prefs.last = f.id; this.begin(f.id, f.world, f.epoch); this.s.savedAt = f.at; this.started = true; this.claim(); if (f.shared) { this.s.shared = true; this.join(true); return; } this.s.catchUp(f.at); this.showAway(); }
  // ---- 友だち ----
  get party() { return this.s?.party || null; }
  join(has: boolean) {
    const s = this.s; let first = true;
    new Party(s, prefs.name || '名なし', has, {
      adopt: (w, why) => { const x = this.w.x, y = this.w.y, stay = s.sim.w.players[s.me] && why !== 'join'; s.sim = new Sim(w); this.goalSig = this.bagSig = ''; if (!this.me) return; if (!stay) { this.w.x = this.me.x / 100; this.w.y = this.me.y / 100; this.v.cx = this.w.x; this.v.cy = this.w.y; this.goalShown = w.goal; } else { this.w.x = x; this.w.y = y; } this.w.stop(); this.w.unstick(); prefs.last = s.id; s.save(); if (why === 'newer') this.toast('進んでいる方の世界に合わせました。前の世界は控えに残っています'); },
      lead: () => { const at = this.hiddenAt || (first ? s.savedAt : 0); this.hiddenAt = 0; if (at) s.catchUp(at); this.showAway(); s.save(); if (!first && this.party!.count > 1) this.toast('世界を引きつぎました'); first = false; }, status: () => this.netHud(), toast: t => { if (this.started) this.toast(t); }, chat: (l, old) => this.heard(l, old) });
    this.netHud();
  }
  netSig = ''; shareAt = 0;
  netHud() {
    const p = this.party, el = $('net'), n = p ? p.count : 1, st = p ? p.status : ''; if (p && p.role !== 'seek') this.hiddenAt = this.party!.hidden ? this.hiddenAt : 0; const slow = !!st && !!p && Date.now() - p.seeking > 6000, sig = [!!p, n, st, slow, this.started, !!this.tool, this.unread, this.chatOn].join(); if (sig === this.netSig) return; this.netSig = sig;
    el.hidden = !p || !this.started || !!this.tool; el.replaceChildren(p ? `${n}人` : ''); const tk = $('talk'); tk.hidden = el.hidden || this.chatOn; tk.replaceChildren('話す', this.unread ? h('span', { class: 'badge' }, this.unread > 9 ? '9+' : String(this.unread)) : ''); const w = $('wait'); w.hidden = !st || !this.started; if (!st) return;
    if (p!.newer) { w.replaceChildren(h('div', { class: 't' }, st), h('div', { class: 'btns' }, h('button', { class: 'go', onclick: () => this.reopen() }, '開き直す'))); return; }
    w.replaceChildren(h('div', { class: 't' }, st), ...(slow && !p!.full ? [h('div', { class: 'btns' }, h('button', { onclick: () => { p!.net.retryAll(); p!.seeking = Date.now(); if (!p!.net.ready) p!.net.open(); this.netSig = ''; } }, 'もう一度つなぐ'), p!.has ? h('button', { class: 'quiet', onclick: () => this.confirm('1人で続けますか？', '友だちが遊んでいる時は、世界が2つに分かれます。次につながった時に、長く遊んだ方の世界に合わせます。もう片方は控えに残ります。', '1人で続ける', () => p!.alone()) }, '1人で続ける') : prefs.worlds().length ? h('button', { class: 'quiet', onclick: () => { const o = prefs.worlds().find(q => q.id !== this.s.id); if (o) prefs.last = o.id; location.reload(); } }, '自分の世界に戻る') : null)] : []));
  }
  invite() {
    const url = `${location.origin}${location.pathname}?openExternalBrowser=1#w=${this.s.id}`, send = async () => { const n = navigator as Navigator; if (n.share) { try { await n.share({ title: APP_NAME, text: '一緒に遊ぼう', url }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; } } const out = h('textarea', { readonly: true, rows: '3' }); out.value = url; const c = this.cover(h('h2', {}, '招待リンク'), h('p', {}, 'このリンクを友だちに送ってください。'), out, h('div', { class: 'btns' }, h('button', { class: 'go', onclick: async () => { try { await n.clipboard.writeText(url); this.toast('コピーしました'); } catch { out.select(); this.toast('長押しでコピーしてください'); } c.remove(); } }, 'コピーする'))); };
    if (this.s.shared && prefs.name) { void send(); return; }
    const name = h('input', { id: 'name', maxlength: '8', autocomplete: 'off', placeholder: '8文字まで' }); name.value = prefs.name;
    const c = this.cover(h('h2', {}, '友だちと遊ぶ'), h('p', {}, '招待リンクを知っている人が、この世界に入れます。4人までです。'), h('label', { for: 'name' }, 'あなたの名前'), name, h('p', { class: 'dim' }, 'スマホ同士を直接つなぐため、ネット上の番号（IPアドレス）が相手に伝わります。知っている友だちにだけ送ってください。'), h('div', { class: 'btns' }, h('button', { class: 'go', onclick: () => { prefs.name = name.value.trim() || '名なし'; c.remove(); this.setName(); if (!this.party) { this.s.shared = true; this.s.save(); this.join(true); } void send(); } }, '招待リンクを送る'), h('button', { class: 'quiet', onclick: () => c.remove() }, 'やめる')));
  }
  // 新しい版で開き直す。今の世界の続きから始まる
  reopen() { this.sync(true); this.party?.leave(); this.s.save(); const q = new URLSearchParams(location.search); q.set('r', Date.now().toString(36)); location.replace(`${location.pathname}?${q}${this.s.shared ? '#w=' + this.s.id : ''}`); }
  setName() { const n = prefs.name || '名なし'; this.s.send({ k: 'join', name: n }); this.party?.rename(n); }
  begin(id: string, world: ReturnType<typeof newWorld>, epoch: number) {
    this.closeChat(); this.unread = 0; this.says.clear(); this.s = new Session(id, world, prefs.me(), this.store, epoch); if (!this.me) { this.s.send({ k: 'join', name: prefs.name || 'あなた' }); this.sim.step(this.s.queue.splice(0)); this.sim.events = []; }
    this.closeMap(); this.w = new Walker(() => this.sim); this.w.x = this.me.x / 100; this.w.y = this.me.y / 100; this.w.unstick(); this.v.cx = this.w.x; this.v.cy = this.w.y; this.goalShown = this.sim.w.goal; this.goalSig = this.bagSig = '';
    if (!this.last) { this.last = performance.now(); requestAnimationFrame(t => this.frame(t)); }
  }
  claim() { try { localStorage.setItem(`${NS}.open`, this.tab); } catch { /* 書けない */ } }
  elsewhere() { this.party?.stop(); this.s.paused = true; this.started = false; this.cover(h('h2', {}, 'ほかの画面で開いています'), h('p', {}, '同じ世界を2つの画面で同時に進めると、セーブがずれます。'), h('div', { class: 'btns' }, h('button', { class: 'go', onclick: () => location.reload() }, 'ここで続ける'))); }
  hiddenAt = 0; lock: { release(): Promise<void> } | null = null;
  visible(on: boolean) {
    this.snd.hide(!on);
    if (!this.started) return;
    const p = this.party;
    if (!on) { if (!this.hiddenAt) this.hiddenAt = Date.now(); this.sync(true); p?.leave(); this.s.save(); this.s.paused = true; return; }
    if (p) { p.back(Date.now() - (this.hiddenAt || Date.now())); this.awake(); return; }
    this.s.paused = false; if (this.hiddenAt) { this.s.catchUp(this.hiddenAt); this.hiddenAt = 0; this.showAway(); } this.awake();
  }
  async awake() { try { this.lock = await (navigator as unknown as { wakeLock: { request(t: string): Promise<{ release(): Promise<void> }> } }).wakeLock.request('screen'); } catch { /* 使えない端末 */ } }

  // ---- 1コマ ----
  frame(t: number) {
    const dt = Math.min(.1, (t - this.last) / 1000); this.last = t; this.now += dt; requestAnimationFrame(n => this.frame(n));
    const alpha = this.s.update(dt);
    if (!this.s.paused) {
      this.w.update(dt, this.stick && !this.tool ? [this.stick.dx, this.stick.dy] : null, { hit: i => this.hit(i), open: id => this.openMachine(id) }); this.sync();
      for (const e of this.s.events.splice(0)) this.event(e);
    }
    if (this.party) { this.party.glide(dt); if (this.now - this.shareAt > .1 && !this.s.paused) { this.shareAt = this.now; const q = this.self()[0]; this.party.net.fastAll({ t: 'p', x: Math.round(q.x * 100) / 100, y: Math.round(q.y * 100) / 100, d: q.dir, m: q.moving ? 1 : 0, s: q.swing > .7 ? 1 : 0, o: q.tool }); } }
    for (const f of this.fx) f.t -= dt * .9; this.fx = this.fx.filter(f => f.t > 0); for (const [i, v] of this.hits) { if (v - dt * 3 <= 0) this.hits.delete(i); else this.hits.set(i, v - dt * 3); }
    if (!this.tool) { const q = 1 - Math.pow(.002, dt); this.v.cx += (this.w.x - this.v.cx) * q; this.v.cy += (this.w.y + this.camY / (16 * this.v.k) - this.v.cy) * q; }
    if (this.now - this.markAt > .4) { this.markAt = this.now; this.mark = this.tool || !this.started ? null : this.findMark(); this.hud(); this.refresh(); this.around(); if (this.mapOn) this.drawMap(); }
    this.snd.tick(dt); if (this.mapOn) return;
    this.r.draw({ sim: this.sim, view: this.v, alpha, time: this.now, people: this.people(), ghost: this.tool?.ghost || null, mark: this.typing ? null : this.mark, fx: this.fx, hits: this.hits, stick: this.stick && !this.tool ? this.stick : null, top: this.topY, far: false });
  }
  topY = 120;
  people(): Person[] { const friends = this.party ? [...this.party.mates.values()].map(m => ({ x: m.x, y: m.y, dir: m.dir, step: m.step, moving: m.moving, swing: m.swing, look: this.look(m.pid), name: m.name, me: false, dim: !this.party!.net.alive(m.slot), tool: m.tool, say: this.saying(m.pid) })) : []; return [...friends, ...this.self()]; }
  self(): Person[] { const w = this.w, a = w.act, o = a && a.t === 'gather' ? this.sim.objAt(a.i) : 0; return [{ x: w.x, y: w.y, dir: w.dir, step: w.step, moving: w.moving, swing: w.swing, look: this.look(this.s.me), name: this.me.name, me: true, say: this.saying(this.s.me), tool: o === O.tree || (w.swing > 0 && w.last === O.tree) ? 'axe' : o >= O.boulder || (w.swing > 0 && w.last >= O.boulder && w.last < 100) ? (this.me.tools.pick ? 'pick' : 'hammer') : undefined }]; }
  look(id: string) { return Math.max(0, Object.keys(this.sim.w.players).indexOf(id)) % 4; }
  sync(force = false) { if (!force && this.now - this.posAt < 5) return; this.posAt = this.now; const x = Math.round(this.w.x * 100), y = Math.round(this.w.y * 100); if (this.me && (this.me.x !== x || this.me.y !== y)) { if (force) { this.me.x = x; this.me.y = y; } else this.s.send({ k: 'pos', x, y }); } }
  hit(i: number) { this.hits.set(i, 1); const o = this.sim.objAt(i), need = o ? OBJS[o].tool : undefined; if (!need || this.me.tools[need]) this.snd.play(!o ? 'clay' : o === O.tree ? 'chop' : o >= O.boulder ? 'rock' : o === O.vine ? 'grass' : 'pick'); this.s.send({ k: 'hit', i }); }

  event(e: Ev) {
    if (e.k === 'goal') { this.snd.play('goal'); const g = GOALS[e.g]; this.toast(g.got, true); if (this.tool) this.endTool(); const parts = (GOALS[e.g + 1]?.unlock || []).filter(u => BELTS.has(u) && u !== 'belt'); if (parts.length) { prefs.see('belts'); this.toast(`${parts.map(u => BUILDS[u].name).join('と')}を使えるようになりました`); } this.goalSig = ''; if (g.id === 'big' || g.id === 'blast' || g.id === 'works') this.finish(g.id); return; }
    if (e.k === 'done') return;
    if (e.k === 'up') { this.snd.play('up'); const m = this.sim.byId.get(e.id); if (m) this.fx.push({ t: 1.4, x: m.x + BUILDS[m.b].w / 2, y: m.y, text: `レベル${e.lv}`, color: '#ffd75e' }); if (this.sheet?.kind === 'machine' && this.sheet.id) this.openSheet('machine', this.sheet.id); this.toast(`${e.p === this.s.me ? '' : `${this.sim.w.players[e.p]?.name || '友だち'}さんが`}${BUILDS[e.b].name}をレベル${e.lv}に強化しました`, e.p === this.s.me); return; }
    if (e.k === 'built' || e.k === 'removed' || e.k === 'made') { if (e.p === this.s.me) this.snd.play(e.k === 'built' ? 'build' : e.k === 'made' ? 'craft' : 'remove'); }
    if (e.k === 'no' && e.p === this.s.me) this.snd.play('no', 1, 600); if (e.k === 'moved' && e.p === this.s.me) this.snd.play('put');
    if (e.p !== this.s.me) { const n = this.sim.w.players[e.p]?.name || '友だち'; if (e.k === 'built' && !LINE.has(e.b)) this.toast(`${n}さんが${BUILDS[e.b].name}を置きました`); if (e.k === 'made' && RECIPES[e.r].tool) this.toast(`${n}さんが${RECIPES[e.r].name}を作りました`); this.w.unstick(); return; }
    const pop = (x: number, y: number, icon: string, text: string) => { const same = this.fx.filter(f => f.t > .75 && Math.abs(f.x - x) < 1).length; this.fx.push({ t: 1.2 + same * .15, x, y: y - same * .55, icon, text }); };
    if (e.k === 'got') pop(this.w.x, this.w.y - .9, e.item, `+${e.n}`);
    if (e.k === 'moved') { const m = this.sim.byId.get(e.id); if (m) pop(m.x + BUILDS[m.b].w / 2, m.y, e.item, `${e.put ? '−' : '+'}${e.n}`); this.refresh(true); }
    if (e.k === 'made') { const r = RECIPES[e.r]; pop(this.w.x, this.w.y - .9, r.item || r.tool!, r.item ? `+${e.n * r.n!}` : r.name); if (r.tool) this.toast(`${r.name}を作りました。${r.note}`); this.refresh(true); }
    if (e.k === 'built') { if (this.tool) { if (e.ids.length) this.tool.undo.push(e.ids); if (LINE.has(e.b)) { this.tool.ghost.path = []; this.tool.line = []; this.tool.sug = false; this.toolbar(); } else this.endTool(); } this.w.unstick(); if (e.b === 'sort' || e.b === 'outlet') this.openSheet('machine', e.ids[0]); else if (e.b === 'split' && this.sheet?.kind === 'machine') this.closeSheet(); }
    if (e.k === 'removed') { this.refresh(true); this.toolbar(); }
    if (e.k === 'no') { if (e.full) this.w.stop(); if (e.msg !== this.lastNo || this.now - this.lastNoAt > 2) this.toast(e.full && !this.sim.w.m.some(m => m.b === 'store') ? e.msg : e.full ? `${e.msg}。倉庫にしまえます` : e.msg); this.lastNo = e.msg; this.lastNoAt = this.now; if (/必要です/.test(e.msg)) this.w.stop(); }
  }

  // ---- 次に行く所 ----
  lack(cost: Cost): Item | null { // 足りない物を、集められる材料まで分けて考える
    const have: Partial<Record<Item, number>> = {}; for (const i of ITEM_IDS) have[i] = this.sim.have(this.me, i); let out: Item | null = null;
    const take = (i: Item, n: number) => { const k = Math.min(n, have[i]!); have[i]! -= k; n -= k; if (!n || out) return; const r = Object.values(RECIPES).find(q => q.item === i); if (r) for (const [j, m] of costList(r.cost)) take(j, m * Math.ceil(n / r.n!)); else out = i; };
    for (const [i, n] of costList(cost)) take(i, n); return out;
  }
  near(f: (i: number) => boolean) { const s = this.w; let hit = -1; s.route((x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (inMap(x + dx, y + dy) && f(at(x + dx, y + dy))) { hit = at(x + dx, y + dy); return true; } return false; }); return hit < 0 ? null : { x: hit % W + .5, y: ((hit / W) | 0) + .5 }; }
  spotOf(m?: Machine) { return m ? { x: m.x + BUILDS[m.b].w / 2, y: m.y + BUILDS[m.b].h / 2, big: BUILDS[m.b].w > 1 } : null; }
  source(i: Item): { x: number; y: number; big?: boolean } | null {
    if (i === 'brick') { const ms = this.sim.w.m, f = ms.find(m => m.b === 'kiln') || ms.find(m => m.b === 'fire'); if (!f) return null; if (total(f.out)) return this.spotOf(f); if (this.sim.busy(f)) return null; const clay = f.in!.clay || 0; if (!clay && !this.sim.have(this.me, 'clay')) return this.near(j => this.sim.map.terr[j] === T.clay && !this.sim.grid[j]); if (!f.fuel && !this.sim.have(this.me, 'twig') && !this.sim.have(this.me, 'log')) return this.near(j => this.sim.objAt(j) === O.twig); return this.spotOf(f); }
    if (i === 'clay') return this.near(j => this.sim.map.terr[j] === T.clay && !this.sim.grid[j]);
    if (i === 'charcoal') { const ms = this.sim.w.m.filter(m => m.b === 'pit'), f = ms.find(m => total(m.out)) || ms[0]; if (!f) return null; if (total(f.out)) return this.spotOf(f); if (this.sim.busy(f)) return null; return this.sim.have(this.me, 'log') ? this.spotOf(f) : this.source('log'); }
    const melt = Object.keys(MELTS).find(k => MELTS[k].to === i); if (melt) {
      const c = MELTS[melt], ms = this.sim.w.m.filter(m => BUILDS[m.b].kind === 'smelt'), f = ms.find(m => m.out![i]) || ms.find(m => (BUILDS[m.b].hide || (m.lv || 1) >= (c.lv || 1)) && BUILDS[m.b].melts!.includes(melt)); if (!f) return null; if (f.out![i]) return this.spotOf(f); if (f.r === melt && this.sim.busy(f)) return null;
      for (const [j, n] of costList(c.cost)) if ((f.r === melt ? f.in![j] || 0 : 0) + this.sim.have(this.me, j) < n) return this.source(j); return this.spotOf(f); }
    const ore = { cuore: O.copper, tinore: O.tin, ironore: O.iron, coal: O.coal }[i as string]; if (ore) return this.near(j => this.sim.objAt(j) === ore);
    const o = i === 'log' ? O.tree : i === 'twig' ? O.twig : i === 'vine' ? O.vine : O.pebble; return this.near(j => this.sim.objAt(j) === o || (o === O.pebble && !!this.me.tools.hammer && this.sim.objAt(j) === O.boulder));
  }
  findMark() {
    const g = GOALS[this.sim.w.goal], s = this.sim; if (!g || this.w.act) return null; const mach = (b: string) => s.w.m.find(m => m.b === b);
    if (g.id === 'rock' && this.me.tools.hammer) return this.near(j => s.objAt(j) === O.boulder);
    if (g.id === 'shaft') return this.sim.have(this.me, 'plank') < 3 ? (this.lack({ plank: 3 }) ? this.source('log') : null) : this.spotOf(mach('crusher'));
    if (g.id === 'belt') return this.sim.have(this.me, 'plank') < 4 ? (this.lack({ plank: 4 }) ? this.source('log') : null) : this.spotOf(mach('crusher'));
    const st = this.siteOf(g), own = this.ownOf(g); if (st) return this.spotOf(st);
    if (own && BUILDS[own.b].kind === 'steam') { const m = this.unlit(own); return !m ? this.spotOf(own) : s.have(this.me, 'coal') ? this.spotOf(m) : this.source('coal'); }
    if (own) return BUILDS[own.b].kind === 'smelt' || own.b === 'pit' ? this.source(g.count.s.slice(4) as Item) : this.spotOf(own);
    if (g.id === 'bronze') return this.source('bronze');
    if (g.id === 'iron') { const f = this.upTarget('iron'); if (!f) return this.source('iron'); const l = this.lack(s.upgrade(f)!.cost); return l ? this.source(l) : this.spotOf(f); }
    const t = this.upTarget(g.id); if (t) { const u = s.upgrade(t)!, l = this.lack(u.cost); return l && l !== 'stone' ? this.source(l) : this.spotOf(t); }
    const cost = g.make ? RECIPES[g.make].cost : g.build ? BUILDS[g.build].cost : null; if (cost) { const l = this.lack(cost); return l ? this.source(l) : null; }
    if (g.id === 'brick') return this.source('brick');
    if (g.mark && 'obj' in g.mark) { const o = g.mark.obj; return this.near(j => s.objAt(j) === o); }
    return null;
  }

  // 強化の目標で、最初にすすめる装置
  // 目標の大きな建物の土台と、目標のために置いた装置
  siteOf(g: (typeof GOALS)[number]) { return g.build && BUILDS[g.build].kind === 'site' ? this.sim.w.m.find(m => m.b === g.build && !m.done) : undefined; }
  ownOf(g: (typeof GOALS)[number]) { if (!g.build || LINE.has(g.build) || BUILDS[g.build].kind === 'site' || g.count.s.startsWith('built.')) return undefined; const ms = this.sim.w.m.filter(m => m.b === g.build); if (g.build === 'station') return ms.some(m => m.r === 'drop') ? ms.find(m => m.r === 'load') : undefined; return ms.find(m => drains(BUILDS[m.b]) && !this.sim.net.get(m.id)) || ms[0]; }
  // 石炭がなくて止まっている蒸気の機械。蒸気機関なら、水を送るポンプも見る
  unlit(m: Machine): Machine | undefined { const out = (q: Machine) => !q.on && !q.in!.coal && !q.p; if (m.b === 'engine' && !this.sim.wet.has(m.id)) return this.sim.w.m.find(q => q.b === 'pump' && out(q)); return out(m) ? m : undefined; }
  upTarget(goal: string) { if (goal === 'iron') { const f = this.sim.w.m.filter(m => m.b === 'furnace'); return f.length && f.every(m => (m.lv || 1) === 1) ? f[0] : undefined; } return goal !== 'up' && goal !== 'upstore' ? undefined : this.sim.w.m.find(m => m.b === (goal === 'up' ? 'crusher' : 'store') && (m.lv || 1) === 1); }

  // ---- 部品 ----
  icon(id: string, cls = '') { const sp = this.art.icons[id]; if (!this.urls[id]) this.urls[id] = sp.c.toDataURL(); return h('img', { class: 'ic ' + cls, src: this.urls[id], alt: '', draggable: 'false' }); }
  pic(b: string) { const n = b === 'blast' ? 'blaston' : b === 'works' ? 'workson' : b === 'pipe' || b === 'rail' ? b + '10' : b === 'station' ? 'stationload' : b === 'under' ? 'hoodpic' : b === 'bridge' ? 'bridge' : b === 'shaft' ? 'shaft10_0' : this.art.s[b] ? b : b + '0', key = 's:' + n; if (!this.urls[key]) this.urls[key] = this.art.s[n].c.toDataURL(); return h('img', { class: 'ic pic', src: this.urls[key], alt: '', draggable: 'false' }); }
  chips(cost: Cost, mult = 1, got?: (i: Item) => number, short = false) { return h('div', { class: 'chips' }, ...costList(cost).map(([i, n]) => { const v = got ? got(i) : this.sim.have(this.me, i), ok = v >= n * mult; return h('span', { class: 'chip ' + (ok ? 'ok' : 'ng'), 'aria-label': `${ITEMS[i].name} ${v}/${n * mult}` }, this.icon(i), `${short ? '' : ITEMS[i].name + ' '}${v > 99999 ? '99999+' : v}/${n * mult}`); })); }
  toast(t: string, gold = false) { const e = h('div', { class: 'toast' + (gold ? ' gold' : '') }, t), box = $('toasts'); box.append(e); while (box.children.length > 3) box.firstChild!.remove(); setTimeout(() => e.remove(), gold ? 3800 : 2600); }
  cover(...kids: (Node | null)[]) { const c = h('div', { class: 'cover' }, h('div', { class: 'card' }, ...kids)); document.body.append(c); return c; }
  layout() {
    this.ui.append(h('section', { id: 'goal', hidden: true, onclick: () => { this.hintOpen = !this.hintOpen; this.goalSig = ''; this.hud(); } }), h('button', { id: 'menu', hidden: true, 'aria-label': '設定', onclick: () => this.openSheet('menu') }, '≡'), h('button', { id: 'atlas', hidden: true, 'aria-label': '地図', onclick: () => this.openMap() }, this.icon('map')), h('button', { id: 'net', hidden: true, 'aria-label': '友だち', onclick: () => this.openSheet('menu') }), h('button', { id: 'talk', hidden: true, 'aria-label': 'チャット', onclick: () => this.openChat() }), h('div', { id: 'toasts' }), h('div', { id: 'wait', hidden: true }),
      h('footer', { id: 'foot', hidden: true }, h('div', { id: 'bag', 'aria-label': '持ち物' }), h('nav', { id: 'bar' }, h('button', { id: 'b-craft', onclick: () => this.openSheet('craft') }, '作る'), h('button', { id: 'b-build', class: 'go', onclick: () => this.openSheet('build') }, '建てる'), h('button', { id: 'b-tech', onclick: () => this.openSheet('tech') }, '技術'))),
      h('div', { id: 'build', hidden: true }), h('section', { id: 'sheet', hidden: true }), h('section', { id: 'chat', hidden: true, 'aria-label': 'チャット' }), h('section', { id: 'map', hidden: true, 'aria-label': '地図' }));
  }

  // ---- 上の帯と持ち物 ----
  news = false;
  hud() {
    if (!this.news && this.started && !this.s.paused && this.me) { this.news = true; this.beltNews(); }
    const me = this.me, sim = this.sim, g = GOALS[sim.w.goal], el = $('goal'), cap = sim.cap(me); el.hidden = !this.started || !!this.tool; $('foot').hidden = !!this.tool || !this.started; $('menu').hidden = $('atlas').hidden = !this.started || !!this.tool; this.netHud();
    const bag = costList(me.bag), sig = JSON.stringify([bag, cap]);
    if (sig !== this.bagSig) { this.bagSig = sig; $('bag').replaceChildren(...bag.map(([i, n]) => h('span', { class: 'chip' + (n >= cap ? ' full' : ''), 'aria-label': `${ITEMS[i].name} ${n}` }, this.icon(i), n >= cap ? `${n} 満` : String(n)))); }
    if (sim.w.goal !== this.goalShown) { this.goalShown = sim.w.goal; this.hintOpen = true; el.classList.remove('new'); void el.offsetWidth; el.classList.add('new'); }
    if (!g) { const s2 = 'end'; if (this.goalSig !== s2) { this.goalSig = s2; el.replaceChildren(h('div', { class: 'why' }, '今の試作の目標は、全部達成しました。'), h('div', { class: 'todo' }, '自由に工場を広げられます')); } return; }
    const n = Math.min(g.count.n, sim.w.stats[g.count.s] || 0), site = this.siteOf(g), own = this.ownOf(g), ut = this.upTarget(g.id), cost = ut ? sim.upgrade(ut)!.cost : g.make && !me.tools[g.make as Tool] ? RECIPES[g.make].cost : g.build && !own ? BUILDS[g.build].cost : null, act = own ? this.ownAct(own) : ut ? ['見に行く', () => { this.w.open(ut.id); }] as [string, () => void] : this.goalAct(g, cost, site);
    const gs = JSON.stringify([g.id, n, cost && costList(cost).map(([i]) => sim.have(me, i)), site?.in, act && act[0], own?.id, this.hintOpen]); if (gs === this.goalSig || this.touching) return; this.goalSig = gs;
    el.replaceChildren(h('div', { class: 'why' }, g.problem), h('div', { class: 'todo' }, g.todo), ...(this.hintOpen ? [h('div', { class: 'hint' }, g.hint)] : []),
      h('div', { class: 'row' }, site ? this.chips(BUILDS[site.b].needs!, 1, i => site.in![i] || 0, true) : cost ? this.chips(cost, 1, undefined, true) : g.count.n > 1 ? h('span', { class: 'n' }, ['auto.air', 'auto.water', 'auto.steam'].includes(g.count.s) ? `${Math.floor((100 * n) / g.count.n)}%` : `${n} / ${g.count.n}`) : h('span', {}), act ? h('button', { class: 'go', onclick: (e: Event) => { e.stopPropagation(); act[1](); } }, act[0]) : null));
    const craft = Object.entries(RECIPES).some(([k, r]) => r.tool && sim.unlocked(k) && !me.tools[r.tool] && sim.can(me, r.cost)), build = !!g.build && sim.can(me, BUILDS[g.build].cost) && !site && !own;
    this.topY = el.getBoundingClientRect().bottom + 24; this.dot('b-craft', craft); this.dot('b-build', build);
  }
  lineSig = ''; lineOk = false;
  // 目標の装置を置いたあとの次の一歩。力が届いていなければ、軸か水車をすすめる
  ownAct(m: Machine): [string, () => void] {
    const s = this.sim, d = BUILDS[m.b], see = (q: Machine, t: string): [string, () => void] => [t, () => { if (!this.w.open(q.id)) this.toast('そこへは歩いて行けません'); }];
    if (d.kind === 'steam') { const q = this.unlit(m); if (q) return see(q, q.b === m.b ? '石炭を入れに行く' : 'ポンプに石炭を入れる'); if (m.b === 'engine' && !s.wet.has(m.id)) return this.joined(m) ? ['ポンプを置く', () => this.beginTool('pump')] : ['パイプを引く', () => this.beginTool('pipe', m)]; }
    if (d.kind === 'station' && !s.lines.has(m.id)) return ['線路を引く', () => this.beginTool('rail')];
    if (d.deep) {
      if (!s.dry.has(m.id)) { const q = s.w.m.find(p => p.b === 'pump' && Math.max(Math.abs(p.x - m.x), Math.abs(p.y - m.y)) <= DRY); return q ? see(q, 'ポンプに石炭を入れる') : ['ポンプを置く', () => this.beginTool('pump', m)]; }
      if (!s.net.get(m.id)) { const net = s.netInfo.get(m.id), e = s.w.m.find(q => q.b === 'engine' && s.netInfo.get(q.id) === net); if (e) { const q = this.unlit(e); if (q) return see(q, `${BUILDS[q.b].name}に石炭を入れる`); if (!s.wet.has(e.id)) return ['パイプを引く', () => this.beginTool('pipe', e)]; } }
    }
    if (drains(BUILDS[m.b]) && !this.sim.net.get(m.id)) { const sig = `${this.sim.rev},${m.id},${this.sim.w.tick / 100 | 0}`; if (sig !== this.lineSig) { this.lineSig = sig; this.lineOk = !!suggestLine(this.sim, 'shaft', m); } return this.lineOk ? ['軸を引く', () => this.beginTool('shaft', m)] : d.deep ? ['蒸気機関を置く', () => this.beginTool('engine', m)] : ['水車を置く', () => this.beginTool('wheel', m)]; }
    return ['見に行く', () => { if (!this.w.open(m.id)) this.toast('そこへは歩いて行けません'); }];
  }
  // パイプがもうポンプにつながっているか。つながっていて水が来ないのは、ポンプが足りない時
  joined(m: Machine) { const s = this.sim, seen = new Set([m.id]), q = [m]; while (q.length) for (const [x, y] of s.around(q.pop()!)) { const n = s.machineAt(x, y); if (!n || seen.has(n.id) || (n.b !== 'pipe' && BUILDS[n.b].kind !== 'steam')) continue; if (n.b === 'pump') return true; seen.add(n.id); q.push(n); } return false; }
  dot(id: string, on: boolean) { const b = $(id), d = b.querySelector('.dot'); if (on && !d) b.append(h('span', { class: 'dot' })); if (!on && d) d.remove(); }
  // 上の帯のボタン。今すぐできる次の一歩だけを出す
  goalAct(g: (typeof GOALS)[number], cost: Cost | null, site?: Machine): [string, () => void] | null {
    const sim = this.sim, me = this.me; if (site) return ['運び込む', () => this.w.open(site.id)];
    if (!cost) return null; if (sim.can(me, cost)) return g.make ? ['作る', () => this.s.send({ k: 'craft', r: g.make!, n: RECIPES[g.make!].item ? 10 : 1 })] : [LINE.has(g.build!) ? '引く' : '置く', () => this.beginTool(g.build!)];
    // 途中の部品が作れるなら、それを先に
    const step = (c: Cost, mult: number): [string, number] | null => { for (const [i, n] of costList(c)) { const need = n * mult - sim.have(me, i); if (need <= 0) continue; const id = Object.keys(RECIPES).find(k => RECIPES[k].item === i); if (!id || !sim.unlocked(id)) continue; const r = RECIPES[id], t = Math.ceil(need / r.n!); const deep = step(r.cost, t); if (deep) return deep; if (sim.can(me, r.cost)) return [id, t]; } return null; };
    const st = step(cost, g.build && LINE.has(g.build) ? 4 : 1); return st ? [`${RECIPES[st[0]].name}を作る`, () => this.s.send({ k: 'craft', r: st[0], n: st[1] })] : null;
  }

  // ---- 下の一覧 ----
  openSheet(kind: string, id?: number) { this.closeChat(); this.closeMap(); this.snd.play('open'); this.sheet = { kind, id, sig: '' }; this.w.stop(); $('sheet').hidden = false; $('sheet').replaceChildren(); this.refresh(true); }
  closeSheet() { this.sheet = null; $('sheet').hidden = true; }
  refresh(force = false) {
    const sh = this.sheet; if (!sh || (this.touching && !force)) return; const sim = this.sim, me = this.me, m = sh.id ? sim.byId.get(sh.id) : undefined; if (sh.id && !m) { this.closeSheet(); return; }
    // 設定は、工場の数字が変わっても作り直さない。スクロールが上に戻ってしまうため
    const sig = JSON.stringify(sh.kind === 'menu' ? ['menu', [prefs.name, this.s.shared, this.party && [this.party.role, ...[...this.party.hi].map(([k, v]) => [v.name, this.party!.net.alive(k)])]]] : [sh.kind, me.bag, me.tools, sim.w.goal, m && [m.b, sim.tun.get(m.id), m.in, m.out, m.fuel, m.done, m.lv, m.r, m.air !== undefined && m.air > 0, sim.net.get(m.id), sim.busy(m), m.on, m.s, m.c, sim.wet.has(m.id), sim.dry.has(m.id), sim.lines.get(m.id)?.to, BELTS.has(m.b) ? sim.rev : 0], sim.w.m.filter(x => x.b === 'store').map(x => x.in)]);
    if (sig === sh.sig) { this.tickSheet(m); return; } const same = !!sh.sig; sh.sig = sig; const el = $('sheet');
    const [title, body] = sh.kind === 'craft' ? this.craftSheet() : sh.kind === 'build' ? this.buildSheet() : sh.kind === 'tech' ? this.techSheet() : sh.kind === 'menu' ? this.menuSheet() : this.machineSheet(m!);
    const next = h('div', { class: 'body' }, ...body), old = el.querySelector('.body'); if (same && old && sh.kind !== 'menu') morph(old, next); else el.replaceChildren(h('div', { class: 'head' }, h('h2', {}, title), h('button', { class: 'quiet', onclick: () => this.closeSheet() }, '閉じる')), next); this.tickSheet(m);
  }
  tickSheet(m?: Machine) { const wind = document.querySelector<HTMLElement>('#sheet .gauge.wind i'); if (wind && m) wind.style.width = `${Math.round((100 * m.air!) / AIR_MAX)}%`; const g = document.querySelector<HTMLElement>('#sheet .gauge.live i'); if (g && m) { const d = defOf(m), l = this.sim.lines.get(m.id); g.style.width = d.kind === 'station' ? `${l ? Math.round((100 * (m.s === 0 ? total(m.c) / d.cap! : m.p! / l.path.length / 10))) : 0}%` : `${Math.round((100 * m.p!) / (d.kind === 'smelt' ? MELTS[m.r!].time * 100 : d.time! * (d.kind === 'maker' ? 100 : 1)))}%`; } }
  craftSheet(): [string, Node[]] {
    const sim = this.sim, me = this.me, list = Object.entries(RECIPES).filter(([k, r]) => sim.unlocked(k) && !(r.tool && me.tools[r.tool])), tools = (Object.keys(me.tools) as Tool[]);
    return ['作る', [...list.reverse().map(([k, r]) => { const can = sim.can(me, r.cost), go = (n: number) => () => this.s.send({ k: 'craft', r: k, n }); return h('div', { class: 'item', 'data-k': k }, this.icon(r.item || r.tool!, 'big'), h('div', {}, h('div', { class: 't' }, r.name + (r.item ? `　${sim.have(me, r.item)}` : '')), h('div', { class: 's' }, r.note), this.chips(r.cost)), h('div', { class: 'acts' }, h('button', { class: 'go', disabled: !can, onclick: go(1) }, '作る'), r.item ? h('button', { disabled: !can, onclick: go(10) }, 'まとめて') : null)); }),
      ...(list.length ? [] : [h('p', { class: 'msg' }, 'まだ作れる物はありません。先に石ころを拾いましょう。')]), ...(tools.length ? [h('div', { class: 'item' }, h('span', {}), h('div', { class: 's' }, `持っている道具: ${tools.map(t => RECIPES[t].name).join('、')}`))] : [])]];
  }
  buildSheet(): [string, Node[]] {
    const sim = this.sim, me = this.me, list = Object.entries(BUILDS).filter(([k]) => sim.unlocked(k)).reverse(); if (!list.length) return ['建てる', [h('p', { class: 'msg' }, 'まだ建てられる物はありません。上の目標を進めると増えます。')]];
    return ['建てる', [...list.map(([k, d]) => h('div', { class: 'item', 'data-k': k }, this.pic(k), h('div', {}, h('div', { class: 't' }, d.name), h('div', { class: 's' }, d.note), this.chips(d.cost)), h('div', { class: 'acts' }, h('button', { class: sim.can(me, d.cost) ? 'go' : '', onclick: () => this.beginTool(k) }, LINE.has(k) ? '引く' : '置く')))),
      ...(sim.w.m.length ? [h('div', { class: 'btns' }, h('button', { class: 'quiet', onclick: () => this.beginTool('erase') }, 'なぞって片付ける（材料は全部戻る）'))] : [])]];
  }
  techSheet(): [string, Node[]] {
    const g = this.sim.w.goal; return ['技術', [h('p', { class: 'dim msg' }, '困りごとを解くと、次の技術が見つかります。'), h('ul', { class: 'chain' }, ...GOALS.slice(0, g + 1).map((q, i) => h('li', { class: i < g ? 'done' : 'now' }, h('div', { class: 'q' }, q.problem), h('div', { class: 'a' }, i < g ? q.got : q.todo))), ...(g < GOALS.length - 1 ? [h('li', {}, h('div', { class: 'q' }, `この先に、あと${GOALS.length - 1 - g}個の困りごと`))] : [])),
      h('p', { class: 'dim' }, `これからの時代: ${ERAS.map((e, i) => `${i + 1} ${e}`).join('、')}。この試作では、6の石炭と蒸気までを遊べます。水車は、銅と鉄より先に出てきます。`)]];
  }
  // 強化する所。ベルトは、つながっている分をまとめて強化する
  upBlock(m: Machine): Node[] {
    const sim = this.sim, all = BUILDS[m.b].up; if (!all || !sim.unlocked('upgrade') || (BUILDS[m.b].kind === 'site' && !m.done)) return []; const u = sim.upgrade(m); if (!u) return [h('p', { class: 'dim', 'data-k': 'max' }, '最高のレベルまで強化しました。')];
    const can = sim.can(this.me, u.cost); return [h('div', { class: 'upg', 'data-k': 'up' + u.lv }, h('div', { class: 't' }, `レベル${u.lv}に強化　${u.note}`), BELTS.has(m.b) ? h('div', { class: 's' }, `つながっているベルト${u.all.length}マスを、まとめて強化します`) : null, this.chips(u.cost), h('button', { class: 'go', disabled: !can, onclick: () => this.s.send({ k: 'up', id: m.id, lv: u.lv }) }, can ? '強化する' : '材料が足りません'))];
  }
  machineSheet(m: Machine): [string, Node[]] {
    const sim = this.sim, me = this.me, d = defOf(m), lv = m.lv || 1, name = d.name + (lv > 1 ? `　レベル${lv}` : ''), put = (item: Item, n: number) => () => this.s.send({ k: 'put', id: m.id, item, n }), take = (item: Item, n: number) => () => this.s.send({ k: 'take', id: m.id, item, n });
    const up = this.upBlock(m), row = (i: Item, label: string, v: string) => h('div', { class: 'line' }, this.icon(i), label, h('b', {}, v));
    const net = sim.netInfo.get(m.id), rate = sim.net.get(m.id) || 0;
    if (d.kind === 'burner') {
      const from = d.from || BAKE.from, to = d.to || BAKE.to, A = ITEMS[from].name, Z = ITEMS[to].name, own = !!d.self, clay = m.in![from] || 0, out = m.out![to] || 0, hc = sim.have(me, from), room = sim.room(m, from), busy = sim.busy(m), st = busy ? '焼いています' : out >= d.capOut! ? `焼けた${Z}を取り出してください` : clay && !m.fuel && !own ? '燃料がなくて止まっています' : !clay ? `${A}を入れてください` : '';
      const fuels = own ? [] : (Object.keys(FUEL) as Item[]).filter(i => sim.have(me, i) > 0);
      return [name, [h('p', { class: 'msg ' + (busy ? 'good' : clay && !m.fuel && !own ? 'badt' : '') }, st), h('div', { class: 'gauge live' }, h('i', {})), row(from, A, `${num(clay)} / ${num(d.capIn!)}`), own ? null! : row(m.b === 'fire' ? 'twig' : 'log', '燃料', `あと${m.fuel! + (m.p! > 0 ? 1 : 0)}個ぶん`), row(to, `焼けた${Z}`, `${num(out)} / ${num(d.capOut!)}`),
        h('div', { class: 'btns' }, out ? h('button', { class: 'go', 'data-k': 'take', onclick: take(to, 9999) }, `${Z}を取り出す`) : null, h('button', { class: out ? '' : 'go', 'data-k': 'clay', disabled: !hc || room <= 0, onclick: put(from, 9999) }, hc ? `${A}を入れる（${num(Math.min(hc, Math.max(0, room)))}）` : `${A}を持っていません`), ...fuels.map(i => h('button', { 'data-k': i, disabled: sim.room(m, i) <= 0, onclick: put(i, m.b === 'fire' ? 2 : 5 * [1, 4, 20][lv - 1]) }, `${ITEMS[i].name}をくべる`)), fuels.length || own ? null : h('button', { 'data-k': 'none', disabled: true }, '燃料の枝か丸太がありません')), ...up].filter(Boolean)];
    }
    if (d.kind === 'smelt') {
      const c = MELTS[m.r!], cost = costList(c.cost), out = total(m.out), air = m.air || 0, wind = !d.power, busy = sim.busy(m), short = cost.filter(([i, n]) => (m.in![i] || 0) < n), full = out + c.n > d.capOut!, list = d.melts!.filter(k => k === 'ironc' ? !!sim.w.stats['got.coal'] : BUILDS[m.b].hide || sim.w.goal >= gi(k));
      const st = busy ? `${c.name}をとかしています` : full ? `できた${c.name}を取り出してください` : short.length ? `${short.map(([i]) => ITEMS[i].name).join('と')}が足りません` : wind ? '風がなくて止まっています' : '力が届いていません。木の軸でつなぎます';
      // 今ある材料で、いっぺんに何回ぶん入れられるか
      let sets = 1e9; for (const [i, n] of cost) sets = Math.min(sets, Math.floor(((m.in![i] || 0) + sim.have(me, i)) / n), Math.floor(d.capIn! / n)); const add = cost.map(([i, n]) => [i, Math.max(0, n * sets - (m.in![i] || 0))] as [Item, number]).filter(q => q[1] > 0), miss = cost.filter(([i, n]) => (m.in![i] || 0) + sim.have(me, i) < n);
      return [name, [list.length > 1 ? h('div', { class: 'tabs' }, ...list.map(k => h('button', { 'data-k': 'm-' + k, class: m.r === k ? 'go' : 'quiet', onclick: () => this.s.send({ k: 'set', id: m.id, r: k }) }, this.icon(MELTS[k].to), MELTS[k].name))) : null!,
        h('p', { class: 'msg ' + (busy ? 'good' : 'badt') }, st), h('div', { class: 'gauge live' }, h('i', {})), ...cost.map(([i, n]) => row(i, `${ITEMS[i].name}　1回に${n}`, `${num(m.in![i] || 0)} / ${num(d.capIn!)}`)), row(c.to, `できた${c.name}　1回に${c.n}`, `${num(m.out![c.to] || 0)} / ${num(d.capOut!)}`),
        ...(wind ? [h('div', { class: 'line' }, this.icon('wind'), '風', h('b', {}, air ? '届いています' : 'ありません')), h('div', { class: 'gauge wind' }, h('i', {}))] : net ? [row('power' as Item, '使う力 / 届く力', `${net.use} / ${net.have}`)] : []),
        h('div', { class: 'btns' }, wind ? h('button', { 'data-k': 'pump', class: !short.length && !air ? 'go' : '', onclick: () => { this.s.send({ k: 'pump', id: m.id }); this.snd.play('pump', 1, 90); } }, 'ふいごを押す') : null, out ? h('button', { class: 'go', 'data-k': 'take', onclick: () => { for (const [i] of costList(this.sim.byId.get(m.id)?.out || {})) this.s.send({ k: 'take', id: m.id, item: i, n: 9999 }); } }, '取り出す') : null, h('button', { 'data-k': 'fill', class: short.length && add.length ? 'go' : '', disabled: !add.length, onclick: () => { for (const [i, n] of add) this.s.send({ k: 'put', id: m.id, item: i, n }); } }, add.length ? `材料を入れる（${num(sets)}回ぶん）` : miss.length ? `${miss.map(([i]) => ITEMS[i].name).join('と')}がありません` : '材料はいっぱいです')), ...up].filter(Boolean)];
    }
    if (d.kind === 'bellows') {
      const next = sim.around(m).some(([x, y]) => { const n = sim.machineAt(x, y); return !!n && n.air !== undefined && !BUILDS[n.b].power; });
      return [name, [h('p', { class: 'msg ' + (next && rate ? 'good' : 'badt') }, !next ? '炉がとなりにありません。炉にくっつけて置き直します' : !rate ? '水車の力が届いていません。木の軸でつなぎます' : rate < 100 ? `力が足りず、${rate}%の速さで風を送っています` : '炉に風を送っています'), net ? row('power' as Item, '使う力 / 届く力', `${net.use} / ${net.have}`) : null!].filter(Boolean)];
    }
    if (d.kind === 'store') {
      const items = costList(m.in!), mine = costList(me.bag), fits = mine.some(([i]) => sim.room(m, i) > 0);
      return [name, [h('div', { class: 'line' }, 'しまえる数', h('b', {}, `1種類につき ${num(d.cap!)}個`)), items.length ? h('div', { class: 'grid' }, ...items.map(([i, k]) => h('button', { 'data-k': i, onclick: take(i, 10) }, this.icon(i), h('span', {}, ITEMS[i].name, h('b', { class: k >= d.cap! ? 'fullt' : '' }, k >= d.cap! ? `${num(k)} 満` : num(k)))))) : h('p', { class: 'msg' }, 'まだ空です。'), items.length ? h('p', { class: 'dim' }, '触ると10個ずつ取り出します。中の材料は、取り出さなくても作る時に使えます。') : null!,
        h('div', { class: 'btns' }, h('button', { class: 'go', disabled: !fits, onclick: () => { for (const [i, k] of costList(this.me.bag)) this.s.send({ k: 'put', id: m.id, item: i, n: k }); } }, '持ち物を全部しまう')), ...up].filter(Boolean)];
    }
    if (d.kind === 'site' && !m.done) {
      const needs = costList(d.needs!).filter(([i, n]) => (m.in![i] || 0) < n), ready = needs.filter(([i]) => sim.have(me, i) > 0);
      return [name, [h('p', { class: 'msg' }, 'みんなで材料を運び込むと完成します。倉庫の中の材料も使えます。'), ...costList(d.needs!).map(([i, n]) => { const v = m.in![i] || 0; return h('div', {}, row(i, ITEMS[i].name, `${v} / ${n}`), h('div', { class: 'gauge' }, h('i', { style: `width:${(100 * v) / n}%` }))); }), h('div', { class: 'btns' }, h('button', { class: 'go', disabled: !ready.length, onclick: () => { for (const [i, n] of costList(d.needs!)) if (this.sim.have(this.me, i) > 0 && this.sim.room(this.sim.byId.get(m.id) || m, i) > 0) this.s.send({ k: 'put', id: m.id, item: i, n }); } }, ready.length ? 'ある分を運び込む' : '運び込める材料がありません')), ...up]];
    }
    if (BELTS.has(m.b)) {
      const known = ITEM_IDS.filter(i => i === m.r || (sim.w.stats['got.' + i] || 0) > 0 || (sim.w.stats['auto.' + i] || 0) > 0 || sim.w.m.some(q => q.b === 'store' && q.in![i])), at0 = (dx: number, dy: number) => sim.machineAt(m.x + dx, m.y + dy), side = [at0(0, -1), at0(1, 0), at0(0, 1), at0(-1, 0)];
      const pick = () => h('div', { class: 'grid' }, ...known.map(i => h('button', { 'data-k': 'r-' + i, class: m.r === i ? 'on' : '', 'aria-pressed': m.r === i ? 'true' : 'false', onclick: () => this.s.send({ k: 'set', id: m.id, r: sim.byId.get(m.id)?.r === i ? 'none' : i }) }, this.icon(i), h('span', {}, ITEMS[i].name, m.b === 'outlet' ? h('b', {}, num(sim.w.m.reduce((n, q) => n + (q.b === 'store' && sim.around(m).some(([x, y]) => sim.machineAt(x, y) === q) ? q.in![i] || 0 : 0), 0))) : null)))), who = m.r && ITEMS[m.r as Item] ? ITEMS[m.r as Item].name : '';
      if (m.b === 'split') { const n = side.filter((q, a) => !!q && (sim.flows(m, q, a) || (!BELTS.has(q.b) && !!q.in))).length; return [name, [h('p', { class: 'msg ' + (n > 1 ? 'good' : 'badt') }, n > 1 ? `${n}つの先へ、1つずつ順番に流します。詰まった先は飛ばします。` : '分ける先が足りません。ここから横へ、ベルトをなぞって引きます。'), h('div', { class: 'btns' }, h('button', { class: n > 1 ? '' : 'go', 'data-k': 'draw', onclick: () => this.beginTool('belt') }, 'ベルトを引く')), ...up]]; }
      if (m.b === 'sort') return [name, [h('p', { class: 'msg ' + (who ? 'good' : 'badt') }, who ? `${who}だけを横へ出し、ほかはまっすぐ流します。` : '横へ出す素材を選んでください。'), pick(), h('div', { class: 'btns' }, h('button', { 'data-k': 'draw', onclick: () => this.beginTool('belt') }, 'ベルトを引く')), ...up]];
      if (m.b === 'outlet') {
        const st = side.some(q => q?.b === 'store'), to = side.some((q, a) => !!q && q.b !== 'store' && (sim.flows(m, q, a) || (!BELTS.has(q.b) && !!q.in && (!m.r || accepts(sim, q, m.r as Item)))));
        return [name, [h('p', { class: 'msg ' + (st && who && to ? 'good' : 'badt') }, !st ? 'となりに倉庫がありません。倉庫にくっつけて置き直します。' : !who ? '倉庫から出す素材を選んでください。' : !to ? `${who}を出す先がありません。ここからベルトを引きます。` : `${who}を、倉庫から出し続けます。`), pick(), h('p', { class: 'dim' }, '炉へ材料を送る時は、材料ごとに別のベルトにすると詰まりません。'), h('div', { class: 'btns' }, h('button', { class: st && who && !to ? 'go' : '', 'data-k': 'draw', onclick: () => this.beginTool('belt', sim.byId.get(m.id)) }, 'ベルトを引く')), ...up]];
      }
      if (m.b === 'under') { const e = sim.byId.get(sim.tun.get(m.id)!), n = e ? Math.abs(e.x - m.x) + Math.abs(e.y - m.y) - 1 : 0; return [name, [h('p', { class: 'msg ' + (e ? 'good' : 'badt') }, e ? `${m.r === 'in' ? '入り口' : '出口'}です。地下を${n}マスくぐっています。` : m.r === 'in' ? '出口が見つかりません。ここから先へ、もう一度なぞって引きます。' : '入り口が見つかりません。もう一度なぞって引きます。'), h('p', { class: 'dim' }, `このレベルでは${d.reach}マスまでくぐれます。強化した分だけ、遠くまでくぐれます。`), ...up]]; }
      const can = (b: string) => sim.unlocked(b) ? h('div', { class: 'item', 'data-k': 'to-' + b }, this.pic(b), h('div', {}, h('div', { class: 't' }, `ここを${BUILDS[b].name}にする`), this.chips(BUILDS[b].cost)), h('div', { class: 'acts' }, h('button', { disabled: !sim.can(me, BUILDS[b].cost), onclick: () => this.s.send({ k: 'build', b, x: m.x, y: m.y }) }, '置く'))) : null!;
      return [name, [h('p', { class: 'msg' }, lv > 1 ? `${d.up![lv - 2].note}になっています。` : `${d.note}。`), can('split'), can('sort'), ...up].filter(Boolean)];
    }
    if (d.kind === 'steam') {
      const coal = m.in!.coal || 0, hc = sim.have(me, 'coal'), room = sim.room(m, 'coal'), pump = m.b === 'pump', wet = pump || sim.wet.has(m.id), lit = coal || m.p, use = pump || !!net?.use;
      const st = !wet ? (!lit ? '水も石炭もありません' : this.joined(m) ? 'つながっているポンプが止まっているか、足りません' : '水が届いていません。ポンプからパイプを引きます') : !lit ? '石炭がなくて止まっています' : pump ? '地下の水をくみ上げています' : use ? '力を出しています' : '湯がわいています。木の軸で機械につなぎます';
      const near = pump ? sim.w.m.filter(q => BUILDS[q.b].deep && sim.dry.has(q.id) && Math.max(Math.abs(q.x - m.x), Math.abs(q.y - m.y)) <= DRY).length : 0;
      return [name, [h('p', { class: 'msg ' + (wet && lit ? 'good' : 'badt') }, st), h('div', { class: 'gauge live' }, h('i', {})), row('coal', '石炭', `${num(coal)} / ${num(d.capIn!)}`), pump ? h('div', { class: 'line' }, '送れる水', h('b', {}, `蒸気機関${WET}台分`)) : h('div', { class: 'line' }, this.icon('pipe'), '水', h('b', {}, wet ? '届いています' : 'ありません')), pump ? h('div', { class: 'line' }, '水をぬいている採掘機', h('b', {}, `${near}台`)) : row('power' as Item, '使う力 / 届く力', `${net?.use || 0} / ${net?.have || 0}`),
        h('div', { class: 'btns' }, h('button', { class: lit ? '' : 'go', 'data-k': 'coal', disabled: !hc || room <= 0, onclick: put('coal', 9999) }, room <= 0 ? '石炭はいっぱいです' : hc ? `石炭を入れる（${num(Math.min(hc, room))}）` : '石炭を持っていません')), h('p', { class: 'dim' }, pump ? `石炭1個で1分動きます。まわり${DRY}マスまでの採掘機が、深く掘れるようになります。` : '石炭1個で20秒動きます。力を使う機械がない時は、石炭を使いません。くっついたポンプと、石炭を分け合います。'), ...up].filter(Boolean)];
    }
    if (d.kind === 'station') {
      const load = m.r === 'load', l = sim.lines.get(m.id), box = (load ? m.in : m.out)!, items = costList(box), from = load ? 0 : sim.w.m.filter(q => sim.lines.get(q.id)?.to === m.id).length, mine = costList(me.bag).some(([i]) => sim.room(m, i) > 0);
      const st = load ? (!l ? '線路が、降ろす駅までつながっていません' : m.s === 1 ? '機関車が荷物を運んでいます' : m.s === 2 ? '機関車が帰ってきます' : total(m.c) ? '荷物を積んでいます' : '荷物が届くのを待っています') : from ? 'つながっています。届いた物を、となりの倉庫や機械に入れます' : '線路が、積む駅までつながっていません';
      return [name, [h('div', { class: 'tabs' }, ...([['load', '積む駅'], ['drop', '降ろす駅']] as const).map(([k, t]) => h('button', { 'data-k': 's-' + k, class: m.r === k ? 'go' : 'quiet', onclick: () => this.s.send({ k: 'set', id: m.id, r: k }) }, t))), h('p', { class: 'msg ' + (l || from ? 'good' : 'badt') }, st), load ? h('div', { class: 'gauge live' }, h('i', {})) : null!,
        load ? h('div', { class: 'line' }, '機関車の荷物', h('b', {}, `${num(total(m.c))} / ${num(d.cap!)}`)) : null!, items.length ? h('div', { class: 'grid' }, ...items.map(([i, k]) => h('button', { 'data-k': i, onclick: take(i, 9999) }, this.icon(i), h('span', {}, ITEMS[i].name, h('b', {}, num(k)))))) : h('p', { class: 'dim' }, load ? '採掘機やベルトをくっつけると、荷物が集まります。' : '今は空です。'),
        load ? h('div', { class: 'btns' }, h('button', { class: 'go', disabled: !mine, onclick: () => { for (const [i, k] of costList(this.me.bag)) this.s.send({ k: 'put', id: m.id, item: i, n: k }); } }, '持ち物を全部のせる')) : null!, ...up].filter(Boolean)];
    }
    if (d.kind === 'maker') {
      const it = itemOf(m), out = m.out![it] || 0, full = out >= d.capOut!, dry = !d.deep || sim.dry.has(m.id), st = !dry ? `地下の水がぬけていません。${DRY}マス以内で蒸気ポンプを動かします` : !rate ? (d.deep ? '力が届いていません。蒸気機関から木の軸でつなぎます' : '力が届いていません。木の軸でつなぎます') : full ? (d.deep ? 'いっぱいで止まっています。ベルトか駅をくっつけて運びます' : 'いっぱいで止まっています。ベルトで倉庫へ運びます') : rate < 100 ? `力が足りず、${rate}%の速さで動いています` : '動いています';
      return [name, [h('p', { class: 'msg ' + (rate && dry && !full ? 'good' : 'badt') }, st), h('div', { class: 'gauge live' }, h('i', {})), row(it, `できた${ITEMS[it].name}`, `${out} / ${d.capOut}`), row(it, '1分に作る数', `${dry ? Math.round((600 / d.time!) * rate / 100) : 0}個`), net && net.have ? row('power' as Item, '使う力 / 届く力', `${net.use} / ${net.have}`) : null!, h('div', { class: 'btns' }, h('button', { class: 'go', disabled: !out, onclick: take(it, 9999) }, '取り出す')), ...up].filter(Boolean)];
    }
    return [name, [h('p', { class: 'msg' }, lv > 1 ? `${d.up![lv - 2].note}${d.power ? 'を出しています' : 'になっています'}。` : `${d.note}。`), net ? row('power' as Item, '使う力 / 届く力', `${net.use} / ${net.have}`) : null!, net && net.use > net.have && net.have ? h('p', { class: 'badt msg' }, '機械が多くて力が足りません。水車か蒸気機関を強化するか、増やしてつなぎます。') : null!, ...up].filter(Boolean)];
  }
  menuSheet(): [string, Node[]] {
    const slots = h('div', {}); this.store.list(this.s.id).then(l => slots.append(...(l.length ? l.map(i => h('div', { class: 'item' }, h('span', {}), h('div', {}, h('div', { class: 't' }, new Date(i.at).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' })), h('div', { class: 's' }, `遊んだ時間 ${time(i.play * 100)}`)), h('div', { class: 'acts' }, h('button', { onclick: () => this.confirm('このセーブに戻しますか？', this.s.shared ? '全員の世界が戻ります。今の世界は、控えとして残ります。' : '今の世界は、控えとして残ります。', '戻す', async () => { const f = await this.store.load(this.s.id, i.slot); if (!f) return this.toast('このセーブは読めませんでした'); this.closeSheet(); const q = this.party; if (q && q.role !== 'host') return this.toast('今は友だちのスマホが世界を進めているので、戻せません'); this.s.backup(); const now = this.sim.w.play; if (q) { this.s.sim = new Sim(f.world); this.sim.w.play = now; q.restart(); this.goalSig = this.bagSig = ''; this.w.unstick(); } else { this.begin(f.id, f.world, this.s.epoch + 1); this.sim.w.play = now; } this.s.save(); this.toast('前のセーブに戻しました'); }) }, '戻す')))) : [h('p', { class: 'dim' }, '控えは、遊んでいる間に5分ごとに自動で残ります。')])));
    const p = this.party, friends = p ? [...p.hi].filter(([k]) => p.net.peers.has(k)).map(([k, v]) => { const q = p.net.peers.get(k)!; return h('div', { class: 'line' }, `${v.name}さん`, h('b', { class: p.net.alive(k) ? 'good' : 'dim' }, p.net.alive(k) ? 'つながっています' : q.away ? '画面を離れています' : 'つなぎ直しています')); }) : [];
    const others = prefs.worlds().filter(w => w.id !== this.s.id);
    return ['設定', [h('h2', {}, '友だちと遊ぶ'), ...friends, h('p', { class: 'dim' }, this.s.shared ? '誰かが遊んでいる時に、招待リンクから入れます。全員が閉じている間も、機械は8時間まで働きます。右上の「話す」で、文字を送り合えます。' : '招待リンクを送ると、4人まで同じ世界で遊べます。'), h('div', { class: 'btns' }, h('button', { class: 'go', onclick: () => { this.closeSheet(); this.invite(); } }, this.s.shared ? '招待リンクを送る' : '友だちを招待する'), this.s.shared ? h('button', { onclick: () => { const name = h('input', { id: 'name', maxlength: '8' }); name.value = prefs.name; const c = this.cover(h('h2', {}, '名前を変える'), name, h('div', { class: 'btns' }, h('button', { class: 'go', onclick: () => { prefs.name = name.value.trim() || '名なし'; c.remove(); this.setName(); } }, '決定'))); } }, `名前: ${prefs.name}`) : null), h('h2', {}, 'セーブ'), h('p', { class: 'dim' }, `遊んだ時間 ${time(this.sim.w.play * 100)}。約20秒ごとと、画面を閉じる時に、この端末へ自動で保存します。`), h('div', { class: 'btns' }, h('button', { onclick: () => { this.sync(true); this.toast(this.s.save() ? '保存しました' : '保存できませんでした。端末の空きを確かめてください'); } }, '今すぐ保存'), h('button', { onclick: () => { this.v.k = this.zoom0(); prefs.zoom = 0; this.closeSheet(); } }, '大きさを元に戻す')), h('p', { class: 'dim' }, '2本の指で広げると大きく、つまむと小さく見えます。'), ...this.volBlock(), h('h2', {}, '前のセーブ'), slots,
      ...(others.length ? [h('h2', {}, 'ほかの世界'), ...others.map(w => h('div', { class: 'item' }, h('span', {}), h('div', {}, h('div', { class: 't' }, w.shared ? '友だちとの世界' : '1人の世界'), h('div', { class: 's' }, `遊んだ時間 ${time(w.play * 100)}、最後は${new Date(w.at).toLocaleDateString('ja-JP')}`)), h('div', { class: 'acts' }, h('button', { onclick: () => { this.s.save(); prefs.last = w.id; location.reload(); } }, '開く'))))] : []),
      h('div', { class: 'btns' }, h('button', { class: 'warn', onclick: () => this.confirm('新しい世界を始めますか？', '最初から始まります。今の世界は「ほかの世界」から開けます。', '始める', () => { this.closeSheet(); this.s.save(); this.party?.stop(); this.begin(rid(16), newWorld(7), 1); prefs.last = this.s.id; this.s.save(); }) }, '新しい世界を始める')), h('p', { class: 'dim' }, `${APP_NAME} 試作 版 __VERSION__`), h('div', { class: 'btns' }, h('button', { class: 'quiet', onclick: () => this.reopen() }, '開き直す（新しい版にする）'))]];
  }
  volBlock(): Node[] {
    const LV: [string, number][] = [['切', 0], ['小', 30], ['中', 60], ['大', 100]], names: [keyof Vol, string][] = [['se', '効果音'], ['env', '機械と川の音'], ['bgm', 'BGM']], box = h('div', { id: 'vols' });
    const draw = () => box.replaceChildren(...names.map(([k, n]) => h('div', { class: 'vol' }, h('span', {}, n), h('div', { class: 'tabs' }, ...LV.map(([t, v]) => h('button', { 'data-k': k + v, class: this.snd.vol[k] === v ? 'go' : 'quiet', 'aria-label': `${n} ${t}`, onclick: () => { const q = { ...this.snd.vol, [k]: v }; prefs.vol = q; this.snd.set(q); draw(); if (k === 'se') this.snd.play('put'); } }, t)))))); draw();
    return [h('h2', {}, '音'), box, h('p', { class: 'dim' }, 'スマホを消音にしていると、鳴らないことがあります。')];
  }
  confirm(title: string, text: string, yes: string, f: () => void) { const c = this.cover(h('h2', {}, title), h('p', {}, text), h('div', { class: 'btns' }, h('button', { class: 'warn', onclick: () => { c.remove(); f(); } }, yes), h('button', { class: 'quiet', onclick: () => c.remove() }, 'やめる'))); }
  // ベルトの新しい部品の案内。使えるようになっている人に、一度だけ見せる
  beltNews() {
    if (prefs.seen('belts') || !this.sim.unlocked('split')) return; prefs.see('belts'); const row = (b: string, t: string) => h('div', { class: 'item' }, this.pic(b), h('div', {}, h('div', { class: 't' }, BUILDS[b].name), h('div', { class: 's' }, t)), h('span', {}));
    const c = this.cover(h('h2', {}, 'ベルトの部品が増えました'), row('split', 'ベルトの途中に置くと、先が分かれます。'), row('under', '線がほかのベルトと交わると、自動で地下をくぐります。'), ...(this.sim.unlocked('sort') ? [row('sort', '選んだ素材だけを、横へ出します。'), row('outlet', '選んだ素材を、倉庫からベルトへ出します。')] : []), h('p', { class: 'dim' }, '「建てる」の木のベルトを開くと、ほかの部品へも切りかえられます。'), h('div', { class: 'btns' }, h('button', { class: 'go', onclick: () => c.remove() }, 'わかった')));
  }
  showAway() { const a = this.s.awayInfo; if (!a) return; this.s.awayInfo = null; this.goalSig = ''; const c = this.cover(h('h2', {}, '留守の間にできた物'), h('p', {}, `${time(a.ms)}ぶん、機械が働きました。${a.capped ? '（進むのは8時間までです）' : ''}`), h('div', { class: 'chips' }, ...a.gain.map(([i, n]) => h('span', { class: 'chip ok' }, this.icon(i), `${ITEMS[i].name} +${num(n)}`))), a.full ? h('p', { class: 'dim' }, '途中で倉庫がいっぱいになった物があります。倉庫を触って強化すると、もっとたまります。') : null, a.noFuel ? h('p', { class: 'dim' }, 'かまどは燃料が切れて止まっています。') : null, a.noCoal ? h('p', { class: 'dim' }, '石炭が切れて止まった、蒸気の機械があります。採掘機にくっつけて置くと、石炭がそのまま入ります。') : null, h('div', { class: 'btns' }, h('button', { class: 'go', onclick: () => c.remove() }, '続ける'))); }
  // 時代の終わりの画面
  finish(id: string) {
    const st = this.sim.w.stats, chip = (i: string, t: string) => h('span', { class: 'chip' }, this.icon(i), t), stone = chip('stone', `機械が割った石 ${num(st['auto.stone'] || 0)}`), iron = chip('iron', `作った鉄 ${num(st['got.iron'] || 0)}`);
    const [title, text, chips, next] = ({
      big: ['大水車が回り始めました！', '何も持っていなかった所から、川の力で動く工場ができました。次は、装置を触って強化できます。', [stone], '大水車には、機械を10台つなげます。'],
      blast: ['製鉄炉に火が入りました！', '石ころを拾う所から始めて、鉄をたくさん作れる工場になりました。次は、地面の下の黒い石を探します。', [stone, iron], '木の軸で水車の力を届け、鉄鉱石と木炭を入れると動きます。'],
      works: ['蒸気の工場が動き始めました！', '川のない所でも、石炭と水で工場が動くようになりました。今の試作の目標は、これで全部です。', [chip('coal', `機械が掘った石炭 ${num(st['auto.coal'] || 0)}`), chip('part', `鉄道で運んだ荷物 ${num(st['rail.moved'] || 0)}`), iron], '蒸気機関の力を届け、鉄と青銅を入れると、部品とパイプを作り続けます。このまま工場を広げて遊べます。'],
    } as Record<string, [string, string, HTMLElement[], string]>)[id];
    const c = this.cover(h('h2', {}, title), h('p', {}, text), h('div', { class: 'chips' }, h('span', { class: 'chip' }, `遊んだ時間 ${time(this.sim.w.play * 100)}`), ...chips), h('p', { class: 'dim' }, next), h('div', { class: 'btns' }, h('button', { class: 'go', onclick: () => c.remove() }, '続けて遊ぶ')));
  }
  openMachine(id: number) { const m = this.sim.byId.get(id); if (!m) return; if (m.b === 'shaft' || m.b === 'bridge' || m.b === 'pipe' || m.b === 'rail') return; if (m.b === 'belt' && !this.sim.unlocked('upgrade')) return; this.openSheet('machine', id); }

  // ---- 全体の地図 ----
  mapOn = false; mapBox: HTMLCanvasElement | null = null;
  openMap() {
    this.closeSheet(); this.closeChat(); this.w.stop(); this.stick = null; this.mapOn = true; this.snd.play('open'); const el = $('map'), c = mk(this.atlas.size, this.atlas.size); this.mapBox = c; c.className = 'atlas';
    c.addEventListener('click', e => { const r = c.getBoundingClientRect(); this.goTo(Math.floor(((e.clientX - r.left) / r.width) * W), Math.floor(((e.clientY - r.top) / r.height) * H)); });
    const key = (color: string, t: string) => h('span', {}, h('i', { style: `background:${color}` }), t), C = this.atlas.key;
    el.replaceChildren(h('div', { class: 'head' }, h('h2', {}, '地図'), h('button', { class: 'quiet', onclick: () => this.closeMap() }, '閉じる')), h('div', { class: 'frame' }, c), h('div', { class: 'keys' }, key(C.me, '自分'), this.party && this.party.count > 1 ? key(C.mate, '友だち') : null, this.mark ? key(C.goal, '次に行く所') : null, key(C.mach, '装置'), key(C.copper, '銅鉱石'), key(C.tin, 'すず鉱石'), key(C.iron, '鉄鉱石'), key(C.coal, '石炭'), this.sim.unlocked('rail') ? key(C.rail, '線路') : null, key(C.rock, '石'), key(C.clay, '粘土')), h('p', { class: 'dim' }, '行きたい所を触ると、そこまで歩きます。'));
    el.hidden = false; this.drawMap();
  }
  closeMap() { if (!this.mapOn) return; this.mapOn = false; this.mapBox = null; $('map').hidden = true; $('map').replaceChildren(); }
  drawMap() { if (this.mapBox) this.atlas.draw(this.mapBox.getContext('2d')!, this.sim, this.people(), this.mark); }
  goTo(x: number, y: number) { const p = this.w.route((a, b) => Math.hypot(a - x, b - y) < 1) || this.w.route((a, b) => Math.hypot(a - x, b - y) < 4); this.closeMap(); if (!p) { this.toast('そこへは歩いて行けません'); return; } this.w.stop(); this.w.path = p; this.w.act = { t: 'go' }; }
  // まわりの音。近い物ほど大きい
  around() {
    const out: Record<string, number> = {}; if (!this.started || this.s.paused || !this.snd.on || !this.snd.vol.env) { this.snd.around(out); return; } const s = this.sim, x0 = this.w.x, y0 = this.w.y, R = 11;
    const add = (k: string, d: number, v: number) => { const q = d < R ? v * (1 - d / R) ** 1.6 : 0; out[k] = 1 - (1 - (out[k] || 0)) * (1 - q); };
    for (const m of s.w.m) { if (Math.abs(m.x - x0) > R + 3 || Math.abs(m.y - y0) > R + 3) continue; const d = BUILDS[m.b]; if (d.w < 2 && m.b !== 'fire') continue; const l = Math.max(0, Math.hypot(m.x + d.w / 2 - x0, m.y + d.h / 2 - y0) - 1.5); if (d.kind === 'source' || (d.kind === 'site' && m.done)) add('wheel', l, .55); else if (d.kind === 'maker') { if (s.busy(m)) add(m.b === 'logger' ? 'saw' : 'crusher', l, m.b === 'digger' ? .25 : .45); } else if (d.kind === 'steam') { if (m.on && (!d.power || s.netInfo.get(m.id)!.use > 0)) add('steam', l, d.power ? .5 : .35); } else if (d.kind === 'burner' || d.kind === 'smelt') { if (s.busy(m)) add('fire', l, m.b === 'fire' ? .35 : .5); } else if (d.kind === 'bellows' && s.net.get(m.id)) add('bellows', l, .4); }
    for (const [id, l] of s.lines) { const m = s.byId.get(id)!; if (!m.s) continue; const i = l.path[Math.max(0, Math.min(l.path.length - 1, Math.floor((m.s === 2 ? l.path.length * 10 - m.p! : m.p!) / 10)))]; add('train', Math.hypot((i % W) + .5 - x0, ((i / W) | 0) + .5 - y0), .55); }
    let wd = 99; const cx = Math.floor(x0), cy = Math.floor(y0); for (let y = cy - 9; y <= cy + 9; y++) for (let x = cx - 9; x <= cx + 9; x++) if (inMap(x, y) && (s.map.terr[at(x, y)] === T.water || s.map.terr[at(x, y)] === T.shallow)) wd = Math.min(wd, Math.hypot(x + .5 - x0, y + .5 - y0)); if (wd < 99) add('river', wd, .6);
    this.snd.around(out);
  }

  // ---- 文字で話す ----
  chatOn = false; unread = 0; typing = false; camY = 0; fullH = 0; fullW = 0; says = new Map<string, { s: string; until: number }>();
  saying(pid: string) { const q = this.says.get(pid); if (!q) return undefined; if (q.until < this.now) { this.says.delete(pid); return undefined; } return q.s; }
  bubble(l: Line) { this.says.set(l.by, { s: short(l.s, 14), until: this.now + 6 }); }
  heard(l: Line, old: boolean) {
    if (!old) { this.bubble(l); if (l.by !== this.s.me) this.snd.play('talk'); } if (this.chatOn) { if (old) this.fillChat(); else this.addLine(l); return; } if (l.by !== this.s.me) this.unread++; this.netHud(); if (old || !this.started) return;
    // 同じ人の知らせは1つだけ出す。続けて来ても画面をふさがない
    const box = $('toasts'), key = 'talk-' + l.by; for (const c of [...box.children]) if (c.getAttribute('data-k') === key) c.remove(); const e = h('div', { class: 'toast talk', 'data-k': key, onclick: () => this.openChat() }, h('b', {}, l.name), short(l.s, 48)); box.append(e); while (box.children.length > 3) box.firstChild!.remove(); setTimeout(() => e.remove(), 6000);
  }
  openChat() {
    if (!this.party || this.chatOn) return; this.closeSheet(); this.closeMap(); this.w.stop(); this.stick = null; this.chatOn = true; this.unread = 0; for (const c of [...$('toasts').children]) if (c.getAttribute('data-k')) c.remove();
    const el = $('chat'), box = h('input', { id: 'words', maxlength: String(MAX_TEXT), autocomplete: 'off', enterkeyhint: 'send', placeholder: '友だちに送る言葉', 'aria-label': '友だちに送る言葉' }), keep = (e: Event) => e.preventDefault();
    const send = () => { const p = this.party; if (!p || !box.value.trim()) return; const l = p.say(box.value); if (l === 'empty') { box.value = ''; return; } if (l === 'fast') { this.toast('少し待ってから送ってください'); return; } box.value = ''; this.bubble(l); this.addLine(l); box.focus(); };
    // 変換を決めるためのEnterでは送らない
    box.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); send(); } }); for (const n of ['focus', 'blur']) box.addEventListener(n, () => setTimeout(() => { if (n === 'blur' && !this.focused()) scrollTo(0, 0); this.fit(); }, 60));
    el.replaceChildren(h('div', { class: 'head' }, h('h2', {}, 'チャット'), h('button', { class: 'quiet', onclick: () => this.closeChat() }, '閉じる')), h('div', { class: 'log' }), h('div', { class: 'say' }, box, h('button', { class: 'go', onmousedown: keep, onclick: send }, '送る')));
    el.hidden = false; this.fillChat(); this.netSig = ''; this.netHud(); this.fit();
  }
  closeChat() { if (!this.chatOn) return; this.chatOn = false; const w = $('words') as HTMLInputElement | null; w?.blur(); $('chat').hidden = true; $('chat').replaceChildren(); this.fit(); this.netSig = ''; this.netHud(); }
  focused() { return !!document.activeElement && document.activeElement.id === 'words'; }
  line(l: Line) { const t = new Date(l.at); return h('div', { class: 'say1' + (l.by === this.s.me ? ' mine' : ''), 'data-k': l.id }, h('div', { class: 'who' }, `${l.by === this.s.me ? '' : l.name + '　'}${t.getHours()}:${String(t.getMinutes()).padStart(2, '0')}`), h('div', { class: 'what' }, l.s)); }
  fillChat() { const el = document.querySelector<HTMLElement>('#chat .log'), p = this.party; if (!el || !p) return; el.replaceChildren(h('p', { class: 'dim' }, p.count > 1 ? '全員が画面を閉じると、書いた言葉は消えます。' : '今は1人です。ここに書いておくと、あなたが遊んでいる間に来た友だちに届きます。'), ...p.chat.lines.map(l => this.line(l))); el.scrollTop = el.scrollHeight; }
  addLine(l: Line) { const el = document.querySelector<HTMLElement>('#chat .log'); if (!el) return; const low = el.scrollHeight - el.scrollTop - el.clientHeight < 60 || l.by === this.s.me; el.append(this.line(l)); while (el.children.length > 61) el.children[1].remove(); if (low) el.scrollTop = el.scrollHeight; }
  // キーボードで隠れない所に、入力欄と自分の人を置く
  fit() {
    const vv = window.visualViewport, box = this.ui.getBoundingClientRect(), H0 = box.height || innerHeight, see = vv ? vv.height : innerHeight, top = vv ? vv.offsetTop : 0; if (innerWidth !== this.fullW) { this.fullW = innerWidth; this.fullH = 0; } this.fullH = Math.max(this.fullH, H0, see);
    const kb = this.chatOn && this.focused() && see < this.fullH - 120, el = $('chat'); this.typing = kb; document.body.classList[kb ? 'add' : 'remove']('typing'); if (!this.chatOn) { this.camY = 0; return; }
    el.style.bottom = `${Math.max(0, Math.round(H0 - top - see))}px`; el.style.maxHeight = `${Math.round(see * (kb ? .5 : .55))}px`; const low = document.querySelector<HTMLElement>('#chat .log'); if (low) low.scrollTop = low.scrollHeight;
    const y0 = kb ? top : Math.max(top, this.topY - 24), y1 = top + see - el.getBoundingClientRect().height; this.camY = (innerHeight / 2 - (y0 + Math.max(y1, y0 + 40)) / 2) * this.v.dpr;
  }

  // ---- 建てる ----
  beginTool(b: string, by?: Machine) {
    this.closeSheet(); this.closeMap(); this.closeChat(); this.w.stop(); this.stick = null; const line = LINE.has(b) || b === 'erase', g: Ghost = { b, x: -1, y: -1, ok: false }; if (line) { g.path = []; g.bad = new Set(); } if (b === 'erase') g.erase = new Set();
    this.tool = { b, ghost: g, undo: [] };
    if (!line) { const s = suggestSpot(this.sim, b, by ? by.x + 1 : this.w.x, by ? by.y + 1 : this.w.y); if (s) { this.setGhost(s[0], s[1]); this.v.cx = s[0] + BUILDS[b].w / 2; this.v.cy = s[1] + BUILDS[b].h / 2 + 1; this.tool.sug = true; } }
    else if (b !== 'erase') { const p = suggestLine(this.sim, b, b === 'shaft' || b === 'pipe' || b === 'belt' ? by : undefined); if (p) { g.path = p; this.tool.line = p; this.tool.sug = true; const mid = p[p.length >> 1]; this.v.cx = mid[0] + .5; this.v.cy = mid[1] + 1.5; } }
    $('build').hidden = false; this.hud(); this.toolbar();
  }
  endTool() { this.tool = null; $('build').hidden = true; this.goalSig = ''; this.hud(); }
  setGhost(x: number, y: number) { const t = this.tool!, d = BUILDS[t.b]; t.ghost.x = Math.max(0, Math.min(W - d.w, x)); t.ghost.y = Math.max(0, Math.min(H - d.h, y)); t.ghost.ok = !this.sim.blocked(t.b, t.ghost.x, t.ghost.y); t.sug = false; }
  toolbar() {
    const t = this.tool; if (!t) return; const g = t.ghost, sim = this.sim, me = this.me, el = $('build'), small = (this.v.k * 16) / this.v.dpr < 20; let title: string, msg = '', cost: Node | null = null, ok = false, good = true, run = () => { };
    if (t.b === 'erase') { const n = g.erase!.size; title = '片付ける'; msg = n ? `${n}個を片付けます。材料と中身は全部戻ります` : '片付けたい物を、触るかなぞります'; ok = n > 0; run = () => { this.s.send({ k: 'remove', ids: [...g.erase!] }); g.erase = new Set(); this.toolbar(); }; }
    else {
      const d = BUILDS[t.b]; title = d.name;
      if (t.b === 'belt' || t.b === 'under') {
        const raw = t.line || [], pl = t.b === 'belt' ? planBelt(sim, raw) : { t: raw, why: raw.length === 1 ? '出口にする所まで、まっすぐなぞります' : '', at: 0, split: false, under: raw.length > 1 ? 1 : 0 }, l = sim.lay(pl.t), why = pl.why || l.why, n = pl.t.length, can = costList(l.cost).every(([i, k]) => sim.have(me, i) >= k), bad = pl.why ? raw[pl.at] : l.why ? pl.t[l.i] : undefined;
        g.path = pl.why ? raw : pl.t; g.bad = new Set(bad ? [at(bad[0], bad[1])] : []); const same = !raw.length; cost = this.chips(same ? d.cost : l.cost); good = !why && can; ok = n > 0 && good; const far = BUILDS.under.up![Math.max(0, l.lv - 2)].set.reach;
        msg = same ? (t.b === 'belt' ? '始まりから終わりへなぞります。物はなぞった向きに流れます' : '入り口から出口まで、まっすぐなぞります') : why ? (bad && raw.length > 1 ? `赤いマス: ${why}` : why) : !can ? '材料が足りません' : l.lv > 1 ? `レベル${l.lv}の地下ベルトを使い、${far}マスまでくぐります` : t.sug ? 'おすすめの線です。なぞると引き直せます' : [pl.split ? '始まりに分岐を置きます' : '', pl.under && t.b === 'belt' ? `交わる所${pl.under > 1 ? pl.under + 'か所' : ''}は地下をくぐります` : ''].filter(Boolean).join('。') || '「決定」を押すと作ります';
        run = () => this.s.send({ k: 'line', b: t.b, t: g.path! });
      } else if (LINE.has(t.b)) {
        const p = g.path!, fresh = p; g.bad = new Set(fresh.filter(q => sim.blocked(t.b, q[0], q[1])).map(q => at(q[0], q[1]))); const can = costList(d.cost).every(([i, n]) => sim.have(me, i) >= n * fresh.length);
        cost = p.length ? this.chips(d.cost, Math.max(1, fresh.length)) : this.chips(d.cost); ok = p.length > 0 && !g.bad.size && can; good = !g.bad.size && can;
        const b0 = p.find(q => g.bad!.has(at(q[0], q[1]))); msg = !p.length ? (t.b === 'shaft' ? '水車や蒸気機関から、機械までなぞります' : t.b === 'pipe' ? 'ポンプから蒸気機関までなぞります' : t.b === 'rail' ? '積む駅から降ろす駅までなぞります。少しずつ引いてもつながります' : '川の上をなぞります') : b0 ? `赤いマス${g.bad.size > 1 ? g.bad.size + 'か所' : ''}: ${sim.blocked(t.b, b0[0], b0[1])}` : !can ? '材料が足りません' : t.sug ? 'おすすめの線です。なぞると引き直せます' : '「決定」を押すと作ります';
        run = () => this.s.send({ k: 'line', b: t.b, t: p });
      } else { const why = g.x < 0 ? (t.b === 'split' ? '分けたい所のベルトを触ってください' : t.b === 'sort' ? '仕分けたい所のベルトを触ってください' : t.b === 'outlet' ? '倉庫のとなりを触ってください' : '置ける場所を触ってください') : sim.blocked(t.b, g.x, g.y), can = sim.can(me, d.cost); g.ok = !why; cost = this.chips(d.cost); ok = !why && can; good = ok; const ore = !why && d.on === 'ore' ? ORE[sim.map.terr[at(g.x, g.y)]] : null, lone = !why && d.kind === 'bellows' && !sim.around({ id: 0, b: t.b, x: g.x, y: g.y, d: 0 }).some(([x, y]) => sim.machineAt(x, y)?.b === 'furnace'); if (lone) good = false; const far = !why && d.deep && !sim.w.m.some(m => m.b === 'pump' && Math.max(Math.abs(m.x - g.x), Math.abs(m.y - g.y)) <= DRY); if (far) good = false; msg = why || (!can ? '材料が足りません' : far ? `${DRY}マス以内に蒸気ポンプがないと、水がたまって掘れません` : t.b === 'pump' ? 'ここの地下の水をくみ上げます' : t.b === 'station' ? `${t.sug ? 'おすすめの場所です。' : 'ここは、'}荷物を${sim.w.m.reduce((q, m) => q + (m.b !== 'station' ? 0 : m.r === 'load' ? 1 : -1), 0) > 0 ? '降ろす' : '積む'}駅になります` : lone ? '炉のとなりに置かないと、風が届きません' : ore ? `ここでは${ITEMS[ore].name}が掘れます` : t.sug ? 'おすすめの場所です。ほかの場所を触ると動かせます' : '「決定」を押すと置きます'); run = () => this.s.send({ k: 'build', b: t.b, x: g.x, y: g.y }); }
    }
    if (small) { ok = false; good = false; msg = '2本の指で広げて、もう少し大きくすると置けます'; }
    el.replaceChildren(h('div', { class: 't' }, title), ...this.parts(t.b), h('div', { class: 'w ' + (good ? '' : 'badt') }, msg), ...(cost ? [cost] : []), h('div', { class: 'btns' }, h('button', { class: 'quiet', onclick: () => this.endTool() }, t.undo.length ? 'おわる' : 'やめる'), t.undo.length ? h('button', { onclick: () => { const ids = t.undo.pop()!; this.s.send({ k: 'remove', ids }); this.toolbar(); } }, '1つ戻す') : null, h('button', { class: 'go', disabled: !ok, onclick: run }, '決定')));
  }
  // ベルトを引いている時に、ほかの部品へすぐ切りかえるボタン
  parts(b: string) {
    const l = ['belt', 'split', 'under', 'sort', 'outlet'].filter(k => this.sim.unlocked(k)); if (!BELTS.has(b) || l.length < 2) return [];
    return [h('div', { class: 'parts' }, ...l.map(k => h('button', { 'data-k': 'p-' + k, class: k === b ? 'go' : 'quiet', onclick: () => { if (k === this.tool?.b) return; const u = this.tool?.undo || []; const { cx, cy } = this.v; this.beginTool(k); if (this.tool) { this.tool.undo = u; if (k === 'under' || k === 'split' || k === 'sort') { this.v.cx = cx; this.v.cy = cy; } this.toolbar(); } } }, this.pic(k), k === 'under' ? '地下' : k === 'outlet' ? '出口' : k === 'belt' ? 'ベルト' : BUILDS[k].name)))];
  }
  // なぞった通りにマスをつなぐ。戻ると短くなる
  trace(x: number, y: number, first: boolean) {
    const t = this.tool!, g = t.ghost; if (!inMap(x, y)) return; t.sug = false;
    if (t.b === 'erase') { const m = this.sim.machineAt(x, y); if (m) { if (first && g.erase!.has(m.id)) g.erase!.delete(m.id); else g.erase!.add(m.id); } this.toolbar(); return; }
    if (first) { this.raw = [[x, y]]; } else { let [px, py] = this.raw[this.raw.length - 1]; let guard = 0; while ((px !== x || py !== y) && guard++ < 80) { if (Math.abs(x - px) >= Math.abs(y - py)) px += Math.sign(x - px); else py += Math.sign(y - py); const k = this.raw.findIndex(r => r[0] === px && r[1] === py); if (k >= 0) this.raw.length = k + 1; else if (this.raw.length < 120) this.raw.push([px, py]); } }
    if (t.b === 'under') { const [a, b] = this.raw[0], z = this.raw[this.raw.length - 1], dx = z[0] - a, dy = z[1] - b, d = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 3 : 1) : dy < 0 ? 0 : 2, n = Math.min(BUILDS.under.up![1].set.reach! + 1, Math.max(Math.abs(dx), Math.abs(dy))); t.line = n ? [[a, b, 4 + d], [a + DX[d] * n, b + DY[d] * n, 8 + d]] : [[a, b, 5]]; this.toolbar(); return; }
    // 機械の上から始めたり終えたりした分は、向きだけに使う
    const own = (q: [number, number]) => { const m = this.sim.machineAt(q[0], q[1]); return !!m && (t.b === 'belt' ? m.b !== 'belt' && m.b !== 'split' && m.b !== 'sort' : m.b !== t.b); }; let a = 0, b = this.raw.length; while (a < b && own(this.raw[a])) a++; while (b > a && own(this.raw[b - 1])) b--;
    g.path = this.raw.slice(a, b).map((q, i) => { const n = this.raw[a + i + 1], p = this.raw[a + i - 1]; return [q[0], q[1], n ? dirOf(q[0], q[1], n[0], n[1]) : p ? dirOf(p[0], p[1], q[0], q[1]) : 1] as Tile; });
    if (t.b === 'belt') t.line = g.path;
    if (t.b === 'shaft' || t.b === 'pipe' || t.b === 'rail') g.path = g.path.filter(q => this.sim.machineAt(q[0], q[1])?.b !== t.b); this.toolbar();
  }
  raw: [number, number][] = [];

  // ---- 指 ----
  tileAt(x: number, y: number): [number, number] { const S = 16 * this.v.k; return [Math.floor((x * this.v.dpr - this.v.w / 2) / S + this.v.cx), Math.floor((y * this.v.dpr - this.v.h / 2) / S + this.v.cy)]; }
  zoom0() { return Math.max(2, Math.round((40 * this.v.dpr) / 16)); }
  resize() { const d = Math.min(3, devicePixelRatio || 1), w = Math.round(innerWidth * d), hh = Math.round(innerHeight * d), first = !this.v.w; this.v.dpr = d; this.v.w = this.canvas.width = w; this.v.h = this.canvas.height = hh; if (first) this.v.k = prefs.zoom || this.zoom0(); }
  input() {
    const c = this.canvas, pts = new Map<number, { x: number; y: number; sx: number; sy: number; t: number }>(); let mode: '' | 'tap' | 'walk' | 'pan' | 'ghost' | 'trace' | 'pinch' = '', dist = 0, k0 = 5, mid = [0, 0], grab = [0, 0], holding = false;
    const S = () => (16 * this.v.k) / this.v.dpr, clamp = () => { this.v.cx = Math.max(0, Math.min(W, this.v.cx)); this.v.cy = Math.max(0, Math.min(H, this.v.cy)); };
    addEventListener('pointerdown', () => { this.touching = true; }, true); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { setTimeout(() => { this.touching = false; }, 60); }, true);
    c.addEventListener('pointerdown', e => {
      e.preventDefault(); if (!this.started || this.s.paused) return; if (this.chatOn) { this.closeChat(); return; } if (this.sheet) { this.closeSheet(); return; } try { c.setPointerCapture(e.pointerId); } catch { /* 離れたあと */ }
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() }); const p = [...pts.values()];
      if (p.length === 2) { if (mode === 'trace' && this.tool) { this.tool.ghost.path = []; this.tool.line = []; this.toolbar(); } mode = 'pinch'; this.stick = null; if (holding) this.w.stop(); holding = false; dist = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); k0 = this.v.k; mid = [(p[0].x + p[1].x) / 2, (p[0].y + p[1].y) / 2]; return; }
      if (p.length > 2) return; const [x, y] = this.tileAt(e.clientX, e.clientY);
      if (this.tool) { const t = this.tool, g = t.ghost; if (g.path || g.erase) { mode = 'trace'; this.trace(x, y, true); } else { const d = BUILDS[t.b]; if (g.x >= 0 && x >= g.x && x < g.x + d.w && y >= g.y && y < g.y + d.h) { mode = 'ghost'; grab = [x - g.x, y - g.y]; } else mode = 'pan'; } return; }
      mode = 'tap'; const i = this.pick(e.clientX, e.clientY); holding = false; const pid = e.pointerId; if (i >= 0) setTimeout(() => { if (mode === 'tap' && pts.has(pid)) { holding = this.w.gather(i, true); } }, 260);
    });
    c.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId); if (!p) return; const px = p.x, py = p.y; p.x = e.clientX; p.y = e.clientY;
      if (mode === 'pinch') { const q = [...pts.values()]; if (q.length < 2) return; const d = Math.hypot(q[0].x - q[1].x, q[0].y - q[1].y), m = [(q[0].x + q[1].x) / 2, (q[0].y + q[1].y) / 2]; const lo = Math.ceil(this.v.dpr), hi = Math.round(this.v.dpr * 5); this.v.k = Math.max(lo, Math.min(hi, Math.round((k0 * d) / Math.max(20, dist)))); if (this.tool) { this.v.cx -= (m[0] - mid[0]) / S(); this.v.cy -= (m[1] - mid[1]) / S(); clamp(); } mid = m; prefs.zoom = this.v.k; return; }
      if (mode === 'trace') { const [x, y] = this.tileAt(e.clientX, e.clientY), l = this.raw[this.raw.length - 1]; if (this.tool?.b === 'erase' || !l || l[0] !== x || l[1] !== y) this.trace(x, y, false); return; }
      if (mode === 'pan') { if (Math.hypot(p.x - p.sx, p.y - p.sy) > 8) { this.v.cx -= (p.x - px) / S(); this.v.cy -= (p.y - py) / S(); clamp(); } return; }
      if (mode === 'ghost') { const [x, y] = this.tileAt(e.clientX, e.clientY), g = this.tool!.ghost; if (x - grab[0] !== g.x || y - grab[1] !== g.y) { this.setGhost(x - grab[0], y - grab[1]); this.toolbar(); } return; }
      const dx = p.x - p.sx, dy = p.y - p.sy, l = Math.hypot(dx, dy); if (mode === 'tap' && l > (holding ? 24 : 11)) { mode = 'walk'; holding = false; this.w.stop(); }
      if (mode === 'walk') { const m = Math.min(1, l / 42), d = this.v.dpr; this.stick = { x: p.sx * d, y: p.sy * d, dx: l ? (dx / l) * m : 0, dy: l ? (dy / l) * m : 0 }; }
    });
    const up = (e: PointerEvent, cancel: boolean) => {
      const p = pts.get(e.pointerId); if (!p) return; pts.delete(e.pointerId); if (mode === 'pinch') { if (!pts.size) mode = ''; if (this.tool) this.toolbar(); return; } if (pts.size) return; const m = mode, tap = Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 12; mode = ''; this.stick = null; if (cancel) { if (holding) this.w.stop(); holding = false; return; }
      if (this.tool) { if (m === 'pan' && tap) { const d = BUILDS[this.tool.b], [x, y] = this.tileAt(e.clientX, e.clientY); this.setGhost(x - (d.w > 2 ? 1 : 0), y - (d.h > 2 ? 1 : 0)); this.toolbar(); } return; }
      if (m !== 'tap') return; if (holding) { holding = false; const a = this.w.act; if (a && a.t === 'gather') a.hold = false; return; }
      const [x, y] = this.tileAt(e.clientX, e.clientY), i = this.pick(e.clientX, e.clientY); if (i >= 0) { if (!this.w.gather(i, false)) this.toast('そこへは歩いて行けません'); return; }
      const mm = this.sim.machineAt(x, y) || this.sim.machineAt(x, y + 1); if (mm && (!BUILDS[mm.b].walk || (BELTS.has(mm.b) && this.sim.machineAt(x, y) === mm && (mm.b !== 'belt' || this.sim.unlocked('upgrade'))))) { if (!this.w.open(mm.id)) this.toast('そこへは歩いて行けません'); return; } this.w.go(x, y);
    };
    c.addEventListener('pointerup', e => up(e, false)); c.addEventListener('pointercancel', e => up(e, true));
  }
  // 指の下にある、集められる物。木は背が高いので、葉の所を触ってもよい
  pick(cx: number, cy: number): number {
    const [x, y] = this.tileAt(cx, cy), s = this.sim; if (!inMap(x, y)) return -1; const direct = at(x, y); if (s.grid[direct]) return -1; if (s.objAt(direct)) return direct; if (inMap(x, y + 1) && s.objAt(at(x, y + 1)) === O.tree) return at(x, y + 1); if (s.map.terr[direct] === T.clay) return direct;
    // 小さい物は、少しずれて触っても拾える
    const S = 16 * this.v.k, fx = (cx * this.v.dpr - this.v.w / 2) / S + this.v.cx, fy = (cy * this.v.dpr - this.v.h / 2) / S + this.v.cy; let best = -1, bd = .85; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!inMap(x + dx, y + dy)) continue; const o = s.objAt(at(x + dx, y + dy)); if (!o) continue; const d = Math.hypot(x + dx + .5 - fx, y + dy + .5 - fy); if (d < bd) { bd = d; best = at(x + dx, y + dy); } } return best;
  }
}
const app = new App(); app.start();
if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { app: Object.assign(app, { data: { GOALS, BUILDS, RECIPES, O, MELTS, defOf } }) });
export type { App };
