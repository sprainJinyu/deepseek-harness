#!/usr/bin/env node
/**
 * 台账预算与链接校验（不依赖上游 package.json，避免合并冲突）。
 * 用法：node local-ledger/check.mjs
 * 退出码：0 = 通过（可能有 WARN）；1 = 有 FAIL。
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { dirname, join, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const L0 = join(ROOT, 'LOCAL_LEDGER.md');
const LED = join(ROOT, 'local-ledger');

const BUDGET = { L0: 8 * 1024, L1: 24 * 1024, L1_HARD: 40 * 1024 };
// 证据密集型：跑现场留下的原始日志本身就大，允许触到硬上限
const DENSE = new Set(['mobile-access.md', 'output-guard.md']);

const errors = [];
const warns = [];
const kb = (n) => (n / 1024).toFixed(1) + 'K';

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (name.endsWith('.md')) out.push(p);
  }
  return out;
}

function slug(heading) {
  return heading
    .replace(/^#+\s*/, '')
    .trim()
    .toLowerCase()
    .replace(/[`*_~]/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-');
}

function anchorsOf(text) {
  const ids = new Set();
  for (const m of text.matchAll(/<a id="([^"]+)"><\/a>/g)) ids.add(m[1]);
  for (const m of text.matchAll(/^#{1,6}\s+(.+)$/gm)) ids.add(slug(m[1]));
  return ids;
}

const files = [L0, ...walk(LED).filter((f) => !f.endsWith('check.mjs'))];
const cache = new Map();
const anchors = (f) => {
  if (!cache.has(f)) cache.set(f, anchorsOf(readFileSync(f, 'utf8')));
  return cache.get(f);
};

let linkCount = 0;
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  const rel = relative(ROOT, file);
  for (const m of text.matchAll(/\[[^\]]*\]\((<[^>]+>|[^)\s]+)\)/g)) {
    const href = m[1].replace(/^<|>$/g, '');
    if (/^(https?:|mailto:|#)/.test(href)) continue;
    linkCount++;
    const [path, frag] = href.split('#');
    const absolute = path.startsWith('/');
    const target = absolute ? path : resolve(dirname(file), path);
    if (!existsSync(target)) {
      if (absolute) warns.push(`${rel}: 仓库外绝对路径已失效 ${path}`);
      else errors.push(`${rel}: 指向不存在的文件 ${href}`);
      continue;
    }
    if (frag && target.endsWith('.md')) {
      const has = anchors(target);
      if (!has.has(frag) && !has.has(decodeURIComponent(frag))) {
        errors.push(`${rel}: 锚点不存在 ${href}`);
      }
    }
  }
}

const sizeL0 = statSync(L0).size;
if (sizeL0 > BUDGET.L0) errors.push(`LOCAL_LEDGER.md ${kb(sizeL0)} 超过 L0 预算 ${kb(BUDGET.L0)}`);

const rows = [];
for (const file of files.slice(1)) {
  const size = statSync(file).size;
  const rel = relative(LED, file);
  rows.push([rel, size]);
  if (rel.startsWith('archive/')) continue; // L2 不限体积
  if (size > BUDGET.L1_HARD) {
    errors.push(`${rel} ${kb(size)} 超过 L1 硬上限 ${kb(BUDGET.L1_HARD)}，请把原文沉 archive/`);
  } else if (size > BUDGET.L1) {
    (DENSE.has(rel) ? warns : errors).push(
      DENSE.has(rel)
        ? `${rel} ${kb(size)} 属证据密集型（白名单），建议把原始日志搬 archive/`
        : `${rel} ${kb(size)} 超过 L1 预算 ${kb(BUDGET.L1)}`);
  }
}

const l0Text = readFileSync(L0, 'utf8');
for (const f of files.filter((x) => dirname(x) === LED)) {
  if (!l0Text.includes(relative(LED, f))) warns.push(`${relative(LED, f)} 未在目录表登记`);
}

rows.sort((a, b) => b[1] - a[1]);
const pad = (s, n) => String(s).padEnd(n);
console.log(`L0  ${kb(sizeL0)}  (预算 ${kb(BUDGET.L0)})`);
console.log('--- L1 / L2');
for (const [rel, size] of rows) console.log(`  ${pad(rel, 46)} ${kb(size).padStart(7)}`);
console.log(`--- 链接 ${linkCount} 条 / 文件 ${files.length} 个`);
for (const w of warns) console.log('WARN ' + w);
for (const e of errors) console.log('FAIL ' + e);
console.log(errors.length ? `\n✗ ${errors.length} 个问题` : '\n✓ 通过');
process.exit(errors.length ? 1 : 0);
