// 軸やベルトの「おすすめの線」と「おすすめの場所」を探す
import { BUILDS, DRY, ORE, T } from './data';
import { at, H, inMap, OFF, W } from './map';
import { CUT, drains, itemOf, Machine, Sim } from './sim';

const RIVER = 34 + OFF;
export type Tile = [number, number, number];
export const dirOf = (ax: number, ay: number, bx: number, by: number) => (by < ay ? 0 : bx > ax ? 1 : by > ay ? 2 : 3);

// from のどれかから to まで、一番短い線を1回で探す
export function linePath(s: Sim, b: string, from: Machine[], to: Machine, trees = false): Tile[] | null {
  const free = (x: number, y: number) => { if (!inMap(x, y)) return false; const w = s.blocked(b, x, y); return !w || (trees && w === CUT); }, ends = new Map(s.around(to).map(c => [at(c[0], c[1]), c[2]])), prev = new Map<number, number>(), q: number[] = [];
  for (const f of from) for (const [x, y] of s.around(f)) if (free(x, y) && !prev.has(at(x, y))) { prev.set(at(x, y), -1); q.push(at(x, y)); }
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
// 積む駅と、そこからもう引いてある線路
function joinedRails(s: Sim, load: Machine[]) { const out = [...load], seen = new Set(load.map(m => m.id)); for (let h = 0; h < out.length; h++) for (const [x, y] of s.around(out[h])) { const n = s.machineAt(x, y); if (n && n.b === 'rail' && !seen.has(n.id)) { seen.add(n.id); out.push(n); } } return out; }
const soft = (m: Machine) => m.b !== 'fire' && (BUILDS[m.b].kind === 'burner' || BUILDS[m.b].kind === 'smelt'); // 機械の次に、かまどや炉をつなぐ
export function suggestLine(s: Sim, b: string, only?: Machine): Tile[] | null {
  let best: Tile[] | null = null; const tryIt = (a: Machine[], c: Machine, trees = false) => { const p = linePath(s, b, a, c, trees); if (p && p.length < (b === 'rail' ? 160 : 40) && (!best || p.length < best.length)) best = p; };
  if (b === 'shaft') { const dst = only ? [only] : s.w.m.filter(m => drains(BUILDS[m.b]) && !(s.netInfo.get(m.id)?.have)); for (const c of dst.slice(0, 8)) { const spare = (n: number) => s.w.m.filter(m => { const q = s.isPower(m) && s.netInfo.get(m.id); return !!q && q.have > 0 && q.have - q.use >= n; }); tryIt(spare(BUILDS[c.b].power || 1), c); if (!only && !best) tryIt(spare(-1e9), c); } }
  if (b === 'pipe') { const near = s.w.m.filter(m => m.b === 'pump' || m.b === 'pipe' || (m.b === 'engine' && s.wet.has(m.id))); for (const c of (only ? [only] : s.w.m.filter(m => m.b === 'engine' && !s.wet.has(m.id))).slice(0, 4)) tryIt(near, c); }
  if (b === 'rail') { const st = s.w.m.filter(m => m.b === 'station'), load = st.filter(m => m.r === 'load' && !s.lines.has(m.id)), drop = st.filter(m => m.r === 'drop'); const from = joinedRails(s, load); for (const trees of [false, true]) if (!best) for (const c of drop.slice(0, 4)) tryIt(from, c, trees); } // 森でふさがれていたら、切る木がわかるように通す
  if (b === 'belt') { const src = s.w.m.filter(m => (BUILDS[m.b].kind === 'maker' || soft(m)) && !s.around(m).some(([x, y, side]) => { const n = s.machineAt(x, y); return !!n && (n.b === 'store' || (n.b === 'belt' && n.d !== (side + 2) % 4)); })), dst = s.w.m.filter(m => m.b === 'store'); for (const late of [false, true]) if (!best) for (const a of src.filter(m => soft(m) === late).slice(0, 8)) for (const c of dst.slice(0, 8)) tryIt([a], c); }
  return best;
}
export function suggestSpot(s: Sim, b: string, px: number, py: number): [number, number] | null {
  const d = BUILDS[b], pts: [number, number, number][] = [[px, py, .5]];
  const mk = (f: (m: Machine) => boolean) => s.w.m.filter(f).map(m => [m.x + .5, m.y + .5] as [number, number]);
  let near: [number, number][] = [];
  if (b === 'engine') { near = mk(m => m.b === 'pump'); if (near.length) { px = near[near.length - 1][0]; py = near[near.length - 1][1]; near = []; pts[0] = [px, py, 1]; } }
  if (b === 'station') { // 1つ目は採掘機の横、2つ目は大きな製鉄炉か倉庫の横
    const n = s.w.m.reduce((q, m) => q + (m.b !== 'station' ? 0 : m.r === 'load' ? 1 : -1), 0), to = n > 0 ? s.w.m.find(m => m.b === 'store') : [...s.w.m].reverse().find(m => m.b === 'deep') || [...s.w.m].reverse().find(m => m.b === 'miner'); if (to) return (n > 0 ? beside(s, b, to, px, py, reach(s)) : null) || beside(s, b, to, px, py, null); }
  if (b === 'wheel') { near = mk(m => drains(BUILDS[m.b]) && !(s.netInfo.get(m.id)?.have)); if (!near.length) { let bd = 1e9, c: [number, number] | null = null; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (s.map.terr[at(x, y)] === T.rock) { const q = Math.hypot(x - px, y - py) + Math.abs(x - RIVER); if (q < bd) { bd = q; c = [x, y]; } } if (c) near = [c]; } }
  if (d.on === 'ore' || d.on === 'wood' || d.kind === 'bellows') return farSpot(s, b, px, py);
  if (d.kind === 'maker') near = mk(m => (m.b === 'wheel' || !!m.done) && s.netInfo.get(m.id)!.use < s.netInfo.get(m.id)!.have);
  if (b === 'furnace' || b === 'works') near = mk(m => (BUILDS[m.b].kind === 'source' || !!m.done)); // あとで水車ふいごをつなげるように、水車の近く
  if (b === 'store') {
    near = mk(m => BUILDS[m.b].kind === 'maker');
    // まだ機械がなければ、これから機械を置く岩場の近くにする。ベルトが短く済む
    if (!near.length) { let bd = 1e9; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (s.map.terr[at(x, y)] === T.rock) { const q = Math.hypot(x - px, y - py) + Math.abs(x - RIVER); if (q < bd) { bd = q; near = [[x, y]]; } } }
  }
  if (near.length) { near.sort((a, c) => Math.hypot(a[0] - px, a[1] - py) - Math.hypot(c[0] - px, c[1] - py)); pts.push([near[0][0], near[0][1], 2]); }
  let best: [number, number] | null = null, bs = 1e9;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (Math.abs(x - px) > 26 || Math.abs(y - py) > 26 || s.blocked(b, x, y)) continue;
    if (x <= px && px < x + d.w && y <= py && py < y + d.h) continue; // 自分の足もとは避ける
    let v = 0; for (const [a, c, w] of pts) v += Math.hypot(x + d.w / 2 - a, y + d.h / 2 - c) * w;
    if (b === 'engine' || b === 'station') for (let c = 0; c < d.h; c++) for (let a = 0; a < d.w; a++) if (ORE[s.map.terr[at(x + a, y + c)]]) v += 3; // 鉱石の上は、採掘機のために空けておく
    // 機械どうしがくっつきすぎると、軸やベルトを引けない
    if (d.w > 1) for (const m of s.w.m) if (BUILDS[m.b].w > 1 && Math.abs(m.x - x) < 3 && Math.abs(m.y - y) < 3) v += 3;
    if (v < bs) { bs = v; best = [x, y]; }
  }
  return best;
}
// 地図全体から探す物。ほり機は水の近くの鉱石、のこぎりは水車の近くの森、ふいごは炉のとなり
function farSpot(s: Sim, b: string, px: number, py: number): [number, number] | null {
  const d = BUILDS[b], pw = s.w.m.filter(m => BUILDS[m.b].kind === 'source' || !!m.done && !!BUILDS[m.b].power && !drains(BUILDS[m.b])); let best: [number, number] | null = null, bs = 1e9;
  const toPower = (x: number, y: number) => { let q = 40; for (const m of pw) q = Math.min(q, Math.hypot(m.x - x, m.y - y)); return q; };
  const toWater = (x: number, y: number) => { for (let r = 1; r < 16; r++) for (let k = -r; k <= r; k++) for (const [a, c] of [[x + k, y - r], [x + k, y + r], [x - r, y + k], [x + r, y + k]]) if (inMap(a, c) && s.map.terr[at(a, c)] === T.water) return r; return 16; };
  const test = (x: number, y: number, v: number) => { if (v < bs && !s.blocked(b, x, y)) { bs = v; best = [x, y]; } };
  if (d.kind === 'bellows') { for (const f of s.w.m) if (f.air !== undefined && !BUILDS[f.b].power) { const fed = s.around(f).some(([x, y]) => s.machineAt(x, y)?.b === b); for (let y = f.y - d.h; y <= f.y + 2; y++) for (let x = f.x - d.w; x <= f.x + 2; x++) { const cornerX = x === f.x - d.w || x === f.x + 2, cornerY = y === f.y - d.h || y === f.y + 2; if (cornerX === cornerY) continue; test(x, y, toPower(x, y) + (fed ? 200 : 0) + Math.hypot(x - px, y - py) * .1); } } return best; }
  const terr = (x: number, y: number) => (inMap(x, y) ? s.map.terr[at(x, y)] : 0), rich = (x: number, y: number) => { let n = 0, t = terr(x, y); for (let c = -2; c < d.h + 2; c++) for (let a = -2; a < d.w + 2; a++) if (terr(x + a, y + c) === t) n++; return n; };
  if (d.deep) { const pumps = s.w.m.filter(m => m.b === 'pump'); if (pumps.length) { for (let y = 1; y < H - d.h; y++) for (let x = 1; x < W - d.w; x++) { if (!ORE[terr(x, y)]) continue; for (const p of pumps) if (Math.max(Math.abs(p.x - x), Math.abs(p.y - y)) <= DRY) test(x, y, Math.hypot(p.x - x, p.y - y) - 8 * touch(s, b, x, y) + (itemOf(p) === ORE[terr(x, y)] ? 0 : 20) - (p.on ? 30 : 0)); } if (best) return best; } }
  // 水がぬけていない採掘機があれば、その近くに置く
  if (b === 'pump') { const wetDeep = s.w.m.filter(m => BUILDS[m.b].deep && !s.dry.has(m.id) && !s.w.m.some(p => p.b === 'pump' && Math.max(Math.abs(p.x - m.x), Math.abs(p.y - m.y)) <= DRY)); for (const m of wetDeep) for (let y = m.y - DRY; y <= m.y + DRY; y++) for (let x = m.x - DRY; x <= m.x + DRY; x++) if (ORE[terr(x, y)]) test(x, y, Math.hypot(x - m.x, y - m.y)); if (best) return best; }
  // ポンプは石炭の岩場のはしに置き、真ん中を採掘機に残す
  if (b === 'pump') { for (let y = 1; y < H - d.h; y++) for (let x = 1; x < W - d.w; x++) if (terr(x, y) === T.coal) test(x, y, Math.hypot(x - px, y - py) * .5 + rich(x, y) * .6); if (best) return best; }
  for (let y = 1; y < H - d.h; y++) for (let x = 1; x < W - d.w; x++) {
    if (d.on === 'ore') { const t = s.map.terr[at(x, y)]; if (!ORE[t] || (t === T.coal && !s.w.stats['got.coal'])) continue; test(x, y, Math.min(toWater(x, y) * 1.5, toPower(x, y)) + Math.hypot(x - px, y - py)); }
    else { const v = toPower(x, y) * 1.5 + Math.hypot(x - px, y - py) * .3; if (v < bs) test(x, y, v); }
  }
  return best;
}
// 採掘機がくっつくポンプと蒸気機関の数。くっつくと、掘った石炭がそのまま入る
const touch = (s: Sim, b: string, x: number, y: number) => new Set(s.around({ id: 0, b, x, y, d: 0 }).map(([a, c]) => s.machineAt(a, c)).filter(m => m && BUILDS[m.b].kind === 'steam')).size;
// まだつながっていない積む駅から、線路を引いて行ける所
function reach(s: Sim) {
  const open = (x: number, y: number) => { const w = s.blocked('rail', x, y); return !w || w === CUT; };
  const seen = new Set<number>(), q: number[] = []; for (const m of s.w.m) if (m.b === 'station' && m.r === 'load' && !s.lines.has(m.id)) for (const [x, y] of s.around(m)) if (open(x, y) && !seen.has(at(x, y))) { seen.add(at(x, y)); q.push(at(x, y)); }
  for (let h = 0; h < q.length; h++) { const x = q[h] % W, y = (q[h] / W) | 0; for (const [a, c] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (inMap(a, c) && !seen.has(at(a, c)) && open(a, c)) { seen.add(at(a, c)); q.push(at(a, c)); } } return seen;
}
// 相手の建物にくっつく場所。自分に近い側を選ぶ
function beside(s: Sim, b: string, to: Machine, px: number, py: number, ok: Set<number> | null): [number, number] | null {
  const d = BUILDS[b], q = BUILDS[to.b]; let best: [number, number] | null = null, bs = 1e9;
  for (let gap = 0; gap < 24 && !best; gap++) for (let y = to.y - d.h - gap; y <= to.y + q.h + gap; y++) for (let x = to.x - d.w - gap; x <= to.x + q.w + gap; x++) {
    const ax = x + d.w > to.x && x < to.x + q.w, ay = y + d.h > to.y && y < to.y + q.h; if (gap === 0 && !(ax !== ay)) continue; if (s.blocked(b, x, y)) continue;
    let open = 0; for (const [a, c] of s.around({ id: 0, b, x, y, d: 0 })) if (ok ? ok.has(at(a, c)) && !s.blocked('rail', a, c) : !s.blocked('rail', a, c)) open++; if (ok && open < 2) continue; const v = Math.hypot(x - px, y - py) * .2 - open; if (v < bs) { bs = v; best = [x, y]; }
  }
  return best;
}
