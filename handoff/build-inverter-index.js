#!/usr/bin/env node
/* Writes site/data/inverter-index.json, the identity copy of the inverter catalog the browser loads.
   data/ppnl-approved-inverters.json is the record: when it changes, run   node handoff/build-inverter-index.js
   A test fails if the two ever disagree. The copy holds IDs, families and model names only: no prices, no ratings.
   SEMS is structural only; the copy exists so the hand-off can tell that an inverter is the same entity in both tools. */
const fs = require('fs'), path = require('path');
const INV = require('../site/js/sems-inverters.js');
const doc = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'ppnl-approved-inverters.json'), 'utf8'));
const chk = INV.check(doc);
if (!chk.ok) { console.error('The catalog is not sound, nothing written:\n  ' + chk.errors.join('\n  ')); process.exit(1); }
const out = JSON.stringify(INV.slim(doc), null, 1) + '\n';
fs.writeFileSync(path.join(__dirname, '..', 'site', 'data', 'inverter-index.json'), out);
console.log('site/data/inverter-index.json written (' + chk.families + ' families, ' + chk.models + ' models, ' + out.length + ' bytes)');
