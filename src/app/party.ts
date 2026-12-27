// 友だちと遊ぶ係。親を1人に決め、親が操作に順番を付けて配る。全員が同じ計算をする
import { H, W } from '../core/map';
import { clean, okWorld } from '../core/cmd';
import { Cmd, World } from '../core/sim';
import { RULES } from '../core/config';
import { ChatLog, Line, parse, wire } from './chat';
import { Lock, Msg, Net } from './net';
import { NS, rid } from './save';
import { Session } from './session';

export interface Mate { slot: number; pid: string; name: string; x: number; y: number; tx: number; ty: number; dir: string; moving: boolean; step: number; swing: number; tool?: string; seen: number }
interface Hi { pid: string; name: string; host: boolean; lock: boolean; e: number; play: number; has: boolean }
export interface PartyHooks { adopt(w: World, why: 'join' | 'sync' | 'newer'): void; lead(first: boolean): void; status(): void; toast(t: string): void; chat(l: Line, old: boolean): void }
const LOST_MS = 3500;
export class Party {
  role: 'seek' | 'host' | 'guest' = 'seek'; net: Net; lock: Lock; host = 0; hi = new Map<number, Hi>(); mates = new Map<number, Mate>(); synced = new Set<number>(); fresh = new Set<number>();
  frames: { n: number; c: Cmd[]; h?: number }[] = []; full = false; signal: 'wait' | 'ok' | 'bad' = 'wait'; since = Date.now(); nextTry = 0; errors = 0; asked = false; hidden = false; wantWorld = 0; led = false; seeking = 0;
  odd = new Map<number, number>(); // 計算の決まりが違う版の人。同じ世界は進めない
  chat = new ChatLog();
  private timer: ReturnType<typeof setInterval>;
  constructor(public s: Session, public name: string, public has: boolean, private on: PartyHooks) {
    this.lock = new Lock(s.id); let kept: { slot: number; token: string } | null = null; const key = `${NS}.slot-${s.id}`; try { kept = JSON.parse(sessionStorage.getItem(key) || 'null'); } catch { /* なし */ }
    this.net = new Net(s.id, { open: x => this.opened(x), close: x => this.gone(x), msg: (x, m) => this.msg(x, m), change: () => this.on.status(), signal: v => { if (v === 'full') this.full = true; if (v === 'open') this.signal = 'ok'; if (v === 'fail') this.signal = 'bad'; this.on.status(); } },
      { get: () => kept, set: v => { try { sessionStorage.setItem(key, JSON.stringify(v)); } catch { /* 書けない */ } } });
    s.party = this; s.paused = true; this.seeking = Date.now(); this.net.open(); this.timer = setInterval(() => this.tick(), 250);
  }
  get status(): string {
    if (this.full) return 'この世界は4人でいっぱいです'; if (this.role !== 'seek') return '';
    if (this.newer) return '新しい版が出ています。開き直すと、友だちと遊べます'; if (this.odd.size) return '友だちの画面が前の版のままです。友だちが画面を開き直すと、一緒に遊べます';
    if (this.signal === 'bad' || this.errors > 2) return 'ネットにつながりません。通信を確かめています'; if (this.net.anyFail && !this.has) return '友だちのスマホと直接つながりませんでした'; if (this.net.joining) return '友だちとつないでいます';
    if (!this.has && Date.now() - this.seeking > 9000) return '今は誰も遊んでいません。友だちが開いている時に入れます'; return 'つないでいます';
  }
  get newer() { return [...this.odd.values()].some(v => v > RULES); }
  get count() { return 1 + [...this.mates.values()].filter(m => this.net.alive(m.slot)).length; }

