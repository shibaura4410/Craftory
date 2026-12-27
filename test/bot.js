// 計算だけで最初から最後まで遊ぶ。順番に詰まりがないことと、かかる時間の目安を確かめる
const { Sim, newWorld, costList } = require('../build/core/sim.js');
const { W, at, OFF } = require('../build/core/map.js'), { suggestSpot, suggestLine } = require('../build/core/path.js');
const { BUILDS, RECIPES, GOALS, OBJS, T, ORE, MELTS } = require('../build/core/data.js');
const SPEED = 4.5;
class Bot {
  constructor(sim, id, slow = 1) { this.s = sim; this.id = id; this.slow = slow; this.log = []; this.hits = 0; sim.step([{ k: 'join', p: id, name: id }]); const p = this.p; this.x = p.x / 100; this.y = p.y / 100; }
  get p() { return this.s.w.players[this.id]; }
  wait(sec) { for (let i = 0; i < Math.ceil(sec * 10 * this.slow); i++) this.tick([]); }
  tick(c) { this.s.step(c); for (const e of this.s.events) { if (e.k === 'goal') this.log.push([GOALS[e.g].id, +(this.s.w.tick / 600).toFixed(1)]); if (e.k === 'no') this.last = e.msg; } this.s.events = []; }
  do(c) { this.last = ''; this.tick([{ p: this.id, ...c }]); }
  walk(x, y) { const d = Math.hypot(x - this.x, y - this.y); this.wait(d * 1.25 / SPEED); this.x = x; this.y = y; }
  find(f) { let b = -1, bd = 1e9; for (let i = 0; i < W * W; i++) if (f(i)) { const d = Math.hypot(i % W - this.x, Math.floor(i / W) - this.y); if (d < bd && ((i % W) < 36 + OFF || this.far)) { bd = d; b = i; } } return b; }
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
    if (item === 'brick') return this.bake(n); if (item === 'charcoal') return this.coal(n); if (item === 'pipe' || item === 'part') { while (this.s.have(this.p, item) < n) { this.need(RECIPES[item].cost, 3); this.do({ k: 'craft', r: item, n: 3 }); if (this.last) throw new Error(item + this.last); } return; } if (MELTS[item]) return this.melt(item, n);
    this.gather(item, n);
  }
  bake(n) {
    const o = this.s.w.m.find(m => m.b === 'kiln') || this.s.w.m.find(m => m.b === 'fire'); if (!o) throw new Error('火がない');
    let g = 0;
    while (this.s.have(this.p, 'brick') < n) {
      if (g++ > 300) throw new Error('焼けない');
      const lack = n - this.s.have(this.p, 'brick') - (o.in.clay || 0) - (o.out.brick || 0); if (lack > 40 && (o.lv || 1) === 1 && o.b === 'kiln' && this.s.unlocked('upgrade') && !this.busyUp) { this.busyUp = true; this.up(o, 2); this.busyUp = false; }
      if (lack > 0 && this.s.room(o, 'clay') > 0) { const k = Math.min(lack, this.s.room(o, 'clay'), 15); this.gather('clay', k); this.walk(o.x, o.y); this.do({ k: 'put', id: o.id, item: 'clay', n: k }); }
      if (o.fuel < (o.in.clay || 0)) { const lg = o.b === 'kiln' ? 'log' : 'twig', c = o.b === 'kiln' ? Math.ceil((o.in.clay - o.fuel) / 5) : 2; this.gather(lg, c); this.walk(o.x, o.y); this.do({ k: 'put', id: o.id, item: lg, n: c }); }
      this.wait(4); this.do({ k: 'take', id: o.id, item: 'brick', n: 99 }); if ((this.p.bag.brick || 0) >= this.s.cap(this.p) && this.s.have(this.p, 'brick') < n) { this.store(); this.last = ''; }
    }
  }
  // 蒸気の機械に石炭を足す
  stoke() { for (const m of this.s.w.m) if ((m.b === 'pump' || m.b === 'engine') && (m.in.coal || 0) < 30) { this.gather('coal', 40); this.do({ k: 'put', id: m.id, item: 'coal', n: 60 }); } this.last = ''; }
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
  // 強化。材料は集めて作る
  up(b, lv) { const m = typeof b === 'string' ? this.s.w.m.find(q => q.b === b && (q.lv || 1) === lv - 1) : b, u = this.s.upgrade(m); this.need(u.cost); this.walk(m.x, m.y); this.do({ k: 'up', id: m.id, lv }); if (this.last || (m.lv || 1) !== lv) throw new Error('強化できない ' + m.b + this.last); }
  // 炭を焼く、金属をとかす。ふいごは手で押す
  coal(n) { const p = this.s.w.m.find(m => m.b === 'pit'); let g = 0; while (this.s.have(this.p, 'charcoal') < n) { if (g++ > 200) throw new Error('炭が焼けない'); const k = Math.min(20, n - this.s.have(this.p, 'charcoal')); const lack = k - (p.in.log || 0) - (p.out.charcoal || 0); if (lack > 0) { this.get('log', lack); this.walk(p.x, p.y); this.do({ k: 'put', id: p.id, item: 'log', n: lack }); } this.wait(3 * k / [1, 2, 4][(p.lv || 1) - 1]); this.walk(p.x, p.y); this.do({ k: 'take', id: p.id, item: 'charcoal', n: 999 }); } }
  melt(r, n) {
    const c = MELTS[r]; let g = 0;
    while (this.s.have(this.p, c.to) < n) {
      if (g++ > 200) throw new Error('とけない ' + r); const f = this.s.w.m.find(m => m.b === 'furnace' && (m.lv || 1) >= (c.lv || 1)); if (!f) throw new Error('炉がない');
      const t = Math.min(6, Math.ceil((n - this.s.have(this.p, c.to)) / c.n)); for (const [i, k] of costList(c.cost)) this.get(i, k * t); for (const [i, k] of costList(c.cost)) this.get(i, k * t); this.walk(f.x, f.y); if (f.r !== r) this.do({ k: 'set', id: f.id, r });
      for (const [i, k] of costList(c.cost)) { this.do({ k: 'put', id: f.id, item: i, n: k * t }); if (this.last) throw new Error(this.last + i); }
      for (let q = 0; this.s.fed(f, BUILDS.furnace) && q < 900; q++) { if (f.air < 50) { this.do({ k: 'pump', id: f.id }); this.pumps = (this.pumps || 0) + 1; } this.wait(.5); } this.do({ k: 'take', id: f.id, item: c.to, n: 999 });
    }
  }
  // 装置を置いて、水車の力を届ける。水車が遠ければ近くにも置く
  power(m) { const s = this.s; for (let g = 0; g < 4 && !s.net.get(m.id); g++) { const near = s.w.m.filter(p => (p.b === 'wheel' || p.b === 'engine' || p.done) && s.netInfo.get(p.id).have > s.netInfo.get(p.id).use && Math.hypot(p.x - m.x, p.y - m.y) < 30).sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y)); let ok = false; for (const p of near) { try { this.line('shaft', p, m); ok = true; break; } catch (e) { this.why = e.message; } } if (!ok) { this.need(BUILDS.wheel.cost); const q = suggestSpot(s, 'wheel', m.x + 1, m.y + 1); this.do({ k: 'build', b: 'wheel', x: q[0], y: q[1] }); if (this.last) throw new Error(this.last); } } if (!s.net.get(m.id)) throw new Error('力が届かない ' + m.b + this.why); }
  put(b) { this.need(BUILDS[b].cost); const q = suggestSpot(this.s, b, this.x, this.y); if (!q) throw new Error('場所がない ' + b); this.do({ k: 'build', b, x: q[0], y: q[1] }); if (this.last) throw new Error(b + this.last); return this.s.machineAt(q[0], q[1]); }
  play(until = 'big') {
    const s = this.s, step = { up: () => { for (const b of ['crusher', 'crusher', 'store']) this.up(b, 2); }, upstore: () => this.up('store', 2), lv3: () => { this.up('store', 3); this.up('crusher', 3); this.up('crusher', 3); },
      cuore: () => { this.far = true; if (!this.p.tools.basket) this.make('basket'); this.gather('cuore', 10); }, charcoal: () => { this.put('pit'); this.coal(8); }, copper: () => { this.put('furnace'); this.melt('copper', 6); }, tinore: () => this.gather('tinore', 6), bronze: () => this.melt('bronze', 12),
      bellows: () => { this.power(this.put('bellows')); this.wait(40); }, pick: () => { this.make('pick'); this.make('cart'); }, miner: () => { this.need(BUILDS.miner.cost); const i = this.find(q => ORE[s.map.terr[q]] && s.map.terr[q] !== T.coal); this.walk(i % W, Math.floor(i / W)); this.power(this.put('miner')); this.wait(100); }, logger: () => { this.power(this.put('logger')); this.wait(100); },
      coal: () => this.gather('coal', 20), part: () => this.get('part', 10), pump: () => { const m = this.put('pump'); this.gather('coal', 10); this.do({ k: 'put', id: m.id, item: 'coal', n: 10 }); this.wait(15); },
      engine: () => { const m = this.put('engine'); const t = suggestLine(s, 'pipe'); if (t) { this.need(BUILDS.pipe.cost, t.length); this.do({ k: 'line', b: 'pipe', t }); this.pipes = t.length; } this.gather('coal', 60); this.do({ k: 'put', id: m.id, item: 'coal', n: 20 }); this.do({ k: 'put', id: s.w.m.find(q => q.b === 'pump').id, item: 'coal', n: 40 }); this.wait(15); },
      deep: () => { this.stoke(); const m = this.put('deep'); const t = suggestLine(s, 'shaft', m); if (!t) throw new Error('軸の線がない'); this.need(BUILDS.shaft.cost, t.length); this.do({ k: 'line', b: 'shaft', t }); this.stoke(); this.wait(80); },
      rail: () => { this.put('station'); this.put('station'); let t; for (let g = 0; g < 9; g++) { t = suggestLine(s, 'rail'); if (!t) throw new Error('線路の線がない'); this.need(BUILDS.rail.cost, t.length); this.last = ''; for (const [x, y] of t) while (s.blocked('rail', x, y) === '先に木を切ってください') { this.walk(x, y); this.do({ k: 'hit', i: at(x, y) }); this.wait(.3); } this.last = ''; this.do({ k: 'line', b: 'rail', t }); if (!this.last) break; } if (this.last) throw new Error(this.last); this.rails = t.length; this.stoke(); this.wait(60); },
      works: () => { const m = this.put('works'); while (m.b === 'works') { this.stoke(); for (const i of Object.keys(m.b === 'works' ? BUILDS.works.needs : {})) { const k = Math.min(60, s.room(m, i)); if (k <= 0) continue; if (i === 'stone') { let g = 0; while (s.have(this.p, 'stone') < k && g++ < 900) this.wait(5); } else this.get(i, k); this.do({ k: 'put', id: m.id, item: i, n: k }); } } this.last = ''; },
      iron: () => { this.up('furnace', 2); this.gather('ironore', 12); this.melt('iron', 10); }, blast: () => { const m = this.put('blast'); for (const [i, n] of [['iron', 40], ['bronze', 40], ['brick', 200], ['stone', 2000]]) { while (!m.done && s.room(m, i) > 0) { const k = Math.min(s.room(m, i), i === 'stone' ? 200 : 40); if (i === 'stone') { let g = 0; while (s.have(this.p, 'stone') < k) { if (g++ > 900) throw new Error('石がたまらない'); this.wait(5); } } else this.get(i, k); this.do({ k: 'put', id: m.id, item: i, n: k }); } } this.power(m); this.last = ''; }, stone: () => this.gather('stone', 3), axe: () => this.make('axe'), log: () => this.gather('log', 6), fire: () => this.build('fire', [31 + OFF, 35 + OFF]),
      brick: () => this.bake(4), kiln: () => this.build('kiln', [30 + OFF, 33 + OFF]), store: () => { this.make('basket'); this.build('store', [27 + OFF, 27 + OFF]); }, rock: () => { this.make('hammer'); while ((s.w.stats['mined.stone'] || 0) < 16) this.gather('stone', this.s.have(this.p, 'stone') + 4); },
      wheel: () => { this.w1 = this.build('wheel', [33 + OFF, 24 + OFF]); }, crusher: () => { this.c1 = this.build('crusher', [30 + OFF, 24 + OFF]); }, shaft: () => { this.line('shaft', this.w1, this.c1); this.wait(5); },
      belt: () => { this.line('belt', this.c1, s.w.m.find(m => m.b === 'store')); this.wait(40); },
      big: () => { const c2 = this.build('crusher', [28 + OFF, 24 + OFF]); this.line('shaft', this.c1, c2); const st = s.w.m.find(m => m.b === 'store'); try { this.line('belt', c2, st); } catch {} const g = this.build('bigwheel', [34 + OFF, 28 + OFF]);
        for (const [i, n] of [['brick', 40], ['gear', 10], ['plank', 40], ['stone', 200]]) { let left = n; while (left > 0) { const k = Math.min(left, i === 'stone' ? 60 : 20); if (i === 'stone') while (s.have(this.p, 'stone') < k) this.wait(3); else this.get(i, k); this.do({ k: 'put', id: g.id, item: i, n: k }); if (this.last) throw new Error(this.last); left -= k; } } } };
    while (s.w.goal < GOALS.length) { const g = GOALS[s.w.goal]; if (!step[g.id]) throw new Error(g.id); step[g.id](); this.wait(4); if (GOALS[s.w.goal] === g) throw new Error('進まない ' + g.id + ' ' + this.last); if (g.id === until) break; }
    return this.log;
  }
}
module.exports = { Bot };
if (require.main === module) { for (const seed of [7, 1, 2, 3]) { const b = new Bot(new Sim(newWorld(seed)), 'a', 1.6); try { console.log(seed, b.play(process.argv[2]).map(x => x.join(':')).join(' '), 'hits', b.hits, 'ふいご', b.pumps, '線路', b.rails, JSON.stringify(b.s.w.m.reduce((o, m) => (o[m.b] = (o[m.b] || 0) + 1, o), {}))); } catch (e) { console.log(seed, b.log.map(x => x.join(':')).join(' '), 'ERR', e.message, process.env.V ? e.stack : ''); } } }
