// 音をすべて計算で作る。音の素材ファイルは使わない。曲もここで組み立てた物で、ほかの曲を写していない
import { hash } from '../core/map';
export const RATE = 22050;
type F = Float32Array;
const len = (sec: number) => new Float32Array(Math.floor(sec * RATE)), TAU = Math.PI * 2;
const noise = (k: number) => { let s = hash(k, 7, 7) | 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 2147483648 - 1; }; };
const env = (t: number, a: number, d: number) => (t < 0 ? 0 : t < a ? t / a : Math.exp(-(t - a) / d));
// 低い所だけを通す
const low = (x: F, hz: number) => { const a = 1 - Math.exp((-TAU * hz) / RATE); let y = 0; for (let i = 0; i < x.length; i++) { y += a * (x[i] - y); x[i] = y; } return x; };
const high = (x: F, hz: number) => { const c = low(x.slice(), hz); for (let i = 0; i < x.length; i++) x[i] -= c[i]; return x; };
const mix = (o: F, x: F, at: number, v: number, wrap = false) => { const s = Math.floor(at * RATE); for (let i = 0; i < x.length; i++) { let j = s + i; if (j >= o.length) { if (!wrap) break; j %= o.length; } o[j] += x[i] * v; } return o; };
// 一番大きい所をそろえ、始まりと終わりのプツッという音を消す
const fit = (x: F, peak: number, loop = false) => { let m = 1e-9; for (const v of x) m = Math.max(m, Math.abs(v)); const n = Math.min(x.length >> 1, 80); for (let i = 0; i < x.length; i++) { x[i] *= peak / m; if (!loop) { if (i < n) x[i] *= Math.min(1, (i + 4) / n); if (i > x.length - n) x[i] *= (x.length - i) / n; } } return x; };
const tone = (sec: number, f: (t: number) => number, a: number, d: number, harm: number[] = [1]) => { const o = len(sec); let ph = 0; for (let i = 0; i < o.length; i++) { const t = i / RATE; ph += (TAU * f(t)) / RATE; let v = 0; for (let h = 0; h < harm.length; h++) v += harm[h] * Math.sin(ph * (h + 1)); o[i] = v * env(t, a, d); } return o; };
const hiss = (sec: number, k: number, a: number, d: number) => { const o = len(sec), n = noise(k); for (let i = 0; i < o.length; i++) o[i] = n() * env(i / RATE, a, d); return o; };
// 終わりと始まりがつながるように、重ねて輪にする
const ring = (x: F, over: number) => { const n = Math.floor(over * RATE), o = x.slice(0, x.length - n); for (let i = 0; i < n; i++) { const q = i / n; o[i] = x[i] * Math.sqrt(q) + x[x.length - n + i] * Math.sqrt(1 - q); } return o; };

const wood = (hz: number, k: number) => mix(tone(.16, t => hz * (1 + .5 * Math.exp(-t * 60)), .001, .03, [1, .4, .25]), low(hiss(.06, k, .001, .012), 2600), 0, .9);
const stone = (hz: number, k: number) => { const o = tone(.2, () => hz, .001, .03, [1, 0, .3]); mix(o, tone(.2, () => hz * 1.52, .001, .022), 0, .6); return mix(o, high(hiss(.09, k, .001, .014), 1200), 0, .9); };
const bell = (hz: number, d: number, sec = d * 4) => { const o = tone(sec, () => hz, .003, d); mix(o, tone(sec, () => hz * 2.01, .002, d * .5), 0, .35); return mix(o, tone(sec, () => hz * 3.99, .001, d * .22), 0, .16); };
const seq = (sec: number, notes: [number, number, number][], d: number) => { const o = len(sec); for (const [t, hz, v] of notes) mix(o, bell(hz, d), t, v); return o; };

