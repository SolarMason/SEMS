/* SEMS — the inverter catalog, for MODELLING CONSISTENCY ONLY.

   SEMS is structural only: it sizes no inverter, draws no single-line diagram and checks nothing electrical. This file
   exists so that an inverter named in a project is the SAME ENTITY in SEMS and in Solar Mason: the same unified ID
   (inv_<ULID>, docs/UNIFIED-BACKEND.md), the same family, the same model names, the same price row.

   The catalog is data/ppnl-approved-inverters.json: the PPL Electric Utilities Approved Smart Inverter List, grouped into
   datasheet families. A family has the ID; a model name is a natural key and is never the ID.

   Prices: an inverter is bought-in equipment, so it is priced by the shared equipment source
   (site/data/equipment-prices.json), never on the SEMS admin page. The rule is SEMSPrices.RULE: cost x 1.22 in the base
   year, x 1.10 for each year after. A family with no reputable public price has NO row: it is "on request", never a guess.

     SEMSInverters.check(doc)            -> { ok, errors[], families, models, manufacturers, rows }
     SEMSInverters.index(doc)            -> { byId, bySlug, byModel, families }
     SEMSInverters.resolve(index, item)  -> { family, model, matchedBy: 'id' | 'model' | null }   item: an id, a model name or a hand-off inverter
     SEMSInverters.priceRows(doc)        -> the catalog's priced representative models as equipment price rows
     SEMSInverters.priceKeys(id, prices) -> the price keys of one family in an equipment price document */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.SEMSInverters = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const ID_RE = /^inv_[0-9a-hjkmnp-tv-z]{26}$/, SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
  const norm = s => String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]+/g, '');
  const pos = v => typeof v === 'number' && isFinite(v) && v > 0;

  /* Is this a sound catalog? Every problem is listed; nothing is repaired. */
  function check(doc) {
    const errors = [], say = m => errors.push(m), out = { ok: false, errors: errors, families: 0, models: 0, manufacturers: 0, rows: 0 };
    if (!doc || typeof doc !== 'object' || !Array.isArray(doc.families)) { say('not an inverter catalog: no families list'); return out; }
    const ids = new Set(), slugs = new Set(), models = new Map(), makers = new Set();
    doc.families.forEach((f, i) => { const at = 'family ' + (f && f.slug ? f.slug : '#' + i);
      if (!f || typeof f !== 'object') { say(at + ': not an object'); return; }
      if (!ID_RE.test(String(f.id))) say(at + ': id is not inv_ plus a 26-character lower-case ULID'); else if (ids.has(f.id)) say(at + ': id used twice'); ids.add(f.id);
      if (!SLUG_RE.test(String(f.slug))) say(at + ': slug is not lower-case words joined by hyphens'); else if (slugs.has(f.slug)) say(at + ': slug used twice'); slugs.add(f.slug);
      if (!f.name || !f.manufacturer || !f.type) say(at + ': name, manufacturer and type are all needed'); else makers.add(f.manufacturer);
      if (!Array.isArray(f.models) || !f.models.length) { say(at + ': no models'); return; }
      f.models.forEach(m => { if (!m || typeof m.model !== 'string' || !m.model.trim()) { say(at + ': a model without a name'); return; }
        if (ID_RE.test(m.model)) say(at + ': model "' + m.model + '" looks like an ID; a model name is never the ID');
        const k = norm(m.model); if (models.has(k)) say(at + ': model "' + m.model + '" is also in family ' + models.get(k)); models.set(k, f.slug);
        if (!Array.isArray(m.nameplateKw) || !m.nameplateKw.length || !m.nameplateKw.every(pos)) say(at + ': model "' + m.model + '" has no nameplate kW'); });
      out.rows += +f.pplListRows || 0;
      const p = f.pricing; if (!p || typeof p !== 'object' || !p.status) say(at + ': no pricing status');
      else entries(f).forEach(e => { if (!pos(e.meanUsd)) say(at + ': a priced entry without a cost'); if (!e.representativeModel) say(at + ': a priced entry without its representative model'); });
      if (p && p.status === 'TBD' && (p.meanUsd != null || (p.samples || []).length)) say(at + ': marked TBD but carries a price'); });
    out.families = doc.families.length; out.models = models.size; out.manufacturers = makers.size;
    const s = doc.source || {};
    if (s.families != null && s.families !== out.families) say('the catalog says ' + s.families + ' families and holds ' + out.families);
    if (s.uniqueModels != null && s.uniqueModels !== out.models) say('the catalog says ' + s.uniqueModels + ' models and holds ' + out.models);
    if (s.manufacturers != null && s.manufacturers !== out.manufacturers) say('the catalog says ' + s.manufacturers + ' manufacturers and holds ' + out.manufacturers);
    if (s.rows != null && s.rows !== out.rows) say('the catalog says ' + s.rows + ' list rows and its families add up to ' + out.rows);
    out.ok = errors.length === 0; return out;
  }

  /* The priced representative models of a family: none (TBD), one, or several. */
  function entries(f) { const p = (f && f.pricing) || {}; if (Array.isArray(p.entries)) return p.entries.filter(e => e && e.meanUsd != null); return p.meanUsd != null ? [p] : []; }

  function index(doc) {
    const byId = {}, bySlug = {}, byModel = {};
    (doc.families || []).forEach(f => { byId[f.id] = f; bySlug[f.slug] = f; (f.models || []).forEach(m => { byModel[norm(m.model)] = { family: f, model: m }; }); });
    return { byId: byId, bySlug: bySlug, byModel: byModel, families: (doc.families || []).slice() };
  }

  /* Which catalog entity is this? By ID first, then by exact model name (case, spaces and punctuation ignored).
     No guessing: a name that is only similar to a model does not match. */
  function resolve(ix, item) {
    const none = { family: null, model: null, matchedBy: null }; if (!ix || item == null) return none;
    const id = typeof item === 'string' ? item : item.id || item.inverterId, name = typeof item === 'string' ? item : item.model;
    if (typeof id === 'string' && ix.byId[id]) { const f = ix.byId[id], m = name && ix.byModel[norm(name)]; return { family: f, model: m && m.family === f ? m.model : null, matchedBy: 'id' }; }
    const hit = name && norm(name) ? ix.byModel[norm(name)] : null; return hit ? { family: hit.family, model: hit.model, matchedBy: 'model' } : none;
  }

  /* The catalog's prices as rows of the shared equipment price file. One row for each priced representative model:
     key inverter.<family id>, or inverter.<family id>.<n> when a family has several. cost is the mean of the listings the
     catalog records; price is cost x markup in the base year, to the cent. Families marked TBD give no row. */
  function priceRows(doc, rule) {
    const r = rule || { markup: 1.22, baseYear: 2026 }, out = {};
    (doc.families || []).forEach(f => { const es = entries(f); es.forEach((e, i) => {
      out['inverter.' + f.id + (es.length > 1 ? '.' + (i + 1) : '')] = { price: Math.round(e.meanUsd * r.markup * 100) / 100, cost: e.meanUsd, unit: 'each', inverterId: f.id, family: f.slug, representativeModel: e.representativeModel, samples: e.sampleCount != null ? e.sampleCount : (e.samples || []).length || null }; }); });
    return out;
  }
  function priceKeys(id, prices) { return Object.keys(prices || {}).filter(k => k === 'inverter.' + id || k.indexOf('inverter.' + id + '.') === 0); }

  return { ID_RE: ID_RE, check: check, index: index, resolve: resolve, entries: entries, priceRows: priceRows, priceKeys: priceKeys, norm: norm };
});
