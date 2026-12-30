# Unified back end: one vocabulary for SEMS and Solar Mason

Direction from Noel Segui, Dec 29 2026. This file is the record of it. SEMS owns it; Solar Mason mirrors it.

All engineering output stays marked PRELIMINARY, human engineer review required, until the code values are
verified by an engineer. Nothing in this file changes that.

## 1. Who does what

| | SEMS | Solar Mason |
|---|---|---|
| Scope | Structural only. No electrical features, calculations or content. | Electrical engineering, and the rest of the project after SEMS. |
| Owns | The shared schema, this vocabulary, the ID scheme, the price of manufactured parts. | The electrical design inside the shared model. |
| Hand-off | The last control on the SEMS page: **Send to Solar Mason for electrical**. | Opens the package and continues. |

When a user is finished in SEMS the structural work is done. The shared schema has an `electrical` part because
the schema is the model of the whole project, not because SEMS does electrical work: SEMS never calculates,
edits or judges it. If a package arrives with an electrical design, SEMS keeps it and writes it back unchanged.

## 2. The schema is the seed of the shared database

`handoff/sems-solarmason.schema.json` (schema version 2.3.0) is the nucleus of the future merged database, not
only a file format. Every change to it is made as if it were a database change:

1. One name per thing. If a term exists in either app, the other app adopts it. No synonyms.
2. Every entity has an `id` in the unified ID scheme (section 4). Natural keys (job number, part number, post
   mark) are separate fields and are never used as the ID.
3. A field name says its unit when it has one (section 5). A value is stored once, in one unit.
4. A relation is held as the other entity's ID in a field named `<entity>Id` (or `<entity>Ids` for several).
5. Fields are added, not renamed. A rename or removal is a breaking change (first number of `schemaVersion`),
   and is planned in section 8 before it is made.
6. Calculated results carry the revision of the calculation that made them and stay marked preliminary until
   an engineer verifies the code values.

## 3. Vocabulary

The canonical name is the one both codebases, the schema and the future database tables use. "Where today" is
the place in schema 2.3.0. "Reserved" means the name and the ID prefix are set aside and nothing is built yet.

| Entity (canonical name) | ID prefix | Meaning | Where today | Written by |
|---|---|---|---|---|
| `project` | `prj_` | One job for one customer on one site. | `project` (`project.id` since 2.1) | whichever app sees it first |
| `site` | `site_` | The place and its design conditions: code, wind, snow, seismic, frost, soil. | `site`; address and coordinates still in `project` | SEMS |
| `array` | `arr_` | All the modules of the project and how they are laid out on the ground. | `geometry` | SEMS |
| `row` | `row_` | One line of tables, east to west. | `geometry.rows[]` | SEMS |
| `section` | `sec_` | One Avans frame (8.0 or 10.0) in a row. | `geometry.rows[].sections[]` | SEMS |
| `post` | `post_` | One post with its foundation. The mark (R1-P01) is its natural key. | `geometry.stakeOut.posts[]` | SEMS |
| `module` | `mod_` | A PV module model: maker, model, watts, size, weight. | `module` | either |
| `inverter` | `inv_` | An inverter model and how many. | `electrical.equipment.inverters[]` | Solar Mason |
| `racking` | `rack_` | The racking product and its members: post, rail, pivot bolt, brace. | `members` | SEMS |
| `foundation` | (part of `post`) | Type and size of what holds a post. | `members.foundation` | SEMS |
| `loads` | `load_` | Design loads and reactions per post. | `loads` | SEMS |
| `conductor` | `cond_` | A conductor run: size, material, length, circuit. | not in the schema yet; goes under `electrical` | Solar Mason |
| `string` | (under `array`) | Modules wired in series. | `electrical.arrayLayout` | Solar Mason |
| `structuralCalcs` | `calc_` | The structural result: checks, steps, statement, issue history. | `structuralCalcs` | SEMS |
| `electricalCalcs` | `calc_` | The electrical result. | `electrical.calcsSummary` | Solar Mason |
| `codeReference` | `ref_` | One code value with its citation and engineer status. Its slug (`asce7-vel`) is its natural key. | `structuralCalcs.codeReferences[]` | SEMS |
| `package` | `pkg_` | One hand-off: who wrote it, when, in which direction. | `package` | either |
| `part` | `part_` | An orderable item. The SEMS part number is its natural key. | parts master in `site/js/sems-engine.js` | SEMS |
| `priceSchedule` | `prc_` | The one schedule of prices both apps show (section 6). | `pricing` (pointer only) | SEMS |
| `bom` | `bom_` | Reserved. A bill of materials for a project. | `procurement` (reserved) | future |
| `bomLine` | `boml_` | Reserved. One line of a bill of materials: a part and a quantity. | `procurement` (reserved) | future |
| `vendor` | `vnd_` | Reserved. A supplier. | `procurement` (reserved) | future |
| `purchaseOrder` | `po_` | Reserved. An order placed with a vendor. | `procurement` (reserved) | future |
| `permit` | `prm_` | Reserved. A permit application and its state. | `construction` (reserved) | future |
| `inspection` | `insp_` | Reserved. An inspection, its result and record. | `construction` (reserved) | future |

