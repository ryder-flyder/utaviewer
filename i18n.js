/* UtaViewer language loader.
   English text is the key. lang/<code>.json maps English strings to translations.
   To add a language: add lang/<code>.json and one line to LANGS below. */
(function () {
  'use strict';
  const LANGS = [
    ['en', 'English'], ['ja', '日本語'], ['es', 'Español'], ['pt-BR', 'Português (Brasil)'],
    ['zh-CN', '简体中文'], ['ko', '한국어'], ['fr', 'Français'], ['ru', 'Русский']
  ];
  const ATTRS = ['title', 'aria-label', 'placeholder', 'data-tip', 'alt'];
  const SKIP = ['SCRIPT', 'STYLE', 'CANVAS', 'TEXTAREA', 'SVG', 'svg', 'CODE'];
  let dict = null, pats = [], code = 'en', obs = null, busy = false;
  const textMap = new WeakMap();   // text node -> {src, out}
  const attrMap = new WeakMap();   // element -> {attr: {src, out}}

  function esc(s) { return s.replace(/[.*+?^$()|[\]\\]/g, '\\$&'); }
  function build(d) {
    dict = d; pats = [];
    for (const k in d) {
      if (k.indexOf('{') < 0) continue;
      const names = [];
      const re = new RegExp('^' + esc(k).replace(/\{(\w+)\}/g, (m, n) => { names.push(n); return n === 'n' ? '(\\d[\\d.,]*)' : '(.+?)'; }) + '$');
      pats.push({ re, names, out: d[k] });
    }
    pats.sort((a, b) => b.re.source.length - a.re.source.length);
  }
  function piece(s) {
    if (!dict) return null;
    if (Object.prototype.hasOwnProperty.call(dict, s)) return dict[s];
    for (const p of pats) {
      const m = p.re.exec(s); if (!m) continue;
      let o = p.out;
      p.names.forEach((n, i) => { o = o.split('{' + n + '}').join(n === 'c' || n === 'v' ? tr(m[i + 1]) : m[i + 1]); });
      return o;
    }
    return null;
  }
  function tr(s) {
    if (!dict || !s) return s;
    const lead = s.match(/^\s*/)[0], trail = s.match(/\s*$/)[0], core = s.trim();
    if (!core) return s;
    let o = piece(core);
    if (o == null) {
      const parts = core.split(/(?<=[.!?。])\s+|\s·\s/);
      if (parts.length > 1) {
        const outs = parts.map(p => { const t = piece(p); return t == null ? p : t; });
        if (outs.some((t, i) => t !== parts[i])) o = outs.join(/^(ja|zh)/.test(code) ? '' : ' ');
      }
    }
    return o == null ? s : lead + o + trail;
  }
  function t(s) { return tr(String(s)); }

  function doText(n) {
    const v = n.nodeValue, r = textMap.get(n);
    if (r && v === r.out) return;
    const o = tr(v);
    if (o === v) { textMap.delete(n); return; }
    textMap.set(n, { src: v, out: o }); n.nodeValue = o;
  }
  function doAttr(el, a) {
    const v = el.getAttribute(a); if (v == null) return;
    let m = attrMap.get(el); if (!m) attrMap.set(el, m = {});
    if (m[a] && m[a].out === v) return;
    const o = tr(v);
    if (o === v) { delete m[a]; return; }
    m[a] = { src: v, out: o }; el.setAttribute(a, o);
  }
  function walk(root) {
    if (root.nodeType === 3) { if (!root.parentNode || !SKIP.includes(root.parentNode.nodeName) && !root.parentNode.closest('[data-i18n="off"]')) doText(root); return; }
    if (root.nodeType !== 1 || root.closest('[data-i18n="off"]')) return;
    for (const a of ATTRS) if (root.hasAttribute(a)) doAttr(root, a);
    if (SKIP.includes(root.nodeName)) return;
    for (const c of root.childNodes) walk(c);
  }
  function revert(root) {
    if (root.nodeType === 3) { const r = textMap.get(root); if (r && root.nodeValue === r.out) root.nodeValue = r.src; textMap.delete(root); return; }
    if (root.nodeType !== 1) return;
    const m = attrMap.get(root);
    if (m) for (const a in m) if (root.getAttribute(a) === m[a].out) root.setAttribute(a, m[a].src);
    attrMap.delete(root);
    for (const c of root.childNodes) revert(c);
  }
  function run(fn) { busy = true; try { fn(); } finally { busy = false; } }
  function watch() {
    if (obs) return;
    obs = new MutationObserver(list => {
      if (busy || !dict) return;
      run(() => {
        for (const m of list) {
          if (m.type === 'characterData') walk(m.target);
          else if (m.type === 'attributes') { if (m.target.closest && !m.target.closest('[data-i18n="off"]')) doAttr(m.target, m.attributeName); }
          else m.addedNodes.forEach(walk);
        }
      });
    });
    obs.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  async function set(c) {
    if (!LANGS.some(l => l[0] === c)) c = 'en';
    let d = null;
    if (c !== 'en') {
      try { const r = await fetch('lang/' + c + '.json'); if (!r.ok) throw 0; d = await r.json(); }
      catch (e) { c = 'en'; }
    }
    run(() => revert(document.body));
    code = c; dict = null; pats = [];
    document.documentElement.lang = c;
    if (d) { build(d); run(() => { walk(document.body); document.title = tr(document.title); }); watch(); }
    try { localStorage.setItem('utaviewer.lang', c); } catch (e) {}
    const sel = document.getElementById('lang'); if (sel) sel.value = c;
    document.dispatchEvent(new CustomEvent('uvlang', { detail: c }));
    return c;
  }
  function initial() {
    try { const s = localStorage.getItem('utaviewer.lang'); if (s) return s; } catch (e) {}
    const n = (navigator.language || 'en').toLowerCase();
    if (n.startsWith('pt')) return 'pt-BR';
    if (n.startsWith('zh')) return 'zh-CN';
    const b = n.split('-')[0];
    return LANGS.some(l => l[0] === b) ? b : 'en';
  }
  function ready() {
    const sel = document.getElementById('lang');
    if (sel) {
      sel.innerHTML = LANGS.map(l => '<option value="' + l[0] + '">' + l[1] + '</option>').join('');
      sel.addEventListener('change', () => set(sel.value));
    }
    const c = initial();
    if (c !== 'en') set(c); else document.documentElement.lang = 'en';
  }
  window.UVI18n = { t, set, LANGS, get code() { return code; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(ready, 0)); else setTimeout(ready, 0);
})();
