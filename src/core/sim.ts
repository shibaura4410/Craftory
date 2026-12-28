// 世界の計算。画面にも通信にも触らない。同じ世界に同じ操作を同じ順で入れると、必ず同じ結果になる
import { BELTS, AIR_MAX, AIR_PUMP, BAG, BAG_BASKET, BAG_CART, BAKE, BUILDS, BuildDef, Cost, defOf, DRY, FUEL, GOALS, Item, ITEMS, ITEM_IDS, MELTS, O, OBJS, ORE, RECIPES, T, Tool, TOOLS, WET } from './data';
import { at, GameMap, H, inMap, makeMap, OFF, OLD, SPAWN, W } from './map';

export type Bag = Partial<Record<Item, number>>;
export interface Player { name: string; bag: Bag; tools: Partial<Record<Tool, number>>; x: number; y: number; hit: number }
export interface Machine {
  id: number; b: string; x: number; y: number; d: number;
  in?: Bag; out?: Bag; fuel?: number; p?: number; rr?: number; // 中身、燃料、進み具合、次に出す向き
  it?: Item | ''; f?: number;                                 // ベルトの上の荷物と、来た向き
  lv?: number; n?: number;                                    // レベル(なければ1)、今焼いている数
  r?: string; air?: number; o?: Item;                         // 炉でとかす物、残っている風、ほり機が掘る物
  on?: number;                                                // 蒸気の機械が動いているか
  s?: number; w?: number; c?: Bag;                            // 機関車。0 積む、1 行き、2 帰り。待った時間と荷物
  rt?: Bag;                                                   // 分岐が素材ごとに次に出す向き
  done?: number;                                              // 大きな建物が完成したか
}
export interface World {
  v: 2; seed: number; tick: number; play: number; next: number; goal: number;
  stats: Record<string, number>; players: Record<string, Player>;
  objs: Record<string, [number, number]>; // 場所ごとの [叩いた回数, また生える時刻]。時刻 -1 は建物でなくなった
  m: Machine[];
}
export type Cmd =
  | { k: 'join'; p: string; name: string } | { k: 'pos'; p: string; x: number; y: number }
  | { k: 'hit'; p: string; i: number } | { k: 'craft'; p: string; r: string; n: number }
  | { k: 'build'; p: string; b: string; x: number; y: number } | { k: 'line'; p: string; b: string; t: [number, number, number][] }
  | { k: 'remove'; p: string; ids: number[] } | { k: 'up'; p: string; id: number; lv: number }
  | { k: 'pump'; p: string; id: number } | { k: 'set'; p: string; id: number; r: string }
  | { k: 'put'; p: string; id: number; item: Item; n: number } | { k: 'take'; p: string; id: number; item: Item; n: number };
export type Ev =
  | { k: 'got'; p: string; item: Item; n: number; i: number } | { k: 'hit'; p: string; i: number } | { k: 'no'; p: string; msg: string; full?: boolean }
  | { k: 'made'; p: string; r: string; n: number } | { k: 'built'; p: string; b: string; ids: number[] } | { k: 'removed'; p: string } | { k: 'up'; p: string; b: string; id: number; lv: number; n: number }
  | { k: 'goal'; g: number } | { k: 'moved'; p: string; put: boolean; item: Item; n: number; id: number } | { k: 'done'; b: string; id: number } | { k: 'join'; p: string };

export const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0]; // 上、右、下、左
const add = (b: Bag, i: Item, n: number) => { const v = (b[i] || 0) + n; if (v > 0) b[i] = v; else delete b[i]; };
export const total = (b?: Bag) => { let n = 0; if (b) for (const k of ITEM_IDS) n += b[k] || 0; return n; };
export const costList = (c: Cost) => ITEM_IDS.filter(k => c[k]).map(k => [k, c[k]!] as [Item, number]);

export function newWorld(seed: number): World {
  return { v: 2, seed, tick: 0, play: 0, next: 1, goal: 0, stats: {}, players: {}, objs: {}, m: [] };
}

// 前の版(地図が64×64)のセーブを、広い地図の真ん中へ移す
export function migrate(w: World): World {
  if ((w as { v: number }).v !== 1) return w;
  for (const m of w.m) { m.x += OFF; m.y += OFF; } for (const p of Object.values(w.players)) { p.x += OFF * 100; p.y += OFF * 100; }
  const objs: World['objs'] = {}; for (const [k, v] of Object.entries(w.objs)) { const i = +k; objs[at((i % OLD) + OFF, Math.floor(i / OLD) + OFF)] = v; }
  w.objs = objs; w.v = 2; return w;
}
export const itemOf = (m: Machine): Item => m.o || BUILDS[m.b].item!; // ほり機などが作る物
const LAP = 'ほかの物と重なっています';
export const CUT = '先に木を切ってください';
export interface Lay { why: string; i: number; cost: Cost; back: Cost; lv: number; run: () => number[] } // ベルトを引く前の見積もり
export interface Route { to: number; path: number[] } // 線路の道。通るマスの番号
export const drains = (d: BuildDef) => d.kind === 'maker' || d.kind === 'bellows' || (d.kind === 'smelt' && !!d.power); // 力を使う機械

export class Sim {
  map: GameMap; grid = new Int32Array(W * H); byId = new Map<number, Machine>(); events: Ev[] = [];
  net = new Map<number, number>(); // 機械の番号 → 届いている力の割合(0〜100)
  netInfo = new Map<number, { have: number; use: number }>();
  wet = new Set<number>(); dry = new Set<number>(); // 水が届いている蒸気機関と、水がぬけた採掘機
  tun = new Map<number, number>(); // 地下ベルトの入り口と出口の組
  lines = new Map<number, Route>(); // 積む駅から降ろす駅までの線路
  rev = 0; // 建物が変わるたびに増える。画面が作り直す合図
  constructor(public w: World) { this.map = makeMap(w.seed); this.reindex(); }

