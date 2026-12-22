#!/usr/bin/env node
// Seed candidate checker — HTTP status + robots.txt ONLY. Page bodies are discarded (curl -o /dev/null); nothing is stored.
// Input : docs/_work/cand-*.json  (candidate URLs that appeared in WebSearch results)
// Output: docs/_work/checked.json  (consumed by scripts/build-seeds.mjs)
// Politeness: one request at a time per host, 2 s apart. No browser, no VPN.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { robotsAllows } from '../collector/src/lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WORK = path.join(ROOT, 'docs/_work');
const UA = 'recipe-seed-check/1.0 (status+robots only)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function curlStatus(url) {
  const r = spawnSync('curl', ['-sS', '-L', '--max-redirs', '5', '--max-time', '25', '-A', UA, '-o', '/dev/null', '-w', '%{http_code}|%{url_effective}|%{size_download}|%{num_redirects}', url], { encoding: 'utf8' });
  if (r.status !== 0) return { status: 0, error: (r.stderr || '').trim().slice(0, 80) || 'curl failed' };
  const [status, finalUrl, size, redirects] = r.stdout.trim().split('|');
  return { status: Number(status), final_url: finalUrl, size: Number(size), redirects: Number(redirects) };
}
function curlText(url) {
  const r = spawnSync('curl', ['-sS', '-L', '--max-time', '15', '-A', UA, '-w', '\n%{http_code}', url], { encoding: 'utf8', maxBuffer: 2e6 });
  if (r.status !== 0) return null;
  const i = r.stdout.lastIndexOf('\n');
  return Number(r.stdout.slice(i + 1)) === 200 ? r.stdout.slice(0, i) : '';
}

export function classify(c, res, robotsOk) {
  if (robotsOk === false) return { verdict: 'blocked', reason: 'robots.txt が User-agent:* でこのパスを Disallow' };
  if (res.status === 0) return { verdict: 'blocked', reason: `タイムアウト/接続失敗 (${res.error})` };
  if (res.status === 403 || res.status === 429 || res.status === 401) return { verdict: 'blocked', reason: `HTTP ${res.status}（ボット対策/アクセス制限の可能性）` };
  if (res.status === 404 || res.status === 410) return { verdict: 'blocked', reason: `HTTP ${res.status}（ページ消滅）` };
  if (res.status >= 400) return { verdict: 'blocked', reason: `HTTP ${res.status}` };
  const fu = new URL(res.final_url);
  if (/login|passport|signin|sign-in|captcha|verify|\/404|error|denied/i.test(fu.pathname + fu.search)) return { verdict: 'blocked', reason: `ログイン/検証/エラーページへ転送 (${fu.pathname})` };
  if (fu.pathname === '/' && new URL(c.url).pathname !== '/') return { verdict: 'blocked', reason: 'トップへ転送（ソフト404の疑い）' };
  if (res.size < 3000) return { verdict: 'blocked', reason: `本文が極小 (${res.size} B): ボット対策の検証画面/ソフト404の疑い` };
  return { verdict: 'valid', reason: res.final_url !== c.url ? `HTTP ${res.status}（${res.redirects} 回転送）` : `HTTP ${res.status}` };
}

async function main() {
  const prev = fs.existsSync(path.join(WORK, 'checked.json')) ? JSON.parse(fs.readFileSync(path.join(WORK, 'checked.json'), 'utf8')) : [];
  const done = new Set(prev.map((x) => x.url));
  const cands = [];
  const seen = new Set(done);
  for (const f of fs.readdirSync(WORK).filter((n) => /^cand-[a-z]+\d*\.json$/.test(n)).sort()) {
    const k = f.match(/^cand-([a-z]+)\d*\.json$/)[1];
    for (const c of JSON.parse(fs.readFileSync(path.join(WORK, f), 'utf8'))) if (!seen.has(c.url) && /^https:\/\//.test(c.url)) { seen.add(c.url); cands.push({ ...c, macro_region: k }); }
  }
  console.log(`${prev.length} already checked, ${cands.length} new candidate(s)`);
  const byHost = new Map();
  for (const c of cands) { const h = new URL(c.url).host; (byHost.get(h) ?? byHost.set(h, []).get(h)).push(c); }
  const out = [...prev];
  await Promise.all([...byHost.entries()].map(async ([host, list]) => {
    const robots = curlText(`https://${host}/robots.txt`);
    for (const c of list) {
      const allowed = robots == null ? null : robotsAllows(robots, new URL(c.url).pathname);
      const res = allowed === false ? { status: null } : curlStatus(c.url);
      const v = classify(c, res, allowed);
      out.push({ ...c, http_status: res.status ?? null, final_url: res.final_url ?? null, size: res.size ?? null, robots: allowed === null ? 'unreachable' : allowed ? 'allowed' : 'disallowed', ...v });
      console.log(`${v.verdict.padEnd(7)} ${String(res.status ?? '-').padEnd(4)} ${c.url}`);
      await sleep(2000);
    }
  }));
  out.sort((a, b) => a.macro_region.localeCompare(b.macro_region) || a.url.localeCompare(b.url));
  fs.writeFileSync(path.join(WORK, 'checked.json'), JSON.stringify(out, null, 2) + '\n');
  console.log(`checked ${out.length}: valid=${out.filter((x) => x.verdict === 'valid').length} blocked=${out.filter((x) => x.verdict === 'blocked').length}`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
