/**
 * Condition pages for the website.
 *
 * Each page answers the question a person actually types before installing a
 * tracker ("migraine diary app", "POTS symptom tracker", "IBS food and symptom
 * log", "menopause symptom tracker") and is honest about what a self-tracked
 * correlation can and cannot tell you. No diagnosis, no treatment claim: the
 * product records and compares, the clinician decides.
 *
 * The prose lives in `src/i18n/messages/conditions.ts` (`conditions.<slug>.*`),
 * so the page renders in the request language. Only the structure — slug, date,
 * list order — lives here. Add a condition: one meta entry below, its keys in
 * the message file, and one date in the sitemap.
 */

import { DEFAULT_LOCALE, type Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/messages/types';
import { dictionaryFor } from '@/i18n/translate';

export type ConditionFaq = { q: string; a: string };

export type Condition = {
    slug: string;
    name: string;
    /** Short label used in navigation and cards. */
    short: string;
    eyebrow: string;
    /** One-sentence answer to "what is this page about". */
    summary: string;
    intro: string[];
    /** What to log, and why that field matters. */
    log: { label: string; detail: string }[];
    /** What the charts can show, phrased as patterns, never as causes. */
    patterns: string[];
    /** What the data cannot tell you. Kept explicit on purpose. */
    limits: string[];
    faq: ConditionFaq[];
    updated: string;
};

type ConditionMeta = Pick<Condition, 'slug' | 'updated'>;

const CONDITION_META: ConditionMeta[] = [
    { slug: 'migraine', updated: '2026-11-09' },
    { slug: 'pots', updated: '2026-11-09' },
    { slug: 'ibs', updated: '2026-11-09' },
    { slug: 'menopause', updated: '2026-11-09' },
];

/** Reads a key from the locale dictionary without translate's missing-key logging. */
function readerFor(locale: Locale): (key: string) => string {
    const dictionary: Messages = dictionaryFor(locale);
    return (key) => dictionary[key] ?? key;
}

function textList(prefix: string, read: (key: string) => string): string[] {
    const list: string[] = [];
    for (let index = 0; ; index += 1) {
        const key = `${prefix}.${index}`;
        const value = read(key);
        if (value === key) break;
        list.push(value);
    }
    return list;
}

function logList(prefix: string, read: (key: string) => string): Condition['log'] {
    const list: Condition['log'] = [];
    for (let index = 0; ; index += 1) {
        const labelKey = `${prefix}.${index}.label`;
        const label = read(labelKey);
        if (label === labelKey) break;
        list.push({ label, detail: read(`${prefix}.${index}.detail`) });
    }
    return list;
}

function faqList(prefix: string, read: (key: string) => string): ConditionFaq[] {
    const list: ConditionFaq[] = [];
    for (let index = 0; ; index += 1) {
        const questionKey = `${prefix}.${index}.q`;
        const q = read(questionKey);
        if (q === questionKey) break;
        list.push({ q, a: read(`${prefix}.${index}.a`) });
    }
    return list;
}

function buildCondition(meta: ConditionMeta, read: (key: string) => string): Condition {
    const prefix = `conditions.${meta.slug}`;
    return {
        slug: meta.slug,
        name: read(`${prefix}.name`),
        short: read(`${prefix}.short`),
        eyebrow: read(`${prefix}.eyebrow`),
        summary: read(`${prefix}.summary`),
        intro: textList(`${prefix}.intro`, read),
        log: logList(`${prefix}.log`, read),
        patterns: textList(`${prefix}.patterns`, read),
        limits: textList(`${prefix}.limits`, read),
        faq: faqList(`${prefix}.faq`, read),
        updated: meta.updated,
    };
}

export function listConditions(locale: Locale = DEFAULT_LOCALE): Condition[] {
    const read = readerFor(locale);
    return CONDITION_META.map((meta) => buildCondition(meta, read));
}

export function getCondition(slug: string, locale: Locale = DEFAULT_LOCALE): Condition | undefined {
    const meta = CONDITION_META.find((condition) => condition.slug === slug.toLowerCase());
    return meta ? buildCondition(meta, readerFor(locale)) : undefined;
}

export function conditionPath(condition: Condition): string {
    return `/conditions/${condition.slug}`;
}

/** English condition pages, for the sitemap and the llms.txt routes. */
export const CONDITIONS: Condition[] = listConditions();
