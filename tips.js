// Hover tips.
'use strict';

// hover tips: small notes that appear next to a control, and can be switched off
let tipsOn = true; try { tipsOn = localStorage.getItem('utaviewer.tips') !== 'off'; } catch (e) {}
const tipEl = h('div', { id: 'tip', role: 'tooltip', hidden: true }); document.body.append(tipEl);
let tipTimer = 0, tipFor = null;
function hideTip() { clearTimeout(tipTimer); tipFor = null; tipEl.hidden = true; }
function showTip(el) {
  const text = el.dataset.tip; if (!text || !tipsOn) return;
  tipEl.textContent = text; tipEl.hidden = false;
  const r = el.getBoundingClientRect(), tw = tipEl.offsetWidth, th = tipEl.offsetHeight, rail = el.closest('.rail');
  let x, y;
  if (rail) { const rr2 = rail.getBoundingClientRect(); x = rail.id === 'railR' ? rr2.left - tw - 10 : rr2.right + 10; y = r.top + r.height / 2 - th / 2; }
  else { x = r.left + r.width / 2 - tw / 2; y = r.bottom + 8; if (y + th > innerHeight - 6) y = r.top - th - 8; }
  tipEl.style.left = Math.round(clamp(x, 6, innerWidth - tw - 6)) + 'px'; tipEl.style.top = Math.round(clamp(y, 6, innerHeight - th - 6)) + 'px';
}
function tipTarget(e) {
  const el = e.target.closest ? e.target.closest('[data-tip],[title]') : null; if (!el) return null;
  if (el.hasAttribute('title')) { if (!el.dataset.tip) el.dataset.tip = el.getAttribute('title'); el.removeAttribute('title'); }
  return el;
}
document.addEventListener('mouseover', e => { const el = tipTarget(e); if (el === tipFor) return; hideTip(); if (!el || !tipsOn) return; tipFor = el; tipTimer = setTimeout(() => showTip(el), 450); });
document.addEventListener('mouseout', e => { if (tipFor && !(e.relatedTarget && tipFor.contains(e.relatedTarget))) hideTip(); });
document.addEventListener('focusin', e => { const el = tipTarget(e); if (el && tipsOn && e.target.matches(':focus-visible')) { hideTip(); tipFor = el; showTip(el); } });
document.addEventListener('focusout', hideTip); document.addEventListener('pointerdown', hideTip); document.addEventListener('scroll', hideTip, true); document.addEventListener('keydown', hideTip);
function syncTipsBtn() { const b = $('#btnTips'); b.textContent = 'Tips: ' + (tipsOn ? 'On' : 'Off'); b.setAttribute('aria-pressed', String(tipsOn)); }
$('#btnTips').addEventListener('click', () => { tipsOn = !tipsOn; try { localStorage.setItem('utaviewer.tips', tipsOn ? 'on' : 'off'); } catch (e) {} hideTip(); syncTipsBtn(); msg(tipsOn ? 'Hover tips on.' : 'Hover tips off.'); });
for (const [sel, text] of STATIC_TIPS) document.querySelectorAll(sel).forEach(el => { el.dataset.tip = text; el.removeAttribute('title'); });
syncTipsBtn();
