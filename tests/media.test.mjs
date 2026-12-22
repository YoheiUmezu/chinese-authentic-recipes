import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { ROOT, tmp, readJson } from './helpers.mjs';
import { main as upload, offendingKeys, listMedia, KEY_RE, KEY_PREFIX } from '../media/upload-r2.mjs';

const MEDIA = path.join(ROOT, 'web/public/media');

test('every generated image sits under chinese/ and every recipe/ingredient image_key exists as a WebP', async () => {
  const recipes = readJson('web/public/data/recipes.json');
  const ings = readJson('web/public/data/ingredients.json');
  for (const r of recipes) assert.ok(fs.existsSync(path.join(MEDIA, r.image_key)), r.image_key);
  for (const i of Object.values(ings)) assert.ok(fs.existsSync(path.join(MEDIA, i.image_key)), i.image_key);
  const items = listMedia(MEDIA);
  assert.ok(items.length >= 140);
  assert.deepEqual(offendingKeys(items), []);
  assert.ok(items.every((it) => KEY_RE.test(it.key)));
  const meta = await sharp(path.join(MEDIA, recipes[0].image_key)).metadata();
  assert.equal(meta.format, 'webp');
  assert.ok(fs.existsSync(path.join(MEDIA, 'chinese/fallbacks/recipe.webp')));
  assert.equal(fs.readdirSync(MEDIA).join(','), 'chinese', 'only the chinese/ prefix directory exists at the media root');
});

const capture = () => { const lines = []; return { lines, log: (x) => lines.push(String(x)) }; };

test('uploader: dry-run by default (no network, no credentials needed)', async () => {
  const c = capture();
  const code = await upload([], {}, c.log);
  assert.equal(code, 0);
  const out = c.lines.join('\n');
  assert.match(out, /DRY RUN/);
  assert.match(out, /would upload {2}chinese\//);
  assert.ok(!/would upload {2}(?!chinese\/)/.test(out));
});

test('uploader: --live without credentials is refused', async () => {
  const c = capture();
  assert.equal(await upload(['--live'], {}, c.log), 2);
  assert.match(c.lines.join('\n'), /missing environment variables/);
});

test('uploader: refuses any key outside chinese/ (exit 3, nothing uploaded)', async () => {
  const dir = tmp('media-');
  fs.mkdirSync(path.join(dir, 'recipes'), { recursive: true });
  fs.copyFileSync(path.join(MEDIA, 'chinese/fallbacks/recipe.webp'), path.join(dir, 'recipes/italian-pasta.webp'));
  for (const extra of [['--dry-run'], ['--live'], []]) {
    const c = capture();
    const code = await upload(['--dir', dir, ...extra], { R2_ACCOUNT_ID: 'x', R2_ACCESS_KEY_ID: 'x', R2_SECRET_ACCESS_KEY: 'x', R2_BUCKET: 'x' }, c.log);
    assert.equal(code, 3);
    assert.match(c.lines.join('\n'), /REFUSED/);
  }
  // a chinese/ dir containing one stray key is refused as a whole
  const mixed = tmp('media-');
  fs.mkdirSync(path.join(mixed, 'chinese/recipes'), { recursive: true });
  fs.mkdirSync(path.join(mixed, 'recipes'), { recursive: true });
  fs.copyFileSync(path.join(MEDIA, 'chinese/fallbacks/recipe.webp'), path.join(mixed, 'chinese/recipes/ok-dish.webp'));
  fs.copyFileSync(path.join(MEDIA, 'chinese/fallbacks/recipe.webp'), path.join(mixed, 'recipes/stray.webp'));
  assert.equal(await upload(['--dir', mixed], {}, () => {}), 3);
  // the pointed-at directory must be the media root, not chinese/ itself (keys would lack the prefix)
  assert.equal(await upload(['--dir', path.join(MEDIA, 'chinese')], {}, () => {}), 3);
});

test('uploader: key rules', () => {
  assert.equal(KEY_PREFIX, 'chinese/');
  for (const ok of ['chinese/recipes/mapo-doufu.webp', 'chinese/ingredients/pork-belly.webp', 'chinese/fallbacks/recipe.webp']) assert.match(ok, KEY_RE);
  for (const bad of ['recipes/mapo-doufu.webp', 'italian/recipes/x.webp', 'chinese/../recipes/x.webp', 'chinese/recipes/X.webp', 'chinese/other/x.webp', 'chinese/recipes/x.png', '/chinese/recipes/x.webp']) assert.doesNotMatch(bad, KEY_RE);
});

test('uploader source has no delete operation of any kind', () => {
  const src = fs.readFileSync(path.join(ROOT, 'media/upload-r2.mjs'), 'utf8');
  assert.doesNotMatch(src, /delete/i);
  assert.doesNotMatch(src, /DeleteObject|RemoveObject|rm\s+-|unlink|rmSync/);
  assert.match(src, /PutObjectCommand/);
});

test('web config points samples at local /media; production URL documented but not active', () => {
  const cfg = fs.readFileSync(path.join(ROOT, 'web/public/config.js'), 'utf8');
  assert.match(cfg, /R2_BASE_URL:\s*"\/media"/);
});
