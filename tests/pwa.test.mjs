import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { ROOT, tmp } from './helpers.mjs';
import { generateSw, collectPrecache } from '../web/pwa-plugin.mjs';
import { startStaticServer, cacheControl } from '../scripts/serve-static.mjs';

const pub = (p) => path.join(ROOT, 'web/public', p);
const manifest = JSON.parse(fs.readFileSync(pub('manifest.webmanifest'), 'utf8'));

test('manifest: installable fields', () => {
  assert.equal(manifest.name, '中華料理辞典');
  assert.ok(manifest.short_name && manifest.short_name.length <= 12);
  assert.equal(manifest.lang, 'ja');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.display, 'standalone');
  assert.match(manifest.theme_color, /^#[0-9a-f]{6}$/i);
  assert.match(manifest.background_color, /^#[0-9a-f]{6}$/i);
  const html = fs.readFileSync(path.join(ROOT, 'web/index.html'), 'utf8');
  assert.ok(html.includes(`content="${manifest.theme_color}"`), 'manifest theme_color matches <meta name=theme-color>');
});

test('manifest icons: 192/512 × any/maskable exist with the declared size', async () => {
  const want = new Set(['192any', '512any', '192maskable', '512maskable']);
  for (const i of manifest.icons) {
    const meta = await sharp(pub(i.src.replace(/^\//, ''))).metadata();
    assert.equal(`${meta.width}x${meta.height}`, i.sizes);
    assert.equal(meta.format, 'png');
    want.delete(`${i.sizes.split('x')[0]}${i.purpose}`);
  }
  assert.equal(want.size, 0, `missing: ${[...want]}`);
  const apple = await sharp(pub('icons/apple-touch-icon.png')).metadata();
  assert.equal(apple.width, 180);
  assert.ok(fs.existsSync(pub('icons/favicon.svg')) && fs.existsSync(pub('icons/favicon-32.png')));
});

test('index.html links manifest, icons; main.js registers the service worker', () => {
  const html = fs.readFileSync(path.join(ROOT, 'web/index.html'), 'utf8');
  for (const needle of ['rel="manifest"', 'rel="apple-touch-icon"', 'rel="icon"']) assert.ok(html.includes(needle), needle);
  assert.match(fs.readFileSync(path.join(ROOT, 'web/src/main.js'), 'utf8'), /serviceWorker\.register\('\.\/sw\.js'/);
});

function fakeDist(extra = {}) {
  const d = tmp('car-dist-');
  const files = { 'index.html': '<html>', 'config.js': 'x', 'manifest.webmanifest': '{}', 'assets/index-AAAAAAAA.js': 'a', 'assets/index-BBBBBBBB.css': 'b',
    'fonts/f.woff2': 'f', 'icons/icon-192.png': 'i', 'data/recipes.json': '[]', 'media/chinese/fallbacks/recai.webp': 'w', 'media/chinese/recipes/x/hero.webp': 'h', ...extra };
  for (const [f, c] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), c); }
  return d;
}

test('sw generation: precache lists, per-build version, no recipe photos precached', () => {
  const d = fakeDist();
  const { version, shell, fresh } = generateSw(d);
  assert.deepEqual(shell, ['assets/index-AAAAAAAA.js', 'assets/index-BBBBBBBB.css', 'fonts/f.woff2', 'icons/icon-192.png', 'media/chinese/fallbacks/recai.webp']);
  assert.deepEqual(fresh, ['./', 'config.js', 'manifest.webmanifest', 'data/recipes.json']);
  const sw = fs.readFileSync(path.join(d, 'sw.js'), 'utf8');
  assert.ok(sw.includes(`'${version}'`) && !sw.includes('__VERSION__') && !sw.includes('__SHELL__') && !sw.includes('__FRESH__'));
  new Function(sw.replace(/self\.addEventListener/g, '(()=>{})||0&&self.addEventListener')); // syntax check only
  // a changed bundle → new version (so old caches are replaced); unchanged → stable
  assert.equal(collectPrecache(d).version, version);
  fs.writeFileSync(path.join(d, 'assets/index-AAAAAAAA.js'), 'changed');
  assert.notEqual(collectPrecache(d).version, version);
  assert.match(sw, /caches\.delete\(name\)/, 'old shell caches are deleted on activate');
  assert.match(sw, /networkFirst/);
});

test('sw: images cache-first without requiring CORS (opaque accepted), capped', () => {
  const src = fs.readFileSync(path.join(ROOT, 'web/sw.template.js'), 'utf8');
  assert.match(src, /res\.type === 'opaque'/);
  assert.match(src, /IMG_MAX_ENTRIES\s*=\s*\d+/);
  assert.doesNotMatch(src, /mode:\s*'cors'/);
});

test('sw: image fetch result survives cache.put/trim failures; eviction serialized; cap > list size', async () => {
  const src = fs.readFileSync(path.join(ROOT, 'web/sw.template.js'), 'utf8');
  assert.ok(Number(src.match(/IMG_MAX_ENTRIES\s*=\s*(\d+)/)[1]) >= 300);
  const body = src.replace(/self\.addEventListener\([\s\S]*?\n\}\);\n/g, '').replace('const SHELL = __SHELL__;', 'const SHELL = [];').replace('const FRESH = __FRESH__;', 'const FRESH = [];').replace("'__VERSION__'", "'t'");
  const mk = (failPut) => {
    const store = new Map(); let concurrent = 0, maxConcurrent = 0;
    const cache = {
      match: async (u) => store.get(u),
      put: async (u, r) => { if (failPut) throw new Error('QuotaExceededError'); store.set(u, r); },
      delete: async (u) => store.delete(u),
      keys: async () => { concurrent++; maxConcurrent = Math.max(maxConcurrent, concurrent); await new Promise((r) => setTimeout(r, 2)); concurrent--; return [...store.keys()]; },
    };
    return { store, cache, max: () => maxConcurrent };
  };
  class R { constructor(b) { this.b = b; } static error() { return new R('error'); } async text() { return this.b; } }
  const run = async (failPut, n) => {
    const img = mk(failPut), ts = mk(failPut);
    const fakeCaches = { open: async (name) => (name === 'cad-img' ? img.cache : ts.cache) };
    const fakeFetch = async () => ({ type: 'opaque', status: 0, clone() { return this; } });
    const fn = new Function('caches', 'fetch', 'Response', 'self', 'location', `${body}; return { imageCacheFirst };`);
    const { imageCacheFirst } = fn(fakeCaches, fakeFetch, R, { registration: { scope: 'http://x/' } }, { origin: 'http://x' });
    const jobs = [];
    const results = await Promise.all(Array.from({ length: n }, (_, i) => imageCacheFirst({ url: `https://a.r2.dev/chinese/${i}.webp` }, { waitUntil: (p) => jobs.push(p) })));
    await Promise.all(jobs);
    return { results, img };
  };
  const bad = await run(true, 30);
  assert.ok(bad.results.every((r) => r.type === 'opaque'), 'fetched responses are returned even when cache.put throws');
  const ok = await run(false, 450);
  assert.ok(ok.results.every((r) => r.type === 'opaque'));
  assert.equal(ok.img.max(), 1, 'trim sweeps never overlap');
  assert.ok(ok.img.store.size <= 400);
});

test('serve-static: manifest MIME and revalidation headers', async () => {
  const d = fakeDist({ 'sw.js': '//' });
  const { server, port } = await startStaticServer(d);
  try {
    const get = (p) => fetch(`http://127.0.0.1:${port}${p}`);
    const m = await get('/manifest.webmanifest');
    assert.match(m.headers.get('content-type'), /^application\/manifest\+json/);
    for (const p of ['/sw.js', '/index.html', '/', '/manifest.webmanifest', '/config.js', '/data/recipes.json']) {
      assert.equal((await get(p)).headers.get('cache-control'), 'no-cache', p);
    }
    assert.match((await get('/sw.js')).headers.get('content-type'), /javascript/);
    assert.match((await get('/assets/index-AAAAAAAA.js')).headers.get('cache-control'), /immutable/);
  } finally { server.close(); }
  assert.equal(cacheControl('/sw.js'), 'no-cache');
});
