// 地図を種の番号から作る。どの端末でも同じ結果になるように、整数だけで計算する
import { O, T } from './data';
export const W = 128, H = 128;
// 前の版の地図(64×64)は、新しい地図の真ん中にそのまま入れる。OFF は、そのずれ
export const OLD = 64, OFF = 32;
export const at = (x: number, y: number) => y * W + x;
export const inMap = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H;
export const SPAWN = { x: 27 + OFF, y: 31 + OFF };

export function hash(a: number, b: number, c: number) {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35) ^ Math.imul(c + 0x165667b1, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return (h ^ (h >>> 15)) >>> 0;
}
export interface GameMap { terr: Uint8Array; obj: Uint8Array }

// この中の x、y は、前の版の地図の座標。-32から95まである。
// 0から63の中は、前の版と同じ順番と同じ数字で作るので、地形も石も木も変わらない
export function makeMap(seed: number): GameMap {
  const terr = new Uint8Array(W * H), obj = new Uint8Array(W * H), A = -OFF, B = OLD + OFF, i0 = (x: number, y: number) => at(x + OFF, y + OFF), inside = (x: number, y: number) => inMap(x + OFF, y + OFF);
  const r = (x: number, y: number, k: number, n: number) => hash(seed + k * 7919, x, y) % n;
  // 川。上から下へ、少しずつ曲がる。始まりの場所の近くではまっすぐ
  const left: Record<number, number> = {}; let cx = 34;
  const bend = (y: number) => { const out = y < 0 || y >= OLD; cx = Math.max(out ? 26 : 30, Math.min(out ? 46 : 40, cx + r(0, y, 1, 3) - 1)); };
  for (let y = 31; y >= A; y--) { if (y < 21 && y % 2 === 0) bend(y); left[y] = cx; }
  cx = 34;
  for (let y = 32; y < B; y++) { if (y > 41 && y % 2 === 0) bend(y); left[y] = cx; }
  const RW = 6;
  for (let y = A; y < B; y++) {
    for (let x = left[y]; x < left[y] + RW; x++) terr[i0(x, y)] = T.water;
    for (const x of [left[y] - 1, left[y] + RW]) terr[i0(x, y)] = T.sand;
    if (r(1, y, 2, 3) === 0) terr[i0(left[y] - 2, y)] = T.sand;
    if (r(2, y, 2, 3) === 0) terr[i0(left[y] + RW + 1, y)] = T.sand;
  }
  // 外側の小川。鉱石の近くでも水車を回せるように、大きな川へ流れこむ
  const creek = (from: number, to: number, y0: number, k: number) => { let y = y0; for (let x = from; x <= to; x++) { if (x % 3 === 0) y = Math.max(y0 - 2, Math.min(y0 + 2, y + r(x, y0, k, 3) - 1)); for (let q = -1; q <= 4; q++) { const i = i0(x, y + q); if (terr[i] === T.water) continue; if (q < 0 || q > 3) terr[i] = T.sand; else terr[i] = Math.abs(x - from) % 17 > 14 ? T.shallow : T.water; } } };
  creek(A, left[-15] - 1, -17, 21); creek(left[75] + RW, B - 1, 73, 22);
  // 歩いて渡れる浅瀬
  for (const y0 of [-24, 14, 49, 84]) for (let y = y0; y < y0 + 2; y++) for (let x = left[y]; x < left[y] + RW; x++) terr[i0(x, y)] = T.shallow;
  // かたまり。中心から離れるほど減る
  const blob = (bx: number, by: number, rx: number, ry: number, t: number, k: number) => {
    for (let y = by - ry; y <= by + ry; y++) for (let x = bx - rx; x <= bx + rx; x++) {
      if (!inside(x, y)) continue; const i = i0(x, y); if (terr[i] === T.water || terr[i] === T.shallow) continue;
      const d = ((x - bx) * (x - bx) * 100) / (rx * rx) + ((y - by) * (y - by) * 100) / (ry * ry);
      if (d < 85 + r(x, y, k, 30)) terr[i] = t;
    }
  };
  blob(28, 23, 4, 3, T.rock, 3); blob(31, 38, 2, 3, T.clay, 4);
  blob(left[7] - 6, 7, 5, 3, T.rock, 5); blob(left[54] - 6, 56, 4, 3, T.rock, 6); blob(left[26] + RW + 6, 25, 4, 4, T.rock, 7); blob(left[52] + RW + 7, 46, 4, 3, T.rock, 8);
  blob(left[17] - 3, 18, 2, 2, T.clay, 9); blob(left[36] + RW + 2, 36, 2, 3, T.clay, 10); blob(left[57] + RW + 2, 57, 2, 3, T.clay, 11);
  // 石炭は、あとの版で足した。ほかの岩場や川には重ねず、草の上にだけ置く
  const seam = (bx: number, by: number, rx: number, ry: number, k: number) => { for (let y = by - ry; y <= by + ry; y++) for (let x = bx - rx; x <= bx + rx; x++) { if (!inside(x, y) || (x >= 0 && y >= 0 && x < OLD && y < OLD) || terr[i0(x, y)] !== T.grass) continue; if (((x - bx) * (x - bx) * 100) / (rx * rx) + ((y - by) * (y - by) * 100) / (ry * ry) < 85 + r(x, y, k, 30)) terr[i0(x, y)] = T.coal; } };
  // 外側の鉱石。銅は北の小川の手前、すずは川の向こう、鉄は小川の奥
  const j = (k: number, n: number) => r(k, 77, 23, n * 2 + 1) - n;
  blob(8 + j(1, 3), -8, 5, 4, T.copper, 31); blob(12 + j(2, 3), 73, 5, 4, T.copper, 32);
  blob(63 + j(3, 3), 67, 4, 3, T.tin, 33); blob(58 + j(4, 3), -9, 4, 4, T.tin, 34);
  blob(-3 + j(5, 3), -25, 6, 4, T.iron, 35); blob(80 + j(6, 3), 83, 6, 4, T.iron, 36); blob(-20, 33 + j(7, 4), 4, 5, T.iron, 37);
  blob(-16, -8 + j(8, 2), 5, 4, T.rock, 38); blob(80, 25 + j(9, 5), 5, 5, T.rock, 39); blob(-14, 62 + j(10, 4), 5, 4, T.rock, 40); blob(74, -24, 5, 3, T.rock, 41);
  blob(20, -12, 2, 2, T.clay, 42); blob(74, 68, 2, 2, T.clay, 43); blob(-18, 12, 3, 3, T.clay, 44); blob(84, 48, 3, 3, T.clay, 45);
  // 木は森ごとにまとめる
  seam(-19 + r(1, 5, 31, 3), 12 + r(2, 5, 31, 5), 7, 6, 32); seam(79 + r(3, 5, 31, 5), 9 + r(4, 5, 31, 5), 6, 6, 33); seam(55 + r(5, 5, 31, 5), 87 + r(6, 5, 31, 3), 6, 5, 34);
  const forest = (x: number, y: number) => {
    const s = 8, gx = Math.floor(x / s), gy = Math.floor(y / s), fx = x - gx * s, fy = y - gy * s;
    const v = (a: number, b: number) => r(a, b, 12, 100);
    return (v(gx, gy) * (s - fx) * (s - fy) + v(gx + 1, gy) * fx * (s - fy) + v(gx, gy + 1) * (s - fx) * fy + v(gx + 1, gy + 1) * fx * fy) / (s * s);
  };
  const ORE: Record<number, number> = { [T.copper]: O.copper, [T.tin]: O.tin, [T.iron]: O.iron, [T.coal]: O.coal };
  for (let y = A; y < B; y++) for (let x = A; x < B; x++) {
    const i = i0(x, y), t = terr[i], n = r(x, y, 13, 1000), dx = Math.abs(x + OFF - SPAWN.x), dy = Math.abs(y + OFF - SPAWN.y), near = dx < 5 && dy < 5;
    if (ORE[t]) { if (n < 420) obj[i] = ORE[t]; continue; }
    if (t === T.rock) { if (n < 330) obj[i] = O.boulder; else if (n < 430) obj[i] = O.pebble; continue; }
    if (t === T.sand) { if (n < 120) obj[i] = O.pebble; continue; }
    if (t !== T.grass) continue;
    const f = forest(x, y), edge = x < A + 2 || y < A + 2 || x > B - 3 || y > B - 3, wild = x < 0 || y < 0 || x >= OLD || y >= OLD;
    if (!near && (edge ? n < 700 : n < (f > 58 ? (wild ? 420 : 300) : f > 42 ? (wild ? 130 : 90) : 18))) obj[i] = O.tree;
    else if (n > 962) obj[i] = O.pebble;
    else if (n > 920) obj[i] = O.twig;
    else if (n > 872) obj[i] = O.vine;
  }
  // 始まりの場所に、最初に使う物を必ず置く
  const put = (x: number, y: number, o: number) => { const i = at(SPAWN.x + x, SPAWN.y + y); if (terr[i] === T.grass || terr[i] === T.sand) obj[i] = o; };
  for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) obj[at(SPAWN.x + x, SPAWN.y + y)] = O.none;
  put(2, 0, O.pebble); put(3, -2, O.pebble); put(-2, 1, O.pebble); put(1, 3, O.pebble); put(-3, -2, O.pebble); put(4, 2, O.pebble);
  put(-2, -1, O.twig); put(2, 2, O.twig); put(-1, 3, O.twig); put(3, 1, O.twig);
  put(0, -3, O.vine); put(-3, 2, O.vine); put(2, -2, O.vine); put(-4, 0, O.vine);
  put(-5, -3, O.tree); put(-6, 1, O.tree); put(-5, 3, O.tree); put(-6, -1, O.tree); put(-4, 5, O.tree); put(-6, 4, O.tree);
  return { terr, obj };
}
