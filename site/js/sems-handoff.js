/* SEMS ⇄ Solar Mason hand-off package (schema version 2).
   One project in one data file, read and written by both tools. The schema is handoff/sems-solarmason.schema.json
   (a copy for the browser is in sems-handoff-schema.js); the written spec is handoff/README.md.

   build(model, opts)        the SEMS structural design as a package (plain object)
   exportPackage(model, opts) build + check against the schema; throws a clear error if the package is not valid
   validate(pkg)             { ok, errors }
   importPackage(textOrObj)  check a package from either tool against the schema (throws if not valid) and return
                             what the SEMS tool needs to open it: form, layout, structural inputs, electrical slot
   checkInverters(pkg)       is each inverter in the package the entity the inverter catalog says it is? Identity
                             only (unified ID and model name); SEMS checks nothing electrical. importPackage and
                             exportPackage both run it and refuse a package that names two different inverters as one.
   setInverterCatalog(doc)   the catalog to check against (data/ppnl-approved-inverters.json or its identity copy,
                             site/data/inverter-index.json). Under Node the identity copy is loaded by itself.
   modelFrom(inputs)         rebuild the sheet model from imported inputs, with the same engine the configurator uses

   The electrical slot belongs to Solar Mason. SEMS reads the module and the module count from it and writes the
   rest back exactly as it found it. Every package says PRELIMINARY and "engineer review required" until an
   engineer has verified every code value; nothing here is a sealed design.
   Lengths are inches unless the name says otherwise. x runs along the row (west to east), y from the front row back. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./sems-sheets.js'), require('./sems-schema.js'), require('./sems-handoff-schema.js'), require('./sems-structural.js'), require('./sems-engine.js'), require('./sems-inverters.js'), (function () { try { return require('../data/inverter-index.json'); } catch (e) { return null; } })());
  else root.SEMSHandoff = factory(root.SEMSSheets, root.SEMSSchema, root.SEMSHandoffSchema, root.SEMSStruct, null, root.SEMSInverters, null);
})(typeof self !== 'undefined' ? self : this, function (SH, SC, SCHEMA, ST, E, INV, INV_DOC) {
  'use strict';
  const FORMAT = 'sems-solarmason-handoff', SCHEMA_VERSION = '2.3.0', TOOL = 'SEMS Array Configurator';
  const UNITS = { length: 'in', force: 'lb', moment: 'lb-ft', pressure: 'psf', speed: 'mph' };
  const r = (v, p) => (typeof v === 'number' && isFinite(v)) ? +v.toFixed(p == null ? 3 : p) : null;
  const str = v => (v == null ? '' : String(v));
  const plain = v => JSON.parse(JSON.stringify(v === undefined ? null : v));
  /* the engine: passed in under Node, global functions in the configurator page */
  const eng = () => E || (typeof getSectionModuleCount === 'function' ? { getSectionModuleCount: getSectionModuleCount } : null);
  if (SC && SCHEMA) SC.compile(SCHEMA);

  /* Unified entity IDs, shared with Solar Mason and the future common database (docs/UNIFIED-BACKEND.md):
     a type prefix, an underscore, a 26-character lower-case ULID. Prefixes in use and reserved are listed here once. */
  const ID_PREFIXES = { project: 'prj', site: 'site', array: 'arr', row: 'row', section: 'sec', post: 'post', module: 'mod', inverter: 'inv', racking: 'rack', load: 'load', conductor: 'cond', package: 'pkg', calculation: 'calc', codeReference: 'ref',
    part: 'part', bom: 'bom', bomLine: 'boml', vendor: 'vnd', purchaseOrder: 'po', permit: 'prm', inspection: 'insp', priceSchedule: 'prc' };
  const RESERVED = ['pricing', 'procurement', 'construction'];
  const B32 = '0123456789abcdefghjkmnpqrstvwxyz', ID_RE = /^[a-z]{2,8}_[0-9a-hjkmnp-tv-z]{26}$/;
  function newId(entity, now, rnd) {
    const pre = ID_PREFIXES[entity]; if (!pre) throw new Error('No ID prefix is reserved for "' + entity + '". Add it to ID_PREFIXES and to docs/UNIFIED-BACKEND.md first.');
    let ms = now == null ? Date.now() : +now, time = ''; for (let i = 0; i < 10; i++) { time = B32[ms % 32] + time; ms = Math.floor(ms / 32); }
    const bytes = new Uint8Array(16); if (rnd) for (let i = 0; i < 16; i++) bytes[i] = Math.floor(rnd() * 256); else if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(bytes); else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
    let tail = ''; for (let i = 0; i < 16; i++) tail += B32[bytes[i] % 32];
    return pre + '_' + time + tail;
  }
  const isId = (v, entity) => typeof v === 'string' && ID_RE.test(v) && (!entity || v.indexOf(ID_PREFIXES[entity] + '_') === 0);

  /* where an item is made: { country, usMade, basis }; not recorded is never US-made */
  const origin = o => (o && typeof o === 'object' && /^[A-Z]{2}$/.test(o.country || '') || (o && o.usMade != null)) ? { country: /^[A-Z]{2}$/.test(o.country || '') ? o.country : null, usMade: o.usMade === true ? true : o.usMade === false ? false : null, basis: str(o.basis) } : { country: null, usMade: null, basis: 'not recorded' };
  const SEMS_ORIGIN = { country: 'US', usMade: true, basis: 'SEMS statement, Dec 29 2026' };

  function id(p, at) { let h = 2166136261; const s = str(p.name) + '|' + at; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return 'sems-' + at.replace(/[^0-9]/g, '').slice(0, 14) + '-' + ('0000000' + h.toString(16)).slice(-8); }

  /* ───────── export ───────── */
  function build(m, opts) {
    m = m || {}; opts = opts || {};
    const st = m.state || {}, pl = m.plan || { rows: [] }, d = m.struct || null, c = m.calc || {}, p = m.project || {}, pn = m.panel || {};
    const at = opts.exportedAt || new Date().toISOString().replace(/\.\d+Z$/, 'Z'), prelim = !d || d.preliminary;
    const lat = parseFloat(st.site && st.site.siteLatitude);
    const out = {
      format: FORMAT, schemaVersion: SCHEMA_VERSION,
      package: {
        id: opts.id || id(p, at), exportedAt: at, producer: { system: 'SEMS', tool: TOOL, version: ST ? 'calc ' + ST.CALC_REVISION : '' },
        direction: 'structural-to-electrical', status: prelim ? 'preliminary' : 'for-engineer-review', engineerReviewRequired: true,
        notices: [ST ? ST.statement(d) : 'PRELIMINARY. HUMAN ENGINEER REVIEW REQUIRED.', 'Structural design by the SEMS Array Configurator. Electrical design, where present, is by Solar Mason and is carried unchanged.'],
        basedOn: opts.basedOn || null
      },
      units: UNITS,
      project: { id: isId(opts.projectId, 'project') ? opts.projectId : null, name: str(p.name), customer: str(p.customer), site: str(p.site), address: str(p.address), job: str(p.job), preparedBy: str(p.by), date: str(p.date), notes: str(st.projectNotes), latitude: isFinite(lat) ? r(lat, 5) : null, longitude: null },
      module: (+st.panelWattage > 0 && +st.panelLength > 0 && +st.panelWidth > 0) ? { name: str(pn.name), id: str(st.panelModel), watts: r(+st.panelWattage, 1), lengthIn: r(+st.panelLength), widthIn: r(+st.panelWidth),
        weightLb: d && d.input ? r(+d.input.moduleLb > 0 ? +d.input.moduleLb : (d.input.panelLength * d.input.panelWidth / 144) * 2.5, 1) : null, weightAssumed: !(d && d.input && +d.input.moduleLb > 0), orientation: st.orientation === 'landscape' ? 'landscape' : 'portrait', origin: origin(opts.moduleOrigin || pn.origin) } : null,
      site: null,
      geometry: {
        modules: c.modules || pl.moduleCount || 0, dcKw: r(+c.dcKw, 3), tiltDeg: r(+st.tiltAngle, 2), groundClearanceIn: r(+st.groundClearance),
        sections: { avans8: c.count8 || 0, avans10: c.count10 || 0, total: pl.sectionCount || 0 }, posts: pl.postCount || 0,
        widthIn: r(pl.widthIn), depthIn: r(pl.depthIn), footprintSqFt: r(pl.footprintSqFt, 1),
        table: { depthOnGroundIn: r(pl.tableDepthIn), slopeLengthIn: r(pl.tableSlopeIn), riseIn: r(pl.tableRiseIn), modulesUpSlope: 2 },
        rowGapIn: r(pl.rowGapIn), rowPitchIn: r(pl.pitchIn), sectionGapIn: r(pl.sectionGapIn), moduleGapIn: r(+st.rowSpacing),
        rows: (pl.rows || []).map(row => ({
          index: row.index, yIn: r(row.yIn), depthIn: r(row.depthIn), modules: row.modules,
          postsXIn: (row.postsIn || []).map(x => r(x)),
          sections: (row.sections || []).map(s => ({ series: s.type === '8' ? 'Avans 8.0' : 'Avans 10.0', xIn: r(s.xIn), widthIn: r(s.widthIn), moduleXIn: r(s.moduleXIn), moduleWidthIn: r(s.moduleWidthIn), modulesAcross: s.panelsPerRow, modules: s.panelsPerRow * 2 }))
        })),
        stakeOut: null,
        shading: m.shade ? { latitude: r(m.shade.latitude, 4), groundCoverRatio: r(m.shade.groundCoverRatio, 3), minimumRowGapIn: m.shade.minGapIn ? { nineToThree: r(m.shade.minGapIn.nineToThree, 2), tenToTwo: r(m.shade.minGapIn.tenToTwo, 2) } : null, rearRowLossPct: r(m.shade.rearRowLossPct, 2), arrayLossPct: r(m.shade.arrayLossPct, 2) } : null
      },
      loads: null, members: null, structuralCalcs: null,
      electrical: opts.electrical ? plain(opts.electrical) : null,
      semsInputs: null
    };
    /* every post, as on sheet S-2: mark, coordinates from the south-west post, and type */
    if (SH && pl.rows && pl.rows.length) { try { out.geometry.stakeOut = { origin: 'south-west post', unit: 'in', posts: SH.posts(pl).map(q => ({ mark: q.mark, eastIn: r(q.eastIn, 2), northIn: r(q.northIn, 2), type: q.type, foundationMark: q.fdn || null })) }; } catch (e) { /* the layout is still in geometry.rows */ } }
    if (d) {
      const i = d.input || {}, mem = d.members || {}, u = v => (v == null || !isFinite(v) ? null : r(v, 3));
      out.site = { designCode: d.code ? d.code.label : null, loadsStandard: d.code ? 'ASCE ' + d.code.asce : null, riskCategory: i.riskCategory || 'II', exposure: i.exposureCat || 'C', windMph: r(d.V, 1), windFromAhjMph: r(d.Vahj, 1), stormCategory: i.stormCat ? String(i.stormCat) : null,
        kzt: r(+i.kzt || 1, 3), ke: r(+i.ke || 1, 3), groundSnowPsf: r(+i.snowLoad || 0, 1), frostDepthIn: r(+i.frostDepth || 0, 1), sds: r(+i.sds || 0, 3),
        soil: d.soil ? { class: d.soil.cls || null, bearingPsf: r(d.soil.bearingPsf, 0), lateralPsfPerFt: r(d.soil.lateralPsfPerFt, 0), unitWeightPcf: r(d.soil.unitWeightPcf, 0), frictionDeg: r(d.soil.frictionDeg, 1), isolatedPole: !!d.soil.isolatedPole, fromGeotechReport: !!i.geotechReport } : null };
      out.loads = {
        velocityPressurePsf: r(d.qh, 2),
        tributary: { postSpacingFt: r(d.geometry.spacingFt), slopeLengthFt: r(d.geometry.slopeFt), areaSf: r(d.geometry.areaSf, 1), pivotHeightFt: r(d.geometry.pivotFt), topEdgeFt: r(d.geometry.topFt) },
        perPost: { deadLb: r(d.loads.D, 0), snowLb: r(d.loads.snow, 0), snowPsf: r(d.loads.snowPsf, 1), windUpLb: r(d.loads.windUp, 0), windDownLb: r(d.loads.windDown, 0), windLateralLb: r(d.loads.H, 0), windBaseMomentLbFt: r(d.loads.Mbase, 0) },
        designForcesPerPost: d.comb ? { downLb: r(d.comb.down, 0), upliftLb: r(d.comb.uplift, 0), lateralLb: r(d.comb.lateral, 0), momentLbFt: r(d.comb.moment, 0) } : null,
        seismic: d.seismic ? { sds: r(d.seismic.sds, 3), importance: d.seismic.Ie, responseFactor: d.seismic.R, coefficient: r(d.seismic.Cs, 4), forceLb: r(d.seismic.E, 0), allowableStressForceLb: r(d.seismic.asd, 0), governsLateral: !!d.seismic.governs } : null,
        alongTheRow: d.along ? { forceLb: r(d.along.forceLb, 0), from: d.along.governs, momentLbFt: r(d.along.momentLbFt, 0), use: u(d.along.u), passes: !!d.along.ok } : null,
        postTypes: (d.postTypes || []).map(t => ({ id: t.id, label: t.label, shareOfInterior: t.share, downLb: r(t.downLb, 0), upliftLb: r(t.upliftLb, 0), lateralLb: r(t.lateralLb, 0), momentLbFt: r(t.momentLbFt, 0), alongLb: r(t.alongLb, 0) }))
      };
      out.members = {
        origin: SEMS_ORIGIN,
        post: { type: str(i.postType || st.postType), name: d.post ? d.post.name : null, lengthFt: r(d.postLengthFt, 2), stockLengthFt: m.stockPostFt != null ? r(+m.stockPostFt, 2) : null, sectionModulusIn3: d.post ? d.post.Sx : null, yieldKsi: d.post ? d.post.Fy : null, bendingUse: d.post ? u(d.post.u) : null, passes: d.post ? !!d.post.ok : null },
        foundation: { type: d.foundation.type, label: d.foundation.label, text: str(m.foundationText), sizedHere: !!d.foundation.calculated, diameterIn: d.pier ? r(d.pier.diaIn, 1) : null, depthFt: d.pier ? r(d.pier.depthFt, 2) : null, projectionIn: r(d.foundation.projectionIn, 1),
          concretePsi: d.foundation.concretePsi == null ? null : d.foundation.concretePsi, concretePcf: d.foundation.concretePcf == null ? null : d.foundation.concretePcf,
          use: d.pier ? { lateral: u(d.pier.uLateral), uplift: u(d.pier.uUplift), bearing: u(d.pier.uBearing), frost: u(d.pier.uFrost) } : null,
          block: d.block ? { lengthIn: r(d.block.lengthIn, 1), widthIn: r(d.block.widthIn, 1), heightIn: r(d.block.heightIn, 1), weightLb: r(d.block.weightLb, 0), cuYd: r(d.block.cuYd, 3), slidingFriction: d.block.mu, extraSafetyFactor: d.block.FS, use: { uplift: u(d.block.uUplift), sliding: u(d.block.uSliding), overturning: u(d.block.uOverturn), soilPressure: u(d.block.uBearing) }, governs: d.block.governs || null } : null,
          requiredCapacities: d.required ? { upliftLb: r(d.required.upliftLb, 0), downLb: r(d.required.downLb, 0), lateralLb: r(d.required.lateralLb, 0), momentLbFt: r(d.required.momentLbFt, 0), ballastLb: r(d.required.ballastLb, 0), ballastCuYd: r(d.required.ballastCuYd, 3) } : null,
          passes: d.pier ? !!d.pier.ok : (d.block ? !!d.block.ok : null) },
        rail: mem.rail ? { momentLbFt: r(mem.rail.momentLbFt, 0), loadPlf: r(mem.rail.wPlf, 1), spanFt: r(mem.rail.spanFt), sectionModulusIn3: mem.rail.Sx, allowableKsi: mem.rail.FbKsi, use: u(mem.rail.u), checked: mem.rail.u != null } : null,
        pivotBolt: mem.pivotBolt ? { forceLb: r(mem.pivotBolt.forceLb, 0), shearPlanes: 2, diameterIn: mem.pivotBolt.diaIn, grade: mem.pivotBolt.diaIn ? mem.pivotBolt.grade : null, use: u(mem.pivotBolt.u), checked: mem.pivotBolt.u != null } : null,
        brace: mem.brace ? { forceLb: r(mem.brace.forceLb, 0), legIn: r(mem.brace.legIn, 2), allowableLb: mem.brace.allowLb, use: u(mem.brace.u), checked: mem.brace.u != null } : null,
        sway: d.deflection ? { atPivotIn: r(d.deflection.swayIn, 2), heightOverSway: r(d.deflection.ratio, 0) } : null,
        blockConcrete: d.block && d.block.concrete ? { bendingLbFt: r(d.block.concrete.MuLbFt, 0), unreinforcedStrengthLbFt: r(d.block.concrete.plainLbFt, 0), use: u(d.block.concrete.uPlain), minBarAreaAlongIn2: r(d.block.concrete.asLongIn2), minBarAreaAcrossIn2: r(d.block.concrete.asCrossIn2) } : null
      };
      out.structuralCalcs = {
        preliminary: !!d.preliminary, engineerReviewRequired: true, calcRevision: ST ? ST.CALC_REVISION : '', statement: ST ? ST.statement(d) : 'PRELIMINARY. HUMAN ENGINEER REVIEW REQUIRED.',
        adoptedCode: d.code ? { id: d.code.id, label: d.code.label, loadsStandard: 'ASCE ' + d.code.asce, tablesUsed: 'ASCE ' + d.code.tables, tablesMatch: !!d.code.matches } : null,
        passes: !!d.ok, warnings: (d.warnings || []).slice(), notChecked: ST && ST.NOT_CHECKED ? ST.NOT_CHECKED.slice() : [],
        summary: ST && ST.summary ? ST.summary(d).map(x => ({ check: x.check, demand: x.demand, capacity: x.capacity, use: x.use, result: x.result, references: x.references })) : [],
        codeReferences: (d.register || []).map(x => ({ id: x.id, cite: x.cite, title: str(x.title), text: str(x.text) + (x.note ? ' ' + x.note : ''), status: x.status === 'verified' ? 'verified' : 'unverified', verifiedBy: x.status === 'verified' ? (x.verifiedBy || null) : null, verifiedOn: x.status === 'verified' ? (x.verifiedOn || null) : null,
          comparison: x.comparison ? { level: x.comparison.level, result: x.comparison.result, source: str(x.comparison.source), on: str(x.comparison.on), by: str(x.comparison.by), note: str(x.comparison.note) } : null, usedIn: (x.usedIn || []).slice() })),
        steps: (d.steps || []).map((x, k) => ({ number: x.n || k + 1, group: str(x.group), title: str(x.title), formula: str(x.formula), numbers: str(x.sub), value: typeof x.value === 'number' ? (isFinite(x.value) ? x.value : String(x.value)) : str(x.value), unit: str(x.unit), reference: x.cite || null })),
        issue: m.issue ? { revision: m.issue.open ? m.issue.open.rev : null, workingCopy: !m.issue.open, history: (m.issue.history || []).filter(x => x.rev).map(x => ({ revision: x.rev, date: x.date || null, description: x.desc || null })) } : null
      };
      /* what SEMS needs to reopen the project exactly */
      out.semsInputs = { form: plain(formOf(st)), layout: (pl.rows || []).map(row => (row.sections || []).map(s => (s.type === '8' ? '8' : '10'))), structural: plain(i), moduleName: str(pn.name), latitude: isFinite(lat) ? lat : null };
      if (!out.semsInputs.layout.length) out.semsInputs = null;
    }
    if (opts.extensions) out.extensions = plain(opts.extensions);
    RESERVED.forEach(k => { if (opts[k] != null) out[k] = plain(opts[k]); });      /* not SEMS data: carried unchanged */
    return out;
  }
  /* the form fields only: no layout objects or anything the page adds while it runs */
  function formOf(st) { const o = {}; Object.keys(st || {}).forEach(k => { const v = st[k]; if (k === 'layout' || typeof v === 'function') return; if (v === null || typeof v !== 'object' || k === 'site') o[k] = v; }); return o; }

  function validate(pkg) {
    if (!SC || !SCHEMA) return { ok: false, errors: [{ path: '/', message: 'the schema checker is not loaded' }] };
    const res = SC.validate(SCHEMA, pkg);
    /* rules the schema language cannot say */
    if (res.ok) {
      const e = res.errors, g = pkg.geometry, sc = pkg.structuralCalcs;
      if (pkg.package.direction === 'structural-to-electrical' && !sc) e.push({ path: '/structuralCalcs', message: 'is required in a structural-to-electrical package' });
      if (pkg.package.direction === 'electrical-to-structural' && !pkg.electrical) e.push({ path: '/electrical', message: 'is required in an electrical-to-structural package' });
      if (sc) {
        const ids = {}; sc.codeReferences.forEach(x => { ids[x.id] = x; });
        sc.steps.forEach((s, i) => { if (s.reference && !ids[s.reference]) e.push({ path: '/structuralCalcs/steps/' + i + '/reference', message: 'names "' + s.reference + '", which is not in codeReferences' }); });
        sc.summary.forEach((s, i) => s.references.forEach(x => { if (!ids[x] && !(ST && ST.CODE_REGISTER[x])) e.push({ path: '/structuralCalcs/summary/' + i + '/references', message: 'names "' + x + '", which is not a known code reference' }); }));
        const open = sc.codeReferences.some(x => x.status !== 'verified');
        if (open && !sc.preliminary) e.push({ path: '/structuralCalcs/preliminary', message: 'must be true while any code reference is unverified' });
        if (sc.preliminary && pkg.package.status !== 'preliminary') e.push({ path: '/package/status', message: 'must be "preliminary" while the structural calculation is preliminary' });
        if (!g) e.push({ path: '/geometry', message: 'is required when structuralCalcs is present' });
        if (!pkg.loads) e.push({ path: '/loads', message: 'is required when structuralCalcs is present' });
        if (!pkg.members) e.push({ path: '/members', message: 'is required when structuralCalcs is present' });
      }
      if (g) { const sum = g.rows.reduce((a, row) => a + row.sections.reduce((b, s) => b + (s.modules || 0), 0), 0); if (sum && g.modules && sum !== g.modules) e.push({ path: '/geometry/modules', message: 'is ' + g.modules + ' but the sections add up to ' + sum }); }
      res.ok = e.length === 0;
    }
    return res;
  }
  /* ───────── inverter identity against the catalog ───────── */
  let invIndex = null, invInfo = null;
  function setInverterCatalog(doc) {
    if (!doc) { invIndex = null; invInfo = null; return { ok: true, families: 0 }; }
    if (!INV) return { ok: false, errors: ['the inverter catalog code is not loaded'] };
    const full = doc.format !== 'sems-inverter-index', chk = full ? INV.check(doc) : checkIndex(doc);
    if (!chk.ok) { invIndex = null; invInfo = null; return chk; }
    invIndex = INV.index(doc); invInfo = { catalog: doc.catalog || null, listDated: (doc.source || {}).documentLastUpdated || null, families: doc.families.length };
    return { ok: true, families: doc.families.length };
  }
  /* the identity copy is checked for what the identity check relies on: sound IDs, no ID or model twice */
  function checkIndex(doc) {
    const errors = [], ids = new Set(), models = new Set();
    if (!doc || !Array.isArray(doc.families) || !doc.families.length) return { ok: false, errors: ['not an inverter index: no families'] };
    doc.families.forEach(f => { if (!f || !INV.ID_RE.test(String(f.id))) { errors.push('a family without a sound ID'); return; } if (ids.has(f.id)) errors.push(f.id + ' is used twice'); ids.add(f.id);
      (f.models || []).forEach(m => { const k = INV.norm(m && m.model); if (!k) { errors.push(f.id + ' has a model without a name'); return; } if (models.has(k)) errors.push('model "' + m.model + '" is in two families'); models.add(k); }); });
    return { ok: errors.length === 0, errors: errors };
  }
  function inverterCatalog() { return invInfo ? Object.assign({}, invInfo) : null; }
  /* { checked, ok, errors[], notes[], items[], catalog } — checked is false when no catalog is loaded */
  function checkInverters(pkg) {
    const list = pkg && pkg.electrical && pkg.electrical.equipment && pkg.electrical.equipment.inverters;
    if (!Array.isArray(list) || !list.length) return { checked: !!invIndex, ok: true, errors: [], notes: [], items: [], catalog: inverterCatalog() };
    if (!invIndex) return { checked: false, ok: true, errors: [], notes: ['The inverter catalog is not loaded, so the inverters in this package were not checked against it. They are carried as written.'], items: [], catalog: null };
    const res = INV.checkItems(invIndex, list); res.checked = true; res.catalog = inverterCatalog(); return res;
  }
  if (INV && INV_DOC) setInverterCatalog(INV_DOC);

  function fail(what, errors) { const err = new Error(what + '\n' + SC.explain(errors)); err.errors = errors; err.code = 'SEMS_HANDOFF_INVALID'; return err; }
  function exportPackage(m, opts) {
    const pkg = build(m, opts), v = validate(pkg);
    if (!v.ok) throw fail('The hand-off package was not written: it does not match the schema (' + v.errors.length + ' problem' + (v.errors.length === 1 ? '' : 's') + ').', v.errors);
    const inv = checkInverters(pkg);
    if (!inv.ok) throw fail('The hand-off package was not written: an inverter in it does not agree with the inverter catalog (' + inv.errors.length + ' problem' + (inv.errors.length === 1 ? '' : 's') + ').', inv.errors);
    return pkg;
  }

  /* ───────── import ───────── */
  function importPackage(input) {
    let pkg = input;
    if (typeof input === 'string') { try { pkg = JSON.parse(input); } catch (e) { const err = new Error('This is not a hand-off package: the file is not valid JSON (' + e.message + ').'); err.code = 'SEMS_HANDOFF_INVALID'; err.errors = [{ path: '/', message: 'not valid JSON' }]; throw err; } }
    if (!pkg || typeof pkg !== 'object' || Array.isArray(pkg)) throw fail('This is not a hand-off package.', [{ path: '/', message: 'must be an object' }]);
    if (pkg.format === 'sems-structural-design') throw fail('This is an older SEMS design file (version 1). Open the project in the SEMS tool and save the hand-off package again.', [{ path: '/format', message: 'is the version 1 format, which is no longer read' }]);
    if (pkg.format === FORMAT && typeof pkg.schemaVersion === 'string' && !/^2\./.test(pkg.schemaVersion)) throw fail('This package was written for schema version ' + pkg.schemaVersion + '. This tool reads version 2.', [{ path: '/schemaVersion', message: 'must be 2.x.y, found ' + pkg.schemaVersion }]);
    const v = validate(pkg);
    if (!v.ok) throw fail('The hand-off package was not opened: it does not match the schema (' + v.errors.length + ' problem' + (v.errors.length === 1 ? '' : 's') + ').', v.errors);
    const inv = checkInverters(pkg);
    if (!inv.ok) throw fail('The hand-off package was not opened: an inverter in it does not agree with the inverter catalog (' + inv.errors.length + ' problem' + (inv.errors.length === 1 ? '' : 's') + '). The inverter catalog gives every inverter one ID, the same in SEMS and Solar Mason.', inv.errors);
    const notes = [], p = pkg.project, mod = pkg.module, el = pkg.electrical, s = pkg.site, own = pkg.semsInputs;
    let form, layout, structural = null, exact = false;
    if (own) {                                             /* a SEMS project coming back: reopen it exactly */
      form = plain(own.form); layout = own.layout.map(row => row.slice()); structural = plain(own.structural); exact = true;
    } else {                                               /* electrical first: start a structural project from it */
      form = {};
      if (mod) { form.panelModel = mod.id || 'custom'; form.panelWattage = mod.watts; form.panelLength = mod.lengthIn; form.panelWidth = mod.widthIn; form.orientation = mod.orientation || 'portrait'; }
      else notes.push('The package names no module. Pick the module before laying out the array.');
      const site = {};
      if (s) {
        const put = (k, x) => { if (x != null && x !== '') site[k] = String(x); };
        put('windSpeed', s.windMph != null ? s.windMph : s.windFromAhjMph); put('exposureCat', s.exposure); put('riskCategory', s.riskCategory); put('kzt', s.kzt); put('ke', s.ke); put('snowLoad', s.groundSnowPsf); put('frostDepth', s.frostDepthIn); put('sds', s.sds); put('stormCat', s.stormCategory);
        if (s.soil) { put('soilClass', s.soil.class); put('bearingPressure', s.soil.bearingPsf); put('lateralSoilPressure', s.soil.lateralPsfPerFt); put('soilUnitWeight', s.soil.unitWeightPcf); if (s.soil.fromGeotechReport != null) site.geotechReport = !!s.soil.fromGeotechReport; }
      } else notes.push('The package has no site data. Enter wind speed, exposure, snow, frost and soil before relying on the structural result.');
      if (p.latitude != null) site.siteLatitude = String(p.latitude);
      if (mod && mod.weightLb && !mod.weightAssumed) site.moduleWeight = String(mod.weightLb);
      form.site = site;
      layout = startLayout(el, mod, notes);
    }
    /* the project identity always comes from the package */
    Object.assign(form, { projectName: p.name, customerName: str(p.customer), siteName: str(p.site), siteAddress: str(p.address), jobNumber: str(p.job), preparedBy: str(p.preparedBy), projectDate: str(p.date) });
    if (!exact || form.projectNotes === undefined) form.projectNotes = str(p.notes);
    if (el) notes.push('Electrical design by Solar Mason is carried with the project (' + el.arrayLayout.moduleCount + ' modules' + (el.equipment.inverters && el.equipment.inverters.length ? ', ' + el.equipment.inverters.map(x => x.quantity + ' × ' + x.model).join(', ') : '') + '). The SEMS tool does not check it.');
    if (inv.items.length && inv.items.every(x => x.status === 'same')) notes.push((inv.items.length === 1 ? 'The inverter is' : 'All ' + inv.items.length + ' inverters are') + ' in the inverter catalog under the ID the package carries: the same inverter here and in Solar Mason. This is a check of identity, not an electrical check.');
    inv.notes.forEach(n => notes.push(n));
    return { inverters: inv, package: pkg, direction: pkg.package.direction, producer: pkg.package.producer.system, packageId: pkg.package.id, projectId: p.id || null, moduleOrigin: mod && mod.origin ? plain(mod.origin) : null, exact: exact, form: form, layout: layout, structural: structural, electrical: el ? plain(el) : null,
      moduleName: own && own.moduleName ? own.moduleName : (mod && mod.name) || '', extensions: pkg.extensions ? plain(pkg.extensions) : null, pricing: pkg.pricing ? plain(pkg.pricing) : null, procurement: pkg.procurement ? plain(pkg.procurement) : null, construction: pkg.construction ? plain(pkg.construction) : null, notes: notes };
  }
  /* A first layout for an electrical-first project: Avans 10.0 sections, enough for the module count,
     following the rows Solar Mason asked for when it gave them, otherwise up to 8 sections a row. */
  function startLayout(el, mod, notes) {
    if (!el) return [['10']];
    const en = eng(), per = en && mod ? en.getSectionModuleCount('10', mod.widthIn).modules : 0;
    if (!(per > 0)) { notes.push('A starting layout could not be worked out from the module size. Lay the array out by hand.'); return [['10']]; }
    const want = el.arrayLayout.rows && el.arrayLayout.rows.length ? el.arrayLayout.rows.map(x => x.modules) : null, rows = [];
    if (want) want.forEach(nMod => rows.push(Array.from({ length: Math.max(1, Math.ceil(nMod / per)) }, () => '10')));
    else { let left = Math.ceil(el.arrayLayout.moduleCount / per); const perRow = left <= 8 ? left : Math.ceil(left / Math.ceil(left / 8)); while (left > 0) { rows.push(Array.from({ length: Math.min(perRow, left) }, () => '10')); left -= perRow; } }
    const placed = rows.reduce((a, row) => a + row.length, 0) * per;
    notes.push('Starting layout: ' + rows.length + ' row' + (rows.length === 1 ? '' : 's') + ' of Avans 10.0 sections holding ' + placed + ' modules for the ' + el.arrayLayout.moduleCount + ' in the electrical design' + (placed !== el.arrayLayout.moduleCount ? ' (a section holds ' + per + ', so the counts differ: adjust the layout or the electrical design)' : '') + '.');
    return rows;
  }

  /* ───────── the sheet model from imported inputs (the same steps the configurator page takes) ───────── */
  function modelFrom(imp, opts) {
    const en = eng(); if (!en || !en.buildSitePlan) throw new Error('modelFrom runs outside the page (Node). In the configurator the page itself rebuilds the project from the imported form and layout.');
    opts = opts || {};
    const st = Object.assign({ panelWattage: 430, panelLength: 74.8, panelWidth: 41.3, tiltAngle: 25, groundClearance: 24, rowSpacing: 6, sectionSpacing: 6, layoutRowGap: 300, foundationType: 'driven-pile', postType: 'w6x9', postLength: 'series', wasteFactor: 3, orientation: 'portrait' }, plain(imp.form));
    const layout = imp.layout.map((row, i) => ({ rowId: i + 1, sections: row.map((t, k) => ({ id: 's' + (i + 1) + '-' + (k + 1), type: t })) }));
    const plan = en.buildSitePlan(st, layout), c = en.calculateProjectTotals(st, layout);
    const type = c.count10 > 0 ? '10' : '8';
    let sIn = imp.structural ? plain(imp.structural) : null;
    if (!sIn) {                                            /* electrical-first: the structural inputs from the form and the site fields, defaults elsewhere */
      const f = st.site || {}, num = (k, dflt) => (f[k] === undefined || f[k] === '' || !isFinite(+f[k]) ? dflt : +f[k]);
      let dead = null; try { if (en.buildLoadGeometry) { const g = en.buildLoadGeometry(st, c); if (g && g.sectionType === type) dead = g.sectionDeadLb; } } catch (e) { dead = null; }
      sIn = { panelLength: +st.panelLength, panelWidth: +st.panelWidth, moduleLb: num('moduleWeight', null), tiltAngle: +st.tiltAngle, groundClearance: +st.groundClearance, rowSpacing: +st.rowSpacing, sectionType: type, sectionDeadLb: num('moduleWeight', null) ? null : dead,
        windSpeed: num('windSpeed', 115), exposureCat: f.exposureCat || 'C', kzt: num('kzt', 1), ke: num('ke', 1), riskCategory: f.riskCategory || 'II', stormCat: f.stormCat || '', snowLoad: num('snowLoad', 0), frostDepth: num('frostDepth', 0),
        soilClass: f.soilClass || 'SM', bearingPressure: num('bearingPressure', 1500), lateralSoilPressure: num('lateralSoilPressure', 150), soilUnitWeight: num('soilUnitWeight', 110), postType: st.postType, foundationType: st.foundationType, geotechReport: !!f.geotechReport, sds: num('sds', 0), designCode: f.designCode || 'IBC-2021' };
      /* Foundation sizes entered on the form (same field names as the Structural card). Blank = let the calculation size it. */
      [['pierDiameter', 'pierDiameterIn'], ['pierDepth', 'pierDepthFt'], ['blockLength', 'blockLengthIn'], ['blockWidth', 'blockWidthIn'], ['blockHeight', 'blockHeightIn']].forEach(k => { const v = st[k[0]]; if (v !== undefined && v !== null && v !== '' && isFinite(+v) && +v > 0) sIn[k[1]] = +v; });
    }
    const d = ST.design(sIn), lat = imp.package && imp.package.semsInputs ? imp.package.semsInputs.latitude : parseFloat(st.site && st.site.siteLatitude);
    let shade = null; try { if (lat != null && isFinite(lat) && plan.rows.length) shade = en.calcShading({ latitude: lat, tiltAngle: st.tiltAngle, panelLength: st.panelLength, rowSpacing: st.rowSpacing, layoutRowGap: st.layoutRowGap, rearShare: en.rearRowShare(plan) }); } catch (e) { shade = null; }
    let stock = null; try { stock = en.postLengthFor(st, type); } catch (e) { stock = null; }
    const bom = []; try { const g = en.aggregateBomLines(en.generateBom(st, c)); en.CATEGORY_ORDER.forEach(k => (g[k] || []).forEach(l => bom.push({ key: l.key, category: l.category, item: l.item, partNumber: l.partNumber, unit: l.unit, baseQty: l.baseQty, wastePct: l.wastePct, finalQty: l.finalQty, weightLb: l.weightLb, qtyBasis: l.qtyBasis }))); } catch (e) { /* the parts list is not part of the package */ }
    return {
      project: { name: st.projectName, customer: st.customerName, site: st.siteName, address: st.siteAddress, job: st.jobNumber, by: st.preparedBy, date: st.projectDate },
      state: st, panel: { name: imp.moduleName || 'Custom module' }, plan: plan, struct: d, shade: shade, foundationText: ST.foundationText(d),
      stockPostFt: d.foundation.type !== 'ballast' && d.foundation.type !== 'ground-screw' ? stock : null, bom: bom,
      calc: { modules: c.totalPanels, dcKw: c.totalDcKw, count8: c.count8, count10: c.count10, rackLb: d.input && d.input.rackLbPerSection ? Math.round(d.input.rackLbPerSection * c.sectionCount) : 0 },
      issue: opts.issue || null
    };
  }
  /* Export, read back, export again. Returns the list of differences; an empty list is a clean round trip. */
  function roundTrip(pkg) {
    const imp = importPackage(pkg), iss = pkg.structuralCalcs && pkg.structuralCalcs.issue;
    const issue = iss ? { open: iss.workingCopy ? null : { rev: iss.revision }, history: iss.history.map(x => ({ rev: x.revision, date: x.date, desc: x.description })) } : null;
    const again = exportPackage(modelFrom(imp, { issue: issue }), { exportedAt: pkg.package.exportedAt, id: pkg.package.id, basedOn: pkg.package.basedOn, projectId: imp.projectId, moduleOrigin: imp.moduleOrigin, pricing: imp.pricing, procurement: imp.procurement, construction: imp.construction, electrical: imp.electrical, extensions: imp.extensions });
    return { package: again, differences: diff(pkg, again, '') };
  }
  function diff(a, b, path) {
    if (a === b) return [];
    if (a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)) {
      const keys = Array.isArray(a) ? Array.from({ length: Math.max(a.length, b.length) }, (_, i) => i) : Array.from(new Set(Object.keys(a).concat(Object.keys(b))));
      return keys.reduce((out, k) => out.concat(diff(a[k], b[k], path + '/' + k)), []);
    }
    return [{ path: path || '/', was: a === undefined ? '(missing)' : a, now: b === undefined ? '(missing)' : b }];
  }
  return { FORMAT: FORMAT, SCHEMA_VERSION: SCHEMA_VERSION, SCHEMA: SCHEMA, build: build, exportPackage: exportPackage, validate: validate, importPackage: importPackage, modelFrom: modelFrom, roundTrip: roundTrip, diff: diff, checkInverters: checkInverters, setInverterCatalog: setInverterCatalog, inverterCatalog: inverterCatalog, newId: newId, isId: isId, ID_PREFIXES: ID_PREFIXES };
});
