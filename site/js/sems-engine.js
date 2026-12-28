/* ══════════════════════════════════════════════════════════════════════
   SEMS ARRAY CONFIGURATOR — CALCULATION ENGINE
   Single source of truth for: equipment catalog, parts master, per-section
   rules, project totals, bill of materials, inverter sizing and the
   preliminary wind / foundation screening.
   No DOM access in this file — it is loaded by site/configurator.html and
   by tests/engine.test.js (node --test).
   (c) Sustainable Energy Management Systems, LLC
   ══════════════════════════════════════════════════════════════════════ */

/* ══════════ EQUIPMENT CATALOG ══════════ */
const PANELS=[
/* ══ 54-cell residential / small commercial (~41" wide) ══ */
{id:'canadian-430',manufacturer:'Canadian Solar',model:'CS6R-430MS',wattage:430,lengthIn:74.8,widthIn:41.3,cellType:'Mono PERC',notes:'HiKu6 series'},
{id:'jinko-445',manufacturer:'Jinko Solar',model:'JKM445M-54HL4-V',wattage:445,lengthIn:75.6,widthIn:41.8,cellType:'Mono N-type',notes:'Tiger Neo'},
{id:'longi-440',manufacturer:'LONGi',model:'LR5-54HTH-440M',wattage:440,lengthIn:75.2,widthIn:41.5,cellType:'Mono HJT',notes:'Hi-MO 6 Explorer'},
{id:'qcells-430',manufacturer:'Hanwha Q CELLS',model:'Q.TRON BLK M-G2+ 430',wattage:430,lengthIn:74.4,widthIn:41.3,cellType:'Mono N-type',notes:'Q.TRON G2+'},
{id:'rec-470',manufacturer:'REC',model:'Alpha Pure-RX 470',wattage:470,lengthIn:75.6,widthIn:41.3,cellType:'Mono HJT',notes:'Alpha Pure RX'},
/* ══ 72-cell commercial / utility (~44" wide) ══ */
{id:'canadian-600',manufacturer:'Canadian Solar',model:'CS7L-600MS',wattage:600,lengthIn:88.9,widthIn:44.6,cellType:'Mono TOPCon',notes:'BiHiKu7'},
{id:'jinko-580',manufacturer:'Jinko Solar',model:'JKM580N-72HL4-BDV',wattage:580,lengthIn:89.7,widthIn:44.1,cellType:'Mono N-type',notes:'Tiger Neo bifacial'},
{id:'longi-590',manufacturer:'LONGi',model:'LR5-72HTH-590M',wattage:590,lengthIn:89.7,widthIn:44.6,cellType:'Mono TOPCon',notes:'Hi-MO 6 Science'},
{id:'mission-585',manufacturer:'Mission Solar',model:'MSI10-585HN4G',wattage:585,lengthIn:89.7,widthIn:44.6,cellType:'Mono TOPCon',notes:'MSE TOPCon bifacial 144HC dual glass'},
{id:'trina-585',manufacturer:'Trina Solar',model:'TSM-DEG21C.20-585',wattage:585,lengthIn:89.1,widthIn:44.6,cellType:'Mono N-type',notes:'Vertex S+ bifacial'},
{id:'ja-580',manufacturer:'JA Solar',model:'JAM72D42-580/LB',wattage:580,lengthIn:89.5,widthIn:44.6,cellType:'Mono N-type',notes:'DeepBlue 4.0 Pro'},
/* ══ High-wattage utility-scale (600W+) ══ */
{id:'trina-620',manufacturer:'Trina Solar',model:'TSM-NEG19RC.20-620',wattage:620,lengthIn:93.9,widthIn:44.7,cellType:'Mono TOPCon',notes:'Vertex N bifacial'},
{id:'trina-700',manufacturer:'Trina Solar',model:'TSM-NEG21C.20-700',wattage:700,lengthIn:94.0,widthIn:44.8,cellType:'Mono TOPCon',notes:'Vertex N ultra-high power'},
{id:'longi-645',manufacturer:'LONGi',model:'LR7-72HVH-645M',wattage:645,lengthIn:93.7,widthIn:44.6,cellType:'Mono HPBC',notes:'Hi-MO X10 Explorer bifacial'},
{id:'longi-665',manufacturer:'LONGi',model:'LR7-72HVD-665M',wattage:665,lengthIn:93.7,widthIn:44.6,cellType:'Mono HPBC',notes:'Hi-MO X10 Scientist bifacial'},
{id:'ja-615',manufacturer:'JA Solar',model:'JAM72D40-615/LB',wattage:615,lengthIn:91.8,widthIn:44.7,cellType:'Mono TOPCon',notes:'DeepBlue 4.0 Pro bifacial'},
{id:'ja-625',manufacturer:'JA Solar',model:'JAM78D40-625/MB',wattage:625,lengthIn:96.8,widthIn:44.7,cellType:'Mono TOPCon',notes:'DeepBlue 4.0 Pro 78-cell'},
{id:'risen-630',manufacturer:'Risen Energy',model:'RSM132-11-630BNDG',wattage:630,lengthIn:93.9,widthIn:44.7,cellType:'Mono TOPCon',notes:'Titan S bifacial dual-glass'},
{id:'astronergy-630',manufacturer:'Astronergy',model:'CHSM78N-630',wattage:630,lengthIn:97.0,widthIn:44.7,cellType:'Mono TOPCon',notes:'ASTRO N5 78-cell bifacial'},
{id:'znshine-630',manufacturer:'ZNShine Solar',model:'ZXM7-UH156-630',wattage:630,lengthIn:93.9,widthIn:44.7,cellType:'Mono TOPCon',notes:'N-type bifacial utility'},
{id:'trina-720',manufacturer:'Trina Solar',model:'TSM-NEG21C.20-720',wattage:720,lengthIn:94.0,widthIn:44.8,cellType:'Mono TOPCon',notes:'Vertex N 720 bifacial dual-glass'},
];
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

/* ══════════ RACK GEOMETRY (from SEMS cut sheets, inches) ══════════ */
const RAIL_SPECS = {
  '8':  { mainRailLengthIn: 198, midRailLengthIn: 194, sideRailLengthIn: 144, bearingRailLengthIn: 48 },
  '10': { mainRailLengthIn: 242, midRailLengthIn: 238, sideRailLengthIn: 144, bearingRailLengthIn: 48 }
};
/* Space between two neighbouring frames at a shared post: 1 in spacer + 2 in journal + web + 2 in journal + 1 in spacer.
   Follows from the cut sheets: the pivot bolt is 9 in at an end post and 12 in at a shared post. */
const POST_GAP_IN = 6;
const END_POST_OFFSET_IN = POST_GAP_IN / 2;
const CLAMP_DIMS = { midClampWidthIn: 1.0, endClampWidthIn: 2.0 };

/* How many modules fit along one main rail (portrait: module width runs along the rail). */
function calcPanelsPerRow(sectionType, panelDimIn) {
  const rail = RAIL_SPECS[sectionType];
  if (!rail || !(panelDimIn > 0)) return 0;
  const usable = rail.mainRailLengthIn - 2 * CLAMP_DIMS.endClampWidthIn;
  return Math.max(0, Math.floor((usable + CLAMP_DIMS.midClampWidthIn) / (panelDimIn + CLAMP_DIMS.midClampWidthIn)));
}
function getSectionModuleCount(sectionType, panelWidthIn) {
  const ppr = calcPanelsPerRow(sectionType, panelWidthIn);
  return { panelsPerRow: ppr, rows: 2, modules: ppr * 2 };
}

