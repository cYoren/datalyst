#!/usr/bin/env node
// Enforces architectural, server/client, and OSS-cloud boundaries across src/:
//   - src/stats/ and src/i18n/ are pure: no imports from other src/ layers
//   - src/services/, src/studies/, src/ai/, src/lib/ cannot import from src/app/ or src/components/
//   - src/components/ cannot import from src/app/, src/services/, or src/cloud/
//   - 'use client' modules cannot import Node built-ins, Prisma, Supabase server/admin, or src/services/
//   - Files outside src/cloud/ must import proprietary cloud code via @cloud/* (never @/cloud/* or relative)

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const SOURCE_EXTS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs']);
const IGNORED_DIRS = new Set(['node_modules', '.next', '.open-next', '.wrangler', 'dist', 'build', 'out']);

// Pre-existing edges frozen so no new boundary leaks can be introduced.
const EXISTING_EXCEPTIONS = new Map([
  ['src/lib/mcp.ts', new Set(['src/components/ui/TrackerIcon'])],
  ['src/app/api/admin/study-publication/route.ts', new Set([
    'direct-cloud:@/cloud/research/chain',
    'direct-cloud:@/cloud/research/signer',
    'direct-cloud:@/cloud/research/cron',
    'direct-cloud:@/cloud/research/lifecycle',
  ])],
]);

const SERVER_ONLY_PATTERN = /(?:^|\/)(?:prisma|supabase\/admin|supabase\/server|server[-_]?only)(?:\.[a-z]+)?$/i;

function toPosix(p) {
  return p.split(sep).join('/');
}

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (SOURCE_EXTS.has(extname(entry.name)) && !/\.(?:test|spec)\.[^.]+$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function resolveImport(rootDir, fromFile, specifier) {
  if (specifier.startsWith('@/')) {
    return `src/${specifier.slice(2)}`;
  }
  if (specifier.startsWith('@cloud/')) {
    return `src/cloud/${specifier.slice(7)}`;
  }
  if (/^\.\.?\//.test(specifier)) {
    return toPosix(relative(rootDir, resolve(dirname(fromFile), specifier)));
  }
  return null;
}

export function checkBoundaries(rootDir, exceptions = EXISTING_EXCEPTIONS) {
  const findings = [];
  let scannedFiles = 0;
  let approvedExceptions = 0;

  for (const file of walk(join(rootDir, 'src'))) {
    scannedFiles += 1;
    const relFile = toPosix(relative(rootDir, file));
    const layer = relFile.split('/')[1];
    const source = readFileSync(file, 'utf8');
    const isClient = /^\s*['"]use client['"]/.test(source);
    const { importedFiles } = ts.preProcessFile(source, true, true);

    for (const { fileName: specifier } of importedFiles) {
      const target = resolveImport(rootDir, file, specifier);

      // Proprietary/OSS boundary: always go through @cloud/* so OSS builds fall back to src/cloud-stubs/.
      if (
        layer !== 'cloud' &&
        layer !== 'cloud-stubs' &&
        target &&
        (target.startsWith('src/cloud/') || target.startsWith('src/cloud-stubs/')) &&
        !specifier.startsWith('@cloud/')
      ) {
        const key = `direct-cloud:${specifier}`;
        if (exceptions.get(relFile)?.has(key)) {
          approvedExceptions += 1;
        } else {
          findings.push(`${relFile} imports ${specifier} directly (use @cloud/* alias for OSS compatibility)`);
        }
        continue;
      }

      if (isClient) {
        if (specifier.startsWith('node:') || /^(?:fs|path|child_process|crypto|os|net|tls)$/.test(specifier)) {
          findings.push(`${relFile} imports ${specifier} ('use client' module cannot import Node built-ins)`);
          continue;
        }
        if (target && (SERVER_ONLY_PATTERN.test(target) || target.startsWith('src/services/'))) {
          findings.push(`${relFile} imports ${target} ('use client' module cannot import server/service module)`);
          continue;
        }
      }

      if (!target || !target.startsWith('src/')) continue;
      const targetLayer = target.split('/')[1];
      if (targetLayer === layer) continue;
      const normalizedTarget = target.replace(/\.(?:ts|tsx|js|jsx|mjs|cjs)$/, '');

      // Pure foundation layers: stats and i18n must not import other src/ layers.
      if (layer === 'stats' || layer === 'i18n') {
        findings.push(`${relFile} imports ${target} (src/${layer}/ must remain independent of src/${targetLayer}/)`);
        continue;
      }

      // Domain/service layers cannot depend on UI or route layers.
      if (['services', 'studies', 'ai', 'lib'].includes(layer) && (targetLayer === 'app' || targetLayer === 'components')) {
        if (exceptions.get(relFile)?.has(normalizedTarget)) {
          approvedExceptions += 1;
          continue;
        }
        findings.push(`${relFile} imports ${target} (src/${layer}/ cannot import from src/${targetLayer}/)`);
        continue;
      }

      // UI components cannot reach into routes, server services, or proprietary cloud internals.
      if (layer === 'components' && ['app', 'services', 'cloud'].includes(targetLayer) && !target.endsWith('.css')) {
        if (exceptions.get(relFile)?.has(normalizedTarget)) {
          approvedExceptions += 1;
          continue;
        }
        findings.push(`${relFile} imports ${target} (src/components/ cannot import from src/${targetLayer}/)`);
      }
    }
  }

  return { findings: findings.sort(), scannedFiles, approvedExceptions };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const { findings, scannedFiles, approvedExceptions } = checkBoundaries(repoRoot);
  if (findings.length > 0) {
    console.error(`Import boundary violations (${findings.length}):`);
    for (const finding of findings) console.error(`  ${finding}`);
    process.exitCode = 1;
  } else {
    console.log(
      `Import boundaries verified (${scannedFiles} files scanned, ${approvedExceptions} frozen exceptions, 0 violations).`,
    );
  }
}
