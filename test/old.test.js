// 前に公開した版で遊んだセーブを、今の版で開く。前の版のコードは記録(git)から取り出す
const test = require('node:test'), assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), { boot, ok } = require('./fakedom.js');
const sh = f => require('child_process').execSync('git show ' + f, { cwd: __dirname, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1e8 });
for (const [VER, O, Z, G, WORD, TO] of [['c0bf58e', 32, 64, 'cuore', '銅鉱石', 'coal'], ['225688e', 0, 128, 'coal', '石炭', '']]) {
let dir = null; try { dir = path.join(os.tmpdir(), 'g2d-' + VER); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(dir + '/game.js', sh(VER + ':game.js')); fs.writeFileSync(dir + '/ui-play.js', sh(VER + ':test/ui-play.js')); } catch { dir = null; }
const skip = !ok ? '絵の部品 @napi-rs/canvas がない' : dir ? false : '前の版のコードが取り出せない';
let kept = null; // 前の版で、その版の最後の目標が終わる所まで遊ぶ
const made = () => { if (kept) return new Map(kept); const x = boot({ js: dir + '/game.js' }); x.run(.5); x.press('はじめる'); x.run(.5); require(dir + '/ui-play.js').player(x).play(); x.run(3); x.hide(true); made.world = JSON.parse(JSON.stringify(x.app.sim.w)); made.terr = [...x.app.sim.map.terr]; made.at = x.now(); kept = new Map(x.ls); return new Map(kept); };
test(VER + ' 強化が終わったセーブを開くと、工場が同じ場所で動き、次の時代へ進める', { skip }, async () => {
  const ls = made(), w = made.world, old = [...ls].filter(([k]) => /\.(cur|b\d|list)$/.test(k)); const x = boot({ storage: ls, now: made.at + 3000 }); x.run(1); const s = x.app.sim; assert(x.app.started); assert.equal(s.w.v, 2);
  assert.equal(s.w.m.length, w.m.length); for (const m of w.m) { const n = s.byId.get(m.id); assert.deepEqual([n.b, n.x - O, n.y - O, n.d, n.lv], [m.b, m.x, m.y, m.d, m.lv]); for (let y = -1; y < 4; y++) for (let q = -1; q < 4; q++) { const X = m.x + q, Y = m.y + y; if (X >= 0 && Y >= 0 && X < Z && Y < Z) { const now = s.map.terr[(Y + O) * 128 + X + O], was = made.terr[Y * Z + X]; assert(now === was || (!O && now === 9 && was === 0), `${X},${Y} ${was} ${now}`); } } }
  const store = q => q.m.filter(m => m.b === 'store').reduce((n, m) => n + (m.in.stone || 0), 0), before = store(s.w); assert(before >= store(w)); x.run(20); assert(store(s.w) > before + 5, '石割り機が動いている'); assert.equal(x.app.data.GOALS[s.w.goal].id, G); assert(x.id('goal').textContent.includes(WORD));
  const p = Object.values(w.players)[0], n = Object.values(s.w.players)[0]; assert.deepEqual(n.tools, p.tools); assert(Math.abs(n.x - p.x - O * 100) < 100);
  // 前の版のセーブは、書きかえずに残す
  x.hide(true); for (const [k, v] of old) assert.equal(ls.get(k), v, k); const y = boot({ storage: ls, now: x.now() + 1000 }); y.run(1); assert.equal(y.app.sim.w.v, 2); assert(y.app.sim.w.play >= s.w.play - 5);
  y.press('≡'); await new Promise(r => setTimeout(r, 20)); const items = y.id('sheet').all(e => e.tagName === 'button' && e.textContent === '戻す'); assert(items.length >= 2, '前の版の控えも選べる'); items.at(-1).click(); y.press('戻す', y.body.children.at(-1)); await new Promise(r => setTimeout(r, 20)); y.run(1); assert.equal(y.app.sim.w.v, 2); if (O) assert(y.app.sim.w.m.every(m => m.x >= 32 && m.x < 96));
});
test(VER + ' 前の版のセーブで8時間留守にしても、今の版でまとめて進む', { skip }, () => { const ls = made(), x = boot({ storage: ls, now: made.at + 9 * 3600e3 }); const t = process.hrtime.bigint(); x.run(.5); console.log('  8時間ぶんの計算と最初の画面', Number(process.hrtime.bigint() - t) / 1e6 | 0, 'ミリ秒'); assert(x.body.textContent.includes('留守の間にできた物')); assert(x.app.sim.w.tick - made.world.tick >= 288000); });
test(VER + ' 移したあとに前の版の画面で遊んでも、進んだ方から続けられる', { skip }, () => { const ls = made(), x = boot({ storage: ls, now: made.at + 1000 }); x.run(5); x.hide(true); const o = boot({ js: dir + '/game.js', storage: ls, now: x.now() + 1000 }); o.run(60); o.hide(true); const y = boot({ storage: ls, now: o.now() + 1000 }); y.run(.5); assert(y.app.sim.w.play >= o.app.sim.w.play); assert.equal(y.app.sim.w.v, 2); });
test(VER + ' 前の版のセーブから、続きの時代を遊べる', { skip }, () => { const x = boot({ storage: made(), now: made.at + 1000 }); x.run(1); require('./ui-play.js').player(x).play(TO); assert(x.app.sim.w.m.some(m => m.b === (TO ? 'blaston' : 'workson'))); });
}
