# Changelog

## Post: rupture at the bolt holes

- New check of the post at its bolt holes (AISC 360-16 D2(b), D3, F13.1, H4): tension rupture at the journal holes in the web, tension with bending at the brace mount holes in the flange. The hole pattern is ASSUMED from the SEMS cut sheets, which give no hole diameter or position, and the calculation says so. A design does not pass while it fails.
- Three code entries added, all UNVERIFIED by an engineer. No existing constant changed. Output stays PRELIMINARY.
- S-3: the post table title no longer runs past the table edge.

## Post: axial load with bending

- New check of the post under axial load and bending together (AISC 360-16 H1.1, H1.2, E3, D2, Appendix 8 B2), for every load combination with the loads that act together. On the calculation sheets, the check summary, G-3, S-3, S-4, the configurator and the hand-off summary. A design does not pass while it fails.
- Three code entries added, all UNVERIFIED by an engineer. No existing constant changed. Output stays PRELIMINARY.

## Hand-off: an inverter's ID is checked against the catalog

- Schema 2.3.0: optional unified inverter `id` on `electrical.equipment.inverters[]`.
- Reading or writing a package refuses one whose inverter ID and model name are two different inverters in the catalog; inverters the catalog cannot place open with a note. Identity only: SEMS stays structural only.
- `site/data/inverter-index.json`: the identity copy of the catalog the configurator loads (`node handoff/build-inverter-index.js`).

## Inverter catalog and the equipment price rule

- The PPL Electric Utilities approved smart inverter list is in the repo as a catalog with unified inverter IDs shared with Solar Mason (268 models, 41 families). SEMS stays structural only; the catalog is for modelling consistency and the hand-off.
- Bought-in equipment is priced from the shared equipment price file by one rule: cost x 1.22 in 2026, x 1.10 each year after. 32 inverter price rows added. SEMS manufactured parts stay priced on the admin page only.

## 3D view: sun direction from the host

- `sems-view3d.js`: `view.sun({ azimuthDeg, elevationDeg })` sets the light and the shadows; `view.sun(null)` restores the standing light. The host works out where the sun is; SEMS computes no sun position, shade or energy.

## 3D view: site photo on the ground

- `sems-view3d.js`: `view.ground({ image, widthIn, depthIn, xIn, zIn, credit })` lays a north-up picture of the site flat on the ground, with the lawn around it; `view.ground(null)` takes it away. `SEMSView3D.webMapTile(lat, extentM)` gives the zoom and ground size of a square web-map picture. The host fetches the picture; SEMS fetches nothing. Flat only, and the note says the photo is not survey-accurate. The configurator's own view is unchanged.

## Standalone 3D view

- `site/js/sems-view3d.js`: the SEMS 3D picture for use on another page, with several blocks, azimuth, placement and a top view.

## SEMS logo on the sheets

- Every sheet's title block carries the SEMS logo (`site/js/sems-logo.js`).

## Custom module

- A custom module no longer borrows a catalogue make and part number on the parts list or the quote.

## Sample project passes with a stock post

- Sample pier set to 30 in (sized at 30 in × 8 ft, 12.4 ft of post); foundation sizes on the form now reach the calculation on command-line export and electrical-first import.

## S-2 foundation plan, second pass

- Origin marked; post marks drawn over the diagonal; legend matches the foundation type; failing foundation flagged.

## S-5 bill of materials

- A stock post that is too short is flagged; open lines are listed in a settle-before-ordering table; accessory lines marked.

## S-1 array plan

- Row labels, high and low edge labels, table depth dimension, array summary table, north note.

## S-3 section sheet

- Section notes, labelled force arrows, grade and module labels; post table states the unbraced length.

## Calculation sheets

- Steps are numbered; notes, warnings and unchecked items are printed in full; the empty last sheet is gone.

## G sheets

- **G-1**: codes and standards used, and what the engineer of record must add.
- **G-2**: items for the engineer of record. **G-3**: post allowable stress and buckling lengths, seismic coefficient.