/* ══════════ PARTS MASTER ══════════
   One row per orderable item. `sku` and `lb` come straight from the cut sheets
   in site/docs. sku:null means SEMS has not published a part number for it yet.
   `qty` records where the QUANTITY rule comes from:
     sheet   — "Qty in kit" printed on the cut sheet
     layout  — counted from the layout itself (modules, clamps, posts and the per-post parts:
               1 journal kit, 1 diagonal brace, 1 brace mount, 1 strut kit per post — confirmed by SEMS)
     assumed — the cut sheet says TBD or gives no per-section count; needs SEMS confirmation */
const BOM_ITEMS = {
  modules:          { name: 'Solar Module',                         category: 'Modules',              unit: 'ea',  sku: null,          qty: 'layout',  wasteEligible: false },
  inverter:         { name: 'Inverter',                             category: 'Inverters / MLPE',     unit: 'ea',  sku: null,          qty: 'layout',  wasteEligible: false },
  optimizer:        { name: 'DC Optimizer (MLPE)',                  category: 'Inverters / MLPE',     unit: 'ea',  sku: null,          qty: 'layout',  wasteEligible: false },
  post125:          { name: 'Avans W-Beam Post, W6x9 x 12.5 ft',    category: 'Posts / Foundations',  unit: 'ea',  sku: 'WB102022125', qty: 'layout',  wasteEligible: false, lb: 112.5 },
  post150:          { name: 'Avans W-Beam Post, W6x9 x 15 ft',      category: 'Posts / Foundations',  unit: 'ea',  sku: 'WB10202215',  qty: 'layout',  wasteEligible: false, lb: 135 },
  postCustom:       { name: 'Post (length / profile by engineering)', category: 'Posts / Foundations', unit: 'ea', sku: null,          qty: 'layout',  wasteEligible: false },
  journalKit:       { name: 'W-Beam Journal Kit (2 journals + hardware)', category: 'Structural',     unit: 'kit', sku: 'JA12012022',  qty: 'layout' , wasteEligible: false },
  diagBrace:        { name: 'Avans Diagonal Brace, 45 in',          category: 'Structural',           unit: 'ea',  sku: 'ST202001',    qty: 'layout' , wasteEligible: false, lb: 16.21 },
  diagBraceMount:   { name: 'Avans Diagonal Brace Mount',           category: 'Structural',           unit: 'ea',  sku: 'STA122023',   qty: 'layout' , wasteEligible: false, lb: 3.65 },
  assemblyBracket:  { name: 'Avans Assembly Bracket',               category: 'Structural',           unit: 'ea',  sku: 'AL202004',    qty: 'sheet',   wasteEligible: true,  lb: 0.28 },
  bearingRail:      { name: 'Avans Bearing Rail, 48 in',            category: 'Rails',                unit: 'ea',  sku: 'AL202002',    qty: 'sheet',   wasteEligible: false, lb: 6.88 },
  mainRail8:        { name: 'Avans 8.0 Main Rail, 198 in',          category: 'Rails',                unit: 'ea',  sku: 'A80S2301',    qty: 'sheet',   wasteEligible: false, lb: 28.91 },
  mainRail10:       { name: 'Avans 10.0 Main Rail, 242 in',         category: 'Rails',                unit: 'ea',  sku: 'A10S202301',  qty: 'sheet',   wasteEligible: false, lb: 34.69 },
  midRail8:         { name: 'Avans 8.0 Mid Rail, 194 in',           category: 'Rails',                unit: 'ea',  sku: 'A80S2302',    qty: 'sheet',   wasteEligible: false, lb: 28.32 },
  midRail10:        { name: 'Avans 10.0 Mid Rail, 238 in',          category: 'Rails',                unit: 'ea',  sku: 'A10S202302',  qty: 'sheet',   wasteEligible: false, lb: 34.69 },
  sideRail:         { name: 'Avans Side Rail, 144 in',              category: 'Rails',                unit: 'ea',  sku: 'Avr202301',   qty: 'sheet',   wasteEligible: false, lb: 20.64 },
  midClamp:         { name: 'Mid Clamp',                            category: 'Clamps',               unit: 'ea',  sku: null,          qty: 'layout',  wasteEligible: true },
  endClamp:         { name: 'End Clamp',                            category: 'Clamps',               unit: 'ea',  sku: null,          qty: 'layout',  wasteEligible: true },
  bondingClip:      { name: 'Module Bonding Clip',                  category: 'Bonding / Grounding',  unit: 'ea',  sku: null,          qty: 'layout',  wasteEligible: true },
  groundLug:        { name: 'Equipment Grounding Lug',              category: 'Bonding / Grounding',  unit: 'ea',  sku: null,          qty: 'layout' , wasteEligible: true },
  wireMgmt:         { name: 'Wire Management Clip Pack',            category: 'Wire Management',      unit: 'pk',  sku: null,          qty: 'layout' , wasteEligible: true },
  endPoleHardware:  { name: 'Start/End Pole Rack Mounting Hardware', category: 'Fasteners / Hardware', unit: 'kit', sku: 'SEP072023',  qty: 'layout' , wasteEligible: true },
  midPoleHardware:  { name: 'Mid Pole Rack Mounting Hardware',      category: 'Fasteners / Hardware', unit: 'kit', sku: 'MP072023',    qty: 'layout' , wasteEligible: true },
  rackAssyHardware: { name: 'Rack Assembly Hardware',               category: 'Fasteners / Hardware', unit: 'kit', sku: 'RA072023',    qty: 'layout' , wasteEligible: true },
  sideRailHardware: { name: 'Side Rail Assembly Hardware',          category: 'Fasteners / Hardware', unit: 'kit', sku: 'SRA072023',   qty: 'layout' , wasteEligible: true },
  spacerKit:        { name: 'Spacer Kit',                           category: 'Fasteners / Hardware', unit: 'kit', sku: 'SK20221206',  qty: 'layout' , wasteEligible: true },
  strutMtgKit:      { name: 'Strut Mounting Kit',                   category: 'Fasteners / Hardware', unit: 'kit', sku: 'STR072023',   qty: 'layout' , wasteEligible: true },
  miscAllowance:    { name: 'Misc Hardware Allowance',              category: 'Miscellaneous / Allowances', unit: 'kit', sku: null,    qty: 'layout',  wasteEligible: false }
};
const CATEGORY_ORDER = ['Modules', 'Inverters / MLPE', 'Posts / Foundations', 'Structural', 'Rails', 'Clamps', 'Bonding / Grounding', 'Wire Management', 'Fasteners / Hardware', 'Miscellaneous / Allowances'];
const CALC_CONSTANTS = { extraClampPct: .03, extraWireMgmtPct: .05, miscAdderQty: 1 };

/* ══════════ PER-SECTION RULES ══════════
   Posts are NOT a per-section constant: sections in a row share the post at their
   common boundary (that is why SEMS ships separate Start/End Pole and Mid Pole
   hardware kits). A row of N sections has N+1 posts: 2 end poles + N-1 mid poles.
   Each post carries 1 journal kit, 1 diagonal brace, 1 brace mount and 1 strut kit, so
   those follow the post count too. Separate layout rows never share anything. */
const SECTION_RULES = {
  '8':  { mainRails: 2, midRails: 2, sideRails: 2, bearingRails: 2, assemblyBrackets: 12, groundLugs: 1, wireMgmtPacks: 1, rackAssyHardware: 1, sideRailHardware: 1, spacerKits: 1 },
  '10': { mainRails: 2, midRails: 2, sideRails: 2, bearingRails: 2, assemblyBrackets: 12, groundLugs: 1, wireMgmtPacks: 1, rackAssyHardware: 1, sideRailHardware: 1, spacerKits: 1 }
};

function _layout(layout) {
  if (layout) return layout;
  return (typeof layoutState !== 'undefined' && layoutState) ? layoutState : [];
}

/* posInRow = 0 for the first section in its row (owns both of its posts);
   later sections add only their far-side post. */
