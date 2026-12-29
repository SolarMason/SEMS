/* SEMS 3D model: turns a design into the list of physical parts to draw.
   No drawing and no page access here, so it can be tested on its own.

   Coordinates, in inches: +X east (along a row), +Y up, +Z south. The array is centred on X = 0, Z = 0.
   Every part carries the parts-list key it belongs to, so the picture and the parts list can be compared.

   What is exact and what is nominal:
     exact    part counts, rail and brace lengths, post positions and spacing, module size and position,
              ground clearance, pivot height, tilt, row gap, and the foundation size from the structural design
     nominal  rail cross-sections, where the four rails sit along the slope, and where the brace meets the
              frame. The cut sheets give lengths and quantities, not these, so they are drawn to look right. */
(function (root) {
  'use strict';

  const RAIL = { w: 2, d: 3 };                 /* nominal rail cross-section, inches */
  const BRACE_LEN = 45, BRACE_W = 2;           /* diagonal brace ST202001: 45 in */
  const SIDE_RAIL_LEN = 144, BEARING_RAIL_LEN = 48;
  const MODULE_THICK = 1.4;
  const POSTS = {                               /* depth and flange width, inches */
    'w6x9': { name: 'W6x9', d: 5.90, bf: 3.94 }, 'w6x12': { name: 'W6x12', d: 6.03, bf: 4.00 },
    'w6x15': { name: 'W6x15', d: 5.99, bf: 5.99 }, 'w8x18': { name: 'W8x18', d: 8.14, bf: 5.25 },
    'round-pipe': { name: '3 in pipe', d: 3.5, bf: 3.5, round: true }
  };
  const num = (v, d) => { const n = Number(v); return isFinite(n) ? n : d; };

  function build(model, opts) {
    const st = (model && model.state) || {}, plan = model && model.plan, d = (model && model.struct) || null;
    const parts = [];
    if (!plan || !plan.rows || !plan.rows.length) return { parts: parts, counts: {}, extent: { widthIn: 0, depthIn: 0, heightIn: 0 }, pivotIn: 0, notes: [] };
    const south = !!(opts && opts.hemisphere === 'south');
    const tilt = Math.max(0, Math.min(89, num(st.tiltAngle, 0))) * Math.PI / 180, sinT = Math.sin(tilt), cosT = Math.cos(tilt);
    const L = num(st.panelLength, 0), W = num(st.panelWidth, 0), gapRows = Math.max(0, num(st.rowSpacing, 0));
    const clr = num(st.groundClearance, 0), slope = num(plan.tableSlopeIn, 2 * L + gapRows), rise = slope * sinT;
    const pivotY = clr + rise / 2;
    /* Unit directions on the table. Northern hemisphere: the low edge is to the south (+Z). */
    const zs = south ? -1 : 1;
    const up = [0, sinT, -cosT * zs];           /* up the slope */
    const nrm = [0, cosT, sinT * zs];           /* square off the table, pointing at the sky */
    const rotX = tilt * zs;                     /* turn about X that lays a box's Z axis along the slope */

    const totalW = plan.rows.reduce((m, r) => Math.max(m, r.widthIn || 0), 0);
    const first = plan.rows[0], last = plan.rows[plan.rows.length - 1];
    const totalD = (last.yIn + (last.depthIn || 0)) - first.yIn;
    const x0 = -totalW / 2, z0 = -totalD / 2 - first.yIn;

    /* a point on the table: s inches up the slope from the pivot line, n inches off the table */
    const at = (x, zc, s, n) => [x, pivotY + up[1] * s + nrm[1] * n, zc + up[2] * s + nrm[2] * n];
    const add = (p) => { parts.push(p); return p; };

    /* where the four east-west rails sit: quarter points of each module, held inside the side rail */
    const sMid = Math.min(SIDE_RAIL_LEN / 2 - 8, gapRows / 2 + L * 0.25);
    const sMain = Math.min(SIDE_RAIL_LEN / 2 - 1, gapRows / 2 + L * 0.75);

    const post = POSTS[(d && d.input && d.input.postType) || 'w6x9'] || POSTS['w6x9'];
    const f = d && d.foundation, ftype = f ? f.type : null;
    const pier = d && d.pier, block = d && d.block;
    const projIn = f ? num(f.projectionIn, 0) : 0;
    let postBottom = 0;
    if (ftype === 'driven-pile' && pier) postBottom = -pier.depthFt * 12;
    else if (ftype === 'concrete-pier' && pier) postBottom = -(pier.depthFt * 12 - 4);
    const postTop = pivotY - 3;
    const braceA = BRACE_LEN / Math.sqrt(2 * (1 + sinT));          /* equal legs down the post and up the frame */

    plan.rows.forEach((row, ri) => {
      const zc = z0 + row.yIn + (row.depthIn || 0) / 2;
      (row.sections || []).forEach((sec, si) => {
        const xa = x0 + sec.xIn, w = sec.widthIn, xm = xa + w / 2, t = String(sec.type), ref = { row: ri, section: si };
        [-1, 1].forEach(sg => {
          add({ key: 'mainRail' + t, kind: 'box', size: [w, RAIL.d, RAIL.w], pos: at(xm, zc, sg * sMain, -RAIL.d / 2), rotX: rotX, lengthIn: w, ref: ref });
          add({ key: 'midRail' + t, kind: 'box', size: [w - 4, RAIL.d, RAIL.w], pos: at(xm, zc, sg * sMid, -RAIL.d / 2), rotX: rotX, lengthIn: w - 4, ref: ref });
          add({ key: 'sideRail', kind: 'box', size: [RAIL.w, RAIL.d, SIDE_RAIL_LEN], pos: at(xm + sg * (w / 2 - RAIL.w / 2), zc, 0, -RAIL.d * 1.5), rotX: rotX, lengthIn: SIDE_RAIL_LEN, ref: ref });
          add({ key: 'bearingRail', kind: 'box', size: [RAIL.w, RAIL.d, BEARING_RAIL_LEN], pos: at(xm + sg * (w / 2 + RAIL.w / 2), zc, 0, -RAIL.d * 1.5), rotX: rotX, lengthIn: BEARING_RAIL_LEN, ref: ref });
        });
        const n = sec.panelsPerRow || 0, pitch = n > 1 ? (sec.moduleWidthIn - W) / (n - 1) : 0;
        for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) {
          const s = (r === 0 ? -1 : 1) * (gapRows / 2 + L / 2);
          add({ key: 'modules', kind: 'box', size: [W, MODULE_THICK, L], pos: at(x0 + sec.moduleXIn + W / 2 + i * pitch, zc, s, MODULE_THICK / 2), rotX: rotX, ref: ref });
        }
      });
      (row.postsIn || []).forEach((px, pi) => {
        const x = x0 + px, ref = { row: ri, post: pi };
        add({ key: 'post', kind: post.round ? 'cyl' : 'ibeam', size: post.round ? [post.d, postTop - postBottom, post.d] : [post.bf, postTop - postBottom, post.d],
          pos: [x, (postTop + postBottom) / 2, zc], rotX: 0, profile: post.name, lengthIn: postTop - postBottom, ref: ref });
        add({ key: 'journalKit', kind: 'box', size: [5, 3.5, 3.5], pos: [x, pivotY - 3.2, zc], rotX: 0, ref: ref });
        /* brace: from the mount on the post up to the frame, exactly 45 in long */
        const p1 = [x, pivotY - 3 - braceA, zc], aim = at(x, zc, braceA, -RAIL.d * 1.5);
        const dv = [0, aim[1] - p1[1], aim[2] - p1[2]], dl = Math.hypot(dv[1], dv[2]) || 1;
        const p2 = [x, p1[1] + dv[1] / dl * BRACE_LEN, p1[2] + dv[2] / dl * BRACE_LEN];
        add({ key: 'diagBrace', kind: 'box', size: [BRACE_W, BRACE_W, BRACE_LEN], pos: [x, (p1[1] + p2[1]) / 2, (p1[2] + p2[2]) / 2],
          rotX: Math.atan2(-(p2[1] - p1[1]), p2[2] - p1[2]), lengthIn: BRACE_LEN, from: p1, to: p2, ref: ref });
        add({ key: 'diagBraceMount', kind: 'box', size: [post.bf + 1.5, 5, 3], pos: [x, p1[1], zc + (p2[2] > p1[2] ? 1 : -1) * (post.d / 2 + 1)], rotX: 0, ref: ref });
        /* foundation, from the structural design */
        if (block) add({ key: 'foundation', kind: 'box', size: [block.widthIn, block.heightIn, block.lengthIn], pos: [x, block.heightIn / 2, zc], rotX: 0, foundation: 'ballast', ref: ref });
        else if (ftype === 'concrete-pier' && pier) add({ key: 'foundation', kind: 'cyl', size: [pier.diaIn, pier.depthFt * 12 + projIn, pier.diaIn], pos: [x, (projIn - pier.depthFt * 12) / 2, zc], rotX: 0, foundation: ftype, ref: ref });
        else if (ftype === 'ground-screw' || ftype === 'helical-pile') add({ key: 'foundation', kind: 'cyl', size: [4, 60, 4], pos: [x, -30, zc], rotX: 0, foundation: ftype, nominal: true, ref: ref });
      });
    });

    const counts = {}; parts.forEach(p => { counts[p.key] = (counts[p.key] || 0) + 1; });
    const notes = ['Rail cross-sections, rail positions along the slope and the brace-to-frame point are nominal.'];
    if (ftype === 'ground-screw' || ftype === 'helical-pile') notes.push('Ground screws and helical piles are drawn 5 ft deep as a placeholder: the real depth comes from the rated product.');
    if (!d) notes.push('No structural design yet: foundations are not drawn.');
    return {
      parts: parts, counts: counts, pivotIn: pivotY, lowEdgeIn: clr, topEdgeIn: clr + rise, tiltRad: tilt, hemisphere: south ? 'south' : 'north',
      extent: { widthIn: totalW, depthIn: totalD, heightIn: clr + rise, belowIn: Math.max(0, -postBottom, pier && ftype === 'concrete-pier' ? pier.depthFt * 12 : 0, ftype === 'ground-screw' || ftype === 'helical-pile' ? 60 : 0) },
      post: post.name, foundationType: ftype, notes: notes
    };
  }

  /* The eight corners of a part, for checks and for drawing its outline. */
  function corners(p) {
    const hx = p.size[0] / 2, hy = p.size[1] / 2, hz = p.size[2] / 2, c = Math.cos(p.rotX || 0), s = Math.sin(p.rotX || 0), out = [];
    [-1, 1].forEach(a => [-1, 1].forEach(b => [-1, 1].forEach(e => {
      const y = b * hy, z = e * hz;
      out.push([p.pos[0] + a * hx, p.pos[1] + y * c - z * s, p.pos[2] + y * s + z * c]);
    })));
    return out;
  }

  /* Plain words for one part, for the card shown when it is tapped. */
  function describe(p) {
    const ft = v => { const t = Math.round(v), f = Math.floor(t / 12), i = t - f * 12; return f ? f + "'-" + i + '"' : i + '"'; };
    const r1 = v => (Math.round(v * 10) / 10).toString();
    switch (p.key) {
      case 'modules': return { title: 'Solar module', lines: [r1(p.size[2]) + ' × ' + r1(p.size[0]) + ' in'] };
      case 'post': return { title: 'Post, ' + p.profile, lines: [ft(p.lengthIn) + ' drawn (pivot to base)', 'Stock length is on the parts list'] };
      case 'journalKit': return { title: 'Journal kit', lines: ['The pivot: two journals, one each side of the post web'] };
      case 'diagBrace': return { title: 'Diagonal brace', lines: ['45 in, one per post'] };
      case 'diagBraceMount': return { title: 'Diagonal brace mount', lines: ['One per post'] };
      case 'sideRail': return { title: 'Side rail', lines: ['144 in, two per section'] };
      case 'bearingRail': return { title: 'Bearing rail', lines: ['48 in, two per section'] };
      case 'foundation':
        if (p.foundation === 'ballast') return { title: 'Concrete block', lines: [r1(p.size[2]) + ' × ' + r1(p.size[0]) + ' × ' + r1(p.size[1]) + ' in', 'One under each post, on grade'] };
        if (p.foundation === 'concrete-pier') return { title: 'Concrete pier', lines: [r1(p.size[0]) + ' in across, ' + ft(p.size[1]) + ' top to bottom', 'One under each post'] };
        return { title: p.foundation === 'helical-pile' ? 'Helical pile' : 'Ground screw', lines: ['Depth shown is a placeholder', 'Size comes from the rated product'] };
      default:
        if (/^mainRail/.test(p.key)) return { title: 'Main rail', lines: [r1(p.lengthIn) + ' in, two per section'] };
        if (/^midRail/.test(p.key)) return { title: 'Mid rail', lines: [r1(p.lengthIn) + ' in, two per section'] };
        return { title: p.key, lines: [] };
    }
  }

  const api = { build: build, corners: corners, describe: describe, BRACE_LEN: BRACE_LEN, POSTS: POSTS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SEMSModel3D = api;
})(typeof window !== 'undefined' ? window : globalThis);