  reindex() {
    this.grid.fill(0); this.byId.clear();
    for (const m of this.w.m) { this.byId.set(m.id, m); this.cells(m, i => { this.grid[i] = m.id; }); }
    this.tunnels(); this.routes(); this.power(); this.rev++;
  }
  cells(m: { b: string; x: number; y: number }, f: (i: number, x: number, y: number) => void) {
    const d = BUILDS[m.b]; for (let y = m.y; y < m.y + d.h; y++) for (let x = m.x; x < m.x + d.w; x++) f(at(x, y), x, y);
  }
  // 機械のまわりのマス
  around(m: Machine): [number, number, number][] {
    const d = BUILDS[m.b], o: [number, number, number][] = [];
    for (let x = 0; x < d.w; x++) { o.push([m.x + x, m.y - 1, 0]); }
    for (let y = 0; y < d.h; y++) { o.push([m.x + d.w, m.y + y, 1]); }
    for (let x = 0; x < d.w; x++) { o.push([m.x + x, m.y + d.h, 2]); }
    for (let y = 0; y < d.h; y++) { o.push([m.x - 1, m.y + y, 3]); }
    return o.filter(c => inMap(c[0], c[1]));
  }
  machineAt(x: number, y: number) { return inMap(x, y) ? this.byId.get(this.grid[at(x, y)]) : undefined; }

  // 今そこにある物。取ったあとは、時間がたつとまた生える
  objAt(i: number): number {
    const o = this.map.obj[i]; if (!o || this.grid[i]) return 0;
    const s = this.w.objs[i]; if (!s) return o;
    if (s[1] === 0) return o;
    return s[1] > 0 && this.w.tick >= s[1] ? o : 0;
  }
  solid(x: number, y: number): boolean {
    if (!inMap(x, y)) return true;
    const i = at(x, y), m = this.byId.get(this.grid[i]);
    if (m) return !BUILDS[m.b].walk;
    if (this.map.terr[i] === T.water) return true;
    const o = this.objAt(i); return !!o && !!OBJS[o].solid;
  }

  // ---- 力の計算 ----
  isPower(m: Machine) { const k = BUILDS[m.b].kind; return k === 'source' || k === 'shaft' || drains(BUILDS[m.b]) || (k === 'site' && !!m.done) || (k === 'steam' && !!BUILDS[m.b].power); }
  // 動いているポンプから、パイプで水が届く蒸気機関と、水がぬけて掘れる採掘機を調べる
  water() {
    this.wet.clear(); this.dry.clear(); const seen = new Set<number>(), pipes = (m: Machine) => BUILDS[m.b].kind === 'pipe' || BUILDS[m.b].kind === 'steam', pumps = this.w.m.filter(m => m.b === 'pump' && m.on);
    for (const s of pumps) {
      if (seen.has(s.id)) continue; const q = [s], eng: number[] = []; let n = 0; seen.add(s.id);
      while (q.length) { const m = q.pop()!; if (m.b === 'pump') n += m.on ? WET : 0; else if (m.b === 'engine') eng.push(m.id); for (const [x, y] of this.around(m)) { const o = this.machineAt(x, y); if (o && !seen.has(o.id) && pipes(o)) { seen.add(o.id); q.push(o); } } }
      eng.sort((a, b) => a - b).slice(0, n).forEach(i => this.wet.add(i));
    }
    for (const m of this.w.m) if (BUILDS[m.b].deep && pumps.some(p => Math.max(Math.abs(p.x - m.x), Math.abs(p.y - m.y)) <= DRY)) this.dry.add(m.id);
  }
  // 積む駅ごとに、線路でつながった一番近い降ろす駅を探す
  routes() {
    this.lines.clear(); for (const s of this.w.m) {
      if (s.b !== 'station' || s.r !== 'load') continue; const prev = new Map<number, number>(), q: number[] = []; for (const [x, y] of this.around(s)) if (this.machineAt(x, y)?.b === 'rail' && !prev.has(at(x, y))) { prev.set(at(x, y), -1); q.push(at(x, y)); }
      for (let h = 0; h < q.length; h++) { const i = q[h], x = i % W, y = (i / W) | 0; let end = 0; for (let d = 0; d < 4; d++) { const o = this.machineAt(x + DX[d], y + DY[d]); if (!o) continue; if (o.b === 'station' && o.r === 'drop') { end = o.id; break; } const j = at(x + DX[d], y + DY[d]); if (o.b === 'rail' && !prev.has(j)) { prev.set(j, i); q.push(j); } }
        if (end) { const path: number[] = []; for (let k = i; k >= 0; k = prev.get(k)!) path.unshift(k); this.lines.set(s.id, { to: end, path }); break; } }
    }
  }
  // 地下ベルトの入り口ごとに、同じ向きの一番近い出口を探す
  tunnels() {
    this.tun.clear(); for (const m of this.w.m) { if (m.b !== 'under' || m.r !== 'in') continue; const far = defOf(m).reach! + 1;
      for (let g = 1; g <= far; g++) { const n = this.machineAt(m.x + DX[m.d] * g, m.y + DY[m.d] * g); if (!n || n.b !== 'under' || n.d !== m.d) continue; if (n.r === 'out' && !this.tun.has(n.id)) { this.tun.set(m.id, n.id); this.tun.set(n.id, m.id); } break; } }
  }
  power() {
    this.water();
    this.net.clear(); this.netInfo.clear(); const seen = new Set<number>();
    for (const s of this.w.m) {
      if (seen.has(s.id) || !this.isPower(s)) continue;
      const group: Machine[] = [], q = [s]; seen.add(s.id);
      while (q.length) {
        const m = q.pop()!; group.push(m);
        for (const [x, y] of this.around(m)) { const n = this.machineAt(x, y); if (n && !seen.has(n.id) && this.isPower(n)) { seen.add(n.id); q.push(n); } }
      }
      let have = 0, use = 0;
      for (const m of group) { const d = defOf(m); if (drains(d)) use += d.power!; else if (d.kind === 'source' || d.kind === 'site' || (d.kind === 'steam' && m.on && this.wet.has(m.id))) have += d.power!; }
      const rate = !have ? 0 : !use ? 100 : Math.min(100, Math.floor((have * 100) / use));
      for (const m of group) { this.net.set(m.id, rate); this.netInfo.set(m.id, { have, use }); }
    }
  }

