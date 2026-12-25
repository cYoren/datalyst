import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { en, ptBR } from './messages';
import about from './messages/about';
import cards from './messages/cards';
import app from './messages/app';
import auth from './messages/auth';
import common from './messages/common';
import conditions from './messages/conditions';
import connect from './messages/connect';
import dashboard from './messages/dashboard';
import data from './messages/data';
import docs from './messages/docs';
import extension from './messages/extension';
import faq from './messages/faq';
import habits from './messages/habits';
import lab from './messages/lab';
import landing from './messages/landing';
import legal from './messages/legal';
import levels from './messages/levels';
import misc from './messages/misc';
import native from './messages/native';
import onboarding from './messages/onboarding';
import pro from './messages/pro';
import settings from './messages/settings';
import share from './messages/share';
import type { AreaMessages } from './messages/types';

const areas: AreaMessages[] = [
  common, app, auth, landing, faq, legal, dashboard, data, lab, settings, habits, levels,
  onboarding, pro, about, cards, conditions, share, connect, extension, docs, misc, native,
];

describe('message catalogs', () => {
  it('has the same keys in English and Brazilian Portuguese', () => {
    const english = Object.keys(en).sort();
    const portuguese = Object.keys(ptBR).sort();
    expect(portuguese.filter((key) => !english.includes(key))).toEqual([]);
    expect(english.filter((key) => !portuguese.includes(key))).toEqual([]);
  });

  it('has no empty values', () => {
    for (const [key, value] of Object.entries(en)) {
      expect(value.trim(), `en:${key}`).not.toBe('');
    }
    for (const [key, value] of Object.entries(ptBR)) {
      expect(value.trim(), `pt-BR:${key}`).not.toBe('');
    }
  });

  it('does not define the same key in two areas', () => {
    const seen = new Map<string, string>();
    areas.forEach((area, index) => {
      for (const key of Object.keys(area.en)) {
        const previous = seen.get(key);
        // Duplicates silently override while merging, which hides a stale string.
        expect(previous, `duplicate key ${key} in area ${index}`).toBeUndefined();
        seen.set(key, key);
      }
    });
  });

  it('does not repeat a key inside one area file', () => {
    const dir = path.resolve(__dirname, 'messages');
    const files = fs.readdirSync(dir).filter((file) => file.endsWith('.ts') && !['types.ts', 'index.ts'].includes(file));
    const duplicates: string[] = [];

    for (const file of files) {
      const counts = new Map<string, number>();
      const source = fs.readFileSync(path.join(dir, file), 'utf8');
      const regex = /^\s*'([a-zA-Z0-9_.]+)':/gm;
      let match: RegExpExecArray | null;
      while ((match = regex.exec(source)) !== null) {
        counts.set(match[1], (counts.get(match[1]) ?? 0) + 1);
      }
      for (const [key, count] of counts) {
        // Each key appears once in `en` and once in `pt-BR`; more than two is a duplicate.
        if (count > 2) duplicates.push(`${file}: ${key} (${count})`);
      }
    }

    expect(duplicates).toEqual([]);
  });

  it('keeps plural variants paired', () => {
    for (const key of Object.keys(en)) {
      if (key.endsWith('.one')) {
        const other = `${key.slice(0, -4)}.other`;
        expect(en[other], `missing ${other}`).toBeTypeOf('string');
        expect(ptBR[other], `missing pt-BR ${other}`).toBeTypeOf('string');
      }
    }
  });
});