function calculateSectionBreakdown(sec, state, posInRow) {
  const rules = SECTION_RULES[sec.type];
  if (!rules) return null;
  const mc = getSectionModuleCount(sec.type, state.panelWidth);
  let midClamps = Math.max(0, mc.panelsPerRow - 1) * mc.rows;
  let endClamps = mc.panelsPerRow > 0 ? 2 * mc.rows : 0;
  let wm = rules.wireMgmtPacks;
  if (state.extraHardware) {
    midClamps = Math.ceil(midClamps * (1 + CALC_CONSTANTS.extraClampPct));
    endClamps = Math.ceil(endClamps * (1 + CALC_CONSTANTS.extraClampPct));
    wm = Math.ceil(wm * (1 + CALC_CONSTANTS.extraWireMgmtPct));
  }
  const posts = posInRow ? 1 : 2;
  return {
    id: sec.id, sectionNumber: sec._num || 0, type: sec.type,
    modules: mc.modules, rows: mc.rows, panelsPerRow: mc.panelsPerRow,
    posts: posts, wBeams: posts, journals: posts, rackMtgHardware: posts,
    diagBraces: posts, diagBraceMounts: posts, strutMtgKit: posts,
    bearingRails: rules.bearingRails, mainRails: rules.mainRails, midRails: rules.midRails, sideRails: rules.sideRails,
    assemblyBrackets: rules.assemblyBrackets,
    midClamps: midClamps, endClamps: endClamps,
    bondingClips: mc.modules, groundLugs: rules.groundLugs, wireMgmtPacks: wm,
    rackAssyHardware: rules.rackAssyHardware, sideRailHardware: rules.sideRailHardware,
    spacerKits: rules.spacerKits,
    optimizers: state.optimizerEnabled ? mc.modules : 0
  };
}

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

/* ══════════ PROJECT TOTALS ══════════ */
function calculateProjectTotals(state, layout) {
  const rowsAll = _layout(layout);
  const bds = [];
  let endPoles = 0, midPoles = 0, posts125 = 0, posts150 = 0, count8 = 0, count10 = 0, layoutRows = 0, hasSharedPost = false;
  rowsAll.forEach(row => {
    const secs = (row.sections || []).filter(s => SECTION_RULES[s.type]);
    if (!secs.length) return;
    layoutRows++;
    endPoles += 2; midPoles += secs.length - 1;
    if (secs.length > 1) hasSharedPost = true;
    if (secs.some(s => s.type === '10')) posts150 += secs.length + 1; else posts125 += secs.length + 1;
    secs.forEach((s, i) => {
      bds.push(calculateSectionBreakdown(s, state, i));
      if (s.type === '8') count8++; else count10++;
    });
  });
  const t = { modules: 0, posts: 0, wBeams: 0, bearingRails: 0, mainRails: 0, midRails: 0, sideRails: 0, diagBraces: 0, diagBraceMounts: 0, journals: 0, assemblyBrackets: 0, midClamps: 0, endClamps: 0, bondingClips: 0, groundLugs: 0, wireMgmtPacks: 0, rackMtgHardware: 0, rackAssyHardware: 0, sideRailHardware: 0, spacerKits: 0, strutMtgKit: 0, optimizers: 0 };
  bds.forEach(b => { Object.keys(t).forEach(k => { t[k] += b[k]; }); });
  t.mainRails8 = count8 * SECTION_RULES['8'].mainRails;   t.mainRails10 = count10 * SECTION_RULES['10'].mainRails;
  t.midRails8 = count8 * SECTION_RULES['8'].midRails;     t.midRails10 = count10 * SECTION_RULES['10'].midRails;
  t.endPoles = endPoles; t.midPoles = midPoles;
  t.posts125 = posts125; t.posts150 = posts150;

  const tp = t.modules, tw = tp * state.panelWattage, tk = tw / 1000;
  const inv = resolveInverter(state.inverterModel, tk, state.serviceType);

  /* Footprint, in plan view. Portrait: module width runs E-W along the rail, module length runs
     up the slope, so a table's ground depth is its slope length times cos(tilt). */
  const along = state.panelWidth;
  const sd = tableGeometry(state).depthIn;
  let mxW = 0;
  rowsAll.forEach(row => {
    const secs = (row.sections || []).filter(s => SECTION_RULES[s.type]);
    if (!secs.length) return;
    let rw = 0;
    secs.forEach(sec => { rw += sectionWidthIn(sec.type); });
    rw += (secs.length - 1) * state.sectionSpacing;
    rw += 2 * END_POST_OFFSET_IN;                       /* measured post to post */
    if (rw > mxW) mxW = rw;
  });
  const td = layoutRows * sd + Math.max(0, layoutRows - 1) * state.layoutRowGap;
  return {
    breakdowns: bds, totals: t, totalPanels: tp, totalDcWatts: tw, totalDcKw: tk,
    inverterCount: inv.count, inverter: inv.inverter, inverterAuto: !!inv.auto, dcAcRatio: inv.dcAcRatio,
    count8: count8, count10: count10, sectionCount: bds.length, layoutRows: layoutRows, hasSharedPost: hasSharedPost,
    maxRowWidthFt: mxW / 12, totalDepthFt: td / 12, footprintSqFt: (mxW / 12) * (td / 12), secDepthFt: sd / 12
  };
}

/* ══════════ BILL OF MATERIALS ══════════ */
function applyWasteFactor(base, pct, el) { if (!el || pct <= 0) return base; return Math.ceil(base * (1 + pct / 100)); }

/* Set by the page after each foundation screening: true when the screening estimate
   does not fit the selected stock post, so the BOM flags the post line for review. */
let _semsPostReview = false;
function setPostReview(v) { _semsPostReview = !!v; }

/* Stock post length (ft) for a row: state.postLength is 'series' (12.5 ft on 8.0 rows,
   15 ft on rows with any 10.0 section), '12.5' or '15'. */
function postLengthFor(state, type) {
  if (state.postLength === '12.5') return 12.5;
  if (state.postLength === '15') return 15;
  return type === '10' ? 15 : 12.5;
}

