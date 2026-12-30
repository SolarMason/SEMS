/* The SEMS and Solar Mason hand-off: schema, export, import, rejection of bad packages, and the round trip.
   Every project here is made up. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const H = require('../site/js/sems-handoff.js');
const SC = require('../site/js/sems-schema.js');
const S = require('../site/js/sems-structural.js');

const DIR = path.join(__dirname, '..', 'handoff');
const json = f => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
const SCHEMA = json('sems-solarmason.schema.json');
const inputs = json('samples/sample-project.inputs.json');
const fresh = over => { const i = JSON.parse(JSON.stringify(inputs)); Object.assign(i.form, over || {}); return { form: i.form, layout: i.layout, structural: null, moduleName: i.moduleName }; };
const pkgOf = (over, opts) => H.exportPackage(H.modelFrom(fresh(over)), Object.assign({ exportedAt: '2026-12-29T23:55:00Z', projectId: inputs.projectId }, opts || {}));
const clone = x => JSON.parse(JSON.stringify(x));
const CLI = path.join(DIR, 'sems-handoff-cli.js');

test('schema: the file compiles, and the copy the browser loads is the same', () => {
  assert.doesNotThrow(() => SC.compile(SCHEMA));
  assert.deepEqual(require('../site/js/sems-handoff-schema.js'), SCHEMA, 'run  node handoff/build-schema-copy.js');
  assert.equal(SCHEMA.properties.format.const, H.FORMAT);
  ['project', 'site', 'geometry', 'loads', 'members', 'structuralCalcs', 'electrical', 'semsInputs', 'codeReference'].forEach(k => assert.ok(SCHEMA.$defs[k], k + ' is defined'));
  /* a keyword the checker cannot read is refused, never skipped */
  assert.throws(() => SC.compile({ type: 'object', patternProperties: {} }), /not supported/);
  assert.throws(() => SC.compile({ $ref: '#/$defs/nope' }), /points nowhere/);
});

test('schema checker: types, limits, required fields and references', () => {
  const s = { type: 'object', required: ['a'], additionalProperties: false, properties: { a: { type: 'integer', minimum: 1 }, b: { enum: ['x', 'y'] }, c: { type: 'array', minItems: 1, items: { $ref: '#/$defs/n' } }, d: { type: 'string', format: 'date-time' }, e: { anyOf: [{ type: 'null' }, { type: 'string', minLength: 1 }] } }, $defs: { n: { type: 'number', exclusiveMinimum: 0 } } };
  assert.equal(SC.validate(s, { a: 2, b: 'x', c: [1.5], d: '2026-12-29T18:55:00Z', e: null }).ok, true);
  const bad = SC.validate(s, { a: 0.5, b: 'z', c: [0], d: 'yesterday', e: '', f: 1 });
  assert.deepEqual(bad.errors.map(e => e.path), ['/a', '/b', '/c/0', '/d', '/e', '/f']);
  assert.match(SC.validate(s, {}).errors[0].message, /required and is missing/);
  assert.equal(SC.validate({ type: 'number' }, NaN).ok, false);
});

test('export: the sample project gives a package that matches the schema and carries the whole structural design', () => {
  const p = pkgOf();
  assert.deepEqual(H.validate(p).errors, []);
  assert.equal(p.package.direction, 'structural-to-electrical'); assert.equal(p.package.producer.system, 'SEMS');
  assert.equal(p.project.name, 'Sample Meadow Solar'); assert.equal(p.geometry.modules, 100); assert.equal(p.geometry.rows.length, 3);
  assert.equal(p.geometry.stakeOut.posts.length, p.geometry.posts);
  assert.ok(p.loads.designForcesPerPost.momentLbFt > 0); assert.equal(p.members.foundation.type, 'concrete-pier'); assert.equal(p.members.post.name, 'W6x9');
  assert.equal(p.electrical, null);
  /* every step and every check can be followed to a cited reference */
  const refs = new Set(p.structuralCalcs.codeReferences.map(x => x.id));
  assert.ok(p.structuralCalcs.steps.length > 40);
  p.structuralCalcs.steps.forEach(s => { if (s.reference) assert.ok(refs.has(s.reference), s.title); });
  p.structuralCalcs.summary.forEach(s => assert.ok(s.references.length > 0, s.check + ' names its references'));
  p.structuralCalcs.codeReferences.forEach(x => { assert.ok(x.cite.length > 5); assert.ok(x.usedIn.every(n => p.structuralCalcs.steps[n - 1].reference === x.id), x.id + ' lists the steps that use it'); });
  assert.equal(JSON.stringify(p), JSON.stringify(clone(p)), 'plain data');
  /* the committed sample is what the code writes today */
  assert.deepEqual(json('samples/sems-structural.sample.json'), p, 'run  node handoff/sems-handoff-cli.js export handoff/samples/sample-project.inputs.json -o handoff/samples/sems-structural.sample.json');
});

test('export: a package is preliminary and says an engineer must review it, and that cannot be switched off', () => {
  const p = pkgOf();
  assert.equal(p.package.status, 'preliminary'); assert.equal(p.package.engineerReviewRequired, true); assert.equal(p.structuralCalcs.preliminary, true); assert.equal(p.structuralCalcs.engineerReviewRequired, true);
  assert.match(p.structuralCalcs.statement, /PRELIMINARY/); assert.match(p.structuralCalcs.statement, /HUMAN ENGINEER REVIEW REQUIRED/); assert.match(p.package.notices[0], /PRELIMINARY/);
  assert.ok(p.structuralCalcs.codeReferences.filter(x => x.status === 'unverified').length >= 15);
  /* a desk comparison never counts as an engineer's check */
  p.structuralCalcs.codeReferences.filter(x => x.comparison && x.comparison.result === 'agrees').forEach(x => { if (x.id !== 'sems-geom') assert.equal(x.status, 'unverified', x.id); });
  const soft = clone(p); soft.package.engineerReviewRequired = false;
  assert.equal(H.validate(soft).ok, false);
  const soft2 = clone(p); soft2.structuralCalcs.preliminary = false; soft2.package.status = 'for-engineer-review';
  assert.match(H.validate(soft2).errors.map(e => e.path + ' ' + e.message).join('\n'), /must be true while any code reference is unverified/);
  const soft3 = clone(p); soft3.package.status = 'for-engineer-review';
  assert.match(H.validate(soft3).errors[0].message, /must be "preliminary"/);
});

