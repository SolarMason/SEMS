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
      '.st-opts{font-size:.82rem;margin-top:8px}',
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
      pierDiameterIn: num('pierDiameter') || 24, pierDepthFt: num('pierDepth'), isolatedPole: $('isolatedPole') ? $('isolatedPole').checked : false, postType: sp.postType
    };
  }
  function render(state, calc, sp) {
    const box = $('structResults'); if (!box || !window.SEMSStruct || !sp) return;
    css();
    if (!calc || !calc.sectionCount) { box.innerHTML = '<p class="hint">Add at least one section to size the foundation.</p>'; last = null; return; }
    let d; try { d = SEMSStruct.design(read(state, calc, sp)); } catch (e) { box.innerHTML = '<p class="hint">The structural calculation could not run: ' + String(e.message || e) + '</p>'; last = null; return; }
    last = d; meta = { project: state.projectName, site: state.siteName || state.siteAddress };
    const pct = x => Math.round(x * 100) + '%', p = d.pier, t = (cls, big, small) => '<div class="st-tile ' + cls + '"><b>' + big + '</b><span>' + small + '</span></div>';
    let h = '<div class="screen-banner ' + (d.ok ? 'ok' : 'review') + '" style="background:' + (d.ok ? '#ECFDF3' : '#FEF3F2') + ';border:1px solid ' + (d.ok ? '#ABEFC6' : '#FECDCA') + '"><strong>' +
      (d.ok ? 'The ' + p.diaIn + ' in × ' + p.depthFt + ' ft pier and the post pass every check in this package.' : (p.ok ? 'The pier passes, but the post is overstressed in bending (' + pct(d.post.u) + ').' : 'A ' + p.diaIn + ' in pier ' + (p.fixed ? p.depthFt + ' ft deep ' : 'up to 20 ft deep ') + 'does not pass (' + p.governs + ')' + (d.post.ok ? '.' : ', and the post is overstressed in bending (' + pct(d.post.u) + ').'))) +
      '</strong>Preliminary: ' + d.unverified.length + ' code values in this calculation have not been checked against the published standard. For review and seal by a licensed engineer.</div>';
    h += '<div class="st-grid">' +
      t('', d.V + ' mph', 'design gust' + (d.stormFloor && d.V > d.Vahj ? ' (storm rating governs over ' + d.Vahj + ')' : d.stormFloor ? ' (above the Category ' + d.input.stormCat + ' floor of ' + d.stormFloor.mph + ')' : '')) +
      t('', d.qh.toFixed(1) + ' psf', 'velocity pressure') +
      t('', Math.round(d.comb.uplift).toLocaleString() + ' lb', 'net uplift per post') +
      t('', Math.round(d.comb.lateral).toLocaleString() + ' lb', 'lateral per post') +
      t(p.ok ? 'good' : 'bad', p.diaIn + ' in × ' + p.depthFt + ' ft', 'pier · lateral ' + pct(p.uLateral) + ' · uplift ' + pct(p.uUplift) + ' · bearing ' + pct(p.uBearing)) +
      t(d.post.ok ? 'good' : 'bad', pct(d.post.u), 'post bending · needs ' + d.postLengthFt.toFixed(1) + ' ft of post') + '</div>';
    h += '<div class="st-opts"><strong>Pier sizes that pass:</strong> ' + (d.pierOptions.length ? d.pierOptions.map(o => o.diaIn + ' in × ' + o.depthFt + ' ft (' + o.cuYd.toFixed(2) + ' cu yd)').join(' · ') : 'none up to 42 in × 20 ft with these soil values. Shorten the post spacing, lower the tilt, or get a geotechnical report.') + '</div>';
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
    ['stormCat', 'pierDiameter', 'pierDepth', 'isolatedPole', 'moduleWeight'].forEach(id => { const e = $(id); if (e) e.addEventListener('change', () => { if (typeof recalcAll === 'function') recalcAll(); }); });
  });
  window.SEMSStructUI = { render: render, print: print, current: () => last };
})();
