/* Engineer sign-offs of the code values, read from the SEMS price service and handed to the structural module.
   Without the service, or before it answers, nothing is treated as checked beyond what is built in. */
(function () {
  'use strict';
  const KEY = 'sems_signoff_v1', MAX_AGE = 24 * 3600 * 1000;
  let state = 'off', entries = {};
  function endpoint() { const c = window.SEMS_PRICES || {}, e = String(c.endpoint || '').replace(/\/+$/, ''); return /^https?:\/\//.test(e) ? e : ''; }
  function apply(map, s) {
    entries = map || {}; state = s;
    if (window.SEMSStruct && SEMSStruct.setSignoffs) SEMSStruct.setSignoffs(entries);
    try { window.dispatchEvent(new CustomEvent('sems-signoff', { detail: { state: s } })); } catch (e) { /* older browsers: the next recalculation picks it up */ }
  }
  async function load() {
    const ep = endpoint();
    if (!ep) { apply({}, 'off'); return entries; }
    let old = null;
    try { old = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { old = null; }
    /* a remembered copy is used only for a day: a withdrawn sign-off must not live on in a browser */
    if (old && old.entries && Date.now() - old.at < MAX_AGE) apply(old.entries, 'cached');
    try {
      const r = await fetch(ep + '/signoff');
      if (r.ok) { const d = await r.json(), map = (d && d.entries) || {}; try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), entries: map })); } catch (e) {} apply(map, 'live'); }
    } catch (e) { /* offline: keep what we have */ }
    return entries;
  }
  window.SEMSSignoff = { load: load, status: () => state, get: () => entries };
  load();
})();
