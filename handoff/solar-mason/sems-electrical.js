/* Electrical pieces removed from the SEMS Array Configurator on 2026-12-27.
   The SEMS tool is structural only; electrical design and permit-ready plan sets are done in Solar Mason.
   This file is a starting point for that work, kept here so nothing is lost:
     INVERTERS            catalogue (id, manufacturer, model, acKw, dcMaxKw, notes)
     inverterService()    'single' or 'three' from a catalogue entry
     pickInverter()       fewest units at a DC/AC ratio of 1.0 to 1.5, by electrical service
     resolveInverter()    a hand-picked model, or the automatic pick
     electrical()         AC current per inverter and in total, 125% continuous, smallest standard breaker
     sldBody()            body of a 17 x 11 in single-line diagram sheet (needs the drawing helpers from
                          site/js/sems-sheets.js: T, L, R, table, wrap, n, AX, AY, AW, BLUE, SOFT)
   Nothing here has been verified against the National Electrical Code. Treat every value as a draft. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.SEMSElectrical = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

const INVERTERS=[
/* ════════════════════════════════════════════════════════════
   ENPHASE MICROINVERTERS — Complete IQ7 + IQ8 Lineup
   ════════════════════════════════════════════════════════════ */
/* ── IQ7 Series (legacy, widely deployed) ── */
{id:'enphase-iq7',manufacturer:'Enphase',model:'IQ7-60-2-US',acKw:0.25,dcMaxKw:0.36,notes:'Microinverter, 60-cell panels up to 400W'},
{id:'enphase-iq7p',manufacturer:'Enphase',model:'IQ7PLUS-72-2-US',acKw:0.295,dcMaxKw:0.44,notes:'Microinverter, 60/72-cell panels up to 460W'},
{id:'enphase-iq7x',manufacturer:'Enphase',model:'IQ7X-96-2-US',acKw:0.32,dcMaxKw:0.48,notes:'Microinverter, 96-cell / high-voltage panels'},
{id:'enphase-iq7a',manufacturer:'Enphase',model:'IQ7A-72-2-US',acKw:0.366,dcMaxKw:0.55,notes:'Microinverter, high-power 72-cell panels'},
/* ── IQ8 Series (current generation) ── */
{id:'enphase-iq8',manufacturer:'Enphase',model:'IQ8-60-2-US',acKw:0.245,dcMaxKw:0.37,notes:'Microinverter, 60-cell panels, Burst Mode'},
{id:'enphase-iq8p',manufacturer:'Enphase',model:'IQ8PLUS-72-2-US',acKw:0.3,dcMaxKw:0.44,notes:'Microinverter, 60/72-cell up to 460W, Burst Mode'},
{id:'enphase-iq8m',manufacturer:'Enphase',model:'IQ8M-72-2-US',acKw:0.33,dcMaxKw:0.48,notes:'Microinverter, 72-cell panels up to 500W'},
{id:'enphase-iq8a',manufacturer:'Enphase',model:'IQ8A-72-2-US',acKw:0.366,dcMaxKw:0.55,notes:'Microinverter, high-power 72-cell up to 530W'},
{id:'enphase-iq8h',manufacturer:'Enphase',model:'IQ8H-240-72-2-US',acKw:0.384,dcMaxKw:0.58,notes:'Microinverter, high-output 240V residential'},
{id:'enphase-iq8hc',manufacturer:'Enphase',model:'IQ8HC-240-72-2-US',acKw:0.384,dcMaxKw:0.58,notes:'Microinverter, high-capacity variant'},
{id:'enphase-iq8p-3p',manufacturer:'Enphase',model:'IQ8P-3P-72-2-US',acKw:0.48,dcMaxKw:0.72,notes:'Microinverter, commercial 3-phase, 72+ cell panels'},
/* ════════════════════════════════════════════════════════════
   SOLAREDGE — Complete Residential + Commercial + Synergy
   ════════════════════════════════════════════════════════════ */
