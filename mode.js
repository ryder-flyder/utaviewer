// Workspace: Simple (drop a project, render) or Advanced (every panel). Panel buttons show or hide the sides and the timeline.
'use strict';

const MODE_KEY = 'utaviewer.mode', PANEL_KEY = 'utaviewer.panels';
let uiMode = 'simple', uiPanels = { l: true, r: true, t: true };
try { if (localStorage.getItem(MODE_KEY) === 'advanced') uiMode = 'advanced'; } catch (e) {}
try { Object.assign(uiPanels, JSON.parse(localStorage.getItem(PANEL_KEY) || '{}')); } catch (e) {}

function applyUI() {
  const b = document.body;
  b.classList.toggle('simple', uiMode === 'simple');
  b.classList.toggle('nol', !uiPanels.l); b.classList.toggle('nor', !uiPanels.r); b.classList.toggle('not', !uiPanels.t);
  document.querySelectorAll('#modeSeg button').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.m === uiMode)));
  for (const k of ['l', 'r', 't']) { const el = $('#tg' + k.toUpperCase()); if (el) el.setAttribute('aria-pressed', String(!!uiPanels[k])); }
  b.classList.toggle('noproj', !S.files.length);
  dispatchEvent(new Event('resize'));
}
function setMode(m) {
  uiMode = m === 'advanced' ? 'advanced' : 'simple';
  try { localStorage.setItem(MODE_KEY, uiMode); } catch (e) {}
  applyUI();
}
function setPanel(k, on) {
  uiPanels[k] = !!on;
  try { localStorage.setItem(PANEL_KEY, JSON.stringify(uiPanels)); } catch (e) {}
  applyUI();
}

document.querySelectorAll('#modeSeg button').forEach(x => x.addEventListener('click', () => setMode(x.dataset.m)));
for (const k of ['l', 'r', 't']) $('#tg' + k.toUpperCase()).addEventListener('click', () => setPanel(k, !uiPanels[k]));
$('#emptyBtn').addEventListener('click', () => $('#btnProj').click());
const _renderProjects = renderProjects;
renderProjects = function () { _renderProjects.apply(this, arguments); document.body.classList.toggle('noproj', !S.files.length); expBtn.disabled = !S.files.length; };
expBtn.disabled = !S.files.length;
applyUI();
