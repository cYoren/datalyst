import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { checkBoundaries } from './check-boundaries.mjs';

function makeFixture(files) {
  const root = mkdtempSync(join(tmpdir(), 'datalyst-boundaries-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = join(root, rel);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content, 'utf8');
  }
  return root;
}

test('allows clean layered imports and @cloud/* alias usage', () => {
  const root = makeFixture({
    'src/stats/pvalue.ts': 'export const p = 0.05;\n',
    'src/lib/helper.ts': "import { p } from '@/stats/pvalue';\nexport const v = p;\n",
    'src/services/entry.service.ts': "import { v } from '@/lib/helper';\nexport const run = () => v;\n",
    'src/components/Card.tsx': "'use client';\nimport { v } from '@/lib/helper';\nexport const Card = () => v;\n",
    'src/app/page.tsx': "import { Card } from '@/components/Card';\nimport { research } from '@cloud/research';\nexport default [Card, research];\n",
  });
  try {
    const { findings } = checkBoundaries(root, new Map());
    assert.deepEqual(findings, []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('blocks pure-layer leaks, client server imports, and direct @/cloud/* imports', () => {
  const root = makeFixture({
    'src/stats/bad.ts': "import { x } from '@/lib/helper';\nexport const y = x;\n",
    'src/services/bad.ts': "import { Card } from '@/components/Card';\nexport const z = Card;\n",
    'src/components/BadClient.tsx': "'use client';\nimport fs from 'node:fs';\nimport { prisma } from '@/lib/prisma';\nimport { run } from '@/services/entry.service';\nexport const a = [fs, prisma, run];\n",
    'src/app/bad.ts': "import { secret } from '@/cloud/research/signer';\nexport const b = secret;\n",
  });
  try {
    const { findings } = checkBoundaries(root, new Map());
    assert.equal(findings.length, 6);
    assert.ok(findings.some((f) => f.includes('src/stats/bad.ts') && f.includes('must remain independent')));
    assert.ok(findings.some((f) => f.includes('src/services/bad.ts') && f.includes('src/components/')));
    assert.ok(findings.some((f) => f.includes('BadClient.tsx') && f.includes('Node built-ins')));
    assert.ok(findings.some((f) => f.includes('BadClient.tsx') && f.includes('prisma')));
    assert.ok(findings.some((f) => f.includes('BadClient.tsx') && f.includes('src/services/')));
    assert.ok(findings.some((f) => f.includes('src/app/bad.ts') && f.includes('@cloud/*')));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