  // ---- 材料 ----
  cap(p: Player) { return p.tools.cart ? BAG_CART : p.tools.basket ? BAG_BASKET : BAG; }
  have(p: Player, i: Item) { let n = p.bag[i] || 0; for (const m of this.w.m) if (m.b === 'store') n += m.in![i] || 0; return n; }
  can(p: Player, c: Cost) { return costList(c).every(([i, n]) => this.have(p, i) >= n); }
  pay(p: Player, i: Item, n: number) {
    const a = Math.min(n, p.bag[i] || 0); add(p.bag, i, -a); n -= a;
    for (const m of this.w.m) { if (!n) break; if (m.b !== 'store') continue; const t = Math.min(n, m.in![i] || 0); if (t) { add(m.in!, i, -t); n -= t; } }
  }
  missing(p: Player, c: Cost) { return costList(c).filter(([i, n]) => this.have(p, i) < n).map(([i, n]) => `${ITEMS[i].name}があと${n - this.have(p, i)}`).join('、'); }
  stat(k: string, n = 1) { this.w.stats[k] = (this.w.stats[k] || 0) + n; }
  // 使えるようになった物
  unlocked(id: string) { for (let g = 0; g <= this.w.goal && g < GOALS.length; g++) if (GOALS[g].unlock?.includes(id)) return true; return false; }

  // ---- 置けるかどうか。だめな時は理由を返す ----
  blocked(b: string, x: number, y: number): string {
    const d = BUILDS[b];
    for (let yy = y; yy < y + d.h; yy++) for (let xx = x; xx < x + d.w; xx++) {
      if (!inMap(xx, yy)) return '地図の外には置けません';
      const i = at(xx, yy), t = this.map.terr[i];
      if (this.grid[i]) { if ((d.kind === 'split' || d.kind === 'sort') && this.machineAt(xx, yy)!.b === 'belt') return ''; return LAP; }
      if (d.on === 'water') { if (t !== T.water) return '川の深い所に置きます'; }
      else if ((t === T.water || t === T.shallow) && d.kind !== 'rail') return '水の上には置けません';
      if (d.on === 'rock' && t !== T.rock) return '灰色の岩場に置きます';
      if (d.on === 'clay' && t !== T.clay) return '赤茶色の粘土の上に置きます';
      if (d.on === 'ore' && !ORE[t]) return '鉱石か石炭の岩場に置きます'; if (d.on === 'ore' && t !== this.map.terr[at(x, y)]) return '1種類の岩場の上だけに置きます';
      const o = this.objAt(i); if (o && OBJS[o].tool === 'axe' && d.on !== 'wood') return CUT;
    }
    if (d.kind === 'outlet' && !this.around({ id: 0, b, x, y, d: 0 }).some(([xx, yy]) => this.machineAt(xx, yy)?.b === 'store')) return '倉庫のとなりに置きます';
    if (d.on === 'wood' && this.trees(x, y, d) < 8) return '木が多い森の中に置きます';
    if (d.on === 'water' && d.kind !== 'bridge') {
      const land = this.around({ id: 0, b, x, y, d: 0 }).some(([xx, yy]) => { const t = this.map.terr[at(xx, yy)]; return t !== T.water && t !== T.shallow; });
      if (!land) return '川岸につくように置きます';
    }
    return '';
  }
  // まわりに生えている木の数。切ったばかりの木も数える
  trees(x: number, y: number, d: BuildDef) { let n = 0; for (let yy = y - 3; yy < y + d.h + 3; yy++) for (let xx = x - 3; xx < x + d.w + 3; xx++) if (inMap(xx, yy) && this.map.obj[at(xx, yy)] === O.tree && this.w.objs[at(xx, yy)]?.[1] !== -1) n++; return n; }
  place(b: string, x: number, y: number, d: number): Machine {
    const def = BUILDS[b], m: Machine = { id: this.w.next++, b, x, y, d };
    if (def.kind === 'burner') Object.assign(m, { in: {}, out: {}, fuel: 0, p: 0, rr: 0 });
    if (def.kind === 'store') m.in = {};
    if (def.kind === 'maker') Object.assign(m, { out: {}, p: 0, rr: 0 }); if (def.on === 'ore') m.o = ORE[this.map.terr[at(x, y)]];
    if (def.kind === 'smelt') this.fire(m); if (def.kind === 'bellows') m.p = 0;
    if (def.kind === 'steam') Object.assign(m, { in: {}, p: 0, on: 0 });
    if (def.kind === 'station') { let n = 0; for (const o of this.w.m) if (o.b === 'station') n += o.r === 'load' ? 1 : -1; Object.assign(m, { in: {}, out: {}, r: n > 0 ? 'drop' : 'load', s: 0, p: 0, w: 0, rr: 0, c: {} }); }
    if (def.kind === 'belt') Object.assign(m, { it: '', p: 0, f: (d + 2) % 4 });
    if (def.kind === 'split' || def.kind === 'sort' || def.kind === 'outlet') Object.assign(m, { it: '', p: 0, rr: 0 }); if (def.kind === 'sort' || def.kind === 'outlet') m.r = '';
    if (def.kind === 'under') Object.assign(m, { it: '', p: 0, f: (d + 2) % 4, r: 'in' });
    if (def.kind === 'site') Object.assign(m, { in: {}, done: 0 });
    this.cells(m, i => { if (this.map.obj[i]) this.w.objs[i] = [0, -1]; });
    this.w.m.push(m); this.stat('built.' + b); return m;
  }

