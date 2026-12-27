// 画面の部品を作る小さな道具。文字は必ず textContent で入れる
type Kid = Node | string | null | undefined | false;
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, a: Record<string, unknown> = {}, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(a)) { if (v === undefined || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v as EventListener); else if (k === 'class') e.className = String(v); else e.setAttribute(k, v === true ? '' : String(v)); }
  for (const c of kids) if (c) e.append(c); return e;
}
// 中身が変わった所だけを書きかえる。作り直さないので、スクロールや押している途中のボタンが途切れない。
// ボタンの働きは元のままなので、行の意味が変わる物には data-k で印を付ける
export function morph(a: Element, b: Element): void {
  for (const n of a.getAttributeNames()) if (!b.hasAttribute(n)) a.removeAttribute(n);
  for (const n of b.getAttributeNames()) { const v = b.getAttribute(n)!; if (a.getAttribute(n) !== v) a.setAttribute(n, v); }
  const x = [...a.childNodes], y = [...b.childNodes];
  if (x.length !== y.length) { a.replaceChildren(...y); return; }
  x.forEach((p, i) => {
    const q = y[i]; if (p.nodeType === 3 && q.nodeType === 3) { if (p.nodeValue !== q.nodeValue) p.nodeValue = q.nodeValue; return; }
    if (p.nodeType === 1 && q.nodeType === 1 && (p as Element).tagName === (q as Element).tagName && (p as Element).getAttribute('data-k') === (q as Element).getAttribute('data-k')) morph(p as Element, q as Element); else a.replaceChild(q, p);
  });
}
