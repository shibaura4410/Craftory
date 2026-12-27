// 友だちとの文字のやりとりの形。世界の計算には入れない。届いた物は、必ずここで形を確かめる
import { rid } from './save';
export interface Line { id: string; by: string; name: string; s: string; at: number }
export const MAX_TEXT = 100, MAX_LINES = 60;
// 見えない文字、向きを変える文字、重ねすぎた記号を取り、100文字までにする
export function tidy(v: unknown): string {
  if (typeof v !== 'string') return '';
  const s = v.slice(0, 1000).normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u061c\u200b\u200c\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff]+/g, ' ').replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(/\s+/g, ' ').trim();
  return [...s].slice(0, MAX_TEXT).join('').trim();
}
export function parse(m: Record<string, unknown>): Line | null {
  const s = tidy(m.s), id = String(m.id || ''), by = String(m.by || ''); if (!s || !/^[a-z0-9]{4,16}$/.test(id) || !by || by.length > 16) return null;
  const ago = Number(m.ago) || 0; return { id, by, name: tidy(m.name).slice(0, 8) || '名なし', s, at: Date.now() - Math.max(0, Math.min(864e5, ago)) };
}
export class ChatLog {
  lines: Line[] = []; private times = new Map<string, number[]>();
  // 続けて送りすぎた分は受け取らない
  private ok(by: string, max: number) { const now = Date.now(), t = (this.times.get(by) || []).filter(x => now - x < 5000); if (t.length >= max) return false; t.push(now); this.times.set(by, t); return true; }
  has(id: string) { return this.lines.some(l => l.id === id); }
  write(by: string, name: string, text: string): Line | 'empty' | 'fast' { const s = tidy(text); if (!s) return 'empty'; if (!this.ok(by, 5)) return 'fast'; const l = { id: rid(8), by, name, s, at: Date.now() }; this.put(l); return l; }
  hear(l: Line) { if (this.has(l.id) || !this.ok('>' + l.by, 10)) return false; this.put(l); return true; }
  put(l: Line) { this.lines.push(l); if (this.lines.length > 1 && l.at < this.lines[this.lines.length - 2].at) this.lines.sort((a, b) => a.at - b.at); if (this.lines.length > MAX_LINES) this.lines.splice(0, this.lines.length - MAX_LINES); }
}
export const wire = (l: Line) => ({ id: l.id, by: l.by, name: l.name, s: l.s, ago: Date.now() - l.at });
