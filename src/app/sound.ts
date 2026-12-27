// 音を鳴らす係。iPhoneは最初に画面を触るまで鳴らせないので、触るたびに確かめる
import { BAR, BASE, LOOP, RATE, SFX, song, VOICE } from './synth';
export interface Vol { se: number; env: number; bgm: number } // 0から100
type Src = { s: AudioBufferSourceNode; g: GainNode; v: number; quiet: number };
export class Sound {
  ctx: AudioContext | null = null; hidden = false; private bufs = new Map<string, AudioBuffer>(); private bus!: Record<keyof Vol, GainNode>; private loops = new Map<string, Src>(); private want: Record<string, number> = {};
  private bar = 0; private next = 0; private lastT = -1; private stuck = 0; private lastPlay = new Map<string, number>(); private tried = 0;
  constructor(public vol: Vol) { }
  // 指が触れた時に呼ぶ。ここでだけ、音を始められる
  touch() {
    if (this.hidden) return; const C = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }); const Ctx = C.AudioContext || C.webkitAudioContext; if (!Ctx) return;
    // 動いているはずなのに時計が進んでいない時は、作り直す(ほかのアプリから戻ったあとに起きることがある)
    if (this.ctx && this.ctx.state === 'running') { const n = performance.now(); if (n - this.stuck > 1500) { if (this.ctx.currentTime === this.lastT) this.drop(); else this.lastT = this.ctx.currentTime; this.stuck = n; } }
    if (this.ctx && this.ctx.state === 'closed') this.drop();
    if (!this.ctx) { try { const a = (navigator as unknown as { audioSession?: { type: string } }).audioSession; if (a) a.type = 'ambient'; } catch { /* 選べない端末 */ } try { this.ctx = new Ctx(); } catch { return; } this.wire(); this.stuck = performance.now(); this.lastT = -1; }
    if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => { /* 次に触った時にもう一度 */ });
  }
  private drop() { try { void this.ctx?.close(); } catch { /* 済み */ } this.ctx = null; this.loops.clear(); this.bufs.clear(); this.next = 0; }
  private wire() {
    const c = this.ctx!, comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; comp.connect(c.destination); this.bus = {} as Record<keyof Vol, GainNode>;
    for (const k of ['se', 'env', 'bgm'] as const) { const g = c.createGain(); g.connect(comp); this.bus[k] = g; } this.apply();
  }
  private apply() { if (!this.ctx) return; const f = (v: number) => (v / 100) ** 1.6; this.bus.se.gain.value = f(this.vol.se) * .9; this.bus.env.gain.value = f(this.vol.env) * .8; this.bus.bgm.gain.value = f(this.vol.bgm) * .55; }
  set(v: Vol) { this.vol = v; this.apply(); }
  private buf(k: string, make: () => Float32Array) { let b = this.bufs.get(k); if (!b) { const x = make(); b = this.ctx!.createBuffer(1, x.length, RATE); b.getChannelData(0).set(x); this.bufs.set(k, b); } return b; }
  get on() { return !!this.ctx && this.ctx.state === 'running' && !this.hidden; }
  play(k: string, v = 1, gap = 40) {
    if (!this.on || !this.vol.se || !SFX[k]) return; const n = performance.now(); if (n - (this.lastPlay.get(k) || -1e9) < gap) return; this.lastPlay.set(k, n);
    const c = this.ctx!, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.buf(k, SFX[k]); s.playbackRate.value = .94 + Math.random() * .12; g.gain.value = v; s.connect(g); g.connect(this.bus.se); s.start();
  }
  // まわりの音の大きさ。0から1
  around(w: Record<string, number>) { this.want = w; }
  // 毎コマ呼ぶ
  tick(dt: number) {
    if (!this.on) return; const c = this.ctx!;
    if (this.vol.env) for (const k of Object.keys(LOOP)) {
      const w = Math.min(1, this.want[k] || 0); let l = this.loops.get(k);
      if (!l) { if (w < .02) continue; const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.buf('~' + k, LOOP[k]); s.loop = true; g.gain.value = 0; s.connect(g); g.connect(this.bus.env); s.start(0, Math.random() * s.buffer.duration); l = { s, g, v: 0, quiet: 0 }; this.loops.set(k, l); }
      l.v += (w - l.v) * Math.min(1, dt * 2.5); l.g.gain.value = l.v; l.quiet = l.v < .01 ? l.quiet + dt : 0; if (l.quiet > 3) { l.s.stop(); this.loops.delete(k); }
    } else if (this.loops.size) { for (const l of this.loops.values()) l.s.stop(); this.loops.clear(); }
    if (!this.vol.bgm) { this.next = 0; return; } if (this.next < c.currentTime) this.next = c.currentTime + (this.tried++ ? .4 : 2);
    if (this.next - c.currentTime < 1) { for (const n of song(this.bar)) { const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.buf('*' + n.k, VOICE[n.k]); s.playbackRate.value = n.hz / BASE; g.gain.value = n.v; s.connect(g); g.connect(this.bus.bgm); s.start(this.next + n.t); } this.bar++; this.next += BAR; }
  }
  hide(on: boolean) { this.hidden = on; if (!this.ctx) return; if (on) void this.ctx.suspend().catch(() => { /* なし */ }); else { this.lastT = -1; void this.ctx.resume().catch(() => { /* 次に触った時に鳴らす */ }); } }
}
