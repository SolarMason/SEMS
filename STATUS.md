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
| 1. Structural constants | Compared with sources and recorded. **0 newly verified, 29 of 30 still UNVERIFIED.** See below. |
| 2. Plan-set generator | New calculation summary and code value trace sheet; notices strengthened. See below for what is still missing for a permit set. |
| 3. Hand-off with Solar Mason | Schema, spec, export, import, checks and round trip done. Round trip clean. |
| Details sheet S-4 | Redrawn Dec 29 2026: five details, connection schedule from the cut sheets, detail notes. See section 2. |
| Unified back end (addendum 1) | Recorded in `docs/UNIFIED-BACKEND.md`; schema 2.1.0 carries the unified project ID and reserves procurement and construction. See section 4. |
| Scope and pricing (addendum 2) | Hand-off control moved to the bottom of the page as "Send to Solar Mason for electrical"; prices split into manufactured parts and equipment. See section 4. |
| Tests | 94 of 94 pass (`node --test tests/`). |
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
- **Still UNVERIFIED: 29 of 30.** Every package stays PRELIMINARY.

### What was actually read

None of the three standards could be read from its publisher. ASCE 7-16 and ACI 318-19 are paywalled;
codes.iccsafe.org and aisc.org refused automated reading.

| Level | Meaning | Entries |
|---|---|---|
| Reproduction of the published text | The full text was read from a third-party copy: IBC 2021 on UpCodes (Wyoming adoption, no amendments); AISC 360-16 from a university-hosted copy of the AISC PDF (July 2016 printing). | 10 (9 agree, 1 agrees in part) |
| Secondary sources only | Stamped calculation packages by other engineers, other building codes that repeat the rule, technical articles, producer tables. | 16 (10 agree, 5 agree in part, 1 differs) |
| Not compared | Statics formulas and the SEMS geometry. | 4 |

### Findings that need an engineer

1. **Hurricane category table differs (`asce7-saffir`).** One secondary source gives gusts over land of
   122-142 / 143-172 / above 173 mph for Categories 3 / 4 / 5. The file has 122-143 / 144-171 / 172 and
   above. The storm floors for Categories 3, 4 and 5 may be 1 mph off. **Not changed**: one secondary source
   is not enough to replace a value. A warning now prints whenever a storm category is used.
2. **Wind coefficients partly unresolved (`asce7-cn`).** Rows 0, 15 and 30 degrees agree with stamped
   calculation packages. At 35 degrees two packages show values that do not match interpolation of this
   table's 37.5 degree row for wind from 180 degrees. Rows 7.5 and 45 degrees were not found anywhere.
3. **Post bending check is incomplete (`aisc-flex`).** 0.6 Fy on Sx matches Section F2.1 with the 1.67
   safety factor. Sections F2.2 (lateral-torsional buckling) and F3 (flange local buckling) are not applied.
   AISC lists W6x9 and W6x15 as having flanges that are not compact at 50 ksi. Now stated on the package
   and in "not checked".
4. **The 3 in pipe post is not a real section.** Its properties (Sx 2.01 in3, Ix 3.52 in4) with 7.58 lb/ft
   do not match a standard-weight 3 in pipe, whose published properties are lower. **Not changed** (the
   intended product is not known). A warning now prints whenever it is selected.
5. **Block concrete factor (`asce7-lrfd`).** The single 1.6 factor is a simplification in this file, not a
   code value. Wind alone gives 1.67. Now noted on the package.
6. **Seismic R = 1.25 (`asce7-seismic`)** was not found in any source read.
7. **Uplift safety factor (`ibc-uplift`).** The file uses 3. The published section allows 2 for wind or
   seismic uplift found by analysis. The file is on the safe side; not changed.

### Changes made to the calculation

- The calculation now reads its factors from the register instead of repeating them in the code: the
  velocity pressure constant, the snow factors, the load combination factors, the constants of IBC
  Equation 18-1, and the 0.6 Fy fraction. **No value changed.** 540 designs were compared before and after:
  identical apart from last-digit rounding.
- No constant was replaced.

### Every constant, with its citation

