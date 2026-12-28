// セーブの置き場所。今は端末の中だけ。後でネット上の置き場所を、同じ形(Store)で足す
import { KEY } from '../core/config';
import { migrate, World } from '../core/sim';
import { Vol } from './sound';

// 確認用: ?as=b を付けると、1台の中で別の人として動く
const as = (new URLSearchParams(location.search).get('as') || '').replace(/[^a-z0-9]/g, '');
export const NS = as ? `${KEY}@${as}` : KEY;
export interface SaveFile { v: 1; id: string; epoch: number; at: number; shared?: boolean; world: World }
export interface SaveInfo { slot: string; at: number; play: number; goal: number }
export interface WorldInfo { id: string; at: number; play: number; shared: boolean }
export interface Store {
  load(id: string, slot?: string): Promise<SaveFile | null>;
  save(f: SaveFile): Promise<boolean>;
  list(id: string): Promise<SaveInfo[]>;
}
const BACKUPS = 10, BACKUP_MS = 5 * 60 * 1000;
// 世界に新しい種類の物が増えた時は、置き場所を分ける。前の版のセーブは書きかえずに残し、読む時に移しかえる。
// 控えの名前の '2:' は2つ目の置き場所、'1:' は最初の置き場所を表す
const NOW = '4.', OLDS: [string, string][] = [['3:', '3.'], ['2:', '2.'], ['1:', '']];
export class LocalStore implements Store {
  private k(id: string, slot: string) { const o = OLDS.find(q => slot.startsWith(q[0])); return `${NS}.w.${id}.${o ? o[1] + slot.slice(2) : NOW + slot}`; }
  // 画面を閉じる瞬間にも間に合うように、待たずに書く
  saveNow(f: SaveFile): boolean {
    const s = JSON.stringify(f), k = this.k(f.id, 'cur');
    try { localStorage.setItem(k, s); } catch { this.prune(f.id); try { localStorage.setItem(k, s); } catch { return false; } }
    prefs.note(f); const idx = this.index(f.id); if (!idx.length || f.at - idx[0].at >= BACKUP_MS || f.at < idx[0].at) this.backupNow(f);
    return true;
  }
  private index(id: string, old = ''): SaveInfo[] { try { const l = JSON.parse(localStorage.getItem(this.k(id, old + 'list')) || '[]'); return Array.isArray(l) ? l.map(i => ({ ...i, slot: old + i.slot })) : []; } catch { return []; } }
  backupNow(f: SaveFile) {
    const idx = this.index(f.id), slot = 'b' + ((idx.length ? +idx[0].slot.slice(1) + 1 : 0) % BACKUPS);
    try { localStorage.setItem(this.k(f.id, slot), JSON.stringify(f)); localStorage.setItem(this.k(f.id, 'list'), JSON.stringify([{ slot, at: f.at, play: f.world.play, goal: f.world.goal }, ...idx.filter(i => i.slot !== slot)].slice(0, BACKUPS))); } catch { /* 控えが書けなくても、最新は残っている */ }
  }
  // 端末の空きが足りない時は、ほかの世界の古い控えから消す。最新のセーブは消さない
  private prune(keep: string) { for (const w of prefs.worlds()) { for (const o of [...OLDS].reverse()) for (const i of this.index(w.id, o[0]).slice(w.id === keep ? 1 : 0)) try { localStorage.removeItem(this.k(w.id, i.slot)); } catch { /* なし */ } const l = this.index(w.id), n = w.id === keep ? 2 : 0; for (const i of l.slice(n)) try { localStorage.removeItem(this.k(w.id, i.slot)); } catch { /* なし */ } try { localStorage.setItem(this.k(w.id, 'list'), JSON.stringify(l.slice(0, n))); } catch { /* なし */ } } }
  // 前の版の画面でもっと遊んでいた時は、そちらの続きから始める
  loadNow(id: string, slot = 'cur'): SaveFile | null { let f = this.read(id, slot); if (slot === 'cur') for (const q of OLDS) { const o = this.read(id, q[0] + slot); if (o && (!f || o.world.play > f.world.play)) f = o; } return f; }
  private read(id: string, slot: string): SaveFile | null {
    try { const f = JSON.parse(localStorage.getItem(this.k(id, slot)) || 'null'); return f && f.v === 1 && f.world && Array.isArray(f.world.m) ? (migrate(f.world), f) : null; } catch { return null; }
  }
  async load(id: string, slot?: string) { return this.loadNow(id, slot) || (slot ? null : this.newest(id)); }
  async save(f: SaveFile) { return this.saveNow(f); }
  async list(id: string): Promise<SaveInfo[]> { return this.all(id); }
  private all(id: string) { return [...this.index(id), ...OLDS.flatMap(o => this.index(id, o[0])).filter(i => { try { return localStorage.getItem(this.k(id, i.slot)) !== null; } catch { return false; } })]; }
  private newest(id: string) { for (const i of this.all(id)) { const f = this.loadNow(id, i.slot); if (f) return f; } return null; }
}
const get = (k: string) => { try { return localStorage.getItem(`${NS}.${k}`); } catch { return null; } };
const set = (k: string, v: string) => { try { localStorage.setItem(`${NS}.${k}`, v); } catch { /* 書けない */ } };
export const rid = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
export const prefs = {
  me() { let id = get('me'); if (!id) { id = rid(8); set('me', id); } return id; },
  get name() { return get('name') || ''; }, set name(v: string) { set('name', v.slice(0, 8)); },
  get last() { return get('last') || ''; }, set last(v: string) { set('last', v); },
  // この端末で遊んだ世界の一覧
  worlds(): WorldInfo[] { try { const l = JSON.parse(get('worlds') || '[]'); return Array.isArray(l) ? l : []; } catch { return []; } },
  note(f: SaveFile) { set('worlds', JSON.stringify([{ id: f.id, at: f.at, play: f.world.play, shared: !!f.shared }, ...prefs.worlds().filter(w => w.id !== f.id)].slice(0, 12))); },
  // 音の大きさ。0から100
  get vol(): Vol { const v = { se: 60, env: 60, bgm: 60 }; try { const o = JSON.parse(get('vol') || '{}'); for (const k of ['se', 'env', 'bgm'] as const) if (typeof o[k] === 'number' && o[k] >= 0 && o[k] <= 100) v[k] = o[k]; } catch { /* 初めの大きさ */ } return v; }, set vol(v: Vol) { set('vol', JSON.stringify(v)); },
  // 一度だけ見せる案内を、もう見たか
  seen(k: string) { return get('seen.' + k) === '1'; }, see(k: string) { set('seen.' + k, '1'); },
  get zoom() { return +(get('zoom') || 0); }, set zoom(v: number) { set('zoom', String(v)); },
};