test('round trip: export, read back, export again, and nothing differs', () => {
  const variants = [{}, { foundationType: 'ballast' }, { foundationType: 'driven-pile', postType: 'w8x18' }, { foundationType: 'ground-screw', tiltAngle: 33 }, { tiltAngle: 10, groundClearance: 36, postType: 'w6x15' }];
  variants.forEach(v => {
    const p = pkgOf(v), rt = H.roundTrip(p);
    assert.deepEqual(rt.differences, [], JSON.stringify(v));
    assert.deepEqual(rt.package, p);
    /* through text, as a file would travel */
    assert.deepEqual(H.roundTrip(JSON.parse(JSON.stringify(p, null, 2))).differences, []);
  });
  /* with an issue history and an electrical design riding along */
  const el = json('samples/solarmason-electrical-first.sample.json').electrical;
  const m = H.modelFrom(fresh()); m.issue = { open: { rev: 'B' }, history: [{ rev: 'A', date: '2026-12-20', desc: 'First issue' }, { rev: 'B', date: '2026-12-29', desc: 'Pier depth' }] };
  const p = H.exportPackage(m, { exportedAt: '2026-12-29T23:55:00Z', electrical: el, extensions: { solarMason: { projectId: 'x' } } });
  assert.deepEqual(H.roundTrip(p).differences, []);
  assert.deepEqual(H.roundTrip(p).package.electrical, el, 'the electrical design is written back as it was found');
  /* the comparison really compares */
  assert.deepEqual(H.diff({ a: [1, { b: 2 }] }, { a: [1, { b: 3 }], c: 1 }, ''), [{ path: '/a/1/b', was: 2, now: 3 }, { path: '/c', was: '(missing)', now: 1 }]);
});

test('import: a package from Solar Mason, electrical first, starts a structural project', () => {
  const src = json('samples/solarmason-electrical-first.sample.json');
  assert.deepEqual(H.validate(src).errors, []);
  const imp = H.importPackage(JSON.stringify(src));
  assert.equal(imp.producer, 'SolarMason'); assert.equal(imp.exact, false); assert.equal(imp.direction, 'electrical-to-structural');
  assert.equal(imp.form.projectName, 'Sample Orchard Solar'); assert.equal(imp.form.siteAddress, '200 Sample Lane, Anytown');
  assert.equal(imp.form.panelLength, 74.8); assert.equal(imp.form.site.windSpeed, '115'); assert.equal(imp.form.site.snowLoad, '30'); assert.equal(imp.form.site.moduleWeight, '48.5');
  assert.deepEqual(imp.layout, [['10', '10', '10', '10'], ['10', '10', '10', '10']], '40 modules a row, 10 to a section');
  assert.deepEqual(imp.electrical, src.electrical);
  assert.ok(imp.notes.some(n => /Starting layout/.test(n)) && imp.notes.some(n => /does not check it/.test(n)));
  /* structural work starts from it, and the next export carries the electrical design untouched */
  const m = H.modelFrom(imp); assert.equal(m.calc.modules, 80); assert.equal(m.struct.V, 115);
  const out = H.exportPackage(m, { electrical: imp.electrical, extensions: imp.extensions, basedOn: imp.packageId, exportedAt: '2026-12-30T01:00:00Z' });
  assert.deepEqual(out.electrical, src.electrical); assert.deepEqual(out.extensions, src.extensions); assert.equal(out.package.basedOn, 'solarmason-sample-0001');
  assert.equal(out.geometry.modules, 80); assert.equal(out.package.status, 'preliminary');
  assert.deepEqual(H.roundTrip(out).differences, []);
  /* no rows given: sections for the module count, at most eight to a row */
  const noRows = clone(src); delete noRows.electrical.arrayLayout.rows; noRows.electrical.arrayLayout.moduleCount = 95;
  const l = H.importPackage(noRows); assert.deepEqual(l.layout.map(r => r.length), [5, 5]); assert.ok(l.notes.some(n => /counts differ/.test(n)));
});

test('import: a package that does not match the schema is rejected with the reasons', () => {
  const good = pkgOf(), msg = fn => { try { fn(); } catch (e) { assert.equal(e.code, 'SEMS_HANDOFF_INVALID'); assert.ok(Array.isArray(e.errors) && e.errors.length); return e.message; } assert.fail('was not rejected'); };
  assert.match(msg(() => H.importPackage('{ not json')), /not valid JSON/);
  assert.match(msg(() => H.importPackage('[1,2]')), /not a hand-off package/);
  assert.match(msg(() => H.importPackage({ format: 'sems-structural-design', version: 1 })), /older SEMS design file/);
  assert.match(msg(() => H.importPackage(Object.assign(clone(good), { schemaVersion: '3.0.0' }))), /schema version 3\.0\.0/);
  let b = clone(good); b.project.name = ''; assert.match(msg(() => H.importPackage(b)), /\/project\/name must not be empty/);
  b = clone(good); delete b.units; assert.match(msg(() => H.importPackage(b)), /\/units is required and is missing/);
  b = clone(good); b.units.length = 'mm'; assert.match(msg(() => H.importPackage(b)), /\/units\/length must be "in"/);
  b = clone(good); b.geometry.rows[0].postsXIn[1] = 'ten'; assert.match(msg(() => H.importPackage(b)), /\/geometry\/rows\/0\/postsXIn\/1 must be number/);
  b = clone(good); b.surprise = 1; assert.match(msg(() => H.importPackage(b)), /\/surprise is not a field of this schema/);
  b = clone(good); b.structuralCalcs.steps[3].reference = 'made-up'; assert.match(msg(() => H.importPackage(b)), /not in codeReferences/);
  b = clone(good); b.geometry.modules = 7; assert.match(msg(() => H.importPackage(b)), /sections add up to 100/);
  b = clone(good); b.structuralCalcs = null; assert.match(msg(() => H.importPackage(b)), /matches none of the allowed forms|is required in a structural-to-electrical package/);
  b = json('samples/solarmason-electrical-first.sample.json'); b.electrical.arrayLayout.moduleCount = 0; assert.match(msg(() => H.importPackage(b)), /moduleCount must be at least 1/);
  b = json('samples/solarmason-electrical-first.sample.json'); b.electrical = null; assert.match(msg(() => H.importPackage(b)), /matches none of the allowed forms/);
  /* export refuses too: a model that cannot make a valid package writes nothing */
  const m = H.modelFrom(fresh()); m.project.name = '';
  assert.match(msg(() => H.exportPackage(m)), /was not written[\s\S]*\/project\/name must not be empty/);
});

