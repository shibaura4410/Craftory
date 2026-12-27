// 計算だけで最初から最後まで遊ぶ。順番に詰まりがないことと、かかる時間の目安を確かめる
const { Sim, newWorld, costList } = require('../build/core/sim.js');
const { W, at } = require('../build/core/map.js');
const { BUILDS, RECIPES, GOALS, OBJS, T } = require('../build/core/data.js');
const SPEED = 4.5;
class Bot {
  constructor(sim, id, slow = 1) { this.s = sim; this.id = id; this.slow = slow; this.log = []; this.hits = 0; sim.step([{ k: 'join', p: id, name: id }]); const p = this.p; this.x = p.x / 100; this.y = p.y / 100; }
  get p() { return this.s.w.players[this.id]; }
  wait(sec) { for (let i = 0; i < Math.ceil(sec * 10 * this.slow); i++) this.tick([]); }
  tick(c) { this.s.step(c); for (const e of this.s.events) { if (e.k === 'goal') this.log.push([GOALS[e.g].id, +(this.s.w.tick / 600).toFixed(1)]); if (e.k === 'no') this.last = e.msg; } this.s.events = []; }
  do(c) { this.last = ''; this.tick([{ p: this.id, ...c }]); }
  walk(x, y) { const d = Math.hypot(x - this.x, y - this.y); this.wait(d * 1.25 / SPEED); this.x = x; this.y = y; }
  find(f) { let b = -1, bd = 1e9; for (let i = 0; i < W * W; i++) if (f(i)) { const d = Math.hypot(i % W - this.x, Math.floor(i / W) - this.y); if (d < bd && (i % W) < 36) { bd = d; b = i; } } return b; }
  gather(item, n) {
    let guard = 0;
    while (this.s.have(this.p, item) < n) {
      if (guard++ > 900) throw new Error('集められない ' + item + ' ' + this.last);
      if ((this.p.bag[item] || 0) >= this.s.cap(this.p)) { this.store(); }
      const f = item === 'clay' ? i => this.s.map.terr[i] === T.clay && !this.s.grid[i] : i => { const o = this.s.objAt(i); return o && OBJS[o].give[item] && (!OBJS[o].tool || this.p.tools[OBJS[o].tool]) && !(item === 'twig' && o === 4); };
      const i = this.find(f); if (i < 0) { this.wait(5); continue; }
      this.walk(i % W, Math.floor(i / W)); this.wait(item === 'clay' ? 0.6 : 0.4); this.do({ k: 'hit', i }); this.hits++;
      while (this.s.w.objs[i] && this.s.w.objs[i][1] === 0) { this.wait(0.4); this.do({ k: 'hit', i }); }
    }
  }
  store() { const st = this.s.w.m.find(m => m.b === 'store'); if (!st) throw new Error('倉庫がないのに持ちきれない ' + JSON.stringify(this.p.bag)); this.walk(st.x, st.y); for (const k of Object.keys(this.p.bag)) this.do({ k: 'put', id: st.id, item: k, n: 99 }); }
  need(cost, times = 1) { for (let g = 0; g < 9; g++) { for (const [i, n] of costList(cost)) this.get(i, n * times); if (costList(cost).every(([i, n]) => this.s.have(this.p, i) >= n * times)) return; } }
  get(item, n) {
    if (this.s.have(this.p, item) >= n) return; const lack = n - this.s.have(this.p, item);
    if (item === 'flake' || item === 'plank' || item === 'gear') { const r = RECIPES[item], t = Math.ceil(lack / r.n); for (let left = t; left > 0;) { const b = Math.min(left, 10); this.need(r.cost, b); this.wait(1.5); const had = this.s.have(this.p, item); this.do({ k: 'craft', r: item, n: b }); if (this.s.have(this.p, item) === had) throw new Error('作れない ' + item + ' ' + this.last + JSON.stringify(this.p.bag)); left -= b; } return; }
    if (item === 'brick') return this.bake(n);
    this.gather(item, n);
  }
  bake(n) {
    const o = this.s.w.m.find(m => m.b === 'kiln') || this.s.w.m.find(m => m.b === 'fire'); if (!o) throw new Error('火がない');
    let g = 0;
    while (this.s.have(this.p, 'brick') < n) {
      if (g++ > 300) throw new Error('焼けない');
      const lack = n - this.s.have(this.p, 'brick') - (o.in.clay || 0) - (o.out.brick || 0);
      if (lack > 0 && this.s.room(o, 'clay') > 0) { const k = Math.min(lack, this.s.room(o, 'clay'), 15); this.gather('clay', k); if (o.fuel < k) { const lg = o.b === 'kiln' ? 'log' : 'twig'; this.gather(lg, lg === 'log' ? 3 : 2); this.walk(o.x, o.y); this.do({ k: 'put', id: o.id, item: lg, n: 3 }); } this.walk(o.x, o.y); this.do({ k: 'put', id: o.id, item: 'clay', n: k }); }
      this.wait(4); this.do({ k: 'take', id: o.id, item: 'brick', n: 99 });
    }
  }
  make(r) { this.need(RECIPES[r].cost); this.wait(1.5); this.do({ k: 'craft', r, n: 1 }); }
  spot(b, near, ok = () => true) { let best, bd = 1e9; for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) if (!this.s.blocked(b, x, y) && ok(x, y)) { const d = Math.hypot(x - near[0], y - near[1]); if (d < bd) { bd = d; best = [x, y]; } } return best; }
  build(b, near, ok) { this.need(BUILDS[b].cost); const s = this.spot(b, near || [this.x, this.y], ok); if (!s) throw new Error('場所がない ' + b); this.wait(4); this.do({ k: 'build', b, x: s[0], y: s[1] }); const m = this.s.machineAt(s[0], s[1]); if (!m) throw new Error('置けない ' + b + this.last); return m; }
  // 2つの機械の間に線を引く
  line(b, from, to) {
    const s = this.s, prev = new Map(), q = [], goal = new Set(s.around(to).map(c => at(c[0], c[1]))), free = i => !s.blocked(b, i % W, Math.floor(i / W));
    for (const [x, y] of s.around(from)) { const i = at(x, y); if (free(i) && !prev.has(i)) { prev.set(i, -1); q.push(i); } }
    let end = -1; while (q.length) { const i = q.shift(); if (goal.has(i)) { end = i; break; } for (const d of [1, -1, W, -W]) if (!prev.has(i + d) && free(i + d)) { prev.set(i + d, i); q.push(i + d); } }
    if (end < 0) throw new Error('線が引けない'); const path = []; for (let i = end; i >= 0; i = prev.get(i)) path.unshift(i);
    const dir = (a, c) => { const dx = c % W - a % W, dy = Math.floor(c / W) - Math.floor(a / W); return dy < 0 ? 0 : dx > 0 ? 1 : dy > 0 ? 2 : 3; };
    const last = s.around(to).find(c => at(c[0], c[1]) === end)[2]; this.need(BUILDS[b].cost, path.length); this.wait(5);
    this.do({ k: 'line', b, t: path.map((i, k) => [i % W, Math.floor(i / W), k < path.length - 1 ? dir(i, path[k + 1]) : (last + 2) % 4]) }); if (this.last) throw new Error(this.last); return path.length;
  }
  play(until = 'big') {
    const s = this.s, step = { stone: () => this.gather('stone', 3), axe: () => this.make('axe'), log: () => this.gather('log', 6), fire: () => this.build('fire', [31, 35]),
      brick: () => this.bake(4), kiln: () => this.build('kiln', [30, 33]), store: () => { this.make('basket'); this.build('store', [27, 27]); }, rock: () => { this.make('hammer'); while ((s.w.stats['mined.stone'] || 0) < 16) this.gather('stone', this.s.have(this.p, 'stone') + 4); },
      wheel: () => { this.w1 = this.build('wheel', [33, 24]); }, crusher: () => { this.c1 = this.build('crusher', [30, 24]); }, shaft: () => { this.line('shaft', this.w1, this.c1); this.wait(5); },
      belt: () => { this.line('belt', this.c1, s.w.m.find(m => m.b === 'store')); this.wait(40); },
      big: () => { const c2 = this.build('crusher', [28, 24]); this.line('shaft', this.c1, c2); const st = s.w.m.find(m => m.b === 'store'); try { this.line('belt', c2, st); } catch {} const g = this.build('bigwheel', [34, 28]);
        for (const [i, n] of [['brick', 40], ['gear', 10], ['plank', 40], ['stone', 200]]) { let left = n; while (left > 0) { const k = Math.min(left, i === 'stone' ? 60 : 20); if (i === 'stone') while (s.have(this.p, 'stone') < k) this.wait(3); else this.get(i, k); this.do({ k: 'put', id: g.id, item: i, n: k }); if (this.last) throw new Error(this.last); left -= k; } } } };
    while (s.w.goal < GOALS.length) { const g = GOALS[s.w.goal]; if (!step[g.id]) throw new Error(g.id); step[g.id](); this.wait(4); if (GOALS[s.w.goal] === g) throw new Error('進まない ' + g.id + ' ' + this.last); if (g.id === until) break; }
    return this.log;
  }
}
module.exports = { Bot };
if (require.main === module) { for (const seed of [7, 1, 2, 3]) { const b = new Bot(new Sim(newWorld(seed)), 'a', 1.6); try { console.log(seed, b.play().map(x => x.join(':')).join(' '), 'hits', b.hits); } catch (e) { console.log(seed, b.log.map(x => x.join(':')).join(' '), 'ERR', e.message); } } }
