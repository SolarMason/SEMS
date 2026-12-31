/* ══════════════════════════════════════════════════════════════════════
   SEMS ARRAY CONFIGURATOR — QUOTE REQUEST, SHARE LINK, PRINTABLE SUMMARY
   Loaded after the configurator's own scripts. Uses the page's globals:
   getFormState / setFormState / APP_DEFAULTS / SITE_DEFAULTS / layoutState,
   and the last results the page stored on window (_calc, _state, _bomLines, _loads).
   (c) Sustainable Energy Management Systems, LLC
   ══════════════════════════════════════════════════════════════════════ */

/* Where quote requests go.
   endpoint: URL of a form service that accepts a JSON POST. Leave '' to use the SEMS price service
             (js/sems-prices-config.js), which keeps requests for the admin page; with neither, email only.
   email:    address the visitor's email app is opened to when there is no endpoint,
             or when the endpoint cannot be reached. */
const SEMS_QUOTE = {
  endpoint: '',
  email: 'info@semsolarequip.com'
};

(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (n, d) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
  const say = msg => { if (typeof toast === 'function') toast(msg, 3500); };

  /* Optional analytics hook: reports to whichever tool the site has loaded, if any. */
  function track(name, props) {
    try {
      if (typeof window.plausible === 'function') window.plausible(name, { props: props || {} });
      if (typeof window.gtag === 'function') window.gtag('event', name, props || {});
    } catch (e) { /* analytics must never break the page */ }
  }
  window.semsTrack = track;

  /* ══════════ SHARE LINK ══════════
     The whole design travels in the link itself (nothing is uploaded):
     #d=<base64url of {v, f: changed form fields, s: changed site fields, l: layout}>
     Layout: rows separated by ';', each row a list of "<type>x<count>" runs,
     identical consecutive rows collapsed as "<row>*<count>". */
  function encodeLayout(layout) {
    const rows = (layout || []).map(r => {
      const runs = [];
      (r.sections || []).forEach(s => {
        const last = runs[runs.length - 1];
        if (last && last.t === s.type) last.n++; else runs.push({ t: s.type, n: 1 });
      });
      return runs.map(x => x.t + 'x' + x.n).join(',');
    }).filter(Boolean);
    const out = [];
    rows.forEach(r => {
      const last = out[out.length - 1];
      if (last && last.r === r) last.n++; else out.push({ r: r, n: 1 });
    });
    return out.map(x => x.n > 1 ? x.r + '*' + x.n : x.r).join(';');
  }
  function decodeLayout(str) {
    const rows = [];
    let total = 0;
    String(str || '').split(';').forEach(part => {
      if (!part) return;
      const m = part.split('*');
      const repeat = Math.min(500, Math.max(1, parseInt(m[1], 10) || 1));
      const types = [];
      m[0].split(',').forEach(run => {
        const mm = /^(8|10)x(\d{1,3})$/.exec(run.trim());
        if (!mm) return;
        for (let i = 0; i < parseInt(mm[2], 10) && types.length < 10; i++) types.push(mm[1]);
      });
      if (!types.length) return;
      for (let k = 0; k < repeat && total < 5000; k++) { rows.push(types.slice()); total += types.length; }
    });
    return rows;
  }
  const b64uEncode = str => btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const b64uDecode = str => decodeURIComponent(escape(atob(String(str).replace(/-/g, '+').replace(/_/g, '/'))));

  function designCode() {
    const st = getFormState();
    const f = {}, s = {};
    Object.keys(APP_DEFAULTS).forEach(k => { if (k !== 'projectDate' && st[k] !== undefined && String(st[k]) !== String(APP_DEFAULTS[k])) f[k] = st[k]; });
    const site = st.site || {};
    Object.keys(site).forEach(k => { if (!SITE_DEFAULTS || String(site[k]) !== String(SITE_DEFAULTS[k])) s[k] = site[k]; });
    return b64uEncode(JSON.stringify({ v: 1, f: f, s: s, l: encodeLayout(layoutState) }));
  }
  function shareUrl() { return location.origin + location.pathname + '#d=' + designCode(); }

  function applyDesign(code) {
    let d;
    try { d = JSON.parse(b64uDecode(code)); } catch (e) { return false; }
    if (!d || typeof d !== 'object') return false;
    const clean = v => (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') ? v : undefined;
    const form = Object.assign({}, APP_DEFAULTS);
    Object.keys(d.f || {}).forEach(k => { if (k in APP_DEFAULTS && clean(d.f[k]) !== undefined) form[k] = clean(d.f[k]); });
    const site = Object.assign({}, SITE_DEFAULTS || {});
    Object.keys(d.s || {}).forEach(k => { if (SITE_FIELD_IDS.indexOf(k) >= 0 && clean(d.s[k]) !== undefined) site[k] = clean(d.s[k]); });
    form.site = site;
    const custom = { w: form.panelWattage, l: form.panelLength, wd: form.panelWidth };
    setFormState(form);
    if (typeof syncPanelFields === 'function') syncPanelFields();
    /* syncPanelFields resets dimensions to the catalog panel; restore any hand-edited values. */
    if (d.f && ('panelWattage' in d.f)) $('panelWattage').value = custom.w;
    if (d.f && ('panelLength' in d.f)) $('panelLength').value = custom.l;
    if (d.f && ('panelWidth' in d.f)) $('panelWidth').value = custom.wd;
    const rows = decodeLayout(d.l);
    layoutState = rows.length ? rows.map(types => ({ rowId: newRowId(), sections: types.map(t => ({ id: newSecId(), type: t })) })) : [{ rowId: newRowId(), sections: [] }];
    renumberSections(); renderCanvas(); recalcAll();
    return true;
  }

  function openSharedDesignFromUrl() {
    const m = /[#&]d=([A-Za-z0-9_-]+)/.exec(location.hash || '');
    if (!m) return;
    const hasWork = typeof getAllSections === 'function' && getAllSections().length > 0;
    const go = () => {
      if (applyDesign(m[1])) { say('Shared design loaded'); track('share_link_opened'); }
      else say('That share link could not be read');
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { location.hash = ''; }
    };
    if (hasWork && designCode() !== m[1]) {
      if (confirm('Open the shared design from this link?\n\nIt will replace the design currently on this device.')) go();
      else { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }
    } else go();
  }

  function copyShareLink() {
    const url = shareUrl();
    const done = () => { say('Link copied \u2014 anyone who opens it sees this exact design'); track('share_link_copied'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done).catch(() => window.prompt('Copy this link:', url));
    } else window.prompt('Copy this link:', url);
    return url;
  }

  /* ══════════ WHAT WE KNOW ABOUT THE CURRENT DESIGN ══════════ */
  function snapshot() {
    if (typeof recalcAll === 'function') recalcAll();
    const st = window._state || getFormState(), c = window._calc, bom = window._bomLines || [], L = window._loads || {};
    if (!c) return null;
    const panel = PANELS.find(p => p.id === st.panelModel) || { manufacturer: 'Custom', model: 'module' };
    return { st: st, c: c, bom: bom, wind: L.wind, fnd: L.fnd, site: L.site, panel: panel };
  }
  function summaryRows(x) {
    const st = x.st, c = x.c;
    return [
      ['System size', num(c.totalDcKw, 1) + ' kW DC'],
      ['Modules', num(c.totalPanels) + ' \u00d7 ' + x.panel.manufacturer + ' ' + x.panel.model + ' (' + st.panelWattage + ' W)'],
      ['Racking', (c.count8 ? c.count8 + ' \u00d7 Avans 8.0' : '') + (c.count8 && c.count10 ? ', ' : '') + (c.count10 ? c.count10 + ' \u00d7 Avans 10.0' : '') + ' sections in ' + c.layoutRows + ' row' + (c.layoutRows === 1 ? '' : 's')],
      ['Posts', num(c.totals.posts) + ' W-Beam posts (shared between sections)'],
      ['Tilt / clearance', st.tiltAngle + '\u00b0 / ' + st.groundClearance + ' in'],
      ['Footprint', num(c.maxRowWidthFt, 0) + ' ft \u00d7 ' + num(c.totalDepthFt, 0) + ' ft (' + num(c.footprintSqFt) + ' sq ft)'],
      ['Foundation', ({ 'driven-pile': 'Driven pile (W-Beam)', 'ground-screw': 'Ground screw', 'ballast': 'Ballast block', 'concrete-pier': 'Concrete pier' })[st.foundationType] || st.foundationType]
    ];
  }
  function siteRows(x) {
    const s = x.site;
    if (!s) return [];
    return [
      ['Design wind speed', s.windSpeed + ' mph, exposure ' + s.exposureCat + ', risk category ' + s.riskCategory],
      ['Ground snow load', s.snowLoad + ' psf'],
      ['Soil class', s.soilClass + (x.fnd ? ' \u2014 ' + x.fnd.soil.desc : '')],
      ['Frost depth', s.frostDepth + ' in']
    ];
  }

  /* ══════════ PRINTABLE DESIGN SUMMARY (print dialog → "Save as PDF") ══════════ */
  function buildSheet(picture) {
    const x = snapshot();
    if (!x || !x.c.sectionCount) return null;
    const st = x.st;
    const logo = document.querySelector('.nav-logo img');
    const tr = rows => rows.map(r => '<tr><th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td></tr>').join('');
    let h = '<div class="qs-head">' + (logo ? '<img src="' + logo.src + '" alt="SEMS">' : '<strong>SEMS</strong>') +
      '<div><div class="qs-title">Array Design Summary</div><div class="qs-sub">Preliminary \u2014 for budgeting and quotation, not for construction</div></div></div>';
    h += '<table class="qs-kv">' + tr([
      ['Project', st.projectName], ['Customer', st.customerName], ['Site', [st.siteName, st.siteAddress].filter(Boolean).join(' \u2014 ')],
      ['Quote / job #', st.jobNumber], ['Prepared by', st.preparedBy], ['Date', st.projectDate]
    ].filter(r => r[1])) + '</table>';
    h += '<h3>System</h3><table class="qs-kv">' + tr(summaryRows(x)) + '</table>';
    if (picture && /^data:image\/png;base64,/.test(picture)) h += '<h3>3D view</h3><img class="qs-pic" alt="3D view of the array" src="' + picture + '">';
    if (window.SEMSSite && typeof SEMSSite.sheetHtml === 'function') { try { h += SEMSSite.sheetHtml(); } catch (e) { /* the summary still prints without the drawing */ } }
    if (x.site) h += '<h3>Site conditions entered</h3><table class="qs-kv">' + tr(siteRows(x)) + '</table>';
    if (x.wind && x.fnd) {
      h += '<h3>Loads per post (preliminary screening, ASD)</h3><table class="qs-kv">' + tr([
        ['Governing post', (x.wind.governingPost === 'interior' ? 'Shared post' : 'End post') + ', carrying ' + x.wind.tribArea + ' sq ft'],
        ['Uplift', num(x.fnd.netUplift) + ' lb'], ['Downward', num(x.fnd.totalDownward) + ' lb'],
        ['Lateral', num(x.wind.lateralForce) + ' lb'], ['Moment at grade', num(x.wind.overturningMoment) + ' ft\u00b7lb']
      ]) + '</table>';
      h += '<p class="qs-note">' + (x.fnd.screen.status === 'review'
        ? '<strong>Flagged for engineering review:</strong> ' + x.fnd.screen.reasons.map(esc).join(' ')
        : 'No flags in the preliminary screening.') +
        ' Final post length, embedment and foundation type must be set by a licensed engineer using site soil data.</p>';
    }
    const pt = window._bomPrices && window._bomPrices.any ? window._bomPrices : null, usd = v => v == null ? '' : SEMSPrices.money(v);
    h += '<h3>Bill of materials</h3><table class="qs-bom"><thead><tr><th>Item</th><th>Part #</th><th>Qty</th><th>Unit</th>' + (pt ? '<th class="qs-r">Unit price</th><th class="qs-r">Total</th>' : '') + '<th>Notes</th></tr></thead><tbody>';
    let cat = '';
    x.bom.forEach(l => {
      if (l.category !== cat) { cat = l.category; h += '<tr class="qs-cat"><td colspan="' + (pt ? 7 : 5) + '">' + esc(cat) + '</td></tr>'; }
      const status = (typeof bomStatus === 'function') ? bomStatus(l) : '';
      h += '<tr><td>' + esc(l.item) + '</td><td>' + esc(l.partNumber) + '</td><td class="qs-r">' + num(l.finalQty) + '</td><td>' + esc(l.unit) + '</td>' + (pt ? '<td class="qs-r">' + (l.unitPrice == null ? 'on request' : usd(l.unitPrice)) + '</td><td class="qs-r">' + usd(l.extPrice) + '</td>' : '') + '<td>' + esc(l.notes) + (status ? ' <em>[' + esc(status.toLowerCase()) + ']</em>' : '') + '</td></tr>';
    });
    if (pt) h += '<tr class="qs-cat"><td colspan="5">' + (pt.complete ? 'Total' : 'Partial total (' + pt.priced + ' of ' + pt.lines + ' lines priced)') + '</td><td class="qs-r">' + usd(pt.total) + '</td><td></td></tr>';
    h += '</tbody></table>';
    if (pt) h += '<p class="qs-note">Prices are in US dollars, before tax and freight, and are confirmed by SEMS on the formal quote.</p>';
    h += '<p class="qs-note">Lines marked [confirm \u2026] use a quantity or length that SEMS confirms at quotation; [part # pending] items have no published SEMS part number yet. ' + (Number(st.wasteFactor) > 0 ? 'Quantities include the ' + esc(st.wasteFactor) + '% waste factor where it applies.' : 'No waste factor is applied.') + '</p>';
    if (st.projectNotes) h += '<h3>Notes</h3><p class="qs-note">' + esc(st.projectNotes) + '</p>';
    h += '<p class="qs-foot">Open this exact design: ' + esc(shareUrl()) + '</p>';
    return h;
  }
  /* The 3D picture for the summary: taken quietly, and skipped if it cannot be made in a few seconds. */
  function picture3d() {
    if (!(window.SAAS && SAAS.viz3d && typeof SAAS.viz3d.capture === 'function')) return Promise.resolve(null);
    return Promise.race([SAAS.viz3d.capture().catch(() => null), new Promise(r => setTimeout(() => r(null), 8000))]);
  }
  let printing = false;
  function printSummary() {
    if (printing) return;
    const x = snapshot();
    if (!x || !x.c.sectionCount) { say('Add at least one section to the layout first'); return; }
    printing = true; say('Preparing the summary\u2026');
    picture3d().then(pic => {
      const html = buildSheet(pic);
      if (!html) { printing = false; say('Add at least one section to the layout first'); return; }
      $('quoteSheet').innerHTML = html;
      document.body.classList.add('printing-quote');
      const done = () => { document.body.classList.remove('printing-quote'); window.removeEventListener('afterprint', done); };
      window.addEventListener('afterprint', done);
      track('summary_printed');
      const img = $('quoteSheet').querySelector('.qs-pic');
      const go = () => { printing = false; window.print(); setTimeout(done, 1500); };
      if (img && !img.complete) { img.onload = img.onerror = () => setTimeout(go, 30); setTimeout(() => { if (printing) go(); }, 2500); } else setTimeout(go, 50);
    }).catch(() => { printing = false; say('The summary could not be prepared. Try again.'); });
  }

  /* ══════════ QUOTE REQUEST ══════════ */
  function requestText(x, contact, url) {
    const lines = [];
    lines.push('QUOTE REQUEST \u2014 SEMS Array Configurator', '');
    lines.push('Name: ' + contact.name, 'Company: ' + (contact.company || '-'), 'Email: ' + contact.email, 'Phone: ' + (contact.phone || '-'), 'Timeline: ' + (contact.timeline || '-'));
    if (contact.message) lines.push('', 'Message: ' + contact.message);
    lines.push('', 'Project: ' + (x.st.projectName || '-') + (x.st.siteAddress ? ' \u2014 ' + x.st.siteAddress : ''));
    summaryRows(x).forEach(r => lines.push(r[0] + ': ' + r[1]));
    siteRows(x).slice(0, 3).forEach(r => lines.push(r[0] + ': ' + r[1]));
    if (x.fnd && x.fnd.screen.status === 'review') lines.push('Screening: flagged for engineering review');
    lines.push('', 'Open the full design (layout, parts list, loads):', url);
    return lines.join('\n');
  }
  /* Where a request is posted: the address above, else the SEMS price service, else nowhere (email). */
  function quoteEndpoint() {
    if (SEMS_QUOTE.endpoint) return SEMS_QUOTE.endpoint;
    try { return (window.SEMSPrices && SEMSPrices.quoteEndpoint && SEMSPrices.quoteEndpoint()) || ''; } catch (e) { return ''; }
  }
  function foundationLine() {
    try { return window.SEMSStruct && window.SEMSStructUI && SEMSStructUI.current() ? SEMSStruct.foundationText(SEMSStructUI.current()) : ''; } catch (e) { return ''; }
  }
  function payload(x, contact, url) {
    return {
      foundation: foundationLine(),
      subject: 'Quote request \u2014 ' + (x.st.projectName || 'Array') + ' \u2014 ' + num(x.c.totalDcKw, 1) + ' kW DC',
      name: contact.name, company: contact.company, email: contact.email, phone: contact.phone, timeline: contact.timeline, message: contact.message,
      project: x.st.projectName, customer: x.st.customerName, site_address: x.st.siteAddress, job_number: x.st.jobNumber,
      system_kw_dc: +x.c.totalDcKw.toFixed(2), modules: x.c.totalPanels, sections: x.c.sectionCount, rows: x.c.layoutRows, posts: x.c.totals.posts,
      screening: x.fnd ? x.fnd.screen.status : '', design_link: url,
      summary: requestText(x, contact, url),
      list_price_total: window._bomPrices && window._bomPrices.any ? window._bomPrices.total : '', list_price_complete: !!(window._bomPrices && window._bomPrices.complete),
      bom: x.bom.map(l => ({ item: l.item, part_number: l.partNumber, qty: l.finalQty, unit: l.unit, unit_price: l.unitPrice == null ? '' : l.unitPrice, total: l.extPrice == null ? '' : l.extPrice, status: (typeof bomStatus === 'function') ? bomStatus(l) : '' }))
    };
  }

  function openQuote() {
    const x = snapshot();
    if (!x || !x.c.sectionCount) { say('Add at least one section to the layout first'); return; }
    const m = $('quoteModal');
    $('quoteRecap').innerHTML = '<strong>' + num(x.c.totalDcKw, 1) + ' kW DC</strong> \u00b7 ' + num(x.c.totalPanels) + ' modules \u00b7 ' + x.c.sectionCount + ' sections \u00b7 ' + num(x.c.totals.posts) + ' posts';
    $('quoteForm').style.display = ''; $('quoteDone').style.display = 'none'; $('quoteError').textContent = '';
    if (!$('qName').value && x.st.preparedBy) $('qName').value = x.st.preparedBy;
    if (!$('qCompany').value && x.st.customerName) $('qCompany').value = x.st.customerName;
    m.classList.add('show'); m.setAttribute('aria-hidden', 'false');
    setTimeout(() => $('qName').focus(), 30);
    track('quote_opened', { kw: Math.round(x.c.totalDcKw) });
  }
  function closeQuote() { const m = $('quoteModal'); m.classList.remove('show'); m.setAttribute('aria-hidden', 'true'); }

  function showDone(kind, url, text) {
    $('quoteForm').style.display = 'none';
    const d = $('quoteDone');
    d.style.display = '';
    if (kind === 'sent') {
      d.innerHTML = '<h3>Request sent</h3><p>SEMS has your design and contact details. Keep this link to reopen the exact design:</p>' +
        '<div class="q-link"><input id="qLinkOut" readonly value="' + esc(url) + '"><button type="button" class="btn btn-out" id="qCopyLink">Copy</button></div>' +
        '<div class="q-actions"><button type="button" class="btn btn-pri" id="qClose2">Done</button></div>';
    } else {
      d.innerHTML = '<h3>One more step: press Send in your email app</h3>' +
        '<p>Your email app should have opened with the request already written to <strong>' + esc(SEMS_QUOTE.email) + '</strong>. It is not sent until you press Send there.</p>' +
        '<p>If no email app opened, copy the request below and email it to ' + esc(SEMS_QUOTE.email) + '.</p>' +
        '<textarea id="qTextOut" readonly rows="8">' + esc(text) + '</textarea>' +
        '<div class="q-actions"><button type="button" class="btn btn-out" id="qCopyText">Copy request</button><button type="button" class="btn btn-pri" id="qClose2">Done</button></div>';
    }
    const c1 = $('qCopyLink'), c2 = $('qCopyText');
    if (c1) c1.onclick = () => { $('qLinkOut').select(); navigator.clipboard && navigator.clipboard.writeText(url).then(() => say('Link copied')).catch(() => say('Press Ctrl/Cmd+C to copy')); };
    if (c2) c2.onclick = () => { $('qTextOut').select(); navigator.clipboard && navigator.clipboard.writeText(text).then(() => say('Request copied')).catch(() => say('Press Ctrl/Cmd+C to copy')); };
    $('qClose2').onclick = closeQuote;
  }

  function submitQuote(ev) {
    ev.preventDefault();
    const contact = { name: $('qName').value.trim(), company: $('qCompany').value.trim(), email: $('qEmail').value.trim(), phone: $('qPhone').value.trim(), timeline: $('qTimeline').value, message: $('qMessage').value.trim() };
    const err = $('quoteError');
    if (!contact.name) { err.textContent = 'Please enter your name.'; $('qName').focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)) { err.textContent = 'Please enter a valid email address so SEMS can reply.'; $('qEmail').focus(); return; }
    err.textContent = '';
    const x = snapshot(), url = shareUrl(), text = requestText(x, contact, url);
    const viaEmail = () => {
      const subject = 'Quote request \u2014 ' + (x.st.projectName || 'Array') + ' \u2014 ' + num(x.c.totalDcKw, 1) + ' kW DC';
      location.href = 'mailto:' + SEMS_QUOTE.email + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text);
      showDone('email', url, text);
      track('quote_email_opened', { kw: Math.round(x.c.totalDcKw) });
    };
    const endpoint = quoteEndpoint();
    if (!endpoint) { viaEmail(); return; }
    const btn = $('qSend'); btn.disabled = true; btn.textContent = 'Sending\u2026';
    fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify(payload(x, contact, url)) })
      .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); showDone('sent', url, text); track('quote_sent', { kw: Math.round(x.c.totalDcKw) }); })
      .catch(() => { say('Could not reach the quote service \u2014 opening your email app instead'); viaEmail(); })
      .then(() => { btn.disabled = false; btn.textContent = 'Send request'; });
  }

  /* ══════════ UI ══════════ */
  function build() {
    const css = document.createElement('style');
    css.textContent = [
      '#card-quote .q-cta{display:flex;flex-wrap:wrap;align-items:center;gap:14px 24px;justify-content:space-between}',
      '#card-quote .q-cta p{margin:0;max-width:60ch;font-size:.9rem;line-height:1.5;color:#334155}',
      '#card-quote .q-btns{display:flex;flex-wrap:wrap;gap:10px}',
      '#card-quote .btn-quote{font-size:.95rem;padding:12px 22px}',
      '.q-modal{position:fixed;inset:0;z-index:100000;display:none;align-items:flex-start;justify-content:center;padding:5vh 16px;background:rgba(15,23,42,.55);overflow:auto}',
      '.q-modal.show{display:flex}',
      '.q-box{position:relative;width:100%;max-width:560px;background:#fff;border-radius:14px;padding:26px 26px 22px;box-shadow:0 24px 60px rgba(15,23,42,.35);font-family:inherit}',
      '.q-box h2{margin:0 0 4px;font-size:1.25rem;color:#1b3a5c}.q-box h3{margin:0 0 8px;font-size:1.1rem;color:#1b3a5c}',
      '.q-box p{font-size:.88rem;line-height:1.5;color:#334155;margin:0 0 12px}',
      '.q-x{position:absolute;top:12px;right:12px;width:36px;height:36px;border:0;border-radius:50%;background:#eef2f7;color:#1b3a5c;font-size:1.1rem;cursor:pointer}',
      '.q-x:hover{background:#dde5ee}',
      '.q-recap{margin:10px 0 16px;padding:10px 14px;border-radius:8px;background:#eef4fb;border:1px solid #c5d8ee;font-size:.86rem;color:#1b3a5c}',
      '.q-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}',
      '.q-grid .q-wide{grid-column:1/-1}',
      '.q-f label{display:block;font-size:.72rem;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#475569;margin-bottom:4px}',
      '.q-f input,.q-f select,.q-f textarea,.q-link input,#qTextOut{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #cbd5e1;border-radius:8px;font:inherit;font-size:.92rem;background:#fff;color:#0f172a}',
      '.q-f input:focus,.q-f select:focus,.q-f textarea:focus{outline:2px solid #2660a4;outline-offset:1px}',
      '.q-err{min-height:1.2em;margin:10px 0 0;font-size:.84rem;color:#b02a37}',
      '.q-actions{display:flex;justify-content:flex-end;gap:10px;margin-top:14px;flex-wrap:wrap}',
      '.q-small{font-size:.76rem;color:#64748b;margin:12px 0 0}',
      '.q-link{display:flex;gap:8px;margin-bottom:6px}',
      '#qTextOut{font-family:ui-monospace,Menlo,monospace;font-size:.76rem}',
      '@media (max-width:560px){.q-grid{grid-template-columns:1fr}.q-box{padding:22px 18px 18px}}',
      '#quoteSheet{display:none}',
      '@media print{',
      ' body.printing-quote>*:not(#quoteSheet){display:none!important}',
      ' body.printing-quote{background:#fff!important;padding:0!important;margin:0!important}',
      ' body.printing-quote #quoteSheet{display:block!important;font-family:Helvetica,Arial,sans-serif;color:#111;font-size:10pt;line-height:1.35}',
      ' #quoteSheet .qs-head{display:flex;align-items:center;gap:18px;border-bottom:2px solid #1b3a5c;padding-bottom:10px;margin-bottom:12px}',
      ' #quoteSheet .qs-head img{height:38px;width:auto}',
      ' #quoteSheet .qs-title{font-size:17pt;font-weight:700;color:#1b3a5c}',
      ' #quoteSheet .qs-sub{font-size:9pt;color:#555}',
      ' #quoteSheet h3{font-size:11pt;color:#1b3a5c;margin:14px 0 5px;border-bottom:1px solid #ccd6e2;padding-bottom:2px}',
      ' #quoteSheet table{width:100%;border-collapse:collapse}',
      ' #quoteSheet .qs-kv th{text-align:left;width:30%;font-weight:600;color:#444;padding:2px 8px 2px 0;vertical-align:top}',
      ' #quoteSheet .qs-kv td{padding:2px 0}',
      ' #quoteSheet .qs-bom th{text-align:left;font-size:8.5pt;text-transform:uppercase;border-bottom:1px solid #888;padding:3px 6px 3px 0}',
      ' #quoteSheet .qs-bom td{font-size:9pt;padding:2.5px 6px 2.5px 0;border-bottom:1px solid #e3e8ee;vertical-align:top}',
      ' #quoteSheet .qs-bom .qs-cat td{font-weight:700;background:#eef2f7;padding-left:4px}',
      ' #quoteSheet .qs-r{text-align:right;font-weight:700;white-space:nowrap}',
      ' #quoteSheet .qs-bom tr{page-break-inside:avoid}',
      ' #quoteSheet .qs-note{font-size:8.5pt;color:#444;margin:6px 0}',
      ' #quoteSheet .qs-pic{display:block;width:100%;max-width:6.4in;max-height:4in;object-fit:contain;margin:4px 0 8px;border:1px solid #ccd;border-radius:4px;break-inside:avoid}',
      ' #quoteSheet .qs-foot{font-size:7.5pt;color:#666;margin-top:14px;word-break:break-all}',
      '}'
    ].join('\n');
    document.head.appendChild(css);

    /* Call-to-action card, placed just above the export tools */
    const card = document.createElement('div');
    card.className = 'cfg-card no-print'; card.id = 'card-quote';
    card.innerHTML = '<div class="cfg-card-head"><h2><span class="ico ico-blue">&#9993;</span> Get a Quote for This Design</h2></div>' +
      '<div class="cfg-card-body"><div class="q-cta"><p>Send this design to SEMS for pricing and lead time. SEMS receives your layout, parts list and site conditions exactly as shown here.</p>' +
      '<div class="q-btns"><button type="button" class="btn btn-pri btn-quote" id="btnQuote">Request a quote</button>' +
      '<button type="button" class="btn btn-out" id="btnSummary">Print / save PDF summary</button>' +
      '<button type="button" class="btn btn-out" id="btnShare">Copy share link</button></div></div></div>';
    const exp = $('card-export');
    if (exp && exp.parentNode) exp.parentNode.insertBefore(card, exp); else document.body.appendChild(card);

    const modal = document.createElement('div');
    modal.className = 'q-modal'; modal.id = 'quoteModal';
    modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-labelledby', 'quoteTitle'); modal.setAttribute('aria-hidden', 'true');
    modal.innerHTML = '<div class="q-box"><button type="button" class="q-x" id="qClose" aria-label="Close">&#10005;</button>' +
      '<form id="quoteForm" novalidate><h2 id="quoteTitle">Request a quote</h2><p>Tell SEMS where to reply. Your design is attached automatically.</p>' +
      '<div class="q-recap" id="quoteRecap"></div><div class="q-grid">' +
      '<div class="q-f"><label for="qName">Your name *</label><input id="qName" autocomplete="name" required></div>' +
      '<div class="q-f"><label for="qCompany">Company</label><input id="qCompany" autocomplete="organization"></div>' +
      '<div class="q-f"><label for="qEmail">Email *</label><input id="qEmail" type="email" autocomplete="email" required></div>' +
      '<div class="q-f"><label for="qPhone">Phone</label><input id="qPhone" type="tel" autocomplete="tel"></div>' +
      '<div class="q-f q-wide"><label for="qTimeline">When do you need material?</label><select id="qTimeline"><option value="">Not sure yet</option><option>Within 30 days</option><option>1\u20133 months</option><option>3\u20136 months</option><option>6+ months</option><option>Budgeting only</option></select></div>' +
      '<div class="q-f q-wide"><label for="qMessage">Anything SEMS should know?</label><textarea id="qMessage" rows="3" placeholder="Delivery location, site constraints, questions\u2026"></textarea></div>' +
      '</div><p class="q-err" id="quoteError" role="alert"></p>' +
      '<div class="q-actions"><button type="button" class="btn btn-out" id="qCancel">Cancel</button><button type="submit" class="btn btn-pri" id="qSend">Send request</button></div>' +
      '<p class="q-small">Your details are used only to reply to this request.</p></form>' +
      '<div id="quoteDone" style="display:none"></div></div>';
    document.body.appendChild(modal);

    const sheet = document.createElement('div');
    sheet.id = 'quoteSheet';
    document.body.appendChild(sheet);

    $('btnQuote').onclick = openQuote;
    $('btnSummary').onclick = printSummary;
    $('btnShare').onclick = copyShareLink;
    $('qClose').onclick = closeQuote; $('qCancel').onclick = closeQuote;
    $('quoteForm').addEventListener('submit', submitQuote);
    $('quoteForm').addEventListener('input', () => { $('quoteError').textContent = ''; });
    modal.addEventListener('mousedown', e => { if (e.target === modal) closeQuote(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && modal.classList.contains('show')) { e.stopPropagation(); closeQuote(); } }, true);
  }

  function start() {
    build();
    /* Wait for the configurator and its add-on layers to finish starting up. */
    setTimeout(openSharedDesignFromUrl, 400);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  window.SEMSQuote = { open: openQuote, close: closeQuote, printSummary: printSummary, copyShareLink: copyShareLink, shareUrl: shareUrl, designCode: designCode, applyDesign: applyDesign, encodeLayout: encodeLayout, decodeLayout: decodeLayout };
})();
