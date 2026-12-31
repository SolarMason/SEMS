/* SEMS structural basis · traceable calculations for Avans fixed-tilt ground mounts.
   Every step records its formula, the numbers put into it, and the code clause it comes from.

   IMPORTANT, and printed on every package this file produces:
   - Code tables below were entered from working knowledge of the standards, not from a licensed copy.
     Each entry in CODE_REGISTER carries a status. Until an engineer checks an entry against the
     published standard and marks it verified, any package that uses it is stamped PRELIMINARY.
   - A calculation package from this file is an aid for a licensed Professional Engineer.
     It is not a stamped design and is not for construction or permit on its own. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./sems-engine.js'));
  else root.SEMSStruct = factory(null);
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';
  const eng = E || { RAIL_SPECS: RAIL_SPECS, POST_GAP_IN: POST_GAP_IN, SOIL_DATA: SOIL_DATA, getSectionModuleCount: getSectionModuleCount };

  /* ───────── the code data register: the single trusted source for every code value ─────────
     status: 'unverified' (not yet checked by an engineer) or 'verified' (checked by an engineer, with who/when).
     To verify an entry: an engineer compares it with the published standard and signs it off on the Admin page.
     Only an engineer's check makes an entry 'verified'. The desk comparisons in SOURCE_CHECKS below record what
     each entry was compared with and never change its status: a package stays PRELIMINARY until an engineer signs. */
  const CODE_REGISTER = {
    'asce7-vel': { cite: 'ASCE 7-16 Eq. 26.10-1 (ASCE 7-22 Eq. 26.10-1 with Kd applied in the pressure equation)', title: 'Velocity pressure', text: 'qz = 0.00256 Kz Kzt Kd Ke V² (psf, V in mph)', data: { coefficient: 0.00256 }, status: 'unverified' },
    'asce7-kz': { cite: 'ASCE 7-16 Table 26.10-1', title: 'Velocity pressure exposure coefficient at or below 15 ft', text: 'Kz = 0.57 (Exposure B), 0.85 (C), 1.03 (D) for height 0 to 15 ft', data: { B: 0.57, C: 0.85, D: 1.03 }, status: 'unverified' },
    'asce7-kd': { cite: 'ASCE 7-16 Table 26.6-1', title: 'Wind directionality factor', text: 'Kd = 0.85', data: 0.85, status: 'unverified' },
    'asce7-g': { cite: 'ASCE 7-16 Section 26.11.1', title: 'Gust-effect factor, rigid structure', text: 'G = 0.85', data: 0.85, status: 'unverified' },
    'asce7-cn': {
      cite: 'ASCE 7-16 Figure 27.3-4 (monoslope free roof, clear wind flow) with Eq. 27.3-2, p = qh G CN',
      title: 'Net pressure coefficients, monoslope free roof', status: 'unverified',
      text: 'CNW on the windward half and CNL on the leeward half of the surface; load cases A and B; wind direction 0° and 180°. Positive acts toward the top surface. Linear interpolation between 7.5° and 45°; below 7.5° the 0° coefficients are used (Note 3). The figure applies for 0.25 ≤ h/L ≤ 1.0.',
      note: 'ASCE 7-22 Section 29.4.5 adds a dedicated method for ground-mounted fixed-tilt arrays. This file does not implement it yet; where the adopted code is ASCE 7-22 the engineer must confirm this method is acceptable to the AHJ or substitute 29.4.5.',
      /* angle: { g0: {A:[CNW,CNL], B:[CNW,CNL]}, g180: {...} } */
      data: {
        0:    { g0: { A: [1.2, 0.3],   B: [-1.1, -0.1] }, g180: { A: [1.2, 0.3], B: [-1.1, -0.1] } },
        7.5:  { g0: { A: [-0.6, -1.0], B: [-1.4, 0.0] },  g180: { A: [0.9, 1.5], B: [1.6, 0.3] } },
        15:   { g0: { A: [-0.9, -1.3], B: [-1.9, 0.0] },  g180: { A: [1.3, 1.6], B: [1.8, 0.6] } },
        22.5: { g0: { A: [-1.5, -1.6], B: [-2.4, -0.3] }, g180: { A: [1.7, 1.8], B: [2.2, 0.7] } },
        30:   { g0: { A: [-1.8, -1.8], B: [-2.5, -0.5] }, g180: { A: [2.1, 2.1], B: [2.6, 1.0] } },
        37.5: { g0: { A: [-1.8, -1.8], B: [-2.4, -0.6] }, g180: { A: [2.1, 2.2], B: [2.7, 1.1] } },
        45:   { g0: { A: [-1.6, -1.8], B: [-2.3, -0.7] }, g180: { A: [2.2, 2.5], B: [2.6, 1.4] } }
      }
    },
    'asce7-minwind': { cite: 'ASCE 7-16 Section 27.1.5', title: 'Minimum design wind load, open buildings', text: 'Design wind force for open buildings not less than 16 psf multiplied by the area Af (Section 26.3: the area normal to the wind direction or projected on a plane normal to it)', data: 16, status: 'unverified' },
    'asce7-snow': { cite: 'ASCE 7-16 Eq. 7.3-1 and Section 7.4', title: 'Roof snow load', text: 'pf = 0.7 Ce Ct Is pg, with Ce = 1.0, Ct = 1.2 (unheated, open), Is = 1.0, Cs = 1.0 (no slope reduction taken)', data: { coefficient: 0.7, Ce: 1.0, Ct: 1.2, Is: 1.0, Cs: 1.0 }, status: 'unverified' },
    'asce7-combos': { cite: 'ASCE 7-16 Section 2.4.1, combinations 3, 5, 6 and 7 (allowable stress design)', title: 'Load combinations', text: 'D + S (3);  D + 0.6W (5);  D + 0.75(0.6W) + 0.75S (6, live load zero);  0.6D + 0.6W (7)', data: { wind: 0.6, deadResisting: 0.6, combined: 0.75 }, status: 'unverified' },
    'asce7-saffir': {
      cite: 'ASCE 7-16 Commentary Table C26.5-2', title: 'Saffir-Simpson category and equivalent 3-second gust over land (Exposure C)', status: 'unverified',
      text: 'Category 1: 81 to 105 mph; 2: 106 to 121; 3: 122 to 142; 4: 143 to 172; 5: above 173. The commentary gives these as a guide only. Sustained 1-minute speeds over water: 74, 96, 111, 130 and 157 mph thresholds (NOAA Saffir-Simpson scale).',
      data: { 1: [81, 105], 2: [106, 121], 3: [122, 142], 4: [143, 172], 5: [173, null] }
    },
    'ibc-lateral': { cite: 'IBC 2021 Section 1807.3.2.1, Eq. 18-1 (nonconstrained)', title: 'Embedded post depth for lateral load', text: 'd = 0.5A{1 + [1 + (4.36h/A)]^½},  A = 2.34P / (S1 b);  S1 = lateral bearing at one-third the embedment, d limited to 12 ft for S1', data: { a: 2.34, k: 4.36, maxDepthFt: 12 }, status: 'unverified' },
    'ibc-soil': { cite: 'IBC 2021 Table 1806.2', title: 'Presumptive load-bearing values', status: 'unverified',
      text: 'Vertical / lateral (psf per ft of depth): sandy gravel or gravel (GW, GP) 3,000 / 200; sand, silty or clayey sand, silty or clayey gravel (SW, SP, SM, SC, GM, GC) 2,000 / 150; clay, sandy or silty clay, silt (CL, ML, MH, CH) 1,500 / 100',
      data: { GW: [3000, 200], GP: [3000, 200], SW: [2000, 150], SP: [2000, 150], SM: [2000, 150], SC: [2000, 150], GM: [2000, 150], GC: [2000, 150], CL: [1500, 100], ML: [1500, 100], MH: [1500, 100], CH: [1500, 100] } },
    'ibc-pole2x': { cite: 'IBC 2021 Section 1806.3.4', title: 'Isolated poles', text: 'Lateral bearing may be taken as twice the tabulated value for isolated poles that are not adversely affected by ½ in of movement at the ground surface', data: 2, status: 'unverified' },
    'ibc-uplift': { cite: 'IBC 2021 Section 1810.3.3.1.5', title: 'Allowable uplift without a load test', text: 'Allowable uplift = ultimate uplift resistance divided by a safety factor of 3', data: 3,
      note: 'The exception to this section allows a safety factor of 2 where the uplift is from wind or seismic load and the capacity is found by analysis. This file keeps 3 for every case.', status: 'unverified' },
    'ibc-sliding': { cite: 'IBC 2021 Table 1806.2 (lateral sliding resistance)', title: 'Sliding friction under a footing', text: 'Coefficient of friction: 0.35 for sandy gravel and gravel; 0.25 for sand, silty sand, clayey sand, silty gravel and clayey gravel. Clay and silt use a cohesion value instead.', data: { GW: 0.35, GP: 0.35, GM: 0.25, GC: 0.25, SW: 0.25, SP: 0.25, SM: 0.25, SC: 0.25 }, status: 'unverified' },
    'stab-0.6d': { cite: 'ASCE 7-16 Section 2.4.1, combination 0.6D + 0.6W (IBC 2021 Section 1605)', title: 'Stability of a gravity foundation', text: 'Uplift, sliding and overturning are checked with only 0.6 of the dead load resisting 0.6 of the wind. A further safety factor can be applied on top.', status: 'unverified' },
    'mech-bearing': { cite: 'Statics of a rigid footing on soil (linear pressure)', title: 'Soil pressure under a block with moment', text: 'e = M/P. If e ≤ L/6: q = P/(L B) × (1 + 6e/L). If e > L/6: q = 2P / (3 B (L/2 − e)). The block overturns when e reaches L/2.', status: 'unverified' },
    'ibc-frost': { cite: 'IBC 2021 Section 1809.5', title: 'Frost protection', text: 'Foundations extend below the frost line of the locality', status: 'unverified' },
    'aisc-flex': { cite: 'AISC 360-16 Section F2 (allowable stress design, Ω = 1.67)', title: 'Post bending', text: 'Allowable bending stress taken as 0.6 Fy on the elastic section modulus (equal to Fy Sx / 1.67)', data: { fraction: 0.6, omega: 1.67 },
      note: 'The 0.6 Fy value is the upper limit. It is lowered for lateral-torsional buckling (Section F2.2) and for a flange that is not compact (Section F3): see the buckling limits entry.', status: 'unverified' },
    'aisc-ltb': { cite: 'AISC 360-16 Section F2.2 (Eqs. F2-2 to F2-6), Section F3.2 (Eq. F3-1), Table B4.1b case 10, Section F1 (Cb)', title: 'Post bending: buckling limits',
      text: 'Lp = 1.76 ry √(E/Fy). Lr = 1.95 rts (E / 0.7Fy) √(Jc/(Sx ho) + √((Jc/(Sx ho))² + 6.76 (0.7Fy/E)²)), c = 1. Between Lp and Lr: Mn = Cb [Mp − (Mp − 0.7 Fy Sx)(Lb − Lp)/(Lr − Lp)]. Beyond Lr: Mn = Fcr Sx with Fcr = Cb π² E / (Lb/rts)² × √(1 + 0.078 (Jc/(Sx ho)) (Lb/rts)²). Flange not compact (bf/2tf above 0.38 √(E/Fy)): Mn = Mp − (Mp − 0.7 Fy Sx)(λ − λp)/(λr − λp), λr = 1.0 √(E/Fy). Cb = 1.0. E = 29,000 ksi. Allowable = Mn / 1.67, and never more than 0.6 Fy Sx.',
      data: { E: 29000, lp: 1.76, lr: 1.95, lrTerm: 6.76, fcrTerm: 0.078, residual: 0.7, lamP: 0.38, lamR: 1.0, Cb: 1.0 },
      note: 'The unbraced length is taken as the height from grade to the pivot, with the post held against twist at the foundation and Cb = 1.0. A cantilever whose top is free to move sideways and twist can need a longer effective length: the engineer must confirm how the rail frame restrains the post top. For a driven post the point of fixity is below grade, so the true length is longer than used here.', status: 'unverified' },
    'aisc-shapes': { cite: 'AISC Steel Construction Manual, 15th ed., Table 1-1', title: 'Post section properties', text: 'Depth, flange width, Sx, Zx, Sy, Ix, ry, rts, J, ho, bf/2tf and weight of W6x9, W6x12, W6x15, W8x18; ASTM A992, Fy = 50 ksi',
      note: 'W6x9 and W6x15 have flanges that are not compact at Fy = 50 ksi (AISC 360-16, user note to Section F2). The 3 in pipe is Pipe 3 STD (Table 1-14, ASTM A53 Grade B, Fy = 35 ksi): 7.58 lb/ft, I = 2.85 in4, S = 1.63 in3 on the design wall of 0.93 times nominal (AISC 360-16 Section B4.2).', status: 'unverified' },
    'aisc-comp': { cite: 'AISC 360-16 Section E3 (Eqs. E3-1 to E3-4), Section E1 (Ωc = 1.67), user note to Section E2, Commentary Table C-A-7.1 (case e), Section D2 (Eq. D2-1, Ωt = 1.67)', title: 'Post in axial compression and tension',
      text: 'Pn = Fcr Ag. Fe = π² E / (Lc/r)², Lc = K L. Lc/r up to 4.71 √(E/Fy): Fcr = 0.658^(Fy/Fe) Fy; above: Fcr = 0.877 Fe. Allowable compression = Pn / 1.67. K = 2.1 for a post fixed at its base and free to sway and rotate at its top (recommended design value; the theoretical value is 2.0). Lc/r should preferably not exceed 200. Tension: allowable = Fy Ag / 1.67 (yielding of the gross section). E = 29,000 ksi.',
      data: { E: 29000, omegaC: 1.67, limit: 4.71, inelastic: 0.658, elastic: 0.877, K: 2.1, slenderMax: 200, omegaT: 1.67 },
      note: 'The length is the height from grade to the pivot, about both axes, with the same K. For a driven post the point of fixity is below grade, so the true length is longer. The W shapes and the pipe used here have no slender elements in compression at their yield stress (Table B4.1a), so Section E7 does not apply. Rupture of the net section at the bolt holes (Section D2(b)) is a separate check: see the bolt holes entry.', status: 'unverified' },
    'aisc-h1': { cite: 'AISC 360-16 Section H1.1 (Eqs. H1-1a and H1-1b), Section H1.2; Appendix 8 Section 8.2.2 (Eqs. A-8-6 to A-8-8, α = 1.6 for allowable stress design)', title: 'Post under axial load and bending together',
      text: 'Pr/Pc at or above 0.2: Pr/Pc + (8/9)(Mrx/Mcx + Mry/Mcy) ≤ 1.0. Below 0.2: Pr/(2 Pc) + (Mrx/Mcx + Mry/Mcy) ≤ 1.0. The same two equations with tension. Moments with compression are raised for second-order effects by B2 = 1 / (1 − α Pstory / Pe story), α = 1.6, Pe story = RM H L / ΔH, RM = 0.85 for a post that is its own moment frame; for a cantilever ΔH = H L³ / 3EI, so Pe story = 0.85 × 3 E I / L².',
      data: { split: 0.2, factor: 8 / 9, alpha: 1.6, RM: 0.85 },
      note: 'Each load combination is taken with the axial load and the moment that act together. Wind across the row and force along the row are separate load cases and are not added. Mcx is the allowable moment of the bending check (buckling included); Mcy is 0.6 Fy Sy, which is below the Fy Zy / 1.67 that Section F6 allows.', status: 'unverified' },
    'aisc-shapes-axial': { cite: 'AISC Steel Construction Manual, 15th ed., Table 1-1 and Table 1-14', title: 'Post section properties for axial load', text: 'Area A and radius of gyration rx of W6x9, W6x12, W6x15, W8x18; area and radius of gyration of Pipe 3 STD on its design wall. Iy is taken as A ry².',
      note: 'Used only by the check of axial load with bending.', status: 'unverified' },
    'aisc-rupture': { cite: 'AISC 360-16 Sections D2, D3, F13.1 and H4 (Eqs. D2-2, D3-1, F13-1 and H4-1; Ωt = 2.00), Section B4.3b, Table J3.3', title: 'Post: rupture at its bolt holes',
      text: 'Tension rupture: Pn = Fu Ae, allowable = Pn / 2.00, Ae = An U. Net area: gross area less hole width × thickness for each hole on the cross-section, the hole width taken 1/16 in larger than the hole. Standard hole for a ½ in bolt: 9/16 in. For a W shape U need not be less than the gross area of the connected element over the gross area of the member. Holes in the tension flange: if Fu Afn ≥ Yt Fy Afg rupture does not limit bending; if less, Mn at the holes is no more than Fu Afn / Afg × Sx. Yt = 1.0 for Fy/Fu up to 0.8, else 1.1. Allowable moment = Mn / 1.67. Tension and bending together at flange holes: Pr/Pc + Mrx/Mcx ≤ 1.0, Pc from tension rupture of the net section, Mcx from the flange rupture limit, or from Mp where that limit does not apply.',
      data: { omegaT: 2.00, omegaB: 1.67, holeAdd: 0.0625, YtLow: 1.0, YtHigh: 1.1, YtLimit: 0.8 },
      note: 'At the journal the pull enters the post through its web only, so U is taken at its lower bound (web area over gross area); Table D3.1 could give more. At the brace mount the post runs through the section and U = 1. Compression in the post is not taken to relieve the flange (Section H4 allows it). Block shear, bearing and tear-out at the bolts are not checked.', status: 'unverified' },
    'sems-holes': { cite: 'SEMS cut sheets for the post and its fittings (V1.0: Avans Series W-Beam; W-Beam Journal JA12012022; Avans Series Diagonal Brace Mount STA122023)', title: 'Bolt holes in the post', text: 'Journal: ½ in bolts through the post web, two on a cross-section. Brace mount: four ½ in bolts through one flange, two on a cross-section, under a base 5.5 in long. Standard holes.',
      data: { boltIn: 0.5, holeIn: 0.5625, webAcross: 2, flangeAcross: 2, mountBaseIn: 5.5 },
      note: 'ASSUMED: the cut sheets draw the holes but give no hole diameter and no position on the post. Standard holes are assumed, and the lowest flange holes are taken half a mount base below the point where the brace meets the post.', status: 'unverified' },
    'aisc-shapes-holes': { cite: 'AISC Steel Construction Manual, 15th ed., Table 1-1 and Table 2-4', title: 'Post web and flange thickness, tensile strength', text: 'Web thickness tw and flange thickness tf of W6x9, W6x12, W6x15, W8x18; ASTM A992, Fu = 65 ksi',
      note: 'Used only by the check of the bolt holes.', status: 'unverified' },
    'mech-beam': { cite: 'Statics of a simply supported beam under uniform load', title: 'Bending in a rail', text: 'M = w L² / 8, with w the load per foot of rail and L the span between its supports. Bending stress = M / S.', status: 'unverified' },
    'aisc-bolt': { cite: 'AISC 360-16 Table J3.2 and Section J3.6 (allowable stress design, Ω = 2.00)', title: 'Bolt shear', text: 'Allowable shear per shear plane = Fnv Ab / Ω. Nominal shear stress Fnv, threads in the shear plane: A307 27 ksi; Group A (A325) 54 ksi; Group B (A490) 68 ksi.', data: { A307: 27, A325: 54, A490: 68, omega: 2 }, status: 'unverified' },
    'aci-plain': { cite: 'ACI 318-19 Section 14.5.2.1 and Table 21.2.1 (structural plain concrete)', title: 'Bending strength of unreinforced concrete', text: 'φMn = φ × 5 λ √f′c × Sm, with φ = 0.60, λ = 1.0 for normal-weight concrete and Sm the elastic section modulus.', data: { phi: 0.6, coefficient: 5 }, status: 'unverified',
      note: 'Not applied here: the second limit of Section 14.5.2.1, 0.85 f′c Sm at the compression face, and Section 14.5.1.7, which takes the thickness of concrete cast against soil as 2 in less than specified.' },
    'aci-minsteel': { cite: 'ACI 318-19 Section 24.4.3.2', title: 'Minimum shrinkage and temperature steel', text: 'Area of deformed bars not less than 0.0018 × gross concrete area, each direction.', data: 0.0018, status: 'unverified' },
    'astm-bars': { cite: 'ASTM A615, nominal bar areas; ACI 318-19 Section 24.4.3.3 for the 18 in spacing limit', title: 'Reinforcing bar sizes', text: 'Bar area: #4 = 0.20 sq in, #5 = 0.31 sq in, #6 = 0.44 sq in. Bars spaced not more than 18 in apart.', data: { '#4': 0.20, '#5': 0.31, '#6': 0.44, maxSpacingIn: 18 }, status: 'unverified' },
    'asce7-lrfd': { cite: 'ASCE 7-16 Section 2.3.1 (strength design)', title: 'Service to strength factor for the block', text: 'Soil pressure from the allowable-stress combinations is multiplied by 1.6 to reach strength level (a single factor).', data: 1.6,
      note: 'Wind at strength level is 1.0W against 0.6W in allowable stress design, a ratio of 1.67, so 1.6 is slightly low where wind governs the soil pressure and high where dead load governs. The engineer should confirm the factor for the governing case.', status: 'unverified' },
    'asce7-seismic': { cite: 'ASCE 7-16 Section 12.8.1.1 (Eq. 12.8-2), Section 15.4.1 (Eq. 15.4-1), Table 15.4-2, Table 1.5-2, Section 2.4.5', title: 'Seismic base shear', text: 'V = Cs W with Cs = SDS Ie / R, not less than 0.044 SDS Ie and not less than 0.03. Nonbuilding structure not similar to buildings, all other self-supporting structures: R = 1.25. Importance factor Ie = 1.00 (Risk Category I and II), 1.25 (III), 1.50 (IV). Allowable stress design uses 0.7 E.', data: { R: 1.25, Ie: { I: 1, II: 1, III: 1.25, IV: 1.5 }, asd: 0.7, minFactor: 0.044, minCs: 0.03 }, status: 'unverified',
      note: 'Not applied here: Eq. 15.4-2 (Cs not less than 0.8 S1 / (R/Ie) where S1 is 0.6 g or more; S1 is not an input), the vertical seismic effect Ev, and the 50 ft height limit of this row in Seismic Design Categories D to F. Published ground-mount calculations also use R = 1.25 from the cantilever column row of Table 12.2-1, and R = 2 under ASCE 7-22; 1.25 gives the largest force of these.' },
    'mech-cantilever': { cite: 'Statics of a cantilever', title: 'Sway of the post top', text: 'Deflection = P h³ / (3 E I) + M h² / (2 E I), post taken as fixed at grade, E = 29,000 ksi for steel.', data: { E: 29000 }, status: 'unverified' },
    'mech-brace': { cite: 'Statics of the brace triangle', title: 'Force in the diagonal brace', text: 'Brace force = moment about the pivot / perpendicular distance from the pivot to the brace. The brace (45 in) meets the post and the frame at equal distances from the pivot.', status: 'unverified' },
    'code-editions': { cite: 'Adopted building codes and the ASCE 7 edition each references', title: 'Code edition by jurisdiction', text: 'IBC 2018 and IBC 2021 reference ASCE 7-16. IBC 2024 references ASCE 7-22. Florida Building Code 8th Edition (2023) references ASCE 7-22. Puerto Rico Building Code 2018 is based on IBC 2018 and references ASCE 7-16.', data: { 'IBC-2018': '7-16', 'IBC-2021': '7-16', 'IBC-2024': '7-22', 'FBC-2023': '7-22', 'PRBC-2018': '7-16' }, status: 'unverified' },
    'sems-geom': { cite: 'SEMS Avans cut sheets (main rail, journal, pole hardware, strut kit)', title: 'Rack geometry', text: 'Post spacing = main rail length + 6 in. Table = 2 modules up the slope, pivot at the table centre.', status: 'verified', verifiedBy: 'cut-sheet bolt lengths', verifiedOn: '2026-12-27' }
  };
  /* ───────── desk comparisons (not an engineer's check) ─────────
     What each entry was compared with, by whom and when. level:
       'published'    the publisher's own text was read
       'reproduction' a full reproduction of the published text by a third party was read
       'secondary'    only articles, course notes, producer tables or software documentation were read
       'none'         not compared with anything outside this file
     result: 'agrees', 'partly' (some of the entry agrees, the rest was not found or is unresolved), 'differs' or
     'not-compared'. A comparison lapses when the entry's wording or numbers change: it carries a hash of what was
     compared. Filled in from SOURCE_CHECKS_DATA below. */
  const SOURCE_CHECKS = {};
  function comparison(id) {
    const c = SOURCE_CHECKS[id];
    if (!c) return { level: 'none', result: 'not-compared', source: '', on: '', by: '', note: '' };
    return { level: c.level, result: c.result, source: c.source || '', on: c.on || '', by: c.by || '', note: c.note || '' };
  }
  const COMPARED = { published: 'Compared with the published text', reproduction: 'Compared with a reproduction of the published text', secondary: 'Compared with secondary sources only', none: 'Not compared with any source' };
  /* One line for a drawing or a package: what the entry was compared with. Never says "verified". */
  function comparisonText(c) {
    if (!c || c.level === 'none') return COMPARED.none;
    return COMPARED[c.level] + (c.result === 'agrees' ? ': agrees' : c.result === 'partly' ? ': agrees in part, see note' : c.result === 'differs' ? ': DIFFERS, see note' : '') + (c.on ? ' (' + c.on + ')' : '');
  }

  /* ───────── engineer sign-offs ─────────
     An engineer who has compared an entry with the published standard can sign it off (on the Admin page).
     A sign-off carries a fingerprint of exactly what was reviewed. If the entry's wording or numbers change,
     or the calculation revision below is raised, the fingerprint no longer matches and the sign-off lapses. */
  const CALC_REVISION = '2026-12-31a';      /* raise whenever the calculation logic changes: every sign-off must then be repeated */
  let SIGNOFFS = {};
  function fnv(str, seed) { let h = seed >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return ('0000000' + h.toString(16)).slice(-8); }
  function fingerprint(id) {
    const e = CODE_REGISTER[id]; if (!e) return null;
    const src = [CALC_REVISION, id, e.cite, e.title, e.text, JSON.stringify(e.data === undefined ? null : e.data), id === 'aisc-shapes' ? JSON.stringify(POSTS) : ''].join('|');
    return fnv(src, 2166136261) + fnv(src, 40389);
  }
  function setSignoffs(map) {
    SIGNOFFS = {};
    const t = (v, n) => typeof v === 'string' ? v.slice(0, n).trim() : '';
    if (map && typeof map === 'object') Object.keys(map).forEach(id => {
      const x = map[id];
      if (CODE_REGISTER[id] && x && t(x.by, 120)) SIGNOFFS[id] = { by: t(x.by, 120), license: t(x.license, 80), at: t(x.at, 40), note: t(x.note, 500), fingerprint: t(x.fingerprint, 32) };
    });
    return Object.keys(SIGNOFFS).length;
  }
  const CHECK_BY = 'Desk comparison by Claude (AI). Not an engineer\'s check.', CHECK_ON = '2026-12-29';
  /* id: [level, result, source read, note, hash of the wording and numbers that were compared] */
  const SOURCE_CHECKS_DATA = {
    'asce7-vel': ['reproduction', 'agrees', 'ASCE/SEI 7-16, first printing, printed page 268, read in a full-text copy of the standard on archive.org (a user upload, not the publisher\'s site; cite the standard, not the copy). Errata were not checked.', '', 'ac7ef3da'],
    'asce7-kz': ['reproduction', 'agrees', 'ASCE/SEI 7-16, first printing, printed page 268, read in a full-text copy of the standard on archive.org (a user upload, not the publisher\'s site; cite the standard, not the copy). Errata were not checked.', 'Exposure B 0.57, C 0.85, D 1.03 for 0 to 15 ft all read. The 0.70 in the Exposure B cell applies to Chapter 28 only.', 'b416da0a'],
    'asce7-kd': ['reproduction', 'agrees', 'ASCE/SEI 7-16, first printing, printed page 266, read in a full-text copy of the standard on archive.org (a user upload, not the publisher\'s site; cite the standard, not the copy). Errata were not checked.', 'The table has no row for ground-mounted solar or free roofs. Buildings, main wind force resisting system = 0.85, and every other row that could be argued (freestanding walls and signs, open frames) is also 0.85.', '6046854c'],
    'asce7-g': ['reproduction', 'agrees', 'ASCE/SEI 7-16, first printing, printed page 269, read in a full-text copy of the standard on archive.org (a user upload, not the publisher\'s site; cite the standard, not the copy). Errata were not checked.', '', '5357800a'],
    'asce7-cn': ['reproduction', 'agrees', 'ASCE/SEI 7-16, first printing, printed page 279, read in a full-text copy of the standard on archive.org (a user upload, not the publisher\'s site; cite the standard, not the copy). Errata were not checked. The page image of Figure 27.3-4 was also read.', 'All seven rows read. One value in this file was WRONG and has been corrected: 37.5 degrees, wind 180 degrees, case B was CNW 2.5, CNL 1.2 and is 2.7, 1.1 as printed. The rule for angles below 7.5 degrees (use the 0 degree row) is now applied. The limit 0.25 to 1.0 on h/L is not checked by this file.', '781b78df'],
    'asce7-minwind': ['reproduction', 'agrees', 'ASCE/SEI 7-16, first printing, printed page 273 and 247, read in a full-text copy of the standard on archive.org (a user upload, not the publisher\'s site; cite the standard, not the copy). Errata were not checked.', 'Section 29.7 gives the same minimum for other structures.', '4c01fdb1'],
    'asce7-snow': ['reproduction', 'agrees', 'ASCE/SEI 7-16, first printing, printed page 51 and 58, read in a full-text copy of the standard on archive.org (a user upload, not the publisher\'s site; cite the standard, not the copy). Errata were not checked.', 'Table 1.5-2 gives Is = 0.80 for Risk Category I, 1.10 for III and 1.20 for IV; this file uses 1.0 for every risk category. Table 7.3-1 gives Ce from 0.7 to 1.2 by exposure; this file uses 1.0.', '3e3d38a3'],
    'asce7-combos': ['reproduction', 'agrees', 'ASCE/SEI 7-16, first printing, printed page 8, read in a full-text copy of the standard on archive.org (a user upload, not the publisher\'s site; cite the standard, not the copy). Errata were not checked.', 'Combination 6 in the standard also carries 0.75L; live load is zero here. Seismic combinations are in Section 2.4.5.', '59334e66'],
    'asce7-saffir': ['reproduction', 'agrees', 'ASCE/SEI 7-16, first printing, printed page 736 (Commentary Table C26.5-2), read in a full-text copy of the standard on archive.org (a user upload, not the publisher\'s site; cite the standard, not the copy). Errata were not checked. Sustained speeds: NOAA National Hurricane Center, nhc.noaa.gov/aboutsshws.php.', 'This file had 122 to 143, 144 to 171 and 172 and above, which is not the ASCE 7-16 table. Corrected to 122 to 142, 143 to 172 and above 173 as printed. The Florida code references ASCE 7-22, whose table was not read.', '320bc58b'],
    'ibc-lateral': ['reproduction', 'agrees', 'UpCodes reproduction of IBC 2021 as adopted without amendments by Wyoming, Section 1807.3.2.1 and Equation 18-1', '', '4d548336'],
    'ibc-soil': ['reproduction', 'agrees', 'UpCodes reproduction of IBC 2021 as adopted without amendments by Wyoming, Table 1806.2', 'Section 1806.3.3, not used here, allows the lateral value to rise with depth up to 15 times the tabular value.', '79aa6d8e'],
    'ibc-pole2x': ['reproduction', 'agrees', 'UpCodes reproduction of IBC 2021 as adopted without amendments by Wyoming, Section 1806.3.4', '', 'fa69172e'],
    'ibc-uplift': ['reproduction', 'agrees', 'UpCodes reproduction of IBC 2021 as adopted without amendments by Wyoming, Section 1810.3.3.1.5', 'The exception allows 2 for wind or seismic uplift found by analysis; this file keeps 3.', 'c5de3f16'],
    'ibc-sliding': ['reproduction', 'agrees', 'UpCodes reproduction of IBC 2021 as adopted without amendments by Wyoming, Table 1806.2 and Section 1806.3.2', '', '76cfe6ce'],
    'ibc-frost': ['reproduction', 'agrees', 'UpCodes reproduction of IBC 2021 as adopted without amendments by Wyoming, Section 1809.5', 'The section also allows ASCE 32 construction or bearing on solid rock.', '1b06fe54'],
    'stab-0.6d': ['secondary', 'agrees', 'UpCodes reproduction of IBC 2021 as adopted without amendments by Wyoming, Section 1605.1.1 for stability; New York City Building Code 2022 Section 1605.3.1 for the combination', '', '4eeccbee'],
    'aisc-comp': ['reproduction', 'agrees', 'ANSI/AISC 360-16, July 7, 2016, first printing with Commentary (the AISC PDF, read from a web archive snapshot of aisc.org; equations read on the page images). The June 2019 revised printing was not read. Section D2 page 16.1-28; Sections E1 to E3 pages 16.1-33 to 16.1-36; Commentary Table C-A-7.1 page 16.1-570', 'Read: Ωc = 1.67; Eqs. E3-1 to E3-4; the limit 4.71 √(E/Fy); the user note "preferably should not exceed 200"; Table C-A-7.1 case (e), base fixed and top free: theoretical K 2.0, recommended design value 2.1; Pn = Fy Ag with Ωt = 1.67. Table B4.1a limits (0.56 √(E/Fy) flange, 1.49 √(E/Fy) web, 0.11 E/Fy round) were read and the five sections are below them.', 'b7918116', '2026-12-30'],
    'aisc-h1': ['reproduction', 'agrees', 'ANSI/AISC 360-16, July 7, 2016, first printing with Commentary (the AISC PDF, read from a web archive snapshot of aisc.org; equations read on the page images). The June 2019 revised printing was not read. Section H1 pages 16.1-77 to 16.1-79; Appendix 8 page 16.1-251', 'Read: Eqs. H1-1a and H1-1b with the 0.2 limit and the 8/9 factor; Section H1.2 uses the same equations for tension with Pc from Section D2; Eqs. A-8-6 to A-8-8, α = 1.6 for ASD, and the user note that RM can be taken as 0.85 where the story has moment frames. Taking a single cantilever post as its own story, with ΔH = H L³ / 3EI, is this file\'s reading of the appendix, for the engineer to confirm. Section H1.2 also allows Cb to be raised under tension; that is not used.', '897a6c6a', '2026-12-30'],
    'aisc-shapes-axial': ['reproduction', 'agrees', 'AISC Shapes Database v15.0 (the AISC spreadsheet, read from a web archive snapshot of aisc.org)', 'A and rx of W6x9, W6x12, W6x15 and W8x18 agree (2.68 and 2.47; 3.55 and 2.49; 4.43 and 2.56; 5.26 and 3.43). Pipe 3 STD: A = 2.07 in², r = 1.17 in on the design wall of 0.201 in, D/t = 17.4.', '14f1bb93', '2026-12-30'],
    'aisc-rupture': ['reproduction', 'agrees', 'ANSI/AISC 360-16, July 7, 2016, first printing with Commentary (the AISC PDF, read from a web archive snapshot of aisc.org). The June 2019 revised printing was not read. Section B4.3b page 16.1-20; Sections D2 and D3 pages 16.1-28 and 16.1-29; Section F13.1 page 16.1-67; Section H4 pages 16.1-84 and 16.1-85; Table J3.3 page 16.1-130', 'Read: Pn = Fu Ae with Ωt = 2.00; Ae = An U and the lower bound on U for open sections; hole width 1/16 in greater than the hole; standard hole 9/16 in for a ½ in bolt; Section F13.1 (a) and (b), Eq. F13-1 and Yt (read on the page image); Eq. H4-1 with its definitions of Pr, Pc, Mrx and Mcx (read on the page image). Taking U at its lower bound at the journal, U = 1 at the brace mount, and no relief from compression are this file\'s choices, for the engineer to confirm. Ωb = 1.67 for bending is from Section F1.', '82e7251b', '2026-12-31'],
    'sems-holes': ['reproduction', 'partly', 'SEMS cut sheets V1.0 in this repository (site/docs): Avans Series W-Beam, W-Beam Journal JA12012022, Avans Series Diagonal Brace Mount STA122023', 'Read on the cut sheets: ½-13 bolts for the journal (four per kit); holes drawn two across the post web at its top; a brace mount base 3.94 by 5.5 in with four holes, one at each corner. NOT on the cut sheets: the hole diameters, the bolt size of the brace mount (taken from the connection schedule of this set), and where on the post the brace mount holes are. Those are ASSUMED.', '30489961', '2026-12-31'],
    'aisc-shapes-holes': ['reproduction', 'partly', 'AISC Shapes Database v15.0 (the AISC spreadsheet, read from a web archive snapshot of aisc.org)', 'tw and tf of W6x9, W6x12, W6x15 and W8x18 agree (0.170 and 0.215; 0.230 and 0.280; 0.230 and 0.260; 0.230 and 0.330). Fu = 65 ksi for ASTM A992 was NOT read in a source document: it is written here as the AI knows it.', 'c13fb750', '2026-12-31'],
    'aisc-flex': ['reproduction', 'agrees', 'ANSI/AISC 360-16, July 7, 2016 printing, copy of the AISC PDF hosted by the University of Maryland, Sections F1 and F2, pages 16.1-46 to 16.1-48', 'Omega = 1.67 and Mn = Fy Zx agree. Sections F2.2 and F3 limit the strength further: see the buckling limits entry.', 'db46dc5a'],
    'aisc-ltb': ['reproduction', 'partly', 'ANSI/AISC 360-16, July 7, 2016 (the AISC PDF, read from a web archive snapshot of aisc.org), Sections F2 and F3 and Table B4.1b', 'Eqs. F2-5, F2-6 and F3-1 and the limits 0.38 and 1.0 times root E/Fy were read. Eqs. F2-2 to F2-4 were NOT re-read: they are written here as the AI knows them. This file gives Lp = 3.20 ft and Lr = 9.75 ft for W6x9, the same as a separate desk calculation; the Manual tables for these lengths were not found.', 'd09f23bd'],
    'aisc-shapes': ['reproduction', 'agrees', 'AISC Shapes Database v15.0 (the AISC spreadsheet, read from a web archive snapshot of aisc.org); ANSI/AISC 360-16 user note to Section F3 and Table B4.1b', 'd, bf, Ix, Sx and Sy of the four W shapes agree. The 3 in pipe was WRONG in this file (I = 3.52, S = 2.01, which is no standard pipe and about 23 percent above Pipe 3 STD) and has been corrected to Pipe 3 STD: I = 2.85, S = 1.63. W6x9 and W6x15 are listed with flanges that are not compact at 50 ksi. The printed Manual tables were not read.', 'fb6d097a'],
    'aisc-bolt': ['reproduction', 'agrees', 'ANSI/AISC 360-16, July 7, 2016 printing, copy of the AISC PDF hosted by the University of Maryland, Table J3.2, page 16.1-129, and Section J3.6, page 16.1-131', '', '4b532e8a'],
    'aci-plain': ['reproduction', 'partly', 'ACI 318M-19 (SI edition) excerpt, Section 14.5.2.1; the inch-pound form of the equation was read only on a secondary site', 'The equation agrees. The 0.60 factor of Table 21.2.1 was NOT read in the standard. The 0.85 f′c Sm limit and Section 14.5.1.7 (thickness 2 in less for concrete cast against soil) are not applied by this file.', '1d4909c4'],
    'aci-minsteel': ['secondary', 'agrees', 'American Concrete Institute presentation on ACI 318-19 ("318-19: Ratio not less than 0.0018"); StructurePoint summary of changes quoting Section 24.4.3.2', 'In 318-19 this is a sentence in Section 24.4.3.2, not a table.', '4a9d61e7'],
    'astm-bars': ['secondary', 'agrees', 'Engineering ToolBox bar table; ideCAD design guide for the 18 in spacing', 'The values agree. ASTM A615 and the ACI section number were not read.', '81aeb6b4'],
    'asce7-lrfd': ['secondary', 'partly', 'Strength and allowable-stress combinations as reproduced in the New York City Building Code 2022 Sections 1605.2 and 1605.3.1', 'The combinations give 1.0W against 0.6W, a ratio of 1.67. The single factor of 1.6 is a simplification made in this file, not a code value.', '6d4d4324'],
    'asce7-seismic': ['reproduction', 'partly', 'ASCE/SEI 7-16, first printing, printed page 5, 9, 101, 147 and 148, read in a full-text copy of the standard on archive.org (a user upload, not the publisher\'s site; cite the standard, not the copy). Errata were not checked.', 'R = 1.25, the importance factors, Eq. 12.8-2, the minimum of Eq. 15.4-1 with the 0.03 floor, and 0.7 Eh agree as read; the minimum was missing from this file and has been added. Not applied: Eq. 15.4-2 for S1 of 0.6 g or more, the vertical effect Ev, and the 50 ft height limit of the row.', 'd27cb452'],
    'mech-cantilever': ['reproduction', 'agrees', 'ANSI/AISC 360-16, July 7, 2016 printing, copy of the AISC PDF hosted by the University of Maryland, Symbols, page 16.1-xxvii (E = 29,000 ksi)', 'The deflection formula is statics and was not compared.', '05999202'],
    'code-editions': ['reproduction', 'agrees', 'UpCodes reproductions of Chapter 35 of IBC 2018 and 2021 (Wyoming adoption), IBC 2024 (GSA), the Florida Building Code 8th Edition (2023) and the Puerto Rico Building Code 2018', 'IBC 2021 references ASCE 7-16 with Supplement 1; IBC 2018 and the Puerto Rico code reference ASCE 7-16.', '3333722a']
  };
  function compared(id) { const e = CODE_REGISTER[id], src = [e.cite, e.text, JSON.stringify(e.data === undefined ? null : e.data)].join('|'); return fnv(src, 2166136261); }
  Object.keys(SOURCE_CHECKS_DATA).forEach(id => { const c = SOURCE_CHECKS_DATA[id]; if (!CODE_REGISTER[id]) return; SOURCE_CHECKS[id] = compared(id) === c[4] ? { level: c[0], result: c[1], source: c[2], note: c[3], by: CHECK_BY, on: c[5] || CHECK_ON } : { level: 'none', result: 'not-compared', source: '', note: 'An earlier comparison no longer applies: the entry has changed since.', by: '', on: '' }; });
  /* The status an entry really has right now: built-in, signed off, lapsed, or not checked. */
  function effective(id) {
    const e = CODE_REGISTER[id]; if (!e) return { status: 'unverified' };
    const cmp = comparison(id);
    if (e.status === 'verified') return { status: 'verified', verifiedBy: e.verifiedBy, verifiedOn: e.verifiedOn, source: 'built-in', comparison: cmp };
    const x = SIGNOFFS[id];
    if (x && x.fingerprint === fingerprint(id)) return { status: 'verified', verifiedBy: x.by + (x.license ? ', ' + x.license : ''), verifiedOn: (x.at || '').slice(0, 10), source: 'review', note: x.note, comparison: cmp };
    return { status: 'unverified', lapsed: !!x, lapsedBy: x ? x.by : undefined, comparison: cmp };
  }
  /* The values of an entry in plain rows, for the reviewer to compare with the standard. */
  function reviewRows(id) {
    const e = CODE_REGISTER[id]; if (!e) return [];
    const show = v => Array.isArray(v) ? v.map(x => x === null ? 'no limit' : x).join(' / ') : (v && typeof v === 'object' ? Object.keys(v).map(k => k + ' ' + show(v[k])).join('; ') : String(v));
    if (id === 'aisc-shapes') return Object.keys(POSTS).map(k => [POSTS[k].name, 'depth ' + POSTS[k].d + ' in; flange ' + POSTS[k].bf + ' in; Sx ' + POSTS[k].Sx + ' in³; Sy ' + POSTS[k].Sy + ' in³; Ix ' + POSTS[k].Ix + ' in⁴; ' + POSTS[k].wt + ' lb/ft; Fy ' + POSTS[k].Fy + ' ksi']);
    if (id === 'aisc-shapes-holes') return Object.keys(POSTS).filter(k => POSTS[k].tw).map(k => [POSTS[k].name, 'web ' + POSTS[k].tw + ' in; flange ' + POSTS[k].tf + ' in; Fu ' + POSTS[k].Fu + ' ksi']);
    if (id === 'aisc-shapes-axial') return Object.keys(POSTS).map(k => [POSTS[k].name, 'area ' + POSTS[k].A + ' in²; rx ' + POSTS[k].rx + ' in; ry ' + POSTS[k].ry + ' in']);
    if (id === 'asce7-cn') return Object.keys(e.data).map(Number).sort((a, b) => a - b).map(a => { const d = e.data[a], f = c => 'CNW ' + c[0] + ', CNL ' + c[1]; return ['Roof angle ' + a + '°', 'wind 0°: case A (' + f(d.g0.A) + '), case B (' + f(d.g0.B) + '); wind 180°: case A (' + f(d.g180.A) + '), case B (' + f(d.g180.B) + ')']; });
    if (e.data === undefined) return [];
    if (typeof e.data !== 'object') return [['Value used', String(e.data)]];
    return Object.keys(e.data).map(k => [k, show(e.data[k])]);
  }
  function registerList() {
    return Object.keys(CODE_REGISTER).map(id => { const e = CODE_REGISTER[id]; return Object.assign({ id: id, cite: e.cite, title: e.title, text: e.text, note: e.note || '', rows: reviewRows(id), fingerprint: fingerprint(id) }, effective(id)); });
  }

  /* Adopted codes the user can pick. The tables in this module are ASCE 7-16; a code that references another
     edition is still calculated with these tables, and the package says so. */
  const CODES = {
    'IBC-2021': { label: '2021 International Building Code', asce: '7-16' },
    'IBC-2018': { label: '2018 International Building Code', asce: '7-16' },
    'IBC-2024': { label: '2024 International Building Code', asce: '7-22' },
    'FBC-2023': { label: 'Florida Building Code, 8th Edition (2023)', asce: '7-22' },
    'PRBC-2018': { label: 'Puerto Rico Building Code 2018', asce: '7-16' },
    'ASCE7-16': { label: 'ASCE 7-16', asce: '7-16' },
    'ASCE7-22': { label: 'ASCE 7-22', asce: '7-22' }
  };
  const BRACE_LEN_IN = 45, FRAME_EDGE_IN = 6;      /* diagonal brace length (cut sheet); depth of frame and module seen end-on (nominal) */

  /* Smallest standard bar that gives the area across a face without crowding: bars at 6 to 18 in. */
  function pickBars(areaIn2, acrossIn) {
    const t = CODE_REGISTER['astm-bars'].data, room = Math.max(6, acrossIn - 6); let best = null;
    ['#4', '#5', '#6'].forEach(size => {
      if (best) return;
      const count = Math.max(2, Math.ceil(areaIn2 / t[size]), Math.ceil(room / t.maxSpacingIn) + 1), sp = room / (count - 1);
      if (sp >= 6 || size === '#6') best = { size: size, count: count, spacingIn: sp, areaIn2: count * t[size] };
    });
    return best;
  }

  const CONCRETE_PCF = 150;
  /* Steel post sections (AISC Steel Construction Manual, Table 1-1). d and bf in inches, Sx in in³, wt in lb/ft, Fy in ksi. */
  const POSTS = {
    'w6x9':  { name: 'W6x9',  d: 5.90, bf: 3.94, Sx: 5.56, Sy: 1.11, Ix: 16.4, wt: 9,  Fy: 50, Zx: 6.23, ry: 0.905, rts: 1.06, J: 0.0405, ho: 5.69, lam: 9.16, A: 2.68, rx: 2.47, tw: 0.17, tf: 0.215, Fu: 65 },
    'w6x12': { name: 'W6x12', d: 6.03, bf: 4.00, Sx: 7.31, Sy: 1.50, Ix: 22.1, wt: 12, Fy: 50, Zx: 8.30, ry: 0.918, rts: 1.08, J: 0.0903, ho: 5.75, lam: 7.14, A: 3.55, rx: 2.49, tw: 0.23, tf: 0.28, Fu: 65 },
    'w6x15': { name: 'W6x15', d: 5.99, bf: 5.99, Sx: 9.72, Sy: 3.11, Ix: 29.1, wt: 15, Fy: 50, Zx: 10.8, ry: 1.45, rts: 1.66, J: 0.101, ho: 5.73, lam: 11.5, A: 4.43, rx: 2.56, tw: 0.23, tf: 0.26, Fu: 65 },
    'w8x18': { name: 'W8x18', d: 8.14, bf: 5.25, Sx: 15.2, Sy: 3.04, Ix: 61.9, wt: 18, Fy: 50, Zx: 17.0, ry: 1.23, rts: 1.43, J: 0.172, ho: 7.81, lam: 7.95, A: 5.26, rx: 3.43, tw: 0.23, tf: 0.33, Fu: 65 },
    'round-pipe': { name: '3 in pipe', d: 3.5, bf: 3.5, Sx: 1.63, Sy: 1.63, Ix: 2.85, wt: 7.58, Fy: 35, A: 2.07, rx: 1.17, ry: 1.17 }
  };
  /* Allowable bending stress of a post about its strong axis for an unbraced length Lb (ft).
     W shapes: AISC 360-16 F2.2 (lateral-torsional buckling) and F3.2 (flange local buckling), Cb = 1.0, c = 1,
     never more than the 0.6 Fy on Sx this file has always used. Other shapes (the pipe): 0.6 Fy on S only. */
  function postAllow(P, LbFt) {
    const q = CODE_REGISTER['aisc-flex'].data, k = CODE_REGISTER['aisc-ltb'].data, Fy = P.Fy, yieldM = q.fraction * Fy * P.Sx;        /* kip-in */
    if (!P.Zx) return { Fb: q.fraction * Fy * 1000, governs: 'yield', buckling: false };
    const E = k.E, Lb = Math.max(0, LbFt) * 12, Mp = Fy * P.Zx, Mr = k.residual * Fy * P.Sx, jc = P.J / (P.Sx * P.ho);
    const Lp = k.lp * P.ry * Math.sqrt(E / Fy), Lr = k.lr * P.rts * (E / (k.residual * Fy)) * Math.sqrt(jc + Math.sqrt(jc * jc + k.lrTerm * Math.pow(k.residual * Fy / E, 2)));
    let MnLtb = Mp;
    if (Lb > Lr) { const s = Lb / P.rts; MnLtb = Math.min(Mp, Math.PI * Math.PI * E / (s * s) * Math.sqrt(1 + k.fcrTerm * jc * s * s) * P.Sx); }
    else if (Lb > Lp) MnLtb = Math.min(Mp, Mp - (Mp - Mr) * (Lb - Lp) / (Lr - Lp));
    const lamP = k.lamP * Math.sqrt(E / Fy), lamR = k.lamR * Math.sqrt(E / Fy), MnFlb = P.lam > lamP ? Mp - (Mp - Mr) * (P.lam - lamP) / (lamR - lamP) : Mp;
    const Mn = Math.min(MnLtb, MnFlb), allowM = Math.min(yieldM, Mn / q.omega);
    return { Fb: allowM / P.Sx * 1000, governs: allowM < yieldM ? (MnLtb <= MnFlb ? 'lateral-torsional buckling' : 'flange local buckling') : 'yield', buckling: true,
      LbFt: Lb / 12, LpFt: Lp / 12, LrFt: Lr / 12, Mp: Mp, MnLtb: MnLtb, MnFlb: MnFlb, Mn: Mn, allowM: allowM, yieldM: yieldM, lam: P.lam, lamP: lamP };
  }

  /* Allowable axial load of a post standing free from grade to the pivot (kips). AISC 360-16 E3 with K for a flagpole,
     buckling about the weaker axis; tension on the gross section (D2). */
  function postAxial(P, LFt) {
    const c = CODE_REGISTER['aisc-comp'].data, L = Math.max(0, LFt) * 12, rMin = Math.min(P.rx, P.ry), kl = c.K * L / rMin;
    const Fe = kl > 0 ? Math.PI * Math.PI * c.E / (kl * kl) : Infinity, inelastic = kl <= c.limit * Math.sqrt(c.E / P.Fy);
    const Fcr = !(kl > 0) ? P.Fy : inelastic ? Math.pow(c.inelastic, P.Fy / Fe) * P.Fy : c.elastic * Fe;
    return { K: c.K, r: rMin, axis: P.ry <= P.rx && P.ry !== P.rx ? 'weak' : 'either', slenderness: kl, limit: c.limit * Math.sqrt(c.E / P.Fy), inelastic: inelastic, Fe: Fe, Fcr: Fcr, PnK: Fcr * P.A, PcK: Fcr * P.A / c.omegaC, TcK: P.Fy * P.A / c.omegaT, tooSlender: kl > c.slenderMax };
  }
  /* Axial load and bending together (AISC 360-16 H1.1, H1.2), with the moment raised by B2 (Appendix 8) under compression.
     cases: [{ label, group: 'across' | 'along', PLb (+ compression, − tension), MxLbFt, MyLbFt }], loads that act together.
     Returns each case worked out, and the worst across the row and along the row. */
  function postCombined(P, LFt, cases) {
    const h = CODE_REGISTER['aisc-h1'].data, c = CODE_REGISTER['aisc-comp'].data, fl = CODE_REGISTER['aisc-flex'].data, ax = postAxial(P, LFt), L = Math.max(0, LFt) * 12;
    const pa = postAllow(P, LFt), McxK = pa.buckling ? pa.allowM : fl.fraction * P.Fy * P.Sx, McyK = fl.fraction * P.Fy * P.Sy;                  /* kip-in */
    const PeX = L > 0 ? h.RM * 3 * c.E * P.Ix / (L * L) : Infinity, PeY = L > 0 ? h.RM * 3 * c.E * P.A * P.ry * P.ry / (L * L) : Infinity;   /* kips */
    const out = cases.map(k => {
      const Pk = k.PLb / 1000, comp = Pk > 0, cap = comp ? ax.PcK : ax.TcK, ratio = Math.abs(Pk) / cap;
      const unstable = comp && (h.alpha * Pk >= PeX || h.alpha * Pk >= PeY);
      const B2x = comp ? 1 / (1 - h.alpha * Pk / PeX) : 1, B2y = comp ? 1 / (1 - h.alpha * Pk / PeY) : 1;
      const mx = Math.abs(k.MxLbFt || 0) * 12 / 1000 * B2x / McxK, my = Math.abs(k.MyLbFt || 0) * 12 / 1000 * B2y / McyK, m = mx + my;
      const eq = ratio >= h.split ? 'H1-1a' : 'H1-1b', u = unstable ? 99 : ratio >= h.split ? ratio + h.factor * m : ratio / 2 + m;
      return { label: k.label, group: k.group, PLb: k.PLb, tension: !comp && Pk < 0, MxLbFt: k.MxLbFt || 0, MyLbFt: k.MyLbFt || 0, B2: k.group === 'along' ? B2y : B2x, axialRatio: ratio, momentRatio: m, eq: eq, u: u, ok: u <= 1 };
    });
    const worst = g => out.filter(x => x.group === g).reduce((a, b) => (!a || b.u > a.u ? b : a), null);
    const across = worst('across'), along = worst('along'), gov = !along || (across && across.u >= along.u) ? across : along;
    return { axial: ax, McxLbFt: McxK * 1000 / 12, McyLbFt: McyK * 1000 / 12, PeXLb: PeX * 1000, PeYLb: PeY * 1000, cases: out, across: across, along: along, governs: gov, u: gov ? gov.u : 0, ok: out.every(x => x.ok) };
  }
  /* Rupture of a stock post at its bolt holes (AISC 360-16 D2(b), D3, F13.1, H4). Returns null for a post with no
     published hole pattern (the pipe).
     o: { journalPullLb, zFt (height above grade of the lowest flange holes), cases: [{ label, PLb (+ compression), MxLbFt (at grade), HLb, B2 }] } */
  function postHoles(P, o) {
    if (!P.tw || !P.tf || !P.Fu) return null;
    const k = CODE_REGISTER['aisc-rupture'].data, hp = CODE_REGISTER['sems-holes'].data, w = hp.holeIn + k.holeAdd, Fu = P.Fu;
    const AnW = P.A - hp.webAcross * w * P.tw, U = Math.min(1, P.tw * (P.d - 2 * P.tf) / P.A), TcW = Fu * AnW * U / k.omegaT;                    /* kips */
    const journal = { AnIn2: AnW, U: U, allowLb: TcW * 1000, pullLb: o.journalPullLb, u: o.journalPullLb / (TcW * 1000) };
    const AnF = P.A - hp.flangeAcross * w * P.tf, PcF = Fu * AnF / k.omegaT, Afg = P.bf * P.tf, Afn = (P.bf - hp.flangeAcross * w) * P.tf;
    const Yt = P.Fy / Fu <= k.YtLimit ? k.YtLow : k.YtHigh, limits = Fu * Afn < Yt * P.Fy * Afg, MnK = limits ? Fu * Afn / Afg * P.Sx : P.Fy * P.Zx, McK = MnK / k.omegaB;
    const z = Math.max(0, o.zFt || 0), cases = (o.cases || []).map(c => {
      const T = c.PLb < 0 ? -c.PLb : 0, M = Math.max(0, Math.abs(c.MxLbFt || 0) - Math.abs(c.HLb || 0) * z) * (c.PLb > 0 ? (c.B2 || 1) : 1);
      return { label: c.label, tensionLb: T, momentLbFt: M, B2: c.PLb > 0 ? (c.B2 || 1) : 1, u: T / (PcF * 1000) + M * 12 / 1000 / McK };
    });
    const gov = cases.reduce((a, b) => (!a || b.u > a.u ? b : a), null);
    const flange = { AnIn2: AnF, allowTensionLb: PcF * 1000, AfgIn2: Afg, AfnIn2: Afn, Yt: Yt, ruptureLimits: limits, MnKipIn: MnK, allowMomentLbFt: McK * 1000 / 12, zFt: z, cases: cases, governs: gov, u: gov ? gov.u : 0 };
    const u = Math.max(journal.u, flange.u);
    return { holeIn: hp.holeIn, widthIn: w, Fu: Fu, journal: journal, flange: flange, u: u, where: journal.u > flange.u ? 'journal' : 'brace mount', ok: u <= 1 };
  }
  const FOUNDATIONS = {
    'concrete-pier': { label: 'Concrete pier, post cast in', calc: true },
    'driven-pile':   { label: 'Driven post (direct embedment)', calc: true },
    'ground-screw':  { label: 'Ground screw (rated product)', calc: false },
    'ballast':       { label: 'Concrete ballast block (on grade)', calc: false, block: true }
  };

  const interp = (table, x) => {
    const keys = Object.keys(table).map(Number).sort((a, b) => a - b);
    if (x <= keys[0]) return { lo: keys[0], hi: keys[0], t: 0 };
    if (x >= keys[keys.length - 1]) return { lo: keys[keys.length - 1], hi: keys[keys.length - 1], t: 0 };
    for (let i = 1; i < keys.length; i++) if (x <= keys[i]) return { lo: keys[i - 1], hi: keys[i], t: (x - keys[i - 1]) / (keys[i] - keys[i - 1]) };
  };
  function cnFor(tiltDeg) {
    /* Figure 27.3-4 Note 3: interpolate between 7.5° and 45°; below 7.5° use the 0° row */
    const d = CODE_REGISTER['asce7-cn'].data, k = tiltDeg < 7.5 ? { lo: 0, hi: 0, t: 0 } : interp(d, tiltDeg), mix = (a, b) => a + (b - a) * k.t, out = [];
    ['g0', 'g180'].forEach(g => ['A', 'B'].forEach(c => {
      const lo = d[k.lo][g][c], hi = d[k.hi][g][c];
      out.push({ dir: g === 'g0' ? 0 : 180, lc: c, cnw: +mix(lo[0], hi[0]).toFixed(3), cnl: +mix(lo[1], hi[1]).toFixed(3) });
    }));
    return out;
  }
  /* Storm rating → the lowest design gust speed that covers the whole category.
     Category 5 has no upper limit, so it sets a floor only; the project target is the engineer's choice. */
  function stormFloor(cat) {
    const d = CODE_REGISTER['asce7-saffir'].data; cat = +cat;
    if (!(cat >= 1 && cat <= 5)) return null;
    return cat === 5 ? { mph: d[5][0], open: true } : { mph: d[cat][1], open: false };
  }

  /* ───────── the design ─────────
     input: { panelLength, panelWidth, moduleLb, tiltAngle, groundClearance, rowSpacing (gap up the slope), sectionType,
              windSpeed, exposureCat, kzt, ke, riskCategory, stormCat, snowLoad, frostDepth,
              soilClass, bearingPressure, lateralSoilPressure, soilUnitWeight, frictionDeg,
              pierDiameterIn, pierDepthFt (blank = size it), pierProjectionIn, isolatedPole, postType, rackLbPerSection } */
  function design(input) {
    const steps = [], warn = [], used = new Set();
    const step = (group, title, formula, sub, value, unit, cite) => { if (cite) used.add(cite); steps.push({ n: steps.length + 1, group: group, title: title, formula: formula, sub: sub, value: value, unit: unit || '', cite: cite || '' }); return value; };
    const r = (x, n) => +(+x).toFixed(n == null ? 2 : n);

    /* geometry */
    const type = String(input.sectionType || '10'), rail = eng.RAIL_SPECS[type].mainRailLengthIn;
    const tilt = +input.tiltAngle, th = tilt * Math.PI / 180;
    const slopeFt = (2 * input.panelLength + (+input.rowSpacing || 0)) / 12, spacingFt = (rail + eng.POST_GAP_IN) / 12;
    const clearFt = (+input.groundClearance || 0) / 12, pivotFt = clearFt + (slopeFt / 2) * Math.sin(th), topFt = clearFt + slopeFt * Math.sin(th);
    step('Geometry', 'Width of array carried by an interior post', 'one frame (main rail) + the 6 in gap', rail + ' + ' + eng.POST_GAP_IN + ' in', r(spacingFt), 'ft', 'sems-geom');
    step('Geometry', 'Table length up the slope', '2 × module length + gap', '2 × ' + input.panelLength + ' + ' + (+input.rowSpacing || 0) + ' in', r(slopeFt), 'ft', 'sems-geom');
    step('Geometry', 'Height of the pivot (table centre)', 'clearance + (L/2) sin θ', r(clearFt) + ' + ' + r(slopeFt / 2) + ' × sin ' + tilt + '°', r(pivotFt), 'ft', 'sems-geom');
    step('Geometry', 'Height of the top edge', 'clearance + L sin θ', r(clearFt) + ' + ' + r(slopeFt) + ' × sin ' + tilt + '°', r(topFt), 'ft', 'sems-geom');
    const area = slopeFt * spacingFt;
    step('Geometry', 'Module area carried by an interior post', 'L × post spacing', r(slopeFt) + ' × ' + r(spacingFt), r(area, 1), 'sq ft', 'sems-geom');
    if (tilt > 45) warn.push('Tilt is above 45°, the limit of the coefficient table. Values at 45° are used.');

    /* criteria */
    const Vahj = +input.windSpeed, floor = stormFloor(input.stormCat);
    let V = Vahj;
    if (floor) {
      V = Math.max(Vahj, floor.mph);
      step('Criteria', 'Storm rating floor, Category ' + input.stormCat, floor.open ? 'lowest Category 5 gust over land (no upper limit)' : 'highest gust over land in the category', 'Category ' + input.stormCat, floor.mph, 'mph', 'asce7-saffir');
      warn.push('The storm category wind speeds are those of ASCE 7-16 Commentary Table C26.5-2, which the commentary gives as a guide only. UNVERIFIED by an engineer: confirm the storm floor of ' + floor.mph + ' mph.');
      if (floor.open) warn.push('Category 5 has no upper wind speed. ' + floor.mph + ' mph is only the bottom of the category; choose the project target speed with the owner and the AHJ and enter it as the wind speed.');
    }
    step('Criteria', 'Design wind speed, 3-second gust', floor ? 'larger of the AHJ speed and the storm floor' : 'AHJ / ASCE Hazard Tool value for Risk Category ' + (input.riskCategory || 'II'), floor ? 'max(' + Vahj + ', ' + floor.mph + ')' : String(Vahj), V, 'mph', 'asce7-vel');
    const exp = input.exposureCat || 'C', Kz = CODE_REGISTER['asce7-kz'].data[exp] || 0.85, Kzt = +input.kzt || 1, Ke = +input.ke || 1, Kd = CODE_REGISTER['asce7-kd'].data, G = CODE_REGISTER['asce7-g'].data;
    if (topFt > 15) warn.push('The top edge is above 15 ft; Kz for 0 to 15 ft no longer applies and must be raised.');
    step('Wind', 'Exposure coefficient Kz', 'Exposure ' + exp + ', height ≤ 15 ft', '', Kz, '', 'asce7-kz');
    step('Wind', 'Directionality factor Kd', 'main wind force resisting system', '', Kd, '', 'asce7-kd');
    const qh = CODE_REGISTER['asce7-vel'].data.coefficient * Kz * Kzt * Kd * Ke * V * V;
    step('Wind', 'Velocity pressure qh', '0.00256 Kz Kzt Kd Ke V²', '0.00256 × ' + Kz + ' × ' + Kzt + ' × ' + Kd + ' × ' + Ke + ' × ' + V + '²', r(qh), 'psf', 'asce7-vel');
    step('Wind', 'Gust-effect factor G', 'rigid structure', '', G, '', 'asce7-g');

    /* wind cases: forces on one interior post, strength level */
    const cases = cnFor(Math.min(tilt, 45)).map(c => {
      const pw = qh * G * c.cnw, pl = qh * G * c.cnl, half = area / 2;
      const Fw = pw * half, Fl = pl * half, N = Fw + Fl;                 /* + = toward the top surface (downward) */
      return Object.assign({ pw: pw, pl: pl, N: N, vert: N * Math.cos(th), horiz: Math.abs(N) * Math.sin(th), mPivot: Math.abs(Fw - Fl) * slopeFt / 4 }, c);
    });
    cases.forEach(c => step('Wind', 'Case ' + c.lc + ', wind ' + c.dir + '°: net pressures', 'p = qh G CN, windward / leeward half', r(qh) + ' × ' + G + ' × (' + c.cnw + ' / ' + c.cnl + ')', r(c.pw, 1) + ' / ' + r(c.pl, 1), 'psf', 'asce7-cn'));
    const minN = CODE_REGISTER['asce7-minwind'].data * area * Math.sin(th);   /* 16 psf on the vertical projection, as a horizontal force */
    const up = cases.reduce((a, b) => (b.N < a.N ? b : a)), down = cases.reduce((a, b) => (b.N > a.N ? b : a));
    const Wup = Math.max(0, -up.vert), Wdown = Math.max(0, down.vert);
    let H = Math.max.apply(null, cases.map(c => c.horiz));
    step('Wind', 'Uplift on a post (strength level)', 'governing case ' + up.lc + ', ' + up.dir + '°: (pW + pL)/2 × area × cos θ', '(' + r(up.pw, 1) + ' + ' + r(up.pl, 1) + ')/2 × ' + r(area, 1) + ' × cos ' + tilt + '°', r(Wup, 0), 'lb', 'asce7-cn');
    step('Wind', 'Downward wind on a post (strength level)', 'governing case ' + down.lc + ', ' + down.dir + '°', '(' + r(down.pw, 1) + ' + ' + r(down.pl, 1) + ')/2 × ' + r(area, 1) + ' × cos ' + tilt + '°', r(Wdown, 0), 'lb', 'asce7-cn');
    step('Wind', 'Horizontal wind on a post (strength level)', 'largest |N| sin θ', '', r(H, 0), 'lb', 'asce7-cn');
    if (minN > H) { H = minN; step('Wind', 'Minimum wind load governs the horizontal force', '16 psf × area × sin θ', '16 × ' + r(area, 1) + ' × sin ' + tilt + '°', r(H, 0), 'lb', 'asce7-minwind'); }
    const Mp = Math.max.apply(null, cases.map(c => c.mPivot + c.horiz * 0));
    const gov = cases.reduce((a, b) => (b.horiz * pivotFt + b.mPivot > a.horiz * pivotFt + a.mPivot ? b : a));
    const Mbase = Math.max(gov.horiz, H === minN ? minN : 0) * pivotFt + gov.mPivot;
    step('Wind', 'Moment at grade (strength level)', 'H × pivot height + |FW − FL| × L/4', r(Math.max(gov.horiz, H === minN ? minN : 0), 0) + ' × ' + r(pivotFt) + ' + ' + r(gov.mPivot, 0), r(Mbase, 0), 'lb-ft', 'asce7-cn');

    /* gravity */
    const mods = eng.getSectionModuleCount(type, input.panelWidth).modules;
    const moduleLb = +input.moduleLb > 0 ? +input.moduleLb : (input.panelLength * input.panelWidth / 144) * 2.5;
    const D = +input.sectionDeadLb > 0 ? +input.sectionDeadLb : mods * moduleLb + (+input.rackLbPerSection || 0);
    step('Gravity', 'Dead load on an interior post', 'modules + rack for one section', +input.sectionDeadLb > 0 ? 'from the bill of materials' : mods + ' × ' + r(moduleLb, 1) + ' + ' + r(+input.rackLbPerSection || 0, 0), r(D, 0), 'lb', 'sems-geom');
    const sn = CODE_REGISTER['asce7-snow'].data, pf = sn.coefficient * sn.Ce * sn.Ct * sn.Is * (+input.snowLoad || 0), Snow = pf * area * Math.cos(th);
    step('Gravity', 'Snow on the array', 'pf = 0.7 Ce Ct Is pg', '0.7 × 1.0 × 1.2 × 1.0 × ' + (+input.snowLoad || 0), r(pf, 1), 'psf', 'asce7-snow');
    step('Gravity', 'Snow on an interior post', 'pf × area × cos θ (horizontal projection)', r(pf, 1) + ' × ' + r(area, 1) + ' × cos ' + tilt + '°', r(Snow, 0), 'lb', 'asce7-snow');

    /* combinations (ASD): the factors come from the register */
    const lc = CODE_REGISTER['asce7-combos'].data, cW = lc.wind, cD = lc.deadResisting, c75 = lc.combined;
    const comb = {
      down: Math.max(D + Snow, D + cW * Wdown, D + c75 * cW * Wdown + c75 * Snow),
      uplift: Math.max(0, cW * Wup - cD * D), lateral: cW * H, moment: cW * Mbase
    };
    step('Combinations', 'Largest downward load', 'max(D + S, D + 0.6W, D + 0.75(0.6W) + 0.75S)', 'max(' + r(D + Snow, 0) + ', ' + r(D + 0.6 * Wdown, 0) + ', ' + r(D + 0.45 * Wdown + 0.75 * Snow, 0) + ')', r(comb.down, 0), 'lb', 'asce7-combos');
    step('Combinations', 'Net uplift', '0.6W − 0.6D', '0.6 × ' + r(Wup, 0) + ' − 0.6 × ' + r(D, 0), r(comb.uplift, 0), 'lb', 'asce7-combos');
    step('Combinations', 'Lateral load at the pivot', '0.6 H', '0.6 × ' + r(H, 0), r(comb.lateral, 0), 'lb', 'asce7-combos');
    step('Combinations', 'Moment at grade', '0.6 M', '0.6 × ' + r(Mbase, 0), r(comb.moment, 0), 'lb-ft', 'asce7-combos');
    /* adopted code */
    const codeId = CODES[input.designCode] ? input.designCode : 'IBC-2021', code = Object.assign({ id: codeId, tables: '7-16' }, CODES[codeId]);
    code.matches = code.asce === code.tables;
    step('Criteria', 'Adopted code', code.label, 'references ASCE ' + code.asce, code.matches ? 'ASCE 7-16 tables apply' : 'calculated with ASCE 7-16 tables', '', 'code-editions');
    if (!code.matches) warn.push(code.label + ' references ASCE ' + code.asce + ', which has its own provisions for ground-mounted solar. This package is calculated with the ASCE 7-16 tables; the engineer must confirm every wind, snow and seismic value against ASCE ' + code.asce + '.');
    /* seismic, both directions: the table and its dead load ride on the post top */
    const sq = CODE_REGISTER['asce7-seismic'].data, sds = Math.max(0, +input.sds || 0), Ie = sq.Ie[input.riskCategory] || 1, CsEq = sds * Ie / sq.R, CsMin = sds > 0 ? Math.max(sq.minFactor * sds * Ie, sq.minCs) : 0, Cs = Math.max(CsEq, CsMin), Eq = Cs * D;
    const seismic = { sds: sds, Ie: Ie, R: sq.R, Cs: Cs, E: Eq, asd: sq.asd * Eq, governs: false };
    if (sds > 0) {
      step('Seismic', 'Seismic coefficient Cs', 'SDS Ie / R', sds + ' × ' + Ie + ' / ' + sq.R, r(CsEq, 3), '', 'asce7-seismic');
      step('Seismic', 'Cs, not less than the minimum', 'larger of Cs, 0.044 SDS Ie and 0.03', 'max(' + r(CsEq, 3) + ', ' + r(sq.minFactor * sds * Ie, 3) + ', ' + sq.minCs + ')', r(Cs, 3), '', 'asce7-seismic');
      step('Seismic', 'Seismic force on a post', 'Cs × dead load', r(Cs, 3) + ' × ' + r(D, 0), r(Eq, 0), 'lb', 'asce7-seismic');
      step('Seismic', 'Design seismic force', '0.7 E', '0.7 × ' + r(Eq, 0), r(seismic.asd, 0), 'lb', 'asce7-seismic');
      if (seismic.asd > comb.lateral) {
        seismic.governs = true; comb.lateral = seismic.asd; comb.moment = Math.max(comb.moment, seismic.asd * pivotFt);
        step('Seismic', 'Seismic governs the lateral load', 'lateral = 0.7 E; moment = larger of wind and 0.7 E × pivot height', r(seismic.asd, 0) + ' × ' + r(pivotFt), r(comb.moment, 0), 'lb-ft', 'asce7-seismic');
        warn.push('Seismic force is larger than wind for the lateral load. It is combined here with the wind uplift, which is conservative.');
      } else step('Seismic', 'Wind governs over seismic', '0.6 H ≥ 0.7 E', r(comb.lateral, 0) + ' ≥ ' + r(seismic.asd, 0), 'wind', '', 'asce7-combos');
    }

    /* foundation */
    const POST = POSTS[input.postType || 'w6x9'] || POSTS.w6x9, postName = POST.name;
    used.add('aisc-shapes');
    const ftype = FOUNDATIONS[input.foundationType] ? input.foundationType : 'concrete-pier', F = FOUNDATIONS[ftype];
    const soil = eng.SOIL_DATA[input.soilClass] || eng.SOIL_DATA.SM, pres = CODE_REGISTER['ibc-soil'].data[input.soilClass];
    /* Without a geotechnical report the checks never use more than the presumptive values for the soil class. */
    let qa = +input.bearingPressure || (pres ? pres[0] : 1500), latPer = +input.lateralSoilPressure || (pres ? pres[1] : 100);
    const gamma = +input.soilUnitWeight || 110, phi = +input.frictionDeg || soil.friction || 28;
    if (pres) {
      const over = []; if (qa > pres[0]) over.push(qa + ' psf bearing (table: ' + pres[0] + ')'); if (latPer > pres[1]) over.push(latPer + ' psf/ft lateral (table: ' + pres[1] + ')');
      if (over.length && input.geotechReport) warn.push('Soil values above the presumptive table are used because a geotechnical report is marked as on file: ' + over.join(', ') + '. Attach the report.');
      else if (over.length) { warn.push('Soil values entered are above the presumptive table for this soil class and were reduced to the table: ' + over.join(', ') + '. Tick "geotechnical report on file" to use the entered values.'); qa = Math.min(qa, pres[0]); latPer = Math.min(latPer, pres[1]); }
    }
    if (!pres) warn.push('This soil class has no presumptive bearing values in the building code. A geotechnical report is required.');
    const mult = input.isolatedPole ? CODE_REGISTER['ibc-pole2x'].data : 1, FSu = CODE_REGISTER['ibc-uplift'].data;
    const hEff = comb.lateral > 0 ? comb.moment / comb.lateral : pivotFt, frostFt = (+input.frostDepth || 0) / 12;
    const projFt = ftype === 'concrete-pier' ? (input.pierProjectionIn == null || input.pierProjectionIn === '' ? 6 : +input.pierProjectionIn) / 12 : 0;
    const fc = +input.concretePsi || 3000;
    const PCF = +input.concretePcf >= 90 && +input.concretePcf <= 200 ? +input.concretePcf : CONCRETE_PCF;
    /* The shape in the ground: a round concrete pier, or the steel post itself driven in (its bounding box). */
    function shape(diaIn) {
      if (ftype === 'driven-pile') {
        const dp = POST.d / 12, bf = POST.bf / 12;
        return { b: Math.sqrt(dp * dp + bf * bf), A: dp * bf, perim: 2 * (dp + bf), self: d => POST.wt * d, net: d => POST.wt * d, diaIn: null, vol: () => 0 };
      }
      const b = diaIn / 12, A = Math.PI * b * b / 4;
      return { b: b, A: A, perim: Math.PI * b, self: d => A * (d + projFt) * PCF, net: d => A * (d * (PCF - gamma) + projFt * PCF), diaIn: diaIn, vol: d => A * (d + projFt) / 27 };
    }
    const eq18 = CODE_REGISTER['ibc-lateral'].data;
    function pierCheck(diaIn, d) {
      const g = shape(diaIn), Wc = g.self(d), Wnet = g.net(d);
      const S1 = latPer * mult * Math.min(d, eq18.maxDepthFt) / 3, Aeq = eq18.a * comb.lateral / (S1 * g.b), dReq = Aeq > 0 ? 0.5 * Aeq * (1 + Math.sqrt(1 + eq18.k * hEff / Aeq)) : 0;
      const K = 1 - Math.sin(phi * Math.PI / 180), fric = g.perim * d * (0.5 * gamma * d * K * Math.tan(0.67 * phi * Math.PI / 180));
      const upRes = cD * Wc + fric / FSu, downRes = qa * g.A + fric / FSu;
      return { diaIn: g.diaIn, widthFt: g.b, depthFt: d, areaSf: g.A, concreteLb: Wc, netConcreteLb: Wnet, S1: S1, dReqLateral: dReq, friction: fric, upliftResist: upRes, downResist: downRes, bearingPsf: (comb.down + Wnet) / g.A,
        uLateral: dReq / d, uUplift: comb.uplift > 0 ? comb.uplift / upRes : 0, uBearing: (comb.down + Wnet) / downRes, uFrost: frostFt > 0 ? frostFt / d : 0,
        ok: dReq <= d && comb.uplift <= upRes && (comb.down + Wnet) <= downRes && d >= frostFt, cuYd: g.vol(d) };
    }
    function sizePier(diaIn) { for (let d = Math.max(2, Math.ceil(frostFt * 2) / 2); d <= 20; d += 0.5) { const c = pierCheck(diaIn, d); if (c.ok) return c; } return null; }
    const GOV = { uLateral: 'lateral load', uUplift: 'uplift', uBearing: 'bearing', uFrost: 'frost depth' };
    const govOf = c => GOV[Object.keys(GOV).reduce((a, k) => (c[k] > c[a] ? k : a), 'uLateral')];
    const dia = +input.pierDiameterIn || 24, fixed = +input.pierDepthFt > 0;
    let pier = null, options = [], required = null, postLenFt = null, block = null, blockOptions = [];
    step('Foundation', 'Foundation type', '', '', F.label, '', '');
    if (F.calc) {
      pier = fixed ? pierCheck(dia, +input.pierDepthFt) : (sizePier(dia) || pierCheck(dia, 20));
      pier.governs = govOf(pier); pier.fixed = fixed;
      const what = ftype === 'driven-pile' ? postName + ' driven ' + pier.depthFt + ' ft' : 'Pier ' + dia + ' in diameter × ' + pier.depthFt + ' ft deep';
      step('Foundation', what + (fixed ? ' (as entered)' : ' (sized)'), '', '', pier.ok ? 'OK' : 'NOT ADEQUATE', '', '');
      if (!pier.ok) {
        const over = Object.keys(GOV).filter(k => pier[k] > 1).map(k => GOV[k] + ' ' + Math.round(pier[k] * 100) + '%');
        warn.push('The foundation is NOT ADEQUATE: ' + what + ' is overstressed in ' + (over.join(', ') || pier.governs) + '. ' + (fixed ? 'The size was entered by hand; enter a larger one or let the calculation size it.' : 'No size within the limits of this calculation passes. ') + (ftype === 'driven-pile' ? 'A driven post has little end bearing and skin friction: use a larger post, a pier, or site load tests.' : 'Use a larger diameter, better soil values from a geotechnical report, or another foundation type.'));
      }
      if (ftype === 'driven-pile') step('Foundation', 'Width resisting lateral load, b', 'diagonal of the post section', '√(' + POST.d + '² + ' + POST.bf + '²) in', r(pier.widthFt * 12, 2), 'in', 'ibc-lateral');
      step('Foundation', 'Lateral bearing at one-third depth, S1', 'lateral value × ' + (mult > 1 ? '2 (isolated pole) × ' : '') + 'd/3', latPer + (mult > 1 ? ' × 2' : '') + ' × ' + Math.min(pier.depthFt, 12) + '/3', r(pier.S1, 0), 'psf', mult > 1 ? 'ibc-pole2x' : 'ibc-soil');
      step('Foundation', 'Depth needed for lateral load', 'd = 0.5A{1 + [1 + 4.36h/A]^½}, A = 2.34P/(S1 b)', 'P = ' + r(comb.lateral, 0) + ' lb, h = ' + r(hEff) + ' ft, b = ' + r(pier.widthFt) + ' ft', r(pier.dReqLateral), 'ft', 'ibc-lateral');
      step('Foundation', 'Uplift resistance', '0.6 × ' + (ftype === 'driven-pile' ? 'steel' : 'concrete (' + PCF + ' pcf)') + ' weight + skin friction / ' + FSu, '0.6 × ' + r(pier.concreteLb, 0) + ' + ' + r(pier.friction, 0) + ' / ' + FSu, r(pier.upliftResist, 0), 'lb', 'ibc-uplift');
      step('Foundation', 'Downward load on the soil', ftype === 'driven-pile' ? 'downward load + post weight' : 'downward load + concrete heavier than the soil it replaces', r(comb.down, 0) + ' + ' + r(pier.netConcreteLb, 0), r(comb.down + pier.netConcreteLb, 0), 'lb', 'asce7-combos');
      step('Foundation', 'Downward resistance', 'bearing × base area + skin friction / ' + FSu, qa + ' × ' + r(pier.areaSf) + ' + ' + r(pier.friction, 0) + ' / ' + FSu, r(pier.downResist, 0), 'lb', 'ibc-soil');
      if (frostFt > 0) step('Foundation', 'Frost depth', 'depth ≥ frost depth', pier.depthFt + ' ≥ ' + r(frostFt), pier.depthFt >= frostFt ? 'OK' : 'NOT ADEQUATE', '', 'ibc-frost');
      warn.push('Skin friction uses a generic at-rest earth pressure coefficient and the friction angle for the soil class. Replace with values from a geotechnical report or a pull test.');
      if (ftype === 'driven-pile') warn.push('A driven post is checked as a pole in undisturbed soil using its bounding box. Refusal, obstructions and corrosion allowance are not checked; pull tests on site set the real embedment.');
      options = ftype === 'driven-pile' ? [] : [18, 24, 30, 36, 42, 48].map(dn => sizePier(dn)).filter(Boolean);
      options.forEach(o => { o.governs = govOf(o); });
      postLenFt = ftype === 'driven-pile' ? pier.depthFt + pivotFt : pier.depthFt - 4 / 12 + pivotFt;
    } else {
      /* Proprietary or gravity foundations: this file states what the foundation must resist; the product rating or block size is chosen against it. */
      required = { upliftLb: comb.uplift, downLb: comb.down, lateralLb: comb.lateral, momentLbFt: comb.moment };
      if (ftype === 'ballast') {
        /* A concrete block on grade under each post. Its own weight is what holds the post down, so the block is
           checked for uplift, sliding, overturning and soil pressure. Length runs up the slope (the direction the
           wind moment acts), width runs along the row. All four checks use 0.6D + 0.6W, with an extra factor on top. */
        const FSs = +input.stabilityFS >= 1 && +input.stabilityFS <= 3 ? +input.stabilityFS : 1;
        const muTab = CODE_REGISTER['ibc-sliding'].data[input.soilClass], muIn = +input.frictionCoeff;
        const mu = muIn > 0 && muIn <= 1 ? muIn : (muTab || 0.25);
        const cap = u => (isFinite(u) ? Math.min(u, 99) : 99);
        const qOf = (P, M, L, B) => { if (!(P > 0)) return Infinity; const e = M / P; return e <= L / 6 ? P / (L * B) * (1 + 6 * e / L) : (e < L / 2 ? 2 * P / (3 * B * (L / 2 - e)) : Infinity); };
        const blockCheck = (Lin, Bin, Hin) => {
          const L = Lin / 12, B = Bin / 12, H0 = Hin / 12, Wb = L * B * H0 * PCF;
          const hold = cD * (D + Wb), lift = cW * Wup, Nmin = hold - lift;
          const Mot = comb.moment + lift * L / 2, Mres = hold * L / 2;
          const cases = [['D + 0.6W (wind down)', D + Wb + cW * Wdown, comb.moment], ['D + S', D + Wb + Snow, 0], ['D + 0.75(0.6W) + 0.75S', D + Wb + c75 * cW * Wdown + c75 * Snow, c75 * comb.moment]];
          if (Nmin > 0) cases.push(['0.6D + 0.6W (wind up)', Nmin, comb.moment]);
          const qs = cases.map(c => ({ name: c[0], P: c[1], M: c[2], e: c[1] > 0 ? c[2] / c[1] : Infinity, q: qOf(c[1], c[2], L, B) })), worst = qs.reduce((a, b2) => (b2.q > a.q ? b2 : a));
          const o = { lengthIn: Lin, widthIn: Bin, heightIn: Hin, weightLb: Wb, cuYd: L * B * H0 / 27, mu: mu, FS: FSs, holdLb: hold, liftLb: lift, netDownLb: Nmin,
            slideResistLb: Math.max(0, mu * Nmin), overturnLbFt: Mot, resistLbFt: Mres, qMax: isFinite(worst.q) ? worst.q : null, qCase: worst.name, eccFt: isFinite(worst.e) ? worst.e : null, kernFt: L / 6,
            uUplift: cap(lift > 0 ? FSs * lift / hold : 0), uSliding: cap(comb.lateral > 0 ? (Nmin > 0 ? FSs * comb.lateral / (mu * Nmin) : Infinity) : 0),
            uOverturn: cap(Mres > 0 ? FSs * Mot / Mres : Infinity), uBearing: cap(worst.q / qa) };
          o.ok = o.uUplift <= 1 && o.uSliding <= 1 && o.uOverturn <= 1 && o.uBearing <= 1;
          return o;
        };
        const BG = { uUplift: 'uplift', uSliding: 'sliding', uOverturn: 'overturning', uBearing: 'soil pressure' };
        const bGov = c => BG[Object.keys(BG).reduce((a, k) => (c[k] > c[a] ? k : a), 'uUplift')];
        const sizeBlock = (Bin, Hin) => { for (let L = 24; L <= 360; L += 6) { const c = blockCheck(L, Bin, Hin); if (c.ok) return c; } return null; };
        const Bin = +input.blockWidthIn >= 12 && +input.blockWidthIn <= 240 ? +input.blockWidthIn : 48, Hin = +input.blockHeightIn >= 6 && +input.blockHeightIn <= 96 ? +input.blockHeightIn : 24;
        const fixedL = +input.blockLengthIn >= 12 && +input.blockLengthIn <= 480;
        block = fixedL ? blockCheck(+input.blockLengthIn, Bin, Hin) : (sizeBlock(Bin, Hin) || blockCheck(360, Bin, Hin));
        block.fixed = fixedL; block.governs = bGov(block); block.pcf = PCF;
        blockOptions = [12, 18, 24, 30, 36, 48].map(h => sizeBlock(Bin, h)).filter(Boolean); blockOptions.forEach(o => { o.governs = bGov(o); });
        required.ballastLb = block.weightLb; required.ballastCuYd = block.cuYd;
        const L = block.lengthIn / 12, B = block.widthIn / 12;
        step('Foundation', 'Block ' + block.lengthIn + ' in long × ' + block.widthIn + ' in wide × ' + block.heightIn + ' in high' + (fixedL ? ' (as entered)' : ' (length sized)'), '', '', block.ok ? 'OK' : 'NOT ADEQUATE', '', '');
        step('Foundation', 'Block weight', 'length × width × height × concrete density', r(L) + ' × ' + r(B) + ' × ' + r(block.heightIn / 12) + ' × ' + PCF + ' pcf', r(block.weightLb, 0), 'lb', 'stab-0.6d');
        step('Foundation', 'Weight holding the post down', '0.6 × (dead load + block)', '0.6 × (' + r(D, 0) + ' + ' + r(block.weightLb, 0) + ')', r(block.holdLb, 0), 'lb', 'stab-0.6d');
        step('Foundation', 'Uplift check', (FSs > 1 ? FSs + ' × ' : '') + '0.6 × wind uplift ≤ weight holding down', (FSs > 1 ? FSs + ' × ' : '') + r(block.liftLb, 0) + ' ≤ ' + r(block.holdLb, 0), r(block.uUplift * 100, 0) + '%', '', 'stab-0.6d');
        step('Foundation', 'Sliding check', (FSs > 1 ? FSs + ' × ' : '') + '0.6 H ≤ μ × (weight holding down − 0.6 uplift)', (FSs > 1 ? FSs + ' × ' : '') + r(comb.lateral, 0) + ' ≤ ' + mu + ' × ' + r(block.netDownLb, 0) + ' = ' + r(block.slideResistLb, 0), r(block.uSliding * 100, 0) + '%', '', 'ibc-sliding');
        step('Foundation', 'Overturning about the block edge', (FSs > 1 ? FSs + ' × ' : '') + '(moment at grade + 0.6 uplift × L/2) ≤ weight holding down × L/2', (FSs > 1 ? FSs + ' × ' : '') + '(' + r(comb.moment, 0) + ' + ' + r(block.liftLb, 0) + ' × ' + r(L / 2) + ') = ' + r(FSs * block.overturnLbFt, 0) + ' ≤ ' + r(block.resistLbFt, 0), r(block.uOverturn * 100, 0) + '%', '', 'stab-0.6d');
        step('Foundation', 'Largest soil pressure under the block', 'case ' + block.qCase + ': e = M/P = ' + (block.eccFt != null && block.qMax != null ? r(block.eccFt) : 'over the edge') + ' ft, L/6 = ' + r(block.kernFt) + ' ft', block.qMax != null ? r(block.qMax, 0) + ' ≤ ' + r(qa, 0) + ' psf' : 'the load falls outside the block', r(block.uBearing * 100, 0) + '%', '', 'mech-bearing');
        if (block.ok && block.lengthIn > 144 && block.governs === 'sliding') warn.push('Sliding sets the size of this block (' + r(block.weightLb, 0) + ' lb). A taller or wider block gives the same weight in less length; a block keyed into the ground or a pier resists sliding far more efficiently.');
        if (!block.ok && !fixedL) warn.push('No block up to 30 ft long passes at this width and height. Make the block wider or taller, or use a pier.');
        if (block.widthIn / 12 > spacingFt) warn.push('The block is wider (' + block.widthIn + ' in) than the post spacing (' + r(spacingFt * 12, 0) + ' in), so neighbouring blocks would overlap. Reduce the width or pour one continuous strip.');
        if (!muTab && !(muIn > 0)) warn.push('The building code gives no sliding friction coefficient for this soil class (clay and silt resist sliding by cohesion). 0.25 was assumed; enter the value from a geotechnical report.');
        if (frostFt > 0) warn.push('A block on grade is not founded below the ' + r(frostFt * 12, 0) + ' in frost depth. Confirm with the building department that a surface block is accepted, or use a pier.');
        /* the block as concrete: bending as a cantilever each side of the post, and the least steel the code asks for */
        {
          const Lb = block.lengthIn / 12, Bb = block.widthIn / 12, hb = block.heightIn, selfPsf = PCF * hb / 12, qS = block.qMax != null ? block.qMax : qa;
          const lrfd = CODE_REGISTER['asce7-lrfd'].data, pc = CODE_REGISTER['aci-plain'].data, rho = CODE_REGISTER['aci-minsteel'].data;
          const mService = Math.max(0, qS - selfPsf) * Bb * (Lb / 2) * (Lb / 2) / 2, Mu = lrfd * mService;
          const Sm = block.widthIn * hb * hb / 6, phiMn = pc.phi * pc.coefficient * Math.sqrt(fc) * Sm / 12;
          block.concrete = { fc: fc, MuLbFt: Mu, plainLbFt: phiMn, uPlain: phiMn > 0 ? Mu / phiMn : 99, asLongIn2: rho * block.widthIn * hb, asCrossIn2: rho * block.lengthIn * hb };
          block.concrete.barsLong = pickBars(block.concrete.asLongIn2, block.widthIn); block.concrete.barsCross = pickBars(block.concrete.asCrossIn2, block.lengthIn);
          step('Foundation', 'Bending in the block (strength level)', lrfd + ' × (soil pressure − block weight) × B × (L/2)² / 2', lrfd + ' × (' + r(qS, 0) + ' − ' + r(selfPsf, 0) + ') × ' + r(Bb) + ' × ' + r(Lb / 2) + '² / 2', r(Mu, 0), 'lb-ft', 'asce7-lrfd');
          step('Foundation', 'Bending strength of the block without bars', 'φ 5 √f′c Sm,  Sm = B h² / 6', pc.phi + ' × ' + pc.coefficient + ' × √' + fc + ' × ' + r(Sm, 0) + ' / 12', r(phiMn, 0), 'lb-ft', 'aci-plain');
          step('Foundation', 'Use of the unreinforced bending strength', 'Mu / φMn', r(Mu, 0) + ' / ' + r(phiMn, 0), Math.round(block.concrete.uPlain * 100) + '%', '', 'aci-plain');
          step('Foundation', 'Least bar area, along the length / across', '0.0018 × B × h  /  0.0018 × L × h', '0.0018 × ' + block.widthIn + ' × ' + hb + '  /  0.0018 × ' + block.lengthIn + ' × ' + hb, r(block.concrete.asLongIn2) + ' / ' + r(block.concrete.asCrossIn2), 'sq in', 'aci-minsteel');
          step('Foundation', 'Bars that give that area', 'along the length / across', '', block.concrete.barsLong.count + ' ' + block.concrete.barsLong.size + ' / ' + block.concrete.barsCross.count + ' ' + block.concrete.barsCross.size, '', 'astm-bars');
          if (block.concrete.uPlain > 1) warn.push('The block needs designed reinforcing: bending is ' + Math.round(block.concrete.uPlain * 100) + '% of what unreinforced concrete can carry. Make the block deeper, or have the engineer design the bars.');
        }
        warn.push('Bar layout and development in the block, and how the post is anchored or cast in to carry ' + r(comb.moment, 0) + ' lb-ft, are by the engineer.');
        warn.push('The block is assumed to sit on level, firm, undisturbed or compacted ground with its full underside in contact.');
      } else {
        step('Foundation', 'Capacity each ground screw must provide', 'allowable: uplift / compression / lateral', '', r(comb.uplift, 0) + ' / ' + r(comb.down, 0) + ' / ' + r(comb.lateral, 0), 'lb', 'asce7-combos');
        warn.push('Ground screws are proprietary. Pick a screw whose allowable capacities from the manufacturer or from site load tests meet the values above, including the moment at grade (' + r(comb.moment, 0) + ' lb-ft).');
      }
    }

    /* post */
    const fFlex = CODE_REGISTER['aisc-flex'].data.fraction, fb = comb.moment * 12 / POST.Sx, pa = postAllow(POST, pivotFt), Fb = pa.Fb, post = { name: postName, Sx: POST.Sx, Sy: POST.Sy, Ix: POST.Ix, d: POST.d, bf: POST.bf, Fy: POST.Fy, fb: fb, Fb: Fb, u: fb / Fb, ok: fb <= Fb, FbYield: fFlex * POST.Fy * 1000, governs: pa.governs, unbracedFt: pa.buckling ? pa.LbFt : null, LpFt: pa.buckling ? pa.LpFt : null, LrFt: pa.buckling ? pa.LrFt : null };
    step('Post', 'Post section', postName + ': Sx = ' + POST.Sx + ' in³, Fy = ' + POST.Fy + ' ksi', '', postName, '', 'aisc-shapes');
    step('Post', 'Bending stress in the post at grade', 'M / Sx', r(comb.moment, 0) + ' × 12 / ' + POST.Sx, r(fb, 0), 'psi', 'aisc-flex');
    step('Post', 'Allowable bending stress, upper limit', '0.6 Fy', '0.6 × ' + POST.Fy + ' ksi', r(post.FbYield, 0), 'psi', 'aisc-flex');
    if (pa.buckling) {
      step('Post', 'Lateral-torsional buckling: unbraced length and limits', 'Lb = grade to pivot; Lp = 1.76 ry √(E/Fy); Lr from Eq. F2-6', 'Lb = ' + r(pa.LbFt, 2) + ' ft; Lp = ' + r(pa.LpFt, 2) + ' ft; Lr = ' + r(pa.LrFt, 2) + ' ft', r(pa.LbFt, 2), 'ft', 'aisc-ltb');
      step('Post', 'Nominal moment, lateral-torsional buckling', pa.LbFt <= pa.LpFt ? 'Lb ≤ Lp: Mn = Mp = Fy Zx' : pa.LbFt <= pa.LrFt ? 'Mp − (Mp − 0.7 Fy Sx)(Lb − Lp)/(Lr − Lp), Cb = 1.0' : 'Fcr Sx (elastic buckling), Cb = 1.0', 'Mp = ' + POST.Fy + ' × ' + POST.Zx + ' = ' + r(pa.Mp, 1) + ' kip-in', r(pa.MnLtb, 1), 'kip-in', 'aisc-ltb');
      step('Post', 'Nominal moment, flange local buckling', pa.lam > pa.lamP ? 'flange not compact: Mp − (Mp − 0.7 Fy Sx)(λ − λp)/(λr − λp)' : 'flange compact: Mn = Mp', 'bf/2tf = ' + pa.lam + '; λp = ' + r(pa.lamP, 2), r(pa.MnFlb, 1), 'kip-in', 'aisc-ltb');
      step('Post', 'Allowable bending stress', 'smaller of 0.6 Fy and (Mn / 1.67) / Sx', 'min(' + r(post.FbYield, 0) + ', ' + r(pa.Mn, 1) + ' × 1000 / 1.67 / ' + POST.Sx + ')', r(Fb, 0), 'psi', 'aisc-ltb');
    }
    if (postLenFt != null) step('Post', 'Post length needed', ftype === 'driven-pile' ? 'embedment + pivot height' : 'pier depth − 4 in base block + pivot height', pier.depthFt + (ftype === 'driven-pile' ? '' : ' − 0.33') + ' + ' + r(pivotFt), r(postLenFt, 1), 'ft', 'sems-geom');
    /* members: the demand is always worked out; pass or fail only where the section data is entered */
    const tribFt = (+input.panelLength / 12) / 2;                                   /* each module rests on two rails */
    const deadPsf = moduleLb / (input.panelLength * input.panelWidth / 144) * Math.cos(th), snowN = pf * Math.cos(th) * Math.cos(th);
    const pDown = Math.max.apply(null, [0].concat(cases.map(c => Math.max(c.pw, c.pl)))), pUp = Math.max.apply(null, [0].concat(cases.map(c => -Math.min(c.pw, c.pl))));
    const qDown = Math.max(deadPsf + snowN, deadPsf + cW * pDown, deadPsf + c75 * cW * pDown + c75 * snowN), qUp = Math.max(0, cW * pUp - cD * deadPsf);
    const qRail = Math.max(qDown, qUp), wRail = qRail * tribFt, spanFt = rail / 12, Mrail = wRail * spanFt * spanFt / 8;
    const railSx = +input.railSxIn3 > 0 ? +input.railSxIn3 : null, railFb = +input.railFbKsi > 0 ? +input.railFbKsi : null;
    const railM = { qPsf: qRail, governs: qDown >= qUp ? 'downward' : 'uplift', wPlf: wRail, spanFt: spanFt, momentLbFt: Mrail, Sx: railSx, FbKsi: railFb,
      SxNeeded: railFb ? Mrail * 12 / (railFb * 1000) : null, u: railSx && railFb ? Mrail * 12 / railSx / (railFb * 1000) : null };
    railM.ok = railM.u == null ? null : railM.u <= 1;
    step('Members', 'Largest pressure square to the modules', 'max of D + S, D + 0.6W, D + 0.75(0.6W) + 0.75S, 0.6W − 0.6D', 'down ' + r(qDown, 1) + ', up ' + r(qUp, 1), r(qRail, 1), 'psf', 'asce7-combos');
    step('Members', 'Load on one east-west rail', 'pressure × half a module length', r(qRail, 1) + ' × ' + r(tribFt), r(wRail, 1), 'lb/ft', 'sems-geom');
    step('Members', 'Bending moment in the rail', 'w L² / 8, span = full rail length between the side rails', r(wRail, 1) + ' × ' + r(spanFt) + '² / 8', r(Mrail, 0), 'lb-ft', 'mech-beam');
    if (railFb) step('Members', 'Section modulus the rail needs', 'M / allowable stress', r(Mrail, 0) + ' × 12 / ' + r(railFb * 1000, 0), r(railM.SxNeeded, 2), 'in³', 'mech-beam');
    if (railM.u != null) step('Members', 'Use of the rail in bending', 'M / (S × allowable stress)', r(Mrail, 0) + ' × 12 / (' + railSx + ' × ' + r(railFb * 1000, 0) + ')', Math.round(railM.u * 100) + '%', '', 'mech-beam');
    else warn.push('Rail bending is not judged: the rail carries ' + r(Mrail, 0) + ' lb-ft. Enter the rail section modulus and allowable bending stress from the manufacturer to check it.');
    warn.push('The rail is taken to span its full ' + r(spanFt, 1) + ' ft between the side rails with no support in between. If the frame supports it at more points, the engineer should use the shorter span.');
    const bolts = CODE_REGISTER['aisc-bolt'].data, bDia = +input.pivotBoltDiaIn > 0 ? +input.pivotBoltDiaIn : null, bGrade = bolts[input.pivotBoltGrade] ? input.pivotBoltGrade : 'A325';
    const Rpiv = Math.hypot(Math.max(comb.down, comb.uplift), comb.lateral);
    const boltM = { forceLb: Rpiv, planes: 2, diaIn: bDia, grade: bGrade, allowLb: bDia ? bolts[bGrade] * 1000 * Math.PI * bDia * bDia / 4 / bolts.omega * 2 : null };
    boltM.u = boltM.allowLb ? Rpiv / boltM.allowLb : null; boltM.ok = boltM.u == null ? null : boltM.u <= 1;
    step('Members', 'Force on the pivot bolt', '√(vertical² + lateral²)', '√(' + r(Math.max(comb.down, comb.uplift), 0) + '² + ' + r(comb.lateral, 0) + '²)', r(Rpiv, 0), 'lb', 'asce7-combos');
    if (bDia) {
      step('Members', 'Allowable shear on the pivot bolt, two shear planes', 'Fnv Ab / Ω × 2', bolts[bGrade] + ' ksi × ' + r(Math.PI * bDia * bDia / 4, 3) + ' in² / ' + bolts.omega + ' × 2', r(boltM.allowLb, 0), 'lb', 'aisc-bolt');
      step('Members', 'Use of the pivot bolt in shear', 'force / allowable', r(Rpiv, 0) + ' / ' + r(boltM.allowLb, 0), Math.round(boltM.u * 100) + '%', '', 'aisc-bolt');
      warn.push('Bearing and tear-out of the pivot bolt in the post web and the journals are not checked.');
    } else warn.push('The pivot bolt is not judged: it carries ' + r(Rpiv, 0) + ' lb across two shear planes. Enter its diameter and grade to check it.');
    /* along the row: the post bends about its weak axis (web taken square to the row, so the strong axis faces the table wind) */
    const endAreaSf = FRAME_EDGE_IN / 12 * slopeFt + POST.bf / 12 * pivotFt, windLong = cW * CODE_REGISTER['asce7-minwind'].data * endAreaSf;
    const Flong = Math.max(windLong, seismic.asd), Mlong = Flong * pivotFt, fbL = Mlong * 12 / POST.Sy;
    const along = { endAreaSf: endAreaSf, windLb: windLong, seismicLb: seismic.asd, forceLb: Flong, governs: seismic.asd > windLong ? 'seismic' : 'wind', momentLbFt: Mlong, fb: fbL, Fb: post.FbYield, u: fbL / post.FbYield, ok: fbL <= post.FbYield };   /* weak axis: no lateral-torsional buckling */
    step('Along the row', 'Area seen end-on, per post', 'frame edge × table length + post flange × pivot height', FRAME_EDGE_IN + '/12 × ' + r(slopeFt) + ' + ' + POST.bf + '/12 × ' + r(pivotFt), r(endAreaSf, 1), 'sq ft', 'sems-geom');
    step('Along the row', 'Wind along the row', '0.6 × 16 psf × area', '0.6 × 16 × ' + r(endAreaSf, 1), r(windLong, 0), 'lb', 'asce7-minwind');
    step('Along the row', 'Force along the row', 'larger of wind and 0.7 E', 'max(' + r(windLong, 0) + ', ' + r(seismic.asd, 0) + ')', r(Flong, 0), 'lb', 'asce7-combos');
    step('Along the row', 'Weak-axis bending stress in the post', 'F × pivot height / Sy', r(Flong, 0) + ' × ' + r(pivotFt) + ' × 12 / ' + POST.Sy, r(fbL, 0), 'psi', 'aisc-shapes');
    step('Along the row', 'Use of the post about its weak axis', 'stress / 0.6 Fy', r(fbL, 0) + ' / ' + r(post.FbYield, 0), Math.round(along.u * 100) + '%', '', 'aisc-flex');
    if (!along.ok) warn.push('The ' + postName + ' post is overstressed along the row (' + Math.round(along.u * 100) + '%). Pick a post with a larger weak-axis section, or add bracing along the row.');
    /* axial load and bending together: every combination with the axial load and the moment that act at the same time */
    const floorH = H === minN ? minN : 0;
    const comboCases = P => { const Wp = P.wt * pivotFt, out = [];
      cases.forEach(c => { const Hc = Math.max(c.horiz, floorH), M = Hc * pivotFt + c.mPivot, tag = ', wind case ' + c.lc + ' ' + c.dir + '°';
        out.push({ group: 'across', label: 'D + 0.6W' + tag, PLb: D + Wp + cW * c.vert, MxLbFt: cW * M, HLb: cW * Hc });
        out.push({ group: 'across', label: 'D + 0.75(0.6W) + 0.75S' + tag, PLb: D + Wp + c75 * cW * c.vert + c75 * Snow, MxLbFt: c75 * cW * M, HLb: c75 * cW * Hc });
        out.push({ group: 'across', label: '0.6D + 0.6W' + tag, PLb: cD * (D + Wp) + cW * c.vert, MxLbFt: cW * M, HLb: cW * Hc }); });
      out.push({ group: 'across', label: 'D + S', PLb: D + Wp + Snow, MxLbFt: 0 });
      const src = along.governs === 'seismic' ? '0.7E' : '0.6W';
      out.push({ group: 'along', label: 'D + ' + src + ' along the row', PLb: D + Wp, MyLbFt: Mlong });
      out.push({ group: 'along', label: 'D + 0.75(' + src + ') + 0.75S along the row', PLb: D + Wp + c75 * Snow, MyLbFt: c75 * Mlong });
      out.push({ group: 'along', label: '0.6D + ' + src + ' along the row', PLb: cD * (D + Wp), MyLbFt: Mlong });
      return out; };
    const combined = postCombined(POST, pivotFt, comboCases(POST)), cax = combined.axial;
    post.combined = combined;
    step('Post, axial load with bending', 'Area and radius of gyration', postName + ': A = ' + POST.A + ' in², rx = ' + POST.rx + ' in, ry = ' + POST.ry + ' in', '', postName, '', 'aisc-shapes-axial');
    step('Post, axial load with bending', 'Slenderness of the post', 'K L / r, K = ' + cax.K + ' (base fixed, top free), L = grade to pivot, smaller r', cax.K + ' × ' + r(pivotFt) + ' × 12 / ' + cax.r, r(cax.slenderness, 0), '', 'aisc-comp');
    step('Post, axial load with bending', 'Elastic buckling stress Fe', 'π² E / (KL/r)²', 'π² × 29,000 / ' + r(cax.slenderness, 1) + '²', r(cax.Fe, 1), 'ksi', 'aisc-comp');
    step('Post, axial load with bending', 'Critical stress Fcr', cax.inelastic ? 'KL/r ≤ 4.71 √(E/Fy) = ' + r(cax.limit, 0) + ': 0.658^(Fy/Fe) Fy' : 'KL/r > 4.71 √(E/Fy) = ' + r(cax.limit, 0) + ': 0.877 Fe', cax.inelastic ? '0.658^(' + POST.Fy + '/' + r(cax.Fe, 1) + ') × ' + POST.Fy : '0.877 × ' + r(cax.Fe, 1), r(cax.Fcr, 1), 'ksi', 'aisc-comp');
    step('Post, axial load with bending', 'Allowable axial compression Pc', 'Fcr A / 1.67', r(cax.Fcr, 1) + ' × ' + POST.A + ' / 1.67 × 1000', r(cax.PcK * 1000, 0), 'lb', 'aisc-comp');
    step('Post, axial load with bending', 'Allowable moments', 'Mcx from the bending check (buckling included); Mcy = 0.6 Fy Sy', '', r(combined.McxLbFt, 0) + ' / ' + r(combined.McyLbFt, 0), 'lb-ft', 'aisc-h1');
    [['across', 'across the row', 'Mrx', 'Mcx', combined.McxLbFt, combined.PeXLb, 'Ix'], ['along', 'along the row', 'Mry', 'Mcy', combined.McyLbFt, combined.PeYLb, 'A ry²']].forEach(q => {
      const g = combined[q[0]]; if (!g) return; const M = q[0] === 'across' ? g.MxLbFt : g.MyLbFt, cap = g.tension ? cax.TcK * 1000 : cax.PcK * 1000;
      step('Post, axial load with bending', 'Governing combination ' + q[1], g.label, 'axial ' + r(Math.abs(g.PLb), 0) + ' lb ' + (g.tension ? 'tension' : 'compression') + ' with ' + r(M, 0) + ' lb-ft', r(Math.abs(g.PLb), 0), 'lb', 'asce7-combos');
      if (!g.tension) step('Post, axial load with bending', 'Second-order amplifier B2, ' + q[1], '1 / (1 − 1.6 Pr / Pe),  Pe = 0.85 × 3 E ' + q[6] + ' / L²', '1 / (1 − 1.6 × ' + r(g.PLb, 0) + ' / ' + r(q[5], 0) + ')', g.B2.toFixed(3), '', 'aisc-h1');
      step('Post, axial load with bending', 'Axial load with bending, ' + q[1], g.eq === 'H1-1a' ? 'Pr/Pc + (8/9) B2 ' + q[2] + '/' + q[3] : 'Pr/(2 Pc) + B2 ' + q[2] + '/' + q[3] + (g.tension ? '  (tension: Pc = Fy A / 1.67, B2 = 1)' : ''),
        r(Math.abs(g.PLb), 0) + ' / ' + (g.eq === 'H1-1a' ? '' : '(2 × ') + r(cap, 0) + (g.eq === 'H1-1a' ? ' + (8/9) × ' : ') + ') + r(g.B2, 3) + ' × ' + r(M, 0) + ' / ' + r(q[4], 0), Math.round(g.u * 100) + '%', '', 'aisc-h1'); });
    if (!combined.ok) warn.push('The ' + postName + ' post does not pass with axial load and bending together (' + Math.round(combined.u * 100) + '%, ' + combined.governs.label + '). Pick a heavier post.');
    if (cax.tooSlender) warn.push('The ' + postName + ' post is slender: K L / r = ' + r(cax.slenderness, 0) + ', above the 200 that AISC 360-16 Section E2 prefers as a limit for a compression member. A post with a larger weak-axis radius of gyration, or a shorter post, brings it down.');
    /* diagonal brace: holds the tilt against the unequal wind on the two halves of the table */
    const legIn = BRACE_LEN_IN / Math.sqrt(2 * (1 + Math.sin(th))), armIn = legIn * Math.cos((Math.PI / 2 + th) / 2), Mpiv = cW * Math.max.apply(null, cases.map(c => c.mPivot));
    const brAllow = +input.braceAllowLb > 0 ? +input.braceAllowLb : null, braceM = { legIn: legIn, armIn: armIn, momentLbFt: Mpiv, forceLb: Mpiv * 12 / armIn, allowLb: brAllow };
    braceM.u = brAllow ? braceM.forceLb / brAllow : null; braceM.ok = braceM.u == null ? null : braceM.u <= 1;
    step('Members', 'Moment about the pivot', '0.6 × |FW − FL| × L / 4, worst case', '0.6 × ' + r(Mpiv / 0.6, 0), r(Mpiv, 0), 'lb-ft', 'asce7-cn');
    step('Members', 'Lever arm of the brace', 'leg × cos((90° + θ)/2), leg = 45 / √(2(1 + sin θ))', r(legIn, 1) + ' × cos ' + r((90 + tilt) / 2, 1) + '°', r(armIn, 1), 'in', 'mech-brace');
    step('Members', 'Force in the diagonal brace', 'moment / lever arm', r(Mpiv, 0) + ' × 12 / ' + r(armIn, 1), r(braceM.forceLb, 0), 'lb', 'mech-brace');
    if (brAllow) step('Members', 'Use of the brace', 'force / allowable', r(braceM.forceLb, 0) + ' / ' + r(brAllow, 0), Math.round(braceM.u * 100) + '%', '', 'mech-brace');
    else warn.push('The diagonal brace is not judged: it carries ' + r(braceM.forceLb, 0) + ' lb in tension or compression. Enter its allowable load from the manufacturer to check it.');
    /* rupture of the post at its bolt holes: journal holes in the web, brace mount holes in one flange */
    const hp = CODE_REGISTER['sems-holes'].data, holeZFt = Math.max(0, pivotFt - (legIn + hp.mountBaseIn / 2) / 12), journalPull = Math.hypot(comb.uplift, comb.lateral) + braceM.forceLb;
    const holesFor = (P, q) => { const cc = comboCases(P); return postHoles(P, { journalPullLb: journalPull, zFt: holeZFt, cases: cc.map((c, i) => Object.assign({}, c, { B2: q.cases[i].B2 })).filter(c => c.group === 'across') }); };
    const holes = holesFor(POST, combined); post.holes = holes;
    if (holes) { const G = 'Post, bolt holes', hj = holes.journal, hf = holes.flange, g = hf.governs;
      step(G, 'Holes in the post', 'journal: ' + hp.webAcross + ' holes on a cross-section in the web; brace mount: ' + hp.flangeAcross + ' in one flange; ½ in bolts, standard holes (ASSUMED)', 'hole 9/16 in', '9/16', 'in', 'sems-holes');
      step(G, 'Hole width for net area', 'hole + 1/16 in', hp.holeIn + ' + 0.0625', holes.widthIn.toFixed(3), 'in', 'aisc-rupture');
      step(G, 'Web, flange and tensile strength', postName + ': tw = ' + POST.tw + ' in, tf = ' + POST.tf + ' in, Fu = ' + POST.Fu + ' ksi', '', postName, '', 'aisc-shapes-holes');
      step(G, 'Journal holes: net area', 'A − ' + hp.webAcross + ' × hole width × tw', POST.A + ' − ' + hp.webAcross + ' × ' + holes.widthIn + ' × ' + POST.tw, r(hj.AnIn2, 3), 'in²', 'aisc-rupture');
      step(G, 'Journal holes: shear lag factor U', 'web area / gross area (lower bound): tw (d − 2 tf) / A', POST.tw + ' × (' + POST.d + ' − 2 × ' + POST.tf + ') / ' + POST.A, r(hj.U, 3), '', 'aisc-rupture');
      step(G, 'Journal holes: allowable pull', 'Fu An U / 2.00', POST.Fu + ' × ' + r(hj.AnIn2, 3) + ' × ' + r(hj.U, 3) + ' / 2.00 × 1000', r(hj.allowLb, 0), 'lb', 'aisc-rupture');
      step(G, 'Journal holes: pull on the post, upper bound', '√(uplift² + lateral²) + brace force', '√(' + r(comb.uplift, 0) + '² + ' + r(comb.lateral, 0) + '²) + ' + r(braceM.forceLb, 0), r(hj.pullLb, 0), 'lb', 'mech-brace');
      step(G, 'Journal holes: use', 'pull / allowable', r(hj.pullLb, 0) + ' / ' + r(hj.allowLb, 0), Math.round(hj.u * 100) + '%', '', 'aisc-rupture');
      step(G, 'Brace mount holes: flange net and gross area', 'Afn = (bf − ' + hp.flangeAcross + ' × hole width) tf; Afg = bf tf', '(' + POST.bf + ' − ' + hp.flangeAcross + ' × ' + holes.widthIn + ') × ' + POST.tf + '; ' + POST.bf + ' × ' + POST.tf, r(hf.AfnIn2, 3) + ' / ' + r(hf.AfgIn2, 3), 'in²', 'aisc-rupture');
      step(G, 'Brace mount holes: does rupture limit bending', 'Fu Afn against Yt Fy Afg, Yt = ' + hf.Yt, r(POST.Fu * hf.AfnIn2, 1) + ' kips against ' + r(hf.Yt * POST.Fy * hf.AfgIn2, 1) + ' kips', hf.ruptureLimits ? 'yes' : 'no', '', 'aisc-rupture');
      step(G, 'Brace mount holes: allowable moment', hf.ruptureLimits ? 'Fu Afn / Afg × Sx / 1.67' : 'Mp / 1.67 = Fy Zx / 1.67 (for Eq. H4-1 only)', hf.ruptureLimits ? POST.Fu + ' × ' + r(hf.AfnIn2, 3) + ' / ' + r(hf.AfgIn2, 3) + ' × ' + POST.Sx + ' / 1.67 × 1000 / 12' : POST.Fy + ' × ' + POST.Zx + ' / 1.67 × 1000 / 12', r(hf.allowMomentLbFt, 0), 'lb-ft', 'aisc-rupture');
      step(G, 'Brace mount holes: allowable tension', 'Fu (A − ' + hp.flangeAcross + ' × hole width × tf) / 2.00', POST.Fu + ' × ' + r(hf.AnIn2, 3) + ' / 2.00 × 1000', r(hf.allowTensionLb, 0), 'lb', 'aisc-rupture');
      step(G, 'Brace mount holes: height above grade', 'pivot height − brace leg − half the mount base', r(pivotFt) + ' − (' + r(legIn, 1) + ' + ' + hp.mountBaseIn + '/2) / 12', r(hf.zFt, 2), 'ft', 'sems-holes');
      if (g) { const src = comboCases(POST).filter(c => c.label === g.label)[0];
        step(G, 'Brace mount holes: moment at the holes', g.label + ': (M at grade − H × height)' + (g.B2 > 1 ? ' × B2' : ''), '(' + r(Math.abs(src.MxLbFt), 0) + ' − ' + r(Math.abs(src.HLb || 0), 0) + ' × ' + r(hf.zFt, 2) + ')' + (g.B2 > 1 ? ' × ' + g.B2.toFixed(3) : ''), r(g.momentLbFt, 0), 'lb-ft', 'asce7-combos');
        step(G, 'Brace mount holes: tension with bending', 'Pr/Pc + Mrx/Mcx (Eq. H4-1), Pr = tension only', r(g.tensionLb, 0) + ' / ' + r(hf.allowTensionLb, 0) + ' + ' + r(g.momentLbFt, 0) + ' / ' + r(hf.allowMomentLbFt, 0), Math.round(g.u * 100) + '%', '', 'aisc-rupture'); }
      if (!holes.ok) warn.push('The ' + postName + ' post does not pass at its bolt holes (' + Math.round(holes.u * 100) + '% at the ' + holes.where + ' holes). Pick a heavier post.');
      warn.push('The hole pattern in the post is ASSUMED from the SEMS cut sheets, which give no hole diameter or position: ½ in bolts in standard holes, two on a cross-section in the web at the journal and two in one flange at the brace mount. Confirm against the shop drawing of the post.');
    } else warn.push('The bolt holes of the ' + postName + ' post are not checked: it is not a stock SEMS post and has no published hole pattern.');
    /* sway of the post top under the design loads */
    const Es = CODE_REGISTER['mech-cantilever'].data.E * 1000, hIn = pivotFt * 12, sway = comb.lateral * Math.pow(hIn, 3) / (3 * Es * POST.Ix) + Mpiv * 12 * hIn * hIn / (2 * Es * POST.Ix);
    const deflection = { swayIn: sway, heightIn: hIn, ratio: sway > 0 ? hIn / sway : null };
    step('Members', 'Sway of the post top', 'P h³ / 3EI + M h² / 2EI', r(comb.lateral, 0) + ' × ' + r(hIn, 0) + '³ / (3 × 29,000,000 × ' + POST.Ix + ') + ' + r(Mpiv * 12, 0) + ' × ' + r(hIn, 0) + '² / (2 × 29,000,000 × ' + POST.Ix + ')', r(sway, 2), 'in', 'mech-cantilever');
    if (deflection.ratio) step('Members', 'Sway as a share of the height', 'h / sway', r(hIn, 0) + ' / ' + r(sway, 2), 'h/' + Math.round(deflection.ratio), '', 'mech-cantilever');
    /* reactions by where the post stands: a row-end post carries half a frame */
    const postTypes = [{ id: 'interior', label: 'Interior post', share: 1 }, { id: 'end', label: 'Row-end post', share: 0.5 }].map(t => Object.assign(t, { downLb: comb.down * t.share, upliftLb: comb.uplift * t.share, lateralLb: comb.lateral * t.share, momentLbFt: comb.moment * t.share, alongLb: Flong * t.share }));
    step('Post reactions', 'Row-end post', 'half a frame: 50% of the interior post loads', '', r(postTypes[1].downLb, 0) + ' down / ' + r(postTypes[1].upliftLb, 0) + ' up / ' + r(postTypes[1].lateralLb, 0) + ' lateral', 'lb', 'sems-geom');
    const members = { rail: railM, pivotBolt: boltM, brace: braceM };
    /* which posts would pass in bending, lightest first */
    const postOptions = Object.keys(POSTS).map(k => ({ id: k, name: POSTS[k].name, wt: POSTS[k].wt, u: comb.moment * 12 / POSTS[k].Sx / postAllow(POSTS[k], pivotFt).Fb, uAlong: Mlong * 12 / POSTS[k].Sy / (fFlex * POSTS[k].Fy * 1000), combined: postCombined(POSTS[k], pivotFt, comboCases(POSTS[k])) })).map(o => { const hh = holesFor(POSTS[o.id], o.combined), q = o.combined; delete o.combined; return Object.assign(o, { uCombined: q.u, uHoles: hh ? hh.u : null, uPost: Math.max(o.u, q.u, hh ? hh.u : 0) }); }).sort((a, b) => a.wt - b.wt);

    /* Steps are shown grouped by topic, so they are numbered in that order: each topic keeps its steps together
       and the numbers run without a break from the first sheet to the last. */
    { const order = []; steps.forEach(x => { if (order.indexOf(x.group) < 0) order.push(x.group); });
      const sorted = steps.map((x, i) => ({ x: x, i: i })).sort((p, q) => (order.indexOf(p.x.group) - order.indexOf(q.x.group)) || (p.i - q.i)).map(o => o.x);
      steps.length = 0; sorted.forEach((x, i) => { x.n = i + 1; steps.push(x); }); }
    const register = [...used].map((id, i) => Object.assign({ id: id, ref: i + 1 }, CODE_REGISTER[id], { verifiedBy: undefined, verifiedOn: undefined }, effective(id), { usedIn: steps.filter(x => x.cite === id).map(x => x.n) }));
    if ((input.postType || 'w6x9') === 'round-pipe') warn.push('The 3 in pipe is taken as Pipe 3 STD, ASTM A53 Grade B (S = 1.63 in³, I = 2.85 in⁴, 7.58 lb/ft, Fy 35 ksi; AISC Manual Table 1-14). SEMS has no cut sheet for a pipe post: confirm the product before use. UNVERIFIED by an engineer.');
    const unverified = register.filter(x => x.status !== 'verified');
    return {
      input: input, V: V, Vahj: Vahj, stormFloor: floor, qh: qh, cases: cases, geometry: { spacingFt: spacingFt, slopeFt: slopeFt, pivotFt: pivotFt, topFt: topFt, areaSf: area },
      loads: { D: D, snow: Snow, snowPsf: pf, windUp: Wup, windDown: Wdown, H: H, Mbase: Mbase }, comb: comb,
      foundation: { type: ftype, label: F.label, calculated: F.calc || !!block, concretePsi: ftype === 'concrete-pier' || block ? fc : null, concretePcf: ftype === 'concrete-pier' || block ? PCF : null, projectionIn: projFt * 12 }, required: required,
      soil: { cls: input.soilClass, bearingPsf: qa, lateralPsfPerFt: latPer, unitWeightPcf: gamma, frictionDeg: phi, isolatedPole: !!input.isolatedPole },
      pier: pier, pierOptions: options, block: block, blockOptions: blockOptions, post: post, postOptions: postOptions, postLengthFt: postLenFt, members: members,
      code: code, seismic: seismic, along: along, deflection: deflection, postTypes: postTypes,
      ok: (pier ? pier.ok : true) && (block ? block.ok : true) && post.ok && along.ok && combined.ok && (!holes || holes.ok) && railM.ok !== false && boltM.ok !== false && braceM.ok !== false, needsProduct: !F.calc && !block, steps: steps, warnings: warn, register: register, unverified: unverified, preliminary: unverified.length > 0
    };
  }

  /* ───────── the checks in one list: what was checked, demand, capacity, use, and the references it rests on ─────────
     Every reference is the id of a CODE_REGISTER entry, so each line can be followed back to a cited value. */
  function summary(d) {
    const out = [], n = (x, k) => (+x).toLocaleString('en-US', { maximumFractionDigits: k == null ? 0 : k });
    const add = (check, demand, capacity, u, ok, refs) => out.push({ check: check, demand: demand, capacity: capacity, use: u == null || !isFinite(u) ? null : +(+u).toFixed(3), result: ok == null ? 'not-judged' : ok ? 'pass' : 'fail', references: refs.filter(id => CODE_REGISTER[id]) });
    const p = d.pier, k = d.block, c = d.comb, m = d.members, wind = ['asce7-vel', 'asce7-kz', 'asce7-kd', 'asce7-g', 'asce7-cn', 'asce7-combos'];
    if (p) {
      add('Foundation: embedment for lateral load', n(p.dReqLateral, 2) + ' ft needed (' + n(c.lateral) + ' lb at ' + n(c.lateral > 0 ? c.moment / c.lateral : d.geometry.pivotFt, 2) + ' ft)', n(p.depthFt, 2) + ' ft provided', p.uLateral, p.uLateral <= 1, wind.concat(['ibc-lateral', 'ibc-soil'], d.soil.isolatedPole ? ['ibc-pole2x'] : []));
      add('Foundation: uplift', n(c.uplift) + ' lb', n(p.upliftResist) + ' lb', p.uUplift, p.uUplift <= 1, wind.concat(['ibc-uplift']));
      add('Foundation: bearing', n(c.down + p.netConcreteLb) + ' lb', n(p.downResist) + ' lb', p.uBearing, p.uBearing <= 1, ['asce7-combos', 'asce7-snow', 'ibc-soil', 'ibc-uplift']);
      if (p.uFrost > 0) add('Foundation: frost depth', n(p.uFrost * p.depthFt, 2) + ' ft frost depth', n(p.depthFt, 2) + ' ft provided', p.uFrost, p.uFrost <= 1, ['ibc-frost']);
    }
    if (k) {
      add('Block: uplift', n(k.FS * k.liftLb) + ' lb', n(k.holdLb) + ' lb', k.uUplift, k.uUplift <= 1, wind.concat(['stab-0.6d']));
      add('Block: sliding', n(k.FS * c.lateral) + ' lb', n(k.slideResistLb) + ' lb', k.uSliding, k.uSliding <= 1, wind.concat(['stab-0.6d', 'ibc-sliding']));
      add('Block: overturning', n(k.FS * k.overturnLbFt) + ' lb-ft', n(k.resistLbFt) + ' lb-ft', k.uOverturn, k.uOverturn <= 1, wind.concat(['stab-0.6d']));
      add('Block: soil pressure', k.qMax == null ? 'load falls outside the block' : n(k.qMax) + ' psf', n(d.soil.bearingPsf) + ' psf', k.uBearing, k.uBearing <= 1, ['mech-bearing', 'ibc-soil', 'asce7-combos']);
      if (k.concrete) add('Block: bending without bars', n(k.concrete.MuLbFt) + ' lb-ft', n(k.concrete.plainLbFt) + ' lb-ft', k.concrete.uPlain, k.concrete.uPlain <= 1 ? true : null, ['asce7-lrfd', 'aci-plain', 'aci-minsteel', 'astm-bars']);
    }
    if (!p && !k && d.required) add('Foundation: capacity a rated product must provide', n(d.required.upliftLb) + ' lb uplift, ' + n(d.required.downLb) + ' lb down, ' + n(d.required.lateralLb) + ' lb lateral, ' + n(d.required.momentLbFt) + ' lb-ft', 'from the manufacturer or load tests', null, null, wind);
    add('Post: bending across the row', n(d.post.fb) + ' psi', n(d.post.Fb) + ' psi', d.post.u, d.post.ok, wind.concat(['aisc-flex', 'aisc-ltb', 'aisc-shapes']));
    add('Post: bending along the row (' + d.along.governs + ')', n(d.along.fb) + ' psi', n(d.along.Fb) + ' psi', d.along.u, d.along.ok, ['asce7-minwind', 'asce7-combos', 'aisc-flex', 'aisc-shapes'].concat(d.seismic.sds > 0 ? ['asce7-seismic'] : []));
    if (d.post.combined) { const q = d.post.combined, g = q.governs, M = g.group === 'along' ? g.MyLbFt : g.MxLbFt;
      add('Post: axial load with bending (' + g.label + ')', n(Math.abs(g.PLb)) + ' lb ' + (g.tension ? 'tension' : 'compression') + ' with ' + n(M) + ' lb-ft', n((g.tension ? q.axial.TcK : q.axial.PcK) * 1000) + ' lb and ' + n(g.group === 'along' ? q.McyLbFt : q.McxLbFt) + ' lb-ft', q.u, q.ok, ['asce7-combos', 'asce7-cn', 'aisc-comp', 'aisc-h1', 'aisc-shapes-axial', 'aisc-flex', 'aisc-ltb']); }
    if (d.post.holes) { const hh = d.post.holes, hf = hh.flange, g = hf.governs;
      add('Post: rupture at the journal bolt holes', n(hh.journal.pullLb) + ' lb pull (upper bound)', n(hh.journal.allowLb) + ' lb', hh.journal.u, hh.journal.u <= 1, ['asce7-combos', 'mech-brace', 'aisc-rupture', 'sems-holes', 'aisc-shapes-holes']);
      if (g) add('Post: rupture at the brace mount bolt holes (' + g.label + ')', n(g.tensionLb) + ' lb tension with ' + n(g.momentLbFt) + ' lb-ft', n(hf.allowTensionLb) + ' lb and ' + n(hf.allowMomentLbFt) + ' lb-ft', g.u, g.u <= 1, ['asce7-combos', 'asce7-cn', 'aisc-rupture', 'sems-holes', 'aisc-shapes-holes', 'aisc-h1']); }
    add('Rail: bending', n(m.rail.momentLbFt) + ' lb-ft', m.rail.u == null ? 'rail section not entered' : n(m.rail.Sx * m.rail.FbKsi * 1000 / 12) + ' lb-ft', m.rail.u, m.rail.ok, ['asce7-cn', 'asce7-combos', 'asce7-snow', 'mech-beam']);
    add('Pivot bolt: shear, two planes', n(m.pivotBolt.forceLb) + ' lb', m.pivotBolt.allowLb == null ? 'bolt not entered' : n(m.pivotBolt.allowLb) + ' lb', m.pivotBolt.u, m.pivotBolt.ok, ['asce7-combos'].concat(m.pivotBolt.allowLb == null ? [] : ['aisc-bolt']));
    add('Diagonal brace: axial force', n(m.brace.forceLb) + ' lb', m.brace.allowLb == null ? 'brace rating not entered' : n(m.brace.allowLb) + ' lb', m.brace.u, m.brace.ok, ['asce7-cn', 'mech-brace']);
    add('Sway of the post top', n(d.deflection.swayIn, 2) + ' in' + (d.deflection.ratio ? ' (height/' + Math.round(d.deflection.ratio) + ')' : ''), 'no limit set: for the engineer to judge', null, null, ['mech-cantilever', 'aisc-shapes']);
    return out;
  }
  /* What this file does not check. Printed on the package and carried in the hand-off. */
  const NOT_CHECKED = ['Restraint of the post top against sideways movement and twist, which sets the effective length for lateral-torsional buckling (the check uses the height from grade to the pivot)', 'Torsion', 'Bearing, tear-out and block shear at bolts', 'Welds', 'Module clamps and module frame strength', 'Corrosion allowance', 'Frost heave', 'The foundation for loads along the row', 'Biaxial bending of the post under wind at a skew to the row', 'Bending of the post at the journal holes in its web, and the bolt holes of a post that is not a stock SEMS post', 'Ground-mounted solar provisions of ASCE 7-22 Section 29.4.5'];
  const STATEMENT = 'PRELIMINARY. NOT FOR CONSTRUCTION OR PERMIT. HUMAN ENGINEER REVIEW REQUIRED: code values in this calculation have not been verified by an engineer against the published standards.';
  const STATEMENT_REVIEW = 'FOR REVIEW AND SEAL BY THE ENGINEER OF RECORD. NOT VALID WITHOUT A PROFESSIONAL ENGINEER\'S SEAL.';
  const statement = d => (!d || d.preliminary ? STATEMENT : STATEMENT_REVIEW);

  /* ───────── the printable package ───────── */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /* One line that names the foundation as designed, for cards, packages and drawings. */
  function foundationText(d) {
    const n = x => Math.round(x).toLocaleString();
    if (d.foundation.type === 'concrete-pier') return d.pier.diaIn + ' in dia × ' + d.pier.depthFt + ' ft concrete pier';
    if (d.foundation.type === 'driven-pile') return d.post.name + ' driven ' + d.pier.depthFt + ' ft';
    if (d.foundation.type === 'ballast') return d.block.lengthIn + ' × ' + d.block.widthIn + ' × ' + d.block.heightIn + ' in concrete block, ' + n(d.block.weightLb) + ' lb';
    return n(d.required.upliftLb) + ' lb uplift · ' + n(d.required.downLb) + ' lb down · ' + n(d.required.lateralLb) + ' lb lateral';
  }
  function packageHtml(d, meta) {
    meta = meta || {};
    const n = (x, k) => (+x).toLocaleString(undefined, { maximumFractionDigits: k == null ? 0 : k });
    const groups = []; d.steps.forEach(s => { let g = groups.find(x => x.name === s.group); if (!g) groups.push(g = { name: s.group, rows: [] }); g.rows.push(s); });
    let h = '<div class="sp">';
    h += '<div class="sp-banner">' + (d.preliminary ? 'PRELIMINARY · NOT FOR CONSTRUCTION OR PERMIT · HUMAN ENGINEER REVIEW REQUIRED · ' + d.unverified.length + ' code value' + (d.unverified.length === 1 ? '' : 's') + ' not yet verified by an engineer against the published standard' : 'FOR REVIEW AND SEAL BY THE ENGINEER OF RECORD · NOT VALID WITHOUT A PROFESSIONAL ENGINEER\'S SEAL') + '</div>';
    h += '<h1>Structural calculation package</h1><p class="sp-sub">SEMS Avans ' + esc(d.input.sectionType || '10') + '.0 fixed-tilt ground mount' + (meta.project ? ' · ' + esc(meta.project) : '') + (meta.site ? ' · ' + esc(meta.site) : '') + ' · ' + esc(meta.date || new Date().toLocaleDateString()) + '</p>';
    h += '<h2>1 · Design criteria</h2><table class="sp-t"><tbody>' +
      '<tr><td>Design wind speed (3-second gust)</td><td>' + d.V + ' mph' + (d.stormFloor && d.V > d.Vahj ? ' (storm rating governs; AHJ value ' + d.Vahj + ' mph)' : '') + '</td></tr>' +
      '<tr><td>Storm rating</td><td>' + (d.stormFloor ? 'Category ' + esc(d.input.stormCat) + (d.stormFloor.open ? ' (floor ' + d.stormFloor.mph + ' mph; no upper limit)' : ' (covers gusts to ' + d.stormFloor.mph + ' mph)') : 'None selected') + '</td></tr>' +
      '<tr><td>Risk category · exposure</td><td>' + esc(d.input.riskCategory || 'II') + ' · ' + esc(d.input.exposureCat || 'C') + '</td></tr>' +
      '<tr><td>Ground snow load</td><td>' + n(d.input.snowLoad || 0) + ' psf</td></tr><tr><td>Frost depth</td><td>' + n(d.input.frostDepth || 0) + ' in</td></tr>' +
      '<tr><td>Soil</td><td>' + esc(d.input.soilClass || '') + ' · ' + n(d.input.bearingPressure) + ' psf bearing · ' + n(d.input.lateralSoilPressure) + ' psf/ft lateral</td></tr>' +
      '<tr><td>Tilt · low edge clearance</td><td>' + d.input.tiltAngle + '° · ' + n(d.input.groundClearance) + ' in</td></tr></tbody></table>';
    h += '<h2>2 · Result</h2><table class="sp-t"><tbody>' +
      '<tr><td>Foundation</td><td>' + esc(d.foundation.label) + '</td></tr>' +
      (d.pier ? '<tr><td>Size</td><td><strong>' + esc(foundationText(d)) + '</strong>, ' + (d.pier.ok ? 'adequate' : '<strong>NOT ADEQUATE</strong>') + '; governed by ' + d.pier.governs + (d.pier.cuYd ? '; ' + d.pier.cuYd.toFixed(2) + ' cu yd each' : '') + '</td></tr>' +
        '<tr><td>Use of capacity</td><td>lateral ' + Math.round(d.pier.uLateral * 100) + '% · uplift ' + Math.round(d.pier.uUplift * 100) + '% · bearing ' + Math.round(d.pier.uBearing * 100) + '% · post bending ' + Math.round(d.post.u * 100) + '%</td></tr>'
        : '<tr><td>Capacity each foundation must provide</td><td><strong>' + esc(foundationText(d)) + '</strong></td></tr>') +
      '<tr><td>Post</td><td>' + esc(d.post.name) + ', ' + (d.post.ok ? 'adequate in bending' : '<strong>overstressed in bending</strong>') + ' (' + Math.round(d.post.u * 100) + '%)' + (d.post.combined ? '; axial load with bending ' + Math.round(d.post.combined.u * 100) + '%' + (d.post.combined.ok ? '' : ' <strong>NOT ADEQUATE</strong>') : '') + (d.post.holes ? '; rupture at the bolt holes ' + Math.round(d.post.holes.u * 100) + '%' + (d.post.holes.ok ? '' : ' <strong>NOT ADEQUATE</strong>') : '') + (d.postLengthFt != null ? '; length needed ' + d.postLengthFt.toFixed(1) + ' ft' : '') + '</td></tr>' +
      '<tr><td>Post spacing · top edge</td><td>' + d.geometry.spacingFt.toFixed(2) + ' ft · ' + d.geometry.topFt.toFixed(2) + ' ft above grade</td></tr></tbody></table>';
    if (d.pierOptions.length) h += '<h3>Pier options that satisfy every check</h3><table class="sp-t"><thead><tr><th>Diameter</th><th>Depth</th><th>Concrete each</th><th>Governed by</th></tr></thead><tbody>' + d.pierOptions.map(o => '<tr><td>' + o.diaIn + ' in</td><td>' + o.depthFt + ' ft</td><td>' + o.cuYd.toFixed(2) + ' cu yd</td><td>' + o.governs + '</td></tr>').join('') + '</tbody></table>';
    h += '<h3>Post sections: bending, and axial load with bending</h3><table class="sp-t"><thead><tr><th>Section</th><th>Weight</th><th>Bending</th><th>Axial load with bending</th></tr></thead><tbody>' + d.postOptions.map(o => '<tr><td>' + esc(o.name) + '</td><td>' + o.wt + ' lb/ft</td><td>' + Math.round(o.u * 100) + '%' + (o.u > 1 ? ' (overstressed)' : '') + '</td><td>' + Math.round(o.uCombined * 100) + '%' + (o.uCombined > 1 ? ' (overstressed)' : '') + '</td></tr>').join('') + '</tbody></table>';
    h += '<h3>Summary of checks, with the code references each one rests on</h3><table class="sp-t"><thead><tr><th>Check</th><th>Demand</th><th>Capacity</th><th>Use</th><th>Result</th><th>References</th></tr></thead><tbody>' + summary(d).map(x => '<tr><td>' + esc(x.check) + '</td><td>' + esc(x.demand) + '</td><td>' + esc(x.capacity) + '</td><td>' + (x.use == null ? '—' : Math.round(x.use * 100) + '%') + '</td><td>' + (x.result === 'pass' ? 'OK' : x.result === 'fail' ? '<strong>NOT ADEQUATE</strong>' : 'not judged') + '</td><td>' + x.references.map(id => { const r = d.register.find(q => q.id === id); return r ? '[' + r.ref + ']' : ''; }).filter(Boolean).join(' ') + '</td></tr>').join('') + '</tbody></table><p class="sp-sub">Numbers in brackets are the references listed in section 5.</p>';
    h += '<h2>3 · Calculations</h2>';
    groups.forEach(g => { h += '<h3>' + esc(g.name) + '</h3><table class="sp-t sp-calc"><thead><tr><th>Step</th><th>Formula</th><th>Numbers</th><th>Result</th><th>Reference</th></tr></thead><tbody>' + g.rows.map(s => '<tr><td>' + esc(s.title) + '</td><td>' + esc(s.formula) + '</td><td>' + esc(s.sub) + '</td><td><strong>' + esc(typeof s.value === 'number' ? n(s.value, 2) : s.value) + '</strong> ' + esc(s.unit) + '</td><td>' + (s.cite ? '[' + (d.register.find(q => q.id === s.cite) || {}).ref + '] ' + esc(CODE_REGISTER[s.cite].cite) : '') + '</td></tr>').join('') + '</tbody></table>'; });
    if (d.warnings.length) h += '<h2>4 · Items the engineer must resolve</h2><ul>' + d.warnings.map(w => '<li>' + esc(w) + '</li>').join('') + '<li>Not checked in this package: ' + NOT_CHECKED.map(esc).join('; ') + '.</li></ul>';
    h += '<h2>5 · Code references used, and their verification status</h2><table class="sp-t"><thead><tr><th>Reference</th><th>What it provides</th><th>Status</th></tr></thead><tbody>' + d.register.map(x => '<tr><td>[' + x.ref + '] ' + esc(x.cite) + '</td><td>' + esc(x.title) + ': ' + esc(x.text) + (x.note ? ' ' + esc(x.note) : '') + '</td><td>' + (x.status === 'verified' ? 'Verified' + (x.verifiedBy ? ' (' + esc(x.verifiedBy) + ', ' + esc(x.verifiedOn) + ')' : '') : '<strong>Not verified by an engineer</strong>' + (x.lapsed ? ' (an earlier review by ' + esc(x.lapsedBy) + ' no longer applies: the value or the calculation changed)' : '')) + '<br>' + esc(comparisonText(x.comparison)) + (x.comparison && x.comparison.source ? '. ' + esc(x.comparison.source) + '.' : '') + (x.comparison && x.comparison.note ? ' Note: ' + esc(x.comparison.note) : '') + '</td></tr>').join('') + '</tbody></table>';
    h += '<div class="sp-seal"><div>Engineer of record<br><br><br>Name, license number, state</div><div>Seal and signature<br><br><br>Date</div></div>';
    h += '<p class="sp-foot">Produced by the SEMS Array Configurator as an aid to a licensed Professional Engineer. The engineer of record is responsible for the design, for confirming every code value against the adopted code of the authority having jurisdiction, and for site conditions.</p></div>';
    return h;
  }

  return { CODE_REGISTER: CODE_REGISTER, POSTS: POSTS, postAllow: postAllow, postAxial: postAxial, postCombined: postCombined, postHoles: postHoles, FOUNDATIONS: FOUNDATIONS, CALC_REVISION: CALC_REVISION, CODES: CODES, pickBars: pickBars, fingerprint: fingerprint, setSignoffs: setSignoffs, effective: effective, registerList: registerList, design: design, summary: summary, comparison: comparison, comparisonText: comparisonText, _compared: compared, SOURCE_CHECKS: SOURCE_CHECKS, NOT_CHECKED: NOT_CHECKED, statement: statement, foundationText: foundationText, cnFor: cnFor, stormFloor: stormFloor, packageHtml: packageHtml };
});
