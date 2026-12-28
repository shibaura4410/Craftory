// 友だちから届いた操作の形を確かめる。おかしな物は捨てる
import { BUILDS, ITEMS, MELTS, RECIPES } from './data';
import { Cmd } from './sim';
const int = (v: unknown, lo = -9999, hi = 1e6) => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
const own = (o: object, k: unknown) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
export function clean(c: unknown, p: string): Cmd | null {
  if (!c || typeof c !== 'object') return null; const o = c as Record<string, unknown>;
  switch (o.k) {
    case 'pos': return int(o.x) && int(o.y) ? { k: 'pos', p, x: o.x as number, y: o.y as number } : null;
    case 'hit': return int(o.i, 0) ? { k: 'hit', p, i: o.i as number } : null;
    case 'craft': return own(RECIPES, o.r) && int(o.n, 1) ? { k: 'craft', p, r: o.r as string, n: o.n as number } : null;
    case 'build': return own(BUILDS, o.b) && int(o.x) && int(o.y) ? { k: 'build', p, b: o.b as string, x: o.x as number, y: o.y as number } : null;
    case 'line': return own(BUILDS, o.b) && Array.isArray(o.t) && o.t.length <= 200 && o.t.every(q => Array.isArray(q) && q.length === 3 && q.every(v => int(v))) ? { k: 'line', p, b: o.b as string, t: o.t as [number, number, number][] } : null;
    case 'remove': return Array.isArray(o.ids) && o.ids.length <= 500 && o.ids.every(v => int(v, 0)) ? { k: 'remove', p, ids: o.ids as number[] } : null;
    case 'up': return int(o.id, 0) && int(o.lv, 2, 9) ? { k: 'up', p, id: o.id as number, lv: o.lv as number } : null;
    case 'pump': return int(o.id, 0) ? { k: 'pump', p, id: o.id as number } : null;
    case 'set': return int(o.id, 0) && (own(MELTS, o.r) || own(ITEMS, o.r) || o.r === 'load' || o.r === 'drop' || o.r === 'none') ? { k: 'set', p, id: o.id as number, r: o.r as string } : null;
    case 'put': case 'take': return own(ITEMS, o.item) && int(o.id, 0) && int(o.n, 1) ? { k: o.k, p, id: o.id as number, item: o.item as never, n: o.n as number } : null;
    case 'join': return typeof o.name === 'string' ? { k: 'join', p, name: o.name.slice(0, 8) } : null;
  }
  return null;
}
export const okWorld = (w: unknown): boolean => { const o = w as Record<string, unknown>; return !!o && o.v === 2 && typeof o.seed === 'number' && typeof o.tick === 'number' && Array.isArray(o.m) && o.m.every((m: { b?: unknown; lv?: unknown; r?: unknown; rt?: unknown }) => m && own(BUILDS, m.b) && (m.rt === undefined || (!!m.rt && typeof m.rt === 'object' && Object.entries(m.rt).every(([i, n]) => own(ITEMS, i) && int(n, 0, 3)))) && (m.lv === undefined || int(m.lv, 1, 9)) && (BUILDS[m.b as string].kind !== 'smelt' || own(MELTS, m.r)) && (m.b !== 'station' || m.r === 'load' || m.r === 'drop') && (m.b !== 'under' || m.r === 'in' || m.r === 'out') && ((m.b !== 'sort' && m.b !== 'outlet') || m.r === '' || own(ITEMS, m.r))) && !!o.players && !!o.objs && !!o.stats; };
