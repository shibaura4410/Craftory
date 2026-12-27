// 画面の部品のまね。ブラウザなしで、本物の game.js を指の操作で動かす
let canvasLib = null; for (const p of ['@napi-rs/canvas', '/opt/node-tools/node_modules/@napi-rs/canvas']) try { canvasLib = require(p); break; } catch {}
class El {
  constructor(tag) { this.tagName = tag; this.kids = []; this.attrs = {}; this.ls = {}; this.style = {}; this.hidden = false; this.parent = null; this._t = null; this.scrollTop = 0; const self = this; this.classList = { add(c) { if (!self.className.split(' ').includes(c)) self.className += ' ' + c; }, remove(c) { self.className = self.className.split(' ').filter(x => x !== c).join(' '); } }; }
  get className() { return this.attrs.class || ''; } set className(v) { this.attrs.class = v; }
  get id() { return this.attrs.id; } get children() { return this.kids.filter(k => k instanceof El); } get firstChild() { return this.kids[0]; } get offsetWidth() { return 1; }
  get disabled() { return 'disabled' in this.attrs; } get value() { return this._v || ''; } set value(v) { this._v = v; }
  setAttribute(k, v) { if (k === 'hidden') this.hidden = true; else this.attrs[k] = String(v); }
  append(...k) { for (const c of k) { if (c instanceof El) { c.remove(); c.parent = this; } this.kids.push(c && c.nodeType === 3 ? c.nodeValue : c); } }
  replaceChildren(...k) { this.kids.forEach(c => { if (c instanceof El) c.parent = null; }); this.kids = []; this.append(...k); }
  remove() { if (this.parent) { this.parent.kids = this.parent.kids.filter(c => c !== this); this.parent = null; } }
  getAttributeNames() { return Object.keys(this.attrs); } hasAttribute(k) { return k in this.attrs; } getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; } removeAttribute(k) { delete this.attrs[k]; }
  get nodeType() { return 1; } get childNodes() { const s = this; return s.kids.map((k, i) => (k instanceof El ? k : { nodeType: 3, i, get nodeValue() { return s.kids[i]; }, set nodeValue(v) { s.kids[i] = v; } })); }
  replaceChild(n, o) { const i = o instanceof El ? this.kids.indexOf(o) : o.i; if (o instanceof El) o.parent = null; if (n instanceof El) { n.parent = this; this.kids[i] = n; } else this.kids[i] = n.nodeValue; }
  addEventListener(t, f) { (this.ls[t] ||= []).push(f); }
  fire(t, e = {}) { const ev = { preventDefault() {}, stopPropagation() { this.stop = true; }, target: this, ...e }; for (let n = this; n && !ev.stop; n = n.parent) for (const f of n.ls[t] || []) f(ev); }
  click() { if (!this.disabled) this.fire('click'); }
  all(f, o = []) { for (const c of this.children) { if (f(c)) o.push(c); c.all(f, o); } return o; }
  querySelector(s) { const last = s.split(' ').pop().split('.').filter(Boolean); return this.all(e => last.every(c => e.className.split(' ').includes(c)) || e.tagName === s.split(' ').pop())[0] || null; }
  get textContent() { return this.kids.map(k => (typeof k === 'string' ? k : k.textContent)).join(''); }
  get shown() { for (let n = this; n; n = n.parent) if (n.hidden) return false; return true; }
  getBoundingClientRect() { return this.id === 'chat' ? { height: this.hidden ? 0 : parseInt(this.style.maxHeight) || 0 } : { bottom: 150, top: 8 }; } setPointerCapture() {} focus() { El.active = this; this.fire('focus'); } blur() { if (El.active === this) { El.active = null; this.fire('blur'); } } select() {} get scrollHeight() { return this.kids.length * 40; } get clientHeight() { return 120; }
}
function boot(o = {}) {
  const body = new El('body'), view = new El('canvas'), ui = new El('div'); view.attrs.id = 'view'; ui.attrs.id = 'ui'; body.append(view, ui); const real = canvasLib.createCanvas(10, 10);
  Object.defineProperty(view, 'width', { get: () => real.width, set: v => { real.width = v; } }); Object.defineProperty(view, 'height', { get: () => real.height, set: v => { real.height = v; } }); view.getContext = () => real.getContext('2d'); view.real = real;
  const win = {}, dl = {}, ls = o.storage || new Map(); let raf = null, clock = o.now || 1e12, perf = 0, frozen = false; const timers = new Map(); let tid = 0; const add = (f, ms, every) => { timers.set(++tid, { at: perf + (ms || 0), f, every: every ? Math.max(1, ms) : 0 }); return tid; };
  const vvl = [], vv = { height: o.h || 844, offsetTop: 0, addEventListener: (t, f) => vvl.push(f), set(h, top) { vv.height = h; vv.offsetTop = top || 0; vvl.forEach(f => f()); } };
  const G = { visualViewport: vv, scrollTo() {}, document: { get activeElement() { return El.active; }, hidden: false, body, title: '', getElementById: id => body.all(e => e.attrs.id === id)[0] || null, createElement: t => (t === 'canvas' ? Object.assign(canvasLib.createCanvas(10, 10), { addEventListener() {}, getBoundingClientRect() { return { left: 0, top: 0, width: 370, height: 370 }; } }) : new El(t)), addEventListener: (t, f) => (dl[t] ||= []).push(f), querySelector: s => body.querySelector(s) },
    addEventListener: (t, f) => (win[t] ||= []).push(f), innerWidth: o.w || 390, innerHeight: o.h || 844, devicePixelRatio: o.dpr || 2, requestAnimationFrame: f => { raf = f; return 1; }, performance: { now: () => perf },
    setTimeout: (f, ms) => add(f, ms), clearTimeout: i => timers.delete(i), setInterval: (f, ms) => add(f, ms, true), clearInterval: i => timers.delete(i), sessionStorage: (m => ({ getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) }))(o.session || new Map()), localStorage: { getItem: k => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, String(v)), removeItem: k => ls.delete(k) }, location: { search: '?debug=1', hash: o.hash || '', reload() {}, replace(u) { G.location.to = u; }, origin: 'https://x', pathname: '/' }, navigator: {}, URLSearchParams, crypto: globalThis.crypto, console, history: { replaceState: (a, b, u) => { G.location.hash = (u.match(/#.*/) || [''])[0]; } },
    Date: class extends Date { constructor(...a) { a.length ? super(...a) : super(clock); } static now() { return clock; } }, ...(o.extra || {}) };
  G.window = G; const js = require('fs').readFileSync(o.js || require('path').join(__dirname, '../game.js'), 'utf8'); new Function(...Object.keys(G), js)(...Object.values(G));
  const x = { app: G.app, body, vv, view, G, ls, now: () => clock,
    advance(dt) { clock += dt * 1000; if (frozen) return; perf += dt * 1000; for (const [i, t] of [...timers]) if (t.at <= perf && timers.has(i)) { if (t.every) t.at = perf + t.every; else timers.delete(i); t.f(); } if (!G.document.hidden) { const f = raf; raf = null; f && f(perf); } },
    run(sec, dt = 1 / 30) { for (let t = 0; t < sec; t += dt) x.advance(dt); }, freeze(v) { frozen = v; }, get frozen() { return frozen; },
    skip(ms) { clock += ms; }, id: i => G.document.getElementById(i), hide(v) { G.document.hidden = v; dl.visibilitychange.forEach(f => f()); }, pagehide() { (win.pagehide || []).forEach(f => f()); },
    pt(t, cx, cy, id = 1) { (win[t] || []).forEach(f => f({})); view.fire(t, { pointerId: id, clientX: cx, clientY: cy }); },
    tap(cx, cy) { x.pt('pointerdown', cx, cy); x.run(.06); x.pt('pointerup', cx, cy); }, scr(tx, ty) { const v = G.app.v, S = 16 * v.k; return [((tx - v.cx) * S + v.w / 2) / v.dpr, ((ty - v.cy) * S + v.h / 2) / v.dpr]; },
    btn(t, root = body) { const b = root.all(e => e.tagName === 'button' && e.shown && e.textContent.startsWith(t)); if (!b.length) throw new Error(`ボタンがない: ${t} / 今あるもの: ${root.all(e => e.tagName === 'button' && e.shown).map(e => e.textContent).join(' | ')}`); return b[0]; }, press(t, root) { const b = x.btn(t, root); if (b.disabled) throw new Error('押せない: ' + t); b.click(); }, png: () => real.toBuffer('image/png') };
  return x;
}
module.exports = { boot, El, ok: !!canvasLib };
