#!/usr/bin/env node
/* SEMS ⇄ Solar Mason hand-off, from the command line. Same code as the button in the configurator.

   node handoff/sems-handoff-cli.js export   <project.json> [-o package.json]   write a hand-off package
   node handoff/sems-handoff-cli.js import   <package.json> [-o project.json]   check a package and read it in
   node handoff/sems-handoff-cli.js validate <package.json>                     check a package against the schema
   node handoff/sems-handoff-cli.js roundtrip <package.json>                    export, read back, export again, compare

   <project.json> is either SEMS project inputs ({ form, layout, structural?, moduleName?, electrical? }, see
   handoff/samples/sample-project.inputs.json) or a hand-off package from either tool.
   Every command checks the package against handoff/sems-solarmason.schema.json and exits with code 1 and a
   plain message when it does not match. Nothing is written when a check fails. */
'use strict';
const fs = require('fs'), path = require('path');
const H = require('../site/js/sems-handoff.js');
const args = process.argv.slice(2), cmd = args[0], file = args[1], oAt = args.indexOf('-o'), outFile = oAt > 0 ? args[oAt + 1] : null;
const usage = () => { console.error(fs.readFileSync(__filename, 'utf8').split('\n').slice(3, 8).map(l => l.replace(/^ {3}/, '')).join('\n')); process.exit(2); };
const read = f => { let t; try { t = fs.readFileSync(f, 'utf8'); } catch (e) { console.error('Cannot read ' + f + ': ' + e.message); process.exit(1); } try { return JSON.parse(t); } catch (e) { console.error(f + ' is not valid JSON: ' + e.message); process.exit(1); } };
const write = (f, obj) => { fs.mkdirSync(path.dirname(path.resolve(f)), { recursive: true }); fs.writeFileSync(f, JSON.stringify(obj, null, 2) + '\n'); };
const describe = p => [
  '  package    ' + p.package.id + ', from ' + p.package.producer.system + ', ' + p.package.direction + ', ' + p.package.exportedAt,
  '  status     ' + p.package.status.toUpperCase() + ' · engineer review required',
  '  project    ' + p.project.name + (p.project.address ? ' · ' + p.project.address : ''),
  '  structural ' + (p.structuralCalcs ? p.geometry.modules + ' modules, ' + p.geometry.posts + ' posts, ' + p.members.foundation.text + ', ' + (p.structuralCalcs.passes ? 'passes' : 'DOES NOT PASS') + ' · ' + p.structuralCalcs.codeReferences.filter(x => x.status !== 'verified').length + ' of ' + p.structuralCalcs.codeReferences.length + ' code references not verified by an engineer' : 'not designed yet'),
  '  electrical ' + (p.electrical ? p.electrical.arrayLayout.moduleCount + ' modules, ' + (p.electrical.equipment.inverters || []).map(x => x.quantity + ' × ' + x.model).join(', ') + ' (' + p.electrical.status + ', by Solar Mason)' : 'not designed yet')
].join('\n');
if (!cmd || !file || ['export', 'import', 'validate', 'roundtrip'].indexOf(cmd) < 0) usage();
try {
  const data = read(file);
  if (cmd === 'validate') {
    const v = H.validate(data);
    if (!v.ok) { console.error('NOT VALID: ' + file + ' does not match the schema (' + v.errors.length + ' problem' + (v.errors.length === 1 ? '' : 's') + ').\n' + v.errors.map(e => '  ' + e.path + ' ' + e.message).join('\n')); process.exit(1); }
    const inv = H.checkInverters(data);
    if (!inv.ok) { console.error('NOT VALID: ' + file + ' matches the schema, but an inverter in it does not agree with the inverter catalog (' + inv.errors.length + ' problem' + (inv.errors.length === 1 ? '' : 's') + ').\n' + inv.errors.map(e => '  ' + e.path + ' ' + e.message).join('\n')); process.exit(1); }
    console.log('VALID: ' + file + '\n' + describe(data));
    inv.notes.forEach(n => console.log('  note       ' + n));
  } else if (cmd === 'export') {
    let imp, opts = {};
    if (data.format) { imp = H.importPackage(data); opts = { basedOn: imp.packageId, electrical: imp.electrical, extensions: imp.extensions }; }
    else {
      if (!data.form || !Array.isArray(data.layout)) { console.error(file + ' is neither a hand-off package nor SEMS project inputs (it needs "form" and "layout").'); process.exit(1); }
      imp = { form: data.form, layout: data.layout, structural: data.structural || null, moduleName: data.moduleName || '' }; opts = { electrical: data.electrical || null };
    }
    if (data.exportedAt) opts.exportedAt = data.exportedAt;
    if (data.projectId) opts.projectId = data.projectId;
    const pkg = H.exportPackage(H.modelFrom(imp), opts), out = outFile || (String(pkg.project.name).replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'SEMS-project') + '-handoff.json';
    write(out, pkg);
    console.log('WRITTEN: ' + out + '\n' + describe(pkg));
  } else if (cmd === 'import') {
    const imp = H.importPackage(data);
    console.log('READ: ' + file + '\n' + describe(imp.package));
    console.log('  opens as   ' + (imp.exact ? 'the SEMS project exactly as it was saved' : 'a new structural project started from the electrical design') + ': ' + imp.layout.length + ' row' + (imp.layout.length === 1 ? '' : 's') + ', ' + imp.layout.reduce((a, r) => a + r.length, 0) + ' sections');
    imp.notes.forEach(n => console.log('  note       ' + n));
    if (outFile) { write(outFile, { form: imp.form, layout: imp.layout, structural: imp.structural, moduleName: imp.moduleName, electrical: imp.electrical }); console.log('WRITTEN: ' + outFile + ' (SEMS project inputs)'); }
  } else {
    const rt = H.roundTrip(data);
    if (rt.differences.length) { console.error('ROUND TRIP NOT CLEAN: ' + rt.differences.length + ' difference' + (rt.differences.length === 1 ? '' : 's') + '\n' + rt.differences.slice(0, 20).map(d => '  ' + d.path + ': ' + JSON.stringify(d.was) + ' -> ' + JSON.stringify(d.now)).join('\n')); process.exit(1); }
    console.log('ROUND TRIP CLEAN: exported, read back and exported again with no difference.\n' + describe(rt.package));
  }
} catch (e) {
  console.error((e.code === 'SEMS_HANDOFF_INVALID' ? 'REJECTED: ' : 'ERROR: ') + e.message);
  process.exit(1);
}
