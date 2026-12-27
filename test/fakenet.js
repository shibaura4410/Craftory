// 紹介役と直接通信のまね。遅れ、切断、画面の停止を起こせる
class FakeNet {
  constructor() { this.now = 0; this.q = []; this.clients = new Map(); this.pcs = new Map(); this.n = 0; this.up = true; this.blocked = new Set(); this.bytes = 0; this.count = 0; this.lag = 70; }
  later(ms, f) { this.q.push({ at: this.now + ms, f, n: ++this.n }); }
  step(dt) { this.now += dt * 1000; for (;;) { let b = null; for (const e of this.q) if (e.at <= this.now && (!b || e.at < b.at || (e.at === b.at && e.n < b.n))) b = e; if (!b) return; this.q.splice(this.q.indexOf(b), 1); b.f(); }
  }
  // 端末ごとの部品
  parts(dev) {
    const N = this;
    class WS {
      constructor(u) { const p = new URL(u).searchParams; this.id = p.get('id'); this.token = p.get('token'); this.readyState = 0; this.dev = dev; if (!/^[A-Za-z0-9]+(?:[ _-][A-Za-z0-9]+)*$/.test(this.id)) throw new Error('番号の形が違う'); dev.ws.add(this);
        N.later(60, () => { if (this.readyState) return; if (!N.up || dev.offline) return this.die(); const c = N.clients.get(this.id); if (c && c.token !== this.token) return this.rx({ type: 'ID-TAKEN', payload: { msg: 'ID is taken' } }); N.clients.set(this.id, this); this.beat = N.now; this.readyState = 1; this.rx({ type: 'OPEN' }); }); }
      rx(m) { if (this.dev.frozen()) { this.dev.held.push(() => this.rx(m)); return; } this.onmessage && this.onmessage({ data: JSON.stringify(m) }); }
      die() { this.readyState = 3; if (N.clients.get(this.id) === this) N.clients.delete(this.id); this.onclose && this.onclose(); }
      send(s) { const m = JSON.parse(s); this.beat = N.now; if (m.type === 'HEARTBEAT') return; if (!['OFFER', 'ANSWER', 'CANDIDATE'].includes(m.type) || ((m.type === 'OFFER' || m.type === 'ANSWER') && !(m.payload.sdp && m.payload.connectionId))) { this.die(); return; }
        N.later(60, () => { const d = N.clients.get(m.dst); if (d) d.rx({ ...m, src: this.id }); else if (this.readyState === 1) this.rx({ type: 'EXPIRE', src: m.dst }); }); }
      close() { if (this.readyState === 3) return; this.readyState = 3; if (dev.sticky) { N.later(60000, () => { if (N.clients.get(this.id) === this) N.clients.delete(this.id); }); return; } if (N.clients.get(this.id) === this) N.clients.delete(this.id); }
    }
    class DC { constructor(pc, label) { this.pc = pc; this.label = label; this.readyState = 'connecting'; this.bufferedAmount = 0; }
      send(s) { if (this.readyState !== 'open') throw new Error('閉じている'); if (s.length > 65536) throw new Error('長すぎる'); N.bytes += s.length; N.count++; const o = this.other, go = () => { if (o.pc.dead || this.pc.dead) return; const b = [dev.name, o.pc.dev.name].sort().join(); if (N.blocked.has(b)) return; if (o.pc.dev.frozen()) return; o.onmessage && o.onmessage({ data: s }); }; if (this.label === 'u' && N.count % 17 === 0) return; N.later(N.lag, go); } }
    class PC { constructor() { this.n = ++N.n; this.dev = dev; N.pcs.set(this.n, this); this.dcs = []; } createDataChannel(l) { const d = new DC(this, l); this.dcs.push(d); return d; }
      async createOffer() { return { type: 'offer', sdp: '' + this.n }; } async createAnswer() { return { type: 'answer', sdp: '' + this.n }; } async setLocalDescription() {}
      async setRemoteDescription(d) { const o = N.pcs.get(+d.sdp); if (d.type === 'offer') return; if (N.blocked.has([dev.name, o.dev.name].sort().join())) return;
        N.later(150, () => { if (this.dead || o.dead) return; for (const a of this.dcs) { const b = new DC(o, a.label); a.other = b; b.other = a; a.readyState = b.readyState = 'open'; o.ondatachannel && o.ondatachannel({ channel: b }); a.onopen && a.onopen(); } }); }
      async addIceCandidate() {} close() { this.dead = true; for (const d of this.dcs) { d.readyState = 'closed'; if (d.other) d.other.readyState = 'closed'; } } }
    return { WebSocket: WS, RTCPeerConnection: PC };
  }
}
// 何台かのスマホを、同じ時計で動かす
class Lab {
  constructor(boot) { this.boot = boot; this.net = new FakeNet(); this.phones = []; this.t = 1e12; }
  add(name, o = {}) { const dev = { name, ws: new Set(), held: [], frozen: () => x.frozen }; let x = { frozen: false }; x = this.boot({ now: this.t, ...o, extra: this.net.parts(dev) }); x.dev = dev; x.name = name; if (x.app) x.app.r.draw = () => {}; this.phones.push(x); return x; }
  async run(sec, dt = 1 / 20) { for (let t = 0; t < sec; t += dt) { this.t += dt * 1000; this.net.step(dt); for (const p of this.phones) p.advance(dt); await null; await null; await null; await null; } }
  // iPhoneのように、画面を離れた瞬間に全部止める
  away(x, clean = true) { if (clean) x.hide(true); else x.G.document.hidden = true; x.freeze(true); }
  back(x) { x.freeze(false); if (x.G.document.hidden) x.hide(false); }
  // 突然消える。紹介役の番号は60秒残る
  kill(x) { x.freeze(true); this.phones = this.phones.filter(p => p !== x); for (const w of x.dev.ws) this.net.later(60000, () => w.close()); }
  close(x) { x.pagehide(); this.phones = this.phones.filter(p => p !== x); for (const w of x.dev.ws) w.close(); for (const p of this.net.pcs.values()) if (p.dev === x.dev) p.close(); }
}
module.exports = { FakeNet, Lab };
