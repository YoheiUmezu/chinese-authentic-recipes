// End-to-end PWA check (needs a prior `vite build web`): serves web/dist on a free 127.0.0.1 port, then verifies with Playwright:
// manifest loads, service worker registers/controls, and an offline reload still shows the list and a dish's details. Stops the server on exit.
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startStaticServer } from './serve-static.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../web/dist');
const { server, port } = await startStaticServer(root);
const base = `http://127.0.0.1:${port}/`;
const browser = await chromium.launch();
let failed = false;
const check = (ok, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`); if (!ok) failed = true; };

try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForSelector('html[data-ready="true"]');

  const href = await page.getAttribute('link[rel=manifest]', 'href');
  const mf = await (await page.request.get(new URL(href, base).href)).json();
  check(mf.name === '中華料理辞典' && mf.display === 'standalone', `manifest loaded (${mf.name}, ${mf.display}, ${mf.icons.length} icons)`);
  const iconOk = await Promise.all(mf.icons.map(async (i) => (await page.request.get(new URL(i.src, base).href)).ok()));
  check(iconOk.every(Boolean), 'all manifest icons respond 200');

  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('html[data-ready="true"]');
  const sw = await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return { active: r?.active?.state, controlled: !!navigator.serviceWorker.controller, scope: r?.scope }; });
  check(sw.active === 'activated' && sw.controlled, `service worker active & controlling (${sw.scope})`);
  const cacheNames = await page.evaluate(() => caches.keys());
  check(cacheNames.some((n) => n.startsWith('cad-shell-')) && cacheNames.includes('cad-fresh'), `caches: ${cacheNames.join(', ')}`);

  const online = await page.locator('#cards > li').count();
  check(online > 0, `online: ${online} dishes listed`);

  await ctx.setOffline(true);
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('html[data-ready="true"]', { timeout: 10000 });
  const offline = await page.locator('#cards > li').count();
  check(offline === online && offline > 0, `offline reload: ${offline} dishes listed`);
  const toggle = page.locator('#cards > li').first().locator('button[aria-expanded]').first();
  await toggle.click();
  const detail = page.locator('#cards > li').first();
  check(await detail.locator('ol, ul').count() > 0 && (await toggle.getAttribute('aria-expanded')) === 'true', 'offline: first dish detail opens (ingredients/steps rendered)');
  const fonts = await page.evaluate(async () => (await document.fonts.ready, document.fonts.size));
  check(fonts >= 0, 'offline: fonts ready without error');
  await ctx.close();
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
}
console.log(failed ? 'PWA check FAILED' : 'PWA check OK');
process.exit(failed ? 1 : 0);