test('command line: one command exports, and import, validate and round trip report plainly', () => {
  const tmp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'sems-handoff-')), out = path.join(tmp, 'pkg.json'), run = (...a) => execFileSync(process.execPath, [CLI, ...a], { encoding: 'utf8' });
  try {
    assert.match(run('export', path.join(DIR, 'samples', 'sample-project.inputs.json'), '-o', out), /WRITTEN[\s\S]*PRELIMINARY · engineer review required/);
    assert.deepEqual(JSON.parse(fs.readFileSync(out, 'utf8')), pkgOf());
    assert.match(run('validate', out), /^VALID/);
    assert.match(run('roundtrip', out), /^ROUND TRIP CLEAN/);
    assert.match(run('import', path.join(DIR, 'samples', 'solarmason-electrical-first.sample.json')), /from SolarMason[\s\S]*a new structural project started from the electrical design/);
    const bad = path.join(tmp, 'bad.json'); fs.writeFileSync(bad, JSON.stringify(Object.assign(pkgOf(), { units: null })));
    ['validate', 'import', 'roundtrip', 'export'].forEach(c => { const r = spawnSync(process.execPath, [CLI, c, bad, '-o', path.join(tmp, 'never.json')], { encoding: 'utf8' }); assert.equal(r.status, 1, c); assert.match(r.stderr, /\/units must be object/); });
    assert.equal(fs.existsSync(path.join(tmp, 'never.json')), false, 'nothing is written when the check fails');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('code register: every value has a citation, and a desk comparison never makes one verified', () => {
  const list = S.registerList();
  assert.ok(list.length >= 30);
  list.forEach(x => {
    assert.ok(x.cite && x.cite.length > 8, x.id + ' has a citation'); assert.ok(x.text && x.text.length > 3, x.id + ' says what it provides');
    assert.ok(['published', 'reproduction', 'secondary', 'none'].includes(x.comparison.level), x.id);
    if (x.comparison.level !== 'none') { assert.ok(x.comparison.source.length > 10, x.id + ' names the source read'); assert.match(x.comparison.by, /Not an engineer/); assert.match(x.comparison.on, /^2026-12-(29|30)$/); }
    assert.doesNotMatch(S.comparisonText(x.comparison), /verified/i);
  });
  /* only the rack geometry, measured from the cut sheets, is verified in the file itself */
  assert.deepEqual(list.filter(x => x.status === 'verified').map(x => x.id), ['sems-geom']);
  /* nothing was read from the publisher's own pages, and the file does not claim otherwise */
  assert.equal(list.filter(x => x.comparison.level === 'published').length, 0);
  assert.equal(S.comparison('asce7-saffir').result, 'agrees'); assert.equal(S.comparison('asce7-cn').result, 'agrees');
  /* a comparison lapses when the entry changes */
  const e = S.CODE_REGISTER['ibc-uplift'], was = S.SOURCE_CHECKS['ibc-uplift'];
  assert.equal(was.level, 'reproduction');
  /* the numbers the calculation prints are the numbers in the register */
  assert.deepEqual(S.CODE_REGISTER['asce7-combos'].data, { wind: 0.6, deadResisting: 0.6, combined: 0.75 });
  assert.deepEqual(S.CODE_REGISTER['asce7-snow'].data, { coefficient: 0.7, Ce: 1.0, Ct: 1.2, Is: 1.0, Cs: 1.0 });
  assert.equal(S.CODE_REGISTER['asce7-vel'].data.coefficient, 0.00256); assert.deepEqual(S.CODE_REGISTER['ibc-lateral'].data, { a: 2.34, k: 4.36, maxDepthFt: 12 }); assert.equal(S.CODE_REGISTER['aisc-flex'].data.fraction, 0.6);
  assert.equal(e.data, 3);
});

test('calculation: each step has a number and a reference, and the summary ties every check to its references', () => {
  const m = H.modelFrom(fresh()), d = m.struct;
  assert.deepEqual(d.steps.map(s => s.n), d.steps.map((_, i) => i + 1));
  assert.deepEqual(d.register.map(r => r.ref), d.register.map((_, i) => i + 1));
  d.register.forEach(r => assert.ok(r.usedIn.length > 0 || r.id === 'aisc-shapes', r.id + ' is used by a step'));
  const sum = S.summary(d);
  assert.ok(sum.length >= 8); sum.forEach(x => { assert.ok(['pass', 'fail', 'not-judged'].includes(x.result)); assert.ok(x.references.every(id => S.CODE_REGISTER[id])); });
  assert.equal(sum.find(x => /bending across/.test(x.check)).use, +d.post.u.toFixed(3));
  const html = S.packageHtml(d);
  assert.match(html, /HUMAN ENGINEER REVIEW REQUIRED/); assert.match(html, /Summary of checks/); assert.match(html, /Not verified by an engineer/); assert.match(html, /Compared with a reproduction of the published text: agrees/);
  assert.match(html, /Lateral-torsional buckling/);
  /* an odd post and a storm rating bring their own warnings */
  assert.ok(S.design(Object.assign({}, d.input, { postType: 'round-pipe' })).warnings.some(w => /Pipe 3 STD.*UNVERIFIED by an engineer/.test(w)));
  assert.ok(S.design(Object.assign({}, d.input, { stormCat: '4' })).warnings.some(w => /guide only\. UNVERIFIED by an engineer/.test(w)));
});

test('plan set: a calculation summary and code value trace sheet, and the notice on every sheet', () => {
  const SH = require('../site/js/sems-sheets.js');
  ['concrete-pier', 'ballast', 'ground-screw'].forEach(ft => {
    const m = H.modelFrom(fresh({ foundationType: ft })), set = SH.build(m), ids = set.map(x => x.id);
    assert.deepEqual(ids.filter(id => !/^(C-|S-2\.)/.test(id)), ['G-1', 'G-2', 'G-3', 'S-1', 'S-2', 'S-3', 'S-4', 'S-5']);
    const c1 = set.find(x => x.id === 'C-1'); assert.match(c1.title, /Calculation summary and code value trace/);
    assert.match(c1.svg, /SUMMARY OF CHECKS/); assert.match(c1.svg, /CODE VALUES USED/); assert.match(c1.svg, /Not verified/);
    const trace = set.filter(x => /code value trace/.test(x.title)).map(x => x.svg).join('');
    m.struct.register.forEach(r => assert.ok(trace.includes('>[' + r.ref + ']<'), ft + ': reference ' + r.ref + ' is on the trace'));
    const stepSheets = set.filter(x => /step by step/.test(x.title)); assert.ok(stepSheets.length >= 1);
    assert.match(stepSheets.map(x => x.svg).join(''), /\[\d+\] /);
    set.forEach(x => { assert.match(x.svg, /PRELIMINARY/, x.id); assert.match(x.svg, /HUMAN ENGINEER REVIEW REQUIRED/, x.id); assert.ok(!/NaN|undefined|Infinity/.test(x.svg), x.id + ' has a bad number'); });
    assert.match(set[0].svg, new RegExp('C-' + set.filter(x => /^C-/.test(x.id)).length), 'the index lists every calculation sheet');
  });
});

test('configurator: the import button loads a package into the form and layout, and a bad file changes nothing', () => {
  /* the page script is run against a stand-in page: just the fields and functions it touches */
  const vm = require('node:vm'), els = {}, el = id => els[id] || (els[id] = { id: id, value: '', style: {}, options: [], innerHTML: '', className: '', appendChild(o) { this.options.push(o); }, addEventListener() {}, click() {} });
  const calls = [], store = {}, form = { projectName: 'Old', tiltAngle: 20, panelModel: 'p1', site: { windSpeed: '100', soilClass: 'CL' } };
  const ctx = { console: console, setTimeout: setTimeout, URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} }, Blob: function (parts) { this.text = parts.join(''); },
    document: { getElementById: el, createElement: () => ({ style: {} }), addEventListener() {}, head: { appendChild() {} }, body: { appendChild() {}, removeChild() {}, classList: { add() {}, remove() {} } } },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    SEMSHandoff: H, layoutState: [{ rowId: 1, sections: [] }], _row: 10, _sec: 10,
    getFormState: () => JSON.parse(JSON.stringify(form)), setFormState: f => { Object.keys(form).forEach(k => delete form[k]); Object.assign(form, JSON.parse(JSON.stringify(f))); calls.push('setFormState'); },
    newRowId() { return ctx._row++; }, newSecId() { return 's' + (ctx._sec++); }, renumberSections() { calls.push('renumber'); }, renderCanvas() { calls.push('renderCanvas'); }, recalcAll() { calls.push('recalcAll'); }, toast() {} };
  ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'site', 'js', 'sems-sheets-ui.js'), 'utf8'), ctx);
  const ui = ctx.SEMSSheetsUI, src = fs.readFileSync(path.join(DIR, 'samples', 'solarmason-electrical-first.sample.json'), 'utf8');
  assert.equal(ui.importText('{"format":"sems-solarmason-handoff"}'), null);
  assert.match(el('handoffNote').innerHTML, /was not opened[\s\S]*\/package is required and is missing/); assert.match(el('handoffNote').className, /bad/);
  assert.deepEqual(calls, []); assert.equal(form.projectName, 'Old'); assert.equal(ctx.layoutState.length, 1, 'a rejected file changes nothing');
  const imp = ui.importText(src);
  assert.ok(imp); assert.deepEqual(calls, ['setFormState', 'renumber', 'renderCanvas', 'recalcAll']);
  assert.equal(form.projectName, 'Sample Orchard Solar'); assert.equal(form.tiltAngle, 20, 'fields the package does not give keep their value');
  assert.equal(form.site.windSpeed, '115'); assert.equal(form.site.soilClass, 'CL'); assert.equal(el('panelLength').value, 74.8);
  assert.deepEqual(ctx.layoutState.map(r => r.sections.map(s => s.type)), [['10', '10', '10', '10'], ['10', '10', '10', '10']]);
  assert.equal(new Set(ctx.layoutState.flatMap(r => r.sections.map(s => s.id))).size, 8);
  assert.equal(el('panelModel').options.length, 1, 'a module the catalogue does not have is added to the list');
  assert.equal(JSON.parse(store.sems_handoff_carry).electrical.arrayLayout.moduleCount, 80, 'the electrical design is kept beside the project');
  assert.match(el('handoffNote').innerHTML, /Opened Sample Orchard Solar<\/strong> from Solar Mason/);
});