export const SFX: Record<string, () => F> = {
  pick: () => fit(tone(.11, t => 420 + 2600 * t, .004, .035, [1, .2]), .5),
  grass: () => fit(high(hiss(.12, 3, .02, .03), 1500), .35),
  chop: () => fit(wood(170, 1), .75), rock: () => fit(stone(900, 2), .55),
  clay: () => fit(low(hiss(.16, 4, .02, .04), 700), .6),
  craft: () => { const o = len(.34); mix(o, wood(260, 5), 0, 1); mix(o, wood(320, 6), .11, .9); mix(o, bell(784, .05), .2, .5); return fit(o, .6); },
  build: () => { const o = len(.42); mix(o, wood(110, 7), 0, 1); mix(o, low(hiss(.3, 8, .002, .07), 500), 0, .9); mix(o, wood(190, 9), .14, .6); return fit(o, .8); },
  up: () => fit(seq(.95, [[0, 523, .8], [.09, 659, .8], [.18, 784, .9], [.27, 1047, 1]], .16), .6),
  goal: () => fit(seq(1.9, [[0, 587, .8], [.14, 740, .8], [.28, 880, .9], [.5, 1175, 1], [.5, 740, .5]], .34), .6),
  open: () => fit(tone(.07, t => 520 + 900 * t, .003, .02), .3),
  put: () => { const o = len(.2); mix(o, wood(230, 10), 0, 1); mix(o, wood(280, 11), .06, .7); return fit(o, .5); },
  no: () => fit(tone(.2, t => (t < .09 ? 233 : 196), .004, .08, [1, .3, .15]), .4),
  remove: () => fit(tone(.22, t => 520 - 1500 * t, .004, .07, [1, .25]), .45),
  talk: () => fit(seq(.4, [[0, 880, .9], [.08, 1319, .7]], .06), .45),
  pump: () => { const o = hiss(.5, 12, .16, .1); return fit(low(o, 900), .6); },
};
// 鳴り続ける音
export const LOOP: Record<string, () => F> = {
  river: () => { const n = noise(21), x = len(7); for (let i = 0; i < x.length; i++) x[i] = n(); const a = high(low(x.slice(), 900), 160), b = high(low(x, 2600), 1300); for (let i = 0; i < a.length; i++) { const t = i / RATE; a[i] = a[i] * (.8 + .2 * Math.sin(t * 1.9)) + b[i] * .3 * (.6 + .4 * Math.sin(t * 3.1 + 1)); } return fit(ring(a, 1), .5, true); },
  wheel: () => { const o = len(3); for (let i = 0; i < 6; i++) mix(o, low(hiss(.4, 30 + i, .08, .09), 1100), i * .5, .6 + (i % 3) * .12, true); for (const [t, f] of [[.35, 210], [1.85, 190]]) mix(o, tone(.42, q => f + 46 * Math.sin(q * 9), .12, .11, [1, .5, .5, .25]), t, .16, true); return fit(o, .5, true); },
  crusher: () => { const o = len(2); for (let i = 0; i < 4; i++) { mix(o, tone(.2, t => 95 * (1 + Math.exp(-t * 50)), .001, .05), i * .5, .9, true); mix(o, stone(700 + i * 60, 40 + i), i * .5, .3, true); } return fit(o, .6, true); },
  saw: () => { const o = len(2); for (let i = 0; i < 2; i++) { const h = hiss(.9, 50 + i, .25, .3); for (let j = 0; j < h.length; j++) h[j] *= .6 + .4 * Math.sin((j / RATE) * TAU * 38); mix(o, high(low(h, 3200), 500), i, .8, true); } return fit(o, .4, true); },
  fire: () => { const n = noise(60), x = len(5); for (let i = 0; i < x.length; i++) x[i] = n(); const a = low(x, 260), r = noise(61); for (let i = 0; i < 46; i++) mix(a, high(hiss(.03, 70 + i, .001, .004 + .004 * Math.abs(r())), 1400), Math.abs(r()) * 4.9, .22 + .3 * Math.abs(r())); return fit(ring(a, .6), .5, true); },
  steam: () => { const o = len(2); for (let i = 0; i < 4; i++) { mix(o, high(low(hiss(.36, 120 + i, .02, .09), 2400), 300), i * .5, i % 2 ? .6 : .9, true); mix(o, tone(.24, () => 72, .01, .07, [1, .4]), i * .5 + .04, .55, true); } return fit(o, .5, true); },
  train: () => { const o = len(1.6); for (let i = 0; i < 4; i++) { mix(o, low(hiss(.26, 140 + i, .01, .06), 1700), i * .4, i % 2 ? .55 : .9, true); for (const d of [0, .09]) mix(o, stone(520, 150 + i), i * .4 + .18 + d, .22, true); } return fit(o, .5, true); },
  bellows: () => { const o = len(2.4); mix(o, low(hiss(1.1, 90, .45, .25), 800), 0, 1, true); mix(o, high(low(hiss(.9, 91, .35, .2), 1800), 500), 1.2, .5, true); return fit(o, .45, true); },
};