  // 引いてあるベルトを、分岐などに置きかえる。強化と、のっている物は残す
  swap(m: Machine, b: string, d = m.d) { m.b = b; m.d = d; m.rr = 0; delete m.rt; m.p = 0; if (m.f === undefined) m.f = (d + 2) % 4; if (b === 'sort') m.r = ''; if (b === 'under') m.r = 'in'; this.stat('built.' + b); }
  // ベルトの線の見積もり。3つ目の数は、向き(0〜3)と、部品(0 ベルト、1 地下の入り口、2 地下の出口、4 分岐)×4
  lay(t: [number, number, number][]): Lay {
    const cost: Cost = {}, back: Cost = {}, jobs: (() => number)[] = [], seen = new Set<number>(), out = new Map<number, number>(); let top = 1;
    const plus = (o: Cost, c: Cost) => { for (const [i, n] of costList(c)) o[i] = (o[i] || 0) + n; }, bad = (why: string, i: number): Lay => ({ why, i, cost, back, lv: top, run: () => [] });
    for (let i = 0; i < t.length; i++) {
      const [x, y, c] = t[i], d = c & 3, op = c >> 2, b = op === 0 ? 'belt' : op === 1 || op === 2 ? 'under' : op === 4 ? 'split' : ''; if (!b || !this.unlocked(b)) return bad('まだ使えません', i);
      if (!inMap(x, y)) return bad('地図の外には置けません', i); if (seen.has(at(x, y))) return bad('同じ所を2回通っています', i); seen.add(at(x, y)); let lv = 1;
      if (op === 1) {
        const j = t.findIndex((q, k) => k > i && q[2] >> 2 === 2), q = t[j]; if (!q || (q[2] & 3) !== d) return bad('地下の出口がありません', i); const g = (q[0] - x) * DX[d] + (q[1] - y) * DY[d]; if (g < 1 || q[0] !== x + DX[d] * g || q[1] !== y + DY[d] * g) return bad('地下は、まっすぐにだけ通せます', i);
        const ups = BUILDS.under.up!, far = [BUILDS.under.reach!, ...ups.map(u => u.set.reach!)], n = far.findIndex(r => r >= g - 1); if (n < 0) return bad(`地下でくぐれるのは${far[far.length - 1]}マスまでです`, i); if (n && !this.unlocked('upgrade')) return bad(`今くぐれるのは${far[0]}マスまでです`, i); lv = n + 1;
        for (let k = 1; k < g; k++) { const m = this.machineAt(x + DX[d] * k, y + DY[d] * k); if (m && m.b === 'under' && m.d === d) return bad('同じ向きの地下ベルトと重なっています', i); } out.set(j, lv);
      } else if (op === 2) { if (!out.has(i)) return bad('地下の入り口がありません', i); lv = out.get(i)!; }
      if (op === 1 || op === 2) for (let k = 1; k < 17; k++) { const m = this.machineAt(x - DX[d] * k, y - DY[d] * k), e = m && m.b === 'under' && m.d === d && m.r === 'in' && this.byId.get(this.tun.get(m.id)!); if (e && (e.x - x) * DX[d] + (e.y - y) * DY[d] > 0) return bad('同じ向きの地下ベルトと重なっています', i); }
      top = Math.max(top, lv); const o = this.machineAt(x, y), ups = (from: number, to: number) => { for (let l = from; l < to; l++) plus(cost, BUILDS[b].up![l - 1].cost); };
      if (o && o.b === 'belt') { if (!op) { jobs.push(() => { o.d = d; return 0; }); continue; } plus(cost, BUILDS[b].cost); plus(back, BUILDS.belt.cost); const L = Math.max(o.lv || 1, lv); ups(o.lv || 1, L); jobs.push(() => { this.swap(o, b, b === 'split' ? o.d : d); if (op === 2) o.r = 'out'; if (L > 1) o.lv = L; return 0; }); continue; }
      if (o && !op && (o.b === 'split' || o.b === 'sort')) continue;
      const why = this.blocked(b === 'under' ? 'under' : 'belt', x, y); if (why) return bad(why, i); plus(cost, BUILDS[b].cost); ups(1, lv);
      jobs.push(() => { const m = this.place(b, x, y, d); if (op === 2) m.r = 'out'; if (lv > 1) m.lv = lv; return m.id; });
    }
    return { why: '', i: -1, cost, back, lv: top, run: () => jobs.map(f => f()).filter(n => n) };
  }
  // 炉の中身を用意する
  fire(m: Machine) { Object.assign(m, { in: {}, out: {}, p: 0, rr: 0, air: 0, r: BUILDS[m.b].melts![0] }); }
  // 材料を返す。持てる分は持ち物へ、残りは倉庫へ。どちらにも入らない分は、あふれても持ち物に残す
  giveBack(p: Player, back: Bag) { for (const [i, k] of costList(back)) { let left = k; const a = Math.min(left, Math.max(0, this.cap(p) - (p.bag[i] || 0))); add(p.bag, i, a); left -= a; for (const m of this.w.m) { if (!left) break; if (m.b !== 'store') continue; const t = Math.min(left, Math.max(0, this.room(m, i))); if (t) { add(m.in!, i, t); left -= t; } } if (left) add(p.bag, i, left); } }

