// 留守の間の分をまとめて計算する。1分ぶん動かして増え方を測り、同じ増え方が続く所まで一気に進める
import { BUILDS, defOf, Item, ITEM_IDS } from './data';
import { AWAY_MAX_MS, TPS } from './config';
import { Bag, Machine, Sim, total } from './sim';

export interface AwayResult { ms: number; capped: boolean; gain: [Item, number][]; full: boolean; noFuel: boolean; noCoal: boolean }
const SHORT = 600, LONG = 3000; // 機関車がいる時は、何往復もした平均で測る
const sums = (s: Sim) => { const o: Bag = {}; for (const m of s.w.m) for (const b of [m.in, m.out, m.c]) if (b) for (const k of ITEM_IDS) if (b[k]) o[k] = (o[k] || 0) + b[k]!; return o; };
const plus = (a?: Bag, b?: Bag) => { const o: Bag = { ...a }; if (b) for (const k of ITEM_IDS) if (b[k]) o[k] = (o[k] || 0) + b[k]!; return o; }; // 機関車の荷物は、積む駅の中身として数える
type Snap = Map<number, { in: Bag; out: Bag; fuel: number }>;
const snap = (s: Sim): Snap => new Map(s.w.m.filter(m => m.in || m.out).map(m => [m.id, { in: plus(m.in, m.c), out: { ...m.out }, fuel: m.fuel || 0 }]));

export function away(sim: Sim, elapsedMs: number): AwayResult {
  const ms = Math.max(0, Math.min(AWAY_MAX_MS, elapsedMs)); let left = Math.floor((ms * TPS) / 1000); const w = sim.w, before = sums(sim), WIN = w.m.some(m => m.b === 'station') ? LONG : SHORT, MANY = WIN === LONG ? 40 : 150;
  const play = w.play; let runs = 0, odd = 0;
  while (left > 0) {
    if (!w.m.some(m => sim.busy(m) || m.it)) { w.tick += left; left = 0; break; } // 何も動いていない
    if (left < WIN || runs > MANY) { const n = Math.min(left, WIN); for (let i = 0; i < n; i++) sim.step(); left -= n; if (runs > MANY) { w.tick += left; left = 0; } continue; }
    const a = snap(sim), st = { ...w.stats }, flow = belts(sim); for (let i = 0; i < WIN; i++) sim.step(); left -= WIN; runs++;
    // あと何回、同じ1分をくり返しても、空にも満杯にもならないか
    let k = Math.floor(left / WIN); const same = flow === belts(sim);
    if (!same && ++odd < 3) continue; // 動き始めは待つ。そのあとは、荷物1つぶんのゆれは気にしない
    for (const m of w.m) { const s = a.get(m.id); if (s) k = Math.min(k, reps(m, s)); }
    if (k <= 0) continue;
    for (const m of w.m) { const s = a.get(m.id); if (!s) continue;
      for (const key of ['in', 'out'] as const) { const b = m[key]; if (!b) continue; const now = key === 'in' ? plus(b, m.c) : { ...b }; for (const i of ITEM_IDS) { const d = (now[i] || 0) - (s[key][i] || 0); if (!d) continue; const v = (b[i] || 0) + d * k; if (v > 0) b[i] = v; else delete b[i]; } }
      if (m.fuel !== undefined) m.fuel += (m.fuel - s.fuel) * k; }
    for (const key of Object.keys(w.stats)) w.stats[key] += (w.stats[key] - (st[key] || 0)) * k;
    w.tick += WIN * k; left -= WIN * k;
  }
  w.play = play; const goalEvents = sim.events; sim.events = goalEvents.filter(e => e.k === 'goal' || e.k === 'done');
  const after = sums(sim), gain = ITEM_IDS.map(i => [i, (after[i] || 0) - (before[i] || 0)] as [Item, number]).filter(g => g[1] > 0);
  return { ms, capped: elapsedMs > AWAY_MAX_MS, gain,
    full: w.m.some(m => m.b === 'store' && ITEM_IDS.some(i => sim.room(m, i) <= 0)),
    noFuel: w.m.some(m => m.b === 'kiln' && !m.fuel && !m.p && !!m.in!.clay), noCoal: w.m.some(m => BUILDS[m.b].kind === 'steam' && !m.in!.coal && !m.p) };
}
const belts = (s: Sim) => { let n = 0; for (const m of s.w.m) { if (m.it) n += m.id; if (m.air !== undefined && m.air < 540) n += (m.air + 1) * 7; } return n; };
function reps(m: Machine, s: { in: Bag; out: Bag; fuel: number }): number {
  const d = defOf(m); let k = 1e9;
  const lim = (cur: number, was: number, cap: number) => { const v = cur - was; if (v > 0) k = Math.min(k, Math.floor((cap - cur) / v) - 1); if (v < 0) k = Math.min(k, Math.floor(cur / -v) - 1); };
  if (d.kind === 'store') { for (const i of ITEM_IDS) lim(m.in![i] || 0, s.in[i] || 0, d.cap!); }
  else if (d.kind === 'site') { for (const i of ITEM_IDS) if (d.needs![i]) lim(m.in![i] || 0, s.in[i] || 0, d.needs![i]!); }
  else { const now = plus(m.in, m.c); for (const i of ITEM_IDS) if (s.in[i] || now[i]) { const cur = m.in?.[i] || 0; lim(cur, cur - ((now[i] || 0) - (s.in[i] || 0)), d.capIn || 1e9); } lim(total(m.out), total(s.out), d.capOut || 1e9); if (m.fuel !== undefined) lim(m.fuel, s.fuel, 1e9); }
  return k;
}
