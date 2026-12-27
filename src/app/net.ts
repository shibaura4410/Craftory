// スマホ同士の直接通信。つながるか試すページで確かめた作りを、ゲーム用に直した物。
// 紹介役(PeerServer)には接続の相談だけを送る。ゲームの中身は通らない
import { KEY } from '../core/config';
import { rid } from './save';

export type Msg = { t: string; [k: string]: unknown };
export interface Peer { slot: number; state: 'wait' | 'connecting' | 'open' | 'back' | 'fail'; connected: boolean; last: number; rtt?: number; silent: boolean; away: boolean }
interface P extends Peer { pc?: RTCPeerConnection; r?: RTCDataChannel; u?: RTCDataChannel; cid: string | null; mine: boolean; hasRemote: boolean; ice: RTCIceCandidateInit[]; began: number; asked: number; retry: number; hideAt: number; parts: Map<number, string[]>; wait: number }
export interface NetHooks { open(slot: number): void; close(slot: number): void; msg(slot: number, m: Msg): void; change(): void; signal(s: 'open' | 'retry' | 'fail' | 'full'): void }
export const SLOTS = 4;
const FAIL_MS = 20000, SILENT_MS = 3000, RETRY_MS = 8000, MAX_RETRY = 8, GLARE_MS = 2000, CHECK_MS = 1000, CHUNK = 12000;
const SIGNAL = 'wss://0.peerjs.com/peerjs?key=peerjs&version=1.5.5';
const ICE = { iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }] };
const quiet = (ws: WebSocket | null) => { if (!ws) return; ws.onclose = ws.onmessage = ws.onopen = ws.onerror = null; try { ws.close(); } catch { /* もう閉じている */ } };

export class Net {
  peers = new Map<number, P>(); slot = 1; token = rid(16); ready = false; closed = false; fails = 0;
  private ws: WebSocket | null = null; private wsTimer: ReturnType<typeof setTimeout> | undefined; private queue: object[] = []; private beat = 0; private timer: ReturnType<typeof setInterval>; private mid = 0;
  constructor(private room: string, private on: NetHooks, private keep: { get(): { slot: number; token: string } | null; set(v: { slot: number; token: string }): void }) { const s = keep.get(); if (s) { this.slot = s.slot; this.token = s.token; } this.timer = setInterval(() => this.watch(), 500); }
  id(slot: number) { return `${KEY}-${this.room}-${slot}`; }

  // ---- 紹介役 ----
  open() {
    if (this.closed) return; clearTimeout(this.wsTimer); quiet(this.ws); this.ready = false;
    const ws = this.ws = new WebSocket(`${SIGNAL}&id=${this.id(this.slot)}&token=${this.token}`);
    this.wsTimer = setTimeout(() => { if (ws === this.ws && !this.ready) this.lost(); }, 10000);
    ws.onmessage = e => { if (ws !== this.ws) return; let m; try { m = JSON.parse(e.data); } catch { return; } this.signal(m); };
    ws.onclose = () => { if (ws === this.ws) this.lost(); };
  }
  private lost() { if (this.closed) return; clearTimeout(this.wsTimer); const was = this.ready; this.ready = false; quiet(this.ws); this.ws = null; this.fails++; if (!was) this.on.signal(this.fails > 2 ? 'fail' : 'retry'); this.wsTimer = setTimeout(() => this.open(), Math.min(1000 * 2 ** this.fails, 15000)); }
  private signal(m: { type: string; src?: string; payload?: { sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit; connectionId?: string } }) {
    if (m.type === 'OPEN') {
      clearTimeout(this.wsTimer); this.ready = true; this.fails = 0; this.keep.set({ slot: this.slot, token: this.token }); this.on.signal('open');
      this.queue.splice(0).forEach(x => this.raw(x)); for (let s = 1; s <= SLOTS; s++) if (s !== this.slot && !this.alive(s) && !this.checking(s)) this.ask(s); return;
    }
    if (m.type === 'ID-TAKEN') { clearTimeout(this.wsTimer); quiet(this.ws); this.ws = null; if (this.slot >= SLOTS) { this.closed = true; this.on.signal('full'); return; } this.slot++; this.token = rid(16); this.open(); return; }
    if (m.type === 'ERROR' || m.type === 'INVALID-KEY') { this.lost(); return; }
    const pre = `${KEY}-${this.room}-`; if (!m.src || !m.src.startsWith(pre)) return; const slot = +m.src.slice(pre.length); if (!(slot >= 1 && slot <= SLOTS) || slot === this.slot) return;
    const p = this.peers.get(slot), d = m.payload;
    if (m.type === 'EXPIRE') { if (p && !p.connected && !p.hasRemote) this.drop(p); return; }
    if (!d) return;
    if (m.type === 'OFFER' && d.sdp && d.connectionId) { if (p && this.waiting(p, GLARE_MS) && this.slot > slot) return; if (p) p.away = false; void this.answer(slot, d.connectionId, d.sdp); return; }
    if (!p || p.cid !== d.connectionId || !p.pc) return;
    if (m.type === 'ANSWER' && d.sdp) this.remote(p, d.sdp).catch(() => this.fail(p));
    if (m.type === 'CANDIDATE' && d.candidate) { if (p.hasRemote) p.pc.addIceCandidate(d.candidate).catch(() => { /* 使えない候補 */ }); else p.ice.push(d.candidate); }
  }
  private raw(o: object) { if (this.ready && this.ws!.readyState === 1) this.ws!.send(JSON.stringify(o)); else if (this.queue.length < 100) this.queue.push(o); }
  private tell(slot: number, type: string, payload: object) { this.raw({ type, dst: this.id(slot), payload }); }

