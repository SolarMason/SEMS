# Hand-off to Solar Mason

The SEMS Array Configurator is **structural only**: racking layout, quantities, wind and snow loads,
foundation and post. Electrical design, 3D modelling and rendering, and the permit-ready plan set are
done in Solar Mason. This folder is what Solar Mason needs to pick the work up. Nothing in this folder
is published on semsus.com (the site is served from `site/` only).

> **Superseded for the data file.** The design file described in section 1 (version 1) is replaced by the
> hand-off package: see [`../README.md`](../README.md) and `../sems-solarmason.schema.json`. Sections 2 and 3
> still describe the electrical code that was taken out of the SEMS tool.

## 1. The design file (what the SEMS tool gives Solar Mason) — version 1, no longer written

In the configurator, **Engineering Sheets → Design file for Solar Mason** saves
`<project>-structural-design.json`. It is built by `site/js/sems-handoff.js` (`SEMSHandoff.build`).

| Part | What it holds |
|---|---|
| `format`, `version` | `sems-structural-design`, `1`. Check both before reading. |
| `status` | `preliminary` until every code reference in the structural register is verified. |
| `project` | Name, customer, site, address, job number, prepared by, date. |
| `module` | Name, watts, length, width, weight, orientation. |
| `array` | Module count, DC nameplate, tilt, clearance, section counts, overall size, table geometry, gaps, and `rows[]`. |
| `array.rows[]` | `yIn`, `depthIn`, `postsXIn[]` (every post), `sections[]` (series, position, module block position and width, modules across). |
| `site` | Design wind speed, storm category, exposure, snow, frost, soil. |
| `structural` | Loads per post, design forces per post, foundation (type, size, pass or fail), post (type, length, bending use), warnings. |
| `shading` | Ground cover ratio, minimum row gap, estimated row-to-row loss. |
| `electrical` | Always `null`. Solar Mason fills this side in. |

Lengths are inches unless the name says otherwise. `x` runs along the row, `y` runs from the front row
to the back, both from the front-left corner of the array. Each table is two modules up the slope,
pivoting at its centre on one post line. That is enough to place every post, rail and module in 3D.

## 2. Electrical code taken out of the SEMS tool

| File | What it is |
|---|---|
| `sems-electrical.js` | Inverter catalogue (48 units), service detection, automatic inverter pick, hand-pick, AC current and smallest-breaker summary, and the source of the single-line diagram sheet. Loads in Node or the browser (`SEMSElectrical`). |
| `plan-check-electrical.js.txt` | The electrical checks that were in Plan Check: AC rating against inverters, DC/AC ratio, string schedule, optimizer count. Text snippets with a note on where each belongs. |
| `../../tests/handoff-electrical.test.js` | The tests that covered this code. They still run here, so the package is known to work as it was. |

Also removed from the tool, with no code worth carrying over: the optimizer on/off switch and its
one-per-module line in the parts list, the inverter and optimizer cost lines, and the yearly energy
estimate (a flat statewide-average formula).

**Not verified.** None of this was checked against the National Electrical Code. The breaker step uses
125% of continuous current and a standard size list entered from memory. Treat all of it as a draft to
be rebuilt and checked in Solar Mason.

## 3. What stays in the SEMS tool

Module choice and count, DC nameplate (module count × watts, for reference), all racking parts, bonding
clips, ground lugs and wire clips (racking hardware on the SEMS parts list), layout, shading geometry,
the structural calculation and the four structural sheets G-1, S-1, S-2, S-3.