function generateBom(state, calc) {
  const wp = state.wasteFactor;
  const lines = [];
  function add(key, qty, note, over) {
    const it = BOM_ITEMS[key];
    if (!it || !(qty > 0)) return;
    const o = over || {};
    const sku = o.sku !== undefined ? o.sku : it.sku;
    const basis = o.qty || it.qty;
    lines.push({
      key: key, category: it.category, item: o.name || it.name, partNumber: sku || '\u2014', unit: it.unit,
      baseQty: qty, wastePct: it.wasteEligible ? wp : 0, finalQty: applyWasteFactor(qty, wp, it.wasteEligible),
      notes: note || '', qtyBasis: basis, skuPending: !sku,
      confirm: basis === 'assumed' || !!o.confirm,
      confirmLabel: o.confirmLabel || (basis === 'assumed' ? 'confirm qty' : (o.confirm ? 'confirm' : '')),
      weightLb: it.lb ? +(it.lb * applyWasteFactor(qty, wp, it.wasteEligible)).toFixed(1) : 0
    });
  }
  const T = calc.totals;
  const panel = PANELS.find(p => p.id === state.panelModel) || PANELS[0];
  add('modules', calc.totalPanels, panel.manufacturer + ' \u00b7 ' + state.panelWattage + ' W', { sku: panel.model });
  add('inverter', calc.inverterCount, calc.inverter.manufacturer + (calc.inverterAuto ? ' \u00b7 auto-sized, DC/AC ' + calc.dcAcRatio.toFixed(2) : ' \u00b7 DC/AC ' + calc.dcAcRatio.toFixed(2)), { sku: calc.inverter.model });
  if (state.optimizerEnabled) add('optimizer', T.optimizers, '1 per module');

  /* Posts: the W-Beam IS the post. One per section boundary, shared between neighbours. */
  const postNote = calc.sectionCount + ' sections + ' + calc.layoutRows + ' row' + (calc.layoutRows === 1 ? '' : 's') + ' (neighbours share a post)';
  const review = calc.postReview !== undefined ? calc.postReview : _semsPostReview;
  const pNote = postNote + (review ? ' \u00b7 length to be confirmed by foundation design' : '');
  if (state.postType && state.postType !== 'w6x9') {
    add('postCustom', T.posts, postNote + ' \u00b7 ' + state.postType + ' is not a catalogued SEMS post', { name: 'Post \u2014 ' + state.postType.toUpperCase().replace('-', ' '), confirm: true, confirmLabel: 'confirm post' });
  } else if (state.postLength === '12.5') add('post125', T.posts, pNote, { confirm: review, confirmLabel: 'confirm length' });
  else if (state.postLength === '15') add('post150', T.posts, pNote, { confirm: review, confirmLabel: 'confirm length' });
  else {
    add('post125', T.posts125, pNote + (T.posts150 ? ' \u00b7 8.0 rows' : ''), { confirm: review, confirmLabel: 'confirm length' });
    add('post150', T.posts150, pNote + (T.posts125 ? ' \u00b7 10.0 rows' : ''), { confirm: review, confirmLabel: 'confirm length' });
  }

  add('journalKit', T.journals, '1 kit per post');
  add('diagBrace', T.diagBraces, '1 per post');
  add('diagBraceMount', T.diagBraceMounts, '1 per post');
  add('assemblyBracket', T.assemblyBrackets, '12 per section');
  add('bearingRail', T.bearingRails, '2 per section');
  add('mainRail8', T.mainRails8, '2 per 8.0 section');
  add('mainRail10', T.mainRails10, '2 per 10.0 section');
  add('midRail8', T.midRails8, '2 per 8.0 section');
  add('midRail10', T.midRails10, '2 per 10.0 section');
  add('sideRail', T.sideRails, '2 per section');
  add('midClamp', T.midClamps, state.extraHardware ? '+3% extra' : '');
  add('endClamp', T.endClamps, state.extraHardware ? '+3% extra' : '');
  add('bondingClip', T.bondingClips, '1 per module');
  add('groundLug', T.groundLugs, '1 per section');
  add('wireMgmt', T.wireMgmtPacks, state.extraHardware ? '+5% extra' : '1 per section');
  add('endPoleHardware', T.endPoles, '1 per end post (2 per row)');
  add('midPoleHardware', T.midPoles, '1 per shared post');
  add('rackAssyHardware', T.rackAssyHardware, '1 per section');
  add('sideRailHardware', T.sideRailHardware, '1 per section');
  add('spacerKit', T.spacerKits, '1 per section');
  add('strutMtgKit', T.strutMtgKit, '1 per post');
  if (state.miscAdders) add('miscAllowance', CALC_CONSTANTS.miscAdderQty, 'Project-level allowance');
  return lines;
}
function aggregateBomLines(lines) {
  const g = {};
  CATEGORY_ORDER.forEach(c => { g[c] = []; });
  lines.forEach(l => { if (!g[l.category]) g[l.category] = []; g[l.category].push(l); });
  return g;
}
function bomWeightLb(lines) { return Math.round(lines.reduce((a, l) => a + (l.weightLb || 0), 0)); }

/* ══════════ PRELIMINARY LOAD SCREENING ══════════
   A screening tool, not a design. It exists to flag sites that need an engineered
   foundation and to pick a likely stock post length. Everything a licensed engineer
   has to confirm is listed in ENGINEERING_ASSUMPTIONS and shown on the page. */
const ENGINEERING_ASSUMPTIONS = [
  'Wind pressure coefficients (interior / edge / corner) are placeholder values, not taken from a specific ASCE 7-22 figure for this rack.',
  'Load per post uses real geometry: an interior post carries one full section (half of each neighbour); an end post carries half a section.',
  'Wind speed is treated as an ultimate (strength-level) speed and combined with ASD load combinations: 0.6D + 0.6W, D + 0.6W, D + S, D + 0.75(0.6W) + 0.75S.',
  'Dead load = racking weights from the SEMS cut sheets + modules estimated at 2.5 psf.',
  'Snow on the array = 0.7 x Ce x Ct x Is x ground snow, with Ce = 1.0, Ct = 1.2, Is = 1.0, no slope reduction or drift.',
  'Overturning moment = horizontal wind force x height of the table centre. Pressure eccentricity and torsion are not included.',
  'Embedment estimates use generic values for the soil class (Broms lateral, simple skin friction) with safety factors applied. No site soil report or pull test is reflected; one of those must set the real depth.',
  'Stock post length defaults to 12.5 ft on 8.0 rows and 15 ft on 10.0 rows; the post is assumed to run from its tip to the table pivot.',
  'Water table, frost heave, corrosion allowance, seismic detailing and connection design are not checked.'
];

