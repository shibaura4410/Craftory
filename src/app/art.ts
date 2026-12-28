// ドット絵。すべてこのファイルの中で、文字と四角から描く。素材ファイルは使わない
import { Item } from '../core/data';
import { GameMap, H, hash, W, at, inMap } from '../core/map';
import { T } from '../core/data';

export type Canvas = HTMLCanvasElement;
export type Mk = (w: number, h: number) => Canvas;
export interface Sprite { c: Canvas; w: number; h: number }
const K = '#2b2433'; // 線の色

function text(mk: Mk, rows: string[], pal: Record<string, string>): Sprite {
  const w = Math.max(...rows.map(r => r.length)), h = rows.length, c = mk(w, h), g = c.getContext('2d')!;
  rows.forEach((r, y) => [...r].forEach((ch, x) => { const v = ch === '#' ? K : pal[ch]; if (v) { g.fillStyle = v; g.fillRect(x, y, 1, 1); } }));
  return { c, w, h };
}
type P = (x: number, y: number, w: number, h: number, c: string) => void;
function draw(mk: Mk, w: number, h: number, f: (p: P, g: CanvasRenderingContext2D) => void): Sprite {
  const c = mk(w, h), g = c.getContext('2d')!; f((x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(x, y, ww, hh); }, g); return { c, w, h };
}

const ICONS: Record<string, [string[], Record<string, string>]> = {
  stone: [['............', '....####....', '..##llmm##..', '.#lllmmmmd#.', '.#llmmmmmd#.', '#llmmmmmmdd#', '#lmmmmdmmdd#', '#mmmmddmddd#', '.#mmmmmddd#.', '..##dddd##..', '....####....', '............'], { l: '#c9ccd2', m: '#a0a5ae', d: '#777c88' }],
  twig: [['.........##.', '........#lb#', '.......#lb#.', '..##..#lb#..', '.#gg##lb#...', '..#ggbb#....', '...#lbb##...', '..#lb##bb#..', '.#lb#..#b#..', '#lb#....#...', '#b#.........', '.#..........'], { l: '#b98a55', b: '#8a5f36', g: '#7fb055' }],
  vine: [['....#....#..', '...#g#..#g#.', '.#.#g#.#gd#.', '#g##gd##gd#.', '#gd#gd#gd#..', '.#gdgdggd#..', '..#gggdg#...', '..#yyyyy#...', '..#gdgdg#...', '.#gd#g#gd#..', '.#d#.#.#d#..', '..#.....#...'], { g: '#8cc152', d: '#5b8f3a', y: '#d8c46a' }],
  flake: [['............', '.......##...', '......#wl#..', '.....#wwl#..', '....#wwlm#..', '...#wwlmd#..', '..#wwlmmd#..', '..#wlmmd#...', '.#wlmmdd#...', '.#lmddd#....', '..#####.....', '............'], { w: '#eef0f4', l: '#c9ccd2', m: '#9aa0ac', d: '#6d7280' }],
  log: [['............', '......####..', '....##bbbb#.', '..##bbbblb##', '.#bbblbbb#c#', '#bblbbbb#cy#', '#bbbbbl#cyc#', '#dbblbb#yc#.', '#ddbbb##c#..', '.#dddd###...', '..####......', '............'], { b: '#9c6b3f', l: '#7a4f2c', d: '#6b4426', c: '#e3bd84', y: '#c4935a' }],
  plank: [['............', '........###.', '......##ll#.', '....##llll#.', '..##llllmm#.', '##llllmm##m#', '#llmm##ll#d#', '#mm##lllld#.', '.##llllmm#..', '.#llmmdd#...', '.#mdd###....', '..###.......'], { l: '#e3bd84', m: '#c4935a', d: '#a4753f' }],
  gear: [['.....##.....', '..#.#ll#.#..', '.#l##ll##l#.', '..#llllll#..', '.##ll##ll##.', '#lll#..#mmm#', '#lll#..#mmm#', '.##lm##mm##.', '..#mmmmmm#..', '.#m##mm##m#.', '..#.#mm#.#..', '.....##.....'], { l: '#e0b374', m: '#b5814a' }],
  clay: [['............', '............', '....####....', '..##llll##..', '.#lllmmmm#..', '.#llmmmmmm#.', '#llmmmmmmm#.', '#lmmmmdmmmd#', '#mmmdmmmddd#', '.#mmmmdddd#.', '..########..', '............'], { l: '#dd9068', m: '#c06f48', d: '#95502f' }],
  brick: [['............', '............', '...########.', '..#llllllm#.', '.#llllllmd#.', '##########d#', '#mmmmmmmm#d#', '#mmdmmmmm#d#', '#mmmmmdmm##.', '#dddddddd#..', '##########..', '............'], { l: '#e58a63', m: '#c65f3f', d: '#8f3f2b' }],
  charcoal: [['............', '......####..', '....##mmmm#.', '..##mmmmlm##', '.#mmmlmmm#g#', '#mmlmmmm#gr#', '#mmmmml#grg#', '#ddlmmm#rg#.', '#dddmm##g#..', '.#dddd###...', '..####......', '............'], { m: '#4a4552', l: '#6a6474', d: '#35303d', g: '#7b7585', r: '#e2703a' }],
  axe: [['............', '...###......', '..#wwl##....', '.#wwllmb#...', '.#wllmbb##..', '.#llmbyb#l#.', '..##bb#yb##.', '....#bb#....', '.....#bb#...', '......#bb#..', '.......#b#..', '........#...'], { w: '#e4e7ec', l: '#b9bec8', m: '#8d93a0', b: '#9c6b3f', y: '#d8c46a' }],
  hammer: [['...####.....', '..#llmm#....', '.#llmmmd#...', '.#lmmmdd##..', '.#mmmddyb#..', '..#mddbyb#..', '...##byb#...', '.....#bb#...', '......#bb#..', '.......#bb#.', '........#b#.', '.........#..'], { l: '#c9ccd2', m: '#a0a5ae', d: '#777c88', b: '#9c6b3f', y: '#d8c46a' }],
  basket: [['...######...', '..#......#..', '.#........#.', '############', '#yoyoyoyoyo#', '#oyoyoyoyoy#', '.#yoyoyoyo#.', '.#oyoyoyoy#.', '.#yoyoyoyo#.', '..#yoyoyo#..', '..########..', '............'], { y: '#d9b36a', o: '#a97c3c' }],
  power: [['............', '.....##.....', '..##bbbb##..', '.#bbwbbbbb#.', '.#bwbbbbbb#.', '#bbbb##bbbb#', '#bbbb##bbbb#', '.#bbbbbbwb#.', '.#bbbbbwbb#.', '..##bbbb##..', '.....##.....', '............'], { b: '#5fa0cc', w: '#d7ecf7' }],
};

