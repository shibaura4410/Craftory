// 軸やベルトの「おすすめの線」と「おすすめの場所」を探す
import { BUILDS, T } from './data';
import { at, H, inMap, W } from './map';
import { Machine, Sim } from './sim';

export type Tile = [number, number, number];
export const dirOf = (ax: number, ay: number, bx: number, by: number) => (by < ay ? 0 : bx > ax ? 1 : by > ay ? 2 : 3);

export function linePath(s: Sim, b: string, from: Machine, to: Machine): Tile[] | null {
  const free = (x: number, y: number) => inMap(x, y) && !s.blocked(b, x, y), ends = new Map(s.around(to).map(c => [at(c[0], c[1]), c[2]])), prev = new Map<number, number>(), q: number[] = [];
  for (const [x, y] of s.around(from)) if (free(x, y)) { prev.set(at(x, y), -1); q.push(at(x, y)); }
  for (let h = 0; h < q.length; h++) {
    const i = q[h], x = i % W, y = (i / W) | 0;
    if (ends.has(i)) {
      const p: number[] = []; for (let k = i; k >= 0; k = prev.get(k)!) p.unshift(k);
      return p.map((j, n) => { const a = j % W, c = (j / W) | 0, nx = p[n + 1]; return [a, c, nx === undefined ? (ends.get(i)! + 2) % 4 : dirOf(a, c, nx % W, (nx / W) | 0)]; });
    }
    // まっすぐ進む向きを先に調べて、曲がり角を減らす
    const pv = prev.get(i)!, d0 = pv >= 0 ? dirOf(pv % W, (pv / W) | 0, x, y) : 1;
    for (const t of [0, 1, 3, 2]) { const d = (d0 + t) % 4, nx = x + [0, 1, 0, -1][d], ny = y + [-1, 0, 1, 0][d]; if (free(nx, ny) && !prev.has(at(nx, ny))) { prev.set(at(nx, ny), i); q.push(at(nx, ny)); } }
  }
  return null;
}
export function suggestLine(s: Sim, b: string): Tile[] | null {
  let best: Tile[] | null = null; const tryIt = (a: Machine, c: Machine) => { const p = linePath(s, b, a, c); if (p && p.length < 40 && (!best || p.length < best.length)) best = p; };
  if (b === 'shaft') { const src = s.w.m.filter(m => s.isPower(m) && (s.netInfo.get(m.id)?.have || 0) > 0), dst = s.w.m.filter(m => BUILDS[m.b].kind === 'maker' && !(s.netInfo.get(m.id)?.have)); for (const a of src.slice(0, 40)) for (const c of dst.slice(0, 6)) tryIt(a, c); }
  if (b === 'belt') { const src = s.w.m.filter(m => (BUILDS[m.b].kind === 'maker' || m.b === 'kiln') && !s.around(m).some(([x, y, side]) => { const n = s.machineAt(x, y); return !!n && (n.b === 'store' || (n.b === 'belt' && n.d !== (side + 2) % 4)); })), dst = s.w.m.filter(m => m.b === 'store'); for (const kiln of [false, true]) if (!best) for (const a of src.filter(m => (m.b === 'kiln') === kiln).slice(0, 8)) for (const c of dst.slice(0, 8)) tryIt(a, c); }
  return best;
}
export function suggestSpot(s: Sim, b: string, px: number, py: number): [number, number] | null {
  const d = BUILDS[b], pts: [number, number, number][] = [[px, py, .5]];
  const mk = (f: (m: Machine) => boolean) => s.w.m.filter(f).map(m => [m.x + .5, m.y + .5] as [number, number]);
  let near: [number, number][] = [];
  if (b === 'wheel') { near = mk(m => BUILDS[m.b].kind === 'maker' && !(s.netInfo.get(m.id)?.have)); if (!near.length) { let bd = 1e9, c: [number, number] | null = null; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (s.map.terr[at(x, y)] === T.rock) { const q = Math.hypot(x - px, y - py) + Math.abs(x - 34); if (q < bd) { bd = q; c = [x, y]; } } if (c) near = [c]; } }
  if (d.kind === 'maker') near = mk(m => (m.b === 'wheel' || !!m.done) && s.netInfo.get(m.id)!.use < s.netInfo.get(m.id)!.have);
  if (b === 'store') {
    near = mk(m => BUILDS[m.b].kind === 'maker');
    // まだ機械がなければ、これから機械を置く岩場の近くにする。ベルトが短く済む
    if (!near.length) { let bd = 1e9; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (s.map.terr[at(x, y)] === T.rock) { const q = Math.hypot(x - px, y - py) + Math.abs(x - 34); if (q < bd) { bd = q; near = [[x, y]]; } } }
  }
  if (near.length) { near.sort((a, c) => Math.hypot(a[0] - px, a[1] - py) - Math.hypot(c[0] - px, c[1] - py)); pts.push([near[0][0], near[0][1], 2]); }
  let best: [number, number] | null = null, bs = 1e9;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (Math.abs(x - px) > 26 || Math.abs(y - py) > 26 || s.blocked(b, x, y)) continue;
    if (x <= px && px < x + d.w && y <= py && py < y + d.h) continue; // 自分の足もとは避ける
    let v = 0; for (const [a, c, w] of pts) v += Math.hypot(x + d.w / 2 - a, y + d.h / 2 - c) * w;
    // 機械どうしがくっつきすぎると、軸やベルトを引けない
    if (d.w > 1) for (const m of s.w.m) if (BUILDS[m.b].w > 1 && Math.abs(m.x - x) < 3 && Math.abs(m.y - y) < 3) v += 3;
    if (v < bs) { bs = v; best = [x, y]; }
  }
  return best;
}
