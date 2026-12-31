# SEMS and Solar Mason hand-off

One project, one data file, both directions. The SEMS Array Configurator does the structure; Solar Mason
does the electrical design. Either tool writes a **hand-off package** and the other reads it.

| | |
|---|---|
| Schema (the record) | [`sems-solarmason.schema.json`](sems-solarmason.schema.json), JSON Schema draft 2020-12 |
| Schema version | `2.3.0` (2.3 adds the optional unified inverter `id` on `electrical.equipment.inverters[]`, checked against the inverter catalog; 2.2 adds `origin` on the module and the racking; 2.1 adds the unified project ID, the pricing pointer and the reserved `procurement` and `construction` slots; a 2.0 package still opens) |
| Owner | SEMS. Changes to the schema are made here and nowhere else. |
| Code | `site/js/sems-handoff.js` (export, import, checks), `site/js/sems-schema.js` (schema checker) |
| Command line | `handoff/sems-handoff-cli.js` |
| Samples | [`samples/`](samples/) |
| Tests | `tests/handoff.test.js` |

Nothing in this folder is published on semsus.com. The site is served from `site/` only; the page loads a
generated copy of the schema, `site/js/sems-handoff-schema.js`.

> **Every package is PRELIMINARY and needs a human engineer's review.** The code values used by the
> structural calculation have not been verified by an engineer against the published standards. A package
> says so in `package.status`, `package.notices` and `structuralCalcs.statement`, and
> `engineerReviewRequired` is always `true`. A reader must show that notice to its user. Nothing in a
> package is a sealed design.

## 1. Using it

### In the configurator

- **Send to Solar Mason for electrical** is the last control on the page. SEMS is structural only; this button
  ends the structural work. It checks the design against the schema, saves `<project>-handoff.json` and takes
  the user to Solar Mason (see "Sending to Solar Mason" below).
- **Open a hand-off package** reads a package from Solar Mason, or one saved here earlier.

### Sending to Solar Mason

The address of the Solar Mason page that opens a package is set in `site/js/sems-handoff-config.js`
(`solarMasonUrl`, https only): the Solar Mason design studio, `https://solarmason.com/calculators/design-studio/`
(approved Dec 29 2026). The button saves the package file and opens that page in a new tab.

The package is handed to the opened page like this, once the design studio implements its side (it has not
been run against the real page yet; until then the user loads the saved file there). Nothing
is put in the address bar, and the package goes only to the configured address.

1. Solar Mason, once loaded, posts `{ type: "sems-solarmason-handoff:ready" }` to `window.opener`.
2. SEMS answers that window, and only if the message came from the configured origin, with
   `{ type: "sems-solarmason-handoff", package: <the package> }`.
3. Solar Mason checks the package against the schema and posts `{ type: "sems-solarmason-handoff:received" }`.
4. If step 1 never comes, the user opens the saved file in Solar Mason by hand. SEMS stops listening after 10 minutes.

The shared vocabulary, the ID scheme and the price rules both apps follow are in `docs/UNIFIED-BACKEND.md`.

### From the command line

```bash
# one command: write a package
node handoff/sems-handoff-cli.js export handoff/samples/sample-project.inputs.json -o my-project-handoff.json

# read a package from Solar Mason
node handoff/sems-handoff-cli.js import handoff/samples/solarmason-electrical-first.sample.json

# check any package against the schema
node handoff/sems-handoff-cli.js validate my-project-handoff.json

# export, read back, export again, compare
node handoff/sems-handoff-cli.js roundtrip my-project-handoff.json
```

`npm run handoff -- <command> ...` does the same. `export` takes either SEMS project inputs
(`{ form, layout }`, see the sample) or a package from either tool.

### Checks

A package is checked against the schema **when it is written and when it is read**. One that does not
match is refused: nothing is written, nothing is loaded, the exit code is 1, and the message lists each
problem with its place in the file, for example:

```
REJECTED: The hand-off package was not opened: it does not match the schema (2 problems).
  /units/length must be "in", found "mm"
  /geometry/rows/0/postsXIn/1 must be number, found string "ten"
```

Beyond the schema, the code also refuses a package when:

- a calculation step or a check names a code reference that is not listed;
- any code reference is unverified but the package does not say `preliminary`;
- the structural calculation is present without geometry, loads or members;
- the module count does not equal the sum of the sections;
- the side named by `package.direction` is missing;
- an inverter's `id` and `model` are two different inverters in the inverter catalog (see below).