  // ---- 親を決める ----
  private tick() {
    const now = Date.now(); if (this.hidden) return;
    if (this.role === 'guest' && !this.net.alive(this.host) && now - (this.net.peers.get(this.host)?.last || 0) > LOST_MS) this.seek(this.net.slot * 200);
    if (this.role === 'seek' && now >= this.nextTry) this.claim();
    if (this.role === 'host' && this.lock.lost && now >= this.nextTry) this.claim();
    if (this.role === 'guest' && this.lock.held) this.lock.release();
    this.on.status();
  }
  seek(wait = 0) { if (this.role !== 'seek') this.seeking = Date.now(); this.role = 'seek'; this.host = 0; this.frames = []; this.synced.clear(); this.fresh.clear(); this.s.paused = true; this.nextTry = Date.now() + wait; this.on.status(); }
  private claim() {
    if (this.lock.trying || !this.has || this.full) return; this.nextTry = Date.now() + 2500;
    this.lock.claim(r => {
      if (this.hidden) { this.lock.release(); return; } if (r === 'error') { this.errors++; this.on.status(); return; } this.errors = 0;
      if (r === 'got') { if (this.role === 'seek') this.lead(); return; }
      // ほかの人が親。直接つながっていれば、世界をもらう
      if (this.role === 'seek') this.hello();
    });
  }
  private lead() {
    let e = this.s.epoch; for (const h of this.hi.values()) e = Math.max(e, h.e); this.s.epoch = e + 1; this.role = 'host'; this.host = this.net.slot; this.frames = []; this.synced.clear(); this.fresh.clear(); const first = !this.led; this.led = true; this.s.paused = false; this.on.lead(first);
    for (const [slot] of this.hi) if (this.net.alive(slot)) { this.net.send(slot, { t: 'lead', e: this.s.epoch }); this.welcome(slot); } this.on.status();
  }
  // ネットにつながらない時に、自分で選んで1人で開く
  alone() { this.lead(); }

  // ---- 出入り ----
  private hello(slot?: number) { const m: Msg = { t: 'hi', v: RULES, pid: this.s.me, name: this.name, host: this.role === 'host', lock: this.lock.held, e: this.s.epoch, play: this.has ? this.s.sim.w.play : 0, has: this.has }; if (slot) this.net.send(slot, m); else for (const p of this.net.peers.values()) if (!this.odd.has(p.slot)) this.net.send(p.slot, m); }
  rename(n: string) { this.name = n; this.hello(); }
  private opened(slot: number) { this.odd.delete(slot); this.synced.delete(slot); this.hello(slot); }
  private gone(slot: number) { this.odd.delete(slot); this.synced.delete(slot); this.fresh.delete(slot); if (slot === this.host && this.role === 'guest') this.seek(this.net.slot * 200); }
  private welcome(slot: number) { const h = this.hi.get(slot); if (!h) return; this.s.queue.push({ k: 'join', p: h.pid, name: h.name }); this.fresh.add(slot); }
  // 親が前のセーブに戻した時。全員に配り直す
  restart() { this.s.epoch++; this.synced.clear(); this.fresh.clear(); this.welcome0(); }
  private welcome0() { if (!this.s.sim.w.players[this.s.me]) this.s.queue.push({ k: 'join', p: this.s.me, name: this.name }); for (const [slot] of this.hi) if (this.net.alive(slot)) { this.net.send(slot, { t: 'lead', e: this.s.epoch }); this.welcome(slot); } }
  // 親が1回進めるたびに呼ばれる
  stepped(c: Cmd[]) {
    const w = this.s.sim.w, f: Msg = { t: 'f', e: this.s.epoch, n: w.tick, c }; if (w.tick % 100 === 0) f.h = this.s.sim.sum(); for (const slot of this.synced) this.net.send(slot, f);
    if (this.fresh.size) { const m: Msg = { t: 'snap', e: this.s.epoch, w }; for (const slot of this.fresh) { this.net.send(slot, m); if (this.chat.lines.length) this.net.send(slot, { t: 'log', l: this.chat.lines.slice(-30).map(wire) }); this.synced.add(slot); } this.fresh.clear(); }
  }
  // 参加者が、届いた順番どおりに進める
  follow(dt: number): number {
    const s = this.s, q = this.frames; s.acc += dt * 10 * (q.length > 4 ? 1.6 : 1); if (q.length > 30) s.acc = q.length;
    while (s.acc >= 1 && q.length) { s.acc -= 1; const f = q.shift()!; s.sim.step(f.c); if (f.h !== undefined && f.h !== s.sim.sum() && !this.asked) { this.asked = true; this.net.send(this.host, { t: 'resync' }); } } s.acc = Math.min(1, s.acc); return s.acc;
  }
  send(c: Cmd) { if (this.role === 'guest') this.net.send(this.host, { t: 'c', c }); else if (this.role === 'host') this.s.queue.push(c); }

