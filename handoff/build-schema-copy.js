#!/usr/bin/env node
/* Writes site/js/sems-handoff-schema.js, the copy of the schema the browser loads.
   handoff/sems-solarmason.schema.json is the record: edit that file, then run   node handoff/build-schema-copy.js
   A test fails if the two ever differ. */
const fs = require('fs'), path = require('path');
const schema = JSON.parse(fs.readFileSync(path.join(__dirname, 'sems-solarmason.schema.json'), 'utf8'));
require('../site/js/sems-schema.js').compile(schema);
const out = '/* GENERATED from handoff/sems-solarmason.schema.json by handoff/build-schema-copy.js. Do not edit by hand. */\n' +
  '(function (root, factory) {\n  if (typeof module !== \'undefined\' && module.exports) module.exports = factory();\n  else root.SEMSHandoffSchema = factory();\n})(typeof self !== \'undefined\' ? self : this, function () {\n  return ' +
  JSON.stringify(schema) + ';\n});\n';
fs.writeFileSync(path.join(__dirname, '..', 'site', 'js', 'sems-handoff-schema.js'), out);
console.log('site/js/sems-handoff-schema.js written (' + out.length + ' bytes)');