| Entry | Citation | Value or rule used | Engineer status | Desk comparison | Source read, and notes |
|---|---|---|---|---|---|
| `asce7-vel` | ASCE 7-16 Eq. 26.10-1 (ASCE 7-22 Eq. 26.10-1 with Kd applied in the pressure equation) | qz = 0.00256 Kz Kzt Kd Ke V² (psf, V in mph) | **UNVERIFIED** | Secondary sources only: agrees | ASCE Northeast Texas Branch slides "Changes in Wind Design with ASCE 7-16", p. 18; SkyCiv technical note on ASCE 7-16 solar panel wind load |
| `asce7-kz` | ASCE 7-16 Table 26.10-1 | Kz = 0.57 (Exposure B), 0.85 (C), 1.03 (D) for height 0 to 15 ft | **UNVERIFIED** | Secondary sources only: agrees in part | Stamped ground-mount calculation packages (Vector Structural Engineering for SunModo; Taylor & Syfan for K2) quote 0.57 for Exposure B and 0.85 for C. Exposure D = 1.03 was not found quoted anywhere; it matches the Kz formula with the Exposure D constants. |
| `asce7-kd` | ASCE 7-16 Table 26.6-1 | Kd = 0.85 | **UNVERIFIED** | Secondary sources only: agrees | SkyCiv technical notes and stamped ground-mount calculation packages citing Table 26.6-1. Confirmed as the value for main wind force resisting systems. The table row for this type of structure was not read. |
| `asce7-g` | ASCE 7-16 Section 26.11.1 | G = 0.85 | **UNVERIFIED** | Secondary sources only: agrees | SkyCiv technical notes citing Section 26.11.1 |
| `asce7-cn` | ASCE 7-16 Figure 27.3-4 (monoslope free roof, clear wind flow) with Eq. 27.3-2, p = qh G CN | CNW on the windward half and CNL on the leeward half of the surface; load cases A and B; wind direction 0° and 180°. Positive acts toward the top s... | **UNVERIFIED** | Secondary sources only: agrees in part | Stamped ground-mount calculation packages (Vector Structural Engineering for SunModo, tilts 5 to 35 degrees; Taylor & Syfan for K2) and a SkyCiv technical note, all citing Figure 27.3-4. Rows 0, 15 and 30 degrees agree. 22.5 degrees agrees by interpolation at 20 degrees. At 35 degrees two packages show wind 180 degrees, case B, CNW = 2.7 and case A, CNL = 2.1, where this table interpolates to 2.53 and 2.17: the 37.5 degree row for wind 180 degrees is UNRESOLVED. Rows 7.5 and 45 degrees were not found in any source. |
| `asce7-minwind` | ASCE 7-16 Section 27.1.5 | Not less than 16 psf on the area projected normal to the wind | **UNVERIFIED** | Secondary sources only: agrees | New York City Building Code 2022 Section 1609.1.3, which gives the same rule in its own words; stamped calculation packages apply a 16 psf minimum. The wording of ASCE 7-16 Section 27.1.5 itself was not read. |
| `asce7-snow` | ASCE 7-16 Eq. 7.3-1 and Section 7.4 | pf = 0.7 Ce Ct Is pg, with Ce = 1.0, Ct = 1.2 (unheated, open), Is = 1.0, Cs = 1.0 (no slope reduction taken) | **UNVERIFIED** | Secondary sources only: agrees | Stamped ground-mount calculation packages citing Eq. 7.3-1 and Table 7.3-2 (Ct = 1.2); STRUCTURE magazine on thermal factors. The packages use Is = 0.8 for Risk Category I; this file uses 1.0 for every risk category. |
| `asce7-combos` | ASCE 7-16 Section 2.4.1 (allowable stress design) | D + S;  D + 0.6W;  D + 0.75(0.6W) + 0.75S;  0.6D + 0.6W | **UNVERIFIED** | Secondary sources only: agrees | New York City Building Code 2022 Section 1605.3.1 (same combinations with added terms); load combinations in a stamped calculation package. The wording of ASCE 7-16 Section 2.4.1 itself was not read. |
| `asce7-saffir` | ASCE 7-16 Commentary Table C26.5-2 | Category 1: 81 to 105 mph; 2: 106 to 121; 3: 122 to 143; 4: 144 to 171; 5: 172 and above. Sustained 1-minute speeds over water: 74, 96, 111, 130 an... | **UNVERIFIED** | Secondary sources only: **DIFFERS** | Pan American Health Organization, "Design Wind Speed Maps for the Caribbean", which reproduces the table and attributes it to ASCE 7-16. That source gives gusts over land of 122 to 142 mph for Category 3, 143 to 172 for Category 4 and above 173 for Category 5. This file has 122 to 143, 144 to 171 and 172 and above. UNRESOLVED: one secondary source; the published table was not read. The storm floors for Categories 3, 4 and 5 may be 1 mph off. |
| `ibc-lateral` | IBC 2021 Section 1807.3.2.1, Eq. 18-1 (nonconstrained) | d = 0.5A{1 + [1 + (4.36h/A)]^½},  A = 2.34P / (S1 b);  S1 = lateral bearing at one-third the embedment, d limited to 12 ft for S1 | **UNVERIFIED** | Reproduction of published text: agrees | UpCodes reproduction of IBC 2021 as adopted without amendments by Wyoming, Section 1807.3.2.1 and Equation 18-1 |
| `ibc-soil` | IBC 2021 Table 1806.2 | Vertical / lateral (psf per ft of depth): sandy gravel or gravel (GW, GP) 3,000 / 200; sand, silty or clayey sand, silty or clayey gravel (SW, SP, ... | **UNVERIFIED** | Reproduction of published text: agrees | UpCodes reproduction of IBC 2021 as adopted without amendments by Wyoming, Table 1806.2. Section 1806.3.3, not used here, allows the lateral value to rise with depth up to 15 times the tabular value. |
| `ibc-pole2x` | IBC 2021 Section 1806.3.4 | Lateral bearing may be taken as twice the tabulated value for isolated poles that are not adversely affected by ½ in of movement at the ground surface | **UNVERIFIED** | Reproduction of published text: agrees | UpCodes reproduction of IBC 2021 as adopted without amendments by Wyoming, Section 1806.3.4 |
| `ibc-uplift` | IBC 2021 Section 1810.3.3.1.5 | Allowable uplift = ultimate uplift resistance divided by a safety factor of 3 | **UNVERIFIED** | Reproduction of published text: agrees | UpCodes reproduction of IBC 2021 as adopted without amendments by Wyoming, Section 1810.3.3.1.5. The exception allows 2 for wind or seismic uplift found by analysis; this file keeps 3. |
| `ibc-sliding` | IBC 2021 Table 1806.2 (lateral sliding resistance) | Coefficient of friction: 0.35 for sandy gravel and gravel; 0.25 for sand, silty sand, clayey sand, silty gravel and clayey gravel. Clay and silt us... | **UNVERIFIED** | Reproduction of published text: agrees | UpCodes reproduction of IBC 2021 as adopted without amendments by Wyoming, Table 1806.2 and Section 1806.3.2 |
| `stab-0.6d` | ASCE 7-16 Section 2.4.1, combination 0.6D + 0.6W (IBC 2021 Section 1605) | Uplift, sliding and overturning are checked with only 0.6 of the dead load resisting 0.6 of the wind. A further safety factor can be applied on top. | **UNVERIFIED** | Secondary sources only: agrees | UpCodes reproduction of IBC 2021 as adopted without amendments by Wyoming, Section 1605.1.1 for stability; New York City Building Code 2022 Section 1605.3.1 for the combination |
| `mech-bearing` | Statics of a rigid footing on soil (linear pressure) | e = M/P. If e ≤ L/6: q = P/(L B) × (1 + 6e/L). If e > L/6: q = 2P / (3 B (L/2 − e)). The block overturns when e reaches L/2. | **UNVERIFIED** | Not compared | — |
| `ibc-frost` | IBC 2021 Section 1809.5 | Foundations extend below the frost line of the locality | **UNVERIFIED** | Reproduction of published text: agrees | UpCodes reproduction of IBC 2021 as adopted without amendments by Wyoming, Section 1809.5. The section also allows ASCE 32 construction or bearing on solid rock. |
| `aisc-flex` | AISC 360-16 Section F2 (allowable stress design, Ω = 1.67) | Allowable bending stress taken as 0.6 Fy on the elastic section modulus (equal to Fy Sx / 1.67) | **UNVERIFIED** | Reproduction of published text: agrees | ANSI/AISC 360-16, July 7, 2016 printing, copy of the AISC PDF hosted by the University of Maryland, Sections F1 and F2, pages 16.1-46 to 16.1-48. Omega = 1.67 and Mn = Fy Zx agree. Sections F2.2 and F3 limit the strength further and are not applied in this file. |
| `aisc-shapes` | AISC Steel Construction Manual, 15th ed., Table 1-1 | Depth, flange width, elastic section modulus Sx and weight of W6x9, W6x12, W6x15, W8x18; ASTM A992, Fy = 50 ksi | **UNVERIFIED** | Secondary sources only: agrees | Gerdau Product Handbook V1.2, p. 19; Steel Dynamics Product Catalog, pp. 6-7. d, bf, Ix, Sx and Sy of the four W shapes agree. The AISC Shapes Database was not read. The 3 in pipe was not compared and does not match a standard-weight pipe. |
| `mech-beam` | Statics of a simply supported beam under uniform load | M = w L² / 8, with w the load per foot of rail and L the span between its supports. Bending stress = M / S. | **UNVERIFIED** | Not compared | — |
| `aisc-bolt` | AISC 360-16 Table J3.2 and Section J3.6 (allowable stress design, Ω = 2.00) | Allowable shear per shear plane = Fnv Ab / Ω. Nominal shear stress Fnv, threads in the shear plane: A307 27 ksi; Group A (A325) 54 ksi; Group B (A4... | **UNVERIFIED** | Reproduction of published text: agrees | ANSI/AISC 360-16, July 7, 2016 printing, copy of the AISC PDF hosted by the University of Maryland, Table J3.2, page 16.1-129, and Section J3.6, page 16.1-131 |
| `aci-plain` | ACI 318-19 Section 14.5.2.1 and Table 21.2.1 (structural plain concrete) | φMn = φ × 5 λ √f′c × Sm, with φ = 0.60, λ = 1.0 for normal-weight concrete and Sm the elastic section modulus. | **UNVERIFIED** | Secondary sources only: agrees in part | STRUCTURE magazine, citing ACI 318-14 Equation 14.5.2.1a. The 5 times root f'c strength and the 0.6 factor agree under the 318-14 numbering. ACI 318-19 itself was not read. |
| `aci-minsteel` | ACI 318-19 Section 24.4.3.2 | Area of deformed bars not less than 0.0018 × gross concrete area, each direction. | **UNVERIFIED** | Secondary sources only: agrees | ideCAD design guide citing ACI 318-19 Section 24.4.3.2 |
| `astm-bars` | ASTM A615, nominal bar areas; ACI 318-19 Section 24.4.3.3 for the 18 in spacing limit | Bar area: #4 = 0.20 sq in, #5 = 0.31 sq in, #6 = 0.44 sq in. Bars spaced not more than 18 in apart. | **UNVERIFIED** | Secondary sources only: agrees | Engineering ToolBox bar table; ideCAD design guide for the 18 in spacing. The values agree. ASTM A615 and the ACI section number were not read. |
| `asce7-lrfd` | ASCE 7-16 Section 2.3.1 (strength design) | Soil pressure from the allowable-stress combinations is multiplied by 1.6 to reach strength level (a single factor). | **UNVERIFIED** | Secondary sources only: agrees in part | Strength and allowable-stress combinations as reproduced in the New York City Building Code 2022 Sections 1605.2 and 1605.3.1. The combinations give 1.0W against 0.6W, a ratio of 1.67. The single factor of 1.6 is a simplification made in this file, not a code value. |
| `asce7-seismic` | ASCE 7-16 Sections 12.8.1.1 and 15.4, Table 15.4-2, Table 1.5-2 | V = Cs W with Cs = SDS Ie / R. Nonbuilding structure not similar to buildings, all other self-supporting structures: R = 1.25. Importance factor Ie... | **UNVERIFIED** | Secondary sources only: agrees in part | ideCAD design guide for Table 1.5-2; San Jose State University course notes for the base shear; New York City Building Code 2022 for 0.7E. The importance factors and 0.7E agree. R = 1.25 from Table 15.4-2 was NOT FOUND in any source read. |
| `mech-cantilever` | Statics of a cantilever | Deflection = P h³ / (3 E I) + M h² / (2 E I), post taken as fixed at grade, E = 29,000 ksi for steel. | **UNVERIFIED** | Reproduction of published text: agrees | ANSI/AISC 360-16, July 7, 2016 printing, copy of the AISC PDF hosted by the University of Maryland, Symbols, page 16.1-xxvii (E = 29,000 ksi). The deflection formula is statics and was not compared. |
| `mech-brace` | Statics of the brace triangle | Brace force = moment about the pivot / perpendicular distance from the pivot to the brace. The brace (45 in) meets the post and the frame at equal ... | **UNVERIFIED** | Not compared | — |
| `code-editions` | Adopted building codes and the ASCE 7 edition each references | IBC 2018 and IBC 2021 reference ASCE 7-16. IBC 2024 references ASCE 7-22. Florida Building Code 8th Edition (2023) references ASCE 7-22. Puerto Ric... | **UNVERIFIED** | Reproduction of published text: agrees in part | UpCodes reproductions of Chapter 35 of IBC 2018, 2021 and 2024 and of the Florida Building Code 8th Edition (2023). IBC 2021 references ASCE 7-16 with Supplement 1. The Puerto Rico Building Code 2018 was not compared. |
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

- 29 of 30 code values are unverified by an engineer.
- The structural checks listed under "not checked" are not done: post buckling (F2.2, F3), torsion, bolt
  bearing and tear-out, welds, module clamps, corrosion, frost heave, the foundation for loads along the
  row, combined axial load and bending, and ASCE 7-22 Section 29.4.5.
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

## Still open from before

- 6 dependency audit findings remain (Next.js, PostCSS inside it, glob and minimatch). They need Next.js 16,
  a breaking change, and are in the root Next.js app, which is not deployed.
- `npm run lint` stops at an interactive setup prompt: the repo has no ESLint config.
- `README.md` still describes the Next.js app as the site. Left alone because `mission-readme` edits it.
