import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { en } from './messages';

const ROOT = path.resolve(__dirname, '..');
const SOURCE_DIRS = ['app', 'components', 'lib'];

function walk(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(full);
    if (!/\.(tsx?|jsx?)$/.test(entry.name) || /\.test\./.test(entry.name)) return [];
    return [full];
  });
}

/**
 * Every literal `t('key')` must exist in the English catalog. A typo would
 * otherwise render the key itself, which only shows up when that screen is
 * visited in that language.
 */
describe('message usage', () => {
  it('only calls t() with keys that exist', () => {
    const missing: string[] = [];
    const files = SOURCE_DIRS.flatMap((dir) => walk(path.join(ROOT, dir)));

    for (const file of files) {
      const source = fs.readFileSync(file, 'utf8');
      const regex = /\bt\(\s*['"]([a-zA-Z0-9_.]+)['"]/g;
      let match: RegExpExecArray | null;
      while ((match = regex.exec(source)) !== null) {
        const key = match[1];
        // A key with a count uses its .one/.other variants, so the base key need not exist.
        if (!(key in en) && !(`${key}.one` in en)) missing.push(`${path.relative(ROOT, file)}: ${key}`);
      }
    }

    expect(missing).toEqual([]);
  });
});
