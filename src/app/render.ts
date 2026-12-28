// 世界を描く。計算はしない
import { BELTS, BUILDS, defOf, Item, LINE, MELTS, O, ORE, T } from '../core/data';
import { at, H, hash, inMap, W } from '../core/map';
import { DX, DY, itemOf, Machine, Sim, total } from '../core/sim';
import { Art, CHUNK, groundArt, Mk, Sprite } from './art';

export interface Person { x: number; y: number; dir: string; step: number; moving: boolean; swing: number; look: number; name: string; me: boolean; dim?: boolean; say?: string; tool?: string }
export interface Ghost { b: string; x: number; y: number; ok: boolean; path?: [number, number, number][]; bad?: Set<number>; erase?: Set<number> }
export interface Fx { t: number; x: number; y: number; icon?: string; text: string; color?: string }
export interface View { cx: number; cy: number; k: number; w: number; h: number; dpr: number }
export interface Scene { sim: Sim; view: View; alpha: number; time: number; people: Person[]; ghost: Ghost | null; mark: { x: number; y: number; big?: boolean } | null; fx: Fx[]; hits: Map<number, number>; stick: { x: number; y: number; dx: number; dy: number } | null; top: number; far: boolean }

export class Renderer {
  ground!: (cx: number, cy: number) => HTMLCanvasElement; tiles = new Map<number, HTMLCanvasElement>(); seed = -1; sorted: { y: number; f: () => void }[] = [];
  constructor(public g: CanvasRenderingContext2D, public art: Art, public mk: Mk, public font = 'system-ui, sans-serif') {}
  setMap(sim: Sim) { if (this.seed === sim.w.seed) return; this.seed = sim.w.seed; this.tiles.clear(); this.ground = groundArt(this.mk, sim.map, sim.w.seed); }
  tile(x: number, y: number) { const k = y * 99 + x; let c = this.tiles.get(k); if (!c) this.tiles.set(k, c = this.ground(x, y)); return c; }
  draw(s: Scene) {
    const { g, art } = this, { sim, view: v, time } = s, k = v.k, S = 16 * k; this.setMap(sim);
    const ox = Math.round(v.w / 2 - v.cx * S), oy = Math.round(v.h / 2 - v.cy * S), X = (x: number) => ox + Math.round(x * 16) * k, Y = (y: number) => oy + Math.round(y * 16) * k;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.imageSmoothingEnabled = false; g.fillStyle = '#4f7a3a'; g.fillRect(0, 0, v.w, v.h);
    const x0 = Math.max(0, Math.floor(-ox / S)), y0 = Math.max(0, Math.floor(-oy / S)), x1 = Math.min(W, Math.ceil((v.w - ox) / S)), y1 = Math.min(H, Math.ceil((v.h - oy) / S));
    if (x1 <= x0 || y1 <= y0) return;
    const a0 = Math.floor(x0 / CHUNK), b0 = Math.floor(y0 / CHUNK), a1 = Math.floor((x1 - 1) / CHUNK), b1 = Math.floor((y1 - 1) / CHUNK), C = CHUNK * S;
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) g.drawImage(this.tile(a, b), ox + a * C, oy + b * C, C, C);
    // 次に見えそうな所を、1コマに1つだけ先に描いておく
    ahead: for (let b = Math.max(0, b0 - 1); b <= Math.min(H / CHUNK - 1, b1 + 1); b++) for (let a = Math.max(0, a0 - 1); a <= Math.min(W / CHUNK - 1, a1 + 1); a++) if (!this.tiles.has(b * 99 + a)) { this.tile(a, b); break ahead; }
    const put = (sp: Sprite, x: number, y: number) => g.drawImage(sp.c, x, y, sp.w * k, sp.h * k);
    // 川の流れ
    g.fillStyle = '#8fc6e2'; const fl = time * 14;
    for (let y = y0 - 1; y < y1; y++) for (let x = x0; x < x1; x++) { if (y < 0) continue; const i = at(x, y), t = sim.map.terr[i]; if ((t !== T.water && t !== T.shallow) || sim.grid[i]) continue; const h = hash(5, x, y); if (h % 3) continue;
      const yy = (h % 160) / 10 + (fl % 16), ly = yy % 16; const lx = 2 + (h >> 8) % 11; g.fillRect(ox + (x * 16 + lx) * k, oy + Math.floor(y * 16 + ly) * k, k, 3 * k); }
    this.sorted.length = 0; const over: (() => void)[] = [];
    const bframe = Math.floor(time * 8) % 4, spin = Math.floor(time * 6);
    // 平らな物
    const seen = new Set<number>();
    for (let y = Math.max(0, y0 - 3); y < Math.min(H, y1 + 3); y++) for (let x = Math.max(0, x0 - 3); x < Math.min(W, x1 + 3); x++) {
      const i = at(x, y), id = sim.grid[i];
      if (id) { if (seen.has(id)) continue; seen.add(id); const m = sim.byId.get(id); if (m) this.machine(s, m, X, Y, S, put, bframe, spin, over); continue; }
      const o = sim.objAt(i), px = ox + x * S, py = oy + y * S, h = hash(9, x, y);
      if (!o) { const st = sim.w.objs[i]; if (st && st[1] > 0 && sim.map.obj[i] === O.tree) put(art.s.stump, px, py + 4 * k); continue; }
      const shake = s.hits.get(i) || 0, sx = shake > 0 ? Math.round(Math.sin(shake * 40) * 1.5) * k : 0;
      if (o === O.pebble) put(h & 1 ? art.s.pebble : art.s.pebble2, px, py + 6 * k);
      else if (o === O.twig) put(art.s.twig, px, py + 5 * k);
      else if (o === O.vine) put(art.s.vine, px, py + 6 * k);
      else if (o === O.tree) this.sorted.push({ y: y + .95, f: () => { const hide = s.people.some(p => p.me && Math.abs(p.x - x - .5) < .75 && p.y < y + .9 && p.y > y - .9); if (hide) g.globalAlpha = .5; put(h & 1 ? art.s.tree : art.s.tree2, px - 4 * k + sx, py - 16 * k); g.globalAlpha = 1; } });
      else if (o >= O.boulder) this.sorted.push({ y: y + .9, f: () => { put(o === O.boulder ? art.s.boulder : art.s[o === O.copper ? 'orecopper' : o === O.tin ? 'oretin' : o === O.iron ? 'oreiron' : 'orecoal'], px + sx, py - k); const st = sim.w.objs[i]; if (st && st[1] === 0 && st[0]) put(st[0] > 1 ? art.s.crack2 : art.s.crack1, px + sx, py + 3 * k); } });
    }
    for (const p of s.people) this.sorted.push({ y: p.y, f: () => this.person(p, X, Y, k) });
    this.sorted.sort((a, b) => a.y - b.y); for (const o of this.sorted) o.f();
    for (const f of over) f();
    for (const p of s.people) if (p.say) this.bubble(p, X, Y, k);
    if (s.ghost) this.ghost(s, s.ghost, ox, oy, S, time);
    if (s.mark) this.mark(s.mark, X, Y, v, time, s.top);
    for (const f of s.fx) { const a = Math.min(1, f.t * 2.5), px = X(f.x), py = Y(f.y) - (1.2 - f.t) * 22 * k; g.globalAlpha = a; this.label(f.text, px + (f.icon ? 7 * k : 0), py, k, f.color || '#fff'); if (f.icon && art.icons[f.icon]) { g.font = `700 ${this.fs(v)}px ${this.font}`; const w = g.measureText(f.text).width; put(art.icons[f.icon], px + 6 * k - w / 2 - 13 * k, py - 9 * k); } g.globalAlpha = 1; }
    if (s.stick) { const q = s.stick, r = 46 * v.dpr; g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2 * v.dpr; g.beginPath(); g.arc(q.x, q.y, r, 0, 7); g.stroke(); g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.arc(q.x + q.dx * r, q.y + q.dy * r, 18 * v.dpr, 0, 7); g.fill(); }
  }
  fs(v: { dpr: number }) { return Math.round(14 * v.dpr); }
  label(t: string, x: number, y: number, k: number, col: string) { const g = this.g; g.font = `700 ${Math.round(5.4 * k)}px ${this.font}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineWidth = Math.max(2, k * 1.2); g.lineJoin = 'round'; g.strokeStyle = '#2b2433'; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); }
  person(p: Person, X: (n: number) => number, Y: (n: number) => number, k: number) {
    const g = this.g, look = this.art.people[p.look % this.art.people.length], f = p.moving ? [1, 0, 2, 0][Math.floor(p.step) % 4] : 0, d = p.dir === 'l' ? 'r' : p.dir, sp = look[d + f], bob = p.moving && f === 0 ? 1 : 0;
    const px = X(p.x) - 5 * k, py = Y(p.y) - (13 + bob) * k; g.globalAlpha = p.dim ? .4 : 1; g.fillStyle = 'rgba(30,35,25,.3)'; g.fillRect(X(p.x) - 4 * k, Y(p.y) - k, 8 * k, 2 * k);
    const tool = p.swing > 0 && p.tool ? this.art.icons[p.tool] : null, drawTool = () => { if (!tool) return; g.save(); const s = p.dir === 'l' ? -1 : 1; g.translate(X(p.x) + s * 5 * k, Y(p.y) - 5 * k); g.scale(s, 1); g.rotate(-1.2 + (1 - p.swing) * 2.4); g.drawImage(tool.c, -2 * k, -11 * k, 12 * k, 12 * k); g.restore(); };
    if (p.dir === 'u') drawTool();
    if (p.dir === 'l') { g.save(); g.translate(px + 10 * k, py); g.scale(-1, 1); g.drawImage(sp.c, 0, 0, sp.w * k, sp.h * k); g.restore(); } else g.drawImage(sp.c, px + (p.swing > 0 && !p.tool ? Math.round(Math.sin(p.swing * 9)) * k : 0), py, sp.w * k, sp.h * k);
    if (p.dir !== 'u') drawTool();
    if (!p.me) this.label(p.name, X(p.x), py - 2 * k, k, '#fff'); g.globalAlpha = 1;
  }
  bubble(p: Person, X: (n: number) => number, Y: (n: number) => number, k: number) {
    const g = this.g, py = Y(p.y) - 13 * k; g.font = `700 ${Math.round(5.4 * k)}px ${this.font}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const w = g.measureText(p.say!).width / 2 + 4 * k, x = X(p.x), y = py - (p.me ? 13 : 20) * k; g.fillStyle = '#2b2433'; g.fillRect(x - w - k, y - k, 2 * w + 2 * k, 11 * k); g.fillRect(x - 2 * k, y + 10 * k, 4 * k, 2 * k); g.fillStyle = '#fff7df'; g.fillRect(x - w, y, 2 * w, 9 * k); g.fillRect(x - k, y + 9 * k, 2 * k, 2 * k); g.fillStyle = '#2b2433'; g.fillText(p.say!, x, y + 6.8 * k);
  }
  machine(s: Scene, m: Machine, X: (n: number) => number, Y: (n: number) => number, S: number, put: (sp: Sprite, x: number, y: number) => void, bf: number, spin: number, over: (() => void)[]) {
    const { g, art } = this, { sim } = s, k = S / 16, d = defOf(m), lv = (m.lv || 1) > 1 ? '@' + m.lv : '', px = X(m.x), py = Y(m.y), pw = sim.net.get(m.id) || 0;
    if (d.kind === 'bridge') { put(art.s.bridge, px, py); return; }
    if (BELTS.has(m.b)) { this.belt(s, m, X, Y, S, bf, over); return; }
    if (d.kind === 'shaft') { let mask = 0; for (let a = 0; a < 4; a++) { const n = sim.machineAt(m.x + DX[a], m.y + DY[a]); if (n && sim.isPower(n)) mask |= 1 << a; } put(art.s[`shaft${mask}_${pw && sim.netInfo.get(m.id)!.have ? spin & 1 : 0}`], px, py); return; }
    if (d.kind === 'pipe' || d.kind === 'rail') {
      let mask = 0; for (let a = 0; a < 4; a++) { const n = sim.machineAt(m.x + DX[a], m.y + DY[a]); if (n && (n.b === m.b || (d.kind === 'rail' ? n.b === 'station' : BUILDS[n.b].kind === 'steam'))) mask |= 1 << a; }
      const t = sim.map.terr[at(m.x, m.y)]; if (d.kind === 'rail' && (t === T.water || t === T.shallow)) { g.fillStyle = '#2b2433'; const up = mask & 5 && !(mask & 10); g.fillRect(px + (up ? k : 0), py + (up ? 0 : k), S - (up ? 2 * k : 0), S - (up ? 0 : 2 * k)); g.fillStyle = '#6b4426'; g.fillRect(px + (up ? 2 * k : 0), py + (up ? 0 : 2 * k), S - (up ? 4 * k : 0), S - (up ? 0 : 4 * k)); }
      put(art.s[d.kind + mask], px, py); return;
    }
    if (d.kind === 'source' || d.kind === 'site') {
      if (d.kind === 'site' && !m.done) { g.drawImage(art.s.site.c, px, py, d.w * S, d.h * S); const need = Object.values(d.needs!).reduce((a, b) => a + b!, 0), v = total(m.in) / need; over.push(() => this.bar(px + 6 * k, py + (d.h * 8 - 3) * k, (d.w * 16 - 12) * k, v, k)); return; }
      put(art.s[(d.kind === 'site' ? 'bigwheel' : 'wheel') + (spin % 4) + lv], px, py); return;
    }
    if (d.kind === 'station') this.train(s, m, X, Y, k, put);
    const steam = d.kind === 'steam', go = steam ? !!m.on && (!d.power || sim.netInfo.get(m.id)!.use > 0) : false;
    const sprite = steam ? art.s[m.b + (go ? Math.floor(s.time * (m.b === 'pump' ? 4 : 9)) % 4 : 0) + lv] : d.kind === 'station' ? art.s['station' + m.r + lv] : d.kind === 'store' ? art.s['store' + lv] : m.b === 'kiln' ? art.s['kiln' + lv] : d.kind === 'burner' || d.kind === 'smelt' ? art.s[m.b + lv] : art.s[m.b + (pw && (!d.deep || sim.dry.has(m.id)) && (d.kind === 'bellows' || total(m.out) < d.capOut!) ? Math.floor(s.time * (2 + pw / 20) * (1 + ((m.lv || 1) - 1) * .5)) % 4 : 0) + lv];
    const busy = sim.busy(m), top = py + d.h * S - (sprite.h - (m.b === 'fire' ? 0 : 2)) * k;
    this.sorted.push({ y: m.y + d.h - .1, f: () => {
      put(sprite, px, top);
      if (m.b === 'kiln') { if (busy) { g.globalAlpha = .85 + .15 * Math.sin(s.time * 9); put(art.s.glow, px + 10 * k, top + 25 * k); g.globalAlpha = 1; for (let i = 0; i < 3; i++) { const t = (s.time * .5 + i / 3) % 1; g.globalAlpha = .5 * (1 - t); g.fillStyle = '#e9e6e0'; const r = Math.round(2 + t * 4) * k; g.fillRect(px + Math.round(22 + Math.sin(t * 5 + i) * 2) * k, top - Math.round(t * 16) * k, r, r); g.globalAlpha = 1; } } }
      if (m.b === 'pit' && busy) { g.globalAlpha = .7 + .2 * Math.sin(s.time * 7); g.fillStyle = '#e5502e'; g.fillRect(px + 13 * k, top + 26 * k, 6 * k, 3 * k); for (let i = 0; i < 4; i++) { const t = (s.time * .35 + i / 4) % 1; g.globalAlpha = .55 * (1 - t); g.fillStyle = '#cfc9c4'; const r = Math.round(3 + t * 5) * k; g.fillRect(px + Math.round(13 + Math.sin(t * 4 + i) * 4) * k, top + Math.round(6 - t * 20) * k, r, r); } g.globalAlpha = 1; }
      const puff = (x: number, y: number, n: number, sp: number, big: number, col: string) => { for (let i = 0; i < n; i++) { const t = (s.time * sp + i / n) % 1; g.globalAlpha = .6 * (1 - t); g.fillStyle = col; const r = Math.round(3 + t * big) * k; g.fillRect(px + Math.round(x + Math.sin(t * 4 + i) * 3 + t * 4) * k - (r >> 1), top + Math.round(y - t * 24) * k, r, r); } g.globalAlpha = 1; };
      if (go) { if (m.b === 'pump') puff(28, 4, 4, .5, 5, '#e9e6e0'); else puff(8, 1, 6, .9, 7, '#d8d3d0'); }
      if (m.b === 'workson') { if (busy) { puff(10, 1, 5, .5, 8, '#bdb6b4'); puff(22, 1, 5, .45, 8, '#bdb6b4'); } }
      else if (d.kind === 'smelt' && busy) { const big = m.b === 'blaston', q = .8 + .2 * Math.sin(s.time * 13); g.globalAlpha = q; if (big) g.drawImage(art.s.melt.c, px + 17 * k, top + 48 * k, 14 * k, 15 * k); else put(art.s.melt, px + 11 * k, top + 28 * k); g.fillStyle = '#ffd75e'; g.fillRect(px + (big ? 15 : 10) * k, top + 2 * k, (big ? 18 : 12) * k, 2 * k); for (let i = 0; i < 4; i++) { const t = (s.time * .8 + i / 4) % 1; g.globalAlpha = 1 - t; g.fillStyle = i & 1 ? '#ffd75e' : '#f59a35'; g.fillRect(px + Math.round((big ? 23 : 15) + Math.sin(i * 9 + Math.floor(s.time * .8 + i / 4) * 5) * 6) * k, top - Math.round(t * 14) * k, 2 * k, 2 * k); } g.globalAlpha = 1; }
      if (m.b === 'fire' && (busy || m.fuel! > 0)) put(art.s['flame' + (Math.floor(s.time * 7) & 1)], px + 3 * k, top + 3 * k);
    } });
    if (busy && !steam && d.kind !== 'station') over.push(() => { const v = d.kind === 'burner' ? m.p! / d.time! : m.p! / ((d.kind === 'smelt' ? MELTS[m.r!].time : d.time!) * 100); this.bar(px + 3 * k, py + d.h * S + k, d.w * S - 6 * k, v, k); });
    // 困っている時の吹き出し
    let need = ''; if (d.kind === 'maker') need = d.deep && !sim.dry.has(m.id) ? 'pipe' : !pw ? 'power' : total(m.out) >= d.capOut! ? itemOf(m) : ''; if (d.kind === 'bellows' && !pw) need = 'power';
    if (d.kind === 'smelt' && !busy && (total(m.in) || total(m.out))) { const c = MELTS[m.r!], lack = (Object.keys(c.cost) as Item[]).find(i => (m.in![i] || 0) < c.cost[i]!); need = total(m.out) + c.n > d.capOut! ? c.to : lack || (d.power ? 'power' : 'wind'); }
    if (m.b === 'pit' && !busy && total(m.out)) need = 'charcoal'; if (d.kind === 'burner' && !d.self && m.in!.clay && !busy) need = total(m.out) >= d.capOut! ? 'brick' : m.b === 'fire' ? 'twig' : 'log';
    if (d.kind === 'burner' && !d.self && !need && !busy && total(m.out)) need = 'brick';
    if (steam && !m.on) need = m.in!.coal || m.p ? 'pipe' : 'coal';
    if (need) over.push(() => { const bx = px + (d.w * S) / 2 - 9 * k, by = top - 15 * k + Math.round(Math.sin(s.time * 4)) * k; g.fillStyle = '#2b2433'; g.fillRect(bx + k, by, 16 * k, 17 * k); g.fillRect(bx, by + k, 18 * k, 15 * k); g.fillRect(bx + 7 * k, by + 17 * k, 4 * k, 2 * k); g.fillStyle = need === 'power' || steam || total(m.out) < d.capOut! && need !== 'brick' ? '#ffd9c9' : '#fff7df'; g.fillRect(bx + k, by + k, 16 * k, 15 * k); put(art.icons[need], bx + 3 * k, by + 2 * k); });
  }
  // ベルトの仲間。向きのある物は、右向きの絵を回して描く
  belt(s: Scene, m: Machine, X: (n: number) => number, Y: (n: number) => number, S: number, bf: number, over: (() => void)[]) {
    const { g, art } = this, { sim } = s, k = S / 16, d = defOf(m), lv = (m.lv || 1) > 1 ? '@' + m.lv : '', px = X(m.x), py = Y(m.y), fr = lv ? Math.floor(s.time * 8 * m.lv!) % 4 : bf;
    const turn = (n: string, a: number, flip = false, x = -8, y = -8) => { const sp = art.s[n]; g.save(); g.translate(px + S / 2, py + S / 2); g.rotate((a * Math.PI) / 2); if (flip) g.scale(1, -1); g.drawImage(sp.c, x * k, y * k, sp.w * k, sp.h * k); g.restore(); };
    const flat = m.b === 'belt' || m.b === 'under', out = m.b === 'under' && m.r === 'out';
    if (m.b === 'belt') {
      const back = (m.d + 2) % 4, feeds = (dir: number) => { const n = sim.machineAt(m.x + DX[dir], m.y + DY[dir]); return !!n && (n.b === 'outlet' ? n.r !== '' : n.b === 'under' && n.r === 'out' ? n.d === (dir + 2) % 4 : sim.flows(n, m, (dir + 2) % 4)); };
      const l = feeds((m.d + 3) % 4), r = feeds((m.d + 1) % 4), bend = !feeds(back) && l !== r;
      if (bend) turn('bend' + fr + lv, m.d - 1, r); else { turn('belt' + fr + lv, m.d - 1); if (l) turn('join' + lv, m.d - 1); if (r) turn('join' + lv, m.d - 1, true); }
    } else if (m.b === 'under') turn(out ? 'belt' + fr + lv : 'under' + lv, m.d - 1); else { const sp = art.s[m.b + lv]; g.drawImage(sp.c, px, py, S, S); }
    if (m.it) { const it = m.it as Item, t = Math.min(1, (Math.min(m.p!, d.time!) + (m.p! < d.time! ? s.alpha : 0)) / d.time!), f = m.f ?? (m.d + 2) % 4, to = flat ? m.d : t < .5 ? -1 : sim.aim(m); over.unshift(() => { const a = t < .5 ? f : to, q = a < 0 || (m.b === 'outlet' && t < .5) ? 0 : t < .5 ? .5 - t : t - .5; g.drawImage(art.icons[it].c, Math.round(px + (8 - 6 + (a < 0 ? 0 : DX[a]) * q * 16) * k), Math.round(py + (8 - 7 + (a < 0 ? 0 : DY[a]) * q * 16) * k), 12 * k, 12 * k); }); }
    if (m.b === 'under') over.push(() => { turn((out ? 'hoodout' : 'hoodin') + lv, m.d - 1); if (!sim.tun.has(m.id)) this.label('!', px + S / 2, py - k, k, '#ff8d7d'); });
    if (m.b === 'sort' || m.b === 'outlet') { const ic = m.r && art.icons[m.r]; if (!ic) over.push(() => this.label('?', px + S / 2, py + 11 * k, k, '#ffd75e')); else if (m.b === 'sort' || !m.it) g.drawImage(ic.c, px + 3 * k, py + 3 * k, 10 * k, 10 * k); if (m.b === 'sort' && ic) over.push(() => { g.fillStyle = '#2b2433'; g.fillRect(px + 9 * k, py - 3 * k, 9 * k, 9 * k); g.fillStyle = '#fff7df'; g.fillRect(px + 10 * k, py - 2 * k, 7 * k, 7 * k); g.drawImage(ic.c, px + 10 * k, py - 2 * k, 7 * k, 7 * k); }); }
  }
  // 機関車と貨車。線路の道の上の、今の位置に描く。友だちの画面でも同じ位置になる
  train(s: Scene, m: Machine, X: (n: number) => number, Y: (n: number) => number, k: number, put: (sp: Sprite, x: number, y: number) => void) {
    const l = s.sim.lines.get(m.id); if (!l || m.r !== 'load') return; const { art } = this, d = defOf(m), n = l.path.length, long = n * 10, run = Math.min(long, m.p! + (m.p! < long && m.s ? s.alpha * d.speed! : 0)), back = m.s === 2, pos = m.s === 0 ? 0 : back ? long - run : run;
    const spot = (q: number): [number, number] => { q = Math.max(0, Math.min(n - 1, q / 10 - .5)); const i = Math.floor(q), f = q - i, a = l.path[i], b = l.path[Math.min(n - 1, i + 1)]; return [(a % W) * (1 - f) + (b % W) * f + .5, ((a / W) | 0) * (1 - f) + ((b / W) | 0) * f + .5]; };
    const load = (Object.keys(m.c!) as Item[]).find(i => m.c![i]), cars = Math.min(n - 1, 1 + (m.lv || 1));
    for (let c = cars; c >= 0; c--) { const at0 = pos + (back ? c : -c) * 11 + (back ? 0 : 0), q = Math.max(0, Math.min(long, at0)), [x, y] = spot(q), [x1, y1] = spot(q + (back ? -4 : 4)), [x2, y2] = spot(q - (back ? -4 : 4)), dx = x1 - x2, dy = y1 - y2, flat = Math.abs(dx) >= Math.abs(dy), left = flat && dx < 0;
      this.sorted.push({ y: y + .3, f: () => { const g = this.g, sp = c ? art.s[flat ? 'wagonr' : 'wagond'] : art.s[flat ? 'locor' : dy > 0 ? 'locod' : 'locou'], px = X(x) - Math.round(sp.w / 2) * k, py = Y(y) + 7 * k - sp.h * k;
        if (left) { g.save(); g.translate(px + sp.w * k, py); g.scale(-1, 1); g.drawImage(sp.c, 0, 0, sp.w * k, sp.h * k); g.restore(); } else put(sp, px, py);
        if (c && load) put(art.icons[load], X(x) - 6 * k, py - 4 * k);
        if (!c && m.s) for (let i = 0; i < 4; i++) { const t = (s.time * .9 + i / 4) % 1; g.globalAlpha = .55 * (1 - t); g.fillStyle = '#e9e6e0'; const r = Math.round(2 + t * 6) * k; g.fillRect(px + (flat ? (left ? 3 : 18) : 6) * k - Math.round(dx * t * 14) * k, py - Math.round(2 + t * 16) * k, r, r); } g.globalAlpha = 1; } }); }
  }
  bar(x: number, y: number, w: number, v: number, k: number) { const g = this.g; g.fillStyle = '#2b2433'; g.fillRect(x, y, w, 4 * k); g.fillStyle = '#5a5263'; g.fillRect(x + k, y + k, w - 2 * k, 2 * k); g.fillStyle = '#ffd75e'; g.fillRect(x + k, y + k, Math.round(((w - 2 * k) / k) * Math.max(0, Math.min(1, v))) * k, 2 * k); }
  ghost(s: Scene, h: Ghost, ox: number, oy: number, S: number, time: number) {
    const { g, art } = this, k = S / 16, d = BUILDS[h.b], v = s.view, cell = (x: number, y: number, c: string) => { g.fillStyle = c; g.fillRect(ox + x * S, oy + y * S, S, S); };
    // マス目
    g.fillStyle = 'rgba(255,255,255,.14)'; for (let x = Math.floor(-ox / S); x <= (v.w - ox) / S; x++) g.fillRect(ox + x * S, 0, Math.max(1, k / 2), v.h); for (let y = Math.floor(-oy / S); y <= (v.h - oy) / S; y++) g.fillRect(0, oy + y * S, v.w, Math.max(1, k / 2));
    if (h.erase) { for (const id of h.erase) { const m = s.sim.byId.get(id); if (m) s.sim.cells(m, (_, x, y) => cell(x, y, 'rgba(220,60,50,.5)')); } return; }
    if (!d) return;
    // 置ける地面を光らせる
    const want = d.on === 'rock' ? T.rock : d.on === 'clay' ? T.clay : d.on === 'water' ? T.water : d.on === 'ore' ? 99 : -1;
    if (want >= 0) { const a = .16 + .1 * Math.sin(time * 4); for (let y = Math.max(0, Math.floor(-oy / S)); y < Math.min(H, (v.h - oy) / S); y++) for (let x = Math.max(0, Math.floor(-ox / S)); x < Math.min(W, (v.w - ox) / S); x++) if (inMap(x, y) && (want === 99 ? !!ORE[s.sim.map.terr[at(x, y)]] : s.sim.map.terr[at(x, y)] === want) && !s.sim.grid[at(x, y)]) cell(x, y, `rgba(255,240,150,${a})`); }
    if (LINE.has(h.b)) {
      // 地下を通る所は、点線で見せる
      if (h.b === 'belt' || h.b === 'under') { const p = h.path || []; for (let i = 0; i + 1 < p.length; i++) if (p[i][2] >> 2 === 1) { const [x, y] = p[i], [a, b] = p[i + 1], n = Math.abs(a - x) + Math.abs(b - y); for (let q = 1; q < n; q++) { const cx = x + (Math.sign(a - x) * q), cy = y + (Math.sign(b - y) * q); cell(cx, cy, 'rgba(255,215,94,.22)'); g.fillStyle = '#ffd75e'; g.fillRect(ox + (cx + .5) * S - 3 * k, oy + (cy + .5) * S - 3 * k, 6 * k, 6 * k); g.fillStyle = '#2b2433'; g.fillRect(ox + (cx + .5) * S - k, oy + (cy + .5) * S - k, 2 * k, 2 * k); } } }
      for (const [x, y, dir] of h.path || []) { const bad = h.bad!.has(at(x, y)); g.globalAlpha = .8; if (h.b === 'belt' || h.b === 'under') { const op = dir >> 2, lay = (n: string) => g.drawImage(art.s[n].c, -S / 2, -S / 2, S, S); g.save(); g.translate(ox + (x + .5) * S, oy + (y + .5) * S); if (op !== 4) g.rotate((((dir & 3) - 1) * Math.PI) / 2); if (op === 4) lay('split'); else if (op === 1) { lay('under'); lay('hoodin'); } else { lay('belt' + (Math.floor(time * 8) % 4)); if (op === 2) lay('hoodout'); } g.restore(); } else if (h.b === 'bridge') g.drawImage(art.s.bridge.c, ox + x * S, oy + y * S, S, S); else if (h.b === 'rail' || h.b === 'pipe') { const on = new Set(h.path!.map(p => at(p[0], p[1]))); let m = 0; for (let a = 0; a < 4; a++) { const nx = x + DX[a], ny = y + DY[a], n = s.sim.machineAt(nx, ny); if (on.has(at(nx, ny)) || (n && (n.b === h.b || (h.b === 'rail' ? n.b === 'station' : BUILDS[n.b].kind === 'steam')))) m |= 1 << a; } g.drawImage(art.s[h.b + m].c, ox + x * S, oy + y * S, S, S); } else { const on = new Set(h.path!.map(p => at(p[0], p[1]))); let m = 0; for (let a = 0; a < 4; a++) { const nx = x + DX[a], ny = y + DY[a], n = s.sim.machineAt(nx, ny); if (on.has(at(nx, ny)) || (n && s.sim.isPower(n))) m |= 1 << a; } g.drawImage(art.s[`shaft${m}_0`].c, ox + x * S, oy + y * S, S, S); } g.globalAlpha = 1; cell(x, y, bad ? 'rgba(230,60,50,.5)' : 'rgba(120,220,120,.28)'); }
      return;
    }
    if (h.x < 0) return;
    const sp = d.kind === 'site' ? art.s.site : h.b === 'station' ? art.s['station' + (s.sim.w.m.reduce((q, m) => q + (m.b !== 'station' ? 0 : m.r === 'load' ? 1 : -1), 0) > 0 ? 'drop' : 'load')] : h.b === 'wheel' ? art.s.wheel0 : art.s[h.b] || art.s[h.b + '0'];
    for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) cell(h.x + x, h.y + y, h.ok ? 'rgba(120,230,120,.45)' : 'rgba(230,60,50,.5)');
    g.globalAlpha = .75; if (d.kind === 'site') g.drawImage(sp.c, ox + h.x * S, oy + h.y * S, d.w * S, d.h * S); else g.drawImage(sp.c, ox + h.x * S, oy + (h.y + d.h) * S - (sp.h - (sp.h > d.h * 16 ? 2 : 0)) * k, sp.w * k, sp.h * k); g.globalAlpha = 1;
    g.strokeStyle = h.ok ? '#fff' : '#ff8d7d'; g.lineWidth = 2 * v.dpr; g.strokeRect(ox + h.x * S, oy + h.y * S, d.w * S, d.h * S);
  }
  // 次に行く所の矢印。画面の外なら、端で向きを示す
  mark(m: { x: number; y: number; big?: boolean }, X: (n: number) => number, Y: (n: number) => number, v: View, time: number, topCss: number) {
    const g = this.g, k = v.k, px = X(m.x), py = Y(m.y), pad = 30 * v.dpr, top = topCss * v.dpr, bot = 150 * v.dpr, bob = Math.round((Math.sin(time * 5) + 1) * 2) * k;
    const inside = px > pad && px < v.w - pad && py > top && py < v.h - bot, r = 5 * k;
    const tri = (a: number, x: number, y: number, z: number, far = false) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); if (far) { g.moveTo(0, z * 1.25); g.lineTo(-z * .85, -z * .75); g.lineTo(0, -z * .25); g.lineTo(z * .85, -z * .75); } else { g.moveTo(0, z); g.lineTo(-z * .9, -z * .6); g.lineTo(z * .9, -z * .6); } g.closePath(); g.lineWidth = 2.5 * k; g.lineJoin = 'round'; g.strokeStyle = '#2b2433'; g.stroke(); g.fillStyle = '#ffd75e'; g.fill(); g.restore(); };
    if (inside) { tri(0, px, py - (m.big ? 30 : 16) * k - bob, r); return; }
    const cx = v.w / 2, cy = (top + v.h - bot) / 2, a = Math.atan2(py - cy, px - cx), sx = (v.w / 2 - pad) / Math.abs(Math.cos(a) || 1e-6), sy = ((v.h - bot - top) / 2) / Math.abs(Math.sin(a) || 1e-6), q = Math.min(sx, sy) - bob;
    tri(a - Math.PI / 2, cx + Math.cos(a) * q, cy + Math.sin(a) * q, r * 1.6, true);
  }
}