const ORE_ROWS = ['............', '....####....', '..##llmp##..', '.#lppmmmpd#.', '.#lpqmmmmd#.', '#llmmmppmdd#', '#lmmmdpqmdd#', '#mppmddmddd#', '.#pqmmmppd#.', '..##dddq##..', '....####....', '............'], BAR_ROWS = ['............', '............', '....#######.', '...#lllllm#.', '..#lwwllmd#.', '.########dd#', '#mmmmmmm#dd#', '#mlmmmmmd#d#', '#mmmmmmdd##.', '#########...', '............', '............'];
const rock = { l: '#c9ccd2', m: '#a0a5ae', d: '#777c88' }, bar = (w: string, l: string, m: string, d: string) => ({ w, l, m, d });
Object.assign(ICONS, {
  cuore: [ORE_ROWS, { ...rock, p: '#4fb39a', q: '#2f7f72' }], tinore: [ORE_ROWS, { ...rock, m: '#b9bdc6', p: '#ffffff', q: '#dfe6f2' }], ironore: [ORE_ROWS, { l: '#b7a7a3', m: '#94807d', d: '#6c5a5a', p: '#c4553a', q: '#8f3527' }],
  copper: [BAR_ROWS, bar('#ffd9b8', '#f0a070', '#d97c48', '#a8562c')], bronze: [BAR_ROWS, bar('#fff0b0', '#e6bd5a', '#c4963a', '#8f6a22')], iron: [BAR_ROWS, bar('#ffffff', '#c3cad6', '#949cab', '#666e7e')],
  coal: [ORE_ROWS, { l: '#6a6474', m: '#45404f', d: '#2f2b38', p: '#8a8496', q: '#5a5466' }],
  pipe: [['............', '.####.......', '#wllm#......', '#llmm######.', '.#lmlllllll#', '.#lmmmmmmmm#', '.#lmdddddddd', '.#lm########', '.#lm#.......', '#wllm#......', '#lmmd#......', '.####.......'], { w: '#eef1f6', l: '#c3cad6', m: '#949cab', d: '#666e7e' }],
  part: [['.....##.....', '..##.wl#.##.', '.#wl#ll#lm#.', '.#lllllllm#.', '..#ll##mm#..', '##ll#..#mm##', '#lll#..#mmd#', '##ll#..#mm##', '..#ll##mm#..', '.#lmmmmmmd#.', '.#mm#mm#dd#.', '..##.##.##..'], { w: '#ffffff', l: '#d5dbe6', m: '#a3abb9', d: '#6f7787' }],
  pick: [['...######...', '..#lwwlll##.', '.#lm####mml#', '.###.#bb##m#', '......#bb##.', '.....#bb#...', '....#bb#....', '...#bb#.....', '..#bb#......', '.#bb#.......', '#bb#........', '.##.........'], { w: '#fff0b0', l: '#e6bd5a', m: '#c4963a', b: '#9c6b3f' }],
  cart: [['............', '............', '#...........', '##########..', '.#yoyoyoy##.', '.#oyoyoyo#b#', '.#yoyoyoy#.#', '..########..', '...#gg##gg#.', '..#g##gg##g#', '..#g##gg##g#', '...#gg##gg#.'], { y: '#d9b36a', o: '#a97c3c', b: '#9c6b3f', g: '#c4963a' }],
  wind: [['............', '......###...', '.....#www#..', '......###w#.', '.#######ww#.', '#wwwwwwww#..', '.########...', '.######.....', '#wwwwww##...', '.#####ww#...', '....#ww#....', '.....##.....'], { w: '#d7ecf7' }],
  map: [['............', '.###....###.', '#ggg####ggg#', '#gggwwggggg#', '#ggwwgggrgg#', '#gwwggggggg#', '#gwwgyggggg#', '#ggwwgggggg#', '#gggwwgggrg#', '#ggg####ggg#', '.###....###.', '............'], { g: '#8dbb5d', w: '#4487bb', r: '#d9634c', y: '#ffd75e' }],
} as typeof ICONS);

const FRONT = ['...####...', '..#hhhh#..', '.#hhhhhh#.', '.#hssssh#.', '.#s#ss#s#.', '.#ssssss#.', '..#ssss#..', '.#cccccc#.', '#sccccccs#', '#sccCCccs#', '.#pppppp#.', '.#pp##pp#.', '.#bb##bb#.', '..##..##..'];
const BACK = ['...####...', '..#hhhh#..', '.#hhhhhh#.', '.#hhhhhh#.', '.#hhhhhh#.', '.#shhhhs#.', '..#hhhh#..', '.#cccccc#.', '#sccccccs#', '#sccCCccs#', '.#pppppp#.', '.#pp##pp#.', '.#bb##bb#.', '..##..##..'];
const SIDE = ['...####...', '..#hhhh#..', '.#hhhhhh#.', '.#hhhsss#.', '.#hhss#s#.', '.#hsssss#.', '..#ssss#..', '..#cccc#..', '.#ccsscc#.', '.#ccssCc#.', '..#pppp#..', '..#pppp#..', '..#bbbb#..', '...####...'];
const legs = (r: string[], k: number, side: boolean) => { const o = r.slice(); if (side) { if (k) { o[11] = '.#pp#pp#..'; o[12] = '#bb#.#bb#.'; o[13] = '.##...##..'; } } else if (k === 1) { o[12] = '.#bb#pp#..'; o[13] = '..##.bb#..'; } else if (k === 2) { o[12] = '..#pp#bb#.'; o[13] = '..#bb.##..'; } return o; };
export const SHIRTS = [['#e2703a', '#b9502a'], ['#3f8fd0', '#2c6da6'], ['#e5b93c', '#b98d22'], ['#9a62c4', '#754498']];

export interface Art { icons: Record<string, Sprite>; s: Record<string, Sprite>; people: Record<string, Sprite>[] }