#### Inverter identity

SEMS is structural only and checks nothing electrical. It does check that an inverter in a package is the **same
entity** in both tools. The inverter catalog (`data/ppnl-approved-inverters.json`, the PPL Electric Utilities Approved
Smart Inverter List) gives every datasheet family one unified ID, `inv_` and a ULID. Solar Mason writes that ID as
`id` on each item of `electrical.equipment.inverters[]`. On reading and on writing a package:

| The package says | Result |
|---|---|
| `id` in the catalog, `model` in that family | Opens. The note says it is the same inverter in both tools. |
| `id` in the catalog, `model` not on the list at all | Opens. The ID decides; a note says the model name is not listed under it. |
| `id` in the catalog, `model` in **another** family | **Refused.** The package names two different inverters. |
| `id` not in the catalog, `model` in the catalog | **Refused.** That model already has an ID; one inverter has one ID. |
| `id` not in the catalog, `model` not in it either | Opens, carried as written, with a note (a newer list, or an inverter outside it). |
| no `id`, `model` in the catalog | Opens, with a note that names the ID Solar Mason should write. |
| no `id`, `model` not in the catalog | Opens, carried as written, with a note. |
| `id` that is not `inv_` and a 26-character lower-case ULID | **Refused** by the schema. |

A model name matches only exactly (case, spaces and punctuation aside); a similar name is not a match. SEMS never
fills in or corrects an ID: the electrical part belongs to Solar Mason and is written back as it was found.
The browser loads only the identity copy of the catalog, `site/data/inverter-index.json` (IDs, families, model names;
no prices or ratings), the first time a package is opened. If it cannot be had, the package still opens and a note says
the inverters were not checked. When the catalog changes, run `node handoff/build-inverter-index.js`; a test fails
while the copy and the catalog disagree.

## 2. The data model

Lengths are **inches**, forces **pounds**, moments **pound-feet**, pressures **pounds per square foot**,
speeds **miles per hour**, unless a field name says otherwise (`depthFt`, `dcKw`). `x` runs along the row,
west to east. `y` runs from the front row toward the back. Both start at the front-left corner of the
array. Each table is two modules up the slope, pivoting at its centre on one post line.

Every top-level field below is required. A side that has not been designed yet is `null`. At least one of
`structuralCalcs` and `electrical` must be present.

| Field | Written by | What it holds |
|---|---|---|
| `format`, `schemaVersion` | both | `sems-solarmason-handoff`, `2.x.y`. A reader accepts any `2.x.y`. |
| `package` | both | Identifier, date and time, which tool wrote it, direction, status, the notices to show, and the package it was made from. |
| `units` | both | Fixed: `in`, `lb`, `lb-ft`, `psf`, `mph`. Anything else is refused. |
| `project` | both | **Identity of the project and site**: name (required), customer, site, address, job number, prepared by, date, notes, latitude, longitude. |
| `module` | both | Name, catalogue id, watts, length, width, weight, whether the weight is an estimate, orientation. |
| `site` | both | Adopted code, risk category, exposure, wind speed, storm category, Kzt, Ke, ground snow, frost depth, SDS, soil. |
| `geometry` | SEMS | **Geometry**: module and section counts, tilt, clearance, overall size, table geometry, gaps, every row with every post and section position, the stake-out point of every post, row shading. |
| `loads` | SEMS | **Loads**: velocity pressure, tributary geometry, loads on one interior post, governing design forces, seismic, along-the-row, reactions by post type. |
| `members` | SEMS | **Member selections**: post, foundation (pier, driven post, block or required capacities), rail, pivot bolt, brace, sway, block concrete, each with its use of capacity. |
| `structuralCalcs` | SEMS | **Structural calculation summary**: see below. |
| `electrical` | Solar Mason | **Electrical design slot**: see below. |
| `semsInputs` | SEMS | What the SEMS tool needs to reopen the project exactly: the form, the layout by section series, the calculation inputs. Solar Mason carries it back unchanged or leaves it out. Optional. |
| `extensions` | both | Anything a tool wants to carry that the schema does not name. A reader ignores what it does not know and writes it back unchanged. Optional. |

### `structuralCalcs`

