// 倉庫の大きさと強化の費用が、増え方に合っているかを数字で見る(開発用)
const { Sim, newWorld } = require('../build/core/sim.js'), { GOALS, BUILDS, defOf } = require('../build/core/data.js'), { away } = require('../build/core/away.js');
const fac = (n, cl, bl, sl, wl) => { const s = new Sim(newWorld(7)); s.w.goal = GOALS.length; s.map.terr.fill(0); s.map.obj.fill(0); const P = (b, x, y, d, lv) => { const m = s.place(b, x, y, d); if (lv > 1) m.lv = lv; return m; };
  // 2台ごとに1本のベルトで、それぞれの倉庫へ
  const rows = Math.ceil(n / 2); for (let i = 0; i < n; i++) P('crusher', 10 + (i % 2) * 2, 5 + (i >> 1) * 3, 0, cl);
  for (let r = 0; r < rows; r++) { for (let x = 10; x < 20; x++) P('belt', x, 7 + r * 3, 1, bl); P('store', 20, 7 + r * 3, 0, sl); }
  for (let y = 3; y < 7 + 3 * Math.ceil(n / 2); y++) P('shaft', 9, y, 0, 1); for (let i = 0; i < Math.ceil(n / BUILDS.wheel.power / [1, 2, 4][wl - 1]); i++) P('wheel', 7, 3 + i * 2, 0, wl); s.reindex(); return s; };
const stone = s => s.w.m.reduce((q, m) => q + (m.b === 'store' ? m.in.stone || 0 : 0), 0);
module.exports = { fac, stone };
if (require.main === module) for (const [n, c, b, w] of [[1, 1, 1, 1], [3, 1, 1, 1], [6, 1, 1, 1], [1, 2, 2, 1], [6, 2, 2, 2], [6, 3, 3, 3], [10, 3, 3, 3]]) { const s = fac(n, c, b, 3, w); for (let i = 0; i < 1200; i++) s.step(); const a = stone(s); for (let i = 0; i < 6000; i++) s.step(); const r = (stone(s) - a) / 10, s2 = fac(n, c, b, 3, w); const t = Date.now(); away(s2, 8 * 3600e3); console.log(`石割り機${n}台 レベル${c} ベルト${b} 水車${w}: 1分に${r.toFixed(0)}個、8時間で${stone(s2)}個（計算${Date.now() - t}ミリ秒、${(r * 480).toFixed(0)}の見込み）`); }
