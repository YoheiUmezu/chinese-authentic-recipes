import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import { ROOT, tmp } from './helpers.mjs';
import { defaultSourceDir } from '../pipeline/lib/paths.mjs';

const sh = (script, args = [], env = {}) => spawnSync('bash', [path.join(ROOT, script), ...args], { encoding: 'utf8', env: { ...process.env, ...env } });
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// A fake `docker` that records every invocation and prints canned listings (including foreign resources).
function fakeDocker() {
  const dir = tmp('fakedocker-');
  const log = path.join(dir, 'calls.log');
  fs.writeFileSync(path.join(dir, 'docker'), `#!/usr/bin/env bash
echo "$*" >> "${log}"
case "$1 $2" in
  "ps -a") printf 'chinese-recipes-collector\\nchinese-recipes-gluetun\\nitalian-recipes-collector\\nchinese-recipes-pump\\n' ;;
  "volume ls") printf 'chinese-recipes_raw\\nitalian-recipes_raw\\nsomething\\n' ;;
  "network ls") printf 'chinese-recipes_default\\nbridge\\n' ;;
  "image ls") printf 'chinese-recipes-collector:local\\nqmcgaw/gluetun:v3\\nnode:22\\nitalian-recipes-collector:local\\n' ;;
esac
exit 0
`, { mode: 0o755 });
  return { dir, log };
}

test('cleanup-docker: scope listing', () => {
  const r = sh('scripts/cleanup-docker.sh', ['--list-targets']);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /chinese-recipes-\*/);
  assert.match(r.stdout, /chinese-recipes-collector:local/);
  assert.match(r.stdout, /never-removed=qmcgaw\/gluetun/);
});

test('cleanup-docker: dry-run by default removes nothing; apply removes only chinese-recipes names', () => {
  const f = fakeDocker();
  const env = { PATH: `${f.dir}:${process.env.PATH}` };
  const dry = sh('scripts/cleanup-docker.sh', [], env);
  assert.equal(dry.status, 0, dry.stderr);
  assert.match(dry.stdout, /DRY-RUN/);
  const dryCalls = fs.readFileSync(f.log, 'utf8');
  assert.doesNotMatch(dryCalls, /(^|\n)(rm|rmi|volume rm|network rm)\b/, 'dry-run must only list');
  assert.match(dry.stdout, /would remove container: chinese-recipes-collector/);

  fs.writeFileSync(f.log, '');
  const app = sh('scripts/cleanup-docker.sh', ['--apply'], env);
  assert.equal(app.status, 0, app.stderr);
  const removed = fs.readFileSync(f.log, 'utf8').split('\n').filter((l) => /^(rm|rmi|volume rm|network rm)\b/.test(l));
  assert.ok(removed.length >= 4);
  for (const l of removed) assert.match(l, /chinese-recipes[-_:]/, l);
  const all = removed.join('\n');
  assert.doesNotMatch(all, /qmcgaw|italian|node:22|bridge|something/);
  assert.match(all, /rmi chinese-recipes-collector:local/);
});

test('cleanup-docker source: no prune, no wildcard rm, no unconditional removal', () => {
  const src = read('scripts/cleanup-docker.sh');
  assert.doesNotMatch(src, /\bprune\b(?!\s*commands)/i.source ? /docker\s+\S*\s*prune|system\s+prune|image\s+prune|volume\s+prune|container\s+prune/ : /x/);
  assert.doesNotMatch(src, /docker\s+(rm|rmi)\s+\$\(docker/);
  assert.doesNotMatch(src, /--all|-a\s+-q|\|\s*xargs/);
});

test('serve-tailscale: default port 8091, dry-run with a fake tailscale, never 0.0.0.0 / loopback', () => {
  const dir = tmp('fakets-');
  const mk = (ip) => { fs.writeFileSync(path.join(dir, 'tailscale'), `#!/usr/bin/env bash\necho ${ip}\n`, { mode: 0o755 }); };
  const env = { PATH: `${dir}:${process.env.PATH}` };
  mk('100.64.1.2');
  const ok = sh('scripts/serve-tailscale.sh', ['--dry-run', '--no-build'], env);
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /http:\/\/100\.64\.1\.2:8091\//);
  assert.match(sh('scripts/serve-tailscale.sh', ['--dry-run', '--no-build', '--port', '9000'], env).stdout, /:9000\//);
  for (const bad of ['0.0.0.0', '127.0.0.1']) { mk(bad); const r = sh('scripts/serve-tailscale.sh', ['--dry-run', '--no-build'], env); assert.notEqual(r.status, 0); assert.match(r.stderr, /refusing/); }
  mk('not-an-ip'); assert.notEqual(sh('scripts/serve-tailscale.sh', ['--dry-run', '--no-build'], env).status, 0);
  assert.notEqual(sh('scripts/serve-tailscale.sh', ['--dry-run', '--port', 'abc'], env).status, 0);
  assert.doesNotMatch(read('scripts/serve-tailscale.sh'), /tailscale\s+serve|tailscale\s+funnel/);
});

test('static server refuses wildcard binds', async () => {
  const { startStaticServer } = await import('../scripts/serve-static.mjs');
  await assert.rejects(() => Promise.resolve().then(() => startStaticServer(ROOT, { host: '0.0.0.0' })), /wildcard/);
  await assert.rejects(() => Promise.resolve().then(() => startStaticServer(ROOT, { host: '::' })), /wildcard/);
});

test('docker compose / Dockerfile are scoped to this project and never publish ports on all interfaces', () => {
  const c = read('collector/docker-compose.yml');
  assert.match(c, /^name:\s*chinese-recipes/m);
  assert.match(c, /chinese-recipes-collector:local/);
  assert.doesNotMatch(c, /container_name:[ \t]+(?!chinese-recipes-)/);
  assert.doesNotMatch(c, /0\.0\.0\.0/);
  assert.match(read('collector/Dockerfile'), /project="chinese-recipes"/);
  const env = read('collector/.env.example');
  assert.doesNotMatch(env, /=[A-Za-z0-9+/]{40,}/, '.env.example must only hold placeholders');
});

test('.gitignore keeps secrets, raw data, build output and screenshots out of git', () => {
  const g = read('.gitignore');
  for (const p of ['.env', 'raw/', 'node_modules', 'web/dist', 'screenshots/', '*.sqlite']) assert.ok(g.includes(p), p);
  // PUBLIC repo: third-party-derived content (curated recipes, exported dataset, collected photos) must never be committed
  for (const p of ['data/collected/', 'web/public/data/recipes.json', 'web/public/data/ingredients.json', 'web/public/media/chinese/recipes/']) assert.ok(g.split('\n').includes(p), p);
});

test('default pipeline source switches to data/collected when it holds records; the sample cannot overwrite served output', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'src-'));
  fs.mkdirSync(path.join(root, 'data/source'), { recursive: true });
  assert.equal(defaultSourceDir(root), path.join(root, 'data/source'));
  fs.mkdirSync(path.join(root, 'data/collected'));
  assert.equal(defaultSourceDir(root), path.join(root, 'data/source'), 'empty data/collected does not count');
  fs.writeFileSync(path.join(root, 'data/collected/x.json'), '[]');
  assert.equal(defaultSourceDir(root), path.join(root, 'data/collected'));
  assert.match(read('scripts/run-all.sh'), /data\/collected/);
});

test('seed-status doc lists all four regions with valid/blocked counts', () => {
  const d = read('docs/seed-status.md');
  for (const m of ['north', 'south', 'west', 'east']) assert.match(d, new RegExp(m, 'i'));
  assert.match(d, /valid/i);
  assert.match(d, /blocked/i);
});
