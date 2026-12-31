# STATUS

Branch `deps-security-and-site-checks` · last updated 2026-12-29 · pull request open against `main`, **not merged**.

> **Everything the structural tool produces is still PRELIMINARY and needs a human engineer's review.**
> No code value was verified by an engineer in this work. The desk comparisons below record what each value
> was compared with; they do not replace an engineer's check and they do not change any status.

## Where things stand

| Piece | State |
|---|---|
| Pull request for this branch | Open. Not merged. |
| Dependency fixes, site check | Done (first three commits). |
| 1. Structural constants | Compared with the text of the standards and recorded; five wrong values replaced with the printed ones. **0 newly verified, 36 of 37 still UNVERIFIED** (three entries added Dec 30 for the post's axial check, section 23; three added Dec 31 for the bolt holes, section 24). See below. |
| 2. Plan-set generator | New calculation summary and code value trace sheet; notices strengthened. See below for what is still missing for a permit set. |
| 3. Hand-off with Solar Mason | Schema, spec, export, import, checks and round trip done. Round trip clean. |
| Details sheet S-4 | Redrawn Dec 29 2026: five details, connection schedule from the cut sheets, detail notes. See section 2. |
| Unified back end (addendum 1) | Recorded in `docs/UNIFIED-BACKEND.md`; schema 2.1.0 carries the unified project ID and reserves procurement and construction. See section 4. |
| Scope and pricing (addendum 2) | Hand-off control moved to the bottom of the page as "Send to Solar Mason for electrical"; prices split into manufactured parts and equipment. See section 4. |
| Tests | 115 of 115 pass (`node --test tests/`). |
| In-browser click-through | **Not done.** The browser available to this session could not reach a local preview. The import button code is tested against a stand-in page instead. Click through the configurator before merging. |
| `mission-readme` | Untouched, not merged. |
| Dec 27 all-pending patch | Not applied. |
| Live site | Untouched. Nothing was deployed; Pages deploys from `main` only. |

## 1. Structural constants

### What "verified" means here, and why nothing moved to it

The code register (`site/js/sems-structural.js`, `CODE_REGISTER`) marks a value `verified` only when an
engineer has checked it against the published standard and signed it off. The plan set prints that count as
"Checked by an engineer". A comparison made by software is not that, so it is recorded separately
(`SOURCE_CHECKS_DATA`) and shown as "Compared with ...". The result:

- **Verified by an engineer: 1 of 30** (`sems-geom`, rack geometry from the cut sheets; unchanged).
- **Still UNVERIFIED: 36 of 37** (30 of 31 before Dec 30; sections 23 and 24 added three each). Every package stays PRELIMINARY.

### What was actually read

ASCE 7-16 was read in full text from a copy of the first printing on archive.org (a user upload, not the
publisher's site; errata were not checked). IBC 2021 was read on UpCodes (Wyoming adoption, no amendments).
AISC 360-16 was read from the AISC PDF, and section properties from the AISC Shapes Database v15.0, both
through web archive snapshots of aisc.org. ACI 318-19 was read only in part (an SI excerpt and ACI's own
summary material). Permit documents should cite the standard, section and page, not these copies.

| Level | Meaning | Entries |
|---|---|---|
| Reproduction of the published text | The text or table itself was read in a copy of the standard. | 23 (20 agree, 3 agree in part) |
| Secondary sources only | Technical articles, other codes that repeat the rule, summaries. | 4 (3 agree, 1 agrees in part) |
| Not compared | Statics formulas and the SEMS geometry. | 4 |

### Values that were wrong and have been replaced (Dec 29 2026, evening)

Each was read in the standard and replaced with the printed value. They remain UNVERIFIED by an engineer.

| Entry | Was | Now, as printed | Source | Effect |
|---|---|---|---|---|
| `asce7-cn`, 37.5° row, wind 180°, case B | CNW 2.5, CNL 1.2 | CNW 2.7, CNL 1.1 | ASCE 7-16 Figure 27.3-4, p. 279 | Changes downward pressure for tilts between 30° and 45° |
| `asce7-cn`, tilt below 7.5° | Interpolated between 0° and 7.5° | The 0° row is used | Figure 27.3-4, Note 3 | Changes every design with tilt under 7.5° |
| `asce7-saffir`, gust over land | Cat 3: 122-143, Cat 4: 144-171, Cat 5: 172+ | 122-142, 143-172, above 173 | ASCE 7-16 Commentary Table C26.5-2, p. 736 | Storm floors: Category 3 = 142 (was 143), 4 = 172 (was 171), 5 = 173 (was 172) |
| `asce7-seismic`, minimum Cs | None | Not less than 0.044 SDS Ie and not less than 0.03 | ASCE 7-16 Section 15.4.1, Eq. 15.4-1, p. 147 | Governs only for very low SDS |
| 3 in pipe post | I = 3.52 in4, S = 2.01 in3 (no standard pipe) | Pipe 3 STD: I = 2.85, S = 1.63 | AISC Shapes Database v15.0 (Manual Table 1-14) | The pipe post is about 19 percent weaker in the check than before |

Citations corrected without a change of value: the load combinations are combinations 3, 5, 6 and 7 of
Section 2.4.1; the seismic combinations are in Section 2.4.5; the 16 psf minimum is on the area Af.

### Findings that need an engineer

1. **Post buckling is now checked; the post-top restraint is not (`aisc-ltb`).** The allowable bending
   stress is the smaller of 0.6 Fy and the lateral-torsional and flange buckling strengths of AISC 360-16
   Sections F2.2 and F3 divided by 1.67, with Cb = 1.0 and the unbraced length taken from grade to the
   pivot. It only ever lowers the stress. For W6x9 it starts to govern above about 5 ft of post height
   (8 ft: 24,300 psi instead of 30,000). The engineer must confirm how the rail frame holds the post top;
   a free cantilever tip, or a driven post fixed below grade, has a longer effective length than used.
   Eqs. F2-2 to F2-4 were not re-read in the standard. The pipe post is checked at 0.6 Fy only.
2. **Seismic R (`asce7-seismic`).** R = 1.25 was read in Table 15.4-2 (the row for structures not similar
   to buildings; it carries a 50 ft height limit in Seismic Design Categories D to F). Published
   ground-mount calculations use 1.25 or 2.0; 1.25 gives the larger force. Not applied by this file:
   Eq. 15.4-2 where S1 is 0.6 g or more, and the vertical seismic effect Ev.
3. **Bolts (`aisc-bolt`).** The hardware on the SEMS cut sheets is SAE Grade 5 and Grade 8. AISC 360-16
   Section A3.3 does not list SAE J429 bolts, and AISC advises against substituting them for A325 or A490.
   The engineer must decide how the pivot bolt is justified.
4. **Plain concrete (`aci-plain`).** The 0.60 factor was not read in ACI 318-19 itself. Section 14.5.1.7
   (thickness taken 2 in less for concrete cast against soil) and the 0.85 f'c Sm limit are not applied.
5. **Block concrete factor (`asce7-lrfd`).** The single 1.6 factor is a simplification in this file, not a
   code value. Wind alone gives 1.67. Noted on the package.
6. **Uplift safety factor (`ibc-uplift`).** The file uses 3. The published section allows 2 for wind or
   seismic uplift found by analysis and 1.5 by load test. The file is on the safe side; not changed.
7. **Snow (`asce7-snow`).** The file uses Is = 1.0 and Ce = 1.0 for every case. Table 1.5-2 gives 1.10 and
   1.20 for Risk Categories III and IV, which is higher than the file uses.
8. **Wind coefficient limits.** Figure 27.3-4 applies for h/L between 0.25 and 1.0; the file does not check it.
9. **Florida** references ASCE 7-22; its tables were not read.

### Changes made to the calculation

- The five replacements in the table above, and the post buckling check. The calculation revision is now
  `2026-12-29c`, so any earlier engineer sign-off lapses.
- Earlier: the calculation reads its factors from the register instead of repeating them in the code.

### Every constant, with its citation

| Entry | Citation | Value or rule used | Engineer status | Desk comparison | Source read, and notes |
|---|---|---|---|---|---|
| `asce7-vel` | ASCE 7-16 Eq. 26.10-1 (ASCE 7-22 Eq. 26.10-1 with Kd applied in the pressure equation) | qz = 0.00256 Kz Kzt Kd Ke V² (psf, V in mph) | **UNVERIFIED** | Reproduction of published text: agrees | ASCE/SEI 7-16, first printing, printed page 268, read in a full-text copy of the standard on archive.org (a user upload, not the publisher's site; cite the standard, not the copy). Errata were not checked. |
| `asce7-kz` | ASCE 7-16 Table 26.10-1 | Kz = 0.57 (Exposure B), 0.85 (C), 1.03 (D) for height 0 to 15 ft | **UNVERIFIED** | Reproduction of published text: agrees | ASCE/SEI 7-16, first printing, printed page 268, read in a full-text copy of the standard on archive.org (a user upload, not the publisher's site; cite the standard, not the copy). Errata were not checked. Exposure B 0.57, C 0.85, D 1.03 for 0 to 15 ft all read. The 0.70 in the Exposure B cell applies to Chapter 28 only. |
| `asce7-kd` | ASCE 7-16 Table 26.6-1 | Kd = 0.85 | **UNVERIFIED** | Reproduction of published text: agrees | ASCE/SEI 7-16, first printing, printed page 266, read in a full-text copy of the standard on archive.org (a user upload, not the publisher's site; cite the standard, not the copy). Errata were not checked. The table has no row for ground-mounted solar or free roofs. Buildings, main wind force resisting system = 0.85, and every other row that could be argued (freestanding walls and signs, open frames) is also 0.85. |
| `asce7-g` | ASCE 7-16 Section 26.11.1 | G = 0.85 | **UNVERIFIED** | Reproduction of published text: agrees | ASCE/SEI 7-16, first printing, printed page 269, read in a full-text copy of the standard on archive.org (a user upload, not the publisher's site; cite the standard, not the copy). Errata were not checked. |
| `asce7-cn` | ASCE 7-16 Figure 27.3-4 (monoslope free roof, clear wind flow) with Eq. 27.3-2, p = qh G CN | CNW on the windward half and CNL on the leeward half of the surface; load cases A and B; wind direction 0° and 180°. Positive acts toward the top surface. Linear interpolation between 7.5° and 45°; below 7.5° the 0° coefficients are used (Note 3). The figure applies for 0.25 ≤ h/L ≤ 1.0. | **UNVERIFIED** | Reproduction of published text: agrees | ASCE/SEI 7-16, first printing, printed page 279, read in a full-text copy of the standard on archive.org (a user upload, not the publisher's site; cite the standard, not the copy). Errata were not checked. The page image of Figure 27.3-4 was also read. All seven rows read. One value in this file was WRONG and has been corrected: 37.5 degrees, wind 180 degrees, case B was CNW 2.5, CNL 1.2 and is 2.7, 1.1 as printed. The rule for angles below 7.5 degrees (use the 0 degree row) is now applied. The limit 0.25 to 1.0 on h/L is not checked by this file. |
| `asce7-minwind` | ASCE 7-16 Section 27.1.5 | Design wind force for open buildings not less than 16 psf multiplied by the area Af (Section 26.3: the area normal to the wind direction or projected on a plane normal to it) | **UNVERIFIED** | Reproduction of published text: agrees | ASCE/SEI 7-16, first printing, printed page 273 and 247, read in a full-text copy of the standard on archive.org (a user upload, not the publisher's site; cite the standard, not the copy). Errata were not checked. Section 29.7 gives the same minimum for other structures. |
| `asce7-snow` | ASCE 7-16 Eq. 7.3-1 and Section 7.4 | pf = 0.7 Ce Ct Is pg, with Ce = 1.0, Ct = 1.2 (unheated, open), Is = 1.0, Cs = 1.0 (no slope reduction taken) | **UNVERIFIED** | Reproduction of published text: agrees | ASCE/SEI 7-16, first printing, printed page 51 and 58, read in a full-text copy of the standard on archive.org (a user upload, not the publisher's site; cite the standard, not the copy). Errata were not checked. Table 1.5-2 gives Is = 0.80 for Risk Category I, 1.10 for III and 1.20 for IV; this file uses 1.0 for every risk category. Table 7.3-1 gives Ce from 0.7 to 1.2 by exposure; this file uses 1.0. |
| `asce7-combos` | ASCE 7-16 Section 2.4.1, combinations 3, 5, 6 and 7 (allowable stress design) | D + S (3);  D + 0.6W (5);  D + 0.75(0.6W) + 0.75S (6, live load zero);  0.6D + 0.6W (7) | **UNVERIFIED** | Reproduction of published text: agrees | ASCE/SEI 7-16, first printing, printed page 8, read in a full-text copy of the standard on archive.org (a user upload, not the publisher's site; cite the standard, not the copy). Errata were not checked. Combination 6 in the standard also carries 0.75L; live load is zero here. Seismic combinations are in Section 2.4.5. |
| `asce7-saffir` | ASCE 7-16 Commentary Table C26.5-2 | Category 1: 81 to 105 mph; 2: 106 to 121; 3: 122 to 142; 4: 143 to 172; 5: above 173. The commentary gives these as a guide only. Sustained 1-minute speeds over water: 74, 96, 111, 130 and 157 mph thresholds (NOAA Saffir-Simpson scale). | **UNVERIFIED** | Reproduction of published text: agrees | ASCE/SEI 7-16, first printing, printed page 736 (Commentary Table C26.5-2), read in a full-text copy of the standard on archive.org (a user upload, not the publisher's site; cite the standard, not the copy). Errata were not checked. Sustained speeds: NOAA National Hurricane Center, nhc.noaa.gov/aboutsshws.php. This file had 122 to 143, 144 to 171 and 172 and above, which is not the ASCE 7-16 table. Corrected to 122 to 142, 143 to 172 and above 173 as printed. The Florida code references ASCE 7-22, whose table was not read. |
| `ibc-lateral` | IBC 2021 Section 1807.3.2.1, Eq. 18-1 (nonconstrained) | d = 0.5A{1 + [1 + (4.36h/A)]^½},  A = 2.34P / (S1 b);  S1 = lateral bearing at one-third the embedment, d limited to 12 ft for S1 | **UNVERIFIED** | Reproduction of published text: agrees | UpCodes reproduction of IBC 2021 as adopted without amendments by Wyoming, Section 1807.3.2.1 and Equation 18-1 |
| `ibc-soil` | IBC 2021 Table 1806.2 | Vertical / lateral (psf per ft of depth): sandy gravel or gravel (GW, GP) 3,000 / 200; sand, silty or clayey sand, silty or clayey gravel (SW, SP, SM, SC, GM, GC) 2,000 / 150; clay, sandy or silty clay, silt (CL, ML, MH, CH) 1,500 / 100 | **UNVERIFIED** | Reproduction of published text: agrees | UpCodes reproduction of IBC 2021 as adopted without amendments by Wyoming, Table 1806.2 Section 1806.3.3, not used here, allows the lateral value to rise with depth up to 15 times the tabular value. |
| `ibc-pole2x` | IBC 2021 Section 1806.3.4 | Lateral bearing may be taken as twice the tabulated value for isolated poles that are not adversely affected by ½ in of movement at the ground surface | **UNVERIFIED** | Reproduction of published text: agrees | UpCodes reproduction of IBC 2021 as adopted without amendments by Wyoming, Section 1806.3.4 |
| `ibc-uplift` | IBC 2021 Section 1810.3.3.1.5 | Allowable uplift = ultimate uplift resistance divided by a safety factor of 3 | **UNVERIFIED** | Reproduction of published text: agrees | UpCodes reproduction of IBC 2021 as adopted without amendments by Wyoming, Section 1810.3.3.1.5 The exception allows 2 for wind or seismic uplift found by analysis; this file keeps 3. |
| `ibc-sliding` | IBC 2021 Table 1806.2 (lateral sliding resistance) | Coefficient of friction: 0.35 for sandy gravel and gravel; 0.25 for sand, silty sand, clayey sand, silty gravel and clayey gravel. Clay and silt use a cohesion value instead. | **UNVERIFIED** | Reproduction of published text: agrees | UpCodes reproduction of IBC 2021 as adopted without amendments by Wyoming, Table 1806.2 and Section 1806.3.2 |
| `stab-0.6d` | ASCE 7-16 Section 2.4.1, combination 0.6D + 0.6W (IBC 2021 Section 1605) | Uplift, sliding and overturning are checked with only 0.6 of the dead load resisting 0.6 of the wind. A further safety factor can be applied on top. | **UNVERIFIED** | Secondary sources only: agrees | UpCodes reproduction of IBC 2021 as adopted without amendments by Wyoming, Section 1605.1.1 for stability; New York City Building Code 2022 Section 1605.3.1 for the combination |
| `mech-bearing` | Statics of a rigid footing on soil (linear pressure) | e = M/P. If e ≤ L/6: q = P/(L B) × (1 + 6e/L). If e > L/6: q = 2P / (3 B (L/2 − e)). The block overturns when e reaches L/2. | **UNVERIFIED** | Not compared | — |
| `ibc-frost` | IBC 2021 Section 1809.5 | Foundations extend below the frost line of the locality | **UNVERIFIED** | Reproduction of published text: agrees | UpCodes reproduction of IBC 2021 as adopted without amendments by Wyoming, Section 1809.5 The section also allows ASCE 32 construction or bearing on solid rock. |
| `aisc-flex` | AISC 360-16 Section F2 (allowable stress design, Ω = 1.67) | Allowable bending stress taken as 0.6 Fy on the elastic section modulus (equal to Fy Sx / 1.67) | **UNVERIFIED** | Reproduction of published text: agrees | ANSI/AISC 360-16, July 7, 2016 printing, copy of the AISC PDF hosted by the University of Maryland, Sections F1 and F2, pages 16.1-46 to 16.1-48 Omega = 1.67 and Mn = Fy Zx agree. Sections F2.2 and F3 limit the strength further and are not applied in this file. |
| `aisc-ltb` | AISC 360-16 Section F2.2 (Eqs. F2-2 to F2-6), Section F3.2 (Eq. F3-1), Table B4.1b case 10, Section F1 (Cb) | Lp = 1.76 ry √(E/Fy). Lr = 1.95 rts (E / 0.7Fy) √(Jc/(Sx ho) + √((Jc/(Sx ho))² + 6.76 (0.7Fy/E)²)), c = 1. Between Lp and Lr: Mn = Cb [Mp − (Mp − 0.7 Fy Sx)(Lb − Lp)/(Lr − Lp)]. Beyond Lr: Mn = Fcr Sx with Fcr = Cb π² E / (Lb/rts)² × √(1 + 0.078 (Jc/(Sx ho)) (Lb/rts)²). Flange not compact (bf/2tf above 0.38 √(E/Fy)): Mn = Mp − (Mp − 0.7 Fy Sx)(λ − λp)/(λr − λp), λr = 1.0 √(E/Fy). Cb = 1.0. E = 29,000 ksi. Allowable = Mn / 1.67, and never more than 0.6 Fy Sx. | **UNVERIFIED** | Reproduction of published text: agrees in part | ANSI/AISC 360-16, July 7, 2016 (the AISC PDF, read from a web archive snapshot of aisc.org), Sections F2 and F3 and Table B4.1b Eqs. F2-5, F2-6 and F3-1 and the limits 0.38 and 1.0 times root E/Fy were read. Eqs. F2-2 to F2-4 were NOT re-read: they are written here as the AI knows them. This file gives Lp = 3.20 ft and Lr = 9.75 ft for W6x9, the same as a separate desk calculation; the Manual tables for these lengths were not found. |
| `aisc-shapes` | AISC Steel Construction Manual, 15th ed., Table 1-1 | Depth, flange width, Sx, Zx, Sy, Ix, ry, rts, J, ho, bf/2tf and weight of W6x9, W6x12, W6x15, W8x18; ASTM A992, Fy = 50 ksi | **UNVERIFIED** | Reproduction of published text: agrees | AISC Shapes Database v15.0 (the AISC spreadsheet, read from a web archive snapshot of aisc.org); ANSI/AISC 360-16 user note to Section F3 and Table B4.1b d, bf, Ix, Sx and Sy of the four W shapes agree. The 3 in pipe was WRONG in this file (I = 3.52, S = 2.01, which is no standard pipe and about 23 percent above Pipe 3 STD) and has been corrected to Pipe 3 STD: I = 2.85, S = 1.63. W6x9 and W6x15 are listed with flanges that are not compact at 50 ksi. The printed Manual tables were not read. |
| `mech-beam` | Statics of a simply supported beam under uniform load | M = w L² / 8, with w the load per foot of rail and L the span between its supports. Bending stress = M / S. | **UNVERIFIED** | Not compared | — |
| `aisc-bolt` | AISC 360-16 Table J3.2 and Section J3.6 (allowable stress design, Ω = 2.00) | Allowable shear per shear plane = Fnv Ab / Ω. Nominal shear stress Fnv, threads in the shear plane: A307 27 ksi; Group A (A325) 54 ksi; Group B (A490) 68 ksi. | **UNVERIFIED** | Reproduction of published text: agrees | ANSI/AISC 360-16, July 7, 2016 printing, copy of the AISC PDF hosted by the University of Maryland, Table J3.2, page 16.1-129, and Section J3.6, page 16.1-131 |
| `aci-plain` | ACI 318-19 Section 14.5.2.1 and Table 21.2.1 (structural plain concrete) | φMn = φ × 5 λ √f′c × Sm, with φ = 0.60, λ = 1.0 for normal-weight concrete and Sm the elastic section modulus. | **UNVERIFIED** | Reproduction of published text: agrees in part | ACI 318M-19 (SI edition) excerpt, Section 14.5.2.1; the inch-pound form of the equation was read only on a secondary site The equation agrees. The 0.60 factor of Table 21.2.1 was NOT read in the standard. The 0.85 f′c Sm limit and Section 14.5.1.7 (thickness 2 in less for concrete cast against soil) are not applied by this file. |
| `aci-minsteel` | ACI 318-19 Section 24.4.3.2 | Area of deformed bars not less than 0.0018 × gross concrete area, each direction. | **UNVERIFIED** | Secondary sources only: agrees | American Concrete Institute presentation on ACI 318-19 ("318-19: Ratio not less than 0.0018"); StructurePoint summary of changes quoting Section 24.4.3.2 In 318-19 this is a sentence in Section 24.4.3.2, not a table. |
| `astm-bars` | ASTM A615, nominal bar areas; ACI 318-19 Section 24.4.3.3 for the 18 in spacing limit | Bar area: #4 = 0.20 sq in, #5 = 0.31 sq in, #6 = 0.44 sq in. Bars spaced not more than 18 in apart. | **UNVERIFIED** | Secondary sources only: agrees | Engineering ToolBox bar table; ideCAD design guide for the 18 in spacing The values agree. ASTM A615 and the ACI section number were not read. |
| `asce7-lrfd` | ASCE 7-16 Section 2.3.1 (strength design) | Soil pressure from the allowable-stress combinations is multiplied by 1.6 to reach strength level (a single factor). | **UNVERIFIED** | Secondary sources only: agrees in part | Strength and allowable-stress combinations as reproduced in the New York City Building Code 2022 Sections 1605.2 and 1605.3.1 The combinations give 1.0W against 0.6W, a ratio of 1.67. The single factor of 1.6 is a simplification made in this file, not a code value. |
| `asce7-seismic` | ASCE 7-16 Section 12.8.1.1 (Eq. 12.8-2), Section 15.4.1 (Eq. 15.4-1), Table 15.4-2, Table 1.5-2, Section 2.4.5 | V = Cs W with Cs = SDS Ie / R, not less than 0.044 SDS Ie and not less than 0.03. Nonbuilding structure not similar to buildings, all other self-supporting structures: R = 1.25. Importance factor Ie = 1.00 (Risk Category I and II), 1.25 (III), 1.50 (IV). Allowable stress design uses 0.7 E. | **UNVERIFIED** | Reproduction of published text: agrees in part | ASCE/SEI 7-16, first printing, printed page 5, 9, 101, 147 and 148, read in a full-text copy of the standard on archive.org (a user upload, not the publisher's site; cite the standard, not the copy). Errata were not checked. R = 1.25, the importance factors, Eq. 12.8-2, the minimum of Eq. 15.4-1 with the 0.03 floor, and 0.7 Eh agree as read; the minimum was missing from this file and has been added. Not applied: Eq. 15.4-2 for S1 of 0.6 g or more, the vertical effect Ev, and the 50 ft height limit of the row. |
| `mech-cantilever` | Statics of a cantilever | Deflection = P h³ / (3 E I) + M h² / (2 E I), post taken as fixed at grade, E = 29,000 ksi for steel. | **UNVERIFIED** | Reproduction of published text: agrees | ANSI/AISC 360-16, July 7, 2016 printing, copy of the AISC PDF hosted by the University of Maryland, Symbols, page 16.1-xxvii (E = 29,000 ksi) The deflection formula is statics and was not compared. |
| `mech-brace` | Statics of the brace triangle | Brace force = moment about the pivot / perpendicular distance from the pivot to the brace. The brace (45 in) meets the post and the frame at equal distances from the pivot. | **UNVERIFIED** | Not compared | — |
| `code-editions` | Adopted building codes and the ASCE 7 edition each references | IBC 2018 and IBC 2021 reference ASCE 7-16. IBC 2024 references ASCE 7-22. Florida Building Code 8th Edition (2023) references ASCE 7-22. Puerto Rico Building Code 2018 is based on IBC 2018 and references ASCE 7-16. | **UNVERIFIED** | Reproduction of published text: agrees | UpCodes reproductions of Chapter 35 of IBC 2018 and 2021 (Wyoming adoption), IBC 2024 (GSA), the Florida Building Code 8th Edition (2023) and the Puerto Rico Building Code 2018 IBC 2021 references ASCE 7-16 with Supplement 1; IBC 2018 and the Puerto Rico code reference ASCE 7-16. |
| `sems-geom` | SEMS Avans cut sheets (main rail, journal, pole hardware, strut kit) | Post spacing = main rail length + 6 in. Table = 2 modules up the slope, pivot at the table centre. | Verified (cut-sheet bolt lengths) | Not compared | — |

## 2. Plan set

**Now in the set:** G-1 Cover, G-2 General notes, G-3 Design data, S-1 Array plan, S-2 Foundation plan and
stake-out (continued sheets for large arrays), S-3 Section and foundation checks, S-4 Details, S-5 Bill of
materials, **C-1 (and C-2) Calculation summary and code value trace**, then the step-by-step calculation.

**Added in this work:**

- The summary and trace sheet. Left: every check with demand, capacity, use, result and the numbered
  references it rests on. Right: every code value used, its citation, the value taken, whether an engineer
  has checked it, what it was compared with, and the calculation steps that use it.
- Every calculation step carries its reference number, so any number on the set can be followed to a citation.
- Every sheet's title block now says PRELIMINARY, NOT FOR CONSTRUCTION OR PERMIT, HUMAN ENGINEER REVIEW REQUIRED.
- The printed package has the same summary, the comparison for each reference, and a longer "not checked" list.
- The set's own quality checks (no overlapping or cut-off text, no bad numbers) pass on the new sheets.

**Not permit-ready, and why:**

- 36 of 37 code values are unverified by an engineer.
- The structural checks listed under "not checked" are not done: post buckling (F2.2, F3), torsion, bolt
  bearing and tear-out, welds, module clamps, corrosion, frost heave, the foundation for loads along the
  row, wind at a skew to the row, and ASCE 7-22 Section 29.4.5. (Combined axial load and bending was on this
  list until Dec 30 2026, and rupture of the post at its bolt holes until Dec 31 2026; both are now checked, see
  sections 23 and 24.)
- Rail, pivot bolt and brace are judged only when their data is entered.
- Sheet S-4 (details) was redrawn on Dec 29 2026. It now carries five details (foundation section; post top, pivot
  and brace with the journal, brace and brace mount drawn to their cut-sheet sizes; post in its foundation, plan;
  row end and shared post, plan; the parts along the pivot bolt at a shared post and at a row-end post), a
  connection schedule C1 to C4 with part numbers, bolt sizes and grades as printed on the SEMS cut sheets in
  `site/docs`, the foundation schedule, design reactions, member checks, concrete quantities, and six detail notes.
  Checked by rendering the sheet for all four foundation types and looking at it, and by a test.
- Sheet S-1 (array plan) gained, on Dec 29 2026, a legend, six plan notes, a section mark A tied to S-3 and a detail
  mark tied to S-4. It states what a permit site plan needs and this sheet does not have: property lines, setbacks,
  easements, access, existing structures, underground utilities, grading and drainage. Those cannot be generated
  from the configurator's inputs; the engineer or surveyor adds them.
- Sheet S-5 (bill of materials) was redrawn on Dec 29 2026: item numbers, material and finish as printed on the
  SEMS cut sheets, net quantity, waste, order quantity, weight, where each quantity comes from (cut sheet, layout
  or assumed), the detail where each part is shown, the basis of the count, and foundation materials by the
  contractor (concrete volume, block reinforcing). Checked by rendering and by a test. Not on it: material for the
  mid rail, side rail and side rail hardware (their cut sheets were not read: "See cut sheet"); weights for kits
  and clamps (not published); five lines have no published part number.
- What S-4 still does not have, stated on the sheet: no check of bolt bearing or tear-out, the journal, the brace
  mount and its bolts, welds or torsion ("Not checked here"); tightening torque (not on the cut sheets); the height
  of the pivot bolt above the post top and the brace pin positions are nominal; post anchorage into a ballast block
  is "by the engineer".
- Found while reading the cut sheets: the W6x9 post cut sheet says mill finish, while general note G-2 called for
  hot-dip galvanizing; and the kits are zinc coated, not ASTM A153 galvanized or stainless. G-2 now states what the
  cut sheets say and leaves the corrosion protection to the engineer. SEMS should confirm the intended post finish.
- A permit set needs an engineer of record's seal.

## 3. Hand-off with Solar Mason

| | |
|---|---|
| Schema | `handoff/sems-solarmason.schema.json` (version 2.2.0, owned by SEMS) |
| Spec | `handoff/README.md` |
| Export | Configurator button "Send to Solar Mason for electrical" (last control on the page), or `node handoff/sems-handoff-cli.js export <project.json> -o <package.json>` |
| Import | Configurator button "Open a hand-off package", or `node handoff/sems-handoff-cli.js import <package.json>` |
| Checks | Against the schema on export and on import. An invalid package is refused with each problem and its place in the file; nothing is written or loaded. |
| Samples | `handoff/samples/` (SEMS structural package, Solar Mason electrical-first package, project inputs) |

**Round-trip result: clean.** The sample project was exported, read back and exported again with **0
differences** (`node handoff/sems-handoff-cli.js roundtrip handoff/samples/sems-structural.sample.json`).
The tests repeat this for five foundation and post variants, through text, with an issue history and with
an electrical design riding along: 0 differences each.

**Limits:**

- The Solar Mason side does not exist in this repo. The electrical-first sample was written here to the
  schema; no real Solar Mason export has been read.
- The electrical slot is carried, never checked.
- The version 1 design file is no longer written; reading one is refused with a clear message.

## 4. Unified back end, scope and pricing (direction of Dec 29 2026)

| | |
|---|---|
| Record | `docs/UNIFIED-BACKEND.md`: who does what, vocabulary table, ID scheme, units, price rules, EPC roadmap, known gaps. |
| IDs | `<prefix>_<26-character ULID>`. `project.id` is written in every package and kept through the round trip. Prefixes for BOM, vendor, purchase order, permit and inspection are reserved. |
| Schema 2.1.0 | Adds `project.id`, a `pricing` pointer, and reserved `procurement` and `construction` slots that SEMS carries back unchanged. A 2.0 package still opens. Round trip still clean. |
| SEMS is structural only | Checked: the site has no electrical calculation or feature (an earlier commit removed them). The only electrical content is the design Solar Mason sends, which SEMS carries and never judges. |
| Hand-off control | Last card on the configurator page, button "Send to Solar Mason for electrical". It checks and saves the package, then opens Solar Mason. |
| Prices | One schedule from two sources. The admin page and price service: SEMS manufactured parts only. Modules and other equipment: `site/data/equipment-prices.json`, changed through GitHub, with a place to plug in a live feed. |

**Not finished, and why:**

- **The button opens the Solar Mason design studio** (`https://solarmason.com/calculators/design-studio/`, approved by
  Noel Dec 29 2026) in a new tab after saving the package. The design studio does not yet pick the package up by
  itself: its receiving side is specified in `handoff/README.md` but not built, and the hand-over has never run
  against the real page. Until then the user loads the saved file there.
- **Not clicked through in a browser.** Same limit as before; the code is covered by tests against a stand-in page.
- **The module price will read "on request" once this is published**, until a number is put in
  `site/data/equipment-prices.json`. A module price set on the admin page is no longer used.
- **The price service must be redeployed** (`worker/deploy.sh`) for it to refuse equipment prices. Not done: nothing live was touched.
- **Solar Mason does not read either price source yet.** "The same number in both apps" holds only once it does.
- **Labour, overhead, contingency and foundation rates** on the rough cost card stay on the admin page (decided by Noel Dec 29 2026).
- **Vocabulary gaps** (`geometry` should be `array`, `members` should be `racking`, and others) are listed in the document and left for schema 3.0, because renaming breaks readers.

## 5. Site-wide prices, USA-made filter, guidance feed (direction of Dec 29 2026, evening)

| | |
|---|---|
| Prices site-wide | Every SEMS page that shows a price reads the one schedule. A hardcoded $0.95 per watt fallback in the configurator was removed. `SEMSPrices.current()` gives the schedule as one document for Solar Mason to match. Admin page: manufactured parts and the cost card rates only. |
| USA-made filter | Red, white and blue "USA-made" button at the top of all 27 pages. On: anything not recorded as US-made is removed from view (module list, parts-list lines, content marked with another origin). SEMS parts are US-made and stay. |
| Origin fields | `origin: { country, usMade, basis }` in the schema (2.2.0) on the module and the racking, and in the vocabulary for all equipment. |
| Guidance feed | Home page section drawn only from `site/data/policy-feed.json` (address set in `site/js/sems-site-config.js`). No guidance text in any page. |

**Not finished, and why:**

- **No module is marked US-made, so with the filter on the module list is empty.** Where a module is made depends on
  the factory, not the brand, and nothing in this repo establishes it. SEMS has to record the maker's
  country-of-origin statement per model (`origin` on the entry in `PANELS`, `site/js/sems-engine.js`).
- **The guidance section shows nothing yet.** The feed file has no items, and the address of the feed Solar Mason
  uses is not known here. No guidance text was written, as directed.
- **"Both apps" is half done.** Everything here is the SEMS side. Solar Mason has to read the same price sources,
  the same origin fields and the same feed; nothing in this repo can make it do so.
- **Not seen in a browser.** The button, the filter and the feed section are covered by tests of their logic only.
- The cost card's default rates (used when the admin has set none) are still numbers in `site/js/sems-prices.js`.

## 6. S-2, guidance accordion, screen sizes (Dec 29 2026, late evening)

- **Sheet S-2** now has a legend, a foundation schedule (F1, F2, counts, size), setting-out notes that say
  the sheet gives no bearings, elevations or benchmark, and references to section A on S-3 and details 1, 3,
  4 and 5 on S-4. Checked by rendering the pier and ballast samples.
- **Guidance feed** is an accordion: every item closed on load, one open at a time, the first five listed
  with a "Show all" button. Still drawn only from the feed file, which is still empty, so the section is
  still hidden on the live data.
- **Screen sizes, measured.** All 27 pages were loaded in headless Chromium at 360×740, 740×360, 768×1024,
  1024×768 and 1440×900: no page scrolls sideways, no script errors, the USA-made button is on screen on
  every page, every page has a viewport tag. The accordion was clicked at each size with a seven-item test
  feed. **Not covered:** Safari and real phones, pages after interaction (for example the configurator with
  a large layout loaded), and a visual review of every page; only the home page and configurator were
  looked at as screenshots.

## 7. Post buckling check and G sheets (Dec 29 2026, night)

- **Post buckling** is applied (section 1, finding 1). Checked against a hand calculation in the tests and
  against an independent desk calculation of Lp and Lr for all four W shapes.
- **G-1 cover** now lists the codes and standards the calculation uses and what the engineer of record must
  add (site plan, soil confirmation, seismic site class, special inspections, review and seal).
- **G-2 general notes** has a new section, "Items for the engineer of record": post-top restraint, SAE bolts
  not listed by AISC, corrosion protection, the seismic items left out, the limits of the wind figure.
- **G-3 design data** shows the post's allowable stress with what sets it and the buckling lengths, the
  seismic coefficient, and a corrected count of the desk comparisons.
- Rendered and looked at: G-1, G-2 and G-3 for all four foundation types (pier, driven post, ground screw,
  ballast). Layouts are clean. ACI 318 is now listed on G-1 only where concrete is used. The driven-post
  sample correctly prints NOT ADEQUATE (bearing 239%, post longer than stock): that is the sample's design
  result, not a drawing fault.

## 8. Calculation sheets (Dec 29 2026, night)

- **Every step is numbered** on the step-by-step sheets, so the "Steps" column of the trace table on C-1
  now points at something a reviewer can find.
- **Notes and warnings are printed in full**, numbered N1, N2…, followed by a numbered list of what the
  calculation does not check (X1…). Before, they were cut off with "more in the calculation package".
- The nearly empty last sheet is gone: the sample set is 12 sheets instead of 13.
- **C-1 design basis** adds risk category, tilt, low edge, soil values, frost depth and the calculation
  revision. A stale note saying buckling is not applied was corrected.
- Tested for all four foundation types (every warning present, nothing cut, unique sheet numbers).
  Rendered and looked at: C-1 to C-4 for all four foundation types (pier, driven post, ground screw,
  ballast). Two defects found on the driven-post set and fixed: "NOT ADEQUATE" overran its column on C-1,
  and a failing foundation raised no note. It now prints a note naming what is overstressed.
- Step numbers run in the order shown, 1 to the end with no gaps, and each topic keeps its steps together.
  The trace table on C-1 and the hand-off package carry the same numbers. Tested for all four foundation types.

## 9. S-3 section sheet (Dec 29 2026, night)

- Added to the drawing: FINISHED GRADE label, PV MODULES ON AVANS FRAME label, and H and V letters on the
  red force arrows.
- Added a SECTION NOTES table (five notes): where the section is cut and row-end posts, what the arrows
  are with their values, cross-references to S-2, S-4 and C-1, level grade assumption, wind cases used.
- The post table heading now states the unbraced length and that buckling is included.
- Rendered and looked at for all four foundation types.
- Row-to-row view: the "clear" dimension text moves to one side when the dashed sun line would cross it.
  Looked at on the pier sample only (the view is the same for every foundation type).
- Not changed: no engineering value. The sheet stays PRELIMINARY.

## 10. S-1 array plan (Dec 29 2026, night)

- Added to the drawing: ROW 1, ROW 2 … labels, HIGH EDGE and LOW EDGE (SOUTH) labels, and a dimension
  for the table depth on the last row.
- Added an ARRAY SUMMARY table: modules, sections and rows, posts, tilt and low edge, table depth,
  module extents out to out, footprint, foundation, post.
- Added a plan note that north is as assumed by the layout and is not a surveyed bearing.
- The row schedule column now reads "Avans sections by model, west to east".
- Rendered and looked at for the pier and ballast samples (the plan is the same for the other two).
- Still for the engineer or surveyor: property lines, setbacks, access and the other site information
  listed in plan note 4. No engineering value changed. The sheet stays PRELIMINARY.

## 11. S-5 bill of materials (Dec 29 2026, night)

- A stock post shorter than the length S-3 needs is now flagged in red on the post line and in the
  foundation table. When this was written the sample pier (24 in) needed 15.9 ft of post against a 15 ft
  stock post; the sample now uses a 30 in pier and passes (section 15). The driven post needs 24.7 ft.
- New table SETTLE BEFORE ORDERING lists every open line: short post, part number not published,
  assumed quantity, and a foundation that is NOT ADEQUATE on S-3.
- Bonding clips, grounding lugs and wire clips are marked "accessory; electrical design by others".
  They are still in the parts list. Whether a structural-only set should list them at all is Noel's call.
- Notes reworded: note 1 points at the new table; a note says what the weight column covers.
- Rendered and looked at for all four foundation types. On the ground screw sheet the foundation row
  read "13 × 2,585 lb uplift"; it now reads "Each foundation must resist …".
- Not checked on this sheet: for ballast and ground screw the 15 ft stock post is not compared with the
  length needed, because the calculation gives no post length for those two types. No engineering value changed. The sheet stays PRELIMINARY.

## 12. S-2 foundation plan, second pass (Dec 29 2026, night)

- The origin of the stake-out coordinates is marked on the plan with a cross and "ORIGIN 0, 0".
- Post marks are drawn over the squaring diagonal, so the dashed line no longer runs through them.
- The legend now matches what is drawn: no pier outline for a driven post or ground screw.
- Foundation schedule: F2 says it carries half the load of F1; a foundation that fails on S-3 adds a
  red row "NOT ADEQUATE on S-3. Resolve before setting out" (the driven post sample shows it).
- Rendered and looked at for all four foundation types. On the ground screw sheet the foundation text
  gave bare loads; it now reads "Ground screw rated for …". For a driven post or ground screw the margin
  note says "Post positions only; the foundation is not drawn" instead of "drawn to scale".
- Still for the surveyor: bearings, elevations and a benchmark (note 5). No engineering value changed.
  The sheet stays PRELIMINARY.

## 13. S-3 and S-4 viewed for all four foundation types (Dec 29 2026, night)

- Rendered and looked at: S-3 and S-4 for pier, driven post, ground screw and ballast.
- Fixed on S-4: the foundation schedule gave bare loads for a ground screw (now "Ground screw rated
  for …"); a foundation that fails on S-3 was not flagged (now a red row, shown by the driven post
  sample); the "24 in dia" text on detail 1 ran across its dimension ticks (now beside the dimension).
- Fixed on S-3: the post label started inside the pier outline (now beside it).
- After the fixes, re-rendered and looked at: pier S-3 and S-4, and the ground screw schedule on S-4.
  The driven post S-4 was then rendered again and the red row looked at: it prints as intended.

## 14. G-1 to G-3 viewed for all four foundation types (Dec 29 2026, night)

- Rendered and looked at: G-1, G-2 and G-3 for pier, driven post, ground screw and ballast.
- Fixed on G-1: the cover gave no sign that a design had failed. The SYSTEM table now has an "Open
  items found" row: foundation NOT ADEQUATE, stock post TOO SHORT, post overstressed, or "None by the
  checks made". The pier sample shows the short post; the driven post sample shows both.
- Fixed on G-1, G-2, G-3: a ground screw was described by bare loads; it now reads "Each must resist …".
- Fixed on G-2: the foundation note says when the foundation as entered is NOT ADEQUATE.
- Fixed on G-3: the sheet had no heading; it now has DESIGN DATA like the other sheets.
- After the fixes, looked at again: the G-1 SYSTEM table for pier, driven post and ground screw. The
  G-3 heading was then looked at on the ballast sheet: it prints as intended. The G-2 foundation note was
  then looked at for ground screw and driven post: both read as intended.

## 15. Sample project no longer has a short stock post (Dec 29 2026, night)

- The sample pier was the default 24 in × 11.5 ft, which needs 15.9 ft of post; the stock post is 15 ft.
- The sample now enters a 30 in pier (`"pierDiameter": "30"` in `handoff/samples/sample-project.inputs.json`).
  The calculation sizes it at 30 in × 8 ft and needs 12.4 ft of post. This is the fix the tool's own
  checker proposed. No constant and no calculation was changed. Lateral is at 98%, so it passes narrowly.
- To make that possible, a foundation size entered on the form (pier diameter and depth, block length,
  width, height) now reaches the calculation when a project is exported from the command line or
  imported electrical-first. Before, those paths always used the 24 in default. Blank still means default.
- `handoff/samples/sems-structural.sample.json` regenerated. Round trip clean. The checker reports
  "Ready to issue for engineer review" with no stops. Output is still PRELIMINARY.
- Looked at after the change: G-1, S-3, S-4 and S-5 for the sample. All four read correctly.
- The driven-post variant of the sample still fails (uplift, bearing, post length). That is unchanged.

## 16. Custom module prints without a catalogue part number (Dec 29 2026, night)

- A module not in the catalogue (custom, or an unknown id) was given the make and part number of the
  first catalogue entry (Canadian Solar CS6R-430MS) on the parts list and on the quote. It now prints
  with no make and no part number.
- S-5 line 1 for the sample reads: part number "—", remark "S-1; custom module, model not named".
  Modules are by others, so the line is not counted in SETTLE BEFORE ORDERING (still 5 for the sample).
- A catalogue module still prints its model number (tested).
- Looked at: the top rows of S-5 for the sample. The quote page was changed the same way but not opened
  in a browser.

## 17. SEMS logo on every sheet (Dec 29 2026, night)

- The title block of every SEMS sheet now carries the SEMS logo instead of the name in type. The logo is
  `site/js/sems-logo.js`, made from `public/images/sems-logo.jpg`, so a sheet carries it wherever it is
  opened or printed. If the file is not loaded the name is printed in type as before.
- `site/configurator.html` loads `sems-logo.js` before `sems-sheets.js` (sheets script version 10).
- The SEMS logo and the Solar Mason logo are different marks. SEMS sheets use only the SEMS logo; a test
  fails if a SEMS sheet carries the Solar Mason mark. The Solar Mason plan set got its own logo in its
  own folder (`~/Projects/solarmason-planset-visuals`, branch `planset-visuals`), outside this repository.
- Looked at: the title block of G-1 for the pier sample. Other sheets share the same title block code.
  The page itself was not opened in a browser after the change.

## 18. Standalone 3D view for use on another page (Dec 30 2026)

Noel's directive: every ground-mount project in the Solar Mason design studio is assumed to use SEMS racking and shows the
SEMS 3D engine in its main view. This section is the SEMS half.

- New `site/js/sems-view3d.js` (`SEMSView3D`). It draws the parts list from `SEMSModel3D.build` with three.js inside any
  element. The geometry is the SEMS engine's own; this file only draws it.
  - `loadEngine(base)` loads `sems-engine.js`, `sems-structural.js` and `sems-model3d.js` in a hidden frame of their own,
    because they declare page-level names (`PANELS`, `RAIL_SPECS` …) that a host page may already use.
  - `rowModel(eng, spec)` builds one row of frames from module size, tilt, clearance, section types and the structural input.
  - `create(element, { THREE })` gives a view with `set(blocks)`, `view('top' | '3d')`, `fit`, `resize`, `snapshot`, `dispose`.
    A block has its own place on the site (inches east and south) and its own compass direction; modules can be switched off.
  - `place(origin, point)` and `yaw(azimuth)` do the site arithmetic.
  - `view.inset({ left })` centres the array in the part of the element the host page does not cover (a tools panel).
- New over the configurator's own view: several blocks, azimuth, placement, a north-up top view, updating in place.
- **Not carried over** from the configurator's view: the sun by date and hour, the sun path, the sky, the grid, snapshots to
  the quote. The sun here is one fixed light from the south.
- **The configurator still uses its own inline view.** Nothing in `site/configurator.html` was changed. Moving it onto this
  file, so there is one renderer, is the next step and has not been done.
- The view prints "PRELIMINARY … human engineer review required" in its note line; a host can add to the note, not remove it.
- `tests/view3d.test.js` (4 tests): turn direction, site placement, a row model equal to the engine's own plan and parts,
  a row with no structural input. `tests/view3d-harness.html` is a developer check page (not under `site/`).
- Looked at in a headless browser: two rows with posts, rails, braces and pier foundations, one facing 200° with two
  modules off; the top view; a tap on a module showing its card. A host page name `PANELS` did not clash.

## Still open from before

- 6 dependency audit findings remain (Next.js, PostCSS inside it, glob and minimatch). They need Next.js 16,
  a breaking change, and are in the root Next.js app, which is not deployed.
- `npm run lint` stops at an interactive setup prompt: the repo has no ESLint config.
- `README.md` still describes the Next.js app as the site. Left alone because `mission-readme` edits it.

## 19. 3D view: a site photo on the ground (Dec 30 2026)

For the Solar Mason design studio, which shows the SEMS 3D view for every ground mount (section 18).

- **Added** to `site/js/sems-view3d.js`: `view.ground(...)` lays a north-up picture of the site flat on the ground, the lawn stays
  around it, and `view.ground(null)` takes it away. `SEMSView3D.webMapTile(lat, extentM)` gives the zoom and the ground size of a
  square web-map picture that covers a site. `state().ground` says `photo` or `lawn`.
- **SEMS fetches nothing.** The host page supplies the picture (the design studio uses the map service it already uses).
- **Limits, stated in the view's note:** flat only (the engine has no terrain, so a sloping site is drawn level), and the photo is
  not survey-accurate. The PRELIMINARY / human engineer review line is unchanged.
- **Not changed:** the configurator and its own 3D view; any structural constant.
- **Checked:** `node --test tests/` 116 of 116 pass (one new test for the picture sizing). Drawing the photo is checked in the
  design studio's browser test, at desktop and phone size, and looked at from above against the map.

## 20. 3D view: the host can say where the sun stands (Dec 30 2026)

- **Added** to `site/js/sems-view3d.js`: `view.sun({ azimuthDeg, elevationDeg })` lights the scene and casts the shadows from that
  direction; below the horizon the scene goes dark; `view.sun(null)` gives the standing afternoon light back. `state().sun` and
  `state().light` report it.
- **SEMS works out no sun position, no shade and no energy.** That is the host's business (the Solar Mason design studio does it
  for its shade report). SEMS stays structural only.
- **Not changed:** the configurator and its own 3D view; any structural constant; the PRELIMINARY note.
- **Checked:** `node --test tests/` 116 of 116 pass. The light direction and the shadows are checked in the design studio's
  browser test (due south at solar noon, south-east at 9:00, dark at night) and looked at.

## 21. Inverter catalog for modelling consistency, and the equipment price rule (Dec 30 2026, Addendum 4)

- **Catalog in the repo:** `data/ppnl-approved-inverters.json`, the PPL Electric Utilities Approved Smart Inverter List:
  362 list rows, 268 models, 21 manufacturers, 41 datasheet families, each family with a unified ID (`inv_` + ULID) shared
  with Solar Mason. It is the seed file as transferred, unchanged.
- **SEMS stays structural only.** The catalog is data so that a modelled inverter is the same entity in SEMS, in Solar
  Mason and in the hand-off. New `site/js/sems-inverters.js` checks the catalog, finds a family by ID or exact model name
  (no near matches), and makes price rows from it. No SEMS page loads it; the engine, the structural check and the sheets
  do not use it; a test holds that.
- **Prices of bought-in equipment** come from the shared file `site/data/equipment-prices.json` (now version 1.1.0, with
  the rule written in it): cost x 1.22 in 2026, x 1.10 for each year after. 32 inverter rows were added, made from the
  catalog's recorded costs (28 families; two have several priced models). 13 families have no public price and have no
  row. Module prices are still not set (null), as before.
- **The exception holds:** SEMS manufactured parts (Avans racking) are priced on the admin page only. The equipment rule
  and file cannot price them, the admin page lists no equipment, and the price service now also refuses an inverter price
  (repo change only: the deployed price service was not touched).
- **Tests:** `tests/inverters.test.js`, 8 tests: catalog load and counts, ID integrity, a damaged catalog refused with each
  fault named, same entity by ID or model, price rows equal to the catalog by the rule, the yearly escalation, the pricing
  exception, structural only. `node --test tests/`: 124 of 124 pass.
- **To know:**
  - The price shown follows the calendar year: on Jan 1 2027 every row that states a cost goes up 10 %. Nothing in SEMS
    shows an inverter price today, so nothing visible changes here; Solar Mason will see it if it reads prices this way.
  - A price is for the representative model named in its row, not for every model of the family.
  - Three rows differ by one cent from the figure worked in the catalog (its costs are stored rounded); the file holds
    the rule's figure.
  - The costs are public listings recorded on Dec 29 2026 by the catalog's authors. They were not re-checked here.
  - The hand-off schema was not changed: an inverter item may carry `id` already (extra fields are allowed), but nothing
    yet requires it or checks it against the catalog on import.
  - The catalog is at `data/`, outside the published `site/` folder, so a browser cannot fetch it from the SEMS site.

## 22. Hand-off checks an inverter's ID against the catalog (Dec 30 2026)

- **What it does:** when a hand-off package is read or written, each inverter in `electrical.equipment.inverters[]` is
  compared with the inverter catalog. A package whose inverter `id` and `model` are two different inverters in the
  catalog is refused, with the place and both names. This is a check of identity only; SEMS still checks nothing
  electrical and an inverter never changes the structural project.
- **Refused:** an ID of one family with a model of another; a catalog model under an ID the catalog does not have; an
  `id` that is not `inv_` and a ULID (by the schema).
- **Opens with a note:** an ID and model the catalog does not have (carried as written); a catalog model with no ID
  (the note names the ID Solar Mason should write); an inverter not in the catalog and without an ID.
- **Nothing is filled in.** The electrical part belongs to Solar Mason and is written back exactly as found.
- **Schema 2.3.0:** optional `id` on an inverter item. Older packages (2.0 to 2.2) still open.
- **In the browser:** the configurator loads `site/data/inverter-index.json`, a 22 KB identity copy of the catalog (IDs,
  families, model names; no prices, no ratings), the first time a package is opened. If it cannot be had the package
  still opens and says the check was not made. The full catalog is still not served. Checked in a real browser page:
  a conflicting package was refused and the form kept its values; a matching one opened with the note.
- **Command line:** `import` and `validate` run the same check.
- **Tests:** 6 more in `tests/inverters.test.js` (14 there). `node --test tests/`: 130 of 130 pass.
- **To know:**
  - The catalog is one utility's list (PPL). An inverter outside it opens with a note and is not refused, so a project
    in another territory is not blocked.
  - The identity copy is a second file: after the catalog changes, run `node handoff/build-inverter-index.js`. A test
    fails until then.
  - Solar Mason does not write the ID yet. Until it does, every package from it opens with a "no ID" note.
  - Section 21's last two "to know" points are now closed by this section.

## 23. Post checked for axial load and bending together (Dec 30 2026)

One item is off the "not checked" list of the plan set: the post is now checked for axial load and bending acting
together. **The result is PRELIMINARY like every other check: the three code entries it rests on are UNVERIFIED by an
engineer, and human engineer review is required.**

- **What is checked:** AISC 360-16 Section H1.1 (Eqs. H1-1a and H1-1b) for compression with bending and H1.2 for tension
  with bending. Axial strength is Section E3 flexural buckling about the weaker axis with K = 2.1 (base fixed, top free
  to sway), length from grade to the pivot; tension is yielding of the gross section (D2). Moments under compression are
  raised by the second-order amplifier B2 of Appendix 8 (alpha = 1.6, RM = 0.85).
- **Loads that act together:** every wind case is taken in three combinations (D + 0.6W, D + 0.75(0.6W) + 0.75S,
  0.6D + 0.6W) with its own vertical load and moment, plus D + S, plus three combinations along the row. The worst
  across the row and the worst along the row are both printed.
- **Sample project:** W6x9 at 92 % (bending alone 91 %); governing combination D + 0.6W, wind case B at 180 degrees:
  3,708 lb compression with 11,533 lb-ft. K L / r = 132. The design still passes.
- **Where it shows:** 12 new steps on the calculation sheets (group "Post, axial load with bending"), a line in the
  check summary on C-1, G-3 design data, S-3 post table (now the larger of bending and this check), S-4 member checks,
  the configurator's structural panel and post buttons, the printed package and the hand-off summary. A design does not
  pass while this check fails, and the page's suggested lighter or heavier post follows it.
- **Slender posts:** a warning is printed when K L / r is above 200 (the limit Section E2 prefers). With a W6x9 that is
  about 7.2 ft from grade to pivot.
- **Code entries added (all UNVERIFIED):** `aisc-comp`, `aisc-h1`, `aisc-shapes-axial` (area and rx of the four W
  shapes and the pipe). No existing constant was changed.
- **Desk comparison (not an engineer's check):** every equation and number was read in AISC 360-16 (July 2016 first
  printing, web archive copy of the AISC PDF) and the AISC Shapes Database v15.0, and agrees. The June 2019 revised
  printing was not read.
- **Tests:** 3 new, with hand calculations of E3, H1-1a, H1-1b, tension and B2. `node --test tests/`: 133 of 133 pass.
  Viewed: sheets C-5 and G-3 rendered for the sample, and the structural panel in a real browser page.
- **To know:**
  - Treating one cantilever post as its own "story" for B2 is this tool's reading of Appendix 8, for the engineer to
    confirm. Its effect in the sample is 1.6 % across the row and 11 % along the row.
  - Wind across the row and force along the row are separate cases and are not added. Wind at a skew is now on the
    "not checked" list, with rupture at the bolt holes.
  - For a driven post the length should run to the point of fixity below grade; the check uses grade, as the bending
    check already did.
  - The calculation now runs to six sheets (C-1 to C-6); C-6 holds only the last two "not checked" rows and the closing
    statement. The set is 14 sheets.
  - The calculation revision is now 2026-12-30a, so any engineer sign-off recorded against the old revision lapses.
  - Still on the "not checked" list: post-top restraint, torsion, bolt bearing and tear-out, welds, module clamps,
    corrosion, frost heave, the foundation for loads along the row, ASCE 7-22 Section 29.4.5.

## 24. S-3 and S-4 viewed after the axial check; post checked at its bolt holes (Dec 31 2026)

**S-3 and S-4, viewed.** Both sheets were rendered and looked at after the change of section 23.

- **Found and fixed on S-3:** the title of the post table ran past the right edge of the table ("... buckling
  included)" was cut off). The title is shorter now and fits.
- **S-4:** nothing wrong. The member checks table holds the new rows and nothing overlaps.

**Post: rupture at the bolt holes.** One more item is off the "not checked" list. The result is PRELIMINARY like every
other check, and human engineer review is required.

- **Hole pattern, ASSUMED.** The SEMS cut sheets (W-Beam, Journal, Diagonal Brace Mount) draw the holes but give no
  hole diameter and no position on the post. The check takes ½ in bolts in standard 9/16 in holes: two on a
  cross-section in the web at the journal, two in one flange at the brace mount, the lowest of them half a mount base
  below the point where the brace meets the post. A note on the calculation sheet says so and asks for the shop
  drawing of the post.
- **Journal holes (web):** tension rupture, AISC 360-16 D2(b) and D3. Net area with the hole taken 1/16 in wider
  (B4.3b). The shear lag factor U is taken at its lower bound, web area over gross area. The pull is an upper bound:
  the pivot force under uplift plus the whole brace force.
- **Brace mount holes (flange):** tension with bending, Eq. H4-1, with the flange rupture limit of F13.1 on the
  moment. The moment is the one at the holes (moment at grade less shear times height), for every load combination
  across the row. Compression in the post is not taken to relieve the flange.
- **Sample project:** W6x9 reads 32 % at the journal holes and 83 % at the brace mount holes (0.6D + 0.6W, wind case
  B 0°). The design still passes; the post table on S-3 is unchanged because axial load with bending (92 %) governs.
- **Where it shows:** 15 new steps on the calculation sheets (group "Post, bolt holes"), two lines in the check
  summary, G-3, S-3 (post table), S-4 (member checks), the configurator panel and the hand-off summary. A design does
  not pass while this check fails. The checks list on the page counts it too.
- **The 3 in pipe** is not a stock SEMS post and has no published hole pattern: its holes are not checked, and the
  package says so.
- **Code entries added (all UNVERIFIED):** `aisc-rupture`, `sems-holes`, `aisc-shapes-holes` (web and flange
  thickness, Fu). No existing constant was changed.
- **Desk comparison (not an engineer's check):** D2, D3, B4.3b, Table J3.3, F13.1 and H4 were read in AISC 360-16
  (July 2016 first printing; Eqs. F13-1 and H4-1 on the page images) and agree. tw and tf agree with the AISC Shapes
  Database v15.0. **Fu = 65 ksi for A992 was not read in a source document.** The June 2019 revised printing was not
  read.
- **Tests:** 2 new, with a hand calculation. `node --test tests/`: 135 of 135 pass.
- **Viewed after the change:** S-3, G-3, C-5 and C-6 for the concrete pier; S-4 for the driven post; S-3 for the
  ballast block and the ground screw; C-1 for the concrete pier. C-6 is no longer nearly empty. Not viewed: the
  configurator panel in a browser.
- **To know:**
  - U at its lower bound, U = 1 at the brace mount, and no relief from compression are this tool's choices, for the
    engineer to confirm.
  - Still not checked: block shear, bearing and tear-out at the bolts; bending of the post at the journal holes in its
    web; and the rest of the list (post-top restraint, torsion, welds, module clamps, corrosion, frost heave, the
    foundation for loads along the row, wind at a skew, ASCE 7-22 Section 29.4.5).
  - The calculation revision is now 2026-12-31a, so any engineer sign-off recorded against an older revision lapses.
  - Detail 2 on S-4 draws the journal's six holes; the kit has four bolts. The check does not depend on which four
    are used, because it counts two holes on a cross-section.
