/* SEMS plan set quality control. Pure (no page access):
     check(model)            → what is done, what must be fixed before a set is issued, what an engineer should look at
     snapshot(model) / diff  → the key values of a design, and what changed between two issues
     nextRev(history)        → A, B, C …
   `model` is the same object the sheets are built from (project, state, plan, struct, calc, bom, stockPostFt).
   Levels: 'stop' blocks issuing · 'note' does not · 'ok' is done. Every item names the step it belongs to. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./sems-sheets.js'), require('./sems-structural.js'));
  else root.SEMSQA = factory(root.SEMSSheets, root.SEMSStruct);
})(typeof self !== 'undefined' ? self : this, function (SH, S) {
  'use strict';
  const STEPS = [{ id: 'project', label: 'Project' }, { id: 'layout', label: 'Layout' }, { id: 'site', label: 'Site' }, { id: 'foundation', label: 'Foundation' }, { id: 'set', label: 'Plan set' }];
  const n = (x, k) => (+x).toLocaleString('en-US', { maximumFractionDigits: k == null ? 0 : k });
  const pct = x => Math.round(x * 100) + '%';

  /* A foundation that passes every check with a stock post, found by re-running the calculation.
     Smallest change first: same type re-sized, then a heavier post (driven), then a concrete pier, then a ballast block.
     Returns a fix ({ label, fields }) whose result has been verified, or null. */
  const MAX_STOCK_FT = 15;
  function rescue(m) {
    const d = m.struct; if (!S || !d || !d.input) return null;
    const type = d.foundation.type, stock = +m.stockPostFt || MAX_STOCK_FT, tries = [];
    const run = over => { try { return S.design(Object.assign({}, d.input, over)); } catch (e) { return null; } };
    const good = x => { const fd = x && (x.pier || x.block); return !!(fd && fd.ok && x.post.ok && x.along.ok && (!x.post.combined || x.post.combined.ok) && (!x.post.holes || x.post.holes.ok) && (x.postLengthFt == null || x.postLengthFt <= MAX_STOCK_FT + 1e-9)); };
    const piers = (over, say) => { const x = run(Object.assign({ foundationType: 'concrete-pier', pierDepthFt: null }, over)); if (!x) return;
      x.pierOptions.forEach(o => tries.push({ over: Object.assign({ foundationType: 'concrete-pier', pierDiameterIn: o.diaIn, pierDepthFt: null }, over), label: say + o.diaIn + ' in × ' + o.depthFt + ' ft concrete pier', fields: { foundationType: 'concrete-pier', pierDiameter: String(o.diaIn), pierDepth: '' } })); };
    const blocks = say => { const x = run({ foundationType: 'ballast', blockLengthIn: null, blockHeightIn: null }); if (!x || !x.blockOptions.length) return; const o = x.blockOptions[0];
      tries.push({ over: { foundationType: 'ballast', blockLengthIn: o.lengthIn, blockHeightIn: o.heightIn }, label: say + o.lengthIn + ' × ' + o.heightIn + ' in ballast block', fields: { foundationType: 'ballast', blockLength: String(o.lengthIn), blockHeight: String(o.heightIn) } }); };
    if (type === 'driven-pile') {
      tries.push({ over: { pierDepthFt: null }, label: 'Let the tool set the depth', fields: { pierDepth: '' } });
      (d.postOptions || []).filter(o => o.wt > d.post.wt && o.uPost <= 1 && o.uAlong <= 1).sort((a, b) => a.wt - b.wt).forEach(o => tries.push({ over: { postType: o.id, pierDepthFt: null }, label: 'Use a ' + o.name + ' post', fields: { postType: o.id, pierDepth: '' } }));
      piers({}, 'Switch to a '); blocks('Switch to a ');
    } else if (type === 'concrete-pier') { piers({}, 'Use a '); blocks('Switch to a '); }
    else if (type === 'ballast') { blocks('Use a '); piers({}, 'Switch to a '); }
    else return null;
    for (const t of tries) { const x = run(t.over); if (!good(x)) continue;
      const fields = Object.assign({}, t.fields); if (x.postLengthFt != null && x.postLengthFt > stock + 1e-9) fields.postLength = String(MAX_STOCK_FT);
      return { label: t.label, fields: fields, result: S.foundationText(x) }; }
    return null;
  }

  function check(m) {
    const items = [], add = (step, level, id, title, detail, extra) => items.push(Object.assign({ step: step, level: level, id: id, title: title, detail: detail || '' }, extra || {}));
    const p = (m && m.project) || {}, st = (m && m.state) || {}, pl = m && m.plan, d = m && m.struct, has = !!(pl && pl.rows && pl.rows.length && pl.sectionCount > 0);

    /* project */
    const named = p.name && String(p.name).trim() && String(p.name).trim() !== 'SEMS Demo Project';
    if (named) add('project', 'ok', 'name', 'Project name', String(p.name).trim()); else add('project', 'stop', 'name', 'Give the project a name', 'The name goes on every sheet.', { go: 'projectName', todo: true });
    if ((p.address && String(p.address).trim()) || (p.site && String(p.site).trim())) add('project', 'ok', 'address', 'Site address', [p.site, p.address].filter(Boolean).join(' · ')); else add('project', 'stop', 'address', 'Enter the site address', 'The building department needs to know where this is.', { go: 'siteAddress', todo: true });
    if (p.by && String(p.by).trim()) add('project', 'ok', 'by', 'Prepared by', String(p.by).trim()); else add('project', 'note', 'by', 'Say who prepared the set', 'Optional, but reviewers ask.', { go: 'preparedBy' });

    /* layout */
    if (!has) { add('layout', 'stop', 'layout', 'Lay out the array', 'Pick a size and the tool lays it out, or add sections one at a time.', { go: 'card-builder', todo: true }); return finish(items, d); }
    add('layout', 'ok', 'layout', 'Array laid out', n(m.calc.modules) + ' modules, ' + n(m.calc.dcKw, 1) + ' kW DC, ' + n(pl.sectionCount) + ' section' + (pl.sectionCount === 1 ? '' : 's') + ' in ' + pl.rows.length + ' row' + (pl.rows.length === 1 ? '' : 's'));
    if (Math.abs(pl.sectionGapIn - 6) > 0.01) add('layout', 'stop', 'gap', 'Set the gap between sections to 6 in', 'The Avans hardware fixes this gap at 6 in. It is ' + n(pl.sectionGapIn, 1) + ' in now.', { go: 'sectionSpacing', fix: { label: 'Set it to 6 in', fields: { sectionSpacing: '6' } } });

    /* site */
    if (!d) { add('site', 'stop', 'struct', 'The structural calculation did not run', 'Check the site values.', { go: 'card-site' }); return finish(items, d); }
    add('site', 'ok', 'wind', 'Wind and snow', d.V + ' mph, exposure ' + (d.input.exposureCat || 'C') + ', ' + n(d.input.snowLoad || 0) + ' psf ground snow');
    if (d.input.geotechReport) add('site', 'ok', 'soil', 'Soil values from a geotechnical report', n(d.soil.bearingPsf) + ' psf bearing'); else add('site', 'note', 'soil', 'Soil values are the code\u2019s default', 'Fine for a first set. A geotechnical report usually allows a smaller foundation.', { go: 'soilClass' });
    if (!d.code.matches) add('site', 'note', 'code', d.code.label + ' uses a newer load standard', 'The calculation uses ASCE 7-16 tables and says so on the sheets. The engineer confirms the values against ASCE ' + d.code.asce + '.', { go: 'designCode' });
    if (!(d.seismic.sds > 0)) add('site', 'note', 'sds', 'No seismic value entered', 'Seismic load is left out. Enter SDS for the site to include it.', { go: 'sds' });

    /* foundation and members */
    const f = d.foundation, fd = d.pier || d.block;
    const shortPost = d.postLengthFt != null && m.stockPostFt && d.postLengthFt > m.stockPostFt + 1e-9;
    let saved; const fixFdn = () => (saved === undefined ? (saved = rescue(m)) : saved);
    if (fd && !fd.ok) {
      const fix = fixFdn();
      add('foundation', 'stop', 'fdn', 'The foundation needs to be bigger', (m.foundationText || 'The foundation') + ' does not pass (' + fd.governs + ').' + (fix ? ' One click picks a size that passes every check.' : ' Try another foundation type, a lower tilt, or a geotechnical report with better soil values.'), { go: 'card-struct', fix: fix });
    } else if (fd) add('foundation', 'ok', 'fdn', 'Foundation sized', (m.foundationText || '') + ', governed by ' + fd.governs);
    else add('foundation', 'note', 'fdn', 'Ground screws are chosen from the maker\u2019s ratings', 'The sheets list the loads each screw must carry.', { go: 'card-struct' });
    const light = (d.postOptions || []).filter(o => o.uPost <= 1 && o.uAlong <= 1)[0];
    if (!d.post.ok || !d.along.ok || (d.post.combined && !d.post.combined.ok) || (d.post.holes && !d.post.holes.ok)) add('foundation', 'stop', 'post', 'The post is too light', d.post.name + ' is at ' + pct(Math.max(d.post.u, d.along.u, d.post.combined ? d.post.combined.u : 0, d.post.holes ? d.post.holes.u : 0)) + ' of its strength (bending, axial load, bolt holes).', { go: 'stPost', fix: light ? { label: 'Use a ' + light.name + ' post', fields: { postType: light.id } } : null });
    else add('foundation', 'ok', 'post', 'Post passes', d.post.name + ' at ' + pct(Math.max(d.post.u, d.along.u, d.post.combined ? d.post.combined.u : 0, d.post.holes ? d.post.holes.u : 0)));
    if (shortPost && !(fd && !fd.ok)) {
      /* a longer stock post if there is one, else a foundation that needs less depth */
      const fix = d.postLengthFt <= MAX_STOCK_FT + 1e-9 ? { label: 'Use the ' + MAX_STOCK_FT + ' ft post', fields: { postLength: String(MAX_STOCK_FT) } } : fixFdn();
      add('foundation', 'stop', 'postlen', 'The post is too short for this foundation', 'It needs ' + n(d.postLengthFt, 1) + ' ft of post; the stock post is ' + m.stockPostFt + ' ft.' + (fix ? '' : ' Try a wider pier, a lower tilt or clearance, or another foundation type.'), { go: 'card-struct', fix: fix });
    }
    const mem = d.members, unj = [mem.rail.u == null ? 'rail' : '', mem.pivotBolt.u == null ? 'pivot bolt' : '', mem.brace.u == null ? 'brace' : ''].filter(Boolean), failed = [mem.rail.ok === false ? 'rail' : '', mem.pivotBolt.ok === false ? 'pivot bolt' : '', mem.brace.ok === false ? 'brace' : ''].filter(Boolean);
    if (failed.length) add('foundation', 'stop', 'members', 'A part is overloaded: ' + failed.join(', '), 'With the part data entered, it does not pass.', { go: 'card-struct' });
    if (unj.length) add('foundation', 'note', 'unjudged', 'For the engineer: ' + unj.join(', ') + ' not judged', 'The sheets show the force each must carry. Enter the maker\u2019s ratings to check them here.', { go: 'engMore' });
    if (f.type === 'ballast' && d.block.concrete && d.block.concrete.uPlain > 1) add('foundation', 'note', 'blockbars', 'The block needs designed reinforcing', 'Bending is ' + pct(d.block.concrete.uPlain) + ' of plain concrete strength. A deeper block avoids this.', { go: 'blockHeight' });

    /* the set itself: cross-checks between the drawings, the parts list and the model */
    const P = SH.posts(pl), bom = m.bom || [], qty = re => bom.filter(l => re.test(l.item || '')).reduce((a, l) => a + (+l.finalQty || 0), 0), bad = [];
    if (P.length !== pl.postCount) bad.push('stake-out lists ' + P.length + ' posts, the layout has ' + pl.postCount);
    if (new Set(P.map(x => x.mark)).size !== P.length) bad.push('two posts share a mark');
    if (bom.length) {
      [['posts', /W-Beam Post|Pipe Post|Post,/i], ['journal kits', /Journal Kit/i], ['diagonal braces', /Diagonal Brace, /i], ['brace mounts', /Brace Mount/i]].forEach(([name, re]) => { const q = qty(re); if (q && q < P.length) bad.push('parts list has ' + q + ' ' + name + ' for ' + P.length + ' posts'); });
      const mods = qty(/Solar Module/i); if (mods && mods < m.calc.modules) bad.push('parts list has ' + mods + ' modules, the layout has ' + m.calc.modules);
    }
    const rowsMods = pl.rows.reduce((a, r) => a + (r.modules || 0), 0); if (rowsMods && rowsMods !== m.calc.modules) bad.push('rows add up to ' + rowsMods + ' modules, the total says ' + m.calc.modules);
    if (bad.length) add('set', 'stop', 'cross', 'The drawings and the parts list disagree', bad.join('; ') + '. This is a fault in the tool: please report it.');
    else add('set', 'ok', 'cross', 'Drawings, stake-out and parts list agree', n(P.length) + ' posts, ' + n(m.calc.modules) + ' modules');
    if (m.drawing) { if (m.drawing.problems && m.drawing.problems.length) add('set', 'stop', 'drawing', 'A sheet has overlapping or cut-off text', m.drawing.problems.slice(0, 3).join('; ') + '. This is a fault in the tool: please report it.'); else add('set', 'ok', 'drawing', 'Every sheet checked for overlapping or cut-off text', m.drawing.sheets + ' sheets'); }
    if (d.unverified.length) add('set', 'note', 'verify', 'The set is marked PRELIMINARY', d.unverified.length + ' of ' + d.register.length + ' code values still need an engineer\u2019s check. That is normal for a first issue.');
    else add('set', 'ok', 'verify', 'Every code value has been checked by an engineer', d.register.length + ' of ' + d.register.length);
    const extra = (d.warnings || []).length; if (extra) add('set', 'note', 'engineer', extra + ' note' + (extra === 1 ? '' : 's') + ' for the engineer', 'Listed in the calculation package, section 4.');
    return finish(items, d);
  }
  function finish(items, d) {
    const stops = items.filter(x => x.level === 'stop'), notes = items.filter(x => x.level === 'note');
    const steps = STEPS.map(s => { const mine = items.filter(x => x.step === s.id); const st = mine.filter(x => x.level === 'stop'); return { id: s.id, label: s.label, todo: st.length > 0 && st.every(x => x.todo), state: mine.some(x => x.level === 'stop') ? 'stop' : !mine.length ? 'wait' : mine.some(x => x.level === 'note') ? 'note' : 'ok', stops: mine.filter(x => x.level === 'stop').length }; });
    /* a step after the first blocked one is waiting, not done */
    const first = steps.findIndex(s => s.state === 'stop'); if (first >= 0) steps.forEach((s, i) => { if (i > first && s.state !== 'stop' && !items.some(x => x.step === s.id)) s.state = 'wait'; });
    const ready = stops.length === 0, prelim = !d || d.preliminary;
    return { items: items, stops: stops, notes: notes, steps: steps, ready: ready, next: stops[0] || null,
      status: ready ? (prelim ? 'Ready to issue for engineer review' : 'Ready to issue for review and seal') : stops.length + ' thing' + (stops.length === 1 ? '' : 's') + (stops.every(x => x.todo) ? ' to do' : ' to sort out') + ' before issuing',
      stamp: prelim ? 'PRELIMINARY' : 'FOR REVIEW AND SEAL' };
  }

  /* ───────── issues ───────── */
  function snapshot(m) {
    const st = m.state || {}, d = m.struct, pl = m.plan || {}, c = m.calc || {};
    return { modules: c.modules, kw: +(+c.dcKw || 0).toFixed(2), sections: pl.sectionCount, rows: pl.rows ? pl.rows.length : 0, posts: pl.postCount, tilt: +st.tiltAngle, clearance: +st.groundClearance, pitchIn: pl.rows && pl.rows.length > 1 ? Math.round(pl.pitchIn) : null,
      foundation: m.foundationText || '', post: d ? d.post.name : '', wind: d ? d.V : null, exposure: d ? d.input.exposureCat : null, snow: d ? +d.input.snowLoad || 0 : null, sds: d ? d.seismic.sds : null, code: d ? d.code.label : null, stamp: !d || d.preliminary ? 'PRELIMINARY' : 'FOR REVIEW AND SEAL' };
  }
  const LABELS = { modules: ['Modules', ''], kw: ['Array size', ' kW'], sections: ['Sections', ''], rows: ['Rows', ''], posts: ['Posts', ''], tilt: ['Tilt', '°'], clearance: ['Low edge clearance', ' in'], pitchIn: ['Row pitch', ' in'], foundation: ['Foundation', ''], post: ['Post', ''], wind: ['Wind speed', ' mph'], exposure: ['Exposure', ''], snow: ['Ground snow', ' psf'], sds: ['Seismic SDS', ''], code: ['Adopted code', ''], stamp: ['Status', ''] };
  function diff(a, b) {
    if (!a || !b) return [];
    return Object.keys(LABELS).filter(k => String(a[k]) !== String(b[k])).map(k => { const show = v => (v == null || v === '' ? 'none' : v + (typeof v === 'number' ? LABELS[k][1] : '')); return LABELS[k][0] + ' ' + show(a[k]) + ' to ' + show(b[k]); });
  }
  function nextRev(history) {
    const k = (history || []).length; let s = '', v = k;
    do { s = String.fromCharCode(65 + v % 26) + s; v = Math.floor(v / 26) - 1; } while (v >= 0);
    return s;
  }
  /* What the title block should show: the last issue, and whether the design has moved on since. */
  function issueState(history, code, snap) {
    history = history || []; const last = history[history.length - 1] || null;
    /* the design on screen may be the latest issue, an earlier one reopened, or something not yet issued */
    let open = null; for (let i = history.length - 1; i >= 0 && !open; i--) if (history[i].code === code) open = history[i];
    const dirty = !!last && !open, shown = history.map(r => ({ rev: r.rev, date: r.date, desc: r.desc }));
    if (dirty) shown.push({ rev: '', date: '', desc: 'Working copy: changed since Rev ' + last.rev });
    return { rev: open ? open.rev : last ? last.rev + ' +' : '', history: open ? shown.slice(0, history.indexOf(open) + 1) : shown, dirty: dirty, last: last, open: open, superseded: !!open && open !== last, changes: dirty ? diff(last.snap, snap) : [] };
  }
  return { STEPS: STEPS, check: check, snapshot: snapshot, diff: diff, nextRev: nextRev, issueState: issueState };
});
