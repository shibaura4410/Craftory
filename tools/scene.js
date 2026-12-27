// 遊んでいる場面を画像にして見る(開発用)
const { createCanvas } = require('/opt/node-tools/node_modules/@napi-rs/canvas'); const fs = require('fs');
const { makeArt } = require('../build/app/art.js'); const { Renderer } = require('../build/app/render.js'); const { Bot } = require('../test/bot.js'); const { Sim, newWorld } = require('../build/core/sim.js');
const mk = (w, h) => createCanvas(w, h), out = process.argv[2], art = makeArt(mk);
const shot = (name, sim, o) => { const c = mk(780, 1688), v = { cx: o.x, cy: o.y, k: o.k || 5, w: 780, h: 1688, dpr: 2 }, r = new Renderer(c.getContext('2d'), art, mk, 'IPAGothic');
  r.draw({ sim, view: v, alpha: 0, time: 1.3, people: o.people || [], ghost: o.ghost || null, mark: o.mark || null, fx: o.fx || [], hits: new Map(), stick: null, top: 150, far: false }); fs.writeFileSync(`${out}/${name}.png`, c.toBuffer('image/png')); };
const me = (x, y, dir, look, e = {}) => ({ x, y, dir, step: 1, moving: false, swing: 0, look, name: 'とも', me: look === 0, ...e });
let s = new Sim(newWorld(7)); shot('start', s, { x: 27.5, y: 31.5, people: [me(27.5, 31.5, 'd', 0)], mark: { x: 29.5, y: 31.5 }, fx: [{ t: .9, x: 27.5, y: 30.5, icon: 'stone', text: '+1' }] });
const b = new Bot(new Sim(newWorld(7)), 'a', 1); b.play('belt'); s = b.s; b.wait(20); shot('auto', s, { x: 30.5, y: 25.5, people: [me(31, 28.5, 'r', 0), me(26.5, 29.5, 'l', 1, { swing: .6, tool: 'axe' })] });
shot('ghost', s, { x: 33, y: 28, ghost: { b: 'wheel', x: 34, y: 27, ok: true } });
b.play('big'); b.wait(10); shot('big', s, { x: 32, y: 26, k: 4 });
