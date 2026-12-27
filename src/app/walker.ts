// 自分の人を動かす。位置は画面側の都合なので、世界の計算には入れない
import { at, H, inMap, W } from '../core/map';
import { OBJS, T } from '../core/data';
import { Sim } from '../core/sim';

export type Act = { t: 'gather'; i: number; hold: boolean; left: number } | { t: 'open'; id: number } | { t: 'go' };
const R = 0.28, SPEED = 4.6;
export class Walker {
  x = 0; y = 0; dir: 'd' | 'u' | 'l' | 'r' = 'd'; moving = false; step = 0; swing = 0; // swing: 1から0へ減る
  path: [number, number][] = []; act: Act | null = null; wait = 0; stuck = 0;
  constructor(public sim: () => Sim) {}
  free(x: number, y: number) { const s = this.sim(); for (const [a, b] of [[-R, -R], [R, -R], [-R, R * .6], [R, R * .6]]) if (s.solid(Math.floor(x + a), Math.floor(y + b))) return false; return true; }
  // 埋まった時は、近くの空いた所へ出す
  unstick() { if (this.free(this.x, this.y)) return; for (let r = 1; r < 12; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const x = Math.floor(this.x) + dx + .5, y = Math.floor(this.y) + dy + .5; if (this.free(x, y)) { this.x = x; this.y = y; return; } } }
  face(dx: number, dy: number) { this.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : dy > 0 ? 'd' : 'u'; }
  move(dx: number, dy: number, dt: number): boolean {
    const l = Math.hypot(dx, dy); if (l < 1e-6) return false; const v = SPEED * dt * Math.min(1, l); dx = (dx / l) * v; dy = (dy / l) * v; this.face(dx, dy); let ok = false;
    if (this.free(this.x + dx, this.y)) { this.x += dx; ok = Math.abs(dx) > v * .2; } else { const s = Math.sign(dx); for (const e of [.12, -.12]) if (Math.abs(dx) > v * .5 && this.free(this.x + s * .1, this.y + e * 3)) { if (this.free(this.x, this.y + Math.sign(e) * v)) { this.y += Math.sign(e) * v; ok = true; } break; } }
    if (this.free(this.x, this.y + dy)) { this.y += dy; ok = ok || Math.abs(dy) > v * .2; } else { const s = Math.sign(dy); for (const e of [.12, -.12]) if (Math.abs(dy) > v * .5 && this.free(this.x + e * 3, this.y + s * .1)) { if (this.free(this.x + Math.sign(e) * v, this.y)) { this.x += Math.sign(e) * v; ok = true; } break; } }
    this.moving = true; this.step += dt * 7; return ok;
  }
  // 目的のマスのとなりまでの道。着けない時は null
  route(goal: (x: number, y: number) => boolean): [number, number][] | null {
    const s = this.sim(), sx = Math.floor(this.x), sy = Math.floor(this.y), prev = new Int32Array(W * H).fill(-2), q = [at(sx, sy)]; prev[q[0]] = -1;
    for (let h = 0; h < q.length; h++) {
      const i = q[h], x = i % W, y = (i / W) | 0;
      if (goal(x, y)) { const p: [number, number][] = []; for (let k = i; k >= 0 && prev[k] !== -1; k = prev[k]) p.unshift([k % W + .5, ((k / W) | 0) + .5]); return p; }
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nx = x + dx, ny = y + dy; if (!inMap(nx, ny) || prev[at(nx, ny)] !== -2 || s.solid(nx, ny)) continue;
        if (dx && dy && (s.solid(x + dx, y) || s.solid(x, y + dy))) continue; prev[at(nx, ny)] = i; q.push(at(nx, ny));
      }
    }
    return null;
  }
  gatherable(i: number) { const s = this.sim(); return !!s.objAt(i) || (s.map.terr[i] === T.clay && !s.grid[i]); }
  kind(i: number) { const s = this.sim(); return s.objAt(i) || (s.map.terr[i] === T.clay ? 100 : 0); }
  gather(i: number, hold: boolean): boolean {
    const x = i % W, y = (i / W) | 0, p = this.route((a, b) => Math.max(Math.abs(a - x), Math.abs(b - y)) <= 1 && (!!this.sim().objAt(i) || true)); if (!p) return false;
    this.path = p; this.act = { t: 'gather', i, hold, left: this.kind(i) === 100 ? 4 : 99 }; return true;
  }
  open(id: number): boolean { const m = this.sim().byId.get(id); if (!m) return false; const cells = this.sim().around(m), p = this.route((a, b) => cells.some(c => Math.abs(c[0] - a) + Math.abs(c[1] - b) <= 1)); if (!p) return false; this.path = p; this.act = { t: 'open', id }; return true; }
  go(x: number, y: number) { const p = this.route((a, b) => a === x && b === y); if (p) { this.path = p; this.act = { t: 'go' }; } return !!p; }
  stop() { this.path = []; this.act = null; }
  next(i: number, kind: number): number { // 近くにある同じ物
    const x0 = i % W, y0 = (i / W) | 0; let best = -1, bd = 99;
    for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) { const x = x0 + dx, y = y0 + dy; if (!inMap(x, y)) continue; const j = at(x, y); if (j === i && kind !== 100) continue; if (this.kind(j) !== kind) continue; const d = Math.hypot(x + .5 - this.x, y + .5 - this.y); if (d < bd) { bd = d; best = j; } }
    return bd < 8 ? best : -1;
  }
  // stick: 指でなぞっている向き。何かに届いたら f を呼ぶ
  update(dt: number, stick: [number, number] | null, f: { hit: (i: number) => void; open: (id: number) => void }) {
    this.unstick(); // 立っている所に、木が生えたり友だちが機械を置いたりした時
    this.moving = false; this.swing = Math.max(0, this.swing - dt * 3.2); this.wait -= dt;
    if (stick) { this.stop(); this.move(stick[0], stick[1], dt); return; }
    if (this.path.length) {
      const [tx, ty] = this.path[0], dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy);
      if (d < .09) { this.path.shift(); this.stuck = 0; } else { const bx = this.x, by = this.y; this.move(dx / Math.min(1, d) , dy / Math.min(1, d), Math.min(dt, d / SPEED)); this.stuck = Math.hypot(this.x - bx, this.y - by) < .2 * SPEED * Math.min(dt, d / SPEED) ? this.stuck + dt : 0; if (this.stuck > .5) this.stop(); }
      return;
    }
    const a = this.act; if (!a) return;
    if (a.t === 'go') { this.act = null; return; }
    if (a.t === 'open') { this.act = null; const m = this.sim().byId.get(a.id); if (m) { this.face(m.x + .5 - this.x, m.y + .5 - this.y); f.open(a.id); } return; }
    const x = a.i % W, y = (a.i / W) | 0, k = this.kind(a.i);
    if (!k || a.left <= 0) { if (a.hold && this.last) { const n = this.next(a.i, this.last); if (n >= 0) { this.gather(n, true); return; } } this.act = null; return; }
    if (this.wait <= 0) { this.last = k; this.face(x + .5 - this.x, y + .5 - this.y); this.swing = 1; this.wait = k >= 4 ? .42 : .3; if (k === 100) { this.wait = .5; if (!a.hold) a.left--; } f.hit(a.i); }
  }
  last = 0;
  needsTool(i: number) { const o = this.sim().objAt(i); return o ? OBJS[o].tool : undefined; }
}
