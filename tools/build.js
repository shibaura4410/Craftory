// src を1つの game.js にまとめ、版の番号を付けて index.html を書き出す。追加の部品は使わない
const fs = require('fs'), path = require('path'), crypto = require('crypto'); const root = path.join(__dirname, '..'), out = path.join(root, 'build');
const mods = {}; const add = f => { const id = path.relative(out, f).replace(/\\/g, '/'); if (mods[id]) return; let s = fs.readFileSync(f, 'utf8'); mods[id] = ''; s = s.replace(/require\("(\.[^"]+)"\)/g, (_, r) => { const t = path.join(path.dirname(f), r + '.js'); add(t); return `require(${JSON.stringify(path.relative(out, t).replace(/\\/g, '/'))})`; }); mods[id] = s; };
add(path.join(out, 'app/main.js'));
const js = `(()=>{const m={${Object.entries(mods).map(([k, v]) => `${JSON.stringify(k)}(require,exports){${v}\n}`).join(',\n')}},c={};const r=k=>{if(c[k])return c[k];const e=c[k]={};m[k](r,e);return e};r("app/main.js")})();\n`;
const css = fs.readFileSync(path.join(root, 'style.css')); const v = crypto.createHash('sha256').update(js).update(css).digest('hex').slice(0, 8);
fs.writeFileSync(path.join(root, 'game.js'), js.replace(/__VERSION__/g, v)); fs.writeFileSync(path.join(root, 'index.html'), fs.readFileSync(path.join(root, 'src/index.html'), 'utf8').replace(/__V__/g, v)); console.log('版', v, (js.length / 1024 | 0) + 'KB');