Shared field names, used with the same meaning wherever they appear: `id`, `name`, `status`, `notes`, `quantity`,
`model`, `manufacturer`, `partNumber`, `passes`, `preliminary`, `engineerReviewRequired`, `verified`, `asOf`,
`createdAt`, `updatedAt` (times are ISO 8601 in UTC).

Terms settled so far, so neither app invents a second word: **module** (not panel), **array** (not system
layout), **post** (not pile or pole; "driven-pile" is only a foundation type), **section** (one Avans frame),
**row**, **racking**, **package** (not export file), **part** (not SKU; the number is `partNumber`).

The prefixes in code are `ID_PREFIXES` in `site/js/sems-handoff.js`. A test fails if this table and that list
disagree. Add a prefix here first, then there.

## 4. ID scheme

```
<prefix>_<26 characters>        prj_01kdqz5v2gsampmeadwsxa0001
```

- The 26 characters are a ULID in lower case (Crockford base 32: no i, l, o, u): 10 characters of time, 16 random.
- Either app can make one with no server and no counter, so records made in both apps merge without collisions.
- IDs sort by the time they were made. The prefix says what the thing is, in a log, a URL or a foreign key.
- Minted once, by the app that first creates the entity. Never changed, never reused, never derived from a name.
- The other app keeps the ID it was given. Schema pattern: `$defs/entityId`. Code: `SEMSHandoff.newId('project')`.

In use today: `project.id`. `package.id` and the code-reference slugs keep their 2.0 form until schema 3.0
(section 8). Rows, sections and posts are still identified by index and mark; they get IDs when the database
needs to refer to them one by one.

## 5. Units and names

US customary, one unit per quantity, stated in the field name: `In` inches, `Ft` feet, `SqFt`, `Lb` pounds,
`LbFt` pound-feet, `Psf`, `Psi`, `Pcf`, `Mph`, `Deg` degrees, `Kw` kilowatts, `V` volts, `A` amperes, `Pct`
percent (0 to 100). A ratio with no suffix (`use`, `bendingUse`) is a fraction: 0.91 is 91%. Money is US dollars
with the unit of sale beside it (`price` and `unit`). Field names are camelCase; enumerated values are
lower-case with hyphens (`concrete-pier`). The package repeats the units in its `units` block.

## 6. Prices: one schedule, two sources

Whatever SEMS and Solar Mason show or use as a price is the same number. There is one schedule. A package does
not carry a price list; it carries a pointer (`pricing`) to the sources and their dates.

| Price class | What | Where the number is set | Who can change it |
|---|---|---|---|
| `manufactured` | Parts SEMS makes or kits: rails, journals, braces, hardware kits, posts, clamps. | The admin page (`/prices`) and the SEMS price service behind it. | SEMS, with the admin password. |
| `equipment` | Bought-in equipment: modules today; inverters and other equipment when Solar Mason prices them. | `site/data/equipment-prices.json`, changed through GitHub. Not on the admin page. | SEMS and Solar Mason staff with access to the repository. |

- Both apps read both sources through the same function and get the same merged schedule
  (`SEMSPrices.merge` in `site/js/sems-prices.js`). An equipment price left on the admin list is ignored, and the
  price service refuses to store a new one.