## Post buckling check

- The post is now checked for lateral-torsional and flange buckling (AISC 360-16 F2.2, F3). The allowable
  stress can only go down from 0.6 Fy. Shown step by step in the calculation. UNVERIFIED like every other value.

## Sheet S-2, guidance accordion

- **Sheet S-2**: legend, foundation schedule, setting-out notes, references to S-3 and S-4.
- **Guidance section** is an accordion, closed until clicked, one item open at a time.
- All pages checked at phone, tablet and desktop sizes in both orientations: no sideways scrolling.

## Code values compared with the standards; five corrected

- Read in ASCE 7-16: wind coefficient 37.5° row corrected (2.7 / 1.1), the 0° row is used below 7.5° tilt,
  hurricane gust table corrected (142 / 172 / 173 mph floors), minimum seismic coefficient added.
- The 3 in pipe post now carries the AISC properties of Pipe 3 STD (I 2.85, S 1.63).
- Citations corrected for load combinations and the minimum wind load. Every value stays UNVERIFIED until an
  engineer checks it; all output stays PRELIMINARY.

## Bill of materials sheet, USA-made filter, guidance feed, one price schedule

- **Sheet S-5** redrawn: material and finish from the cut sheets, net and order quantities, weight, where each
  quantity comes from, the detail where each part is shown, foundation materials by the contractor.
- **USA-made** button on every page. When on, anything not recorded as made in the United States is hidden. SEMS
  parts are US-made. No module is marked US-made until its origin is recorded.
- **Guidance section** on the home page, drawn only from a shared feed file. Hidden while the feed is empty.
- **Prices:** every page reads the one schedule; a hardcoded per-watt fallback was removed.
- Hand-off schema 2.2.0: `origin` on the module and the racking.

## Details sheet, unified vocabulary, "Send to Solar Mason for electrical", prices split

- **Details sheet S-4** redrawn: five details, a connection schedule with the part numbers, bolt sizes and
  grades printed on the SEMS cut sheets, and detail notes. Connections the set does not check say so.
  General notes now agree with the cut sheets on post finish and fastener coating.
- **Unified back end** recorded in `docs/UNIFIED-BACKEND.md`: one vocabulary and one ID scheme for SEMS and
  Solar Mason, with names and ID prefixes reserved for bills of materials, vendors, permits and inspections.
  Hand-off schema 2.1.0 carries the unified project ID.
- **SEMS is structural only.** The hand-off is now the last control on the configurator page:
  "Send to Solar Mason for electrical". The Solar Mason address is not set yet, so for now it saves the package.
- **Prices:** one schedule from two sources. The admin page prices SEMS manufactured parts only; module and
  other equipment prices are in `site/data/equipment-prices.json`, with a place for a live feed.
- No code value changed. All output stays PRELIMINARY, human engineer review required.

## Hand-off with Solar Mason, code values traced to their sources, calculation summary sheet

- **One hand-off package, both ways.** The schema is `handoff/sems-solarmason.schema.json`; the spec is
  `handoff/README.md`. "Hand-off package for Solar Mason" saves the whole structural design; "Open a hand-off
  package" reads one from Solar Mason (electrical first) or one saved here. A package is checked against the
  schema when written and when read, and one that does not match is refused with the reasons. The same from
  the command line: `node handoff/sems-handoff-cli.js export | import | validate | roundtrip`.
- The electrical design from Solar Mason travels with the project and is written back unchanged. The SEMS
  tool does not check it.
- **Code values.** Each one now records what it was compared with: a reproduction of the published text
  (IBC 2021, AISC 360-16) or secondary sources only (ASCE 7-16, ACI 318-19). A comparison never makes a
  value "verified": only an engineer's sign-off does, so every set is still PRELIMINARY. One table differs
  from a source and one is partly unresolved; both are flagged. See `STATUS.md`.
