/* SEMS → Solar Mason hand-off file.
   The SEMS tool is structural only. This builds one plain data file that describes the finished structural
   design (project, module, array geometry with every post and section position, site, loads, foundation, post)
   so the electrical design, 3D model and permit-ready plan set can be done in Solar Mason without re-entering anything.
   Pure function: build(model) takes the same model the engineering sheets use and returns a plain object.
   All lengths are inches unless the name says otherwise. Positions use x along the row (west to east) and
   y from the front row toward the back, both from the array's front-left corner. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./sems-sheets.js'));
  else root.SEMSHandoff = factory(root.SEMSSheets);
})(typeof self !== 'undefined' ? self : this, function (SH) {
  'use strict';
  const FORMAT = 'sems-structural-design', VERSION = 1;
  const r = (v, p) => (typeof v === 'number' && isFinite(v)) ? +v.toFixed(p == null ? 3 : p) : null;

  function build(m) {
    m = m || {};
    const st = m.state || {}, pl = m.plan || { rows: [] }, d = m.struct || null, c = m.calc || {}, p = m.project || {}, pn = m.panel || {};
    const out = {
      format: FORMAT, version: VERSION, units: { length: 'in', force: 'lb', moment: 'lb-ft', pressure: 'psf', speed: 'mph' },
      status: (!d || d.preliminary) ? 'preliminary' : 'calculated',
      scope: { structural: 'SEMS Array Configurator', electrical: 'not designed: to be done in Solar Mason', permitSet: 'to be completed in Solar Mason' },
      project: { name: p.name || '', customer: p.customer || '', site: p.site || '', address: p.address || '', job: p.job || '', preparedBy: p.by || '', date: p.date || '' },
      module: { name: pn.name || '', id: st.panelModel || '', watts: r(+st.panelWattage, 1), lengthIn: r(+st.panelLength), widthIn: r(+st.panelWidth), weightLb: d && d.input ? r(+d.input.moduleLb > 0 ? +d.input.moduleLb : (d.input.panelLength * d.input.panelWidth / 144) * 2.5, 1) : null, weightAssumed: !(d && d.input && +d.input.moduleLb > 0), orientation: st.orientation || 'portrait' },
      array: {
        modules: c.modules || pl.moduleCount || 0, dcKw: r(+c.dcKw, 3), tiltDeg: r(+st.tiltAngle, 2), groundClearanceIn: r(+st.groundClearance),
        sections: { avans8: c.count8 || 0, avans10: c.count10 || 0, total: pl.sectionCount || 0 }, posts: pl.postCount || 0,
        widthIn: r(pl.widthIn), depthIn: r(pl.depthIn), footprintSqFt: r(pl.footprintSqFt, 1),
        table: { depthOnGroundIn: r(pl.tableDepthIn), slopeLengthIn: r(pl.tableSlopeIn), riseIn: r(pl.tableRiseIn), modulesUpSlope: 2 },
        rowGapIn: r(pl.rowGapIn), rowPitchIn: r(pl.pitchIn), sectionGapIn: r(pl.sectionGapIn), moduleGapIn: r(+st.rowSpacing),
        rows: (pl.rows || []).map(row => ({
          index: row.index, yIn: r(row.yIn), depthIn: r(row.depthIn), modules: row.modules,
          postsXIn: (row.postsIn || []).map(x => r(x)),
          sections: (row.sections || []).map(s => ({ series: s.type === '8' ? 'Avans 8.0' : 'Avans 10.0', xIn: r(s.xIn), widthIn: r(s.widthIn), moduleXIn: r(s.moduleXIn), moduleWidthIn: r(s.moduleWidthIn), modulesAcross: s.panelsPerRow, modules: s.panelsPerRow * 2 }))
        }))
      },
      site: null, structural: null,
      shading: m.shade ? { latitude: r(m.shade.latitude, 4), groundCoverRatio: r(m.shade.groundCoverRatio, 3), minimumRowGapIn: m.shade.minGapIn ? { nineToThree: m.shade.minGapIn.nineToThree, tenToTwo: m.shade.minGapIn.tenToTwo } : null, rearRowLossPct: r(m.shade.rearRowLossPct, 2), arrayLossPct: r(m.shade.arrayLossPct, 2) } : null,
      electrical: null
    };
    if (d) {
      const i = d.input || {};
      out.site = { windMph: r(d.V, 1), windFromAhjMph: r(d.Vahj, 1), stormCategory: i.stormCat || null, exposure: i.exposureCat || null, groundSnowPsf: r(+i.snowLoad, 1), frostDepthIn: r(+i.frostDepth, 1), soil: d.soil ? { class: d.soil.cls, bearingPsf: r(d.soil.bearingPsf, 0), lateralPsfPerFt: r(d.soil.lateralPsfPerFt, 0), fromGeotechReport: !!i.geotechReport } : null };
      out.structural = {
        preliminary: !!d.preliminary, unverifiedReferences: (d.unverified || []).map(u => u.cite || u.id || String(u)),
        verifiedReferences: (d.register || []).filter(x => x.status === 'verified').map(x => ({ reference: x.cite, by: x.verifiedBy || null, on: x.verifiedOn || null })),
        members: d.members ? {
          rail: { momentLbFt: r(d.members.rail.momentLbFt, 0), loadPlf: r(d.members.rail.wPlf, 1), spanFt: r(d.members.rail.spanFt), sectionModulusIn3: d.members.rail.Sx, allowableKsi: d.members.rail.FbKsi, use: d.members.rail.u == null ? null : r(d.members.rail.u, 3), checked: d.members.rail.u != null },
          pivotBolt: { forceLb: r(d.members.pivotBolt.forceLb, 0), shearPlanes: 2, diameterIn: d.members.pivotBolt.diaIn, grade: d.members.pivotBolt.diaIn ? d.members.pivotBolt.grade : null, use: d.members.pivotBolt.u == null ? null : r(d.members.pivotBolt.u, 3), checked: d.members.pivotBolt.u != null }
        } : null,
        adoptedCode: d.code ? { id: d.code.id, label: d.code.label, loadsStandard: 'ASCE ' + d.code.asce, tablesUsed: 'ASCE ' + d.code.tables, tablesMatch: !!d.code.matches } : null,
        seismic: d.seismic ? { sds: r(d.seismic.sds, 3), importance: d.seismic.Ie, responseFactor: d.seismic.R, coefficient: r(d.seismic.Cs, 4), forceLb: r(d.seismic.E, 0), allowableStressForceLb: r(d.seismic.asd, 0), governsLateral: !!d.seismic.governs } : null,
        alongTheRow: d.along ? { forceLb: r(d.along.forceLb, 0), from: d.along.governs, momentLbFt: r(d.along.momentLbFt, 0), use: r(d.along.u, 3), passes: !!d.along.ok } : null,
        brace: d.members && d.members.brace ? { forceLb: r(d.members.brace.forceLb, 0), legIn: r(d.members.brace.legIn, 2), allowableLb: d.members.brace.allowLb, use: d.members.brace.u == null ? null : r(d.members.brace.u, 3), checked: d.members.brace.u != null } : null,
        sway: d.deflection ? { atPivotIn: r(d.deflection.swayIn, 2), heightOverSway: r(d.deflection.ratio, 0) } : null,
        postTypes: (d.postTypes || []).map(t => ({ id: t.id, label: t.label, shareOfInterior: t.share, downLb: r(t.downLb, 0), upliftLb: r(t.upliftLb, 0), lateralLb: r(t.lateralLb, 0), momentLbFt: r(t.momentLbFt, 0), alongLb: r(t.alongLb, 0) })),
        blockConcrete: d.block && d.block.concrete ? { bendingLbFt: r(d.block.concrete.MuLbFt, 0), unreinforcedStrengthLbFt: r(d.block.concrete.plainLbFt, 0), use: r(d.block.concrete.uPlain, 3), minBarAreaAlongIn2: r(d.block.concrete.asLongIn2), minBarAreaAcrossIn2: r(d.block.concrete.asCrossIn2) } : null,
        velocityPressurePsf: r(d.qh, 2), tributary: { postSpacingFt: r(d.geometry.spacingFt), slopeLengthFt: r(d.geometry.slopeFt), areaSf: r(d.geometry.areaSf, 1) },
        loadsPerPost: { deadLb: r(d.loads.D, 0), snowLb: r(d.loads.snow, 0), windUpLb: r(d.loads.windUp, 0), windDownLb: r(d.loads.windDown, 0), windLateralLb: r(d.loads.H, 0), windBaseMomentLbFt: r(d.loads.Mbase, 0) },
        designForcesPerPost: d.comb ? { downLb: r(d.comb.down, 0), upliftLb: r(d.comb.uplift, 0), lateralLb: r(d.comb.lateral, 0), momentLbFt: r(d.comb.moment, 0) } : null,
        foundation: { type: d.foundation.type, label: d.foundation.label, text: m.foundationText || '', sizedHere: !!d.foundation.calculated, diameterIn: d.pier ? r(d.pier.diaIn, 1) : null, depthFt: d.pier ? r(d.pier.depthFt, 2) : null, projectionIn: r(d.foundation.projectionIn, 1), concretePsi: d.foundation.concretePsi, concretePcf: d.foundation.concretePcf == null ? null : d.foundation.concretePcf,
          block: d.block ? { lengthIn: r(d.block.lengthIn, 1), widthIn: r(d.block.widthIn, 1), heightIn: r(d.block.heightIn, 1), weightLb: r(d.block.weightLb, 0), cuYd: r(d.block.cuYd, 3), slidingFriction: d.block.mu, extraSafetyFactor: d.block.FS, use: { uplift: r(d.block.uUplift, 3), sliding: r(d.block.uSliding, 3), overturning: r(d.block.uOverturn, 3), soilPressure: r(d.block.uBearing, 3) }, governs: d.block.governs } : null, passes: d.pier ? !!d.pier.ok : (d.block ? !!d.block.ok : null), requiredCapacities: d.required || null },
        post: { type: i.postType || st.postType || '', lengthFt: r(d.postLengthFt, 2), stockLengthFt: m.stockPostFt != null ? r(+m.stockPostFt, 2) : null, bendingUse: d.post ? r(d.post.u, 3) : null, passes: d.post ? !!d.post.ok : null },
        passes: !!d.ok, warnings: (d.warnings || []).slice()
      };
    }
    /* every post, as on sheet S-2: mark, coordinates from the south-west post, and type */
    if (SH && m.plan && m.plan.rows && m.plan.rows.length) { try { out.stakeOut = { origin: 'south-west post', unit: 'in', posts: SH.posts(m.plan).map(p => ({ mark: p.mark, eastIn: r(p.eastIn, 2), northIn: r(p.northIn, 2), type: p.type, foundationMark: p.fdn })) }; } catch (e) { /* the layout is still in array.rows */ } }
    if (m.issue) out.issue = { revision: m.issue.open ? m.issue.open.rev : null, workingCopy: !m.issue.open, history: (m.issue.history || []).filter(x => x.rev).map(x => ({ revision: x.rev, date: x.date, description: x.desc })) };
    return out;
  }
  return { FORMAT: FORMAT, VERSION: VERSION, build: build };
});