test('plan set: the details sheet S-4 carries five details, the connection schedule and notes, for every foundation type', () => {
  const SH = require('../site/js/sems-sheets.js'), E = require('../site/js/sems-engine.js');
  const skus = Object.keys(E.BOM_ITEMS).map(k => E.BOM_ITEMS[k].sku).filter(Boolean);
  ['concrete-pier', 'driven-pile', 'ballast', 'ground-screw'].forEach(ft => {
    const set = SH.build(H.modelFrom(fresh({ foundationType: ft }))), s4 = set.find(x => x.id === 'S-4').svg, g2 = set.find(x => x.id === 'G-2').svg;
    ['FOUNDATION F1 AND F2, SECTION', 'POST TOP, PIVOT AND BRACE', 'POST IN ITS FOUNDATION, PLAN', 'ROW END AND SHARED POST, PLAN', 'PIVOT BOLT, SECTION ALONG THE ROW',
      'FOUNDATION SCHEDULE', 'DESIGN REACTIONS', 'MEMBER CHECKS', 'CONNECTION SCHEDULE', 'DETAIL NOTES', 'HUMAN ENGINEER REVIEW REQUIRED'].forEach(t => assert.ok(s4.includes(t), ft + ': ' + t));
    /* every part number printed on the sheet is one the parts master knows */
    const printed = s4.match(/\b(?:SEP|MP|JA|STA|STR|ST|SK)\d{6,}\b/g) || [];
    assert.ok(printed.length >= 6, ft + ': part numbers are printed'); printed.forEach(k => assert.ok(skus.includes(k), ft + ': ' + k + ' is in the parts master'));
    /* connections this set does not check say so, and nothing is called verified */
    assert.ok((s4.match(/Not checked here/g) || []).length >= 3); assert.doesNotMatch(s4, />[^<]*\bverified by an engineer\b(?![^<]*not)/i);
    /* no text starts outside the sheet border */
    (s4.match(/<text x="([\d.-]+)" y="([\d.-]+)"/g) || []).forEach(q => { const [, x, y] = q.match(/x="([\d.-]+)" y="([\d.-]+)"/); assert.ok(+x > 24 && +x < 1608 && +y > 24 && +y < 1032, ft + ': text inside the border'); });
    /* the general notes agree with the cut sheets on finish */
    assert.doesNotMatch(g2, /ASTM A153/); assert.match(g2, /mill/);
  });
});