- Feed-ready: an equipment source is `{ id, load() }` where `load()` returns a document in the format of
  `site/data/equipment-prices.json` (`format: "sems-equipment-prices"`, `source`, `asOf`, `currency`,
  `prices: { key: { price, unit } }`). A third-party live feed is added with
  `SEMSPrices.registerEquipmentSource(feed)` and is tried before the file; the file stays as the fallback.
  A source can only price equipment keys.
- Price keys are the vocabulary keys: a part's key in the parts master, `modules` per watt, and
  `inverter.<unified inverter id>` for an inverter (with `.1`, `.2` ... when one family has several priced models).
  The key is the ID, not the model name: a model name is a natural key and never the ID.
- **The rule for bought-in equipment** (Noel, Dec 30 2026; `SEMSPrices.RULE`, stated again in the file as `rule`): a row that
  states its `cost` is priced at cost x 1.22 in 2026 and x 1.10 for each year after (`SEMSPrices.priceInYear`). Its `price`
  field is the 2026 figure. A row with a `price` and no `cost` is shown as written.
- **The exception:** parts SEMS makes (Avans racking) are NOT priced by this rule or this file. They stay SEMS's own, on
  the password-protected admin page. An equipment source cannot price one, and the price service refuses an inverter price.

### The inverter catalog

`data/ppnl-approved-inverters.json` is the PPL Electric Utilities Approved Smart Inverter List (list dated 2026-11-24,
retrieved 2026-12-29): 362 list rows, 268 models, 21 manufacturers, grouped into 41 datasheet families. Each family has
one unified ID (`inv_` + ULID); Solar Mason uses the same IDs. `site/js/sems-inverters.js` checks the catalog, finds a
family by ID or by exact model name, and makes the inverter rows of the equipment price file from it.

- SEMS is structural only. The catalog is here so that an inverter modelled in a project is the same entity in both apps
  and in the hand-off (`electrical.equipment.inverters[]`). SEMS sizes no inverter and checks nothing electrical.
- The hand-off checks identity (schema 2.3.0): an inverter item may carry `id`, and a package whose `id` and `model`
  are two different inverters in the catalog is refused, on reading and on writing. The cases are tabled in
  `handoff/README.md` under "Inverter identity". The configurator loads only `site/data/inverter-index.json`, the
  identity copy (IDs, families, model names), made by `node handoff/build-inverter-index.js`. The full catalog, with
  its ratings and prices, is not served by the SEMS site.
- 28 families have a price, from the mean of public US listings recorded in the catalog (32 rows, since two families
  have several priced models). A price is for the representative model named in the row, not for every model of the
  family. 13 families have no public price: they have no row and are "on request", never estimated.
- When the catalog changes, make the rows again with `SEMSInverters.priceRows` and replace the `inverter.` rows of
  `site/data/equipment-prices.json`; a test fails while the two disagree.

Decided Dec 29 2026: the rough cost card rates that are neither a part nor equipment (foundations, labour,
permitting and overhead, contingency; price class `estimate`) stay on the admin page.

### The schedule as one document

`SEMSPrices.current(engine)` returns the whole schedule as one document (`format: "sems-price-schedule"`): every
price key with its price, unit, price class and source. That document is what SEMS shows on every page and what
Solar Mason must show. Solar Mason builds it from the same two public sources by the same rule: the price list
of the SEMS price service (`GET <service>/prices`) for manufactured parts and the cost card rates, and
`https://<SEMS site>/data/equipment-prices.json` (or the live feed in front of it) for equipment; an equipment
key on the service list is ignored. No page of the SEMS site writes a price of its own: the one that did (a
fallback of $0.95 per watt in the configurator) now reads the schedule.

## 6a. Origin and the USA-made filter

Every part, module, inverter and other piece of equipment carries `origin` in one form in both apps:

```
origin: { country: "US" | other ISO 3166-1 alpha-2 code | null, usMade: true | false | null, basis: "what the claim rests on" }
```

- `usMade` is true only with a written basis. `null` means not recorded, and **not recorded is never treated as
  US-made**. A brand name is not an origin: the same module model can come from factories in several countries.
