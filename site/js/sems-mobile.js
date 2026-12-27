/* ══════════════════════════════════════════════════════════════════════
   SEMS ARRAY CONFIGURATOR — PHONE LAYOUT
   On a phone the drag-and-drop tile canvas shrinks until its buttons are a few
   pixels wide, so below 720 px the builder is replaced by a row list with
   plus / minus buttons. Also: one "tools" button instead of a column of floating
   buttons over the content, and inputs large enough to tap without the page zooming.
   Uses the page's own layout functions (layoutState, newSecId, newRowId,
   renumberSections, renderCanvas, recalcAll). The page calls SEMSMobile.render()
   at the end of every recalculation.
   (c) Sustainable Energy Management Systems, LLC
   ══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const MAX_LISTED = 40;
  const maxPerRow = () => (typeof MAX_SECTIONS_PER_ROW !== 'undefined' ? MAX_SECTIONS_PER_ROW : 10);

  function changed(msg) {
    renumberSections(); renderCanvas(); recalcAll();
    if (msg && typeof toast === 'function') toast(msg);
  }
  function addSection(ri, type) {
    const row = layoutState[ri];
    if (!row) return;
    if (row.sections.length >= maxPerRow()) { if (typeof toast === 'function') toast('A row holds up to ' + maxPerRow() + ' sections. Add another row.'); return; }
    row.sections.push({ id: newSecId(), type: type });
    changed();
  }
  function removeSection(ri, type) {
    const row = layoutState[ri];
    if (!row) return;
    for (let i = row.sections.length - 1; i >= 0; i--) {
      if (row.sections[i].type === type) { row.sections.splice(i, 1); changed(); return; }
    }
  }
  function removeRow(ri) {
    if (!layoutState[ri]) return;
    const had = layoutState[ri].sections.length;
    if (had && !confirm('Remove row ' + (ri + 1) + ' and its ' + had + ' section' + (had === 1 ? '' : 's') + '?')) return;
    layoutState.splice(ri, 1);
    if (!layoutState.length) layoutState.push({ rowId: newRowId(), sections: [] });
    changed('Row removed');
  }
  function addRowLikeLast() {
    const lastRow = layoutState[layoutState.length - 1];
    if (lastRow && !lastRow.sections.length) { if (typeof toast === 'function') toast('The last row is still empty. Add sections to it first.'); return; }
    const copy = lastRow ? lastRow.sections.map(s => ({ id: newSecId(), type: s.type })) : [];
    layoutState.push({ rowId: newRowId(), sections: copy });
    changed('Row ' + layoutState.length + ' added');
  }

  function stepper(ri, type, n, full) {
    const name = (type === '8' ? '8.0' : '10.0') + ' Series';
    return '<div class="re-step re-' + type + '"><span class="re-name">' + name + '</span>' +
      '<button type="button" class="re-btn" data-act="rem" data-row="' + ri + '" data-type="' + type + '"' + (n ? '' : ' disabled') + ' aria-label="Remove one ' + name + ' section from row ' + (ri + 1) + '">&minus;</button>' +
      '<span class="re-n" aria-label="' + n + ' ' + name + ' sections in row ' + (ri + 1) + '">' + n + '</span>' +
      '<button type="button" class="re-btn" data-act="add" data-row="' + ri + '" data-type="' + type + '"' + (full ? ' disabled' : '') + ' aria-label="Add one ' + name + ' section to row ' + (ri + 1) + '">+</button></div>';
  }
  function render() {
    const box = $('rowEditor');
    if (!box || typeof layoutState === 'undefined') return;
    const pw = parseFloat(($('panelWidth') || {}).value) || 41.3;
    let h = '';
    layoutState.slice(0, MAX_LISTED).forEach((row, ri) => {
      const n8 = row.sections.filter(s => s.type === '8').length, n10 = row.sections.filter(s => s.type === '10').length;
      const mods = n8 * getSectionModuleCount('8', pw).modules + n10 * getSectionModuleCount('10', pw).modules;
      const full = row.sections.length >= maxPerRow();
      h += '<div class="re-row"><div class="re-head"><strong>Row ' + (ri + 1) + '</strong><span>' + row.sections.length + ' section' + (row.sections.length === 1 ? '' : 's') + ' \u00b7 ' + mods + ' modules' + (full ? ' \u00b7 full' : '') + '</span>' +
        '<button type="button" class="re-del" data-act="delrow" data-row="' + ri + '" aria-label="Remove row ' + (ri + 1) + '">&#10005;</button></div>' +
        '<div class="re-steps">' + stepper(ri, '8', n8, full) + stepper(ri, '10', n10, full) + '</div></div>';
    });
    if (layoutState.length > MAX_LISTED) {
      h += '<p class="re-more">Rows ' + (MAX_LISTED + 1) + ' to ' + layoutState.length + ' are part of the design and counted in every total, but are not listed here. Edit a layout this large on a wider screen.</p>';
    }
    h += '<button type="button" class="btn btn-out re-addrow" data-act="addrow">+ Add a row like the last one</button>';
    box.innerHTML = h;
  }

  function start() {
    const css = document.createElement('style');
    css.textContent = [
      '#rowEditor,#semsFabToggle{display:none}',
      '.re-row{border:1px solid #d5dde8;border-radius:12px;background:#fff;padding:10px 12px;margin-bottom:10px}',
      '.re-head{display:flex;align-items:center;gap:10px;margin-bottom:8px;font-size:.85rem;color:#1b3a5c}',
      '.re-head span{flex:1;font-size:.75rem;color:#475569}',
      '.re-del{width:44px;height:44px;margin:-6px -8px -6px 0;border:0;border-radius:50%;background:transparent;color:#8a1f1f;font-size:1rem;cursor:pointer}',
      '.re-steps{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
      '.re-step{display:grid;grid-template-columns:44px 1fr 44px;grid-template-areas:"name name name" "minus n plus";align-items:center;border-radius:10px;padding:6px;background:#f3f6fa}',
      '.re-step.re-10{background:#f3f0fb}',
      '.re-name{grid-area:name;font-size:.7rem;font-weight:700;letter-spacing:.03em;text-transform:uppercase;color:#475569;text-align:center;margin-bottom:4px}',
      '.re-n{text-align:center;font-size:1.15rem;font-weight:800;color:#1b3a5c}',
      '.re-btn{width:44px;height:44px;border-radius:10px;border:1px solid #c5d0dc;background:#fff;color:#1b3a5c;font-size:1.3rem;font-weight:700;line-height:1;cursor:pointer}',
      '.re-btn:disabled{opacity:.35;cursor:not-allowed}',
      '.re-addrow{width:100%;justify-content:center;min-height:48px}',
      '.re-more{font-size:.78rem;color:#475569;margin:4px 0 12px}',
      '#semsFabToggle{position:fixed;right:14px;bottom:16px;z-index:1500;width:48px;height:48px;border-radius:50%;border:0;background:#2660a4;color:#fff;font-size:1.4rem;line-height:1;place-items:center;box-shadow:0 6px 20px rgba(27,58,92,.3);cursor:pointer}',
      '@media (max-width:720px){',
      ' #rowEditor{display:block}',
      ' #card-builder #canvasViewport,#card-builder .palette,#card-builder .quick-add{display:none}',
      ' #card-builder .builder-controls{display:flex;flex-wrap:wrap;gap:8px}',
      ' .cfg-card input:not([type=checkbox]):not([type=radio]):not([type=range]),.cfg-card select,.cfg-card textarea{font-size:16px;min-height:44px}',
      ' .cfg-card .btn{min-height:44px}',
      ' .cfg-card .btn-sm{font-size:.8rem}',
      ' #saas-heat-3dbtn,.saas-drawer .saas-btn{min-height:44px}',
      ' .saas-modal-close{min-width:44px;min-height:44px}',
      ' .cfg-card .fi label,.cfg-card .hint,.cfg-card .hint-eng{font-size:.75rem}',
      ' .cfg-card .bom-flag,.cfg-card .bmc-part{font-size:.7rem}',
      ' .sl,.su{font-size:.7rem}',
      ' .cfg-card-head .tag{font-size:.66rem}',
      ' #saas-progress{position:static}',
      ' #saas-progress .saas-pbtn{min-height:44px;min-width:44px;justify-content:center;font-size:15px}',
      ' #saas-progress .saas-pbtn .kbd,#saas-progress #saas-cmd{display:none}',
      ' .cfg-card-head{flex-wrap:wrap;gap:8px 10px}',
      ' .bom-mobile-card .bmc-meta>*{min-width:0;max-width:100%;overflow-wrap:anywhere}',
      ' body .back-to-top{left:14px;right:auto;bottom:16px}',
      '}',
      /* Until the window is wide enough for the tool buttons to sit beside the content, they fold into one button
         so they never cover figures at the right edge. The back-to-top arrow moves clear of it. */
      '@media (max-width:1499px){',
      ' #semsFabToggle{display:grid}',
      ' #saas-fabs{display:none;right:14px;bottom:76px}',
      ' #saas-fabs.sems-open{display:flex}',
      ' body #toast{bottom:76px}',
      '}',
      '@media (min-width:721px) and (max-width:1499px){ body .back-to-top{left:14px;right:auto;bottom:16px} }',
      '@media (min-width:981px) and (max-width:1499px){ body .back-to-top{left:78px} }',
      '@media (min-width:1500px){ body .back-to-top{right:22px;bottom:22px} #saas-fabs{bottom:84px} }',
      '@media print{#rowEditor,#semsFabToggle{display:none!important}}'
    ].join('\n');
    document.head.appendChild(css);

    const vp = $('canvasViewport');
    if (vp && vp.parentNode) {
      const box = document.createElement('div');
      box.id = 'rowEditor'; box.className = 'row-editor no-print';
      vp.parentNode.insertBefore(box, vp.nextSibling);
      box.addEventListener('click', e => {
        const b = e.target.closest('[data-act]');
        if (!b || b.disabled) return;
        const ri = Number(b.dataset.row), act = b.dataset.act;
        if (act === 'add') addSection(ri, b.dataset.type);
        else if (act === 'rem') removeSection(ri, b.dataset.type);
        else if (act === 'delrow') removeRow(ri);
        else if (act === 'addrow') addRowLikeLast();
      });
    }

    /* One button for the floating tools; they open above it and close after a choice. */
    const t = document.createElement('button');
    t.type = 'button'; t.id = 'semsFabToggle'; t.className = 'no-print';
    t.setAttribute('aria-label', 'Design tools'); t.setAttribute('aria-expanded', 'false');
    t.innerHTML = '&#8943;';
    document.body.appendChild(t);
    const setOpen = open => {
      const f = $('saas-fabs');
      if (!f) { if (open && typeof toast === 'function') toast('Tools are still loading. Try again in a moment.'); return; }
      f.classList.toggle('sems-open', open);
      t.setAttribute('aria-expanded', open ? 'true' : 'false');
      t.innerHTML = open ? '&#10005;' : '&#8943;';
    };
    t.addEventListener('click', e => { e.stopPropagation(); const f = $('saas-fabs'); setOpen(!(f && f.classList.contains('sems-open'))); });
    document.addEventListener('click', e => { const f = $('saas-fabs'); if (f && f.classList.contains('sems-open') && !t.contains(e.target)) setOpen(false); });

    setTimeout(render, 0); setTimeout(render, 600);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  window.SEMSMobile = { render: render };
})();