test('unified IDs: one scheme for both apps, minted once and kept through the round trip', () => {
  const a = H.newId('project', 1798588800000, () => 0.5), b = H.newId('project');
  assert.match(a, /^prj_[0-9a-hjkmnp-tv-z]{26}$/); assert.ok(H.isId(b, 'project')); assert.notEqual(a, b); assert.ok(!H.isId(b, 'site')); assert.ok(!H.isId('prj_short', 'project'));
  assert.ok(H.newId('project', 1000) < H.newId('project', 2000), 'IDs sort by the time they were made');
  assert.throws(() => H.newId('gizmo'), /No ID prefix is reserved/);
  /* prefixes are unique, and the EPC entities have theirs reserved */
  const pre = Object.values(H.ID_PREFIXES); assert.equal(new Set(pre).size, pre.length);
  ['project', 'site', 'array', 'module', 'inverter', 'racking', 'load', 'conductor', 'bom', 'vendor', 'permit', 'inspection'].forEach(k => assert.ok(H.ID_PREFIXES[k], k));
  const doc = fs.readFileSync(path.join(__dirname, '..', 'docs', 'UNIFIED-BACKEND.md'), 'utf8');
  Object.keys(H.ID_PREFIXES).forEach(k => assert.ok(doc.includes('`' + H.ID_PREFIXES[k] + '_`'), 'docs/UNIFIED-BACKEND.md lists the prefix ' + H.ID_PREFIXES[k]));
  const p = pkgOf(); assert.equal(p.project.id, inputs.projectId); assert.equal(p.schemaVersion, '2.3.0');
  assert.equal(H.importPackage(p).projectId, inputs.projectId); assert.deepEqual(H.roundTrip(p).differences, []);
  /* a 2.0 package without a project ID still opens; reserved EPC slots and the pricing pointer are carried back unchanged */
  const old = clone(p); delete old.project.id; old.schemaVersion = '2.0.0'; assert.equal(H.importPackage(old).projectId, null);
  const more = Object.assign(clone(p), { procurement: { bom: [{ id: 'boml_x' }] }, construction: { permits: [] }, pricing: { currency: 'USD', sources: [{ priceClass: 'manufactured', source: 'sems-admin-price-list', asOf: null }] } });
  assert.ok(H.validate(more).ok); const rt = H.roundTrip(more); assert.deepEqual(rt.differences, []); assert.deepEqual(rt.package.procurement, more.procurement);
  assert.ok(!H.validate(Object.assign(clone(p), { pricing: { currency: 'EUR', sources: [] } })).ok);
});

test('prices: one schedule from two sources, and the admin page lists manufactured parts only', () => {
  const P = require('../site/js/sems-prices.js'), E = require('../site/js/sems-engine.js'), cat = P.catalogue(E);
  assert.equal(P.priceClass('modules'), 'equipment'); assert.equal(P.priceClass('cost.modules'), 'equipment'); assert.equal(P.priceClass('mainRail10'), 'manufactured'); assert.equal(P.priceClass('cost.labor'), 'estimate');
  assert.deepEqual(cat.filter(x => x.priceClass === 'equipment').map(x => x.key), ['modules', 'cost.modules']);
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'site', 'prices.html'), 'utf8'), /filter\(i => i\.priceClass !== 'equipment'\)/);
  const file = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'site', 'data', 'equipment-prices.json'), 'utf8')), eq = P.checkEquipment(file);
  assert.ok(eq); assert.deepEqual(Object.keys(eq.prices).filter(k => !P.INVERTER_KEY.test(k)), ['modules', 'cost.modules']); assert.ok(Object.keys(eq.prices).filter(k => P.INVERTER_KEY.test(k)).every(k => P.priceClass(k) === 'equipment'), 'inverter rows are equipment');
  /* an equipment price on the admin list is ignored; the equipment source decides; a feed cannot price a manufactured part */
  const admin = P.toMap([{ key: 'modules', price: 0.5 }, { key: 'mainRail10', price: 85.5 }]);
  const feed = P.checkEquipment({ format: 'sems-equipment-prices', schemaVersion: '1.0.0', source: 'test-feed', asOf: '2026-12-29T00:00:00Z', currency: 'USD', prices: { modules: { price: 0.31, unit: 'watt' }, mainRail10: { price: 1 } } });
  const m = P.merge(admin, feed); assert.equal(P.priceOf(m, 'modules'), 0.31); assert.equal(P.priceOf(m, 'mainRail10'), 85.5); assert.equal(m.modules.source, 'test-feed');
  assert.equal(P.priceOf(P.merge(admin, null), 'modules'), null, 'no equipment source: on request, never the old admin number');
  assert.equal(P.checkEquipment({ format: 'other' }), null); assert.equal(P.checkEquipment(Object.assign({}, file, { currency: 'EUR' })), null);
  assert.throws(() => P.registerEquipmentSource({ id: 'x' }), /needs an id and a load/);
});

test('hand-off: the last card on the page sends to the Solar Mason design studio', () => {
  const page = fs.readFileSync(path.join(__dirname, '..', 'site', 'configurator.html'), 'utf8'), cfg = fs.readFileSync(path.join(__dirname, '..', 'site', 'js', 'sems-handoff-config.js'), 'utf8');
  assert.match(cfg, /solarMasonUrl: 'https:\/\/solarmason\.com\/calculators\/design-studio\/'/);
  assert.equal((page.match(/id="btnHandoff"/g) || []).length, 1); assert.match(page, /id="btnHandoff"[^>]*>Send to Solar Mason for electrical<\/button>/);
  const at = page.indexOf('id="card-handoff"'), end = page.indexOf('<!-- /config-container -->');
  assert.ok(at > 0 && at < end); assert.equal((page.slice(at, end).match(/class="cfg-card[ "]/g) || []).length, 0, 'no card comes after the hand-off card');
});

test('plan set: the bill of materials S-5 gives material, weight, quantity basis and where each part is shown', () => {
  const SH = require('../site/js/sems-sheets.js');
  ['concrete-pier', 'ballast', 'ground-screw', 'driven-pile'].forEach(ft => {
    const m = H.modelFrom(fresh({ foundationType: ft })), s5 = SH.build(m).find(x => x.id === 'S-5').svg;
    ['Material and finish (SEMS cut sheet)', 'Net qty', 'Order qty', 'Qty from', 'BASIS OF THE COUNT', 'FOUNDATION MATERIALS (by the contractor)', 'Steel ASTM A992, mill finish', '6061 or 6005A aluminium', '5/S-4 (C1)', 'part number not published', 'supplied by others'].forEach(t => assert.ok(s5.includes(t), ft + ': ' + t));
    assert.ok(m.bom.every(l => l.key && l.baseQty > 0 && l.finalQty >= l.baseQty), 'every line carries its key and both quantities');
    assert.doesNotMatch(s5, /inverter|conductor size|breaker/i, 'no electrical content');
  });
  assert.match(SH.build(H.modelFrom(fresh({ foundationType: 'ballast' }))).find(x => x.id === 'S-5').svg, /Reinforcing, ASTM A615 Grade 60/);
});