/* ── Single-Phase Residential (HD-Wave / Home Hub) ── */
{id:'se3000h',manufacturer:'SolarEdge',model:'SE3000H-US',acKw:3.0,dcMaxKw:5.0,notes:'HD-Wave single-phase residential'},
{id:'se3800h',manufacturer:'SolarEdge',model:'SE3800H-US',acKw:3.8,dcMaxKw:6.0,notes:'HD-Wave single-phase residential'},
{id:'se5000h',manufacturer:'SolarEdge',model:'SE5000H-US',acKw:5.0,dcMaxKw:7.5,notes:'HD-Wave single-phase residential'},
{id:'se6000h',manufacturer:'SolarEdge',model:'SE6000H-US',acKw:6.0,dcMaxKw:9.0,notes:'HD-Wave single-phase residential'},
{id:'se7600h',manufacturer:'SolarEdge',model:'SE7600H-US',acKw:7.6,dcMaxKw:11.4,notes:'HD-Wave single-phase residential'},
{id:'se10000h',manufacturer:'SolarEdge',model:'SE10000H-US',acKw:10.0,dcMaxKw:15.0,notes:'HD-Wave single-phase residential'},
{id:'se11400h',manufacturer:'SolarEdge',model:'SE11400H-US',acKw:11.4,dcMaxKw:17.1,notes:'HD-Wave single-phase residential'},
/* ── Three-Phase Residential/Small Commercial ── */
{id:'se9k',manufacturer:'SolarEdge',model:'SE9K-USR',acKw:9.0,dcMaxKw:13.5,notes:'Three-phase, 208V residential'},
{id:'se10k',manufacturer:'SolarEdge',model:'SE10K-USR',acKw:10.0,dcMaxKw:13.5,notes:'Three-phase, 208V residential'},
/* ── Three-Phase Commercial ── */
{id:'se14k',manufacturer:'SolarEdge',model:'SE14.4K-USR',acKw:14.4,dcMaxKw:21.6,notes:'Three-phase commercial'},
{id:'se17k',manufacturer:'SolarEdge',model:'SE17.3K-USR',acKw:17.3,dcMaxKw:26.0,notes:'Three-phase commercial'},
{id:'se20k',manufacturer:'SolarEdge',model:'SE20K-USR',acKw:20.0,dcMaxKw:27.0,notes:'Three-phase commercial'},
{id:'se25k',manufacturer:'SolarEdge',model:'SE25K-USR',acKw:25.0,dcMaxKw:33.8,notes:'Three-phase commercial'},
{id:'se27k',manufacturer:'SolarEdge',model:'SE27.6K-USR',acKw:27.6,dcMaxKw:41.4,notes:'Three-phase commercial'},
{id:'se33k',manufacturer:'SolarEdge',model:'SE33.3K-USR',acKw:33.3,dcMaxKw:45.0,notes:'Three-phase commercial'},
/* ── Synergy Manager + Commercial (480V, large-scale) ── */
{id:'se40k',manufacturer:'SolarEdge',model:'SE40K-USS',acKw:40.0,dcMaxKw:54.0,notes:'Synergy commercial, 480V'},
{id:'se50k',manufacturer:'SolarEdge',model:'SE50K-USS',acKw:50.0,dcMaxKw:67.5,notes:'Synergy commercial, 480V'},
{id:'se55k',manufacturer:'SolarEdge',model:'SE55K-USS',acKw:55.0,dcMaxKw:74.3,notes:'Synergy commercial, 480V'},
{id:'se66k',manufacturer:'SolarEdge',model:'SE66.6K-USS',acKw:66.6,dcMaxKw:90.0,notes:'Synergy commercial, 480V'},
{id:'se80k',manufacturer:'SolarEdge',model:'SE80K-USS',acKw:80.0,dcMaxKw:108.0,notes:'Synergy large commercial, 480V'},
{id:'se100k',manufacturer:'SolarEdge',model:'SE100K-USS',acKw:100.0,dcMaxKw:135.0,notes:'Synergy large commercial, 480V'},
{id:'se120k',manufacturer:'SolarEdge',model:'SE120K-USS',acKw:120.0,dcMaxKw:162.0,notes:'Synergy large commercial, 480V'},
/* ════════════════════════════════════════════════════════════
   OTHER BRANDS — Residential, Commercial, Utility
   ════════════════════════════════════════════════════════════ */