- The calculation reads its factors from the code register. No value changed.
- **New sheet C-1, calculation summary and code value trace.** Every check with its demand, capacity and
  use; every code value with its citation, status, comparison and the steps that use it. Steps carry
  reference numbers.
- Every sheet now says HUMAN ENGINEER REVIEW REQUIRED beside PRELIMINARY.
- New warnings: the 3 in pipe post (not a published section), and storm category wind speeds.
- The older design file (version 1) is replaced by the package.

## Upkeep: dependency security fixes and a check of the published site

- Dependency audit went from 17 findings (2 critical) to 6 (1 critical). Applied: every fix that stays inside
  the stated version ranges, and the Next.js security patch release 14.2.5 to 14.2.35 (same 14.2 line).
- Still open, on purpose: the 6 remaining findings (Next.js itself, PostCSS inside it, and glob and minimatch
  under the lint setup) need Next.js 16 and eslint-config-next 16, a breaking change. None of them is in the
  published site, which is the plain `site/` folder; they are in the Next.js app at the repo root, which is
  not deployed.
- New test `tests/site.test.js` reads all 27 pages of the published site: every internal link, script,
  stylesheet, picture and cut sheet must exist, links to a place on a page must find it, every script must
  parse, every page must have a title and a language. It runs with the other tests on every push.
- No change to the configurator, the structural calculation or any code value. Output stays PRELIMINARY.

## Step-by-step guide, quality checks before a set goes out, issues and PDF

- A guide at the top of the configurator shows five steps (Project, Layout, Site, Foundation, Plan set), what
  to do next, and a button that takes you there. Steps that are simply not filled in yet are shown calmly; red
  is kept for something that fails a check.
- One-click fixes. When the foundation is too small, the post too light, the stock post too short or the
  section gap wrong, the guide offers a change that has been re-run through the calculation and passes
  (re-size, heavier post, concrete pier, then ballast block, smallest change first).
- Before a set is issued the tool checks: project name and address, the layout, every structural check, stock
  post length, that the stake-out, drawings and parts list agree on post and module counts, and that no sheet
  has overlapping or cut-off text or a bad number. Notes for the engineer (default soil values, parts not
  judged, unverified code values) are listed but do not block.
- Issue a set: it gets a revision letter (A, B, ...), a date and a description, written on every sheet and on
  the cover. The description of a later issue is filled in from what changed. Any issue can be reopened. After
  a change the sheets say "Working copy: changed since Rev X". History is kept in the browser, per project name.
- Download the set as one PDF (34 x 22 in full size or 17 x 11 in half size). Text stays selectable. The PDF
  is written by `site/js/sems-pdf.js`, no library.
- "Mark up in Plan Check" opens the set in Plan Check for measuring and redlines. Plan Check now takes the
  sheet number from the title block corner.
- Optional engineer inputs (concrete, rail, bolt and brace data) are folded under "More engineer inputs".
- Print follows the chosen paper size. SVG downloads and the Solar Mason design file are under "More downloads".
- Hand-off file adds the stake-out point of every post, the adopted code, seismic, along-the-row, brace, sway,
  post reactions by type, and the issue.

## Plan set: cover, notes, foundation plan and stake-out, details, bill of materials

- The set is now G-1 Cover, G-2 General notes, G-3 Design data, S-1 Array plan, S-2 Foundation plan and
  stake-out (continued on S-2.1 ... for large arrays), S-3 Section and foundation checks, S-4 Details,
  S-5 Bill of materials, and the calculation on C-1 onward.
- Sheets are 34 x 22 in (half scale on 17 x 11), drawn at standard scales with a scale bar, with a title block
  that carries issues and revisions, scale and sheet count.
- Every post has a mark (R1-P01 ...), east and north coordinates from the south-west post, a type (row end or
  interior) and a foundation mark. A squaring diagonal is given.

## Structural: seismic, along the row, brace, sway, adopted code