const WIND_EXPOSURE = {
  B: [[0,15,0.57],[15,20,0.62],[20,25,0.66],[25,30,0.70],[30,40,0.76],[40,50,0.81],[50,60,0.85]],
  C: [[0,15,0.85],[15,20,0.90],[20,25,0.94],[25,30,0.98],[30,40,1.04],[40,50,1.09],[50,60,1.13]],
  D: [[0,15,1.03],[15,20,1.08],[20,25,1.12],[25,30,1.16],[30,40,1.22],[40,50,1.27],[50,60,1.31]]
};
/* Placeholder net pressure coefficients — see ENGINEERING_ASSUMPTIONS[0]. */
const SOLAR_GCp = {
  interior: { pos: 0.9, neg: -1.1 },
  edge:     { pos: 1.1, neg: -1.5 },
  corner:   { pos: 1.2, neg: -2.0 }
};
const SOIL_DATA = {
  GW: { desc:'Well-graded gravel', bearing:6000, lateral:400, friction:38, cohesion:0, rating:'Excellent', suitability:{drivenPile:5,groundScrew:5,ballast:4,concretePier:5} },
  GP: { desc:'Poorly-graded gravel', bearing:5000, lateral:350, friction:36, cohesion:0, rating:'Good', suitability:{drivenPile:5,groundScrew:4,ballast:4,concretePier:5} },
  GM: { desc:'Silty gravel', bearing:4000, lateral:300, friction:34, cohesion:100, rating:'Good', suitability:{drivenPile:5,groundScrew:4,ballast:3,concretePier:5} },
  GC: { desc:'Clayey gravel', bearing:3500, lateral:250, friction:32, cohesion:200, rating:'Good', suitability:{drivenPile:4,groundScrew:4,ballast:3,concretePier:5} },
  SW: { desc:'Well-graded sand', bearing:4000, lateral:300, friction:35, cohesion:0, rating:'Good', suitability:{drivenPile:5,groundScrew:5,ballast:4,concretePier:4} },
  SP: { desc:'Poorly-graded sand', bearing:2500, lateral:200, friction:32, cohesion:0, rating:'Fair', suitability:{drivenPile:4,groundScrew:4,ballast:3,concretePier:4} },
  SM: { desc:'Silty sand', bearing:2000, lateral:200, friction:30, cohesion:50, rating:'Fair', suitability:{drivenPile:4,groundScrew:4,ballast:3,concretePier:4} },
  SC: { desc:'Clayey sand', bearing:2000, lateral:200, friction:28, cohesion:200, rating:'Fair', suitability:{drivenPile:3,groundScrew:3,ballast:3,concretePier:4} },
  ML: { desc:'Low-plasticity silt', bearing:1500, lateral:150, friction:26, cohesion:100, rating:'Fair', suitability:{drivenPile:3,groundScrew:3,ballast:2,concretePier:3} },
  CL: { desc:'Low-plasticity clay', bearing:1500, lateral:150, friction:22, cohesion:400, rating:'Poor', suitability:{drivenPile:3,groundScrew:2,ballast:2,concretePier:3} },
  MH: { desc:'High-plasticity silt', bearing:1000, lateral:100, friction:20, cohesion:200, rating:'Poor', suitability:{drivenPile:2,groundScrew:2,ballast:2,concretePier:3} },
  CH: { desc:'High-plasticity clay', bearing:1000, lateral:100, friction:18, cohesion:600, rating:'Very Poor', suitability:{drivenPile:2,groundScrew:1,ballast:2,concretePier:3} },
  OL: { desc:'Organic silt', bearing:500, lateral:50, friction:15, cohesion:100, rating:'Unsuitable', suitability:{drivenPile:1,groundScrew:1,ballast:1,concretePier:2} },
  OH: { desc:'Organic clay', bearing:400, lateral:50, friction:12, cohesion:200, rating:'Unsuitable', suitability:{drivenPile:1,groundScrew:1,ballast:1,concretePier:2} },
  PT: { desc:'Peat', bearing:200, lateral:25, friction:5, cohesion:50, rating:'Unsuitable', suitability:{drivenPile:1,groundScrew:0,ballast:1,concretePier:1} }
};
const POST_PROPS = {
  'w6x9':      { Ix: 16.4, Sx: 5.56, weight: 9,    depth: 5.90, flange: 3.94, area: 2.68, Fy: 50 },
  'w6x12':     { Ix: 22.1, Sx: 7.31, weight: 12,   depth: 6.03, flange: 4.00, area: 3.55, Fy: 50 },
  'w6x15':     { Ix: 29.1, Sx: 9.72, weight: 15,   depth: 5.99, flange: 5.99, area: 4.43, Fy: 50 },
  'w8x18':     { Ix: 61.9, Sx: 15.2, weight: 18,   depth: 8.14, flange: 5.25, area: 5.26, Fy: 50 },
  'round-pipe':{ Ix: 3.02, Sx: 2.01, weight: 7.58, depth: 3.50, flange: 3.50, area: 2.23, Fy: 35 }
};
const HURRICANE_SCALE = [
  { cat: 'TS', min: 39, max: 73, label: 'Tropical Storm' },
  { cat: '1', min: 74, max: 95, label: 'Category 1' },
  { cat: '2', min: 96, max: 110, label: 'Category 2' },
  { cat: '3', min: 111, max: 129, label: 'Major \u2014 Category 3' },
  { cat: '4', min: 130, max: 156, label: 'Major \u2014 Category 4' },
  { cat: '5', min: 157, max: 999, label: 'Catastrophic \u2014 Category 5' }
];
function getHurricaneCategory(windMph) {
  for (const h of HURRICANE_SCALE) { if (windMph >= h.min && windMph <= h.max) return h; }
  return windMph < 39 ? { cat: 'Sub-TS', min: 0, max: 38, label: 'Below tropical storm' } : HURRICANE_SCALE[5];
}
const MODULE_PSF = 2.5;          /* assumed module weight per sq ft of module area */

/* Geometry the load screening needs, derived from the actual layout. */
function buildLoadGeometry(state, calc) {
  const type = calc && calc.count10 > 0 ? '10' : (calc && calc.count8 > 0 ? '8' : '10');
  const rail = RAIL_SPECS[type];
  const mc = getSectionModuleCount(type, state.panelWidth);
  const moduleLb = (state.panelLength * state.panelWidth / 144) * MODULE_PSF;
  const sfx = type === '8' ? '8' : '10';
  const R = SECTION_RULES[type];
  const rackLb = R.mainRails * BOM_ITEMS['mainRail' + sfx].lb + R.midRails * BOM_ITEMS['midRail' + sfx].lb +
    R.sideRails * BOM_ITEMS.sideRail.lb + R.bearingRails * BOM_ITEMS.bearingRail.lb +
    BOM_ITEMS.diagBrace.lb + BOM_ITEMS.diagBraceMount.lb +   /* one brace + mount per post */
    R.assemblyBrackets * BOM_ITEMS.assemblyBracket.lb;
  return {
    sectionType: type,
    sectionLengthFt: rail.mainRailLengthIn / 12,
    modulesPerSection: mc.modules,
    sectionDeadLb: mc.modules * moduleLb + rackLb,
    hasSharedPost: calc ? !!calc.hasSharedPost : true,
    postLengthFt: postLengthFor(state, type)
  };
}

function calcWindLoads(params) {
  const V = params.windSpeed, exp = params.exposureCat, Kzt = params.kzt, Ke = params.ke;
  const tiltRad = params.tiltAngle * Math.PI / 180;
  const clearanceFt = params.groundClearance / 12;
  const g = params.geometry || buildLoadGeometry({ panelWidth: params.panelWidth || 41.3, panelLength: params.panelLength, }, null);

  /* Table = 2 modules up the slope plus the gap between them. */
  const tableDepthFt = (2 * params.panelLength + params.rowSpacing) / 12;
  const armFt = clearanceFt + (tableDepthFt / 2) * Math.sin(tiltRad);   /* height of table centre */
  const h = Math.max(armFt, 1);

  const table = WIND_EXPOSURE[exp] || WIND_EXPOSURE.C;
  let Kz = table[0][2];
  for (const row of table) { if (h >= row[0]) Kz = row[2]; }
  const Kd = 0.85;
  const qh = 0.00256 * Kz * Kzt * Kd * Ke * V * V;

  const zones = {};
  ['interior', 'edge', 'corner'].forEach(z => {
    const c = SOLAR_GCp[z];
    zones[z] = { uplift: Math.abs(qh * c.neg), downward: qh * c.pos, net: Math.max(Math.abs(qh * c.neg), qh * c.pos) };
  });

  /* Per-post tributary area. Every section of a 2-module-deep table sits on an edge,
     so an interior (shared) post sees the edge coefficient over a full section and an
     end post sees the corner coefficient over half a section. */
  const sectionArea = g.sectionLengthFt * tableDepthFt;
  const cases = [{ post: 'end', area: sectionArea / 2, zone: 'corner', dead: g.sectionDeadLb / 2 }];
  if (g.hasSharedPost) cases.push({ post: 'interior', area: sectionArea, zone: 'edge', dead: g.sectionDeadLb });
  cases.forEach(c => { c.upNormal = zones[c.zone].uplift * c.area; c.downNormal = zones[c.zone].downward * c.area; });
  const gov = cases.reduce((a, b) => (b.upNormal > a.upNormal ? b : a));

  const windUplift = gov.upNormal * Math.cos(tiltRad);      /* vertical, strength level */
  const windDown = gov.downNormal * Math.cos(tiltRad);
  const lateralUlt = Math.max(gov.upNormal, gov.downNormal) * Math.sin(tiltRad);
  const lateralAsd = 0.6 * lateralUlt;
  const momentAsd = lateralAsd * armFt;

  return {
    V: V, exp: exp, Kz: +Kz.toFixed(3), Kzt: Kzt, Kd: Kd, Ke: Ke, qh: +qh.toFixed(2), h: +h.toFixed(1),
    zones: zones, tiltRad: tiltRad,
    governingPost: gov.post, governingZone: gov.zone,
    sectionLengthFt: +g.sectionLengthFt.toFixed(2), tableDepthFt: +tableDepthFt.toFixed(2), armFt: +armFt.toFixed(2),
    tribArea: +gov.area.toFixed(1), deadLoadPost: +gov.dead.toFixed(0), postLengthFt: g.postLengthFt || 15,
    windUpliftPerPost: +windUplift.toFixed(0), windDownPerPost: +windDown.toFixed(0),
    maxUpliftPerPost: +windUplift.toFixed(0), maxDownwardPerPost: +windDown.toFixed(0),
    lateralForce: +lateralAsd.toFixed(0), overturningMoment: +momentAsd.toFixed(0),
    hurricaneCat: getHurricaneCategory(V)
  };
}