- SEMS racking parts: `{ country: "US", usMade: true, basis: "SEMS statement, Dec 29 2026" }`.
- Modules in the SEMS catalogue: not recorded. None is marked US-made until SEMS records the maker's
  country-of-origin statement for that model in the catalogue entry (`origin` on the entry in `PANELS`).
- In the schema: `$defs/origin`, on `module.origin` and `members.origin` (since 2.2). Solar Mason puts the same
  object on each inverter and other equipment item.
- The filter: a red, white and blue **USA-made** button at the top of every page of both apps. When on, every item
  whose origin is not recorded as US-made is removed from view: catalogue entries, parts-list lines, and any page
  content marked `data-origin` with a value other than `US`. The choice is remembered per browser
  (`sems_usa_only`). Code: `site/js/sems-site.js`, `originOf()` in `site/js/sems-engine.js`.

## 6b. Guidance feed

The home page shows plain-terms guidance from one feed document, the same one Solar Mason shows. No guidance text
is written into a page of either app; a page with an empty feed shows nothing.

```
{ "format": "policy-guidance-feed", "schemaVersion": "1.0.0", "title": "", "intro": "", "updatedAt": "ISO date",
  "source": "who maintains the feed",
  "items": [ { "id": "", "title": "", "summary": "plain terms", "appliesTo": ["US", "PA"], "effective": "",
               "sourceName": "", "sourceUrl": "https://…", "updatedAt": "" } ] }
```

- Where it is read from: `policyFeedUrl` in `site/js/sems-site-config.js`. Today that is `site/data/policy-feed.json`
  in this repository, which has **no items**, so the section is hidden. If Solar Mason already has a feed, put its
  address there instead and both apps show the same items.
- Text from the feed is shown as text, never as markup; only `https` links are kept.

Display, decided Dec 29 2026: the feed is shown as an accordion. Every item is closed on load, one opens at a
time, and only the first five are listed until the reader asks for all. Solar Mason should show it the same way.

## 7. EPC roadmap

The long-term goal is one back end for engineering, procurement and construction, where every part of the
company works from the same records.

| Stage | Entities | State |
|---|---|---|
| Engineering | project, site, array, module, racking, loads, structuralCalcs, electrical, codeReference | In the schema. Structural in SEMS, electrical in Solar Mason. |
| Procurement | part, priceSchedule, bom, bomLine, vendor, purchaseOrder | Parts and prices exist. The rest is reserved: names and prefixes above, slot `procurement` in the schema. |
| Construction | permit, inspection, installation records per post | Reserved: names and prefixes above, slot `construction` in the schema. |

Nothing in procurement or construction is built. Until it is, both apps must ignore what they do not know in
`procurement`, `construction` and `extensions`, and write it back unchanged. SEMS does this and a test checks it.

## 8. Known gaps between today's schema and this vocabulary

Renames break readers, so they wait for schema 3.0 and are listed here instead of being made piecemeal.

| Today (2.1) | Vocabulary | Note |
|---|---|---|
| `geometry` | `array` | Same content. |
| `module.id` | `module.modelId` | It is a catalogue key, not an entity ID. |
| `package.id` (`sems-…`) | `pkg_…` | Still the 2.0 form. |
| `members` | `racking` | Same content. |
| `project.address`, `latitude`, `longitude` | belong to `site` | The place is the site's. |
| `project.site` (a name) | `site.name` | |
| `electrical.calcsSummary` | `electricalCalcs` | Solar Mason's part of the model. |

## 9. Needed from Solar Mason

- Mirror this vocabulary, the ID scheme and the units. Keep any `project.id` received; mint one if it creates
  the project first.
- Read prices through the same two sources (section 6) so both apps show the same number.
- Write the unified inverter ID from the shared catalog as `id` on every item of `electrical.equipment.inverters[]`,
  with the model name exactly as the catalog has it. SEMS refuses a package whose ID and model disagree.
- The hand-off opens the design studio (`https://solarmason.com/calculators/design-studio/`). Implement the receiving side
  described in `handoff/README.md` under "Sending to Solar Mason" there. Until then the SEMS button saves the
  package file, opens the design studio, and the user loads the file by hand.