/* ── Residential string ── */
{id:'sma77',manufacturer:'SMA',model:'Sunny Boy 7.7-US',acKw:7.7,dcMaxKw:11.55,notes:'Residential string'},
{id:'abb86',manufacturer:'ABB',model:'UNO-8.6-TL-OUTD-S-US',acKw:8.6,dcMaxKw:12.9,notes:'Residential string, dual MPPT'},
{id:'solis10',manufacturer:'Ginlong Solis',model:'S6-GR1P10K-US',acKw:10.0,dcMaxKw:15.0,notes:'Residential string, 4 MPPT'},
/* ── Commercial three-phase string ── */
{id:'sma20',manufacturer:'SMA',model:'Sunny Tripower X 20-US',acKw:20.0,dcMaxKw:30.0,notes:'Three-phase commercial string'},
{id:'fronius25',manufacturer:'Fronius',model:'Symo GEN24 25.0',acKw:25.0,dcMaxKw:37.8,notes:'Three-phase commercial string'},
{id:'fronius27',manufacturer:'Fronius',model:'Symo GEN24 27.0',acKw:27.0,dcMaxKw:40.5,notes:'Three-phase commercial string'},
{id:'sungrow33',manufacturer:'Sungrow',model:'SG33CX-P2',acKw:33.0,dcMaxKw:49.5,notes:'Three-phase commercial string'},
{id:'goodwe50',manufacturer:'GoodWe',model:'GW50K-ET',acKw:50.0,dcMaxKw:75.0,notes:'Three-phase commercial hybrid'},
{id:'huawei50',manufacturer:'Huawei',model:'SUN2000-50KTL-M3',acKw:50.0,dcMaxKw:75.0,notes:'Three-phase commercial string'},
{id:'chint50',manufacturer:'Chint Power',model:'SCA50KTL-DO/US',acKw:50.0,dcMaxKw:90.0,notes:'Three-phase commercial string'},
/* ── Utility-scale ── */
{id:'huawei100',manufacturer:'Huawei',model:'SUN2000-100KTL-M2',acKw:100.0,dcMaxKw:150.0,notes:'Three-phase utility string'},
{id:'pe120',manufacturer:'Power Electronics',model:'Aurora PVS-120-TL',acKw:120.0,dcMaxKw:180.0,notes:'Three-phase utility string'},
{id:'sma150',manufacturer:'SMA',model:'Sunny Highpower PEAK3 150',acKw:150.0,dcMaxKw:225.0,notes:'Utility-scale central inverter'},
{id:'tmeic250',manufacturer:'TMEIC',model:'Solar Ware 250',acKw:250.0,dcMaxKw:375.0,notes:'Utility-scale central inverter'},
{id:'sungrow350',manufacturer:'Sungrow',model:'SG350HX-US',acKw:350.0,dcMaxKw:525.0,notes:'Utility-scale string inverter'},
];


/* ══════════ INVERTER SIZING ══════════
   'auto' picks the unit that covers the array with the fewest inverters while
   keeping the DC/AC ratio between 1.0 and 1.5 (closest to 1.25 wins a tie). */