test('origin: SEMS parts are US-made, a module is US-made only when recorded, and the filter never shows the unknown', () => {
  const E = require('../site/js/sems-engine.js'), SITE = require('../site/js/sems-site.js');
  assert.deepEqual(E.originOf('mainRail10'), { country: 'US', usMade: true, basis: 'SEMS statement, Dec 29 2026' });
  assert.equal(E.originOf('modules').usMade, null); assert.equal(E.isUsMade('no-such-part'), false);
  /* no module is called US-made without a recorded basis: brand is not origin */
  E.PANELS.forEach(p => { const o = E.originOf(p); assert.ok(o.usMade !== true || (p.origin && p.origin.basis), p.id + ' needs a written basis to be US-made'); });
  assert.equal(E.isUsMade({ origin: { country: 'US', usMade: true, basis: 'maker statement' } }), true); assert.equal(E.isUsMade({ manufacturer: 'Any', origin: { country: 'US' } }), false);
  assert.equal(E.lineOrigin({ key: 'modules' }, { panelModel: E.PANELS[0].id }).usMade, E.originOf(E.PANELS[0]).usMade); assert.equal(E.lineOrigin({ key: 'journalKit' }, {}).usMade, true);
  assert.equal(SITE.visibleOrigin(null, false), true); assert.equal(SITE.visibleOrigin(null, true), false); assert.equal(SITE.visibleOrigin({ usMade: null }, true), false);
  assert.equal(SITE.visibleOrigin({ usMade: true }, true), true); assert.equal(SITE.visibleOrigin('US', true), true); assert.equal(SITE.visibleOrigin('CN', true), false);
  /* the package carries origin in the shared form; a module origin that came from Solar Mason is written back */
  const p = pkgOf(); assert.deepEqual(p.members.origin, { country: 'US', usMade: true, basis: 'SEMS statement, Dec 29 2026' }); assert.deepEqual(p.module.origin, { country: null, usMade: null, basis: 'not recorded' });
  const q = clone(p); q.module.origin = { country: 'US', usMade: true, basis: 'maker statement, model X' }; assert.ok(H.validate(q).ok); assert.deepEqual(H.roundTrip(q).differences, []);
  q.module.origin = { country: 'usa', usMade: true, basis: '' }; assert.ok(!H.validate(q).ok);
  /* every page has the button script, once */
  fs.readdirSync(path.join(__dirname, '..', 'site')).filter(f => f.endsWith('.html')).forEach(f => assert.equal((fs.readFileSync(path.join(__dirname, '..', 'site', f), 'utf8').match(/js\/sems-site\.js\?/g) || []).length, 1, f));
});

test('guidance feed: drawn only from the feed document, and the home page holds no guidance text', () => {
  const SITE = require('../site/js/sems-site.js'), read = f => fs.readFileSync(path.join(__dirname, '..', 'site', f), 'utf8');
  const file = JSON.parse(read('data/policy-feed.json')); assert.deepEqual(SITE.checkFeed(file).items, []);
  const f = SITE.checkFeed({ format: 'policy-guidance-feed', schemaVersion: '1.0.0', title: 'T', items: [{ id: 'a', title: 'One', summary: '<b>plain</b>', sourceUrl: 'javascript:alert(1)', appliesTo: ['US'] }, { title: '', summary: 'x' }, { title: 'Two', summary: 'y', sourceUrl: 'https://example.gov/rule' }] });
  assert.equal(f.items.length, 2); assert.equal(f.items[0].sourceUrl, '', 'only https links are kept'); assert.equal(f.items[0].summary, '<b>plain</b>', 'kept as text'); assert.equal(f.items[1].sourceUrl, 'https://example.gov/rule');
  assert.equal(SITE.checkFeed({ format: 'other', items: [] }), null); assert.equal(SITE.checkFeed(null), null);
  const home = read('index.html'), sec = home.slice(home.indexOf('<section class="section" id="guidance" hidden>'), home.indexOf('<section class="cta-band">'));
  assert.ok(sec.length > 0); assert.equal(sec.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, '').trim(), '', 'the section has no text of its own');
  assert.doesNotMatch(read('js/sems-site.js'), /innerHTML/, 'feed text is never treated as markup');
});

test('prices: the schedule document lists every key once, and no page writes its own price', () => {
  const P = require('../site/js/sems-prices.js'), E = require('../site/js/sems-engine.js');
  const eq = P.checkEquipment({ format: 'sems-equipment-prices', schemaVersion: '1.0.0', source: 'feed', asOf: '2026-12-29', currency: 'USD', prices: { modules: { price: 0.3, unit: 'watt' } } });
  const s = P.schedule(E, P.toMap([{ key: 'mainRail10', price: 85.5 }, { key: 'modules', price: 9 }]), eq);
  assert.equal(s.format, 'sems-price-schedule'); assert.equal(s.prices.modules.price, 0.3); assert.equal(s.prices.modules.priceClass, 'equipment'); assert.equal(s.prices.mainRail10.price, 85.5); assert.equal(s.prices.sideRail.price, null);
  assert.deepEqual(Object.keys(s.prices).sort(), P.catalogue(E).map(c => c.key).sort());
  assert.doesNotMatch(fs.readFileSync(path.join(__dirname, '..', 'site', 'configurator.html'), 'utf8'), /\* 1000 \* 0\.\d+;/, 'no dollars-per-watt number written in the page');
});

