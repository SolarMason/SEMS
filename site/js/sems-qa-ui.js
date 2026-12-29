/* SEMS plan set quality control · configurator side.
   The guide at the top of the page (five steps, what to do next, one-click fixes), issuing a set with a revision
   letter, the PDF, and the hand-off to Plan Check. The checks themselves are in js/sems-qa.js. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), ISSUE_KEY = 'sems_issues_v2', HANDOFF_KEY = 'sems_plancheck_handoff';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const note = msg => { if (typeof toast === 'function') toast(msg, 3200); };
  let result = null, drawing = null, drawTimer = null, drawFor = '', showAll = false, busy = false;

  function css() {
    if ($('qaCss')) return;
    const st = document.createElement('style'); st.id = 'qaCss';
    st.textContent = [
      '#card-guide .cfg-card-body{padding-top:14px}',
      '.qa-steps{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px;padding:0;list-style:none}',
      '.qa-step{flex:1 1 120px;min-width:0;border:1px solid rgba(27,58,92,.18);border-radius:10px;background:#fff;padding:8px 10px;font:inherit;text-align:left;cursor:pointer;display:flex;gap:8px;align-items:center;min-height:44px;color:#1B3A5C}',
      '.qa-step b{font-size:.82rem;display:block;line-height:1.2}.qa-step span{font-size:.72rem;color:#4A5568;display:block;line-height:1.2}',
      '.qa-dot{flex:0 0 22px;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font-size:.72rem;font-weight:800;color:#fff;background:#9AA5B1}',
      '.qa-step .qa-dot{color:#fff;font-size:.72rem;display:grid}',
      '.qa-step.ok .qa-dot{background:#16803C}.qa-step.note .qa-dot{background:#16803C}.qa-step.stop .qa-dot{background:#B42318}',
      '.qa-step.stop{border-color:#F3B8B2;background:#FFF8F7}',
      '.qa-step.now{border-color:#1B5FA8;box-shadow:0 0 0 2px rgba(27,95,168,.15)}.qa-step.now .qa-dot{background:#1B5FA8}',
      '.qa-next.todo{background:#F2F7FD;border:1px solid #BCD4EE}',
      '.qa-list li.todo{background:#F7F9FB}.qa-list li.todo .qa-dot{background:#9AA5B1}',
      '.qa-next{border-radius:10px;padding:12px 14px;display:flex;gap:12px;align-items:center;flex-wrap:wrap}',
      '.qa-next.go{background:#FFF8F7;border:1px solid #F3B8B2}.qa-next.done{background:#ECFDF3;border:1px solid #ABEFC6}',
      '.qa-next .qa-txt{flex:1 1 260px;min-width:0}.qa-next strong{display:block;color:#1B3A5C;font-size:.95rem}.qa-next small{display:block;color:#4A5568;font-size:.82rem;margin-top:2px;overflow-wrap:anywhere}',
      '.qa-acts{display:flex;gap:8px;flex-wrap:wrap}',
      '.qa-list{list-style:none;margin:12px 0 0;padding:0;display:grid;gap:6px}',
      '.qa-list li{display:flex;gap:10px;align-items:flex-start;font-size:.84rem;padding:8px 10px;border-radius:8px;background:#F7F9FB}',
      '.qa-list li.stop{background:#FFF8F7}.qa-list .qa-dot{flex:0 0 18px;width:18px;height:18px;font-size:.62rem;margin-top:1px}',
      '.qa-list li.ok .qa-dot{background:#16803C}.qa-list li.stop .qa-dot{background:#B42318}.qa-list li.note .qa-dot{background:#B7791F}',
      '.qa-list .qa-b{flex:1 1 auto;min-width:0}.qa-list b{color:#1B3A5C}.qa-list small{display:block;color:#4A5568;overflow-wrap:anywhere}',
      '.qa-list button{flex:0 0 auto}',
      '.qa-more{background:none;border:0;color:#1B5FA8;font:inherit;font-size:.82rem;font-weight:600;cursor:pointer;padding:8px 0 0;min-height:40px}',
      '.qa-issue{margin-top:14px;border-top:1px solid rgba(27,58,92,.12);padding-top:14px}',
      '.qa-issue h3{margin:0 0 4px;font-size:.95rem;color:#1B3A5C}',
      '.qa-issue p{margin:0 0 10px;font-size:.84rem;color:#4A5568}',
      '.qa-issue-row{display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end}',
      '.qa-issue-row label{flex:1 1 280px;min-width:0;font-size:.78rem;font-weight:600;color:#1B3A5C;display:block}',
      '.qa-issue-row input{width:100%;margin-top:4px;padding:10px;border:1px solid rgba(27,58,92,.25);border-radius:8px;font:inherit;font-size:.9rem;box-sizing:border-box}',
      '.qa-hist{width:100%;border-collapse:collapse;margin-top:12px;font-size:.82rem}.qa-hist th,.qa-hist td{text-align:left;padding:7px 8px;border-bottom:1px solid rgba(27,58,92,.1);vertical-align:top}',
      '.qa-hist td:last-child{text-align:right;white-space:nowrap}.qa-hist-wrap{overflow-x:auto}',
      '.sh-size{padding:9px 10px;border:1px solid rgba(27,58,92,.25);border-radius:8px;font:inherit;font-size:.82rem;background:#fff;min-height:40px}',
      'details.sh-more{margin-top:10px}details.sh-more summary{cursor:pointer;font-size:.82rem;font-weight:600;color:#1B5FA8;min-height:36px;display:flex;align-items:center}',
      'details.eng-more{margin:14px 0 4px;border:1px solid rgba(27,58,92,.14);border-radius:10px;padding:0 14px;background:#FAFBFC}',
      'details.eng-more summary{cursor:pointer;font-weight:700;color:#1B3A5C;font-size:.88rem;min-height:48px;display:flex;align-items:center;gap:8px}',
      'details.eng-more summary small{font-weight:400;color:#4A5568}details.eng-more[open]{padding-bottom:14px}',
      '#card-guide .btn,#card-sheets .sh-actions .btn,.qa-issue .btn{min-height:40px;padding:9px 16px;font-size:.84rem}',
      '@media(max-width:640px){.qa-step{flex:1 1 44%}.qa-next .qa-acts,.qa-next .qa-acts .btn{width:100%}}',
      '.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}',
      '.qa-flash{outline:3px solid #F5A524;outline-offset:4px;border-radius:8px;transition:outline-color .3s}',
      '@media print{#card-guide{display:none!important}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ───────── issues ───────── */
  /* Issue history is kept in this browser, one list per project name, for the 12 projects used most recently. */
  const projKey = () => ((($('projectName') || {}).value || '').trim().toLowerCase().slice(0, 80)) || '(unnamed)';
  function store() { try { const o = JSON.parse(localStorage.getItem(ISSUE_KEY) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } }
  function issues() { const e = store()[projKey()], a = e && Array.isArray(e.list) ? e.list : []; return a.filter(r => r && typeof r.rev === 'string' && typeof r.code === 'string'); }
  function saveIssues(a) {
    const o = store(), k = projKey(); if (a.length) o[k] = { at: Date.now(), list: a.slice(-26) }; else delete o[k];
    Object.keys(o).sort((x, y) => (o[y].at || 0) - (o[x].at || 0)).slice(12).forEach(x => delete o[x]);
    try { localStorage.setItem(ISSUE_KEY, JSON.stringify(o)); return true; } catch (e) { return false; }
  }
  /* the design as a short code, without the fields that do not change the drawings' content (the date) */
  const code = () => { try { return window.SEMSQuote && SEMSQuote.designCode ? SEMSQuote.designCode() : ''; } catch (e) { return ''; } };
  /* called by the sheets module while it collects the model */
  function issueFor(model) { try { return SEMSQA.issueState(issues(), code(), SEMSQA.snapshot(model)); } catch (e) { return null; } }

  /* ───────── drawing check: overlapping or cut-off text, bad numbers ───────── */
  function checkDrawings(sheets) {
    const problems = [], host = document.createElement('div'); host.style.cssText = 'position:fixed;left:0;top:0;width:1632px;height:1056px;opacity:0;pointer-events:none;z-index:-1'; document.body.appendChild(host);
    try {
      sheets.forEach(sh => {
        host.innerHTML = sh.svg; const svg = host.querySelector('svg'); if (!svg) return;
        if (/NaN|undefined|Infinity/.test(svg.textContent)) problems.push(sh.id + ' shows a bad number');
        const t = [...svg.querySelectorAll('text')].filter(x => x.textContent.trim()).map(x => x.getBoundingClientRect()), TB = 1632 - 24 - 252; let over = 0, off = 0;
        t.forEach(r => { if (r.left < 23 || r.top < 23 || r.bottom > 1033 || r.right > 1609 || (r.left < TB - 1 && r.right > TB + 1)) off++; });
        for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) { const a = t[i], b = t[j]; if (b.left > a.right || a.left > b.right) continue; if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 3 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4) over++; }
        if (over) problems.push(sh.id + ' has ' + over + ' overlapping label' + (over === 1 ? '' : 's'));
        if (off) problems.push(sh.id + ' has text outside its area');
      });
    } finally { host.remove(); }
    return { sheets: sheets.length, problems: problems };
  }
  function scheduleDrawingCheck() {
    clearTimeout(drawTimer);
    drawTimer = setTimeout(() => {
      const sheets = window.SEMSSheetsUI ? SEMSSheetsUI.current() : []; if (!sheets.length) { drawing = null; return; }
      const sig = code() + '|' + sheets.length; if (sig === drawFor && drawing) return;
      try { drawing = checkDrawings(sheets); drawFor = sig; } catch (e) { drawing = null; }
      render();
    }, 900);
  }

  /* ───────── the guide ───────── */
  function model() { const m = window.SEMSSheetsUI ? SEMSSheetsUI.model() : null; return m ? Object.assign({}, m, { drawing: drawing && drawFor === code() + '|' + SEMSSheetsUI.current().length ? drawing : null }) : null; }
  function current() {
    let m = model();
    if (!m) { /* nothing laid out yet: still show the project step */
      const v = id => ($(id) ? $(id).value : '');
      m = { project: { name: v('projectName'), site: v('siteName'), address: v('siteAddress'), by: v('preparedBy') }, state: {}, plan: null, struct: null, calc: {} };
    }
    return SEMSQA.check(m);
  }
  function goTo(id) {
    const el = $(id); if (!el) return;
    const d = el.closest('details'); if (d && !d.open) d.open = true;
    const target = el.closest('.fi') || el;
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) setTimeout(() => { try { el.focus({ preventScroll: true }); } catch (e) {} }, 350);
    target.classList.add('qa-flash'); setTimeout(() => target.classList.remove('qa-flash'), 1600);
  }
  const STEP_CARD = { project: 'card-project', layout: 'card-builder', site: 'card-site', foundation: 'card-struct', set: 'card-sheets' };
  function applyFix(fix) {
    if (!fix) return;
    const set = (id, v) => { const e = $(id); if (!e) return false; e.value = v; if (e.tagName === 'SELECT' && e.value !== v) return false; if (id === 'foundationType' && $('stFoundation')) $('stFoundation').value = v; if (id === 'postType' && $('stPost')) $('stPost').value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return true; };
    let ok = true;
    Object.keys(fix.fields || {}).forEach(k => { ok = set(k, fix.fields[k]) && ok; });
    try { if (typeof recalcAll === 'function') recalcAll(); } catch (e) {}
    note(ok ? 'Done: ' + fix.label.charAt(0).toLowerCase() + fix.label.slice(1) + '.' : 'That change could not be made here. Use the field instead.');
  }
  function render() {
    const box = $('qaGuide'); if (!box || !window.SEMSQA) return;
    css();
    try { result = current(); } catch (e) { console.warn('Checks:', e); box.innerHTML = '<p class="hint">The checks could not run: ' + esc(e.message || e) + '</p>'; return; }
    const r = result, firstOpen = r.steps.findIndex(s => s.state === 'stop');
    /* red is kept for something that fails a check; a step that is simply not filled in yet is shown as "next" */
    let h = '<ol class="qa-steps">' + r.steps.map((s, i) => { const cls = s.state === 'stop' ? (s.todo ? (i === firstOpen ? 'now' : 'wait') : 'stop') : (s.id === 'set' && firstOpen >= 0 ? 'wait' : s.state), mark = cls === 'ok' || cls === 'note' ? '&#10003;' : cls === 'stop' ? '!' : (i + 1), sub = cls === 'stop' ? s.stops + ' to sort out' : cls === 'now' ? 'next' : cls === 'wait' ? 'to do' : 'done';
      return '<li style="display:contents"><button type="button" class="qa-step ' + cls + '" data-step="' + s.id + '" aria-label="Step ' + (i + 1) + ', ' + esc(s.label) + ': ' + sub + '"><span class="qa-dot">' + mark + '</span><span><b>' + esc(s.label) + '</b><span>' + sub + '</span></span></button></li>'; }).join('') + '</ol>';
    if (r.next) {
      const x = r.next;
      h += '<div class="qa-next ' + (x.todo ? 'todo' : 'go') + '"><div class="qa-txt"><strong>' + (x.todo ? 'Next: ' : '') + esc(x.title) + '</strong><small>' + esc(x.detail) + '</small></div><div class="qa-acts">' +
        (x.fix ? '<button type="button" class="btn btn-pri btn-sm" data-fix="' + esc(x.id) + '">' + esc(x.fix.label) + '</button>' : '') + (x.go ? '<button type="button" class="btn ' + (x.fix ? 'btn-out' : 'btn-pri') + ' btn-sm" data-go="' + esc(x.go) + '">Show me</button>' : '') + '</div></div>';
    } else {
      h += '<div class="qa-next done"><div class="qa-txt"><strong>' + esc(r.status) + '</strong><small>' + (r.stamp === 'PRELIMINARY' ? 'The set will be marked PRELIMINARY until an engineer has checked the code values. That is the normal first issue.' : 'Every code value has been checked. The set goes to the engineer of record for seal.') + '</small></div>' +
        '<div class="qa-acts"><button type="button" class="btn btn-pri btn-sm" data-go="card-sheets">Go to the plan set</button></div></div>';
    }
    const rest = r.items.filter(x => showAll || (x.level === 'stop' && !x.todo && x !== r.next));
    const tag = { ok: '&#10003;', stop: '!', note: 'i' };
    if (rest.length) h += '<ul class="qa-list">' + rest.map(x => '<li class="' + x.level + (x.todo ? ' todo' : '') + '"><span class="qa-dot">' + tag[x.level] + '</span><span class="qa-b"><b>' + esc(x.title) + '</b><small>' + esc(x.detail) + '</small></span>' +
      (x.level !== 'ok' && x.fix ? '<button type="button" class="btn btn-pri btn-sm" data-fix="' + esc(x.id) + '">' + esc(x.fix.label) + '</button>' : x.level !== 'ok' && x.go ? '<button type="button" class="btn btn-out btn-sm" data-go="' + esc(x.go) + '">Show me</button>' : '') + '</li>').join('') + '</ul>';
    h += '<button type="button" class="qa-more" id="qaMore" aria-expanded="' + showAll + '">' + (showAll ? 'Hide the full checklist' : 'Show the full checklist (' + r.items.filter(x => x.level === 'ok').length + ' done, ' + r.notes.length + ' note' + (r.notes.length === 1 ? '' : 's') + ')') + '</button>';
    box.innerHTML = h;
    renderIssue();
  }

  /* ───────── issue panel, in the sheets card ───────── */
  function renderIssue() {
    const box = $('qaIssue'); if (!box || !result) return;
    const hist = issues(), m = model(), st = m ? issueFor(m) : null, rev = SEMSQA.nextRev(hist), last = hist[hist.length - 1];
    let h = '<h3>Issue this set</h3>';
    if (!m) h += '<p>Lay out the array first. Then the set can be issued with a revision letter.</p>';
    else if (!result.ready) h += '<p><strong>' + esc(result.status) + '.</strong> The guide at the top of the page shows each one. You can still download a working copy above.</p><button type="button" class="btn btn-out btn-sm" data-go="card-guide">Show me what is left</button>';
    else if (st.superseded) h += '<p>You are looking at <strong>Rev ' + esc(st.open.rev) + '</strong> as issued on ' + esc(st.open.date) + '. The latest issue is Rev ' + esc(last.rev) + '. Download it above, change the design to start Rev ' + esc(rev) + ', or go back to the latest.</p><button type="button" class="btn btn-out btn-sm" data-reopen="' + esc(last.rev) + '">Back to Rev ' + esc(last.rev) + '</button>';
    else if (last && !st.dirty) h += '<p>Rev ' + esc(last.rev) + ' was issued on ' + esc(last.date) + ' and nothing has changed since. Download it again above, or change the design to issue Rev ' + esc(rev) + '.</p>';
    else {
      const sug = last ? (st.changes.length ? st.changes.slice(0, 3).join('; ') : 'Revised') : (result.stamp === 'PRELIMINARY' ? 'Issued for engineer review' : 'Issued for review and seal');
      h += '<p>' + (last ? 'The design has changed since Rev ' + esc(last.rev) + '. ' : '') + 'Issuing gives the set revision letter <strong>' + esc(rev) + '</strong>, records it on every sheet, and downloads the PDF. You can reopen any issue later.</p>' +
        '<div class="qa-issue-row"><label for="qaDesc">What is this issue for?<input id="qaDesc" maxlength="90" value="' + esc(sug) + '"></label><button type="button" class="btn btn-pri btn-sm" id="qaIssueBtn">Issue Rev ' + esc(rev) + ' and download the PDF</button></div>';
    }
    if (hist.length) h += '<div class="qa-hist-wrap"><table class="qa-hist"><thead><tr><th>Rev</th><th>Date</th><th>Description</th><th></th></tr></thead><tbody>' + hist.slice().reverse().map(r => '<tr><td><b>' + esc(r.rev) + '</b></td><td>' + esc(r.date) + '</td><td>' + esc(r.desc) + (r.snap ? '<br><small style="color:#4A5568">' + esc(r.snap.kw + ' kW · ' + r.snap.foundation + ' · ' + r.snap.stamp) + '</small>' : '') + '</td><td><button type="button" class="btn btn-out btn-sm" data-reopen="' + esc(r.rev) + '">Reopen</button></td></tr>').join('') + '</tbody></table></div>' +
      '<button type="button" class="qa-more" id="qaForget">Start a new issue history for this project</button>';
    box.innerHTML = h;
  }
  async function issue() {
    if (busy) return; const m = model(); if (!m || !result || !result.ready) return;
    const hist = issues(), rev = SEMSQA.nextRev(hist), desc = (($('qaDesc') || {}).value || '').trim() || 'Issued';
    /* check the drawings now, so nothing goes out with a fault on it */
    try { drawing = checkDrawings(SEMSSheetsUI.current()); drawFor = code() + '|' + SEMSSheetsUI.current().length; } catch (e) { drawing = null; }
    if (drawing && drawing.problems.length) { render(); note('A sheet has a drawing fault. See the guide at the top.'); goTo('card-guide'); return; }
    const today = new Date(), date = today.getFullYear() + '-' + ('0' + (today.getMonth() + 1)).slice(-2) + '-' + ('0' + today.getDate()).slice(-2);
    hist.push({ rev: rev, date: date, desc: desc.slice(0, 90), code: code(), snap: SEMSQA.snapshot(m) });
    if (!saveIssues(hist)) { note('This browser would not store the issue. Check that storage is allowed, then try again.'); return; }
    try { if (typeof recalcAll === 'function') recalcAll(); } catch (e) {}
    note('Rev ' + rev + ' issued.');
    await downloadPdf();
  }
  function reopen(rev) {
    const r = issues().find(x => x.rev === rev); if (!r) return;
    if (code() !== r.code && !confirm('Reopen Rev ' + rev + ' as it was issued on ' + r.date + '?\n\nThe design on screen now will be replaced.')) return;
    if (window.SEMSQuote && SEMSQuote.applyDesign(r.code)) { note('Rev ' + rev + ' is open.'); goTo('card-sheets'); } else note('That issue could not be reopened.');
  }
  function forget() {
    if (!confirm('Start a new issue history for this project?\n\nThe list of issues is cleared and the next issue is Rev A. PDFs you already downloaded are not affected.')) return;
    saveIssues([]);
    try { if (typeof recalcAll === 'function') recalcAll(); } catch (e) {}
    note('Issue history cleared.');
  }

  /* ───────── PDF ───────── */
  function measurer() {
    const cv = document.createElement('canvas').getContext('2d'); if (!cv) return null;
    return (t, size, bold) => { cv.font = (bold ? '700 ' : '') + size + 'px Helvetica, Arial, sans-serif'; return cv.measureText(t).width; };
  }
  async function deflate(bytes) {
    const cs = new CompressionStream('deflate'), w = cs.writable.getWriter(); w.write(bytes); w.close();
    return new Uint8Array(await new Response(cs.readable).arrayBuffer());
  }
  const paper = () => (($('sheetSize') || {}).value === '17' ? [17, 11] : [34, 22]);
  const fileStem = () => { const m = model(), name = m && m.project && m.project.name ? m.project.name : 'SEMS project', st = m && m.issue && m.issue.open ? '-Rev' + m.issue.open.rev : ''; return (String(name).replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'SEMS-project') + '-plan-set' + st; };
  async function pdfBytes() {
    const sheets = window.SEMSSheetsUI ? SEMSSheetsUI.current() : []; if (!sheets.length) return null;
    return SEMSPdf.build(sheets, { size: paper(), title: fileStem(), measure: measurer(), deflate: typeof CompressionStream === 'function' ? deflate : null });
  }
  async function downloadPdf() {
    if (busy) return; busy = true;
    try {
      const bytes = await pdfBytes(); if (!bytes) { note('Add at least one section first.'); return; }
      const u = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })), a = document.createElement('a');
      a.href = u; a.download = fileStem() + '.pdf'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
      note('Saved ' + a.download + ' (' + SEMSSheetsUI.current().length + ' sheets, ' + paper().join(' × ') + ' in).');
    } catch (e) { console.warn('PDF:', e); note('The PDF could not be made. Use Print instead.'); }
    finally { busy = false; }
  }
  /* hand the set to the Plan Check page for measuring and redlines */
  async function toPlanCheck() {
    if (busy) return; busy = true;
    try {
      const bytes = await pdfBytes(); if (!bytes) { note('Add at least one section first.'); return; }
      let bin = ''; for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
      try { localStorage.setItem(HANDOFF_KEY, JSON.stringify({ name: fileStem() + '.pdf', at: Date.now(), b64: btoa(bin) })); }
      catch (e) { note('The set is too large to pass across. Download the PDF and open it in Plan Check.'); return; }
      const w = window.open('plan-check.html#from=configurator', '_blank');
      if (!w) { try { localStorage.removeItem(HANDOFF_KEY); } catch (e) {} note('The browser blocked the new tab. Allow pop-ups for this site and press the button again, or download the PDF and open it in Plan Check.'); }
    } catch (e) { console.warn('Plan Check:', e); note('The set could not be passed to Plan Check. Download the PDF and open it there.'); }
    finally { busy = false; }
  }

  /* ───────── start-up ───────── */
  function tidyInputs() {
    /* optional engineer inputs go under one fold, so the first screen asks only what is needed */
    const first = $('concretePcf'); if (!first || $('engMore')) return;
    const grid = first.closest('.fg'); if (!grid) return;
    const ids = ['moduleWeight', 'pierProjection', 'concretePsi', 'concretePcf', 'frictionCoeff', 'stabilityFS', 'railSx', 'railFb', 'pivotBoltDia', 'pivotBoltGrade', 'braceAllow'];
    const d = document.createElement('details'); d.className = 'eng-more'; d.id = 'engMore';
    d.innerHTML = '<summary>More engineer inputs <small>(optional: concrete, rail, bolt and brace data)</small></summary><div class="fg"></div>';
    const inner = d.querySelector('.fg');
    ids.forEach(id => { const e = $(id), fi = e && e.closest('.fi'); if (fi && fi.parentNode === grid) inner.appendChild(fi); });
    if (inner.children.length) grid.parentNode.insertBefore(d, grid.nextSibling);
  }
  document.addEventListener('DOMContentLoaded', () => {
    css(); tidyInputs();
    document.addEventListener('click', e => {
      const t = e.target.closest('[data-go],[data-fix],[data-step],[data-reopen],#qaMore,#qaIssueBtn,#qaForget,#btnSheetPdf,#btnPlanCheck'); if (!t) return;
      if (t.id === 'qaMore') { showAll = !showAll; render(); return; }
      if (t.id === 'qaIssueBtn') { issue(); return; }
      if (t.id === 'qaForget') { forget(); return; }
      if (t.id === 'btnSheetPdf') { downloadPdf(); return; }
      if (t.id === 'btnPlanCheck') { toPlanCheck(); return; }
      if (t.dataset.reopen) { reopen(t.dataset.reopen); return; }
      if (t.dataset.fix && result) { const x = result.items.find(i => i.id === t.dataset.fix); if (x) applyFix(x.fix); return; }
      if (t.dataset.step) { const s = result && result.items.find(i => i.step === t.dataset.step && i.level === 'stop'); goTo(s && s.go ? s.go : STEP_CARD[t.dataset.step]); return; }
      if (t.dataset.go) goTo(t.dataset.go);
    });
    ['projectName', 'siteAddress', 'siteName', 'preparedBy'].forEach(id => { const e = $(id); if (e) e.addEventListener('input', () => { clearTimeout(e._qa); e._qa = setTimeout(() => { if (id === 'projectName' && typeof recalcAll === 'function') { try { recalcAll(); return; } catch (x) {} } render(); }, 300); }); });
    render();
  });
  window.SEMSQAUI = { render: () => { render(); scheduleDrawingCheck(); }, issueFor: issueFor, current: () => result, checkDrawings: checkDrawings, downloadPdf: downloadPdf, pdfBytes: pdfBytes, issues: issues };
})();