- Adopted building code is chosen (IBC 2018, 2021, 2024, FBC 2023, PRBC 2018, ASCE 7-16, ASCE 7-22). The
  tables used are ASCE 7-16; when the adopted code points to ASCE 7-22 the sheets say so.
- Seismic lateral load from SDS; it governs the lateral case when larger than wind.
- Wind or seismic along the row, checked on the post's weak axis.
- Force in the diagonal brace (judged when an allowable load is entered), sway at the pivot, and reactions for
  interior and row-end posts.
- Not checked, and said so on the package: torsion, bearing and tear-out at bolts, welds, module clamps,
  corrosion allowance, frost heave, foundation for loads along the row.
- All values added here are marked unverified until an engineer records a check.

## Engineering sign-off path, and three more checks

- Admin page: an Engineering review section lists every code value the structural calculations use, with the
  reference, the wording and the numbers. A licensed engineer who has compared one with the published standard
  is recorded there by name, licence and date.
- Sheets, the calculation package and the hand-off file show each reference as checked (by whom, when) or not.
  The PRELIMINARY mark comes off only when every reference a calculation uses has been checked.
- A recorded check carries a fingerprint of what was reviewed. If the value, its wording or the calculation
  revision (`CALC_REVISION` in `sems-structural.js`) changes, the check stops counting and must be repeated.
  Raise `CALC_REVISION` whenever the calculation logic changes.
- New checks: bending in the east-west rail, shear in the pivot bolt, and the concrete block itself (bending
  without bars, and the least bar area). The rail and bolt are judged only when their data is entered (rail
  section modulus and allowable stress; bolt diameter and grade); otherwise the force they must carry is shown.
- Sheet S-3 lays its tables across both columns and keeps notes inside the footer box.
- Not checked, and said so on the package: bearing and tear-out at the bolt, bar layout in the block, wind
  along the row, torsion, deflection, corrosion and seismic.

## Quote requests arrive, and the summary carries the 3D picture

- "Request a quote" now delivers the request to SEMS: it is kept by the SEMS price service and read on the
  Admin page (semsus.com/prices) with the admin password. If the service cannot be reached, the form still
  opens the visitor's email app as before.
- Admin page: a Quote requests list (new / done), with contact details, message, system, foundation, priced
  parts list and a button that reopens the exact design. Requests can be marked done or deleted.
- Limits on the service: 60 KB per request, 6 per hour per connection, 400 kept; only the SEMS website can post.
- The printable design summary now includes the 3D picture of the array.

## 3D view shows the real structure

- The 3D picture is now built from the same design as the sheets and the parts list: main, mid, side and
  bearing rails, I-beam posts, journals, one diagonal brace and mount per post, and the foundation at the size
  the structural design gives (concrete block, pier, driven post, ground screw).
- Tap any part to see its name, part number, how many are in the design and its price when prices are set.
- New switches: show or hide the panels to see the frame, and see below ground for piers and embedment.
- Save the picture as a PNG with the camera button.
- Drawing is much lighter on large arrays (one instruction per kind of part).
- New tests check that the picture has exactly the parts the parts list counts, at their real lengths.
- Nominal in the picture: rail cross-sections, where rails sit along the slope, and the brace-to-frame point.

## 3D view: looks like the real site

- Light blue sky with clouds, grass out to the horizon with haze, and a sun with a glow. The sky warms toward
  sunset and darkens at night; the grass keeps sky light when the sun is low. Panels, posts and rails are unchanged.
- The view opens lower, so the horizon and sky are in the picture, and always fits the whole array, including
  very large ones that used to disappear in the fog.
- New on the picture: zoom in, zoom out and reset buttons, and a compass that always points north.
- Touch: one finger looks around, pinch zooms, two fingers move. Arrow keys, + and - and 0 work on a keyboard.
- Phone and tablet: header no longer wraps badly, controls are finger-sized, and a phone held sideways puts
  the picture beside the controls. Moving the view now follows the direction you are looking.
