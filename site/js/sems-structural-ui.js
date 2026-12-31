/* SEMS structural package · configurator card. Reads the form, runs SEMSStruct.design, shows the result, prints the package. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  let last = null, meta = {};
  function css() {
    if ($('structCss')) return;
    const st = document.createElement('style'); st.id = 'structCss';
    st.textContent = [
      '.st-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin:12px 0}',
      '.st-tile{border:1px solid rgba(27,58,92,.14);border-radius:10px;padding:10px 12px;background:rgba(255,255,255,.6)}',
      '.st-tile b{display:block;font-size:1.05rem;color:#1B3A5C}.st-tile span{font-size:.74rem;color:#4A5568}',
      '.st-tile.bad b{color:#B42318}.st-tile.good b{color:#067647}',
      '.st-warn{font-size:.8rem;margin:8px 0 0 18px;padding:0;color:#4A5568}.st-warn li{margin-bottom:3px}',
      '.st-opts{font-size:.82rem;margin-top:8px;line-height:2.3}',
      '.st-pick{border:1px solid rgba(27,58,92,.25);background:#fff;color:#1B3A5C;border-radius:999px;padding:5px 11px;font:inherit;font-size:.76rem;font-weight:600;cursor:pointer;white-space:nowrap}',
      '.st-pick:hover{background:#EFF6FF}.st-pick.st-over{color:#B42318;border-color:#FECDCA}.st-pick:disabled{opacity:.5;cursor:default}',
      '#structSheet{display:none}',
      '@media print{',
      ' body.printing-struct>*:not(#structSheet){display:none!important}',
      ' body.printing-struct{background:#fff!important;margin:0!important;padding:0!important}',
      ' body.printing-struct #structSheet{display:block!important;font-family:Helvetica,Arial,sans-serif;color:#111;font-size:9.5pt;line-height:1.35}',
      ' .sp h1{font-size:17pt;margin:6pt 0 2pt}.sp h2{font-size:12pt;margin:12pt 0 4pt;border-bottom:1px solid #999}.sp h3{font-size:10.5pt;margin:8pt 0 3pt}',
      ' .sp-sub{margin:0 0 8pt;color:#333}.sp-banner{border:2px solid #B42318;color:#B42318;font-weight:700;padding:5pt 8pt;text-align:center;font-size:9pt}',
      ' .sp-t{width:100%;border-collapse:collapse;margin-bottom:6pt}.sp-t td,.sp-t th{border:1px solid #999;padding:3pt 5pt;text-align:left;vertical-align:top}.sp-t th{background:#eee}',
      ' .sp-calc td:nth-child(5){font-size:8pt;color:#333}.sp-t tr{page-break-inside:avoid}',
      ' .sp-seal{display:flex;gap:16pt;margin-top:14pt;page-break-inside:avoid}.sp-seal div{flex:1;border:1px solid #999;padding:8pt;min-height:70pt}',
      ' .sp-foot{font-size:8pt;color:#333;margin-top:8pt}',
      '}'
    ].join('\n');
    document.head.appendChild(st);
  }
  function read(state, calc, sp) {
    const num = id => { const e = $(id); if (!e) return null; const v = String(e.value).trim(); return v === '' ? null : +v; };
    const type = calc && calc.count10 > 0 ? '10' : (calc && calc.count8 > 0 ? '8' : '10');
    return {
      panelLength: sp.panelLength, panelWidth: sp.panelWidth, moduleLb: num('moduleWeight'), tiltAngle: sp.tiltAngle, groundClearance: sp.groundClearance, rowSpacing: sp.rowSpacing, sectionType: type,
      sectionDeadLb: num('moduleWeight') ? null : (sp.geometry && sp.geometry.sectionType === type ? sp.geometry.sectionDeadLb : null),
      rackLbPerSection: sp.geometry ? Math.max(0, sp.geometry.sectionDeadLb - sp.geometry.modulesPerSection * (sp.panelLength * sp.panelWidth / 144) * 2.5) : 0,
      windSpeed: sp.windSpeed, exposureCat: sp.exposureCat, kzt: sp.kzt, ke: sp.ke, riskCategory: sp.riskCategory, stormCat: $('stormCat') ? $('stormCat').value : '',
      snowLoad: sp.snowLoad, frostDepth: sp.frostDepth, soilClass: sp.soilClass, bearingPressure: sp.bearingPressure, lateralSoilPressure: sp.lateralSoilPressure, soilUnitWeight: sp.soilUnitWeight,
      pierDiameterIn: num('pierDiameter') || 24, pierDepthFt: num('pierDepth'), isolatedPole: $('isolatedPole') ? $('isolatedPole').checked : false, postType: sp.postType,
      foundationType: sp.foundationType, geotechReport: $('geotechReport') ? $('geotechReport').checked : false, pierProjectionIn: num('pierProjection'), concretePsi: num('concretePsi'),
      concretePcf: num('concretePcf'), blockLengthIn: num('blockLength'), blockWidthIn: num('blockWidth'), blockHeightIn: num('blockHeight'), frictionCoeff: num('frictionCoeff'), stabilityFS: num('stabilityFS'),
      railSxIn3: num('railSx'), railFbKsi: num('railFb'), pivotBoltDiaIn: num('pivotBoltDia'), pivotBoltGrade: $('pivotBoltGrade') ? $('pivotBoltGrade').value : 'A325',
      braceAllowLb: num('braceAllow'), sds: sp.sds, designCode: sp.designCode
    };
  }
  function render(state, calc, sp) {
    const box = $('structResults'); if (!box || !window.SEMSStruct || !sp) return;
    css(); sync();
    if (!calc || !calc.sectionCount) { box.innerHTML = '<p class="hint">Add at least one section to size the foundation.</p>'; last = null; return; }
    let d; try { d = SEMSStruct.design(read(state, calc, sp)); } catch (e) { box.innerHTML = '<p class="hint">The structural calculation could not run: ' + String(e.message || e) + '</p>'; last = null; return; }
    last = d; meta = { project: state.projectName, site: state.siteName || state.siteAddress };
    const pct = x => Math.round(x * 100) + '%', p = d.pier, t = (cls, big, small) => '<div class="st-tile ' + cls + '"><b>' + big + '</b><span>' + small + '</span></div>';
    const ft = SEMSStruct.foundationText(d), nn = x => Math.round(x).toLocaleString();
    let head;
    const need = 'Each ground screw must resist ' + ft + '.', k = d.block;
    if (k) head = d.ok ? ft + ' under each post: the block and the post pass every check in this package.'
      : k.ok ? 'The block passes (' + ft + '), but the ' + d.post.name + ' post is overstressed in bending (' + pct(d.post.u) + ').'
      : ft + ' does not pass (' + k.governs + ')' + (d.post.ok ? '.' : ', and the post is overstressed in bending (' + pct(d.post.u) + ').');
    else if (!p) head = d.post.ok ? need : 'The ' + d.post.name + ' post is overstressed in bending (' + pct(d.post.u) + '). ' + need;
    else if (d.ok) head = ft + ': the foundation and the post pass every check in this package.';
    else if (p.ok) head = 'The foundation passes (' + ft + '), but the ' + d.post.name + ' post is overstressed in bending (' + pct(d.post.u) + ').';
    else head = ft + ' does not pass (' + p.governs + ')' + (d.post.ok ? '.' : ', and the post is overstressed in bending (' + pct(d.post.u) + ').');
    const good = d.ok && !!(p || k), sized = !!(p || k);
    let h = '<div class="screen-banner" style="background:' + (good ? '#ECFDF3' : sized || !d.post.ok ? '#FEF3F2' : '#EFF6FF') + ';border:1px solid ' + (good ? '#ABEFC6' : sized || !d.post.ok ? '#FECDCA' : '#BFDBFE') + '"><strong>' + head +
      '</strong>' + (d.unverified.length ? 'Preliminary: ' + d.unverified.length + ' of ' + d.register.length + ' code values in this calculation have not been checked against the published standard. ' : 'Every code value used here has been checked against the published standard by an engineer. ') + 'For review and seal by a licensed engineer.</div>';
    h += '<div class="st-grid">' +
      t('', d.V + ' mph', 'design gust' + (d.stormFloor && d.V > d.Vahj ? ' (storm rating governs over ' + d.Vahj + ')' : d.stormFloor ? ' (above the Category ' + d.input.stormCat + ' floor of ' + d.stormFloor.mph + ')' : '')) +
      t('', d.qh.toFixed(1) + ' psf', 'velocity pressure') +
      t('', nn(d.comb.uplift) + ' lb', 'net uplift per post') +
      t('', nn(d.comb.lateral) + ' lb', 'lateral per post') +
      t('', nn(d.comb.moment) + ' lb-ft', 'moment at grade') +
      (p ? t(p.ok ? 'good' : 'bad', (p.diaIn ? p.diaIn + ' in × ' : '') + p.depthFt + ' ft', (p.diaIn ? 'pier' : 'embedment') + ' · lateral ' + pct(p.uLateral) + ' · uplift ' + pct(p.uUplift) + ' · bearing ' + pct(p.uBearing))
         : k ? t(k.ok ? 'good' : 'bad', k.lengthIn + ' × ' + k.widthIn + ' × ' + k.heightIn + ' in', 'block · ' + nn(k.weightLb) + ' lb · ' + k.cuYd.toFixed(2) + ' cu yd each') +
               t(k.ok ? 'good' : 'bad', pct(Math.max(k.uUplift, k.uSliding, k.uOverturn, k.uBearing)), 'uplift ' + pct(k.uUplift) + ' · sliding ' + pct(k.uSliding) + ' · overturning ' + pct(k.uOverturn) + ' · soil ' + pct(k.uBearing))
         : t('', nn(d.comb.down) + ' lb', 'compression each screw must carry')) +
      t(d.post.ok ? 'good' : 'bad', pct(d.post.u), d.post.name + ' in bending' + (d.postLengthFt != null ? ' · needs ' + d.postLengthFt.toFixed(1) + ' ft of post' : '')) +
      (function () {
        const m = d.members, r = m.rail, b = m.pivotBolt, c = k && k.concrete;
        return t(r.ok == null ? '' : r.ok ? 'good' : 'bad', r.u == null ? nn(r.momentLbFt) + ' lb-ft' : pct(r.u), 'rail in bending' + (r.u == null ? (r.SxNeeded ? ' · needs ' + r.SxNeeded.toFixed(2) + ' cu in' : ' · enter the rail data to check it') : ' · ' + nn(r.momentLbFt) + ' lb-ft')) +
          t(b.ok == null ? '' : b.ok ? 'good' : 'bad', b.u == null ? nn(b.forceLb) + ' lb' : pct(b.u), 'pivot bolt in shear' + (b.u == null ? ' · enter the bolt to check it' : ' · ' + b.diaIn + ' in ' + b.grade)) +
          t(m.brace.ok == null ? '' : m.brace.ok ? 'good' : 'bad', m.brace.u == null ? nn(m.brace.forceLb) + ' lb' : pct(m.brace.u), 'diagonal brace' + (m.brace.u == null ? ' · enter its allowable load to check it' : ' · ' + nn(m.brace.forceLb) + ' lb')) +
          t(d.along.ok ? 'good' : 'bad', pct(d.along.u), 'post along the row · ' + d.along.governs + ' ' + nn(d.along.forceLb) + ' lb') +
          (d.post.combined ? t(d.post.combined.ok ? 'good' : 'bad', pct(d.post.combined.u), 'post, axial load with bending · ' + d.post.combined.governs.label) : '') +
          (d.post.holes ? t(d.post.holes.ok ? 'good' : 'bad', pct(d.post.holes.u), 'post, rupture at bolt holes · ' + d.post.holes.where + ' holes, pattern assumed') : '') +
          t('', d.deflection.swayIn.toFixed(2) + ' in', 'sway of the post top' + (d.deflection.ratio ? ' · height/' + Math.round(d.deflection.ratio) : '')) +
          (c ? t(c.uPlain > 1 ? 'bad' : 'good', pct(c.uPlain), 'block bending without bars · least bars ' + c.asLongIn2.toFixed(2) + ' sq in along, ' + c.asCrossIn2.toFixed(2) + ' across') : '');
      })() + '</div>';
    if (d.foundation.type === 'concrete-pier') h += '<div class="st-opts"><strong>Pier sizes that pass:</strong> ' + (d.pierOptions.length ? d.pierOptions.map(o => '<button type="button" class="st-pick" data-dia="' + o.diaIn + '">' + o.diaIn + ' in × ' + o.depthFt + ' ft (' + o.cuYd.toFixed(2) + ' cu yd)</button>').join(' ') : 'none up to 48 in × 20 ft with these soil values. Lower the tilt, choose a stronger soil value from a geotechnical report, or change the foundation type.') + '</div>';
    if (k) h += '<div class="st-opts"><strong>Blocks ' + k.widthIn + ' in wide that pass:</strong> ' + (d.blockOptions.length ? d.blockOptions.map(o => '<button type="button" class="st-pick" data-blk="' + o.lengthIn + ',' + o.heightIn + '">' + o.lengthIn + ' in long × ' + o.heightIn + ' in high (' + nn(o.weightLb) + ' lb, ' + o.cuYd.toFixed(2) + ' cu yd)</button>').join(' ') : 'none up to 30 ft long. Make the block wider.') + '</div>';
    h += '<div class="st-opts"><strong>Posts, bending, axial load, bolt holes:</strong> ' + d.postOptions.map(o => '<button type="button" class="st-pick' + (o.uPost > 1 ? ' st-over' : '') + '" data-post="' + o.id + '"' + ($('postType') && [...$('postType').options].some(x => x.value === o.id) ? '' : ' disabled') + '>' + o.name + ' ' + pct(o.uPost) + '</button>').join(' ') + '</div>';
    h += '<ul class="st-warn">' + d.warnings.map(w => '<li>' + w.replace(/[<>&]/g, '') + '</li>').join('') + '</ul>';
    box.innerHTML = h;
  }
  function print() {
    if (!last) { const b = $('structResults'); if (b) b.scrollIntoView({ block: 'center' }); return; }
    css();
    let sh = $('structSheet'); if (!sh) { sh = document.createElement('div'); sh.id = 'structSheet'; document.body.appendChild(sh); }
    sh.innerHTML = SEMSStruct.packageHtml(last, meta);
    document.body.classList.add('printing-struct');
    const done = () => { document.body.classList.remove('printing-struct'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    setTimeout(() => { window.print(); setTimeout(done, 1500); }, 50);
  }
  document.addEventListener('DOMContentLoaded', () => {
    const b = $('btnStructPrint'); if (b) b.addEventListener('click', print);
    ['stormCat', 'pierDiameter', 'pierDepth', 'isolatedPole', 'moduleWeight', 'pierProjection', 'concretePsi', 'geotechReport', 'concretePcf', 'blockLength', 'blockWidth', 'blockHeight', 'frictionCoeff', 'stabilityFS', 'railSx', 'railFb', 'pivotBoltDia', 'pivotBoltGrade', 'braceAllow'].forEach(id => { const e = $(id); if (e) e.addEventListener('change', () => { if (typeof recalcAll === 'function') recalcAll(); }); });
    /* The foundation and post choices here are the same settings as in the Configuration card: changing either one changes both. */
    const link = (mine, theirs) => { const a = $(mine), b = $(theirs); if (!a || !b) return; a.innerHTML = b.innerHTML; a.value = b.value;
      a.addEventListener('change', () => { b.value = a.value; b.dispatchEvent(new Event('change', { bubbles: true })); });
      b.addEventListener('change', () => { a.value = b.value; sync(); }); };
    link('stFoundation', 'foundationType'); link('stPost', 'postType'); sync();
    const box = $('structResults'); if (box) box.addEventListener('click', e => { const b = e.target.closest('.st-pick'); if (!b || b.disabled) return;
      if (b.dataset.blk) { const v = b.dataset.blk.split(','); $('blockLength').value = v[0]; $('blockHeight').value = v[1]; if (typeof recalcAll === 'function') recalcAll(); }
      else if (b.dataset.dia) { $('pierDiameter').value = b.dataset.dia; $('pierDepth').value = ''; if (typeof recalcAll === 'function') recalcAll(); }
      else if (b.dataset.post) { const s = $('postType'); s.value = b.dataset.post; s.dispatchEvent(new Event('change', { bubbles: true })); } });
  });
  /* Show only the inputs that apply to the chosen foundation, and keep the mirrored dropdowns in step. */
  function sync() {
    const f = ($('foundationType') || {}).value, a = $('stFoundation'), b = $('stPost');
    if (a && $('foundationType')) a.value = $('foundationType').value; if (b && $('postType')) b.value = $('postType').value;
    document.querySelectorAll('[data-found]').forEach(el => { el.style.display = el.dataset.found.split(' ').indexOf(f) >= 0 ? '' : 'none'; });
  }
  window.SEMSStructUI = { sync: sync, render: render, print: print, current: () => last };
})();