export function makeArt(mk: Mk): Art {
  const icons: Record<string, Sprite> = {}, s: Record<string, Sprite> = {};
  for (const k of Object.keys(ICONS)) icons[k] = text(mk, ICONS[k][0], ICONS[k][1]);
  // ---- 地面にある物 ----
  s.pebble = text(mk, ['................', '....###.........', '...#llm#........', '..#llmmd#..##...', '..#lmmmd#.#lm#..', '..#mmddd#.#md#..', '...#####...##...'], { l: '#d3d6dc', m: '#a7acb6', d: '#7a808c' });
  s.pebble2 = text(mk, ['................', '.........###....', '..##....#llm#...', '.#lm#..#llmmd#..', '.#md#..#lmmdd#..', '..##...#mmddd#..', '........#####...'], { l: '#d3d6dc', m: '#a7acb6', d: '#7a808c' });
  s.twig = text(mk, ['...........##...', '..##......#lb#..', '.#gg#...##lb#...', '..#gg##llbb#....', '....#lbbb##.....', '..##bbb##b#.....', '.#lbb##..#b#....', '..###.....#.....'], { l: '#c4955d', b: '#8a5f36', g: '#8cc152' });
  s.vine = text(mk, ['....g......l....', '.l..gd..g..ld...', '.ld.gd..gd.ld.g.', '.gdygd.lgd.gdygd', '..gdgdggdygdgd..', '..ggdgdgdggdgd..', '.dgdggdgdgdgdd..', '..dddddddddddd..'], { g: '#8cc152', l: '#a9d66a', d: '#4d8036', y: '#f2d45c' });
  const tree = (k: number) => draw(mk, 24, 32, p => {
    p(3, 28, 18, 3, 'rgba(30,40,25,.28)'); p(10, 20, 4, 10, K); p(9, 28, 6, 2, K); p(11, 20, 2, 9, '#8a5f36'); p(12, 20, 1, 9, '#6b4426');
    const rows = k ? [[8, 8], [6, 12], [4, 16], [3, 18], [2, 20], [2, 20], [1, 22], [1, 22], [1, 22], [1, 22], [2, 20], [2, 20], [3, 18], [4, 16], [5, 14], [7, 10]] : [[9, 6], [7, 10], [6, 12], [6, 12], [4, 16], [4, 16], [5, 14], [3, 18], [2, 20], [2, 20], [3, 18], [1, 22], [1, 22], [0, 24], [0, 24], [1, 22], [2, 20], [4, 16]];
    const y0 = k ? 5 : 3; rows.forEach(([x, w], y) => p(x, y0 + y, w, 1, K)); p(rows[0][0], y0 - 1, rows[0][1], 1, K); const e = rows[rows.length - 1]; p(e[0] + 1, y0 + rows.length, e[1] - 2, 1, K);
    rows.forEach(([x, w], y) => { for (let i = 1; i < w - 1; i++) { const n = hash(k + 5, x + i, y) % 100, u = (i / w) * 0.9 + (y / rows.length) * 1.1; p(x + i, y0 + y, 1, 1, n < 7 ? '#a9d66a' : u < 0.55 ? (n < 55 ? '#7dbb4e' : '#6aa844') : u < 1.15 ? (n < 40 ? '#6aa844' : '#4f8f3a') : n < 35 ? '#4f8f3a' : '#3b7433'); } });
  });
  s.tree = tree(0); s.tree2 = tree(1);
  s.stump = text(mk, ['................', '................', '.....######.....', '....#cyyyyc#....', '....#yccccy#....', '....#bcyycb#....', '....#bbbbbd#....', '...#bbdbbdd##...', '....########....'], { c: '#e3bd84', y: '#c4935a', b: '#8a5f36', d: '#6b4426' });
  s.boulder = draw(mk, 16, 17, p => {
    p(1, 14, 14, 3, 'rgba(30,30,40,.3)'); const r = [[5, 6], [3, 10], [2, 12], [1, 14], [1, 14], [0, 16], [0, 16], [0, 16], [0, 16], [0, 16], [0, 16], [1, 14], [1, 14]];
    r.forEach(([x, w], y) => p(x, 2 + y, w, 1, K)); p(5, 1, 6, 1, K); r.forEach(([x, w], y) => { for (let i = 1; i < w - 1; i++) { const u = i / w + y / 13; p(x + i, 2 + y, 1, 1, u < 0.6 ? '#ced2d9' : u < 1.15 ? '#a7acb6' : '#7d8390'); } });
    p(6, 5, 1, 3, '#7d8390'); p(7, 8, 1, 2, '#7d8390'); p(11, 6, 2, 1, '#ced2d9'); p(4, 11, 3, 1, '#7d8390');
  });
  // 鉱石の岩。大きな岩に、鉱石の色の点を足す
  for (const [n, a, b, c] of [['orecopper', '#4fb39a', '#2f7f72', ''], ['oretin', '#ffffff', '#d5deee', ''], ['oreiron', '#c4553a', '#8f3527', 'rgba(110,50,40,.35)'], ['orecoal', '#1f1b27', '#8a8496', 'rgba(40,34,48,.72)']]) s[n] = draw(mk, 16, 17, (p, g) => { g.drawImage(s.boulder.c, 0, 0); if (c) { g.globalCompositeOperation = 'source-atop'; p(0, 0, 16, 14, c); g.globalCompositeOperation = 'source-over'; } for (const [x, y, w] of [[5, 4, 2], [9, 3, 2], [3, 8, 3], [8, 7, 3], [12, 9, 2], [5, 12, 3], [10, 12, 2]]) { p(x, y, w, 2, a); p(x + w - 1, y + 1, 1, 1, b); } });
  s.crack1 = text(mk, ['......#.........', '......##........', '.......#........', '........#.......', '.......##.......'], {}); s.crack2 = text(mk, ['......#.........', '......##...#....', '.......#..#.....', '...##...##......', '..#..#.##.......', '......##.#......', '......#...#.....', '.....#.....#....'], {});
  // ---- 機械 ----
  s.fire = text(mk, ['................', '................', '................', '................', '................', '................', '................', '...##......##...', '..#lm######lm#..', '..#md#bbbb#md#..', '...##bdddb##....', '.##.#bddddb#.##.', '#lm##db##bd##lm#', '#mdd########mdd#', '.##.#lm##lm#.##.', '....#md##md#....'], { l: '#c9ccd2', m: '#8d93a0', b: '#8a5f36', d: '#5e3c22' });
  for (let k = 0; k < 2; k++) s['flame' + k] = text(mk, k ? ['.....r....', '....rr....', '...rroo.r.', '..rroyorr.', '..royyyor.', '..roywyor.', '...oyyo...'] : ['...r......', '...rr.r...', '.r.roorr..', '.rrooyor..', '.royyyor..', '.royywor..', '..oyyoo...'], { r: '#e5502e', o: '#f59a35', y: '#ffd75e', w: '#fff5c4' });
  const box = (p: P, x: number, y: number, w: number, h: number, c: string) => { p(x, y, w, h, K); p(x + 1, y + 1, w - 2, h - 2, c); };
  s.kiln = draw(mk, 32, 38, p => {
    p(2, 35, 28, 3, 'rgba(30,30,25,.3)'); const rows = [[12, 8], [9, 14], [7, 18], [5, 22], [4, 24], [3, 26], [3, 26], [2, 28], [2, 28]];
    p(20, 0, 7, 12, K); p(21, 1, 5, 11, '#b0563a'); p(21, 1, 5, 2, '#7d3a28'); p(24, 3, 2, 9, '#8f4530');
    rows.forEach(([x, w], y) => p(x, 6 + y, w, 1, K)); p(2, 15, 28, 21, K);
    for (let y = 7; y < 35; y++) { const r = y < 15 ? rows[y - 6] : [2, 28]; for (let i = 1; i < r[1] - 1; i++) { const x = r[0] + i, row = y >> 2, mortar = y % 4 === 3 || (x + (row % 2) * 4) % 8 === 0, u = x / 32; p(x, y, 1, 1, mortar ? '#8f4530' : hash(3, (x + (row % 2) * 4) >> 3, row) % 3 ? (u < 0.4 ? '#d97a55' : '#c4633f') : (u < 0.4 ? '#cc6b48' : '#b0563a')); } }
    p(9, 20, 14, 16, K); p(10, 19, 12, 1, K); p(10, 21, 12, 14, '#2b1a1c'); p(11, 20, 10, 1, '#2b1a1c'); p(8, 35, 16, 1, '#8d93a0');
  });
  s.glow = draw(mk, 12, 10, p => { p(0, 4, 12, 6, '#e5502e'); p(1, 2, 10, 7, '#f59a35'); p(3, 0, 6, 9, '#f59a35'); p(3, 4, 6, 6, '#ffd75e'); p(5, 6, 3, 4, '#fff5c4'); });
  s.store = draw(mk, 32, 40, p => {
    p(1, 37, 30, 3, 'rgba(30,30,25,.3)'); box(p, 2, 14, 28, 24, '#b5814a'); for (let x = 3; x < 29; x += 4) { p(x, 15, 1, 22, '#8a5f36'); p(x + 1, 15, 1, 22, '#c99657'); }
    for (let y = 0; y < 14; y++) { const x = 14 - y; p(Math.max(0, x), 2 + y, 32 - 2 * Math.max(0, x), 1, K); if (y) for (let i = Math.max(0, x) + 1; i < 32 - Math.max(0, x) - 1; i++) { const m = (y % 4 === 3) || (i + (y >> 2) * 3) % 6 === 0; p(i, 2 + y, 1, 1, m ? '#9c7a35' : i < 16 ? '#e0c06a' : '#c9a550'); } }
    p(0, 16, 32, 1, K); box(p, 9, 21, 14, 17, '#7a4f2c'); p(15, 22, 2, 15, K); p(10, 22, 5, 1, '#9c6b3f'); p(17, 22, 5, 1, '#9c6b3f'); p(13, 29, 1, 2, '#ffd75e'); p(18, 29, 1, 2, '#ffd75e'); p(3, 36, 6, 1, '#6b4426'); p(23, 36, 6, 1, '#6b4426');
  });
  // 上から見た水車: 軸のまわりに羽根板が並び、流れで回る
  const wheel = (n: number, k: number, big: boolean) => draw(mk, n, n, p => {
    const m = big ? 5 : 3, sp = big ? 6 : 5; p(0, n / 2 - 2, n, 4, K); p(1, n / 2 - 1, n - 2, 2, '#8a5f36');
    p(m, 1, n - 2 * m, n - 2, K);
    for (let y = 2; y < n - 2; y++) { const e = Math.min(y, n - 1 - y) / (n / 2); p(m + 1, y, n - 2 * m - 2, 1, e < 0.25 ? '#6b4426' : e < 0.6 ? '#8a5f36' : '#a4753f'); }
    for (let y = -sp; y < n; y += sp) { const yy = y + Math.floor((k * sp) / 4); if (yy < 2 || yy > n - 4) continue; p(m, yy, n - 2 * m, 2, '#e3bd84'); p(m, yy + 1, n - 2 * m, 1, K); }
    p(m, 1, 2, n - 2, K); p(n - m - 2, 1, 2, n - 2, K); for (let y = 2; y < n - 2; y++) { p(m + 1, y, 1, 1, '#c4935a'); p(n - m - 2, y, 1, 1, '#c4935a'); }
    if (big) { p(n / 2 - 2, 2, 4, n - 4, K); p(n / 2 - 1, 2, 2, n - 4, '#d9893f'); }
    const c = big ? 5 : 3; p(n / 2 - c, n / 2 - c, 2 * c, 2 * c, K); p(n / 2 - c + 1, n / 2 - c + 1, 2 * c - 2, 2 * c - 2, '#c4935a'); p(n / 2 - 1, n / 2 - 1, 2, 2, K);
  });
  for (let k = 0; k < 4; k++) { s['wheel' + k] = wheel(32, k, false); s['bigwheel' + k] = wheel(48, k, true); }
  // 炭焼きがま。土をかぶせた山
  s.pit = draw(mk, 32, 32, p => {
    p(2, 28, 28, 4, 'rgba(30,30,25,.3)'); const w = [[12, 8], [9, 14], [7, 18], [6, 20], [5, 22], [4, 24], [3, 26], [3, 26], [2, 28], [2, 28], [1, 30], [1, 30], [1, 30], [0, 32], [0, 32], [0, 32], [0, 32], [0, 32], [0, 32], [0, 32], [1, 30]];
    w.forEach(([x, n], i) => { const y = 9 + i; p(x, y, n, 1, K); if (i && i < w.length - 1) for (let q = 1; q < n - 1; q++) { const h = hash(12, x + q, y) % 9, u = (x + q) / 32; p(x + q, y, 1, 1, h === 0 ? '#6f8f46' : h === 1 ? '#5a4030' : u < .45 ? '#9a7250' : '#7d5a3e'); } });
    p(13, 6, 6, 5, K); p(14, 7, 4, 3, '#2b1a1c'); p(11, 19, 10, 11, K); p(12, 20, 8, 9, '#2b1a1c'); p(10, 28, 12, 2, '#8d93a0');
  });
  // 炉。石の台に、レンガの高い筒
  s.furnace = draw(mk, 32, 44, p => {
    p(1, 41, 30, 3, 'rgba(30,30,25,.3)'); box(p, 0, 30, 32, 12, '#a0a5ae'); for (let y = 31; y < 41; y++) for (let x = 1; x < 31; x++) { const r = y >> 2; if (y % 4 === 3 || (x + (r % 2) * 4) % 9 === 0) p(x, y, 1, 1, '#777c88'); }
    for (let y = 2; y < 31; y++) { const q = y < 5 ? 7 : 7 - Math.floor((y - 5) / 6); p(q, y, 32 - 2 * q, 1, K); for (let x = q + 1; x < 31 - q; x++) { const r = y >> 2, mo = y % 4 === 3 || (x + (r % 2) * 4) % 8 === 0; p(x, y, 1, 1, mo ? '#8f4530' : x < 14 ? '#d97a55' : '#b0563a'); } }
    p(6, 1, 20, 4, K); p(7, 2, 18, 2, '#7d3a28'); p(9, 2, 14, 1, '#2b1a1c'); p(10, 25, 12, 16, K); p(11, 26, 10, 14, '#2b1a1c'); p(9, 39, 14, 2, '#c9ccd2');
  });
  s.melt = draw(mk, 10, 12, p => { p(0, 4, 10, 8, '#e5502e'); p(1, 1, 8, 10, '#f59a35'); p(2, 4, 6, 8, '#ffd75e'); p(3, 7, 4, 5, '#fff5c4'); });
  for (let k = 0; k < 4; k++) {
    const q = [0, 3, 6, 3][k];
    // ふいご。革の袋がふくらんで、しぼむ
    s['bellows' + k] = draw(mk, 32, 34, p => { p(1, 30, 30, 4, 'rgba(30,30,30,.35)'); box(p, 1, 20, 30, 12, '#9c6b3f'); p(2, 21, 28, 2, '#c99657'); p(2, 28, 28, 3, '#6b4426'); box(p, 3, 6 + q, 26, 16 - q, '#7a4f2c'); for (let y = 9 + q; y < 21; y += 3) { p(4, y, 24, 1, '#5a3620'); p(4, y + 1, 24, 1, '#a4753f'); } box(p, 2, 4 + q, 28, 5, '#e3bd84'); p(3, 7 + q, 26, 1, '#c4935a'); box(p, 13, Math.max(0, q - 1), 6, 7, '#8a5f36'); p(12, 26, 8, 4, K); p(13, 27, 6, 2, '#d97c48'); });
    // 鉱石ほり機。青銅の歯が上下に動く
    s['miner' + k] = draw(mk, 32, 36, p => { p(1, 32, 30, 4, 'rgba(30,30,30,.35)'); box(p, 1, 8, 30, 26, '#8a5f36'); p(2, 9, 28, 2, '#c99657'); p(2, 29, 28, 4, '#6b4426'); box(p, 6, 14, 20, 15, '#40434d'); for (const [x, y] of [[8, 25], [13, 26], [19, 25], [22, 27]]) p(x, y, 3, 2, '#a7acb6'); box(p, 12, q, 8, 16, '#c4935a'); p(13, 1 + q, 2, 14, '#e3bd84'); box(p, 10, 15 + q, 12, 5, '#c4963a'); p(11, 16 + q, 10, 1, '#ffe08a'); for (const x of [11, 15, 19]) { p(x, 20 + q, 3, 2, K); p(x + 1, 20 + q, 1, 1, '#e6bd5a'); } for (const x of [3, 27]) for (const y of [11, 26]) p(x, y, 2, 2, '#e6bd5a'); });
    // 水車のこぎり。丸太の上を、丸い刃が回る
    s['logger' + k] = draw(mk, 32, 34, p => { p(1, 30, 30, 4, 'rgba(30,30,30,.35)'); box(p, 1, 14, 30, 18, '#9c6b3f'); p(2, 15, 28, 2, '#c99657'); p(2, 27, 28, 4, '#6b4426'); box(p, 3, 18, 26, 9, '#8a5f36'); p(4, 19, 22, 2, '#a97c4c'); p(4, 24, 22, 2, '#6b4426'); p(25, 19, 3, 7, '#e3bd84'); const c = [[13, 6], [10, 12], [8, 16], [7, 18], [7, 18], [7, 18], [8, 16], [10, 12]]; c.forEach(([x, w], y) => { p(x, 5 + y * 2, w, 2, K); p(x + 1, 5 + y * 2, w - 2, 2, y < 3 ? '#e6bd5a' : '#c4963a'); }); for (let i = 0; i < 6; i++) { const a = (i / 6 + k / 24) * Math.PI * 2, x = Math.round(16 + Math.cos(a) * 9), y = Math.round(13 + Math.sin(a) * 9); p(x - 1, y - 1, 3, 3, K); p(x, y, 1, 1, '#ffe08a'); } box(p, 13, 10, 6, 6, '#8a5f36'); });
  }
  // 大きな製鉄炉
  s.blaston = draw(mk, 48, 68, p => {
    p(1, 64, 46, 4, 'rgba(30,30,25,.35)'); box(p, 0, 46, 48, 20, '#a0a5ae'); for (let y = 47; y < 65; y++) for (let x = 1; x < 47; x++) { const r = y >> 2; if (y % 4 === 3 || (x + (r % 2) * 5) % 11 === 0) p(x, y, 1, 1, '#777c88'); }
    for (let y = 6; y < 47; y++) { const q = 12 - Math.floor((y - 6) / 5); p(q, y, 48 - 2 * q, 1, K); for (let x = q + 1; x < 47 - q; x++) { const r = y >> 2, mo = y % 4 === 3 || (x + (r % 2) * 4) % 8 === 0; p(x, y, 1, 1, mo ? '#7d3a28' : x < 20 ? '#d97a55' : x < 32 ? '#c4633f' : '#a04c34'); } }
    for (const y of [16, 30, 43]) { const q = 12 - Math.floor((y - 6) / 5) - 1; p(q, y, 48 - 2 * q, 4, K); p(q + 1, y + 1, 46 - 2 * q, 2, '#949cab'); p(q + 1, y + 1, 46 - 2 * q, 1, '#d5dbe6'); }
    p(10, 2, 28, 7, K); p(11, 3, 26, 4, '#666e7e'); p(14, 3, 20, 2, '#2b1a1c'); p(15, 44, 18, 21, K); p(16, 45, 16, 19, '#2b1a1c'); p(13, 62, 22, 3, '#c9ccd2'); box(p, 1, 52, 11, 8, '#d97c48'); box(p, 36, 52, 11, 8, '#d97c48');
  });
  const st = '#c9ccd2', sd = '#8d93a0', rd = '#c65f3f', rl = '#e58a63', gd = '#ffd75e';
  const over = (n: string, f: (p: P, l3: boolean) => void) => { for (const l of [2, 3]) s[n + '@' + l] = draw(mk, s[n].w, s[n].h, (p, g) => { g.drawImage(s[n].c, 0, 0); f(p, l === 3); }); };
  // ---- 石炭と蒸気 ----
  const IRON = '#949cab', IL = '#d5dbe6', ID = '#5d6575', bricks = (p: P, x: number, y: number, w: number, h: number) => { p(x, y, w, h, K); for (let b = y + 1; b < y + h - 1; b++) for (let a = x + 1; a < x + w - 1; a++) { const r = b >> 2; p(a, b, 1, 1, b % 4 === 3 || (a + (r % 2) * 4) % 8 === 0 ? '#7d3a28' : a - x < w * .4 ? '#c9674a' : '#a84f38'); } };
  const spoke = (p: P, cx: number, cy: number, r: number, turn: number, rim: string) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const d = Math.hypot(x, y); if (d <= r + .4 && d > r - 4.2) p(cx + x, cy + y, 1, 1, d > r - .7 || d < r - 3.2 ? K : rim); } for (let i = 0; i < 6; i++) { const a = turn + (i * Math.PI) / 3; for (let q = 0; q < r - 3; q++) p(Math.round(cx + Math.cos(a) * q), Math.round(cy + Math.sin(a) * q), 1, 1, K); } p(cx - 2, cy - 2, 5, 5, K); p(cx - 1, cy - 1, 3, 3, '#ffd75e'); };
  for (let k = 0; k < 4; k++) {
    const q = [0, 2, 4, 2][k];
    // 蒸気ポンプ。小屋の上で、長いうでがゆれる
    s['pump' + k] = draw(mk, 32, 44, p => { p(1, 40, 30, 4, 'rgba(30,30,30,.35)'); bricks(p, 10, 16, 21, 26); p(9, 13, 23, 5, K); p(10, 14, 21, 3, '#5d6575'); p(10, 14, 21, 1, IL); box(p, 16, 27, 9, 14, '#2b1a1c'); p(17, 34, 7, 6, '#e5502e'); p(18, 36, 5, 4, '#ffd75e'); box(p, 25, 4, 6, 11, '#7d3a28'); p(26, 5, 4, 1, '#2b1a1c'); box(p, 0, 32, 11, 10, IRON); p(1, 33, 9, 2, IL); p(3, 37, 5, 3, '#4487bb'); p(4, 14 + q, 3, 19 - q, K); p(5, 14 + q, 1, 18 - q, IL); for (let i = 0; i < 24; i++) { const y = Math.round(10 + q - (i * q) / 11); p(2 + i, y, 1, 5, K); p(2 + i, y + 1, 1, 3, i % 6 === 5 ? '#8a5f36' : '#c4935a'); } box(p, 13, 8, 5, 8, IRON); });
    // 蒸気機関。横に長いかまと、大きなはずみ車
    s['engine' + k] = draw(mk, 48, 46, p => { p(1, 42, 46, 4, 'rgba(30,30,30,.35)'); bricks(p, 1, 32, 46, 12); box(p, 3, 14, 30, 20, '#3f4a5c'); p(4, 15, 28, 3, '#6f7d94'); p(4, 18, 28, 1, '#55627a'); p(4, 30, 28, 3, '#2f3746'); for (const x of [10, 18, 26]) { p(x, 14, 2, 20, K); p(x, 16, 1, 16, '#c4963a'); } box(p, 5, 2, 7, 14, '#2f3746'); p(4, 1, 9, 4, K); p(5, 2, 7, 2, '#c4963a'); box(p, 5, 34, 10, 8, '#2b1a1c'); p(6, 37, 8, 4, '#e5502e'); p(8, 38, 4, 3, '#ffd75e'); box(p, 20, 9, 7, 7, '#c4963a'); p(21, 10, 5, 1, '#ffe08a'); spoke(p, 37, 26, 10, (k * Math.PI) / 12, '#c65f3f'); const a = 27 + [0, 3, 6, 3][k]; p(26, 24, a - 22, 4, K); p(27, 25, a - 24, 2, IL); });
    // 採掘機。鉄のやぐらの中で、太いドリルが回る
    s['deep' + k] = draw(mk, 48, 66, p => { p(1, 62, 46, 4, 'rgba(30,30,30,.35)'); box(p, 1, 40, 46, 24, '#5d6575'); p(2, 41, 44, 2, IL); p(2, 58, 44, 5, '#434a58'); box(p, 12, 45, 24, 14, '#2b2433'); for (const [x, y] of [[14, 55], [20, 56], [29, 55], [32, 56]]) p(x, y, 3, 2, '#a7acb6');
      for (let y = 4; y < 42; y++) { const e = Math.round(18 - ((y - 4) * 13) / 38); p(e, y, 4, 1, K); p(e + 1, y, 2, 1, IRON); p(44 - e, y, 4, 1, K); p(45 - e, y, 2, 1, ID); } for (const y of [14, 26, 38]) { const e = Math.round(18 - ((y - 4) * 13) / 38); p(e, y, 48 - 2 * e, 3, K); p(e + 1, y + 1, 46 - 2 * e, 1, IL); } box(p, 16, 1, 16, 6, '#c4963a'); p(17, 2, 14, 1, '#ffe08a');
      p(21, 7, 6, 36, K); p(22, 7, 4, 36, IRON); p(22, 7, 1, 36, IL); box(p, 18, 40 + (k % 2), 12, 6, '#c4963a'); for (let i = 0; i < 4; i++) { const w = 11 - i * 3; p(24 - (w >> 1) - 1, 46 + i * 3 + (k % 2), w + 2, 3, K); p(24 - (w >> 1), 46 + i * 3 + (k % 2), w, 2, (i + k) % 2 ? '#ffffff' : IRON); } for (const x of [3, 39]) { box(p, x, 46, 6, 10, '#ffd75e'); p(x + 1, 48, 4, 2, K); p(x + 1, 52, 4, 2, K); } });
  }
  for (const [n, c, l] of [['load', '#3f8fd0', '#8cc6ee'], ['drop', '#d9634c', '#ffb09c']]) s['station' + n] = draw(mk, 32, 40, p => { p(1, 36, 30, 4, 'rgba(30,30,30,.3)'); box(p, 0, 24, 32, 14, '#a0a5ae'); p(1, 25, 30, 2, '#c9ccd2'); for (let x = 7; x < 31; x += 8) p(x, 27, 1, 10, '#777c88'); for (const x of [4, 25]) { p(x, 11, 3, 16, K); p(x + 1, 11, 1, 15, '#c4935a'); } p(0, 6, 32, 8, K); for (let x = 1; x < 31; x++) p(x, 7, 1, 5, (x >> 2) % 2 ? c : l); p(1, 12, 30, 1, '#fff7df'); box(p, 11, 15, 10, 10, '#b5814a'); p(12, 16, 8, 1, '#e3bd84'); p(12, 20, 8, 1, '#8a5f36'); const up = n === 'load'; p(15, 0, 2, 5, K); for (let i = 0; i < 3; i++) p(15 - i, up ? i : 5 - i, 2 + 2 * i, 1, K); });
  over('stationload', (p, l3) => { p(0, 4, 32, 3, K); p(1, 5, 30, 1, l3 ? gd : st); for (const x of [0, 26]) { box(p, x, 28, 6, 9, l3 ? '#c4963a' : IRON); p(x + 1, 29, 4, 1, '#ffffff'); } }); over('stationdrop', (p, l3) => { p(0, 4, 32, 3, K); p(1, 5, 30, 1, l3 ? gd : st); for (const x of [0, 26]) { box(p, x, 28, 6, 9, l3 ? '#c4963a' : IRON); p(x + 1, 29, 4, 1, '#ffffff'); } });
  for (let k = 0; k < 4; k++) { over('engine' + k, (p, l3) => { p(3, 22, 30, 3, K); p(4, 23, 28, 1, l3 ? gd : IL); for (const x of [0, 42]) { box(p, x, 36, 6, 8, l3 ? '#c4963a' : IRON); p(x + 1, 37, 4, 1, '#ffffff'); } if (l3) { box(p, 13, 4, 6, 12, '#2f3746'); p(14, 5, 4, 1, gd); } }); over('deep' + k, (p, l3) => { for (const x of [0, 41]) { box(p, x, 57, 7, 8, l3 ? '#c65f3f' : IL); p(x + 1, 58, 5, 1, l3 ? gd : '#ffffff'); } p(9, 61, 30, 3, K); p(9, 62, 30, 1, l3 ? gd : IL); if (l3) p(17, 2, 14, 4, '#c65f3f'); }); }
  for (let mask = 0; mask < 16; mask++) {
    const m = mask || 10;
    s['pipe' + mask] = draw(mk, 16, 16, p => { const arm = (d: number) => { const [x, y, w, h] = [[5, 0, 6, 8], [8, 5, 8, 6], [5, 8, 6, 8], [0, 5, 8, 6]][d]; p(x, y, w, h, K); if (d % 2) { p(x, 6, w, 4, IRON); p(x, 6, w, 1, IL); p(x, 9, w, 1, ID); } else { p(6, y, 4, h, IRON); p(6, y, 1, h, IL); p(9, y, 1, h, ID); } }; for (let d = 0; d < 4; d++) if (m & (1 << d)) arm(d); if (m === 5) { p(4, 6, 8, 4, K); p(5, 7, 6, 2, IL); } else if (m === 10) { p(6, 4, 4, 8, K); p(7, 5, 2, 6, IL); } else { box(p, 4, 4, 8, 8, IRON); p(5, 5, 6, 1, IL); p(7, 7, 2, 2, K); } });
    s['rail' + mask] = draw(mk, 16, 16, p => {
      const tie = '#7a4f2c', td = '#5a3620'; const arm = (d: number, f: (x: number, y: number, w: number, h: number) => void) => f(...([[0, 0, 16, 8], [8, 0, 8, 16], [0, 8, 16, 8], [0, 0, 8, 16]][d] as [number, number, number, number]));
      // 曲がり角は、角を中心にした丸い線で描く
      const cv = ({ 3: [16, 0], 6: [16, 16], 12: [0, 16], 9: [0, 0] } as Record<number, number[]>)[m];
      if (cv) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const a = x + .5 - cv[0], b = y + .5 - cv[1], d = Math.hypot(a, b), t = (Math.atan2(Math.abs(b), Math.abs(a)) * 8) / Math.PI; if ((d > 4.3 && d < 6) || (d > 10.3 && d < 12)) p(x, y, 1, 1, d < 5.2 || (d > 10 && d < 11.2) ? IL : IRON); else if (d > 2 && d < 14 && t % 1 > .25 && t % 1 < .75) p(x, y, 1, 1, tie); } return; }
      const straight = m === 5 || m === 10 || !(m & (m - 1)); const v = m & 5, hz = m & 10;
      for (let d = 0; d < 4; d++) if (m & (1 << d)) arm(d, (x, y, w, h) => { if (d % 2) for (let a = x + 1; a < x + w; a += 4) { p(a, 2, 2, 12, tie); p(a, 13, 2, 1, td); } else for (let a = y + 1; a < y + h; a += 4) { p(2, a, 12, 2, tie); p(2, a + 1, 12, 1, td); } });
      if (!straight) p(3, 3, 10, 10, td);
      for (let d = 0; d < 4; d++) if (m & (1 << d)) { const a = d === 0 || d === 3 ? 0 : straight ? 8 : 4, n = straight ? 8 : 12; for (const o of [4, 10]) if (d % 2) { p(a, o, n, 2, IRON); p(a, o, n, 1, IL); } else { p(o, a, 2, n, IRON); p(o, a, 1, n, IL); } } void v; void hz;
    });
  }
  // 機関車と貨車。横向き(右)と、上下の向き
  s.locor = draw(mk, 24, 22, p => { p(1, 19, 22, 3, 'rgba(30,30,30,.3)'); box(p, 0, 3, 9, 14, '#c65f3f'); p(1, 3, 7, 2, '#e58a63'); box(p, 2, 6, 5, 5, '#d7ecf7'); box(p, 8, 7, 14, 9, '#2f3746'); p(9, 8, 12, 2, '#55627a'); p(12, 7, 1, 9, '#c4963a'); p(17, 7, 1, 9, '#c4963a'); box(p, 17, 0, 5, 8, '#2f3746'); p(18, 1, 3, 1, '#c4963a'); p(22, 13, 2, 4, K); for (const x of [2, 9, 16]) { box(p, x, 14, 6, 6, '#949cab'); p(x + 2, 16, 2, 2, K); } });
  s.locod = draw(mk, 16, 24, p => { p(1, 21, 14, 3, 'rgba(30,30,30,.3)'); box(p, 1, 0, 14, 10, '#c65f3f'); p(2, 1, 12, 2, '#e58a63'); box(p, 2, 8, 12, 14, '#2f3746'); p(3, 9, 10, 2, '#55627a'); box(p, 5, 3, 6, 7, '#2f3746'); p(6, 4, 4, 1, '#c4963a'); box(p, 5, 12, 6, 6, '#ffd75e'); p(6, 13, 2, 2, '#ffffff'); p(1, 19, 14, 3, K); p(2, 20, 12, 1, '#c65f3f'); });
  s.locou = draw(mk, 16, 24, p => { p(1, 21, 14, 3, 'rgba(30,30,30,.3)'); box(p, 5, 0, 6, 7, '#2f3746'); p(6, 1, 4, 1, '#c4963a'); box(p, 2, 4, 12, 8, '#2f3746'); box(p, 1, 9, 14, 12, '#c65f3f'); p(2, 10, 12, 2, '#e58a63'); box(p, 4, 12, 8, 5, '#d7ecf7'); p(2, 18, 12, 2, '#8f3f2b'); });
  for (const [n, w] of [['wagonr', 18], ['wagond', 14]] as [string, number][]) s[n] = draw(mk, w, 16, p => { p(1, 13, w - 2, 3, 'rgba(30,30,30,.3)'); box(p, 0, 3, w, 10, '#8a5f36'); p(1, 4, w - 2, 1, '#c99657'); p(2, 5, w - 4, 3, '#4a3328'); p(1, 9, w - 2, 1, '#6b4426'); for (const x of [2, w - 6]) { box(p, x, 10, 4, 4, '#949cab'); } });
  // 蒸気の工場。のこぎり屋根と、2本のえんとつ
  s.workson = draw(mk, 64, 84, p => {
    p(1, 80, 62, 4, 'rgba(30,30,25,.35)'); for (const x of [6, 18]) { bricks(p, x, 2, 9, 34); p(x - 1, 1, 11, 4, K); p(x, 2, 9, 2, '#5d6575'); p(x + 2, 2, 5, 1, '#2b1a1c'); } bricks(p, 0, 38, 64, 44); for (let i = 0; i < 4; i++) { for (let y = 0; y < 15; y++) { const w = 1 + y; p(i * 16 + 15 - y, 25 + y, w + 1, 1, K); if (y > 1) { p(i * 16 + 16 - y, 25 + y, w - 1, 1, y % 4 === 0 ? '#434a58' : '#5d6575'); } } p(i * 16 + 13, 28, 2, 11, '#d7ecf7'); } p(0, 39, 64, 2, K);
    for (const x of [5, 17, 41, 53]) { box(p, x, 46, 8, 11, '#ffd75e'); p(x + 3, 47, 1, 9, K); p(x + 1, 51, 6, 1, K); } box(p, 24, 52, 16, 30, '#434a58'); p(31, 53, 2, 28, K); p(25, 53, 6, 1, IL); p(33, 53, 6, 1, IL); p(22, 79, 20, 3, '#c9ccd2'); box(p, 4, 64, 16, 12, '#3f4a5c'); spoke(p, 12, 70, 5, 0, '#c4963a'); box(p, 44, 64, 16, 12, '#3f4a5c'); spoke(p, 52, 70, 5, .5, '#c4963a');
  });
  // 強化した見た目。レベル2は石、レベル3はレンガと金で飾る
  const flag = (p: P, x: number, y: number) => { p(x, y, 1, 10, K); p(x + 1, y, 7, 5, K); p(x + 1, y + 1, 6, 3, gd); };
  s.site = draw(mk, 48, 48, p => { for (const [x, y, w, h] of [[2, 2, 44, 4], [2, 42, 44, 4], [2, 2, 4, 44], [42, 2, 4, 44], [2, 22, 44, 4]]) { p(x, y, w, h, K); p(x + 1, y + 1, w - 2, h - 2, '#b5814a'); } for (const x of [2, 42]) for (const y of [2, 42]) box(p, x - 1, y - 1, 6, 6, '#e3bd84'); });
  const frame = (p: P) => { p(1, 30, 30, 4, 'rgba(30,30,30,.35)'); box(p, 1, 4, 30, 28, '#9c6b3f'); p(2, 5, 28, 2, '#c99657'); p(2, 27, 28, 4, '#6b4426'); p(2, 26, 28, 1, K); for (const x of [3, 27]) for (const y of [7, 22]) p(x, y, 2, 2, '#e3bd84'); };
  for (let k = 0; k < 4; k++) {
    const dy = [0, 2, 5, 2][k];
    s['crusher' + k] = draw(mk, 32, 34, p => { frame(p); box(p, 7, 14, 18, 11, '#5b5f6b'); p(8, 20, 16, 4, '#40434d'); for (const [x, y] of [[9, 20], [13, 21], [18, 20], [21, 22]]) p(x, y, 3, 2, '#a7acb6'); box(p, 9, dy, 6, 15, '#c4935a'); box(p, 17, 5 - dy, 6, 15, '#c4935a'); box(p, 8, 12 + dy, 8, 5, '#a7acb6'); box(p, 16, 17 - dy, 8, 5, '#a7acb6'); p(9, 13 + dy, 6, 1, '#d3d6dc'); p(17, 18 - dy, 6, 1, '#d3d6dc'); });
    s['digger' + k] = draw(mk, 32, 34, p => { frame(p); box(p, 6, 9, 20, 16, '#7d3f26'); p(7, 18, 18, 6, '#c06f48'); p(7, 18, 18, 1, '#dd9068'); box(p, 4, 14, 24, 4, '#c4935a'); for (let i = 0; i < 4; i++) { const x = 7 + ((i * 5 + k * 5 / 4) | 0) % 19; box(p, x, 11, 4, 10, '#d3d6dc'); p(x + 1, 18, 2, 2, '#8d93a0'); } });
  }
  for (let k = 0; k < 4; k++) {
    for (const n of ['crusher', 'digger']) over(n + k, (p, l3) => { for (const [x, y] of [[0, 3], [26, 3], [0, 27], [26, 27]]) { box(p, x, y, 6, 6, l3 ? rd : st); p(x + 1, y + 1, 4, 1, l3 ? rl : '#eef0f4'); p(x + 2, y + 3, 2, 1, l3 ? gd : sd); } p(6, 28, 20, 2, l3 ? rd : sd); p(6, 28, 20, 1, l3 ? gd : st); if (l3) p(6, 5, 20, 1, gd); });
    for (const n of ['miner', 'logger']) over(n + k, (p, l3) => { const h = n === 'miner' ? 2 : 0; for (const x of [0, 26]) { box(p, x, 26 + h, 6, 6, l3 ? '#949cab' : '#c4963a'); p(x + 1, 27 + h, 4, 1, l3 ? '#ffffff' : '#ffe08a'); } p(6, 28 + h, 20, 2, l3 ? '#666e7e' : '#8f6a22'); p(6, 28 + h, 20, 1, l3 ? '#d5dbe6' : '#e6bd5a'); });
    over('wheel' + k, (p, l3) => { p(4, 2, 1, 28, l3 ? gd : st); p(27, 2, 1, 28, l3 ? gd : st); p(2, 2, 2, 28, l3 ? rd : sd); p(28, 2, 2, 28, l3 ? rd : sd); box(p, 11, 11, 10, 10, l3 ? rd : sd); box(p, 13, 13, 6, 6, l3 ? gd : st); });
    over('bigwheel' + k, (p, l3) => { for (const x of [4, 41]) { p(x, 2, 3, 44, l3 ? rd : sd); p(x + 1, 2, 1, 44, l3 ? gd : st); } box(p, 16, 16, 16, 16, l3 ? rd : sd); box(p, 19, 19, 10, 10, l3 ? gd : st); p(23, 23, 2, 2, K); });
  }
  over('store', (p, l3) => { box(p, 1, 31, 8, 7, l3 ? rd : st); box(p, 23, 31, 8, 7, l3 ? rd : st); p(2, 34, 6, 1, l3 ? rl : sd); p(24, 34, 6, 1, l3 ? rl : sd); p(3, 17, 26, 2, l3 ? rd : sd); p(3, 17, 26, 1, l3 ? gd : st); if (l3) { for (let y = 4; y < 14; y += 3) { const x = Math.max(0, 14 - y) + 1; p(x, 2 + y, 32 - 2 * x, 1, rd); p(x, 1 + y, 32 - 2 * x, 1, rl); } flag(p, 16, 0); } });
  over('kiln', (p, l3) => { p(3, 16, 26, 2, l3 ? gd : st); p(3, 18, 26, 1, l3 ? '#c79a2c' : sd); for (const x of [2, 24]) { box(p, x, 28, 6, 8, l3 ? rd : st); p(x + 1, 29, 4, 1, l3 ? gd : '#eef0f4'); } p(20, 0, 7, 3, K); p(21, 1, 5, 1, l3 ? gd : st); if (l3) { p(5, 2, 7, 9, K); p(6, 3, 5, 8, '#b0563a'); p(6, 3, 5, 1, gd); } });
  over('furnace', (p, l3) => { for (const y of [10, 22]) { const q = 7 - Math.floor((y - 5) / 6) - 1; p(q, y, 32 - 2 * q, 4, K); p(q + 1, y + 1, 30 - 2 * q, 2, l3 ? '#949cab' : '#c4963a'); p(q + 1, y + 1, 30 - 2 * q, 1, l3 ? '#eef1f6' : '#ffe08a'); } if (l3) { p(6, 1, 20, 4, K); p(7, 2, 18, 2, '#949cab'); p(9, 2, 14, 1, '#2b1a1c'); } });
  over('pit', (p, l3) => { p(10, 17, 12, 3, K); p(11, 18, 10, 1, l3 ? '#d5dbe6' : '#e6bd5a'); for (const x of [2, 24]) { box(p, x, 23, 6, 7, l3 ? '#949cab' : st); p(x + 1, 24, 4, 1, '#eef0f4'); } if (l3) { p(12, 4, 8, 7, K); p(13, 5, 6, 5, '#949cab'); p(14, 6, 4, 3, '#2b1a1c'); } });
  // 軸とベルトは、つながる向きごとに描く
  for (let mask = 0; mask < 16; mask++) for (let k = 0; k < 2; k++) s[`shaft${mask}_${k}`] = draw(mk, 16, 16, p => {
    const m = mask || 10, arm = (d: number) => { const [x, y, w, h] = [[6, 0, 4, 8], [8, 6, 8, 4], [6, 8, 4, 8], [0, 6, 8, 4]][d]; if (d % 2) { p(x, y, w, h, K); p(x, y + 1, w, 2, k ? '#c4935a' : '#a4753f'); p(x, y + 1, w, 1, k ? '#a4753f' : '#e3bd84'); } else { p(x, y, w, h, K); p(x + 1, y, 2, h, k ? '#c4935a' : '#a4753f'); p(x + 1, y, 1, h, k ? '#a4753f' : '#e3bd84'); } };
    for (let d = 0; d < 4; d++) if (m & (1 << d)) arm(d); const straight = m === 5 || m === 10;
    if (straight) { box(p, 5, 5, 6, 6, '#8a5f36'); p(k ? 6 : 9, 6, 1, 4, '#e3bd84'); } else { box(p, 3, 3, 10, 10, '#c4935a'); for (const [x, y] of k ? [[7, 2], [7, 12], [2, 7], [12, 7]] : [[3, 3], [11, 3], [3, 11], [11, 11]]) p(x, y, 2, 2, K); p(7, 7, 2, 2, K); }
  });
  // 右向きのベルト。回して使う。曲がり角は手前(左)ではなく上か下から来る形
  for (const [lv, hi, lo] of [['', '#c99657', '#a4753f'], ['@2', st, sd], ['@3', gd, rd]]) for (let k = 0; k < 4; k++) {
    // 山形の印は、流れる先へ動く。曲がり角では、弧にそって動く
    const MARK = '#dcb67f', chev = (u: number, v: number) => Math.abs(v) < 4 && ((((u + Math.abs(v) - 3 - 2 * k) % 8) + 8) % 8) < 2;
    s['belt' + k + lv] = draw(mk, 16, 16, p => { p(0, 1, 16, 14, K); p(0, 2, 16, 12, '#6f5238'); p(0, 2, 16, 1, hi); p(0, 13, 16, 1, lo); for (let y = 3; y < 13; y++) for (let x = 0; x < 16; x++) if (chev(x, y - 7.5)) p(x, y, 1, 1, MARK); });
    s['bend' + k + lv] = draw(mk, 16, 16, p => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const a = x + .5 - 16, b = y + .5, r = Math.hypot(a, b); if (r > 15 || r < 1) continue; const u = ((Math.PI - Math.atan2(b, a)) / (Math.PI / 2)) * 16, c = r > 14 || r < 2 ? K : r > 13 ? (u < 8 ? hi : lo) : r < 3 ? (u < 8 ? lo : hi) : chev(u - .5, r - 8) ? MARK : '#6f5238'; p(x, y, 1, 1, c); } });
    if (k) continue;
    // 横から合流する口。上から来る形
    s['join' + lv] = draw(mk, 16, 5, p => { p(1, 0, 14, 4, K); p(2, 0, 12, 5, '#6f5238'); p(2, 0, 1, 3, hi); p(13, 0, 1, 3, lo); for (const [x, y] of [[5, 0], [6, 1], [7, 2], [8, 2], [9, 1], [10, 0]]) p(x, y, 1, 2, MARK); });
    const frame = (p: P, c: string) => { p(1, 0, 14, 16, K); p(0, 1, 16, 14, K); p(1, 1, 14, 14, c); p(1, 1, 14, 1, hi); p(1, 14, 14, 1, lo); };
    s['split' + lv] = draw(mk, 16, 16, p => { frame(p, '#8a5f36'); p(3, 3, 10, 10, '#6f5238'); for (let i = 0; i < 3; i++) { p(8 - 1 - i, 2 + i, 2 + 2 * i, 1, '#ffd75e'); p(8 - 1 - i, 13 - i, 2 + 2 * i, 1, '#ffd75e'); p(2 + i, 8 - 1 - i, 1, 2 + 2 * i, '#ffd75e'); p(13 - i, 8 - 1 - i, 1, 2 + 2 * i, '#ffd75e'); } box(p, 6, 6, 4, 4, '#c4963a'); });
    s['sort' + lv] = draw(mk, 16, 16, p => { frame(p, '#3f6f9a'); p(2, 2, 12, 12, '#2f5478'); p(3, 3, 10, 10, '#fff7df'); for (const [x, y] of [[1, 7], [13, 7], [7, 1], [7, 13]]) p(x, y, 2, 2, '#ffd75e'); });
    s['outlet' + lv] = draw(mk, 16, 16, p => { frame(p, '#b5814a'); p(2, 2, 12, 12, '#6b4426'); p(3, 3, 10, 10, '#fff7df'); for (const x of [1, 13]) for (const y of [1, 13]) p(x, y, 2, 2, '#c9ccd2'); });
    // 地下ベルト。右へ流れる向き。穴の上に、屋根を重ねて描く
    s['under' + lv] = draw(mk, 16, 16, p => { p(0, 1, 16, 14, K); p(0, 2, 16, 12, '#6f5238'); p(0, 2, 16, 1, hi); p(0, 13, 16, 1, lo); for (let y = 3; y < 13; y++) for (let x = 0; x < 9; x++) if (chev(x, y - 7.5)) p(x, y, 1, 1, MARK); p(9, 2, 7, 12, '#1f1a26'); });
    s['hoodin' + lv] = draw(mk, 16, 16, p => { p(9, 0, 7, 16, K); p(10, 1, 6, 14, '#8a8f99'); p(10, 1, 6, 2, '#c9ccd2'); p(10, 13, 6, 2, '#5f646e'); p(10, 1, 1, 14, hi); for (let i = 0; i < 3; i++) p(12 + i, 5 + i, 1, 6 - 2 * i, '#ffd75e'); });
    s['hoodout' + lv] = draw(mk, 16, 16, p => { p(0, 0, 7, 16, K); p(0, 1, 6, 14, '#8a8f99'); p(0, 1, 6, 2, '#c9ccd2'); p(0, 13, 6, 2, '#5f646e'); p(5, 1, 1, 14, hi); for (let i = 0; i < 3; i++) p(1 + i, 5 + i, 1, 6 - 2 * i, '#ffd75e'); });
  }
  s.hoodpic = draw(mk, 16, 16, (p, g) => { void p; g.drawImage(s.under.c, 0, 0); g.drawImage(s.hoodin.c, 0, 0); });
  s.bridge = draw(mk, 16, 16, p => { p(0, 0, 16, 16, '#6b4426'); for (let y = 0; y < 16; y += 4) { p(0, y, 16, 3, '#b5814a'); p(0, y, 16, 1, '#d3a468'); p(1, y + 1, 1, 1, K); p(14, y + 1, 1, 1, K); } });
  const people = SHIRTS.map(([c, C]) => { const pal = { h: '#5a3b2a', s: '#f0c39a', c, C, p: '#5c6788', b: '#4a3328' }, o: Record<string, Sprite> = {};
    for (let k = 0; k < 3; k++) { o['d' + k] = text(mk, legs(FRONT, k, false), pal); o['u' + k] = text(mk, legs(BACK, k, false), pal); o['r' + k] = text(mk, legs(SIDE, k % 2, true), pal); } return o; });
  return { icons, s, people };
}