function calcFoundation(windLoads, params) {
  const soil = SOIL_DATA[params.soilClass] || SOIL_DATA.SM;
  const post = POST_PROPS[params.postType] || POST_PROPS['w6x9'];
  const bearingPsf = params.bearingPressure, soilGamma = params.soilUnitWeight;
  const frostIn = params.frostDepth, waterTable = params.waterTableDepth;
  const isCat5 = params.cat5Check, isHVHZ = params.hvhzCheck, sds = params.sds;

  const SF_bearing = isCat5 ? 3.0 : 2.5, SF_lateral = isCat5 ? 2.0 : 1.5;
  const SF_uplift = isCat5 ? 2.0 : 1.5, SF_overturn = isCat5 ? 2.0 : 1.5;

  /* Loads on the governing post, ASD combinations. */
  const D = windLoads.deadLoadPost;
  const snowPsf = 0.7 * 1.0 * 1.2 * 1.0 * params.snowLoad;
  const S = snowPsf * windLoads.tribArea * Math.cos(windLoads.tiltRad);
  const W_up = windLoads.windUpliftPerPost, W_dn = windLoads.windDownPerPost;
  const netUplift = Math.max(0, 0.6 * W_up - 0.6 * D);
  const totalDownward = Math.max(D + 0.6 * W_dn, D + S, D + 0.75 * 0.6 * W_dn + 0.75 * S);

  /* ── Driven pile ── */
  const pile = {};
  const Kp = Math.pow(Math.tan((45 + soil.friction / 2) * Math.PI / 180), 2);
  const pileWidth = post.flange / 12;
  const embedByLateral = Math.sqrt(windLoads.lateralForce * SF_lateral / (1.5 * Kp * soilGamma * pileWidth)) || 3;
  const embedByMoment = Math.pow(windLoads.overturningMoment * SF_overturn / (0.5 * Kp * soilGamma * pileWidth), 1 / 3) || 3;
  const delta = soil.friction * 0.67, Ks = 0.8;
  const perimeter = 2 * (post.depth + post.flange) / 12;
  const skinCoeff = 0.5 * Ks * soilGamma * Math.tan(delta * Math.PI / 180) * perimeter;
  const requiredUpliftResist = netUplift * SF_uplift;
  const embedByUplift = requiredUpliftResist > 0 && skinCoeff > 0 ? Math.sqrt(requiredUpliftResist / skinCoeff) : 2;
  const tipArea = (post.depth * post.flange) / 144;
  const Qb = bearingPsf * tipArea;
  const demandBearing = totalDownward * SF_bearing;
  let embedByBearing = 3;
  for (let L = 3; L <= 40; L += 0.5) { embedByBearing = L; if (Qb + skinCoeff * L * L >= demandBearing) break; }
  const embedByFrost = frostIn / 12 + 0.5;

  const embedments = { lateral: +embedByLateral.toFixed(1), moment: +embedByMoment.toFixed(1), uplift: +embedByUplift.toFixed(1), bearing: +embedByBearing.toFixed(1), frost: +embedByFrost.toFixed(1) };
  pile.embedDepth = Math.ceil(Math.max(embedByLateral, embedByMoment, embedByUplift, embedByBearing, embedByFrost, 3) * 2) / 2;
  pile.governedBy = Object.entries(embedments).reduce((a, b) => (a[1] >= b[1] ? a : b))[0];
  pile.embedments = embedments;
  /* The post runs from its tip to the table pivot (height of the table centre). */
  pile.totalLength = +(pile.embedDepth + windLoads.armFt).toFixed(1);
  pile.selectedLengthFt = windLoads.postLengthFt;
  pile.availableEmbedFt = +(windLoads.postLengthFt - windLoads.armFt).toFixed(1);
  pile.fits = pile.totalLength <= windLoads.postLengthFt;

  const Qs = skinCoeff * pile.embedDepth * pile.embedDepth;
  pile.endBearing = +Qb.toFixed(0); pile.skinFriction = +Qs.toFixed(0); pile.bearingCapacity = +(Qb + Qs).toFixed(0);
  pile.bearingDCR = +(demandBearing / (Qb + Qs)).toFixed(2);
  pile.upliftResist = Qs;
  pile.upliftDCR = netUplift > 0 ? +(requiredUpliftResist / Qs).toFixed(2) : 0;
  const fb = (windLoads.overturningMoment * 12) / post.Sx;
  const Fb = post.Fy * 1000 * 0.66;
  pile.bendingStress = +fb.toFixed(0); pile.allowableBending = +Fb.toFixed(0); pile.bendingDCR = +(fb / Fb).toFixed(2);

  /* ── Ground screw ── */
  const screw = {};
  const helixArea = Math.PI * Math.pow((10 / 12) / 2, 2);
  screw.bearingCapacity = bearingPsf * helixArea * 3;
  screw.bearingDCR = +(totalDownward / screw.bearingCapacity).toFixed(2);
  const screwEmbedByUplift = requiredUpliftResist > 0 ? Math.sqrt(requiredUpliftResist / (Math.PI * soilGamma * 2)) : 3;
  screw.embedDepth = Math.ceil(Math.max(screwEmbedByUplift, frostIn / 12 + 1, embedByLateral * 0.85, 4) * 2) / 2;
  screw.totalLength = +(screw.embedDepth + 1).toFixed(1);
  screw.requiredTorque = +(Math.max(totalDownward, netUplift) / 10).toFixed(0);
  screw.minInstallTorque = +(screw.requiredTorque * SF_bearing).toFixed(0);

  /* ── Ballast ── */
  const ballast = {};
  ballast.requiredWeight = +(netUplift * (isCat5 ? 2.0 : 1.5) + D).toFixed(0);
  ballast.concreteVolume = +(ballast.requiredWeight / 150).toFixed(1);
  ballast.cubicYards = +(ballast.concreteVolume / 27).toFixed(2);
  ballast.bearingPressure = +(ballast.requiredWeight / 9).toFixed(0);
  ballast.bearingDCR = +(ballast.bearingPressure / bearingPsf).toFixed(2);
  ballast.slidingResist = +(ballast.requiredWeight * Math.tan(soil.friction * 0.67 * Math.PI / 180)).toFixed(0);
  ballast.slidingDCR = windLoads.lateralForce > 0 && ballast.slidingResist > 0 ? +(windLoads.lateralForce / ballast.slidingResist).toFixed(2) : 0;

  /* ── Concrete pier ── */
  const pier = {};
  const pierArea = Math.PI * Math.pow((18 / 12) / 2, 2);
  pier.bearingCapacity = bearingPsf * pierArea;
  pier.bearingDCR = +(totalDownward / pier.bearingCapacity).toFixed(2);
  const pierEmbedByUplift = requiredUpliftResist > 0 ? requiredUpliftResist / (150 * pierArea) : 2;
  pier.embedDepth = Math.ceil(Math.max(frostIn / 12 + 0.5, embedByLateral * 0.7, pierEmbedByUplift, 3) * 2) / 2;
  pier.volume = +(pierArea * pier.embedDepth).toFixed(2);
  pier.cubicYards = +(pier.volume / 27).toFixed(3);
  pier.concretePerPost = +(pier.volume * 150).toFixed(0);

  const seismic = {};
  seismic.baseShear = +(0.2 * sds * D).toFixed(0);
  seismic.governs = seismic.baseShear > windLoads.lateralForce;

  const su = soil.suitability;
  const fndTypes = [
    { id: 'driven-pile', name: 'Driven Pile (W-Beam)', score: su.drivenPile, data: pile },
    { id: 'ground-screw', name: 'Ground Screw (Helical)', score: su.groundScrew, data: screw },
    { id: 'ballast', name: 'Ballast Block', score: su.ballast, data: ballast },
    { id: 'concrete-pier', name: 'Concrete Pier', score: su.concretePier, data: pier }
  ];
  if (waterTable < 5) { fndTypes[0].score -= 1; fndTypes[3].score -= 1; }
  if (isCat5 || windLoads.V >= 150) { fndTypes[2].score -= 2; }
  if (params.corrosionCheck) { fndTypes[0].score -= 1; }
  if (soil.rating === 'Unsuitable') { fndTypes.forEach(f => { if (f.id !== 'concrete-pier') f.score -= 2; }); }
  const recommended = [...fndTypes].sort((a, b) => b.score - a.score)[0];

  /* ── Screening verdict for the selected foundation ── */
  const reasons = [];
  const sel = params.foundationType || 'driven-pile';
  if (sel === 'driven-pile') {
    if (pile.bendingDCR > 1) reasons.push('Post bending is at ' + Math.round(pile.bendingDCR * 100) + '% of the screening limit for ' + (params.postType || 'w6x9').toUpperCase() + '.');
  } else if (sel === 'ground-screw') {
    if (screw.bearingDCR > 1) reasons.push('Downward load exceeds the generic helix bearing capacity.');
  } else if (sel === 'ballast') {
    if (ballast.bearingDCR > 1) reasons.push('Ballast bearing pressure exceeds the allowable soil bearing.');
    if (ballast.slidingDCR > 1) reasons.push('Ballast sliding resistance is below the lateral wind force.');
  } else if (sel === 'concrete-pier') {
    if (pier.bearingDCR > 1) reasons.push('Downward load exceeds the pier bearing capacity.');
  }
  if (soil.rating === 'Unsuitable') reasons.push(soil.desc + ' is not a suitable bearing soil.');
  if (seismic.governs) reasons.push('Seismic lateral load is larger than wind.');

  return {
    pile: pile, screw: screw, ballast: ballast, pier: pier, seismic: seismic,
    fndTypes: fndTypes, recommended: recommended, soil: soil, post: post,
    totalDownward: +totalDownward.toFixed(0), netUplift: +netUplift.toFixed(0),
    DL_post: +D.toFixed(0), snowPerPost: +S.toFixed(0), snowPsf: +snowPsf.toFixed(1),
    SF_bearing: SF_bearing, SF_lateral: SF_lateral, SF_uplift: SF_uplift, SF_overturn: SF_overturn,
    isCat5: isCat5, isHVHZ: isHVHZ, Kp: +Kp.toFixed(2),
    screen: { status: reasons.length ? 'review' : 'ok', reasons: reasons, embedmentFits: pile.fits }
  };
}