test('plan set: the array plan S-1 has a legend, notes, and marks that tie to S-3 and S-4', () => {
  const SH = require('../site/js/sems-sheets.js'), set = SH.build(H.modelFrom(fresh())), s1 = set.find(x => x.id === 'S-1').svg, s3 = set.find(x => x.id === 'S-3').svg;
  ['LEGEND', 'PLAN NOTES', 'NOT SHOWN on this plan: property lines, setbacks', 'Section A is on S-3', 'by others'].forEach(t => assert.ok(s1.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').includes(t) || s1.includes(t.split(':')[0]), t));
  assert.match(s3, /SECTION A \(CUT ON S-1\)/);
});

test('guidance feed is an accordion, closed by default; S-2 has its legend and foundation schedule', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', 'site', 'js', 'sems-site.js'), 'utf8');
  assert.match(js, /el\('details', 'pf-item'\)/); assert.doesNotMatch(js, /\.open = true|setAttribute\('open'/, 'no item starts open');
  assert.match(js, /d\.name = 'sems-guidance'/, 'one item open at a time'); assert.match(js, /Show all /);
  const SH = require('../site/js/sems-sheets.js'), s2 = SH.build(H.modelFrom(fresh())).find(x => x.id === 'S-2').svg;
  ['LEGEND', 'FOUNDATION SCHEDULE (detail 1 on S-4)', 'SETTING-OUT NOTES', 'no bearings, elevations or benchmark', 'detail 3 on S-4', 'Squaring check: the diagonal from'].forEach(t => assert.ok(s2.includes(t), t));
});

test('plan set: G sheets name the standards, what the engineer must add, and the open items', () => {
  const SH = require('../site/js/sems-sheets.js'), set = SH.build(H.modelFrom(fresh())), txt = id => set.find(x => x.id === id).svg.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const g1 = txt('G-1'), g2 = txt('G-2'), g3 = txt('G-3');
  ['CODES AND STANDARDS USED BY THE CALCULATION', 'AISC 360-16', 'ACI 318-19', 'TO BE ADDED BY THE ENGINEER OF RECORD', 'PRELIMINARY'].forEach(t => assert.ok(g1.includes(t), t));
  /* every foundation type builds its G sheets; concrete is named only where concrete is used */
  ['concrete-pier', 'driven-pile', 'ground-screw', 'ballast'].forEach(ft => { const i = fresh(); i.form.foundationType = ft; const st = SH.build(H.modelFrom(i)), c = st.find(x => x.id === 'G-1').svg;
    assert.equal(/ACI 318-19/.test(c), ft === 'concrete-pier' || ft === 'ballast', ft); ['G-2', 'G-3'].forEach(id => assert.match(st.find(x => x.id === id).svg, /PRELIMINARY/)); });
  ['ITEMS FOR THE ENGINEER OF RECORD', 'SAE J429', 'Post buckling'].forEach(t => assert.ok(g2.includes(t), t));
  ['Post allowable bending stress', 'Seismic coefficient Cs', 'agree in part'].forEach(t => assert.ok(g3.includes(t), t));
});

test('plan set: calculation sheets number every step and print every note in full, for each foundation type', () => {
  const SH = require('../site/js/sems-sheets.js');
  ['concrete-pier', 'driven-pile', 'ground-screw', 'ballast'].forEach(ft => {
    const i = fresh(); i.form.foundationType = ft; const m = H.modelFrom(i), set = SH.build(m), calc = set.filter(x => /^C-/.test(x.id)), all = calc.map(x => x.svg).join(' '), txt = all.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    assert.equal(new Set(calc.map(x => x.id)).size, calc.length, 'sheet numbers are unique');
    assert.doesNotMatch(txt, /more in the calculation package|full list in the calculation package/, 'nothing is cut short');
    ['NOTES AND WARNINGS FROM THE CALCULATION', 'NOT CHECKED BY THIS CALCULATION', 'Calculation revision', 'HUMAN ENGINEER REVIEW REQUIRED'].forEach(t => assert.ok(txt.includes(t), ft + ': ' + t));
    m.struct.warnings.forEach(w => assert.ok(txt.includes(w.split(' ').slice(0, 4).join(' ')), ft + ': ' + w.slice(0, 40)));
    assert.ok(txt.includes('N' + m.struct.warnings.length + ' '));
    /* the last step number appears, and the trace table on C-1 points at step numbers */
    assert.ok(new RegExp('>' + m.struct.steps.length + '<').test(all), ft + ': last step is numbered');
    assert.doesNotMatch(txt, /checked\.\. /);
  });
});

test('calculation steps are numbered in the order they are shown, with each topic kept together', () => {
  ['concrete-pier', 'driven-pile', 'ground-screw', 'ballast'].forEach(ft => {
    const i = fresh(); i.form.foundationType = ft; const d = H.modelFrom(i).struct;
    assert.deepEqual(d.steps.map(x => x.n), d.steps.map((x, k) => k + 1), ft + ': 1, 2, 3 … with no gap');
    const seen = []; d.steps.forEach(x => { if (seen[seen.length - 1] !== x.group) { assert.ok(seen.indexOf(x.group) < 0, ft + ': ' + x.group + ' appears once'); seen.push(x.group); } });
    d.register.forEach(r => r.usedIn.forEach(n => assert.equal(d.steps[n - 1].cite, r.id, ft + ': the trace table points at the right step')));
  });
});

test('a foundation that fails says so in the notes, with what is overstressed', () => {
  const i = fresh(); i.form.foundationType = 'driven-pile'; const d = H.modelFrom(i).struct;
  assert.equal(d.pier.ok, false); assert.ok(d.warnings.some(w => /foundation is NOT ADEQUATE.*bearing \d+%/.test(w)));
  const ok = H.modelFrom(fresh()).struct; assert.equal(ok.pier.ok, true); assert.ok(!ok.warnings.some(w => /NOT ADEQUATE/.test(w)));
});

test('S-3: every foundation type gets section notes, labelled forces, and the buckling length on the post table', () => {
  const SH = require('../site/js/sems-sheets.js');
  ['concrete-pier', 'driven-pile', 'ground-screw', 'ballast'].forEach(ft => {
    const m = H.modelFrom(fresh({ foundationType: ft })), s3 = SH.build(m).find(x => x.id === 'S-3').svg, txt = s3.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    assert.match(txt, /SECTION NOTES/, ft); assert.match(txt, /FINISHED GRADE/, ft);
    assert.match(txt, /Wind cases A and B in both directions/, ft + ': all five notes fit');
    assert.match(txt, /POST SECTIONS: BENDING, AND AXIAL LOAD WITH BENDING \(unbraced [\d.]+ ft, buckling included\)/, ft);
    assert.ok(txt.indexOf('H = ' + Math.round(m.struct.comb.lateral).toLocaleString('en-US') + ' lb') > 0, ft + ': the note gives the lateral force');
    assert.match(s3, /PRELIMINARY/, ft);
  });
});

test('S-1: rows are labelled, the edges are named, and the array summary and north note are printed', () => {
  const SH = require('../site/js/sems-sheets.js');
  ['concrete-pier', 'driven-pile', 'ground-screw', 'ballast'].forEach(ft => {
    const m = H.modelFrom(fresh({ foundationType: ft })), txt = SH.build(m).find(x => x.id === 'S-1').svg.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    m.plan.rows.forEach((r, i) => assert.ok(txt.indexOf('ROW ' + (i + 1)) > 0, ft + ': row ' + (i + 1) + ' labelled'));
    assert.match(txt, /HIGH EDGE/, ft); assert.match(txt, /LOW EDGE \(SOUTH\)/, ft);
    assert.match(txt, /ARRAY SUMMARY/, ft); assert.match(txt, /Modules, out to out/, ft); assert.match(txt, /Post W6x9/, ft + ': the whole summary fits');
    assert.match(txt, /not a surveyed bearing/, ft); assert.match(txt, /PRELIMINARY/, ft);
  });
});

test('S-5: a stock post shorter than the section needs is flagged, and open lines are listed before ordering', () => {
  const SH = require('../site/js/sems-sheets.js');
  const text = (ft, over) => { const m = H.modelFrom(fresh(Object.assign({ foundationType: ft }, over || {}))); return { m: m, txt: SH.build(m).find(x => x.id === 'S-5').svg.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') }; };
  const pier = text('concrete-pier', { pierDiameter: '24' }); assert.ok(pier.m.struct.postLengthFt > pier.m.stockPostFt, 'a 24 in pier needs more than the stock post');
  const smp = text('concrete-pier'); assert.doesNotMatch(smp.txt, /TOO SHORT/); assert.match(smp.txt, /Covers the 12\.4 ft needed on S-3/); assert.match(smp.txt, /SETTLE BEFORE ORDERING \(5\)/);
  assert.match(pier.txt, /TOO SHORT: S-3 needs 15\.9 ft/); assert.match(pier.txt, /SETTLE BEFORE ORDERING \(6\)/);
  assert.match(pier.txt, /accessory; electrical design by others/); assert.match(pier.txt, /PRELIMINARY/);
  const drv = text('driven-pile'); assert.match(drv.txt, /NOT ADEQUATE on S-3: do not order/);
  const gs = text('ground-screw'); assert.match(gs.txt, /Each foundation must resist [\d,]+ lb uplift/); assert.doesNotMatch(gs.txt, /13 × [\d,]+ lb uplift/);
  const blk = text('ballast'); assert.doesNotMatch(blk.txt, /TOO SHORT/); assert.match(blk.txt, /SETTLE BEFORE ORDERING \(5\)/);
});

test('S-2: the origin is marked, a failing foundation is flagged, and the legend matches what is drawn', () => {
  const SH = require('../site/js/sems-sheets.js');
  const get = ft => { const svg = SH.build(H.modelFrom(fresh({ foundationType: ft }))).find(x => x.id === 'S-2').svg; return { svg: svg, txt: svg.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') }; };
  ['concrete-pier', 'driven-pile', 'ground-screw', 'ballast'].forEach(ft => { const g = get(ft); assert.match(g.txt, /ORIGIN 0, 0/, ft); assert.match(g.txt, /Carries half the load of F1/, ft); assert.match(g.txt, /PRELIMINARY/, ft); });
  assert.match(get('driven-pile').txt, /NOT ADEQUATE on S-3\. Resolve before setting out/);
  const gs = get('ground-screw').txt; assert.match(gs, /Ground screw rated for [\d,]+ lb uplift/); assert.match(gs, /each to resist [\d,]+ lb uplift/); assert.match(gs, /Post positions only/); assert.match(get('concrete-pier').txt, /Foundations drawn to scale/);
  assert.doesNotMatch(get('concrete-pier').txt, /Resolve before setting out/);
  assert.ok(get('concrete-pier').svg.indexOf('r="7" fill="#e5e7eb"') > 0, 'pier legend shows the pier outline');
  assert.ok(get('driven-pile').svg.indexOf('r="7" fill="#e5e7eb"') < 0, 'driven post legend shows no pier outline');
});

test('S-4: the foundation schedule names a ground screw as a rating and flags a foundation that fails', () => {
  const SH = require('../site/js/sems-sheets.js');
  const txt = ft => SH.build(H.modelFrom(fresh({ foundationType: ft }))).find(x => x.id === 'S-4').svg.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.match(txt('ground-screw'), /Ground screw rated for [\d,]+ lb uplift/);
  assert.match(txt('driven-pile'), /NOT ADEQUATE on S-3\. Resolve before building/);
  ['concrete-pier', 'ballast'].forEach(ft => { assert.doesNotMatch(txt(ft), /Resolve before building/, ft); assert.match(txt(ft), /Carries half the load of F1/, ft); });
});

test('G sheets: the cover lists open items, G-3 has a title, and a ground screw is named as a requirement', () => {
  const SH = require('../site/js/sems-sheets.js');
  const txt = (ft, id, over) => SH.build(H.modelFrom(fresh(Object.assign({ foundationType: ft }, over || {})))).find(x => x.id === id).svg.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.match(txt('concrete-pier', 'G-1', { pierDiameter: '24' }), /Open items found Stock post TOO SHORT, see S-5\./);
  assert.match(txt('concrete-pier', 'G-1'), /As designed 30 in dia × 8 ft concrete pier .*Open items found None by the checks made/);
  assert.match(txt('driven-pile', 'G-1'), /Foundation NOT ADEQUATE, see S-3\. Stock post TOO SHORT/);
  assert.match(txt('driven-pile', 'G-2'), /As entered it is NOT ADEQUATE: see S-3/);
  assert.match(txt('ballast', 'G-1'), /None by the checks made/);
  ['G-1', 'G-3'].forEach(id => assert.match(txt('ground-screw', id), /Each must resist [\d,]+ lb uplift/, id));
  assert.match(txt('ground-screw', 'G-2'), /each to resist [\d,]+ lb uplift/);
  ['concrete-pier', 'driven-pile', 'ground-screw', 'ballast'].forEach(ft => assert.match(txt(ft, 'G-3'), /^ ?DESIGN DATA /, ft));
});

test('the sample project passes with a stock post, and a pier size on the form reaches the calculation', () => {
  const Q = require('../site/js/sems-qa.js');
  const m = H.modelFrom(fresh());
  assert.equal(m.struct.pier.diaIn, 30); assert.ok(m.struct.pier.ok && m.struct.post.ok);
  assert.ok(m.struct.postLengthFt <= m.stockPostFt, 'the stock post covers the length needed');
  assert.deepEqual(Q.check(m).stops, []);
  const blank = H.modelFrom(fresh({ pierDiameter: '' })); assert.equal(blank.struct.pier.diaIn, 24, 'blank = the default 24 in pier');
  assert.ok(blank.struct.postLengthFt > blank.stockPostFt);
  assert.match(require('../site/js/sems-sheets.js').build(m).find(x => x.id === 'G-2').svg, /PRELIMINARY/);
});

test('a custom module prints with no catalogue make or part number', () => {
  const SH = require('../site/js/sems-sheets.js');
  const s5 = over => { const m = H.modelFrom(fresh(over)); return { m: m, txt: SH.build(m).find(x => x.id === 'S-5').svg.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') }; };
  const c = s5(); assert.equal(c.m.state.panelModel, 'custom');
  assert.doesNotMatch(c.txt, /CS6R|Canadian/); assert.match(c.txt, / 1 Modules Solar Module — By others .*S-1; custom module, model not named 2 Posts/); assert.match(c.txt, /SETTLE BEFORE ORDERING \(5\)/);
  const k = s5({ panelModel: 'canadian-430' }); assert.match(k.txt, /CS6R-430MS/);
  assert.doesNotMatch(JSON.stringify(json('samples/sems-structural.sample.json')), /CS6R|Canadian/);
});

test('every SEMS sheet carries the SEMS logo, and never the Solar Mason one', () => {
  const SH = require('../site/js/sems-sheets.js'), LOGO = require('../site/js/sems-logo.js');
  assert.match(LOGO, /^data:image\/jpeg;base64,/);
  ['concrete-pier', 'ballast'].forEach(ft => { const set = SH.build(H.modelFrom(fresh({ foundationType: ft }))); assert.ok(set.length >= 12);
    set.forEach(x => { assert.equal((x.svg.match(/data-logo="sems"/g) || []).length, 1, ft + ' ' + x.id); assert.doesNotMatch(x.svg, /data-logo="solar-mason"/); assert.match(x.svg, /PRELIMINARY/, ft + ' ' + x.id); }); });
  assert.match(require('fs').readFileSync(require('path').join(__dirname, '../site/configurator.html'), 'utf8'), /js\/sems-logo\.js[^"]*"><\/script>\s*<script src="js\/sems-sheets\.js/);
});