| Field | What it holds |
|---|---|
| `preliminary`, `engineerReviewRequired`, `statement` | The status and the notice printed on every sheet. |
| `calcRevision` | Revision of the SEMS calculation logic. |
| `adoptedCode` | The code chosen, the loads standard it references, the tables actually used, and whether they match. |
| `passes`, `warnings`, `notChecked` | The overall result, the items the engineer must resolve, and what the calculation does not cover. |
| `summary[]` | One line per check: what was checked, demand, capacity, use, result, and the ids of the code references it rests on. |
| `steps[]` | The calculation step by step: number, group, title, formula, the numbers put in, the result, the unit, and the id of the code reference used. |
| `codeReferences[]` | Every code value used: id, citation (standard, edition, section or table), the value as used, `status`, `comparison`, and the numbers of the steps that use it. |
| `issue` | Revision letter and history of the plan set, if it has been issued. |

`status` is `verified` only when an engineer has checked the value against the published standard.
`comparison` records a desk comparison made by software: what was read (`published`, `reproduction`,
`secondary` or `none`), the result (`agrees`, `partly`, `differs`, `not-compared`), the source, the date
and a note. **A comparison is not an engineer's check and never changes `status`.**

Every number in `summary` and `steps` can be followed to a citation: step → `reference` →
`codeReferences[].cite`.

### `electrical`

Solar Mason owns everything in this slot. SEMS reads two things from it, the module (from `module`) and
the module count, to start a structural layout. It never changes the slot and writes it back exactly as
it found it.

| Field | What it holds |
|---|---|
| `status` | `draft`, `designed` or `for-review`. |
| `arrayLayout` | **Array layout**: `moduleCount` (required), DC rating, modules per string, string count, `strings[]`, and optionally `rows[]` with the modules wanted in each row, front row first. |
| `equipment` | **Equipment**: `inverters[]` (model and quantity required; optional `id`, the unified inverter ID from the shared catalog, see "Inverter identity" under Checks), optimizers, other items. |
| `calcsSummary` | **Electrical calculation summary**: code edition, AC rating, DC/AC ratio, maximum system voltage, cold string voltage, AC current, overcurrent device, interconnection, and `verified`. |

The three parts accept extra fields, so Solar Mason can add detail without a schema change. The fields
named in the schema keep their meaning and type.

## 3. The two directions

**Structural first (`structural-to-electrical`).** SEMS writes the package with the structural design and
`electrical: null`. Solar Mason reads the geometry, fills in `electrical`, and may send the package back.

**Electrical first (`electrical-to-structural`).** Solar Mason writes `project`, `module`, `site` if known,
and `electrical`; the structural parts are `null`. On import the SEMS tool:

1. fills in the project, module and site fields;
2. lays out Avans 10.0 sections for the module count, following `arrayLayout.rows` when given, otherwise
   up to eight sections a row;
3. keeps the electrical design beside the project and says so on screen;
4. warns when the structural layout and the electrical design hold different module counts.

The user then checks the layout, site values and foundation. The next export carries the structural
design and the electrical design together, with `package.basedOn` naming the package it came from.

## 4. Round trip

`roundtrip` exports a project, reads the package back, rebuilds the project with the same engine the
configurator uses, exports again and compares the two packages field by field. The result must be no
differences. `tests/handoff.test.js` does this for five foundation and post variants, through text, with an
issue history and with an electrical design riding along. In real use the only fields that differ between
two exports of an unchanged project are `package.id` and `package.exportedAt`.

## 5. Changing the schema

1. Edit `sems-solarmason.schema.json`.
2. Run `node handoff/build-schema-copy.js` to refresh the copy the browser loads. A test fails if the two differ.
3. Regenerate the sample: `node handoff/sems-handoff-cli.js export handoff/samples/sample-project.inputs.json -o handoff/samples/sems-structural.sample.json`.
4. Adding an optional field raises the middle number of `schemaVersion`. Removing a field, renaming one,
   or changing a type or unit raises the first number, and readers of the old version will refuse the file.

The schema checker reads only the keywords the schema uses (listed at the top of `site/js/sems-schema.js`)
and refuses to compile a schema with any other keyword, so a rule can never be silently skipped.

## 6. Older material

`handoff/solar-mason/` holds the electrical code that was taken out of the SEMS tool, with its own README.
The version 1 design file (`sems-structural-design`) is no longer written, and reading one is refused with
a message asking for the project to be saved again.
