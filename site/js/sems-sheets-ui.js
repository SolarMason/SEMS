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
      '.handoff-note{display:none;margin-top:12px;padding:12px 14px;border:1px solid #BCD4EE;background:#F2F7FD;border-radius:8px;font-size:.82rem;color:#1B3A5C}',
      '.handoff-note.bad{border-color:#FECDCA;background:#FEF3F2;color:#7A271A}',
      '.handoff-note pre{white-space:pre-wrap;margin:8px 0 0;font-size:.76rem}',
      '.handoff-note ul{margin:8px 0 0 18px;padding:0}',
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
      state: state, panel: { name: panel ? panel.manufacturer + ' ' + panel.model : 'Custom module', origin: panel && typeof originOf === 'function' ? originOf(panel) : null }, plan: plan, struct: d, shade: shade,
      foundationText: d ? SEMSStruct.foundationText(d) : '', stockPostFt: d && d.foundation.type !== 'ballast' && d.foundation.type !== 'ground-screw' ? stock : null,
      bom: (function () { try { const g = aggregateBomLines(generateBom(state, calc)), out = []; CATEGORY_ORDER.forEach(c => (g[c] || []).forEach(l => out.push({ key: l.key, category: l.category, item: l.item, partNumber: l.partNumber, unit: l.unit, baseQty: l.baseQty, wastePct: l.wastePct, finalQty: l.finalQty, weightLb: l.weightLb, qtyBasis: l.qtyBasis }))); return out; } catch (e) { return []; } })(),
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
    try { carriedNote(); } catch (e) { /* the note is optional */ }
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
  /* ───────── hand-off with Solar Mason: one package, both ways (see handoff/README.md) ─────────
     The electrical design that came in with a package is kept beside the project and written back unchanged. */
  const CARRY_KEY = 'sems_handoff_carry';
  const escH = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function carried() { try { const c = JSON.parse(localStorage.getItem(CARRY_KEY) || 'null'); return c && model && c.project === (model.project.name || '') ? c : null; } catch (e) { return null; } }
  function say(html, bad) { const box = $('handoffNote'); if (!box) return; box.style.display = html ? 'block' : 'none'; box.className = 'handoff-note' + (bad ? ' bad' : ''); box.innerHTML = html || ''; }
  function carriedNote() {
    const c = carried(); if (!c || !c.electrical) return say('');
    const el = c.electrical, inv = (el.equipment && el.equipment.inverters || []).map(x => x.quantity + ' × ' + x.model).join(', ');
    say('<strong>Electrical design from Solar Mason is carried with this project.</strong> ' + escH(el.arrayLayout.moduleCount) + ' modules' + (inv ? ', ' + escH(inv) : '') + '. The SEMS tool does not check it and writes it back unchanged in the hand-off package.' +
      (model && model.calc.modules !== el.arrayLayout.moduleCount ? ' <strong>The structural layout holds ' + model.calc.modules + ' modules, the electrical design ' + el.arrayLayout.moduleCount + ': make them agree.</strong>' : ''));
  }
  /* The project's unified ID (docs/UNIFIED-BACKEND.md): the one that came with a package, or a new one kept beside the project. */
  function projectId() {
    const c = carried(); if (c && SEMSHandoff.isId(c.projectId, 'project')) return c.projectId;
    const id = SEMSHandoff.newId('project');
    try { localStorage.setItem(CARRY_KEY, JSON.stringify(Object.assign({ project: model.project.name || '', packageId: null, electrical: null, extensions: null }, c || {}, { projectId: id }))); } catch (e) { /* the package still carries the ID */ }
    return id;
  }
  /* Hands the package to the Solar Mason page that was just opened. Solar Mason says it is ready, and only then,
     and only to the configured address, is the package posted to it. Nothing is put in the address bar. */
  function deliver(pkg, url) {
    let origin; try { origin = new URL(url).origin; } catch (e) { return false; }
    const w = window.open(url, '_blank'); if (!w) return false;
    const onMsg = e => {
      if (e.origin !== origin || !e.data || typeof e.data !== 'object') return;
      if (e.data.type === 'sems-solarmason-handoff:ready' && e.source) e.source.postMessage({ type: 'sems-solarmason-handoff', package: pkg }, origin);
      if (e.data.type === 'sems-solarmason-handoff:received') { window.removeEventListener('message', onMsg); say('<strong>Solar Mason has the project.</strong> Continue there with the electrical design.'); }
    };
    window.addEventListener('message', onMsg); setTimeout(() => window.removeEventListener('message', onMsg), 10 * 60 * 1000);
    return true;
  }
  /* "Send to Solar Mason for electrical": the whole structural design as one package, checked against the schema,
     saved as a file, and handed to Solar Mason. */
  function handoff() {
    if (!model || !window.SEMSHandoff) return note('Add at least one section first.');
    const pid = projectId(), c = carried(); let pkg;
    try { pkg = SEMSHandoff.exportPackage(model, { projectId: pid, moduleOrigin: c ? c.moduleOrigin : null, electrical: c ? c.electrical : null, extensions: c ? c.extensions : null, pricing: c ? c.pricing : null, procurement: c ? c.procurement : null, construction: c ? c.construction : null, basedOn: c ? c.packageId : null }); }
    catch (e) { say('<strong>The project was not sent.</strong><pre>' + escH(e.message) + '</pre>', true); return note('The project was not sent.'); }
    const b = new Blob([JSON.stringify(pkg, null, 2)], { type: 'application/json' }), u = URL.createObjectURL(b), a = document.createElement('a');
    a.href = u; a.download = stamp + '-handoff.json'; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(() => URL.revokeObjectURL(u), 1000);
    const url = String((window.SEMS_HANDOFF && window.SEMS_HANDOFF.solarMasonUrl) || ''), status = pkg.package.status === 'preliminary' ? 'PRELIMINARY: human engineer review required' : 'for engineer review';
    const saved = '<strong>The structural package was saved</strong> (' + escH(a.download) + ', ' + status + '). ';
    if (/^https:\/\//.test(url) && deliver(pkg, url)) say(saved + 'Solar Mason is opening in a new tab to continue with the electrical design. If it does not pick the project up by itself, open the saved file there.');
    else if (/^https:\/\//.test(url)) say(saved + 'The browser did not open Solar Mason. <a href="' + escH(url) + '" target="_blank" rel="noopener">Open Solar Mason</a> and load the saved file there.');
    else say(saved + 'The Solar Mason address is not set on this site yet, so open Solar Mason and load the saved file there to continue with the electrical design.');
    note('Structural package saved for Solar Mason.');
    return pkg;
  }
  /* Open a package from Solar Mason (electrical first) or one saved here earlier. Rejected with the reasons if it does not match the schema. */
  function importText(text) {
    if (!window.SEMSHandoff) return;
    let imp; try { imp = SEMSHandoff.importPackage(text); }
    catch (e) { say('<strong>The package was not opened.</strong><pre>' + escH(e.message) + '</pre>', true); note('The package was not opened.'); return null; }
    try {
      const cur = getFormState(), form = Object.assign({}, cur, imp.form);
      form.site = Object.assign({}, imp.exact ? {} : cur.site, imp.form.site || {});
      const sel = $('panelModel');
      if (sel && form.panelModel && !Array.prototype.some.call(sel.options, o => o.value === form.panelModel)) { const o = document.createElement('option'); o.value = form.panelModel; o.textContent = imp.moduleName || 'Module from the hand-off package'; sel.appendChild(o); }
      setFormState(form);
      /* the module size comes from the package, not from the catalogue entry of the same name */
      ['panelWattage', 'panelLength', 'panelWidth'].forEach(k => { if (form[k] != null && $(k)) $(k).value = form[k]; });
      layoutState = imp.layout.map(row => ({ rowId: newRowId(), sections: row.map(t => ({ id: newSecId(), type: t })) }));
      renumberSections();
      try { localStorage.setItem(CARRY_KEY, JSON.stringify({ project: form.projectName || '', packageId: imp.packageId, projectId: imp.projectId, moduleOrigin: imp.moduleOrigin, electrical: imp.electrical, extensions: imp.extensions, pricing: imp.pricing, procurement: imp.procurement, construction: imp.construction })); } catch (e) { /* the project still opens */ }
      renderCanvas(); recalcAll();
      const head = '<strong>Opened ' + escH(imp.package.project.name) + '</strong> from ' + (imp.producer === 'SolarMason' ? 'Solar Mason' : 'the SEMS tool') + (imp.exact ? ', exactly as it was saved.' : ': a new structural project started from the electrical design. Check the layout, the site values and the foundation.');
      say(head + (imp.notes.length ? '<ul>' + imp.notes.map(n => '<li>' + escH(n) + '</li>').join('') + '</ul>' : ''));
      note('Opened the hand-off package.');
    } catch (e) { say('<strong>The package is valid but could not be loaded into the form.</strong><pre>' + escH(e.message || e) + '</pre>', true); return null; }
    return imp;
  }
  /* The inverter catalog's identity copy (IDs, families, model names), so an inverter in a package is checked to be the
     same entity here as in Solar Mason. Identity only: this page sizes and checks nothing electrical. Loaded once, when
     first needed; a package still opens if the file cannot be had, with a note that says the check was not made. */
  let invCat = null;
  function inverterCatalog() {
    if (invCat) return invCat;
    invCat = (async () => { try { if (!window.SEMSHandoff || !SEMSHandoff.setInverterCatalog || typeof fetch !== 'function') return false;
      const res = await fetch((window.SEMS_HANDOFF && window.SEMS_HANDOFF.inverterIndexUrl) || 'data/inverter-index.json', { cache: 'no-cache' }); if (!res.ok) return false;
      return !!SEMSHandoff.setInverterCatalog(await res.json()).ok; } catch (e) { return false; } })();
    return invCat;
  }
  function importFile(e) { const f = e.target.files && e.target.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { inverterCatalog().then(() => { importText(String(rd.result)); e.target.value = ''; }); }; rd.onerror = () => say('<strong>The file could not be read.</strong>', true); rd.readAsText(f); }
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
    const hf = $('handoffFile'); if (hf) hf.addEventListener('change', importFile);
    [['btnSheetPrint', print], ['btnSheetOne', downloadOne], ['btnSheetAll', downloadAll], ['btnHandoff', handoff], ['btnHandoffImport', () => { const f = $('handoffFile'); if (f) f.click(); }]].forEach(([id, fn]) => { const b = $(id); if (b) b.addEventListener('click', fn); });
  });
  window.SEMSSheetsUI = { render: render, print: print, current: () => sheets, select: i => { active = i; show(); }, handoff: handoff, importText: importText, inverterCatalog: inverterCatalog, model: () => model };
})();
