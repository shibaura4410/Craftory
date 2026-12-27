// 地図を種の番号から作る。どの端末でも同じ結果になるように、整数だけで計算する
import { O, T } from './data';
export const W = 64, H = 64;
export const at = (x: number, y: number) => y * W + x;
export const inMap = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H;
export const SPAWN = { x: 27, y: 31 };

export function hash(a: number, b: number, c: number) {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35) ^ Math.imul(c + 0x165667b1, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return (h ^ (h >>> 15)) >>> 0;
}
export interface GameMap { terr: Uint8Array; obj: Uint8Array }

export function makeMap(seed: number): GameMap {
  const terr = new Uint8Array(W * H), obj = new Uint8Array(W * H);
  const r = (x: number, y: number, k: number, n: number) => hash(seed + k * 7919, x, y) % n;
  // 川。上から下へ、少しずつ曲がる。始まりの場所の近くではまっすぐ
  const left: number[] = []; let cx = 34;
  for (let y = 31; y >= 0; y--) { if (y < 21 && y % 2 === 0) cx = Math.max(30, Math.min(40, cx + r(0, y, 1, 3) - 1)); left[y] = cx; }
  cx = 34;
  for (let y = 32; y < H; y++) { if (y > 41 && y % 2 === 0) cx = Math.max(30, Math.min(40, cx + r(0, y, 1, 3) - 1)); left[y] = cx; }
  const RW = 6;
  for (let y = 0; y < H; y++) {
    for (let x = left[y]; x < left[y] + RW; x++) terr[at(x, y)] = T.water;
    for (const x of [left[y] - 1, left[y] + RW]) terr[at(x, y)] = T.sand;
    if (r(1, y, 2, 3) === 0) terr[at(left[y] - 2, y)] = T.sand;
    if (r(2, y, 2, 3) === 0) terr[at(left[y] + RW + 1, y)] = T.sand;
  }
  // 歩いて渡れる浅瀬
  for (const y0 of [14, 49]) for (let y = y0; y < y0 + 2; y++) for (let x = left[y]; x < left[y] + RW; x++) terr[at(x, y)] = T.shallow;
  // かたまり。中心から離れるほど減る
  const blob = (bx: number, by: number, rx: number, ry: number, t: number, k: number) => {
    for (let y = by - ry; y <= by + ry; y++) for (let x = bx - rx; x <= bx + rx; x++) {
      if (!inMap(x, y)) continue; const i = at(x, y); if (terr[i] === T.water || terr[i] === T.shallow) continue;
      const d = ((x - bx) * (x - bx) * 100) / (rx * rx) + ((y - by) * (y - by) * 100) / (ry * ry);
      if (d < 85 + r(x, y, k, 30)) terr[i] = t;
    }
  };
  blob(28, 23, 4, 3, T.rock, 3); blob(31, 38, 2, 3, T.clay, 4);
  blob(left[7] - 6, 7, 5, 3, T.rock, 5); blob(left[54] - 6, 56, 4, 3, T.rock, 6); blob(left[26] + RW + 6, 25, 4, 4, T.rock, 7); blob(left[52] + RW + 7, 46, 4, 3, T.rock, 8);
  blob(left[17] - 3, 18, 2, 2, T.clay, 9); blob(left[36] + RW + 2, 36, 2, 3, T.clay, 10); blob(left[57] + RW + 2, 57, 2, 3, T.clay, 11);
  // 木は森ごとにまとめる
  const forest = (x: number, y: number) => {
    const s = 8, gx = Math.floor(x / s), gy = Math.floor(y / s), fx = x % s, fy = y % s;
    const v = (a: number, b: number) => r(a, b, 12, 100);
    return (v(gx, gy) * (s - fx) * (s - fy) + v(gx + 1, gy) * fx * (s - fy) + v(gx, gy + 1) * (s - fx) * fy + v(gx + 1, gy + 1) * fx * fy) / (s * s);
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = at(x, y), t = terr[i], n = r(x, y, 13, 1000), dx = Math.abs(x - SPAWN.x), dy = Math.abs(y - SPAWN.y), near = dx < 5 && dy < 5;
    if (t === T.rock) { if (n < 330) obj[i] = O.boulder; else if (n < 430) obj[i] = O.pebble; continue; }
    if (t === T.sand) { if (n < 120) obj[i] = O.pebble; continue; }
    if (t !== T.grass) continue;
    const f = forest(x, y), edge = x < 2 || y < 2 || x > W - 3 || y > H - 3;
    if (!near && (edge ? n < 700 : n < (f > 58 ? 300 : f > 42 ? 90 : 18))) obj[i] = O.tree;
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