  // ---- 操作 ----
  apply(c: Cmd) {
    const w = this.w, no = (msg: string, full = false) => { this.events.push({ k: 'no', p: c.p, msg, full }); };
    if (c.k === 'join') {
      const name = String(c.name || '').slice(0, 8) || '名なし';
      if (w.players[c.p]) w.players[c.p].name = name;
      else w.players[c.p] = { name, bag: {}, tools: {}, x: SPAWN.x * 100 + 50, y: SPAWN.y * 100 + 50, hit: -99 };
      this.events.push({ k: 'join', p: c.p }); return;
    }
    const p = w.players[c.p]; if (!p) return;
    switch (c.k) {
      case 'pos': if (inMap(Math.floor(c.x / 100), Math.floor(c.y / 100))) { p.x = c.x | 0; p.y = c.y | 0; } return;
      case 'hit': return this.hit(p, c, no);
      case 'craft': {
        const r = RECIPES[c.r]; if (!r || !this.unlocked(c.r)) return;
        const n = Math.max(1, Math.min(50, c.n | 0)); let made = 0;
        if (r.tool) { if (p.tools[r.tool]) return no(`${r.name}はもう持っています`); if (!this.can(p, r.cost)) return no(this.missing(p, r.cost)); for (const [i, k] of costList(r.cost)) this.pay(p, i, k); p.tools[r.tool] = 1; made = 1; }
        else while (made < n) {
          if (!this.can(p, r.cost)) { if (!made) no(this.missing(p, r.cost)); break; }
          const over = (p.bag[r.item!] || 0) + r.n! > this.cap(p), st = over ? w.m.find(m => m.b === 'store' && this.room(m, r.item!) >= r.n!) : undefined;
          if (over && !st) { if (!made) no(`${ITEMS[r.item!].name}はもう持てません`, true); break; }
          for (const [i, k] of costList(r.cost)) this.pay(p, i, k);
          add(st ? st.in! : p.bag, r.item!, r.n!); made++;
        }
        if (made) { this.stat('made.' + c.r, made); if (r.item) this.stat('got.' + r.item, made * r.n!); this.events.push({ k: 'made', p: c.p, r: c.r, n: made }); }
        return;
      }
      case 'build': {
        const d = BUILDS[c.b]; if (!d || d.hide || !this.unlocked(c.b) || d.kind === 'belt' || d.kind === 'shaft' || d.kind === 'under') return;
        const why = this.blocked(c.b, c.x, c.y); if (why) return no(why === LAP ? '先に置かれました' : why);
        if (!this.can(p, d.cost)) return no(this.missing(p, d.cost));
        for (const [i, k] of costList(d.cost)) this.pay(p, i, k);
        const on = d.w === 1 ? this.machineAt(c.x, c.y) : undefined; if (on) { this.swap(on, c.b); this.giveBack(p, BUILDS.belt.cost); }
        const m = on || this.place(c.b, c.x, c.y, 0); this.reindex(); this.events.push({ k: 'built', p: c.p, b: c.b, ids: [m.id] }); return;
      }
      case 'line': {
        const d = BUILDS[c.b]; if (!d || !LINEABLE(d) || !this.unlocked(c.b) || !Array.isArray(c.t) || c.t.length > 200) return;
        if (d.kind === 'belt' || d.kind === 'under') {
          const l = this.lay(c.t); if (l.why) return no(l.why === LAP ? '先に置かれました' : l.why); if (!this.can(p, l.cost)) return no(this.missing(p, l.cost));
          for (const [i, k] of costList(l.cost)) this.pay(p, i, k); const ids = l.run(); this.giveBack(p, l.back); this.reindex(); this.events.push({ k: 'built', p: c.p, b: c.b, ids }); return;
        }
        const ids: number[] = [], fresh = c.t;
        for (const t of fresh) { const why = this.blocked(c.b, t[0], t[1]); if (why) return no(why === LAP ? '先に置かれました' : why); }
        const cost: Cost = {}; for (const [i, k] of costList(d.cost)) cost[i] = k * fresh.length;
        if (!this.can(p, cost)) return no(this.missing(p, cost));
        for (const [i, k] of costList(cost)) this.pay(p, i, k);
        for (const [x, y, dir] of c.t) {
          if (this.machineAt(x, y)) continue; const m = this.place(c.b, x, y, dir & 3); ids.push(m.id); this.grid[at(x, y)] = m.id; this.byId.set(m.id, m);
        }
        this.reindex(); this.events.push({ k: 'built', p: c.p, b: c.b, ids }); return;
      }
      case 'remove': {
        if (!Array.isArray(c.ids)) return; let n = 0; const back: Bag = {};
        for (const id of c.ids) {
          const m = this.byId.get(id); if (!m) continue; n++;
          for (const q of [BUILDS[m.b].cost, m.in, m.out, m.c, m.done ? BUILDS[m.b].needs : undefined, ...(BUILDS[m.b].up || []).slice(0, (m.lv || 1) - 1).map(u => u.cost)]) if (q) for (const [i, k] of costList(q)) add(back, i, k);
          if (m.it) add(back, m.it, 1);
          w.m.splice(w.m.indexOf(m), 1); this.byId.delete(id);
          this.cells(m, i => { if (w.objs[i] && w.objs[i][1] === -1) w.objs[i] = [0, w.tick + 600]; });
        }
        this.giveBack(p, back);
        if (n) { this.reindex(); this.events.push({ k: 'removed', p: c.p }); } return;
      }
      case 'up': {
        const m = this.byId.get(c.id); if (!m) return no('もうありません'); const u = this.upgrade(m); if (!u || u.lv !== c.lv || !this.unlocked('upgrade')) return; // 2回続けて押した分は、次のレベルに使わない
        if (!this.can(p, u.cost)) return no(this.missing(p, u.cost)); for (const [i, k] of costList(u.cost)) this.pay(p, i, k);
        for (const q of u.all) q.lv = u.lv; this.stat('up.any'); this.stat('up.' + m.b); if (u.lv === 3 && !BELTS.has(m.b)) this.stat('up.lv3');
        this.tunnels(); this.power(); this.rev++; this.events.push({ k: 'up', p: c.p, b: m.b, id: m.id, lv: u.lv, n: u.all.length }); return;
      }
      case 'pump': { const m = this.byId.get(c.id); if (!m || m.air === undefined || BUILDS[m.b].power) return; m.air = Math.min(AIR_MAX, m.air + AIR_PUMP); this.stat('pump'); return; }
      case 'set': {
        const m = this.byId.get(c.id), d = m && BUILDS[m.b]; if (m && m.b === 'station') { if ((c.r !== 'load' && c.r !== 'drop') || m.r === c.r) return; this.giveBack(p, m.c!); Object.assign(m, { r: c.r, in: m.out, out: m.in, c: {}, s: 0, p: 0, w: 0 }); this.routes(); this.rev++; return; }
        if (m && (m.b === 'sort' || m.b === 'outlet')) { const r = c.r === 'none' ? '' : c.r; if (r && !ITEMS[r as Item]) return; m.r = r; return; }
        if (!m || !d!.melts?.includes(c.r) || m.r === c.r) return; if (!d!.hide && (MELTS[c.r].lv || 1) > (m.lv || 1)) return no(`炉をレベル${MELTS[c.r].lv}に強化すると、${MELTS[c.r].name}をとかせます`);
        m.r = c.r; m.p = 0; const back: Bag = {}; for (const [i, k] of costList(m.in!)) if (!MELTS[c.r].cost[i]) { add(back, i, k); add(m.in!, i, -k); } this.giveBack(p, back); return;
      }
      case 'put': {
        const m = this.byId.get(c.id); if (!m || !ITEMS[c.item]) return no('もうありません');
        const store = m.b === 'store', have = store ? p.bag[c.item] || 0 : this.have(p, c.item), room = this.room(m, c.item);
        const n = Math.min(c.n | 0, have, room); if (n <= 0) return no(!have ? `${ITEMS[c.item].name}を持っていません` : 'これ以上は入りません');
        if (store) add(p.bag, c.item, -n); else this.pay(p, c.item, n);
        this.insert(m, c.item, n); this.events.push({ k: 'moved', p: c.p, put: true, item: c.item, n, id: m.id }); return;
      }
      case 'take': {
        const m = this.byId.get(c.id); if (!m) return no('もうありません');
        const from = m.b === 'store' || (m.b === 'station' && m.r === 'load') ? m.in! : m.out; if (!from) return;
        const room = this.cap(p) - (p.bag[c.item] || 0), n = Math.min(c.n | 0, from[c.item] || 0, room);
        if (n <= 0) { if (from[c.item]) no('持ち物がいっぱいです', true); return; }
        add(from, c.item, -n); add(p.bag, c.item, n); this.events.push({ k: 'moved', p: c.p, put: false, item: c.item, n, id: m.id }); return;
      }
    }
  }
  hit(p: Player, c: { p: string; i: number }, no: (m: string, full?: boolean) => void) {
    const w = this.w, i = c.i | 0; if (i < 0 || i >= W * H || w.tick - p.hit < 2) return;
    const give = (g: Cost, mined = false) => { for (const [it, k] of costList(g)) {
      const n = Math.min(k, this.cap(p) - (p.bag[it] || 0)); if (n <= 0) continue;
      add(p.bag, it, n); this.stat('got.' + it, n); if (mined) this.stat('mined.' + it, n); this.events.push({ k: 'got', p: c.p, item: it, n, i });
    } };
    const o = this.objAt(i);
    if (!o) {
      if (this.map.terr[i] !== T.clay || this.grid[i]) return;
      if ((p.bag.clay || 0) >= this.cap(p)) return no('粘土はもう持てません', true);
      p.hit = w.tick; give({ clay: 1 }); return;
    }
    const d = OBJS[o]; if (d.tool && !p.tools[d.tool]) return no(d.need!);
    const main = costList(d.give)[0][0], first = (Object.keys(d.give) as Item[])[0] || main;
    if ((p.bag[first] || 0) >= this.cap(p)) return no(`${ITEMS[first].name}はもう持てません`, true);
    p.hit = w.tick;
    const s = w.objs[i] && w.objs[i][1] === 0 ? w.objs[i] : [0, 0] as [number, number]; s[0]++;
    if (s[0] >= d.hits || (p.tools.pick && d.tool && d.tool !== 'axe')) { w.objs[i] = [0, w.tick + d.regrow]; give(d.give, !!d.tool && d.tool !== 'axe'); }
    else { w.objs[i] = s; this.events.push({ k: 'hit', p: c.p, i }); }
  }