- The picture is drawn only when something changes, which is easier on a phone battery.

## Concrete blocks and piers: adjustable size and weight

- Ballast is now a designed concrete block, not just a required weight. Length, width and height are
  adjustable; an empty length finds the shortest block that passes.
- The block is checked for uplift, sliding, overturning and soil pressure under 0.6D + 0.6W, with an optional
  extra safety factor. Sliding friction comes from the soil class or can be entered.
- Concrete weight per cubic foot is adjustable and now drives both the block and the concrete pier.
- The block is drawn to size on sheet S-2 with its checks, listed on G-1 with volume and total weight, written
  line by line in the calculation package, and included in the Solar Mason design file.

## Admin price list

- New page `prices.html` (semsus.com/prices): the admin unlocks it with one password and sets a price for
  every part and for the six lines of the rough cost card. Recent changes are listed.
- The configurator reads the price list: unit price and line total in the parts list, a total, prices in the
  spreadsheet export, the copied parts list and the quote. Items with no price show "on request".
- Password only. A small price service (`worker/prices-worker.mjs`) checks the admin password and keeps the
  price list; the access-token setup is gone. See `docs/PRICES.md`. Until the service address is set in
  `site/js/sems-prices-config.js` the site shows no prices, as before.

## Structural only: electrical removed and packaged for Solar Mason

The tool now does the structure and nothing else. Electrical design, 3D modelling and the permit-ready
plan set are handed to Solar Mason.

- Removed from the configurator: inverter model, electrical service, optimizer switch, automatic inverter
  sizing, DC/AC ratio, inverter and optimizer lines in the parts list, quote and spreadsheet, the yearly
  energy card, the inverter and optimizer cost lines, and the wizard's inverter step.
- Engineering sheets are now four structural sheets (G-1, S-1, S-2, S-3). The single-line diagram sheet
  and the electrical table are gone; G-1 states the scope instead.
- Plan Check no longer checks AC rating, DC/AC ratio, string schedule or optimizer count.
- New: "Design file for Solar Mason" saves the whole structural design as one data file (layout, every
  post position, loads, foundation, post).
- New folder `handoff/solar-mason/` holds the removed electrical code, its tests and a guide. It is not
  part of the published site.

## Fixes from a full re-check · 2026-12-27

Found by an independent code review, a 4,000-design stress test and a hand re-derivation. The core structural calculation was confirmed correct; the problems were in what feeds it and what is printed.

