/* SEMS engineering sheets · configurator card: collects the design, shows the sheets, prints or downloads them. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  let sheets = [], active = 0, stamp = '', model = null;
  function css() {
    if ($('sheetCss')) return;
    const st = document.createElement('style'); st.id = 'sheetCss';
    st.textContent = [
      '.sh-tabs{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}',
      '.sh-tab{border:1px solid rgba(27,58,92,.25);background:#fff;color:#1B3A5C;border-radius:8px;padding:8px 12px;font:inherit;font-size:.8rem;font-weight:600;cursor:pointer;min-height:40px}',
      '.sh-tab[aria-selected=true]{background:#1B3A5C;color:#fff;border-color:#1B3A5C}',
      '.sh-view{border:1px solid rgba(27,58,92,.2);border-radius:10px;background:#fff;overflow:auto;-webkit-overflow-scrolling:touch}',
      '.sh-view svg{display:block;width:100%;height:auto;min-width:720px}',
      '.sh-tab{white-space:nowrap}',
      '.sh-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:12px}',
      '.sh-actions span{font-size:.78rem;color:#4A5568}',
      '#sheetPrint{display:none}',
      '@media print{',
      ' body.printing-sheets>*:not(#sheetPrint){display:none!important}',
      ' body.printing-sheets{background:#fff!important;margin:0!important;padding:0!important}',
      ' body.printing-sheets #sheetPrint{display:block!important}',
      ' #sheetPrint .sh-page{page-break-after:always;break-after:page;width:100%;height:100vh;display:flex;align-items:center;justify-content:center}',
      ' #sheetPrint .sh-page:last-child{page-break-after:auto;break-after:auto}',
      ' #sheetPrint svg{width:100%;height:auto;max-height:100vh}',
      '}'
    ].join('\n');
    document.head.appendChild(st);
  }
  function collect(state, calc) {
    const plan = buildSitePlan(state), d = window.SEMSStructUI ? SEMSStructUI.current() : null;
    const panel = (typeof PANELS !== 'undefined' && PANELS.find(p => p.id === state.panelModel)) || null;
    const lat = parseFloat(($('siteLatitude') || {}).value);
    let shade = null; try { if (isFinite(lat) && plan.rows.length) shade = calcShading({ latitude: lat, tiltAngle: state.tiltAngle, panelLength: state.panelLength, rowSpacing: state.rowSpacing, layoutRowGap: state.layoutRowGap, rearShare: rearRowShare(plan) }); } catch (e) { shade = null; }
    const has10 = calc.count10 > 0; let stock = null; try { stock = postLengthFor(state, has10 ? '10' : '8'); } catch (e) { stock = null; }
    const rackLb = d && d.input && d.input.rackLbPerSection ? Math.round(d.input.rackLbPerSection * calc.sectionCount) : 0;
    return {
      project: { name: state.projectName, customer: state.customerName, site: state.siteName, address: state.siteAddress, job: state.jobNumber, by: state.preparedBy, date: state.projectDate },
      state: state, panel: { name: panel ? panel.manufacturer + ' ' + panel.model : 'Custom module' }, plan: plan, struct: d, shade: shade,
      foundationText: d ? SEMSStruct.foundationText(d) : '', stockPostFt: d && d.foundation.type !== 'ballast' && d.foundation.type !== 'ground-screw' ? stock : null,
      bom: (function () { try { const g = aggregateBomLines(generateBom(state, calc)), out = []; CATEGORY_ORDER.forEach(c => (g[c] || []).forEach(l => out.push({ category: l.category, item: l.item, partNumber: l.partNumber, unit: l.unit, finalQty: l.finalQty }))); return out; } catch (e) { return []; } })(),
      calc: { modules: calc.totalPanels, dcKw: calc.totalDcKw, count8: calc.count8, count10: calc.count10, rackLb: rackLb }
    };
  }
  function show() {
    const view = $('sheetView'), tabs = $('sheetTabs'); if (!view || !tabs) return;
    if (!sheets.length) { tabs.innerHTML = ''; view.innerHTML = '<p class="hint" style="padding:16px;margin:0">Add at least one section to produce the engineering sheets.</p>'; return; }
    if (active >= sheets.length) active = 0;
    tabs.innerHTML = sheets.map((x, i) => '<button type="button" class="sh-tab" role="tab" aria-selected="' + (i === active) + '" data-i="' + i + '" title="' + x.title.replace(/"/g, '') + '">' + x.id + (i === active ? ' · ' + x.title : '') + '</button>').join('');
    view.innerHTML = sheets[active].svg;
  }
  function render(state, calc) {
    if (!$('sheetView') || !window.SEMSSheets) return;
    css();
    model = null;
    try { if (calc && calc.sectionCount) { model = collect(state, calc); if (window.SEMSQAUI) model.issue = SEMSQAUI.issueFor(model); sheets = SEMSSheets.build(model); } else sheets = []; }
    catch (e) { console.warn('Sheets:', e); sheets = []; const v = $('sheetView'); if (v) { $('sheetTabs').innerHTML = ''; v.innerHTML = '<p class="hint" style="padding:16px;margin:0">The sheets could not be drawn: ' + String(e.message || e).replace(/[<>&]/g, '') + '</p>'; } return; }
    stamp = (state.projectName || 'SEMS project').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'SEMS-project';
    show();
  }
  function note(msg) { if (typeof toast === 'function') toast(msg); }
  function save(name, text) {
    const b = new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n' + text], { type: 'image/svg+xml;charset=utf-8' }), u = URL.createObjectURL(b), a = document.createElement('a');
    a.href = u; a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(() => URL.revokeObjectURL(u), 1000);
  }
  function downloadOne() { if (!sheets.length) return note('Add at least one section first.'); const x = sheets[active]; save(stamp + '-' + x.id + '.svg', x.svg); note('Saved sheet ' + x.id + '.'); }
  function downloadAll() { if (!sheets.length) return note('Add at least one section first.'); sheets.forEach((x, i) => setTimeout(() => save(stamp + '-' + x.id + '.svg', x.svg), i * 250)); note('Saving ' + sheets.length + ' sheets. Your browser may ask to allow several downloads.'); }
  /* The structural design as one data file, for the electrical design and permit set in Solar Mason. */
  function handoff() {
    if (!model || !window.SEMSHandoff) return note('Add at least one section first.');
    const text = JSON.stringify(SEMSHandoff.build(model), null, 2);
    const b = new Blob([text], { type: 'application/json' }), u = URL.createObjectURL(b), a = document.createElement('a');
    a.href = u; a.download = stamp + '-structural-design.json'; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(() => URL.revokeObjectURL(u), 1000);
    note('Saved the design file for Solar Mason.');
  }
  function print() {
    if (!sheets.length) return note('Add at least one section first.');
    css();
    let box = $('sheetPrint'); if (!box) { box = document.createElement('div'); box.id = 'sheetPrint'; document.body.appendChild(box); }
    box.innerHTML = sheets.map(x => '<div class="sh-page">' + x.svg + '</div>').join('');
    const big = ($('sheetSize') || {}).value !== '17', page = document.createElement('style'); page.id = 'sheetPage'; page.textContent = '@page{size:' + (big ? '34in 22in' : '17in 11in') + ';margin:0}'; document.head.appendChild(page);
    document.body.classList.add('printing-sheets');
    let cleaned = false;
    const done = () => { if (cleaned) return; cleaned = true; document.body.classList.remove('printing-sheets'); const p = $('sheetPage'); if (p) p.remove(); box.innerHTML = ''; window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    setTimeout(() => { window.print(); setTimeout(done, 2000); }, 60);
  }
  document.addEventListener('DOMContentLoaded', () => {
    const tabs = $('sheetTabs'); if (tabs) tabs.addEventListener('click', e => { const b = e.target.closest('.sh-tab'); if (!b) return; active = +b.dataset.i; show(); });
    [['btnSheetPrint', print], ['btnSheetOne', downloadOne], ['btnSheetAll', downloadAll], ['btnHandoff', handoff]].forEach(([id, fn]) => { const b = $(id); if (b) b.addEventListener('click', fn); });
  });
  window.SEMSSheetsUI = { render: render, print: print, current: () => sheets, select: i => { active = i; show(); }, handoff: handoff, model: () => model };
})();