  // ---- 相手ごと ----
  private peer(slot: number): P { let p = this.peers.get(slot); if (!p) { p = { slot, state: 'wait', connected: false, last: 0, silent: false, away: false, cid: null, mine: false, hasRemote: false, ice: [], began: 0, asked: 0, retry: 0, hideAt: 0, parts: new Map(), wait: 0 }; this.peers.set(slot, p); } return p; }
  alive(slot: number) { const p = this.peers.get(slot); return !!p && p.state === 'open' && Date.now() - p.last < SILENT_MS; }
  private waiting(p: P, ms = RETRY_MS) { return p.mine && !p.hasRemote && Date.now() - p.began < ms; }
  private checking(slot: number) { const p = this.peers.get(slot); return !!p && p.state === 'open' && !!p.wait && Date.now() - p.wait < CHECK_MS; }
  // 紹介役に接続できていて、つながる途中の相手がいるか
  get joining() { for (const p of this.peers.values()) if (p.state === 'connecting' || p.state === 'back') return true; return false; }
  get anyFail() { for (const p of this.peers.values()) if (p.state === 'fail') return true; return false; }
  private shut(p: P) { if (p.pc) { p.pc.onicecandidate = p.pc.ondatachannel = null; for (const d of [p.r, p.u]) if (d) d.onmessage = d.onopen = null; try { p.pc.close(); } catch { /* 済み */ } } p.r = p.u = undefined; p.parts.clear(); }
  private drop(p: P) { p.cid = null; this.shut(p); this.peers.delete(p.slot); this.on.change(); }
  private make(slot: number, cid: string) {
    const p = this.peer(slot); this.shut(p); if (p.state === 'open') this.on.close(slot); Object.assign(p, { cid, ice: [], hasRemote: false, state: p.connected ? 'back' : 'connecting', began: Date.now() });
    const pc = p.pc = new RTCPeerConnection(ICE); pc.onicecandidate = e => { if (e.candidate) this.tell(slot, 'CANDIDATE', { candidate: e.candidate.toJSON ? e.candidate.toJSON() : e.candidate, type: 'data', connectionId: cid }); }; this.on.change(); return p;
  }
  private async offer(slot: number) {
    const cid = 'dc_' + rid(12), p = this.make(slot, cid); p.mine = true; this.wire(p, p.pc!.createDataChannel('r', { ordered: true })); this.wire(p, p.pc!.createDataChannel('u', { ordered: false, maxRetransmits: 0 }));
    try { const o = await p.pc!.createOffer(); await p.pc!.setLocalDescription(o); if (p.cid === cid) this.tell(slot, 'OFFER', { sdp: { type: o.type, sdp: o.sdp }, type: 'data', connectionId: cid, label: cid, reliable: true, serialization: 'json' }); } catch { if (p.cid === cid) this.fail(p); }
  }
  private async answer(slot: number, cid: string, sdp: RTCSessionDescriptionInit) {
    const p = this.make(slot, cid); p.mine = false; p.pc!.ondatachannel = e => this.wire(p, e.channel);
    try { await this.remote(p, sdp); if (p.cid !== cid) return; const a = await p.pc!.createAnswer(); await p.pc!.setLocalDescription(a); if (p.cid === cid) this.tell(slot, 'ANSWER', { sdp: { type: a.type, sdp: a.sdp }, type: 'data', connectionId: cid }); } catch { if (p.cid === cid) this.fail(p); }
  }
  private async remote(p: P, sdp: RTCSessionDescriptionInit) { const pc = p.pc!; await pc.setRemoteDescription(sdp); if (p.pc !== pc) return; p.hasRemote = true; p.ice.splice(0).forEach(c => pc.addIceCandidate(c).catch(() => { /* 使えない候補 */ })); }
  private wire(p: P, dc: RTCDataChannel) {
    const cid = p.cid; if (dc.label === 'u') p.u = dc; else p.r = dc;
    const up = () => { if (p.cid !== cid || p.state === 'open' || p.r?.readyState !== 'open' || p.u?.readyState !== 'open') return; Object.assign(p, { state: 'open', connected: true, retry: 0, last: Date.now(), silent: false, away: false, asked: 0 }); this.on.open(p.slot); this.on.change(); };
    dc.onopen = up; if (dc.readyState === 'open') up();
    dc.onmessage = e => { if (p.cid !== cid) return; up(); let m: Msg; try { m = JSON.parse(e.data); } catch { return; } this.take(p, m); };
  }
  private take(p: P, m: Msg) {
    const now = Date.now(); p.last = now; p.wait = 0; if (p.silent) { p.silent = false; this.on.change(); } if (m.t !== 'hide' && now - p.hideAt > 1500) p.away = false;
    if (m.t === 'ping') { this.fast(p.slot, { t: 'pong', at: m.at }); return; } if (m.t === 'pong') { p.rtt = Math.max(0, now - (m.at as number)); return; }
    if (m.t === 'hide') { p.away = true; p.hideAt = now; this.on.change(); this.on.msg(p.slot, m); return; }
    // 長い物は分けて届く。全部そろったら1つに戻す
    if (m.t === '#') { const id = m.id as number, a = p.parts.get(id) || []; a[m.i as number] = String(m.s); p.parts.set(id, a); if (p.parts.size > 4) p.parts.delete([...p.parts.keys()][0]); if (Object.keys(a).length === m.n) { p.parts.delete(id); let x: Msg; try { x = JSON.parse(a.join('')); } catch { return; } this.on.msg(p.slot, x); } return; }
    this.on.msg(p.slot, m);
  }
  // 必ず順番どおり届ける
  send(slot: number, m: Msg) {
    const p = this.peers.get(slot); if (!p || p.r?.readyState !== 'open') return; const s = JSON.stringify(m);
    try { if (s.length <= CHUNK) { p.r.send(s); return; } const id = ++this.mid, n = Math.ceil(s.length / CHUNK); for (let i = 0; i < n; i++) p.r.send(JSON.stringify({ t: '#', id, i, n, s: s.slice(i * CHUNK, (i + 1) * CHUNK) })); } catch { /* 切れた直後 */ }
  }
  all(m: Msg) { for (const p of this.peers.values()) if (p.state === 'open') this.send(p.slot, m); }
  // 届かなくてもよい、新しさが大事な物
  fast(slot: number, m: Msg) { const p = this.peers.get(slot); if (p?.u?.readyState === 'open' && p.u.bufferedAmount < 65536) try { p.u.send(JSON.stringify(m)); } catch { /* 切れた直後 */ } }
  fastAll(m: Msg) { for (const p of this.peers.values()) if (p.state === 'open') this.fast(p.slot, m); }
  private fail(p: P) { p.state = 'fail'; this.on.close(p.slot); this.on.change(); }
  ask(slot: number) { const p = this.peer(slot); if (this.waiting(p)) return; p.asked = Date.now(); void this.offer(slot); }
  retryAll() { for (const p of [...this.peers.values()]) if (p.state === 'fail') { p.retry = 0; p.connected = false; this.ask(p.slot); } }

