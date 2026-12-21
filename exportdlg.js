// Export dialog: opens from the top bar. Closing it does not stop a render, and the button shows the progress.
'use strict';

const expDlg = $('#exportDlg'), expBtn = $('#btnExport');
function openExport() {
  if (!S.files.length || expDlg.open) return;
  if (typeof updateEst === 'function') updateEst();
  $('#expNote').hidden = !!S.buf;
  expDlg.showModal();
}
expBtn.addEventListener('click', openExport);
$('#expClose').addEventListener('click', () => expDlg.close());
expDlg.addEventListener('click', e => { if (e.target === expDlg) expDlg.close(); });

// the button shows the render progress while the dialog is closed
function expLabel() {
  const busy = !$('#recState').hidden || !$('#convState').hidden;
  const pct = Math.round(parseFloat($('#recBar').style.width) || 0);
  expBtn.textContent = busy ? 'Rendering ' + pct + '%' : 'Export';
}
new MutationObserver(expLabel).observe($('#recBar'), { attributes: true, attributeFilter: ['style'] });
for (const id of ['#recState', '#convState']) new MutationObserver(expLabel).observe($(id), { attributes: true, attributeFilter: ['hidden'] });

// bring the dialog back when a render finishes, so the file can be saved
new MutationObserver(() => {
  if (!$('#result').hidden && !expDlg.open && !look.perTrack && !S.qrun) expDlg.showModal();
}).observe($('#result'), { attributes: true, attributeFilter: ['hidden'] });