  private msg(slot: number, m: Msg) {
    const s = this.s; if (this.odd.has(slot) && m.t !== 'hi') return;
    switch (m.t) {
      case 'hi': {
        const v = Number(m.v) || 1; if (v !== RULES) { const seen = this.odd.has(slot); this.odd.set(slot, v); this.hi.delete(slot); this.mates.delete(slot); this.synced.delete(slot); this.fresh.delete(slot); if (!seen && this.role !== 'seek') this.on.toast(v > RULES ? '新しい版が出ています。設定の「開き直す」を押すと、友だちが入れます' : `${String(m.name || '').slice(0, 8) || '友だち'}さんの画面は前の版です。開き直すように伝えてください`); this.on.status(); return; } this.odd.delete(slot);
        const h: Hi = { pid: String(m.pid).slice(0, 16), name: String(m.name || '').slice(0, 8) || '名なし', host: !!m.host, lock: !!m.lock, e: Number(m.e) || 0, play: Number(m.play) || 0, has: !!m.has }, was = this.hi.get(slot); this.hi.set(slot, h);
        if (!was || was.pid !== h.pid) { this.mates.delete(slot); this.on.toast(`${h.name}さんが来ました`); } const mate = this.mates.get(slot); if (mate) mate.name = h.name;
        if (this.role === 'host') {
          if (h.host) { const win = this.lock.held !== h.lock ? this.lock.held : this.net.slot < slot; if (win) this.hello(slot); else { s.backup(); this.lock.release(); this.seek(1500); this.hello(slot); } return; }
          // 相手の世界の方が1分以上進んでいたら、そちらに合わせる。今の世界は控えに残す
          if (h.has && h.play > s.sim.w.play + 600 && !this.wantWorld) { this.wantWorld = slot; this.net.send(slot, { t: 'give' }); setTimeout(() => { if (this.wantWorld === slot) { this.wantWorld = 0; this.welcome(slot); } }, 8000); return; }
          this.welcome(slot);
        } else if (h.host && this.role === 'seek') this.hello(slot);
        this.on.status(); return;
      }
      case 'lead': if (this.role === 'host') { this.hello(slot); return; } if ((m.e as number) >= s.epoch) { this.host = slot; this.frames = []; } return;
      case 'give': this.net.send(slot, { t: 'world', w: s.sim.w, at: s.savedAt, pid: s.me }); return;
      case 'world': { if (this.role !== 'host' || this.wantWorld !== slot || !okWorld(m.w)) return; this.wantWorld = 0; s.backup(); this.on.adopt(m.w as World, 'newer'); s.epoch++; const at = Number(m.at) || 0; if (at > 0) s.catchUp(at); this.synced.clear(); for (const [x] of this.hi) if (this.net.alive(x)) this.welcome(x); return; }
      case 'snap': {
        if (this.role === 'host' || !okWorld(m.w) || typeof m.e !== 'number' || m.e < s.epoch && this.role === 'guest') return; const first = this.role !== 'guest'; const w = m.w as World; if (first && this.has && s.sim.w.play > w.play) s.backup();
        this.role = 'guest'; this.host = slot; this.frames = []; this.asked = false; s.epoch = m.e; this.on.adopt(w, this.has ? 'sync' : 'join'); this.has = true; s.paused = false; s.acc = 0; this.lock.release(); this.on.status();
        for (const l of this.chat.lines.filter(l => l.by === s.me && Date.now() - l.at < 300000).slice(-5)) this.net.send(slot, { t: 'say', ...wire(l) }); return; // 切れている間に書いた分
      }
      case 'f': {
        if (this.role !== 'guest' || slot !== this.host || m.e !== s.epoch || !Array.isArray(m.c)) return; const want = s.sim.w.tick + this.frames.length + 1, n = m.n as number; if (n < want) return; if (n > want) { if (!this.asked) { this.asked = true; this.net.send(slot, { t: 'resync' }); } return; }
        this.frames.push({ n, c: m.c as Cmd[], h: m.h as number | undefined }); return;
      }
      case 'c': { const h = this.hi.get(slot); if (this.role !== 'host' || !h || !this.synced.has(slot)) return; const c = clean(m.c, h.pid); if (c) s.queue.push(c); return; }
      case 'say': { // 親は、直接つながっていない人にも配る。ほかの人のふりはできない
        const h = this.hi.get(slot), l = parse(m); if (!h || !l || l.by === s.me || (l.by !== h.pid && (slot !== this.host || this.role !== 'guest'))) return; if (l.by === h.pid) l.name = h.name; if (!this.chat.hear(l)) return;
        if (this.role === 'host') for (const x of this.synced) if (x !== slot) this.net.send(x, { t: 'say', ...wire(l) }); this.on.chat(l, false); return;
      }
      case 'log': if (this.role !== 'guest' || slot !== this.host || !Array.isArray(m.l)) return; for (const q of m.l.slice(-30)) { const l = q && typeof q === 'object' ? parse(q as Record<string, unknown>) : null; if (l && !this.chat.has(l.id)) { this.chat.put(l); this.on.chat(l, true); } } return;
      case 'resync': if (this.role === 'host') { this.synced.delete(slot); this.fresh.add(slot); } return;
      case 'bye': case 'hide': if (slot === this.host && this.role === 'guest') { this.host = 0; if (typeof m.key === 'string') this.lock.key(m.key); this.seek(typeof m.key === 'string' ? 0 : 1500 + this.net.slot * 200); } this.synced.delete(slot); return;
      case 'p': { const h = this.hi.get(slot), x = Number(m.x), y = Number(m.y); if (!h || !(x >= 0 && x <= W && y >= 0 && y <= H)) return; const o = this.mates.get(slot); const dir = 'udlr'.includes(String(m.d)) ? String(m.d) : 'd';
        const n: Mate = o || { slot, pid: h.pid, name: h.name, x, y, tx: x, ty: y, dir, moving: false, step: 0, swing: 0, seen: 0 }; Object.assign(n, { tx: x, ty: y, dir, moving: !!m.m, tool: m.o === 'axe' || m.o === 'hammer' || m.o === 'pick' ? m.o : undefined, seen: Date.now() }); if (m.s) n.swing = 1; if (Math.hypot(n.x - x, n.y - y) > 4) { n.x = x; n.y = y; } this.mates.set(slot, n); return; }
    }
  }
  say(text: string) { const l = this.chat.write(this.s.me, this.name, text); if (typeof l === 'object') for (const p of this.net.peers.values()) if (!this.odd.has(p.slot)) this.net.send(p.slot, { t: 'say', ...wire(l) }); return l; }
  glide(dt: number) { for (const m of this.mates.values()) { const q = 1 - Math.pow(.0005, dt); m.x += (m.tx - m.x) * q; m.y += (m.ty - m.y) * q; m.swing = Math.max(0, m.swing - dt * 3.2); if (m.moving) m.step += dt * 7; } }

  // ---- 画面を離れる、戻る ----
  // 親の権利は、つながっている人のうち1人だけに手渡す。離れる知らせが紹介役に届かなくても、すぐ引きつげる
  private goodbye() { if (this.role !== 'host') return; const next = [...this.synced].filter(x => this.net.alive(x)).sort()[0], key = this.lock.held ? this.lock.pass : undefined; for (const x of this.synced) this.net.send(x, { t: 'bye', e: this.s.epoch, key: x === next ? key : undefined }); this.lock.release(); }
  leave() { if (this.hidden) return; this.hidden = true; this.goodbye(); this.net.all({ t: 'hide' }); this.seek(); }
  back(away: number) { if (!this.hidden) return; this.hidden = false; this.seeking = Date.now(); this.net.resume(away); this.nextTry = Date.now() + 300; setTimeout(() => { if (!this.hidden && this.role === 'seek') this.hello(); }, 1100); }
  stop() { this.goodbye(); this.hidden = true; clearInterval(this.timer); this.lock.release(); setTimeout(() => this.net.stop(), 200); this.s.party = null; }
}
export const newRoom = () => rid(16);
