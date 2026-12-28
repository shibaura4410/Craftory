// 全体の地図。1マスを4点で描く。地面と木は1回だけ描いて、建物と人だけを描き直す
import { BELTS, BUILDS, LINE, O, T } from '../core/data';
import { at, H, W } from '../core/map';
import { Sim } from '../core/sim';
import type { Mk } from './art';
const P = 4;
export class Atlas {
  size = W * P; base: HTMLCanvasElement | null = null; seed = -1;
  key = { me: '#ffe14d', mate: '#ff8fd0', mach: '#ffa93b', goal: '#ffffff', copper: '#2fa98c', tin: '#f1f4fb', iron: '#a8433a', rock: '#8d8a99', clay: '#c9683f', coal: '#15121a', rail: '#c9a2ff' };
  constructor(private mk: Mk) { }
  private ground(s: Sim) {
    const c = this.mk(this.size, this.size), g = c.getContext('2d')!, C: Record<number, string> = { [T.grass]: '#7cab4d', [T.water]: '#3b7db6', [T.shallow]: '#7dc0d8', [T.sand]: '#dcc78e', [T.clay]: this.key.clay, [T.rock]: this.key.rock, [T.copper]: this.key.copper, [T.tin]: this.key.tin, [T.iron]: this.key.iron, [T.coal]: this.key.coal };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = at(x, y); g.fillStyle = C[s.map.terr[i]]; g.fillRect(x * P, y * P, P, P); if (s.map.obj[i] === O.tree) { g.fillStyle = '#44762f'; g.fillRect(x * P, y * P, P, P); g.fillStyle = '#5a9140'; g.fillRect(x * P + 1, y * P, 2, 2); } }
    return c;
  }
  draw(g: CanvasRenderingContext2D, s: Sim, people: { x: number; y: number; me: boolean }[], mark: { x: number; y: number } | null) {
    if (!this.base || this.seed !== s.w.seed) { this.base = this.ground(s); this.seed = s.w.seed; } g.drawImage(this.base, 0, 0);
    for (const m of s.w.m) { const d = BUILDS[m.b]; if (LINE.has(m.b) || BELTS.has(m.b)) { g.fillStyle = m.b === 'bridge' ? '#b98552' : m.b === 'rail' ? this.key.rail : '#5a3f2a'; g.fillRect(m.x * P + 1, m.y * P + 1, P - 2, P - 2); if (m.b === 'bridge') g.fillRect(m.x * P, m.y * P, P, P); continue; } g.fillStyle = '#2b2433'; g.fillRect(m.x * P - 1, m.y * P - 1, d.w * P + 2, d.h * P + 2); g.fillStyle = this.key.mach; g.fillRect(m.x * P, m.y * P, d.w * P, d.h * P); }
    const dot = (x: number, y: number, r: number, c: string) => { g.fillStyle = '#2b2433'; g.beginPath(); g.arc(x * P, y * P, r + 3, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x * P, y * P, r, 0, 7); g.fill(); };
    if (mark) { g.strokeStyle = '#2b2433'; g.lineWidth = 7; g.beginPath(); g.arc(mark.x * P, mark.y * P, 11, 0, 7); g.stroke(); g.strokeStyle = this.key.goal; g.lineWidth = 4; g.beginPath(); g.arc(mark.x * P, mark.y * P, 11, 0, 7); g.stroke(); }
    for (const p of people) dot(p.x, p.y, p.me ? 8 : 7, p.me ? this.key.me : this.key.mate);
  }
}