/* Which electrical service an inverter connects to: 'single' (120/240 V single-phase) or 'three' (three-phase). */
function inverterService(inv) {
  return /single-phase|Residential string|Microinverter/i.test(inv.notes || '') && !/3-phase/i.test(inv.notes || '') ? 'single' : 'three';
}
function pickInverter(totalDcKw, service) {
  const INVERTERS_ALL = INVERTERS;
  return _pickFrom(service === 'single' || service === 'three' ? INVERTERS_ALL.filter(i => inverterService(i) === service) : INVERTERS_ALL, totalDcKw);
}
function _pickFrom(ALL, totalDcKw) {
  /* Microinverters are one per module, not sized by array power, so they are only ever chosen by hand. */
  const INVERTERS = ALL.filter(i => i.acKw >= 1).length ? ALL.filter(i => i.acKw >= 1) : ALL;
  if (!(totalDcKw > 0)) return { inverter: INVERTERS[INVERTERS.length - 1], count: 0, dcAcRatio: 0 };
  let best = null;
  INVERTERS.forEach(inv => {
    const count = Math.max(1, Math.ceil(totalDcKw / inv.dcMaxKw));
    const ratio = totalDcKw / (count * inv.acKw);
    if (ratio < 1.0 || ratio > 1.5) return;
    const better = !best || count < best.count ||
      (count === best.count && Math.abs(ratio - 1.25) < Math.abs(best.dcAcRatio - 1.25));
    if (better) best = { inverter: inv, count: count, dcAcRatio: ratio };
  });
  if (best) return best;
  /* Array smaller than every inverter's sweet spot: smallest unit that can take it. */
  const fits = INVERTERS.filter(i => i.dcMaxKw >= totalDcKw).sort((a, b) => a.acKw - b.acKw)[0] || INVERTERS[INVERTERS.length - 1];
  const count = Math.max(1, Math.ceil(totalDcKw / fits.dcMaxKw));
  return { inverter: fits, count: count, dcAcRatio: totalDcKw / (count * fits.acKw) };
}
function resolveInverter(modelId, totalDcKw, service) {
  const chosen = modelId && modelId !== 'auto' ? INVERTERS.find(i => i.id === modelId) : null;
  if (!chosen) { const p = pickInverter(totalDcKw, service); p.auto = true; return p; }
  const count = totalDcKw > 0 ? Math.max(1, Math.ceil(totalDcKw / (chosen.dcMaxKw || 1))) : 0;
  return { inverter: chosen, count: count, dcAcRatio: count ? totalDcKw / (count * chosen.acKw) : 0, auto: false };
}


  /* ───────── electrical summary (single-line diagram numbers) ───────── */
  const STD_OCPD = [15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100, 110, 125, 150, 175, 200, 225, 250, 300, 350, 400, 450, 500, 600, 700, 800, 1000, 1200, 1600, 2000, 2500, 3000, 4000, 5000, 6000];
  const nextOcpd = a => STD_OCPD.find(x => x >= a - 1e-9) || null;
  function electrical(e) {
    const notes = String(e.inverterNotes || ''), single = e.service === 'single' || (e.service !== 'three' && /single-phase|Residential string|Microinverter/i.test(notes) && !/3-phase/i.test(notes));
    let volts, assumed = false;
    if (single) volts = 240; else if (/208/.test(notes)) volts = 208; else if (/480/.test(notes)) volts = 480; else { volts = 480; assumed = true; }
    const each = e.inverterAcKw * 1000 / (single ? volts : Math.sqrt(3) * volts), cont = each * 1.25, count = e.inverterCount, total = each * count, totalCont = total * 1.25;
    return {
      phases: single ? 1 : 3, volts: volts, voltsAssumed: assumed, service: single ? '120/240 V single-phase' : volts + ' V three-phase',
      ampsEach: each, contEach: cont, ocpdEach: nextOcpd(cont), ampsTotal: total, contTotal: totalCont, ocpdMain: nextOcpd(totalCont),
      dcKw: e.dcKw, acKw: e.inverterAcKw * count, dcAc: e.inverterAcKw * count > 0 ? e.dcKw / (e.inverterAcKw * count) : 0,
      modules: e.modules, modulesPerInverter: count > 0 ? e.modules / count : 0, count: count, optimizers: e.optimizers || 0
    };
  }


  /* The single-line diagram sheet body, as it was drawn in the SEMS sheet set. */
  const sldSource = "  /* ───────── E-1 single-line diagram ───────── */\n  function sheetSld(m) {\n    const e = m.elec, c = m.calc; let s = T(AX, AY + 4, 'SINGLE-LINE DIAGRAM', { size: 15, weight: 800, fill: BLUE });\n    if (!e) return s + T(AX, AY + 40, 'Choose an inverter to draw the diagram.', { size: 12 });\n    const y = AY + 110, bw = 150, bh = 84, gap = (AW - 6 * bw) / 5, bx = i => AX + i * (bw + gap);\n    const box = (i, title, lines, fill) => { let b = R(bx(i), y, bw, bh, { fill: fill || '#f3f4f6', w: 1.4 }) + T(bx(i) + bw / 2, y + 20, title, { size: 11, weight: 700, anchor: 'middle' }); lines.forEach((t, k) => { b += T(bx(i) + bw / 2, y + 38 + k * 13, t, { size: 10, anchor: 'middle', fill: SOFT }); }); return b; };\n    const wire = (i, top, bottom) => L(bx(i) + bw, y + bh / 2, bx(i + 1), y + bh / 2, { w: 2 }) + T(bx(i) + bw + gap / 2, y + bh / 2 - 10, top, { size: 10, weight: 600, anchor: 'middle' }) + T(bx(i) + bw + gap / 2, y + bh / 2 + 18, bottom || '', { size: 9, anchor: 'middle', fill: SOFT });\n    const per = e.modulesPerInverter;\n    s += box(0, 'PV MODULES', [n(e.modules) + ' × ' + n(m.state.panelWattage) + ' W', n(e.dcKw, 2) + ' kW DC', (m.panel.name || '').slice(0, 24)], '#dbe7f5');\n    s += box(1, e.optimizers ? 'OPTIMIZERS' : 'STRINGS', e.optimizers ? [n(e.optimizers) + ' units', '1 per module'] : ['string layout by', 'electrical designer']);\n    s += box(2, 'INVERTER × ' + e.count, [String(c.inverterModel).slice(0, 24), n(m.inverterAcKw, 1) + ' kW AC each', n(per, 1) + ' modules each']);\n    s += box(3, e.count > 1 ? 'AC COMBINER PANEL' : 'AC DISCONNECT', e.count > 1 ? [e.count + ' × ' + (e.ocpdEach || '—') + ' A breakers', 'main ' + (e.ocpdMain || '—') + ' A min.'] : ['fused or breaker', (e.ocpdEach || '—') + ' A min.']);\n    s += box(4, 'DISCONNECT + METER', ['visible, lockable', 'production meter']);\n    s += box(5, 'UTILITY SERVICE', [e.service, e.voltsAssumed ? '(voltage assumed)' : 'point of interconnection'], '#fde8e8');\n    s += wire(0, 'DC', 'module leads') + wire(1, 'DC strings', n(per * m.state.panelWattage / 1000, 1) + ' kW each') + wire(2, n(e.ampsEach, 1) + ' A each', e.volts + ' V, ' + e.phases + '-phase') + wire(3, n(e.ampsTotal, 1) + ' A', n(e.acKw, 1) + ' kW AC') + wire(4, n(e.ampsTotal, 1) + ' A', e.volts + ' V');\n    s += L(bx(2) + bw / 2, y + bh, bx(2) + bw / 2, y + bh + 40, { w: 1.2 }) + L(bx(2) + bw / 2 - 16, y + bh + 40, bx(2) + bw / 2 + 16, y + bh + 40, { w: 1.6 }) + L(bx(2) + bw / 2 - 10, y + bh + 46, bx(2) + bw / 2 + 10, y + bh + 46, { w: 1.4 }) + L(bx(2) + bw / 2 - 4, y + bh + 52, bx(2) + bw / 2 + 4, y + bh + 52, { w: 1.2 }) + T(bx(2) + bw / 2 + 24, y + bh + 48, 'equipment ground', { size: 9, fill: SOFT });\n    const tw = Math.floor((AW - 16) / 2), a = Math.round(tw * 0.42), ph = e.phases === 1;\n    s += table(AX, y + 190, [a, Math.round(tw * 0.36), tw - a - Math.round(tw * 0.36)], [\n      ['Output current per inverter', ph ? 'I = P / V' : 'I = P / (√3 × V)', n(m.inverterAcKw * 1000) + (ph ? ' / ' + e.volts : ' / (1.732 × ' + e.volts + ')') + ' = ' + n(e.ampsEach, 1) + ' A'],\n      ['Continuous current per inverter', '1.25 × I', '1.25 × ' + n(e.ampsEach, 1) + ' = ' + n(e.contEach, 1) + ' A'],\n      ['Smallest inverter breaker', 'next standard size', (e.ocpdEach || '—') + ' A'],\n      ['Total output current', 'N × I', e.count + ' × ' + n(e.ampsEach, 1) + ' = ' + n(e.ampsTotal, 1) + ' A'],\n      ['Continuous total', '1.25 × total', n(e.contTotal, 1) + ' A'],\n      ['Smallest combined breaker', 'next standard size', (e.ocpdMain || '—') + ' A']], { title: 'AC SIDE', head: ['Quantity', 'Formula', 'Result'], bold: [2] }).svg;\n    s += table(AX + tw + 16, y + 190, [a, tw - a], [\n      ['DC rating', n(e.modules) + ' × ' + n(m.state.panelWattage) + ' W = ' + n(e.dcKw, 2) + ' kW'],\n      ['AC rating', e.count + ' × ' + n(m.inverterAcKw, 1) + ' kW = ' + n(e.acKw, 1) + ' kW'],\n      ['DC/AC ratio', n(e.dcKw, 2) + ' / ' + n(e.acKw, 1) + ' = ' + n(e.dcAc, 2)],\n      ['Modules per inverter', n(e.modules) + ' / ' + e.count + ' = ' + n(per, 1)],\n      ['Service', e.service + (e.voltsAssumed ? ' (assumed: confirm with the utility)' : '')]], { title: 'RATINGS', bold: [1] }).svg;\n    wrap('Coordination summary only. The 125% factor for continuous current and the standard breaker sizes follow the National Electrical Code (Articles 690, 705 and 240.6) and are not verified here against the adopted edition. String sizing against module voltage and site temperature, conductor sizes, grounding, rapid shutdown and the interconnection method are by the electrical engineer.', AW - 20, 10)\n      .forEach((t, i) => { s += T(AX, y + 420 + i * 14, t, { size: 10, fill: SOFT }); });\n    return s;\n  }\n\n";

  return { INVERTERS: INVERTERS, inverterService: inverterService, pickInverter: pickInverter, resolveInverter: resolveInverter, electrical: electrical, nextOcpd: nextOcpd, sldSource: sldSource };
});
