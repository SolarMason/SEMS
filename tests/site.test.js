/* Published site: every page in site/ is checked so a broken link, a missing file or a script that
   does not parse is caught before it is deployed. Nothing here touches the structural calculation. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SITE = path.join(__dirname, '..', 'site');
const pages = fs.readdirSync(SITE).filter(f => f.endsWith('.html')).sort();
const read = f => fs.readFileSync(path.join(SITE, f), 'utf8');
const external = u => /^(https?:|mailto:|tel:|data:|javascript:|blob:|\/\/)/i.test(u);
/* addresses built by a script at run time are not plain files */
const dynamic = u => /[${}<>+'"`\s]/.test(u) && !/^[\w./%-]+( [\w./%-]+)*(\.pdf|\.png|\.jpg|\.svg)?([?#].*)?$/.test(u);
/* inline scripts and comments are left out, so only real markup is read */
const markup = html => html.replace(/<!--[\s\S]*?-->/g, '').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, m => m.slice(0, m.indexOf('>') + 1) + '</script>');

function targets(html) {
  const out = [];
  for (const m of markup(html).matchAll(/<(a|link|script|img|iframe|source)\b[^>]*?\s(?:href|src)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    const u = m[2] !== undefined ? m[2] : m[3];
    if (u && !external(u) && !dynamic(u)) out.push({ tag: m[1].toLowerCase(), url: u });
  }
  return out;
}
function resolve(url) {
  let file = url.split('#')[0].split('?')[0];
  try { file = decodeURIComponent(file); } catch (e) { /* keep as written */ }
  if (!file) return null;
  const p = path.join(SITE, file.replace(/^\//, ''));
  /* GitHub Pages serves page.html for /page */
  return [p, p + '.html', path.join(p, 'index.html')].find(x => fs.existsSync(x) && fs.statSync(x).isFile()) || false;
}

test('site: there are pages to check and the home page is one of them', () => {
  assert.ok(pages.length >= 20, 'expected the full site, found ' + pages.length + ' pages');
  assert.ok(pages.includes('index.html'));
});

test('site: every internal link, script, stylesheet and picture points at a file that exists', () => {
  const broken = [];
  let checked = 0;
  pages.forEach(p => targets(read(p)).forEach(t => {
    const r = resolve(t.url);
    if (r === null) return;
    checked++;
    if (!r) broken.push(p + ' -> ' + t.url);
  }));
  assert.ok(checked > 100, 'too few links found (' + checked + '): the scan is not reading the pages');
  assert.deepEqual(broken, []);
});

test('site: a link to a place on a page (#name) finds that place', () => {
  const idsOf = {};
  const ids = f => idsOf[f] || (idsOf[f] = new Set([...read(f).matchAll(/\s(?:id|name)\s*=\s*["']([^"']+)["']/g)].map(m => m[1])));
  const missing = [];
  pages.forEach(p => targets(read(p)).filter(t => t.tag === 'a' && t.url.includes('#')).forEach(t => {
    const hash = t.url.split('#')[1];
    if (!hash || hash === 'top') return;
    const r = t.url.startsWith('#') ? path.join(SITE, p) : resolve(t.url);
    if (!r || !r.endsWith('.html')) return;
    /* places made by a script after the page loads cannot be seen here, so the name may appear anywhere in the page */
    const f = path.basename(r);
    if (!ids(f).has(hash) && !read(f).includes(hash)) missing.push(p + ' -> ' + t.url);
  }));
  assert.deepEqual(missing, []);
});

test('site: every script file on the site parses', () => {
  const dir = path.join(SITE, 'js');
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.js'));
  assert.ok(files.length >= 10);
  files.forEach(f => assert.doesNotThrow(() => new vm.Script(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }), f + ' does not parse'));
});

test('site: every page has a title and says which language it is in', () => {
  pages.forEach(p => {
    const html = read(p);
    assert.match(html, /<title>[^<]+<\/title>/i, p + ' has no title');
    assert.match(html, /<html[^>]*\slang=/i, p + ' has no lang');
  });
});

test('site: the scan itself catches a broken link and ignores outside ones', () => {
  const t = targets('<a href="nope-not-here.html">x</a><a href="https://example.com/a.html">y</a><!-- <a href="old.html"> --><script>var s = \'<a href="made-up.html">\';</script><img src="thumbnails/avans-beam.png">');
  assert.deepEqual(t.map(x => x.url), ['nope-not-here.html', 'thumbnails/avans-beam.png']);
  assert.equal(resolve('nope-not-here.html'), false);
  assert.ok(resolve('thumbnails/avans-beam.png'));
  assert.ok(resolve('contact'), 'a page is found without .html');
});