/* ══════════ SITE PLAN GEOMETRY ══════════
   Everything in inches, plan view, north at the top (the first builder row is the
   northern-most). A "table" is one section: two modules up the slope, one tilted plane. */
function tableGeometry(state) {
  const tilt = Math.max(0, Math.min(89, Number(state.tiltAngle) || 0)) * Math.PI / 180;
  const slopeIn = 2 * state.panelLength + (Number(state.rowSpacing) || 0);
  return { tiltRad: tilt, slopeIn: slopeIn, depthIn: slopeIn * Math.cos(tilt), riseIn: slopeIn * Math.sin(tilt) };
}
/* A section is as wide as its main rail. Its modules (with their clamps) sit centred on the rail. */
function sectionWidthIn(type) { return RAIL_SPECS[type] ? RAIL_SPECS[type].mainRailLengthIn : 0; }
function moduleRunIn(type, panelWidthIn) {
  const n = calcPanelsPerRow(type, panelWidthIn);
  return n > 0 ? n * panelWidthIn + (n - 1) * CLAMP_DIMS.midClampWidthIn : 0;
}
function buildSitePlan(state, layout) {
  const g = tableGeometry(state);
  const gap = Math.max(0, Number(state.layoutRowGap) || 0), secGap = Math.max(0, Number(state.sectionSpacing) || 0);
  const rows = [];
  let y = 0, width = 0, posts = 0, sections = 0, modules = 0;
  _layout(layout).forEach(row => {
    const secs = (row.sections || []).filter(s => SECTION_RULES[s.type]);
    if (!secs.length) return;
    if (rows.length) y += gap;
    /* An end post stands outside the frame: 1 in spacer + 2 in journal + half the web. The row is measured post to post. */
    const out = { index: rows.length, yIn: y, depthIn: g.depthIn, sections: [], postsIn: [0], modules: 0 };
    let x = END_POST_OFFSET_IN;
    secs.forEach((sec, i) => {
      const ppr = calcPanelsPerRow(sec.type, state.panelWidth), w = sectionWidthIn(sec.type), run = moduleRunIn(sec.type, state.panelWidth);
      if (i) { out.postsIn.push(x + secGap / 2); x += secGap; }      /* shared post stands between the two rail ends */
      out.sections.push({ xIn: x, widthIn: w, moduleXIn: x + (w - run) / 2, moduleWidthIn: run, type: sec.type, panelsPerRow: ppr, num: sec._num || 0 });
      out.modules += ppr * 2;
      x += w;
    });
    out.postsIn.push(x + END_POST_OFFSET_IN);
    out.widthIn = x + END_POST_OFFSET_IN;
    posts += out.postsIn.length; sections += secs.length; modules += out.modules;
    if (out.widthIn > width) width = out.widthIn;
    rows.push(out);
    y += g.depthIn;
  });
  const sqft = (width / 12) * (y / 12);
  return {
    rows: rows, widthIn: width, depthIn: y, tableDepthIn: g.depthIn, tableSlopeIn: g.slopeIn, tableRiseIn: g.riseIn,
    rowGapIn: gap, pitchIn: g.depthIn + gap, sectionGapIn: secGap,
    postCount: posts, sectionCount: sections, moduleCount: modules,
    footprintSqFt: sqft, acres: sqft / 43560
  };
}

/* ══════════ ROW-TO-ROW SHADING ══════════
   How much the row in front shades the row behind it, for long east-west rows facing the
   equator on level ground. Times are solar time (the sun is due south at 12:00).
   This is an estimate for spacing decisions, not an energy guarantee. */
const SHADE_ASSUMPTIONS = [
  'Rows are treated as long, straight, level and facing due south (due north in the southern hemisphere). Sloping ground changes the answer.',
  'Times are solar time: the sun is highest at 12:00. Clock time differs by up to about an hour depending on longitude and daylight saving.',
  'Yearly loss is weighed with a clear-sky model and assumes 65% of yearly energy arrives as direct sun. Cloudy sites lose less, very clear sites more.',
  'Loss is counted in proportion to the shaded area. Modules wired in strings without optimizers can lose more than their shaded area.',
  'Only the rows behind another row are shaded. The front row, trees, buildings and terrain are not modelled.'
];
const SHADE_BEAM_SHARE = 0.65;
const SHADE_MONTHS = [
  { name: 'Jan', day: 17, days: 31 }, { name: 'Feb', day: 47, days: 28 }, { name: 'Mar', day: 75, days: 31 },
  { name: 'Apr', day: 105, days: 30 }, { name: 'May', day: 135, days: 31 }, { name: 'Jun', day: 162, days: 30 },
  { name: 'Jul', day: 198, days: 31 }, { name: 'Aug', day: 228, days: 31 }, { name: 'Sep', day: 258, days: 30 },
  { name: 'Oct', day: 288, days: 31 }, { name: 'Nov', day: 318, days: 30 }, { name: 'Dec', day: 344, days: 31 }
];
const SHORTEST_DAY_DECL = -23.45 * Math.PI / 180;
function solarDeclination(dayOfYear) { return 23.45 * Math.PI / 180 * Math.sin(2 * Math.PI * (284 + dayOfYear) / 365); }
/* Sun direction for a site in the northern hemisphere frame: `up` = sin(altitude),
   `toEquator` = horizontal component pointing toward the equator (the way the modules face). */