  // 次の強化の中身。ベルトは、つながっている分をまとめて強化する
  upgrade(m: Machine): { all: Machine[]; lv: number; cost: Cost; note: string } | null {
    const ups = BUILDS[m.b].up; if (!ups || (BUILDS[m.b].kind === 'site' && !m.done)) return null; let all = [m];
    if (BELTS.has(m.b)) {
      const seen = new Set([m.id]); all = [];
      const q = [m]; while (q.length) { const a = q.pop()!; all.push(a); const e = this.tun.get(a.id); if (e && !seen.has(e)) { seen.add(e); q.push(this.byId.get(e)!); } for (let d = 0; d < 4; d++) { const n = this.machineAt(a.x + DX[d], a.y + DY[d]); if (!n || seen.has(n.id) || !(this.flows(a, n, d) || this.flows(n, a, (d + 2) % 4))) continue; seen.add(n.id); q.push(n); } }
      const low = Math.min(...all.map(a => a.lv || 1)); all = all.filter(a => (a.lv || 1) === low);
    }
    const lv = (all[0].lv || 1) + 1, u = ups[lv - 2]; if (!u) return null;
    const cost: Cost = {}; for (const [i, n] of costList(u.cost)) cost[i] = n * all.length; return { all, lv, cost, note: u.note };
  }
  // ベルトの仲間 a から、d の向きのとなり n へ物が流れるつながりか
  flows(a: Machine, n: Machine, d: number) { return BELTS.has(a.b) && BELTS.has(n.b) && n.b !== 'outlet' && !(n.b === 'under' && n.r === 'out') && !(a.b === 'under' && a.r === 'in') && ((a.b !== 'belt' && a.b !== 'under') || a.d === d) && ((n.b !== 'belt' && n.b !== 'under') || n.d !== (d + 2) % 4); }
  // ---- 物の出し入れ ----
  room(m: Machine, i: Item): number {
    const d = defOf(m);
    if (d.kind === 'store') return d.cap! - (m.in![i] || 0);
    if (d.kind === 'site') return m.done ? 0 : (d.needs![i] || 0) - (m.in![i] || 0);
    if (d.kind === 'smelt') return MELTS[m.r!].cost[i] ? d.capIn! - (m.in![i] || 0) : 0;
    if (d.kind === 'steam') return i === 'coal' ? d.capIn! - (m.in!.coal || 0) : 0;
    if (d.kind === 'station') return m.r === 'load' ? d.capIn! - (m.in![i] || 0) : 0;
    if (d.kind === 'burner') { if (i === (d.from || BAKE.from)) return d.capIn! - (m.in![i] || 0); if (FUEL[i] && !d.self) return Math.ceil((d.fuelCap! - m.fuel!) / FUEL[i]!); }
    return 0;
  }
  insert(m: Machine, i: Item, n: number) {
    const d = BUILDS[m.b];
    if (d.kind === 'burner' && FUEL[i] && !d.self) { m.fuel = m.fuel! + FUEL[i]! * n; return; }
    add(m.in!, i, n);
    if (d.kind === 'site' && costList(d.needs!).every(([k, v]) => (m.in![k] || 0) >= v)) { this.stat('done.' + m.b); const was = m.b; m.done = 1; m.in = {}; if (d.into) { m.b = d.into; this.fire(m); } this.power(); this.rev++; this.events.push({ k: 'done', b: was, id: m.id }); }
  }
  // 物を受け取れるか。side は、受け取る側から見て物が来る向き
  takes(n: Machine, it: Item, side: number): boolean {
    switch (n.b) {
      case 'belt': return !n.it && n.d !== side && !(n.f === side && this.waiting(n, side));
      case 'under': return n.r === 'in' && !n.it && n.d !== side && !(n.f === side && this.waiting(n, side));
      case 'split': case 'sort': return !n.it; case 'outlet': return false;
    }
    return this.room(n, it) > 0;
  }
  // 合流する所で、ほかの向きにも待っている物があるか。同じ向きばかりが先に進まないように、順番に入れる
  waiting(n: Machine, side: number) { for (let q = 0; q < 4; q++) { if (q === side || q === n.d) continue; const o = this.machineAt(n.x + DX[q], n.y + DY[q]); if (o && o.it && (o.b === 'belt' || (o.b === 'under' && o.r === 'out')) && o.d === (q + 2) % 4 && o.p! >= defOf(o).time!) return true; } return false; }
  give(n: Machine, it: Item, side: number) { if (BELTS.has(n.b)) { n.it = it; n.p = 0; n.f = side; } else { if (n.b === 'store') this.stat('stored.' + it); this.insert(n, it, 1); } }
  // 今のっている物が、次に出て行く向き。行き先がなければ -1
  aim(m: Machine): number {
    const it = m.it as Item; if (!it) return -1; const ok = (d: number) => { const n = this.machineAt(m.x + DX[d], m.y + DY[d]); return !!n && !(m.b === 'outlet' && n.b === 'store') && this.takes(n, it, (d + 2) % 4); };
    if (m.b === 'belt' || m.b === 'under') return ok(m.d) ? m.d : -1; const f = m.f ?? (m.d + 2) % 4;
    if (m.b === 'sort') { if (m.r !== it) return ok((f + 2) % 4) ? (f + 2) % 4 : -1; for (let k = 0; k < 2; k++) { const d = (f + 1 + 2 * ((m.rr! + k) % 2)) % 4; if (ok(d)) return d; } return -1; }
    const r0 = m.b === 'split' ? m.rt?.[it] || 0 : m.rr!; // 分岐は素材ごとに順番を持つ。まざった材料が、片方ずつにかたよらない
    for (let k = 0; k < 4; k++) { const d = (r0 + k) % 4; if ((m.b === 'outlet' || d !== f) && ok(d)) return d; } return -1;
  }
  // 倉庫の出口が、となりの倉庫から1つ取り出す
  draw(m: Machine) { const r = m.r as Item; if (!r) return; for (let d = 0; d < 4; d++) { const n = this.machineAt(m.x + DX[d], m.y + DY[d]); if (n && n.b === 'store' && n.in![r]) { add(n.in!, r, -1); m.it = r; m.p = 0; m.f = d; return; } } }
  // 機械が作った物を、となりのベルトか倉庫へ1つ出す。蒸気の機械には石炭を直接、駅からはどの機械にも直接入れられる
  eject(m: Machine): boolean {
    const a = this.around(m), drop = m.b === 'station';
    for (const it of ITEM_IDS) { if (!m.out![it]) continue;
      for (let k = 0; k < a.length; k++) {
        const [x, y, side] = a[(m.rr! + k) % a.length], n = this.machineAt(x, y); if (!n) continue; const kd = BUILDS[n.b].kind;
        if (BELTS.has(n.b)) { if (!this.takes(n, it, (side + 2) % 4)) continue; this.give(n, it, (side + 2) % 4); }
        else if ((n.b === 'store' || kd === 'site' || kd === 'steam' || (kd === 'station' && !drop) || (drop && (kd === 'smelt' || kd === 'burner'))) && this.room(n, it) > 0) { this.insert(n, it, 1); if (n.b === 'store') this.stat('stored.' + it); }
        else continue;
        add(m.out!, it, -1); m.rr = (m.rr! + k + 1) % a.length; return true;
      } }
    return false;
  }
  // 機関車を進める。積み終わるか、しばらく待っても増えなければ出発する
  train(m: Machine, d: BuildDef) {
    const l = this.lines.get(m.id); if (!l) return; const c = m.c!, long = l.path.length * 10;
    if (m.s === 0) { let k = d.batch! * 4; for (const i of ITEM_IDS) { const n = Math.min(k, m.in![i] || 0, d.cap! - total(c)); if (n > 0) { add(m.in!, i, -n); add(c, i, n); k -= n; m.w = 0; } } if (total(c) >= d.cap! || (total(c) && ++m.w! > 40)) { m.s = 1; m.p = 0; m.w = 0; } return; }
    m.p = Math.min(long, m.p! + d.speed!); if (m.p < long) return;
    if (m.s === 2) { m.s = 0; m.p = 0; return; }
    const to = this.byId.get(l.to)!; let room = defOf(to).capOut! - total(to.out); for (const i of ITEM_IDS) { const n = Math.min(room, c[i] || 0); if (n > 0) { add(c, i, -n); add(to.out!, i, n); room -= n; this.stat('rail.moved', n); } } if (!total(c)) { m.s = 2; m.p = 0; }
  }

