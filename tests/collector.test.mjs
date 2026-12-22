import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, tmp } from './helpers.mjs';
import { parseSeeds } from '../collector/src/lib.mjs';
import { runCollect, fixtureFetchers } from '../collector/src/collect.mjs';
import { decide, parseCountry } from '../collector/src/vpn-check.mjs';
import { findCountryId, pickPeers, exportLines, recommendationsUrl, main as peerMain } from '../collector/fetch-nord-us-peer.mjs';
import { extractRecipeFromHtml } from '../pipeline/lib/extract.mjs';

test('seeds.txt parses: commented-out blocked candidates are not collected', () => {
  const seeds = parseSeeds(fs.readFileSync(path.join(ROOT, 'collector/seeds.txt'), 'utf8'));
  assert.ok(seeds.length >= 48, `expected ≥48 seeds, got ${seeds.length}`);
  assert.ok(seeds.every((s) => /^https:\/\//.test(s.url)));
  assert.ok(!seeds.some((s) => /meishichina|xiachufang|douguo|xinshipu/.test(s.url)), 'blocked hosts must stay commented out');
});

test('fixture dry-run: fetches pages from fixtures only, writes manifest, is idempotent', async () => {
  const rawDir = tmp();
  const seeds = parseSeeds(fs.readFileSync(path.join(ROOT, 'collector/fixtures/seeds.fixture.txt'), 'utf8'));
  const f = fixtureFetchers(path.join(ROOT, 'collector/fixtures'));
  const realFetch = globalThis.fetch;
  globalThis.fetch = () => { throw new Error('network used in dry-run'); };
  try {
    const stats = await runCollect({ seeds, rawDir, fetchPage: f.fetchPage, fetchImage: f.fetchImage, mode: 'dry-run', log: () => {} });
    assert.ok(stats.fetched >= 3);
    assert.ok(stats.failed >= 1, 'the fixture list contains one unreachable URL');
  } finally { globalThis.fetch = realFetch; }
  const manifest = JSON.parse(fs.readFileSync(path.join(rawDir, 'manifest.json'), 'utf8'));
  assert.ok(Object.values(manifest.entries).some((e) => e.status === 'ok'));
  const again = await runCollect({ seeds, rawDir, fetchPage: f.fetchPage, fetchImage: f.fetchImage, mode: 'dry-run', log: () => {} });
  assert.equal(again.fetched, 0);
  assert.ok(again.skipped >= 3);
});

test('collect: HTTP 429/403 blocks only that host; its remaining seeds are skipped with no request, others continue', async () => {
  const rawDir = tmp();
  const seeds = [{ url: 'https://a.example/1' }, { url: 'https://a.example/2' }, { url: 'https://b.example/1' }, { url: 'https://c.example/1' }, { url: 'https://a.example/3' }];
  const requested = [];
  const fetchPage = async (url) => {
    requested.push(url);
    if (url.startsWith('https://a.example')) return { status: 429, html: '' };
    if (url.startsWith('https://b.example')) return { status: 403, html: '' };
    return { status: 200, html: '<html><title>ok</title><body>hi</body></html>', finalUrl: url };
  };
  const stats = await runCollect({ seeds, rawDir, fetchPage, fetchImage: async () => null, log: () => {} });
  assert.deepEqual(requested, ['https://a.example/1', 'https://b.example/1', 'https://c.example/1']);
  assert.equal(stats.aborted, false);
  assert.equal(stats.fetched, 1);
  assert.equal(stats.skippedBlocked, 2);
  assert.deepEqual([...stats.blockedHosts].sort(), ['a.example', 'b.example']);
  const m = JSON.parse(fs.readFileSync(path.join(rawDir, 'manifest.json'), 'utf8')).entries;
  assert.equal(m['https://a.example/1'].error, 'HTTP 429');
  assert.equal(m['https://a.example/2'].status, 'skipped-host-blocked');
  assert.equal(m['https://a.example/3'].status, 'skipped-host-blocked');
  assert.equal(m['https://c.example/1'].status, 'ok');
});

test('extract: Simplified JSON-LD, Traditional JSON-LD, and fallback HTML', () => {
  const read = (n) => fs.readFileSync(path.join(ROOT, 'collector/fixtures', n), 'utf8');
  const a = extractRecipeFromHtml(read('mapo-doufu.html'), { url: 'https://fixtures.example/recipe/mapo-doufu' });
  const b = extractRecipeFromHtml(read('lurou-fan.html'), { url: 'https://fixtures.example/recipe/lurou-fan' });
  const c = extractRecipeFromHtml(read('huiguorou.html'), { url: 'https://fixtures.example/recipe/huiguorou' });
  assert.equal(a.zh_lang, 'zh-Hans');
  assert.equal(b.zh_lang, 'zh-Hant');
  assert.ok(c.title_zh && c.ingredients.length > 0);
});

// ---- US egress decision (the VPN exit is the United States) ----
test('vpn decide: US ok; any other country / disagreement / no answer = abort', () => {
  assert.equal(decide([{ country: 'US' }, { country: 'US' }]).ok, true);
  assert.equal(decide([{ country: 'US' }, { country: null }]).ok, true);
  const jp = decide([{ country: 'JP' }]);
  assert.equal(jp.ok, false);
  assert.match(jp.reason, /expected US/);
  assert.equal(decide([{ country: 'US' }, { country: 'DE' }]).ok, false);
  assert.equal(decide([{ country: null }]).ok, false);
  assert.equal(decide([]).ok, false);
});

test('vpn parseCountry reads plain text and JSON', () => {
  assert.equal(parseCountry('US\n'), 'US');
  assert.equal(parseCountry('{"country_code":"US"}'), 'US');
});

// ---- peer selection from the public API (US only) ----
const PK = 'A'.repeat(43) + '=';
const srv = (o = {}) => ({ hostname: 'us1.nordvpn.com', station: '203.0.113.5', status: 'online', load: 10, locations: [{ country: { code: 'US' } }], technologies: [{ identifier: 'wireguard_udp', metadata: [{ name: 'public_key', value: PK }] }], ...o });

test('fetch-nord-us-peer: country lookup + US/online/WireGuard filtering', () => {
  assert.equal(findCountryId([{ id: 81, code: 'DE' }, { id: 228, code: 'US' }]), 228);
  assert.equal(findCountryId([{ id: 81, code: 'DE' }]), null);
  assert.match(recommendationsUrl(228), /country_id\]=228/);
  const peers = pickPeers([srv(), srv({ hostname: 'de1', locations: [{ country: { code: 'DE' } }] }), srv({ hostname: 'off', status: 'offline' }), srv({ hostname: 'nokey', technologies: [] }), srv({ hostname: 'badip', station: 'x' })]);
  assert.deepEqual(peers.map((p) => p.hostname), ['us1.nordvpn.com']);
  assert.match(exportLines(peers[0]).join('\n'), /VPN_ENDPOINT_IP='203\.0\.113\.5'/);
});

test('fetch-nord-us-peer main: non-zero without a US country; zero with a US peer (mock API)', async () => {
  const io = () => { const o = []; const e = []; return { log: (x) => o.push(x), err: (x) => e.push(x), o, e }; };
  assert.notEqual(await peerMain([], io(), async () => [{ id: 1, code: 'DE' }]), 0);
  const b = io();
  const code = await peerMain([], b, async (url) => (/countries/.test(url) ? [{ id: 228, code: 'US' }] : [srv({ hostname: 'us9.nordvpn.com' })]));
  assert.equal(code, 0);
  assert.match(b.o.join('\n'), /us9\.nordvpn\.com/);
});