  private watch() {
    const now = Date.now(); if (this.ready && now - this.beat > 5000) { this.beat = now; this.raw({ type: 'HEARTBEAT' }); }
    for (const p of [...this.peers.values()]) {
      if (p.state === 'open') { this.fast(p.slot, { t: 'ping', at: now }); if (!p.silent && now - p.last > SILENT_MS) { p.silent = true; this.on.change(); } }
      if ((p.state === 'connecting' || p.state === 'back') && now - p.began > FAIL_MS) { if (p.connected && p.retry < MAX_RETRY && !p.away) p.began = now; else if (p.connected) this.drop(p); else if (p.hasRemote) this.fail(p); else this.drop(p); continue; }
      const mute = p.connected && !p.away && now - p.last > RETRY_MS;
      if (mute && this.ready && !document.hidden && now - p.asked > RETRY_MS) { if (p.retry < MAX_RETRY) { p.retry++; this.ask(p.slot); } else this.drop(p); }
      if (p.away && now - p.last > 120000) this.drop(p);
    }
  }
  resume(away: number) {
    const at = Date.now(); if (away > 3000 || !this.ready) this.open();
    for (const p of this.peers.values()) { if (!p.connected) continue; p.retry = 0; p.wait = at; this.fast(p.slot, { t: 'ping', at }); setTimeout(() => { if (p.wait === at && !(p.state !== 'open' && this.waiting(p))) this.ask(p.slot); }, CHECK_MS); }
  }
  stop() { this.closed = true; clearInterval(this.timer); clearTimeout(this.wsTimer); quiet(this.ws); this.ws = null; for (const p of this.peers.values()) this.shut(p); this.peers.clear(); }
}

