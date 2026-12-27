// セーブの置き場所。今は端末の中だけ。後でネット上の置き場所を、同じ形(Store)で足す
import { KEY } from '../core/config';
import { World } from '../core/sim';

export interface SaveFile { v: 1; id: string; epoch: number; at: number; world: World }
export interface SaveInfo { slot: string; at: number; play: number; goal: number }
export interface Store {
  load(id: string, slot?: string): Promise<SaveFile | null>;
  save(f: SaveFile): Promise<boolean>;
  list(id: string): Promise<SaveInfo[]>;
}
const BACKUPS = 10, BACKUP_MS = 5 * 60 * 1000;
export class LocalStore implements Store {
  private k(id: string, slot: string) { return `${KEY}.w.${id}.${slot}`; }
  // 画面を閉じる瞬間にも間に合うように、待たずに書く
  saveNow(f: SaveFile): boolean {
    const s = JSON.stringify(f);
    try { localStorage.setItem(this.k(f.id, 'cur'), s); } catch { return false; }
    try {
      const idx: SaveInfo[] = JSON.parse(localStorage.getItem(this.k(f.id, 'list')) || '[]');
      if (!idx.length || f.at - idx[0].at >= BACKUP_MS || f.at < idx[0].at) {
        const slot = 'b' + ((idx.length ? +idx[0].slot.slice(1) + 1 : 0) % BACKUPS);
        localStorage.setItem(this.k(f.id, slot), s);
        localStorage.setItem(this.k(f.id, 'list'), JSON.stringify([{ slot, at: f.at, play: f.world.play, goal: f.world.goal }, ...idx.filter(i => i.slot !== slot)].slice(0, BACKUPS)));
      }
    } catch { /* 控えが書けなくても、最新は残っている */ }
    return true;
  }
  loadNow(id: string, slot = 'cur'): SaveFile | null {
    try { const f = JSON.parse(localStorage.getItem(this.k(id, slot)) || 'null'); return f && f.v === 1 && f.world && Array.isArray(f.world.m) ? f : null; } catch { return null; }
  }
  async load(id: string, slot?: string) { return this.loadNow(id, slot) || (slot ? null : this.newest(id)); }
  async save(f: SaveFile) { return this.saveNow(f); }
  async list(id: string): Promise<SaveInfo[]> { try { return JSON.parse(localStorage.getItem(this.k(id, 'list')) || '[]'); } catch { return []; } }
  private newest(id: string) { try { const l: SaveInfo[] = JSON.parse(localStorage.getItem(this.k(id, 'list')) || '[]'); for (const i of l) { const f = this.loadNow(id, i.slot); if (f) return f; } } catch { /* なし */ } return null; }
}
const get = (k: string) => { try { return localStorage.getItem(`${KEY}.${k}`); } catch { return null; } };
const set = (k: string, v: string) => { try { localStorage.setItem(`${KEY}.${k}`, v); } catch { /* 書けない */ } };
export const rid = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
export const prefs = {
  me() { let id = get('me'); if (!id) { id = rid(8); set('me', id); } return id; },
  get name() { return get('name') || ''; }, set name(v: string) { set('name', v.slice(0, 8)); },
  get last() { return get('last') || ''; }, set last(v: string) { set('last', v); },
  get zoom() { return +(get('zoom') || 0); }, set zoom(v: number) { set('zoom', String(v)); },
};
