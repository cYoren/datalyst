import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { vectorDir } from '../testing.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const cli = join(here, '..', 'cli.mjs');
const evidence = join(vectorDir, 'evidence.json');

test('CLI prints one line per check and exits zero on valid evidence', () => {
  const output = execFileSync(process.execPath, [cli, evidence, '--offline'], { encoding: 'utf8' });
  const lines = output.trim().split('\n');
  assert.equal(lines.length, 6);
  assert.match(lines[0], /^PASS commitments/);
  assert.match(lines[1], /^SKIP onchain: --offline$/);
  assert.match(lines[5], /^PASS estimate/);
});

test('CLI exits non-zero on a failing check', () => {
  const failing = join(vectorDir, 'negative', 'one-byte-changed.json');
  assert.throws(
    () => execFileSync(process.execPath, [cli, failing, '--offline'], { encoding: 'utf8', stdio: 'pipe' }),
    error => {
      assert.equal(error.status, 1);
      assert.match(String(error.stdout), /^FAIL commitments: /m);
      assert.match(String(error.stdout), /^PASS links/m);
      return true;
    },
  );
});

test('CLI requires --rpc or --offline', () => {
  assert.throws(
    () => execFileSync(process.execPath, [cli, evidence], { encoding: 'utf8', stdio: 'pipe' }),
    error => {
      assert.equal(error.status, 2);
      assert.match(String(error.stderr), /--rpc/);
      return true;
    },
  );
});

test('CLI exits non-zero on PARTIAL unless withdrawals are accepted', () => {
  const partial = join(vectorDir, 'negative', 'withdrawn-after-report.json');
  assert.throws(
    () => execFileSync(process.execPath, [cli, partial, '--offline'], { encoding: 'utf8', stdio: 'pipe' }),
    error => {
      assert.equal(error.status, 1);
      assert.match(String(error.stdout), /^PARTIAL estimate: /m);
      return true;
    },
  );
  const output = execFileSync(process.execPath, [cli, partial, '--offline', '--accept-post-report-withdrawals'], { encoding: 'utf8' });
  assert.match(output, /^PARTIAL estimate: /m);
});

test('CLI refuses a JSON file with duplicate keys', () => {
  const directory = mkdtempSync(join(tmpdir(), 'datalyst-verifier-'));
  const file = join(directory, 'duplicate.json');
  writeFileSync(file, '{"format":"datalyst.study-evidence.v2","format":"other"}');
  try {
    assert.throws(
      () => execFileSync(process.execPath, [cli, file, '--offline'], { encoding: 'utf8', stdio: 'pipe' }),
      error => {
        assert.equal(error.status, 2);
        assert.match(String(error.stderr), /duplicate JSON key/);
        return true;
      },
    );
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