// 親になる権利。紹介役は同じ番号を1人にしか渡さないので、親は必ず1人になる
export class Lock {
  private ws: WebSocket | null = null; private token = rid(16); private timer: ReturnType<typeof setTimeout> | undefined; private beat: ReturnType<typeof setInterval> | undefined; held = false; trying = false;
  constructor(private room: string) {}
  claim(done: (r: 'got' | 'taken' | 'error') => void) {
    if (this.trying) return; if (this.held && this.ws?.readyState === 1) { done('got'); return; } this.trying = true; quiet(this.ws);
    const ws = this.ws = new WebSocket(`${SIGNAL}&id=${KEY}-${this.room}-host&token=${this.token}`); let over = false;
    const end = (r: 'got' | 'taken' | 'error') => { if (over) return; over = true; clearTimeout(this.timer); this.trying = false; if (r !== 'got') { quiet(ws); if (this.ws === ws) this.ws = null; } done(r); };
    this.timer = setTimeout(() => end('error'), 8000);
    ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.type === 'OPEN') { this.held = true; clearInterval(this.beat); this.beat = setInterval(() => { if (ws.readyState === 1) ws.send('{"type":"HEARTBEAT"}'); }, 5000); end('got'); } else if (m.type === 'ID-TAKEN') { this.held = false; end('taken'); } else if (m.type === 'ERROR' || m.type === 'INVALID-KEY') end('error'); };
    ws.onclose = () => { if (this.ws !== ws) return; if (!over) end('error'); else this.ws = null; };
  }
  get pass() { return this.token; }
  key(k: string) { this.token = k.slice(0, 32); }
  get lost() { return this.held && (!this.ws || this.ws.readyState > 1) && !this.trying; }
  release() { if (this.held) this.token = rid(16); this.held = false; this.trying = false; clearTimeout(this.timer); clearInterval(this.beat); quiet(this.ws); this.ws = null; }
}