  // ---- 1回ぶん進める ----
  step(cmds: Cmd[] = []) {
    const w = this.w; w.tick++; w.play++;
    for (const c of cmds) this.apply(c);
    if (w.tick % 1200 === 0) for (const k of Object.keys(w.objs)) { const t = w.objs[k][1]; if (t > 0 && w.tick >= t) delete w.objs[k]; } // また生えた場所の記録は消して、世界を軽くする
    this.machines();
    while (w.goal < GOALS.length && (w.stats[GOALS[w.goal].count.s] || 0) >= GOALS[w.goal].count.n) { this.events.push({ k: 'goal', g: w.goal }); w.goal++; }
  }
  machines() {
    let flip = false;
    for (const m of this.w.m) {
      const d: BuildDef = defOf(m), fast = (m.lv || 1) > 1;
      if (BELTS.has(m.b)) {
        if (!m.it) { if (m.b === 'outlet') this.draw(m); continue; }
        if (m.p! < d.time!) { m.p!++; continue; }
        if (m.b === 'under' && m.r === 'in') { const e = this.byId.get(this.tun.get(m.id)!); if (e && !e.it) { e.it = m.it; e.p = 0; e.f = (m.d + 2) % 4; m.it = ''; } continue; }
        const to = this.aim(m); if (to < 0) continue; const it = m.it as Item; m.it = ''; this.give(this.machineAt(m.x + DX[to], m.y + DY[to])!, it, (to + 2) % 4);
        if (m.b === 'split') (m.rt ||= {})[it] = (to + 1) % 4; else if (m.b !== 'belt' && m.b !== 'under') { m.rr = m.b === 'sort' ? (it === m.r ? (to === ((m.f ?? 0) + 1) % 4 ? 1 : 0) : m.rr) : (to + 1) % 4; if (m.b === 'outlet') this.draw(m); }
      } else if (d.kind === 'burner') {
        const from = d.from || BAKE.from, to = d.to || BAKE.to;
        if ((m.in![from] || 0) > 0 && total(m.out) < d.capOut! && (m.p! > 0 || d.self || m.fuel! > 0)) {
          if (m.p === 0) { const n = Math.min(d.batch || 1, m.in![from]!, d.self ? 99 : m.fuel!); if (!d.self) m.fuel! -= n; if (n > 1) m.n = n; else delete m.n; }
          if (++m.p! >= d.time!) { const n = Math.min(m.n || 1, m.in![from]!); m.p = 0; add(m.in!, from, -n); add(m.out!, to, n); this.stat('got.' + to, n); }
        }
        if (fast || this.w.tick % 5 === 0) this.eject(m);
      } else if (d.kind === 'maker') {
        const r = d.deep && !this.dry.has(m.id) ? 0 : this.net.get(m.id) || 0;
        if (r && total(m.out) < d.capOut!) { m.p! += r; if (m.p! >= d.time! * 100) { m.p! -= d.time! * 100; add(m.out!, itemOf(m), 1); this.stat('auto.' + itemOf(m)); if (m.o) this.stat('auto.ore'); if (d.deep) this.stat('auto.deep'); if (m.o === 'coal') this.stat('got.coal'); } }
        if (fast || this.w.tick % 5 === 0) this.eject(m);
      } else if (d.kind === 'smelt') {
        const c = MELTS[m.r!], rate = d.power ? this.net.get(m.id) || 0 : m.air! > 0 ? 100 : 0;
        if (rate && this.fed(m, d)) {
          if (!d.power) m.air!--; m.p! += rate * d.speed!;
          if (m.p! >= c.time * 100) { m.p! -= c.time * 100; for (const [i, n] of costList(c.cost)) add(m.in!, i, -n); add(m.out!, c.to, c.n); this.stat('got.' + c.to, c.n); }
        }
        if (fast || d.power || this.w.tick % 5 === 0) this.eject(m);
      } else if (d.kind === 'bellows') {
        const r = this.net.get(m.id) || 0; if (!r) continue; m.p! += r; if (m.p! < 100) continue; m.p! -= 100; let hit = false;
        for (const [x, y] of this.around(m)) { const n = this.machineAt(x, y); if (n && n.air !== undefined && !BUILDS[n.b].power) { hit = true; if (n.air < AIR_MAX) n.air++; } } if (hit) this.stat('auto.air');
      } else if (d.kind === 'steam') {
        // くっついている蒸気の機械どうしは、石炭を分け合う
        if (this.w.tick % 20 === 0 && m.in!.coal! > 1) for (const [x, y] of this.around(m)) { const n = this.machineAt(x, y); if (!n || n.id === m.id || BUILDS[n.b].kind !== 'steam') continue; const k = Math.min(((m.in!.coal || 0) - (n.in!.coal || 0)) >> 1, this.room(n, 'coal')); if (k > 0) { add(m.in!, 'coal', -k); add(n.in!, 'coal', k); } }
        // 力を使う相手がいない蒸気機関は、石炭を燃やさずに待つ
        const ok = !d.power || this.wet.has(m.id), use = !d.power || this.netInfo.get(m.id)!.use > 0;
        if (ok && use && !m.p && m.in!.coal) { add(m.in!, 'coal', -1); m.p = d.time!; } const on = ok && (m.p! > 0 || !!m.in!.coal) ? 1 : 0;
        if (on) { if (use && m.p! > 0) m.p!--; this.stat(d.power ? 'auto.steam' : 'auto.water'); } if (on !== m.on) { m.on = on; flip = true; }
      } else if (d.kind === 'station') {
        if (m.r === 'load') this.train(m, d); else for (let k = 0; k < d.batch! && this.eject(m); k++);
      }
    }
    if (flip) { this.power(); this.rev++; }
  }
  // 炉に材料がそろっていて、できた物を置く場所もあるか
  fed(m: Machine, d: BuildDef) { const c = MELTS[m.r!]; return total(m.out) + c.n <= d.capOut! && costList(c.cost).every(([i, n]) => (m.in![i] || 0) >= n); }
  busy(m: Machine) {
    const d = defOf(m);
    if (d.kind === 'burner') return (m.in![d.from || BAKE.from] || 0) > 0 && total(m.out) < d.capOut! && (m.p! > 0 || !!d.self || m.fuel! > 0);
    if (d.kind === 'smelt') return this.fed(m, d) && (d.power ? (this.net.get(m.id) || 0) > 0 : m.air! > 0);
    if (d.kind === 'steam') return !!m.on; if (d.kind === 'station') return m.r === 'load' ? this.lines.has(m.id) && (total(m.in) > 0 || total(m.c) > 0 || m.s! > 0) : total(m.out) > 0;
    if (d.kind === 'maker') return (this.net.get(m.id) || 0) > 0 && (!d.deep || this.dry.has(m.id)) && total(m.out) < d.capOut!;
    return false;
  }
  // 答え合わせ用の数字
  sum(): number {
    let h = this.w.tick | 0; const s = JSON.stringify([this.w.m, this.w.stats, this.w.players, this.w.objs, this.w.goal]);
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0;
  }
}
const LINEABLE = (d: BuildDef) => d.kind === 'belt' || d.kind === 'shaft' || d.kind === 'bridge' || d.kind === 'pipe' || d.kind === 'rail' || d.kind === 'under';
export { TOOLS };