function sunVector(latRad, decl, solarHour) {
  const H = (solarHour - 12) * 15 * Math.PI / 180;
  return {
    up: Math.sin(latRad) * Math.sin(decl) + Math.cos(latRad) * Math.cos(decl) * Math.cos(H),
    toEquator: Math.sin(latRad) * Math.cos(decl) * Math.cos(H) - Math.cos(latRad) * Math.sin(decl)
  };
}
/* Fraction (0..1) of the rear table's slope that is in the front row's shadow. */
function shadeFraction(g, gapIn, sun) {
  if (!(sun.up > 0) || !(sun.toEquator > 0) || !(g.riseIn > 0)) return 0;
  const t = sun.up / sun.toEquator;                                    /* tan of the profile angle */
  const s = (g.riseIn - gapIn * t) / (Math.sin(g.tiltRad) + Math.cos(g.tiltRad) * t);
  return Math.max(0, Math.min(1, s / g.slopeIn));
}
/* Length of the shadow on the ground behind a row's top edge, inches (Infinity when the sun is down). */
function shadowLengthIn(g, sun) {
  if (!(sun.up > 0)) return Infinity;
  return sun.toEquator > 0 ? g.riseIn * sun.toEquator / sun.up : 0;
}
function _clearSkyBeam(up) {                                            /* W/m2 of direct sun, Kasten-Young air mass */
  if (!(up > 0)) return 0;
  const altDeg = Math.asin(Math.min(1, up)) * 180 / Math.PI;
  const am = 1 / (up + 0.50572 * Math.pow(altDeg + 6.07995, -1.6364));
  return 1361 * Math.pow(0.7, Math.pow(am, 0.678));
}
function minGapForWindow(g, latRad, fromHour, toHour) {
  let worst = 0;
  for (let h = fromHour; h <= toHour + 1e-9; h += 0.25) {
    const len = shadowLengthIn(g, sunVector(latRad, SHORTEST_DAY_DECL, h));
    if (!isFinite(len)) return null;                                    /* sun is not up for the whole window */
    if (len > worst) worst = len;
  }
  return worst;
}
/* input: { latitude, tiltAngle, panelLength, rowSpacing, layoutRowGap, rearShare }
   rearShare = share of the array's modules that sit behind another row (0 for a single row). */
function calcShading(input) {
  const latDeg = Number(input.latitude), south = latDeg < 0;
  const lat = Math.min(89, Math.abs(isFinite(latDeg) ? latDeg : 0)) * Math.PI / 180;
  const g = tableGeometry(input), gap = Math.max(0, Number(input.layoutRowGap) || 0);
  const rearShare = Math.max(0, Math.min(1, input.rearShare == null ? 1 : Number(input.rearShare)));

  /* Shortest day */
  const noon = sunVector(lat, SHORTEST_DAY_DECL, 12);
  let first = null, last = null, sunrise = null, sunset = null;
  for (let m = 0; m <= 24 * 60; m++) {
    const sv = sunVector(lat, SHORTEST_DAY_DECL, m / 60);
    if (!(sv.up > 0)) continue;
    if (sunrise === null) sunrise = m;
    sunset = m;
    if (shadeFraction(g, gap, sv) === 0) { if (first === null) first = m; last = m; }
  }
  const shortest = {
    noonSunAltitudeDeg: +(Math.asin(Math.max(-1, Math.min(1, noon.up))) * 180 / Math.PI).toFixed(1),
    noonShadowIn: isFinite(shadowLengthIn(g, noon)) ? +shadowLengthIn(g, noon).toFixed(1) : null,
    noonShadedPct: +(shadeFraction(g, gap, noon) * 100).toFixed(1),
    shadeFreeFrom: first === null ? null : first / 60, shadeFreeTo: last === null ? null : last / 60,
    shadeFreeHours: first === null ? 0 : +((last - first) / 60).toFixed(2),
    daylightHours: sunrise === null ? 0 : +((sunset - sunrise) / 60).toFixed(2)
  };
  const gap93 = minGapForWindow(g, lat, 9, 15), gap102 = minGapForWindow(g, lat, 10, 14);

  /* Year: direct-sun energy on the rear table with and without the shadow */
  let yearClear = 0, yearGot = 0;
  const monthly = SHADE_MONTHS.map((mo, i) => {
    const decl = solarDeclination(mo.day);
    let clear = 0, got = 0;
    for (let m = 2; m < 24 * 60; m += 5) {
      const sv = sunVector(lat, decl, m / 60);
      if (!(sv.up > 0)) continue;
      const cosInc = sv.toEquator * Math.sin(g.tiltRad) + sv.up * Math.cos(g.tiltRad);
      if (!(cosInc > 0)) continue;
      const e = _clearSkyBeam(sv.up) * cosInc;
      clear += e; got += e * (1 - shadeFraction(g, gap, sv));
    }
    yearClear += clear * mo.days; yearGot += got * mo.days;
    /* In the southern hemisphere the seasons are six months out of step. */
    return { month: SHADE_MONTHS[south ? (i + 6) % 12 : i].name, order: south ? (i + 6) % 12 : i,
      rearRowLossPct: clear > 0 ? +((1 - got / clear) * SHADE_BEAM_SHARE * 100).toFixed(2) : 0 };
  }).sort((a, b) => a.order - b.order);
  const rearLoss = yearClear > 0 ? (1 - yearGot / yearClear) * SHADE_BEAM_SHARE * 100 : 0;

  let status = 'ok';
  if (gap93 === null || gap < gap93 - 0.5) status = 'tight';
  if (shortest.noonShadedPct > 0) status = 'shaded';
  return {
    latitude: latDeg, hemisphere: south ? 'south' : 'north',
    table: { slopeIn: +g.slopeIn.toFixed(1), depthIn: +g.depthIn.toFixed(1), riseIn: +g.riseIn.toFixed(1) },
    rowGapIn: gap, pitchIn: +(g.depthIn + gap).toFixed(1),
    groundCoverRatio: g.depthIn + gap > 0 ? +(g.depthIn / (g.depthIn + gap)).toFixed(2) : 1,
    shortestDay: shortest,
    minGapIn: { nineToThree: gap93 === null ? null : +gap93.toFixed(1), tenToTwo: gap102 === null ? null : +gap102.toFixed(1) },
    monthly: monthly,
    rearRowLossPct: +rearLoss.toFixed(2), rearShare: rearShare, arrayLossPct: +(rearLoss * rearShare).toFixed(2),
    status: status
  };
}
/* Share of modules that have another row in front of them (every row except the southern-most). */
function rearRowShare(plan) {
  if (!plan || plan.rows.length < 2 || !plan.moduleCount) return 0;
  return 1 - plan.rows[plan.rows.length - 1].modules / plan.moduleCount;
}

/* Node (tests) */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    PANELS, INVERTERS, RAIL_SPECS, POST_GAP_IN, END_POST_OFFSET_IN, CLAMP_DIMS, inverterService, BOM_ITEMS, SECTION_RULES, CATEGORY_ORDER, ENGINEERING_ASSUMPTIONS, SOIL_DATA, SOLAR_GCp,
    calcPanelsPerRow, getSectionModuleCount, calculateSectionBreakdown, calculateProjectTotals,
    pickInverter, resolveInverter, generateBom, aggregateBomLines, bomWeightLb, setPostReview, postLengthFor,
    buildLoadGeometry, calcWindLoads, calcFoundation, getHurricaneCategory,
    tableGeometry, sectionWidthIn, buildSitePlan, calcShading, rearRowShare, sunVector, shadeFraction, SHADE_ASSUMPTIONS
  };
}
