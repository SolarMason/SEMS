/* Shared by every page of the SEMS site.
   1. USA-made filter: a red, white and blue button at the top of every page. When it is on, everything on the
      page marked with an origin other than the United States is removed from view, and so is every catalogue item
      whose origin is not recorded as US-made. SEMS products are US-made and stay. The choice is remembered.
   2. Guidance feed: the home page section is drawn from the shared feed document (the same one Solar Mason
      shows). No guidance text lives in the page.
   Pure parts work in Node for tests: visibleOrigin(), checkFeed(). */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.SEMSSite = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const KEY = 'sems_usa_only';
  /* is an item with this origin shown? Off: everything. On: only what is recorded as US-made. */
  function visibleOrigin(origin, usaOnly) {
    if (!usaOnly) return true;
    if (origin === 'US') return true;
    return !!(origin && typeof origin === 'object' && origin.usMade === true);
  }
  /* A guidance feed document. Returns the cleaned feed, or null if it is not one. Text is kept as text: nothing in
     the feed is ever treated as markup, and only https links are kept. */
  function checkFeed(doc) {
    if (!doc || typeof doc !== 'object' || doc.format !== 'policy-guidance-feed' || !/^1\./.test(String(doc.schemaVersion)) || !Array.isArray(doc.items)) return null;
    const s = v => (typeof v === 'string' ? v.trim() : ''), url = v => (/^https:\/\/[^\s"'<>]+$/.test(s(v)) ? s(v) : '');
    const items = doc.items.filter(x => x && typeof x === 'object' && s(x.title) && s(x.summary)).map(x => ({
      id: s(x.id), title: s(x.title), summary: s(x.summary), appliesTo: Array.isArray(x.appliesTo) ? x.appliesTo.map(s).filter(Boolean) : [], effective: s(x.effective),
      sourceName: s(x.sourceName), sourceUrl: url(x.sourceUrl), updatedAt: s(x.updatedAt), usMadeRelated: x.usMadeRelated === true }));
    return { title: s(doc.title), intro: s(doc.intro), updatedAt: s(doc.updatedAt), source: s(doc.source), items: items };
  }
  if (typeof document === 'undefined') return { visibleOrigin: visibleOrigin, checkFeed: checkFeed };

  const on = () => { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } };
  function css() {
    if (document.getElementById('sems-site-css')) return;
    const st = document.createElement('style'); st.id = 'sems-site-css';
    st.textContent = [
      '.usa-toggle{display:inline-flex;align-items:center;gap:8px;margin-left:14px;padding:6px 12px 6px 6px;border:1.5px solid #1B3A5C;border-radius:999px;background:#fff;color:#1B3A5C;font:700 .78rem/1 Helvetica,Arial,sans-serif;letter-spacing:.02em;cursor:pointer;white-space:nowrap}',
      '.usa-toggle .usa-flag{width:26px;height:18px;border-radius:3px;background:linear-gradient(#B22234 0 33.3%,#fff 33.3% 66.6%,#3C3B6E 66.6%);border:1px solid #cbd5e1;flex:none}',
      '.usa-toggle[aria-pressed="true"]{background:#3C3B6E;border-color:#B22234;color:#fff;box-shadow:0 0 0 2px #fff,0 0 0 4px #B22234}',
      '.usa-toggle:focus-visible{outline:3px solid #B22234;outline-offset:2px}',
      '.usa-toggle.usa-fixed{position:fixed;top:10px;right:10px;z-index:1200}',
      'html.usa-only [data-origin]:not([data-origin="US"]){display:none!important}',
      '.usa-note{display:none;margin:8px 0 0;padding:10px 12px;border:1px solid #B22234;border-left-width:5px;border-radius:6px;background:#fff;color:#1B3A5C;font-size:.8rem}',
      'html.usa-only .usa-note{display:block}',
      '.policy-feed{max-width:1100px;margin:0 auto;padding:0 24px}.policy-feed h2{margin:0 0 6px}.policy-feed .pf-intro{margin:0 0 18px;color:#475569}',
      '.pf-list{list-style:none;margin:0;padding:0;border:1px solid #cbd5e1;border-radius:12px;background:#fff;overflow:hidden}',
      '.pf-item+.pf-item{border-top:1px solid #e2e8f0}.pf-item[hidden]{display:none}',
      '.pf-item summary{display:flex;align-items:center;gap:12px;min-height:52px;padding:12px 16px;cursor:pointer;list-style:none;font-weight:600;color:#1B3A5C;font-size:1rem;line-height:1.35}',
      '.pf-item summary::-webkit-details-marker{display:none}.pf-item summary:hover{background:#f1f5f9}.pf-item summary:focus-visible{outline:3px solid #1B3A5C;outline-offset:-3px}',
      '.pf-title{flex:1 1 auto;min-width:0;overflow-wrap:anywhere}.pf-when{flex:0 0 auto;font-size:.74rem;font-weight:500;color:#475569;white-space:nowrap}',
      '.pf-chev{flex:0 0 auto;width:10px;height:10px;border-right:2px solid #1B3A5C;border-bottom:2px solid #1B3A5C;transform:rotate(45deg);transition:transform .18s ease;margin:-4px 4px 0 0}',
      '.pf-item[open] .pf-chev{transform:rotate(-135deg);margin-top:4px}.pf-item[open] summary{background:#f8fafc}',
      '.pf-body{padding:4px 16px 16px}.pf-body p{margin:0 0 10px;font-size:.92rem;line-height:1.55;color:#1f2937;max-width:75ch;overflow-wrap:anywhere}',
      '.pf-meta{font-size:.76rem;color:#475569;overflow-wrap:anywhere}.pf-meta a{color:#1B3A5C}.pf-foot{margin:14px 0 0;font-size:.76rem;color:#475569}',
      '.pf-more{margin:12px 0 0;min-height:44px;padding:8px 16px;border:1px solid #1B3A5C;border-radius:8px;background:#fff;color:#1B3A5C;font:inherit;font-weight:600;cursor:pointer}',
      '@media (max-width:520px){.policy-feed{padding:0 16px}.pf-when{display:none}}',
      '@media (prefers-reduced-motion:reduce){.pf-chev{transition:none}}'
    ].join('\n');
    document.head.appendChild(st);
  }
  /* the module list in the configurator: an entry is shown only when its origin is recorded as US-made */
  function filterModules(usaOnly) {
    const sel = document.getElementById('panelModel'); if (!sel || typeof PANELS === 'undefined' || typeof originOf !== 'function') return;
    let hidden = 0, total = 0;
    Array.prototype.forEach.call(sel.options, o => { const p = PANELS.find(q => q.id === o.value), show = visibleOrigin(p ? originOf(p) : null, usaOnly); total++; if (!show) hidden++; o.hidden = !show; o.disabled = !show; });
    Array.prototype.forEach.call(sel.querySelectorAll('optgroup'), g => { g.hidden = usaOnly && !Array.prototype.some.call(g.children, o => !o.hidden); });
    let note = document.getElementById('usaModuleNote');
    if (!note) { note = document.createElement('div'); note.id = 'usaModuleNote'; note.className = 'usa-note'; note.setAttribute('role', 'status'); const host = sel.closest('.fi') || sel.parentNode; host.appendChild(note); }
    const cur = sel.options[sel.selectedIndex], curHidden = !!(cur && cur.hidden);
    note.textContent = usaOnly ? 'USA-made only is on. ' + hidden + ' of ' + total + ' modules are hidden because their country of manufacture is not recorded as the United States.' + (hidden === total ? ' No module in the catalogue has a recorded US origin yet.' : '') + (curHidden ? ' The module in this project is one of them: it stays in the project until you choose another.' : '') + ' SEMS racking parts are made in the United States.' : '';
  }
  function apply() {
    const v = on(); document.documentElement.classList.toggle('usa-only', v);
    const b = document.getElementById('usaToggle'); if (b) { b.setAttribute('aria-pressed', v ? 'true' : 'false'); b.title = v ? 'USA-made only is on: content that is not made in the United States is hidden. Click to show everything.' : 'Show only what is made in the United States'; }
    filterModules(v);
    try { window.dispatchEvent(new CustomEvent('sems-usa', { detail: { usaOnly: v } })); } catch (e) { /* older browsers: the class on <html> still applies */ }
  }
  function button() {
    if (document.getElementById('usaToggle')) return;
    const b = document.createElement('button'); b.type = 'button'; b.id = 'usaToggle'; b.className = 'usa-toggle no-print';
    const f = document.createElement('span'); f.className = 'usa-flag'; f.setAttribute('aria-hidden', 'true'); b.appendChild(f); b.appendChild(document.createTextNode('USA-made'));
    b.addEventListener('click', () => { try { localStorage.setItem(KEY, on() ? '0' : '1'); } catch (e) { /* not remembered, still applied below */ document.documentElement.classList.toggle('usa-only'); } apply(); });
    const nav = document.querySelector('.nav-inner'); if (nav) nav.appendChild(b); else { b.classList.add('usa-fixed'); document.body.appendChild(b); }
  }
  /* the guidance section: drawn only from the feed; hidden when the feed has nothing to show */
  async function feed() {
    const box = document.getElementById('policyFeed'); if (!box) return;
    const sec = box.closest('section') || box, cfg = window.SEMS_SITE || {};
    let doc = null; try { const res = await fetch(cfg.policyFeedUrl || 'data/policy-feed.json', { cache: 'no-cache' }); if (res.ok) doc = checkFeed(await res.json()); } catch (e) { doc = null; }
    const draw = () => {
      while (box.firstChild) box.removeChild(box.firstChild);
      const items = doc ? doc.items : [];
      if (!doc || !items.length) { sec.hidden = true; return; }
      sec.hidden = false;
      const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
      if (doc.title) box.appendChild(el('h2', 'section-title', doc.title));
      if (doc.intro) box.appendChild(el('p', 'pf-intro', doc.intro));
      /* an accordion: every item closed until clicked, one open at a time, and only the first few listed */
      const ul = el('div', 'pf-list'), FIRST = 5;
      items.forEach((x, i) => {
        const d = el('details', 'pf-item'), sm = el('summary', ''); d.name = 'sems-guidance'; if (i >= FIRST) d.hidden = true;
        sm.appendChild(el('span', 'pf-title', x.title)); if (x.updatedAt || x.effective) sm.appendChild(el('span', 'pf-when', x.updatedAt || x.effective)); sm.appendChild(el('span', 'pf-chev'));
        d.appendChild(sm);
        const body = el('div', 'pf-body'); body.appendChild(el('p', '', x.summary));
        const meta = el('div', 'pf-meta'), bits = [x.appliesTo.length ? 'Applies to: ' + x.appliesTo.join(', ') : '', x.effective ? 'Effective: ' + x.effective : '', x.updatedAt ? 'Updated: ' + x.updatedAt : ''].filter(Boolean).join(' · ');
        if (bits) meta.appendChild(document.createTextNode(bits + (x.sourceName || x.sourceUrl ? ' · ' : '')));
        if (x.sourceUrl) { const a = el('a', '', x.sourceName || 'Source'); a.href = x.sourceUrl; a.target = '_blank'; a.rel = 'noopener'; meta.appendChild(a); } else if (x.sourceName) meta.appendChild(document.createTextNode(x.sourceName));
        body.appendChild(meta); d.appendChild(body); ul.appendChild(d);
      });
      box.appendChild(ul);
      if (items.length > FIRST) {
        const more = el('button', 'pf-more', 'Show all ' + items.length); more.type = 'button';
        more.addEventListener('click', () => { ul.querySelectorAll('.pf-item[hidden]').forEach(d => { d.hidden = false; }); more.remove(); });
        box.appendChild(more);
      }
      const foot = [doc.source ? 'Feed: ' + doc.source : '', doc.updatedAt ? 'last updated ' + doc.updatedAt : ''].filter(Boolean).join(', '); if (foot) box.appendChild(el('p', 'pf-foot', foot));
    };
    draw();
  }
  function start() { css(); button(); apply(); feed(); setTimeout(() => filterModules(on()), 600); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  return { visibleOrigin: visibleOrigin, checkFeed: checkFeed, usaOnly: on, apply: apply };
});