- **Snow 0 and frost 0 are honoured.** They were silently replaced by 15 psf and 36 in.
- **Soil values above the code table are reduced to the table** unless "Geotechnical report on file" is ticked. The soil dropdown had been seeding higher values. The warning now names only the value that exceeds.
- **A hand-picked inverter keeps its own phase and voltage** on the sheets; the Electrical Service setting only steers the automatic pick.
- **Microinverters are never picked automatically** (their count follows modules, not array power).
- **Sheets:** yearly shading loss matches the Row Shading card; no row-shading table for a single row; a section gap other than 6 in is flagged on G-1; southern-hemisphere sections are titled "looking east"; cut-off warnings on S-3 say so; the scale bar no longer runs into the row-to-row title.
- **Plan Check:** reads more dimension forms (1/2", 12'-6-1/2", 12'-6½", 24.5', ±24', "TYP"), rejects impossible ones (5'-14"), says "shorter" or "longer" correctly, and finds post spacing when the gap between sections is wide.
- **Saved designs and templates** no longer inherit structural settings left over from the previous project.
- Tests: 39.

## Engineering sheets and foundation selection · 2026-12-27

- **Engineering Sheets (new card).** A five-sheet 17 x 11 in drawing set generated from the design and redrawn on every change: G-1 design data, S-1 array plan (post-to-post dimensions, post spacing, row pitch, clear gap, row schedule, post stations), S-2 section and foundation drawn to scale (tilt, clearances, pivot and top-edge heights, pier or embedment, frost line, design forces, row-to-row noon shadow, wind cases, foundation checks, pier and post options), S-3 the structural calculation step by step with references, E-1 single-line diagram with AC currents and smallest breaker sizes. Print all sheets to PDF or download each as SVG. Every sheet carries a title block, a seal box and the PRELIMINARY stamp while any code value is unverified.
- **Foundation selection by dropdown.** The structural card now chooses foundation type (concrete pier, driven post, ground screw, ballast), post section (W6x9, W6x12, W6x15, W8x18, 3 in pipe), pier diameter, depth (or "size it for me"), height of the pier above grade and concrete strength. Foundation type and post section are the same settings as in Configuration: changing either place changes both. Pier sizes and post sections that pass are listed as buttons; tapping one selects it.
- **Driven posts** are sized as a pole in the ground using the post's own section. **Ground screws and ballast** show the capacity the product must provide (and the ballast weight for uplift) instead of a size.
- Tests: 37.

## Layout fixes for phones and tablets · 2026-12-27

- **Fields no longer run off the card or sit on top of each other.** One long dropdown used to push a whole column past the right edge (phones, small tablets) and made the Site card's columns overlap on an iPad. Every form cell now shrinks to its column.
- **Floating tool buttons fold into one button** on anything narrower than 1500 px, so they stop covering figures at the right edge. The back-to-top arrow moved to the left so it no longer sits on another button.
- **Checkbox rows** show the box beside its label instead of centred above it.
- **Phone parts list:** long notes wrap instead of being cut off.
- **Plan Check:** larger buttons on touch screens.
- Checked at 390, 600, 768, 820, 1024, 1180, 1366 and 1440 px wide: no sideways scrolling, no overlapping or cut-off text.

## Plan Check, structural calculation package, plan-driven fixes · 2026-12-27

- **Plan Check (new page, `plan-check.html`).** Open an engineer's plan set (PDF) in the browser and it is checked against the Avans rack geometry: post spacing, overlapping frames, row length, gap between module blocks, row pitch that differs between views, top edge height, series title, module count, DC and AC ratings, string schedule. Each finding can be redlined on the sheet in one click. Markup tools: cloud, arrow, note, pen, measure, set scale. Markups are saved in the browser, can be downloaded and loaded as a file, and print as a marked-up PDF with a findings list. The plan file never leaves the computer. pdf.js 4.10.38 is vendored in `site/vendor/pdfjs` (no outside requests).
- **Structural calculation package (new card).** Sizes a concrete pier (diameter and depth) and checks the post from the site values: wind by velocity pressure and monoslope free-roof coefficients, snow, load combinations, lateral embedment, uplift, bearing, frost. Every line shows its formula, its numbers and its code reference. A storm rating (Category 1 to 5) raises the design wind speed to cover the category. Prints as a package with a seal block for the engineer of record.
- **Code register.** Every code value sits in one list in `site/js/sems-structural.js` with its citation and a verified / not verified status. The values were entered from working knowledge, not from licensed copies, so all but the rack geometry are marked not verified and every package prints PRELIMINARY · NOT FOR CONSTRUCTION OR PERMIT until an engineer checks them.
- **Inverter choice follows the electrical service.** New Electrical Service input (any, single-phase 120/240 V, three-phase). The automatic pick only uses inverters that fit.
- **Wind speed accepts any value** from 85 to 250 mph (was a fixed list).
- **End posts** stand 3 in outside the frame, so every post in a row is the rail length plus 6 in from the next and rows are measured post to post (a row is 6 in longer than before).
- **Panel list:** Mission Solar MSI10-585HN4G added.
- Tests: 33 (plan checker on synthetic drawings, structural hand calculations, inverter service).

## Configurator v2.2 · section spacing and confirmed quantities · 2026-12-27

- **Section width and spacing.** A section is now as wide as its main rail (198 in for 8.0, 242 in for 10.0) with its modules centred on it. Section Spacing is the gap between the rail ends of two sections at their shared post, and defaults to 6 in (was 60 in). The site plan, footprint and 3D view all use this, and the 3D view now shows one shared post between sections.
- **Saved designs.** A save or share link that still carries the old untouched 60 in default opens at 6 in. A spacing someone set themselves is kept.
- **Quantities confirmed by SEMS.** Start/end pole kit per end post, mid pole kit per shared post; rack assembly kit, side rail assembly kit, spacer kit, grounding lug and wire clip pack per section. No line is marked "confirm qty" any more.
- **Rail splices removed.** Sections do not splice, so the line is gone from the BOM, the section cards and the exports.

## Configurator v2.1 · site plan, row shading, phone layout · 2026-12-27

- **Per-post parts.** One diagonal brace, brace mount, strut mounting kit and journal kit per post (confirmed by SEMS). Sections side by side share them at the centre post; rows one behind another share nothing. Default gap between rows is now 300 in (25 ft).
- **Site plan, to scale.** New card: every section and post drawn to scale with overall width and depth, the row gap, a scale bar and a north arrow, plus footprint, acres, row pitch and top-edge height. Downloadable as SVG and printed in the PDF summary. Array depth and footprint now use the table's depth on the ground (slope length x cos tilt) instead of its slope length.
- **Row shading.** New card: from the site latitude, tilt and row gap it shows the shade-free hours on the shortest day, the smallest gap that stays clear 9 to 3 and 10 to 2, an estimated yearly loss, a to-scale side view and a month-by-month chart. One button sets the row gap to the 9-to-3 minimum. Latitude is filled from the ZIP code in the site address (state average) or typed. The method and its limits are listed on the card.
- **Phone layout.** Below 720 px the tile canvas is replaced by a row list with plus and minus buttons, the five floating buttons collapse into one tools button, the progress bar no longer sticks over the content, and inputs are 16 px / 44 px tall so the page does not zoom on focus.
- **Labels.** Every input, select and text box now has a programmatic label (41 had none), and the menu and tool buttons have names for screen readers.
- Engine: `tableGeometry`, `buildSitePlan`, `calcShading`, `rearRowShare` in `site/js/sems-engine.js`, with tests. New files `site/js/sems-siteplan.js` and `site/js/sems-mobile.js`.

## Configurator v2 · one engine, real part numbers, quote requests · 2026-12-27

### Changed — numbers
- **One calculation engine** in `site/js/sems-engine.js` (no DOM code). The page and the tests load the same file. The runtime patch layers (Phase 4 post patch, Phase 4.1) are removed.
- **Posts:** the Avans W-Beam is the post and is listed once. Neighbouring sections share a post: a row of N sections has N+1 posts (2 end + N−1 shared). Journal kits and Start/End and Mid Pole hardware follow the post count.
- **Part numbers** come from the cut sheets in `site/docs`. Main and mid rails are listed per series with their own numbers. Items SEMS has not published a number for show "—" and are marked *part # pending* instead of an invented code.
- **Quantities the cut sheets do not state** (braces, brace mounts, journal kits, hardware kits, splices, lugs, wire clips) are marked *confirm qty* in the table, CSV, clipboard copy and PDF.
- **Inverter:** new default "Auto — sized to the array" (fewest units at DC/AC 1.0–1.5). Picking a model by hand still overrides it.
- **Post length:** new input. Default is 12.5 ft on 8.0 rows and 15 ft on 10.0 rows.
- **Loads per post** use real geometry (a shared post carries a full section; an end post half) with ASD load combinations, and dead load from cut-sheet weights. The engineering console shows the same wind numbers as the foundation card.
- **Foundation card** is labelled preliminary screening, shows design loads per post, and lists every assumption an engineer has to confirm.

### Added
- **Request a quote** (`site/js/sems-quote.js`): contact form that sends the design to SEMS. Posts JSON to `SEMS_QUOTE.endpoint` when set; otherwise opens the visitor's email app with the request written out.
- **Share link:** the whole design travels in the link (`#d=…`); nothing is uploaded.
- **Print / save PDF summary:** two-page branded design summary with parts list.
- **Tests:** `node --test tests/` (also runs on every push and pull request).

### Fixed
- Site conditions (wind, soil, snow, …) are now saved, restored, undone and shared with the rest of the project.
- A waste factor of 0 no longer comes back as 3.
- Out-of-range inputs now show a notice that the results are stale.
- Two leftover marketing-page scripts: a testimonial timer that threw an error every 5 seconds, and a counter animation that replaced the titles of the two collapsible cards with "NaN".

### Not changed
- Production and cost cards (flat $/W, tilt not used), the layout builder, phone layout.
- `site/saas/*.html` and the root-level `configurator.html` are older reference copies and do not match the live page.

## SaaS Layer Rollout · 2026-05-06

### Added — `site/configurator.html`

Five integrated modules adding 16 SaaS-grade features plus a structural correction. The original 5,584-line configurator is unchanged above the SaaS layer block; new code occupies lines 5,589–11,162.

**Phase 1 · Foundation:** nav rail, progress bar, validation badges, command palette (⌘K), undo/redo, multi-project workspace.

**Phase 2 · Walkthrough:** first-run tour, Quick Start wizard, templates gallery.

**Phase 3 · Intelligence:** ZIP defaults, live engineering console (ASCE 7-22), year-1 PV production, cost roll-up.

**Phase 4 · Visualization:**
- 3D preview tab — orbit-able Three.js scene with hemisphere-aware sun-facing orientation. Northern hemisphere → panels face south (rotation.x = +tilt, south edge low, north edge high). Southern hemisphere → panels face north. Geometry is one continuous tilted plane per section with a structural rail at the join line and posts shared between adjacent sections.
- Sun-path / shading toy — full-circle stereographic projection with proper compass cardinal placement (N up, E right, S down, W left). SunCalc azimuth correctly maps to compass azimuth (compass = az + π). Includes a panel-direction marker at center so the visual alignment between sun arc and panel orientation is unambiguous.
- Heatmap overlay — color sections by DC kW, panel count, cost, or wind load factor with ASCE 7-22 zone amplification.

**Phase 4.1 · Structural correction:**
- `SECTION_RULES['8'].posts` and `['10'].posts` patched from 4 → 2
- `calculateProjectTotals` wrapped so `totals.posts = total_sections + num_layout_rows`
- `generateBom` wrapped to add explanatory note on the post line
- Engineering console callout: corrected post count means each interior post supports a full section's tributary area, not 1/4 — uplift per post is ~4× higher than the host's stock ASCE calculation indicates

### Validation

- All 4 cardinal sun-path projection tests pass (south plots at S label, north at N label, east at E label, west at W label)
- Northern hemisphere noon: sun plots below center, panel direction marker also below center → ALIGNED
- Southern hemisphere noon (Sydney summer solstice): sun plots above center, panel direction marker also above center → ALIGNED
- 12/12 integration tests pass against the patched configurator: SECTION_RULES correctly patched, post formula correct, BOM line has share note, heatmap functional, undo/redo functional, all phases attached
- Multi-row math: 3 rows × 4 sections = 12 sections + 3 rows = **15 posts** (was 48)

### Files

- **`site/configurator.html`** — patched (5,584 → 11,163 lines)
- `site/saas/sems-saas-phase-1-2.html` — Phases 1+2 source
- `site/saas/sems-saas-phase-3.html` — Phase 3 source
- `site/saas/sems-saas-phase-4.html` — Phase 4 source (with corrected geometry + sun-path widget)
- `site/saas/sems-saas-phase-4-1.html` — Phase 4.1 structural correction
- `site/saas/INTEGRATION.md` — full feature documentation
- `site/saas/sems-saas-DEMO.html` — standalone demo with mocked configurator API