// ---- 曲 ----
// 楽器は2つ。はじく音と、のばす音。高さは再生する速さで変える(もとは261.6Hz)
export const BASE = 261.63;
export const VOICE: Record<string, () => F> = {
  pluck: () => fit(tone(2.2, () => BASE, .004, .5, [1, .42, .2, .1, .05]), .8),
  pad: () => { const o = len(5); for (const [d, v] of [[1, 1], [1.004, .8], [2, .25], [.5, .5]]) { let ph = 0; for (let i = 0; i < o.length; i++) { const t = i / RATE; ph += (TAU * BASE * d) / RATE; o[i] += v * Math.sin(ph) * Math.min(1, t / 1.1) * Math.min(1, (5 - t) / 1.8); } } return fit(o, .6); },
};
export const BAR = 3.2, SONG = 40; // 1小節の秒数。32小節ひいて、8小節休む
export interface Note { t: number; hz: number; v: number; k: 'pluck' | 'pad' }
const deg = (n: number) => { const s = [0, 2, 4, 7, 9], o = Math.floor(n / 5), i = ((n % 5) + 5) % 5; return BASE * 1.12246 * Math.pow(2, o + s[i] / 12); };
const CHORD = [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [0, 4, 7], [-3, 0, 4], [-10, -5, -3], [-5, 2, 7], [0, 4, 7]]; // 半音の数
export function song(bar: number): Note[] {
  const b = bar % SONG; if (b >= 32) return []; const o: Note[] = [], c = CHORD[b % 8], root = BASE * 1.12246, hz = (n: number) => root * Math.pow(2, n / 12), round = Math.floor(bar / SONG), part = b >> 3;
  for (const n of c) o.push({ t: 0, hz: hz(n - 12), v: .3, k: 'pad' });
  if (part > 0) o.push({ t: 0, hz: hz(c[0] - 12), v: .5, k: 'pluck' }); if (part > 1) o.push({ t: BAR / 2, hz: hz(c[1] - 12), v: .3, k: 'pluck' });
  // 旋律。4小節のかたまりをくり返し、最後だけ変える
  const seed = 100 + (part === 2 ? 50 : 0) + (round % 3) * 7, q = b % 8 === 7 ? 90 : b % 4; let at = 5 + (hash(seed, q, 0) % 3) + (part === 2 ? 2 : 0);
  if (part > 0 || b % 2 === 0) for (let i = 0; i < 8; i++) { const r = hash(seed, q, i + 1) % 100; if (i % 2 ? r < 72 : r < 34) continue; at = Math.max(3, Math.min(12, at + (hash(seed, q, i + 20) % 5) - 2)); o.push({ t: (i * BAR) / 8, hz: b % 8 === 7 && i > 3 ? deg(5) : deg(at), v: i % 4 ? .42 : .55, k: 'pluck' }); }
  return o;
}
