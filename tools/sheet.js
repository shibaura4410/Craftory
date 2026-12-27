// 絵の一覧を画像にして見る(開発用)
const { createCanvas } = require('/opt/node-tools/node_modules/@napi-rs/canvas'); const fs = require('fs');
const { makeArt, groundArt } = require('../build/app/art.js'); const { makeMap } = require('../build/core/map.js');
const mk = (w, h) => createCanvas(w, h), a = makeArt(mk), k = 4, c = mk(1200, 1150), g = c.getContext('2d'); g.fillStyle = '#75a44b'; g.fillRect(0, 0, 1200, 1150); g.imageSmoothingEnabled = false;
let x = 8, y = 8, mh = 0; const put = s => { if (x + s.w * k > 1190) { x = 8; y += mh + 8; mh = 0; } g.drawImage(s.c, x, y, s.w * k, s.h * k); x += s.w * k + 8; mh = Math.max(mh, s.h * k); };
Object.values(a.icons).forEach(put); x = 8; y += mh + 8; mh = 0; Object.entries(a.s).filter(([n]) => !/^shaft/.test(n) || /^shaft(5|10|6|15)_/.test(n)).filter(([n]) => !/(wheel|crusher|digger|belt|bend)[23]$/.test(n)).forEach(([, s]) => put(s)); a.people.slice(0, 2).forEach(p => Object.values(p).forEach(put));
fs.writeFileSync(process.argv[2] + '/sheet.png', c.toBuffer('image/png'));
const t = Date.now(), gr = groundArt(mk, makeMap(7), 7); console.log('ground ms', Date.now() - t); const c2 = mk(900, 900), g2 = c2.getContext('2d'); g2.imageSmoothingEnabled = false; g2.drawImage(gr, 22 * 16, 20 * 16, 300, 300, 0, 0, 900, 900); fs.writeFileSync(process.argv[2] + '/ground.png', c2.toBuffer('image/png'));