// 地面の絵。マスの境目を少しゆらして、自然な形に見せる
const RGB = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
// 広いので、16マス四方ずつ、見える所だけを描く
export const CHUNK = 16;
export function groundArt(mk: Mk, map: GameMap, seed: number): (cx: number, cy: number) => Canvas {
  const S = 16, w = W * S, N = CHUNK * S, E = 4, M = N + 2 * E, kind = new Uint8Array(M * M);
  const noise = (k: number, cell: number) => { const n = Math.ceil(w / cell) + 2, v = new Int16Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) v[y * n + x] = hash(seed + k, x, y) % 256;
    return (x: number, y: number) => { const a = Math.floor(x / cell), b = Math.floor(y / cell), fx = (x % cell) / cell, fy = (y % cell) / cell, i = b * n + a; return (v[i] * (1 - fx) + v[i + 1] * fx) * (1 - fy) + (v[i + n] * (1 - fx) + v[i + n + 1] * fx) * fy; }; };
  const nx = noise(1, 7), ny = noise(2, 7), big = noise(3, 40);
  let x0 = 0, y0 = 0; const DARK: Record<number, number[][]> = { 5: ['#6c707b', '#7d818b', '#bcc0c8'].map(RGB), 6: ['#4f7068', '#648a80', '#bcd4ca'].map(RGB), 7: ['#8d929e', '#a3a8b3', '#f0f2f6'].map(RGB), 8: ['#6b4a45', '#815d57', '#c4a6a0'].map(RGB), 9: ['#2e2a36', '#3c3745', '#847e8f'].map(RGB) };
  const C = { grass: ['#7fae52', '#75a44b', '#6b9a46', '#8dbb5d'].map(RGB), water: ['#3d7eb3', '#4487bb', '#3876a9'].map(RGB), shallow: ['#6db3d2', '#7cc0db', '#61a7c8'].map(RGB), sand: ['#e0ca94', '#d6bd84', '#e9d6a6'].map(RGB), clay: ['#bd6c47', '#ad5f3c', '#cc7d57'].map(RGB), rock: ['#989ca4', '#8b8f98', '#a6aab2'].map(RGB), copper: ['#86a096', '#5f9486', '#a3b8ae'].map(RGB), tin: ['#c3c7cf', '#d9dde5', '#b0b5bf'].map(RGB), iron: ['#a08480', '#a8604c', '#8c706d'].map(RGB), coal: ['#5a5563', '#423d4b', '#6c6676'].map(RGB) };
  const list = [C.grass, C.water, C.shallow, C.sand, C.clay, C.rock, C.copper, C.tin, C.iron, C.coal], at2 = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= w ? 255 : kind[(y - y0) * M + x - x0]), wet = (t: number) => t === T.water || t === T.shallow;
  return (cx, cy) => {
  x0 = cx * N - E; y0 = cy * N - E; const c = mk(N, N), g = c.getContext('2d')!, img = g.createImageData(N, N), d = img.data;
  for (let v = 0; v < M; v++) for (let u = 0; u < M; u++) {
    const x = Math.max(0, Math.min(w - 1, u + x0)), y = Math.max(0, Math.min(w - 1, v + y0)), tx = Math.floor((x + (nx(x, y) - 128) / 26) / S), ty = Math.floor((y + (ny(x, y) - 128) / 26) / S);
    kind[v * M + u] = map.terr[inMap(tx, ty) ? at(tx, ty) : at(Math.min(W - 1, x >> 4), Math.min(H - 1, y >> 4))];
  }
  for (let y = cy * N; y < cy * N + N; y++) for (let x = cx * N; x < cx * N + N; x++) {
    const t = at2(x, y), n = hash(seed + 9, x, y) % 1000, b = big(x, y); let col = list[t][0];
    if (t === T.grass) { col = b > 150 ? list[0][0] : b > 105 ? list[0][1] : list[0][2]; if (n < 18) col = list[0][3]; else if (n < 40) col = list[0][2]; }
    else if (n < 45) col = list[t][1]; else if (n < 80) col = list[t][2];
    if (t >= T.rock) { const cr = hash(seed, x >> 3, y >> 3) % 7; if (cr === 0 && ((x + y) & 7) === 0) col = list[t][1]; if (at2(x, y + 1) !== t) col = DARK[t][0]; else if (at2(x, y + 2) !== t) col = DARK[t][1]; else if (at2(x, y - 1) !== t) col = DARK[t][2]; }
    if (t === T.clay && at2(x, y - 1) !== T.clay) col = list[4][2]; else if (t === T.clay && at2(x, y + 1) !== T.clay) col = RGB('#8f4a2d');
    if (wet(t)) { let near = 9; for (let k = 1; k < 5; k++) if (!wet(at2(x, y - k)) || !wet(at2(x - k, y)) || !wet(at2(x + k, y)) || !wet(at2(x, y + k))) { near = k; break; }
      if (near === 1) col = RGB('#d7ecf2'); else if (near < 4 && t === T.water) col = RGB('#5b9fc9'); if (!wet(at2(x, y - 1))) col = RGB('#2f6592'); }
    else if (wet(at2(x, y + 1)) && t < T.rock) col = RGB(t === T.clay ? '#8f4a2d' : t === T.sand ? '#b99f68' : '#55823a');
    const i = ((y - cy * N) * N + x - cx * N) * 4; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); return c;
  };
}
export type IconId = Item | 'axe' | 'hammer' | 'basket' | 'power';
