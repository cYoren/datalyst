import type { Locale } from '@/i18n/config';
import { SubvariableType } from '@/lib/subvariable-types';

// ── Individual Templates ──────────────────────────────────────────

export const HABIT_TEMPLATES = [
    {
        id: 'gym',
        name: 'Gym Workout',
        icon: 'dumbbell',
        color: '#ef4444',
        description: 'Strength training or cardio',
        subvariables: [
            {
                name: 'Duration',
                type: SubvariableType.NUMERIC,
                unit: 'min',
                order: 0,
                metadata: { step: 5 }
            },
            {
                name: 'Effort',
                type: SubvariableType.SCALE_0_10,
                order: 1,
                metadata: { labels: ['Light', 'Exhausting'] }
            },
            {
                name: 'Satisfaction',
                type: SubvariableType.SCALE_0_10,
                order: 2,
                metadata: { labels: ['Poor', 'Great'] }
            }
        ]
    },
    {
        id: 'meditation',
        name: 'Meditation',
        icon: 'meditation',
        color: '#8b5cf6',
        description: 'Mindfulness practice',
        subvariables: [
            {
                name: 'Time',
                type: SubvariableType.NUMERIC,
                unit: 'min',
                order: 0,
                metadata: { step: 1 }
            },
            {
                name: 'Focus',
                type: SubvariableType.SCALE_0_10,
                order: 1,
                metadata: { labels: ['Distracted', 'Focused'] }
            },
            {
                name: 'Post-calm',
                type: SubvariableType.SCALE_0_10,
                order: 2,
                metadata: { labels: ['Restless', 'Zen'] }
            }
        ]
    },
    {
        id: 'sleep',
        name: 'Sleep',
        icon: 'moon',
        color: '#3b82f6',
        description: 'Sleep quality and duration',
        subvariables: [
            {
                name: 'Hours',
                type: SubvariableType.NUMERIC,
                unit: 'h',
                order: 0,
                metadata: { step: 0.5 }
            },
            {
                name: 'Quality',
                type: SubvariableType.SCALE_0_10,
                order: 1,
                metadata: { labels: ['Terrible', 'Excellent'] }
            },
            {
                name: 'Woke up refreshed?',
                type: SubvariableType.BOOLEAN,
                order: 2,
                metadata: {}
            }
        ]
    },
    {
        id: 'reading',
        name: 'Reading',
        icon: 'book',
        color: '#10b981',
        description: 'Reading books or articles',
        subvariables: [
            {
                name: 'Pages',
                type: SubvariableType.NUMERIC,
                unit: 'pages',
                order: 0,
                metadata: { step: 1 }
            },
            {
                name: 'Time',
                type: SubvariableType.NUMERIC,
                unit: 'min',
                order: 1,
                metadata: { step: 5 }
            },
            {
                name: 'Interest',
                type: SubvariableType.SCALE_0_10,
                order: 2,
                metadata: { labels: ['Boring', 'Amazing'] }
            }
        ]
    },
    {
        id: 'caffeine',
        name: 'Caffeine',
        icon: 'coffee',
        color: '#92400e',
        description: 'One tap per coffee, tea or energy drink, so timing shows up too',
        subvariables: [
            // A dose tracker: each entry is one drink at the moment you logged it, and
            // the day is their total. Levels reads the same entries as a decay curve.
            {
                name: 'Caffeine',
                type: SubvariableType.NUMERIC,
                unit: 'mg',
                order: 0,
                metadata: { step: 5, min: 0, max: 1200, aggregation: 'sum' }
            },
            { name: 'Jitters', type: SubvariableType.SCALE_0_10, order: 1, metadata: { labels: ['None', 'Wired'] } }
        ]
    },
    {
        id: 'screen-time',
        name: 'Screen Time',
        icon: 'phone',
        color: '#6366f1',
        description: 'Track daily screen usage',
        subvariables: [
            { name: 'Hours', type: SubvariableType.NUMERIC, unit: 'h', order: 0, metadata: { step: 0.5 } },
            { name: 'Before bed?', type: SubvariableType.BOOLEAN, order: 1, metadata: {} }
        ]
    },
    {
        id: 'deep-work',
        name: 'Deep Work',
        icon: 'target',
        color: '#0891b2',
        description: 'Focused work sessions without distractions',
        subvariables: [
            { name: 'Hours', type: SubvariableType.NUMERIC, unit: 'h', order: 0, metadata: { step: 0.5 } },
            { name: 'Focus quality', type: SubvariableType.SCALE_0_10, order: 1, metadata: { labels: ['Scattered', 'Flow state'] } },
            { name: 'Tasks completed', type: SubvariableType.NUMERIC, unit: 'tasks', order: 2, metadata: { step: 1 } }
        ]
    },
    {
        id: 'mood',
        name: 'Mood',
        icon: 'smile',
        color: '#f59e0b',
        description: 'Daily mood and emotional state',
        subvariables: [
            { name: 'Mood', type: SubvariableType.SCALE_0_10, order: 0, metadata: { labels: ['Very low', 'Great'] } },
            { name: 'Anxiety', type: SubvariableType.SCALE_0_10, order: 1, metadata: { labels: ['Calm', 'Very anxious'] } },
            { name: 'Energy', type: SubvariableType.SCALE_0_10, order: 2, metadata: { labels: ['Drained', 'Energized'] } }
        ]
    },
    {
        id: 'exercise',
        name: 'Exercise',
        icon: 'activity',
        color: '#16a34a',
        description: 'Any physical activity',
        subvariables: [
            { name: 'Duration', type: SubvariableType.NUMERIC, unit: 'min', order: 0, metadata: { step: 5 } },
            { name: 'Intensity', type: SubvariableType.SCALE_0_10, order: 1, metadata: { labels: ['Light', 'Max effort'] } },
            { name: 'Enjoyment', type: SubvariableType.SCALE_0_10, order: 2, metadata: { labels: ['Dreaded it', 'Loved it'] } }
        ]
    },
    {
        id: 'social',
        name: 'Social Interaction',
        icon: 'users',
        color: '#ec4899',
        description: 'Social connections and interactions',
        subvariables: [
            { name: 'Hours socializing', type: SubvariableType.NUMERIC, unit: 'h', order: 0, metadata: { step: 0.5 } },
            { name: 'Quality', type: SubvariableType.SCALE_0_10, order: 1, metadata: { labels: ['Draining', 'Energizing'] } }
        ]
    },
    {
        id: 'nutrition',
        name: 'Nutrition',
        icon: 'salad',
        color: '#84cc16',
        description: 'Meals and eating habits',
        subvariables: [
            { name: 'Meals', type: SubvariableType.NUMERIC, unit: 'meals', order: 0, metadata: { step: 1 } },
            { name: 'Water', type: SubvariableType.NUMERIC, unit: 'L', order: 1, metadata: { step: 0.25 } },
            { name: 'How healthy?', type: SubvariableType.SCALE_0_10, order: 2, metadata: { labels: ['Junk food', 'Clean eating'] } }
        ]
    },
    {
        id: 'energy',
        name: 'Energy Level',
        icon: 'zap',
        color: '#eab308',
        description: 'Track energy throughout the day',
        subvariables: [
            { name: 'Morning energy', type: SubvariableType.SCALE_0_10, order: 0, metadata: { labels: ['Exhausted', 'Supercharged'] } },
            { name: 'Afternoon energy', type: SubvariableType.SCALE_0_10, order: 1, metadata: { labels: ['Exhausted', 'Supercharged'] } },
            { name: 'Crashed?', type: SubvariableType.BOOLEAN, order: 2, metadata: {} }
        ]
    },
    {
        id: 'soreness',
        name: 'Soreness / Recovery',
        icon: 'bandage',
        color: '#f97316',
        description: 'Post-workout recovery tracking',
        subvariables: [
            { name: 'Soreness', type: SubvariableType.SCALE_0_10, order: 0, metadata: { labels: ['None', 'Can\'t move'] } },
            { name: 'Recovery feel', type: SubvariableType.SCALE_0_10, order: 1, metadata: { labels: ['Wrecked', 'Fully recovered'] } }
        ]
    },
    {
        id: 'learning',
        name: 'Learning Session',
        icon: 'study',
        color: '#7c3aed',
        description: 'Study or skill-building sessions',
        subvariables: [
            { name: 'Duration', type: SubvariableType.NUMERIC, unit: 'min', order: 0, metadata: { step: 5 } },
            { name: 'Retention', type: SubvariableType.SCALE_0_10, order: 1, metadata: { labels: ['Nothing stuck', 'Crystal clear'] } },
            { name: 'Difficulty', type: SubvariableType.SCALE_0_10, order: 2, metadata: { labels: ['Easy', 'Brain-melting'] } }
        ]
    },
    {
        id: 'spending',
        name: 'Daily Spending',
        icon: 'wallet',
        color: '#059669',
        description: 'Track daily expenses',
        subvariables: [
            { name: 'Amount', type: SubvariableType.NUMERIC, unit: '$', order: 0, metadata: { step: 1 } },
            { name: 'Necessary?', type: SubvariableType.BOOLEAN, order: 1, metadata: {} },
            { name: 'Regret', type: SubvariableType.SCALE_0_10, order: 2, metadata: { labels: ['Worth it', 'Total waste'] } }
        ]
    },

    // ── Whole-life trackers ──
    ...lifeTemplates([
        ['headache', 'Headache / Migraine', 'brain', '#dc2626', 'Pain, duration and what came before it',
            [scale('Pain', 'None', 'Worst ever'), num('Duration', 'h', 0.5), yesNo('Took medication?')]],
        ['gut', 'Gut & Digestion', 'gut', '#b45309', 'Bloating, discomfort and bowel changes',
            [scale('Discomfort', 'None', 'Severe'), scale('Bloating', 'None', 'Severe'), yesNo('Normal bowel movement?')]],
        ['pain', 'Body Pain', 'bandage', '#e11d48', 'Joint, back or chronic pain',
            [scale('Pain', 'None', 'Severe'), scale('Stiffness', 'None', 'Severe')]],
        ['stress', 'Stress', 'stress', '#7c3aed', 'How tense or overloaded you felt',
            [scale('Stress', 'Calm', 'Overwhelmed'), yesNo('Big stressor today?')]],
        ['medication', 'Medication & Supplements', 'pill', '#0d9488', 'Did you take what you planned',
            [yesNo('Took it on time?'), num('Doses', 'doses', 1)]],
        ['water', 'Water', 'water', '#0284c7', 'Daily hydration',
            [num('Glasses', 'glasses', 1)]],
        ['alcohol', 'Alcohol', 'wine', '#9f1239', 'Drinks and how you felt after',
            [num('Drinks', 'drinks', 1), scale('Next-day hangover', 'None', 'Rough')]],
        ['weight', 'Body Weight', 'scale', '#475569', 'Morning weight',
            [num('Weight', 'kg', 0.1)]],
        ['steps', 'Steps & Walking', 'steps', '#16a34a', 'Daily movement outside workouts',
            [num('Steps', 'steps', 500), yesNo('Walked outside?')]],
        ['sunlight', 'Sunlight & Outdoors', 'sun', '#ca8a04', 'Time outside, especially in the morning',
            [num('Time outside', 'min', 5), yesNo('Morning light?')]],
        ['cycle', 'Menstrual Cycle', 'cycle', '#db2777', 'Period days, flow and cramps',
            [yesNo('Period today?'), scale('Flow', 'None', 'Heavy'), scale('Cramps', 'None', 'Severe')]],
        ['journal', 'Journal & Gratitude', 'journal', '#4f46e5', 'One line about your day',
            [yesNo('Wrote today?'), scale('Day rating', 'Awful', 'Amazing')]],
        ['family', 'Family & Partner', 'heart', '#be123c', 'Quality time with the people closest to you',
            [num('Quality time', 'min', 15), scale('Connection', 'Distant', 'Close')]],
        ['chores', 'Home & Chores', 'home', '#57534e', 'Keeping the house running',
            [yesNo('Did the daily reset?'), num('Time', 'min', 5)]],
        ['work-hours', 'Work Hours & Income', 'briefcase', '#15803d', 'Hours worked and what they earned',
            [num('Hours worked', 'h', 0.5), num('Earned', '$', 1)]],
        ['hobby', 'Hobby & Creative Time', 'palette', '#c026d3', 'Music, art, side projects, games',
            [num('Time', 'min', 15), scale('Enjoyment', 'Meh', 'Loved it')]],
    ]),
];

type LifeSub = { name: string; type: SubvariableType; unit?: string; metadata: Record<string, unknown> };
function scale(name: string, low: string, high: string): LifeSub {
    return { name, type: SubvariableType.SCALE_0_10, metadata: { labels: [low, high] } };
}
function num(name: string, unit: string, step: number): LifeSub {
    return { name, type: SubvariableType.NUMERIC, unit, metadata: { step } };
}
function yesNo(name: string): LifeSub {
    return { name, type: SubvariableType.BOOLEAN, metadata: {} };
}
function lifeTemplates(rows: [string, string, string, string, string, LifeSub[]][]) {
    return rows.map(([id, name, icon, color, description, subs]) => ({
        id, name, icon, color, description,
        subvariables: subs.map((sub, order) => ({ ...sub, order })),
    }));
}

// ── Protocol Bundles ──────────────────────────────────────────────
// Bundles are sets of 2-3 protocols designed to produce meaningful correlations

export interface ProtocolBundle {
    id: string;
    name: string;
    icon: string;
    description: string;
    whyItCorrelates: string;
    protocolIds: string[]; // references HABIT_TEMPLATES[].id
    focusAreas: string[]; // which onboarding focus areas show this bundle
}

export const PROTOCOL_BUNDLES: ProtocolBundle[] = [
    {
        id: 'sleep-optimization',
        name: 'Sleep Optimization',
        icon: 'moon',
        description: 'Understand what affects your sleep quality',
        whyItCorrelates: 'Caffeine timing and screen exposure are the top 2 sleep disruptors',
        protocolIds: ['sleep', 'caffeine', 'screen-time'],
        focusAreas: ['Physical Health', 'Mental Wellness']
    },
    {
        id: 'workout-recovery',
        name: 'Workout Recovery',
        icon: 'dumbbell',
        description: 'Optimize training and recovery cycles',
        whyItCorrelates: 'Sleep quality directly predicts next-day recovery and performance',
        protocolIds: ['gym', 'sleep', 'soreness'],
        focusAreas: ['Physical Health']
    },
    {
        id: 'focus-productivity',
        name: 'Focus & Productivity',
        icon: 'target',
        description: 'Find what drives your best deep work sessions',
        whyItCorrelates: 'Exercise, sleep, and caffeine form the cognitive performance triangle',
        protocolIds: ['deep-work', 'exercise', 'sleep'],
        focusAreas: ['Productivity']
    },
    {
        id: 'mood-baseline',
        name: 'Mood Baseline',
        icon: 'smile',
        description: 'Discover your mood drivers',
        whyItCorrelates: 'Exercise and social connection are top evidence-based mood boosters',
        protocolIds: ['mood', 'exercise', 'social'],
        focusAreas: ['Mental Wellness']
    },
    {
        id: 'energy-management',
        name: 'Energy Management',
        icon: 'zap',
        description: 'Stop afternoon crashes and feel energized all day',
        whyItCorrelates: 'Energy levels correlate with nutrition timing, sleep, and caffeine patterns',
        protocolIds: ['energy', 'nutrition', 'sleep'],
        focusAreas: ['Physical Health', 'Productivity']
    },
    {
        id: 'learning-performance',
        name: 'Learning Performance',
        icon: 'study',
        description: 'Learn faster by optimizing the conditions',
        whyItCorrelates: 'Sleep and focus quality directly affect memory retention',
        protocolIds: ['learning', 'sleep', 'deep-work'],
        focusAreas: ['Learning']
    },
    {
        id: 'reading-habit',
        name: 'Reading Habit',
        icon: 'book',
        description: 'Build a consistent reading routine',
        whyItCorrelates: 'Screen time competes with reading; energy predicts reading quality',
        protocolIds: ['reading', 'screen-time', 'energy'],
        focusAreas: ['Learning']
    },
    {
        id: 'mindful-wellness',
        name: 'Mindful Wellness',
        icon: 'meditation',
        description: 'Track meditation, mood, and sleep together',
        whyItCorrelates: 'Meditation improves sleep quality and mood. See it in your data',
        protocolIds: ['meditation', 'mood', 'sleep'],
        focusAreas: ['Mental Wellness']
    },
    {
        id: 'spending-awareness',
        name: 'Spending Awareness',
        icon: 'wallet',
        description: 'Find patterns in your spending behavior',
        whyItCorrelates: 'Mood and energy levels predict impulsive spending',
        protocolIds: ['spending', 'mood', 'energy'],
        focusAreas: ['Finance']
    },
    {
        id: 'migraine-triggers',
        name: 'Migraine Triggers',
        icon: 'brain',
        description: 'Find what sets off your headaches',
        whyItCorrelates: 'Sleep, caffeine, alcohol, stress and hydration are the most reported migraine triggers',
        protocolIds: ['headache', 'sleep', 'caffeine', 'stress', 'water'],
        focusAreas: ['Symptoms']
    },
    {
        id: 'gut-triggers',
        name: 'Gut Triggers',
        icon: 'gut',
        description: 'Link what you eat and how you live to how your gut feels',
        whyItCorrelates: 'Meals, stress, alcohol and sleep all move gut symptoms, often a day later',
        protocolIds: ['gut', 'nutrition', 'stress', 'alcohol'],
        focusAreas: ['Symptoms']
    },
    {
        id: 'pain-flares',
        name: 'Pain Flares',
        icon: 'bandage',
        description: 'See what makes chronic pain better or worse',
        whyItCorrelates: 'Movement, sleep and stress predict next-day pain for many people',
        protocolIds: ['pain', 'steps', 'sleep', 'stress'],
        focusAreas: ['Symptoms']
    },
    {
        id: 'cycle-symptoms',
        name: 'Cycle & Symptoms',
        icon: 'cycle',
        description: 'Map mood, energy and pain across your cycle',
        whyItCorrelates: 'Cycle phase shifts mood, energy and cramps in a pattern you can predict',
        protocolIds: ['cycle', 'mood', 'energy', 'pain'],
        focusAreas: ['Symptoms', 'Mental Wellness']
    },
    {
        id: 'daily-basics',
        name: 'Daily Basics',
        icon: 'leaf',
        description: 'The small daily things that run your life',
        whyItCorrelates: 'Water, sunlight, steps and medication on time quietly drive energy and mood',
        protocolIds: ['water', 'sunlight', 'steps', 'medication', 'energy'],
        focusAreas: ['Habits & Life', 'Physical Health']
    },
    {
        id: 'relationships',
        name: 'Relationships',
        icon: 'heart',
        description: 'Notice how your people shape your days',
        whyItCorrelates: 'Time with family and friends is one of the strongest predictors of mood',
        protocolIds: ['family', 'social', 'mood'],
        focusAreas: ['Habits & Life', 'Mental Wellness']
    },
    {
        id: 'life-balance',
        name: 'Life Balance',
        icon: 'scale',
        description: 'Work, home and play in one view',
        whyItCorrelates: 'Long work days crowd out hobbies and home, and stress follows',
        protocolIds: ['work-hours', 'hobby', 'chores', 'stress'],
        focusAreas: ['Habits & Life', 'Finance', 'Productivity']
    },
    {
        id: 'body-composition',
        name: 'Body & Weight',
        icon: 'scale',
        description: 'Weight trends with the habits behind them',
        whyItCorrelates: 'Alcohol, sleep and daily steps explain most day-to-day weight swings',
        protocolIds: ['weight', 'steps', 'alcohol', 'sleep'],
        focusAreas: ['Physical Health']
    },
    {
        id: 'reflection',
        name: 'Reflection',
        icon: 'journal',
        description: 'A one-line diary that turns into insight',
        whyItCorrelates: 'Your day rating next to sleep and stress shows what good days have in common',
        protocolIds: ['journal', 'sleep', 'stress'],
        focusAreas: ['Mental Wellness', 'Habits & Life']
    }
];

export function getBundlesForFocusArea(focusArea: string): ProtocolBundle[] {
    return PROTOCOL_BUNDLES.filter(b => b.focusAreas.includes(focusArea));
}

export function getTemplateById(id: string) {
    return HABIT_TEMPLATES.find(t => t.id === id);
}


// ── The first day ─────────────────────────────────────────────────

/**
 * How many questions a new person answers on day one (`ROADMAP.md` W1).
 *
 * The Gut Triggers pack used to open with four trackers and ten questions, on
 * the day a person is least willing to give effort. The start set is the
 * symptom plus one question from each of its triggers: enough to have something
 * to compare, not enough to feel like homework. The rest of each tracker is
 * offered after the third day of check-ins.
 */
export const MAX_START_QUESTIONS = 5;

export interface StartQuestion {
    templateId: string;
    /** The one question kept from this tracker on day one. */
    subvariable: string;
}

/** The symptom, then the first question of each trigger, up to five. */
export function startQuestionsForBundle(bundle: ProtocolBundle): StartQuestion[] {
    const questions: StartQuestion[] = [];
    for (const templateId of bundle.protocolIds) {
        if (questions.length >= MAX_START_QUESTIONS) break;
        const template = getTemplateById(templateId);
        const first = template?.subvariables?.[0];
        if (!first) continue;
        questions.push({ templateId, subvariable: first.name });
    }
    return questions;
}

/** How many trackers one person's day one may hold, whatever they selected. */
export const MAX_START_TRACKERS = MAX_START_QUESTIONS;

export interface StartTracker {
    templateId: string;
    bundle: ProtocolBundle;
}

/**
 * The trackers one person's day one creates, across every pack they selected.
 *
 * The cap is per person, not per pack: selecting three packs used to mean 13–14 trackers and
 * as many questions on the first check-in, which is the opposite of W1. One question each, and
 * at most `MAX_START_TRACKERS` of them.
 */
export function startTrackersForBundles(bundles: ProtocolBundle[]): StartTracker[] {
    const seen = new Set<string>();
    const trackers: StartTracker[] = [];
    for (const bundle of bundles) {
        for (const templateId of bundle.protocolIds) {
            if (trackers.length >= MAX_START_TRACKERS) return trackers;
            if (seen.has(templateId)) continue;
            if (!getTemplateById(templateId)) continue;
            seen.add(templateId);
            trackers.push({ templateId, bundle });
        }
    }
    return trackers;
}

/** How many trackers the selected packs would create on day one. */
export function startTrackerCount(bundles: ProtocolBundle[]): number {
    return startTrackersForBundles(bundles).length;
}

/** The subvariables of `template` that belong on day one. */
export function startSubvariablesFor(templateId: string, bundle: ProtocolBundle) {
    const names = new Set(
        startQuestionsForBundle(bundle)
            .filter((question) => question.templateId === templateId)
            .map((question) => question.subvariable)
    );
    const template = getTemplateById(templateId);
    return (template?.subvariables ?? []).filter((sub) => names.has(sub.name));
}

export interface MoreQuestions {
    habitId: string;
    habitName: string;
    missing: string[];
}

/** A tracker, as far as the template it came from is concerned. */
export interface TrackedHabit {
    id: string;
    name: string;
    templateOrigin?: string | null;
    subvariables?: { name: string }[];
}

/**
 * The template a tracker came from, or nothing.
 *
 * `templateOrigin` is the identity and is written at creation. The name is only a fallback for
 * trackers created before that column existed, and even then it must share a question with the
 * template — otherwise the health import's own "Sleep" tracker would be told it skipped
 * questions it never had.
 */
export function templateForHabit(habit: TrackedHabit) {
    if (habit.templateOrigin) {
        const byOrigin = HABIT_TEMPLATES.find((template) => template.id === habit.templateOrigin);
        if (byOrigin) return byOrigin;
    }
    const have = new Set((habit.subvariables ?? []).map((sub) => sub.name));
    return HABIT_TEMPLATES.find(
        (template) => template.name === habit.name && template.subvariables.some((sub) => have.has(sub.name)),
    );
}

/**
 * Questions a tracker could still ask, from the template it started as.
 *
 * After the third day of check-ins the dashboard offers these, one tracker at a
 * time. Derived from what the person has, so it needs no record of which pack
 * they picked.
 */
export function moreQuestionsFor(habits: TrackedHabit[]): MoreQuestions[] {
    const results: MoreQuestions[] = [];
    for (const habit of habits) {
        const template = templateForHabit(habit);
        if (!template) continue;
        const have = new Set((habit.subvariables ?? []).map((sub) => sub.name));
        const missing = template.subvariables
            .map((sub) => sub.name)
            .filter((name) => !have.has(name));
        if (missing.length > 0) results.push({ habitId: habit.id, habitName: habit.name, missing });
    }
    return results;
}

// ── Brazilian Portuguese display copy ─────────────────────────────
// The templates above are the source of truth: ids, types, units, steps and
// numbers never change. These maps only carry the strings a person reads, and
// `localizeTemplate` / `localizeBundle` swap them in at render time so English
// stays available for the rest of the world.

interface TemplateTranslation {
    name: string;
    description: string;
    /** Subvariable names, in the same order as `HABIT_TEMPLATES[].subvariables`. */
    subvariables: string[];
}

export const HABIT_TEMPLATE_PT: Record<string, TemplateTranslation> = {
    gym: {
        name: 'Academia',
        description: 'Treino de força ou cardio',
        subvariables: ['Duração', 'Esforço', 'Satisfação'],
    },
    meditation: {
        name: 'Meditação',
        description: 'Prática de atenção plena',
        subvariables: ['Tempo', 'Foco', 'Calma depois'],
    },
    sleep: {
        name: 'Sono',
        description: 'Qualidade e duração do sono',
        subvariables: ['Horas', 'Qualidade', 'Acordou descansado?'],
    },
    reading: {
        name: 'Leitura',
        description: 'Livros ou artigos',
        subvariables: ['Páginas', 'Tempo', 'Interesse'],
    },
    caffeine: {
        name: 'Cafeína',
        description: 'Um toque por café, chá ou energético, para o horário também aparecer',
        subvariables: ['Cafeína', 'Agitação'],
    },
    'screen-time': {
        name: 'Tempo de tela',
        description: 'Acompanhe o uso diário de tela',
        subvariables: ['Horas', 'Antes de dormir?'],
    },
    'deep-work': {
        name: 'Trabalho profundo',
        description: 'Sessões de trabalho focado sem distrações',
        subvariables: ['Horas', 'Qualidade do foco', 'Tarefas concluídas'],
    },
    mood: {
        name: 'Humor',
        description: 'Humor e estado emocional do dia',
        subvariables: ['Humor', 'Ansiedade', 'Energia'],
    },
    exercise: {
        name: 'Exercício',
        description: 'Qualquer atividade física',
        subvariables: ['Duração', 'Intensidade', 'Prazer'],
    },
    social: {
        name: 'Interação social',
        description: 'Conexões e interações sociais',
        subvariables: ['Horas sociais', 'Qualidade'],
    },
    nutrition: {
        name: 'Nutrição',
        description: 'Refeições e hábitos alimentares',
        subvariables: ['Refeições', 'Água', 'Quão saudável?'],
    },
    energy: {
        name: 'Nível de energia',
        description: 'Acompanhe a energia ao longo do dia',
        subvariables: ['Energia pela manhã', 'Energia à tarde', 'Teve queda?'],
    },
    soreness: {
        name: 'Dor muscular / Recuperação',
        description: 'Recuperação depois do treino',
        subvariables: ['Dor muscular', 'Sensação de recuperação'],
    },
    learning: {
        name: 'Sessão de aprendizado',
        description: 'Estudo ou desenvolvimento de habilidades',
        subvariables: ['Duração', 'Retenção', 'Dificuldade'],
    },
    spending: {
        name: 'Gastos do dia',
        description: 'Acompanhe as despesas diárias',
        subvariables: ['Valor', 'Necessário?', 'Arrependimento'],
    },
    headache: {
        name: 'Dor de cabeça / Enxaqueca',
        description: 'Dor, duração e o que veio antes',
        subvariables: ['Dor', 'Duração', 'Tomou medicação?'],
    },
    gut: {
        name: 'Intestino e digestão',
        description: 'Inchaço, desconforto e mudanças no intestino',
        subvariables: ['Desconforto', 'Inchaço', 'Intestino funcionou normal?'],
    },
    pain: {
        name: 'Dor no corpo',
        description: 'Dor nas juntas, nas costas ou crônica',
        subvariables: ['Dor', 'Rigidez'],
    },
    stress: {
        name: 'Estresse',
        description: 'O quanto você se sentiu tenso ou sobrecarregado',
        subvariables: ['Estresse', 'Grande estressor hoje?'],
    },
    medication: {
        name: 'Medicamentos e suplementos',
        description: 'Você tomou o que planejou',
        subvariables: ['Tomou na hora certa?', 'Doses'],
    },
    water: {
        name: 'Água',
        description: 'Hidratação do dia',
        subvariables: ['Copos'],
    },
    alcohol: {
        name: 'Álcool',
        description: 'Bebidas e como você se sentiu depois',
        subvariables: ['Bebidas', 'Ressaca no dia seguinte'],
    },
    weight: {
        name: 'Peso corporal',
        description: 'Peso pela manhã',
        subvariables: ['Peso'],
    },
    steps: {
        name: 'Passos e caminhada',
        description: 'Movimento no dia, fora dos treinos',
        subvariables: ['Passos', 'Caminhou ao ar livre?'],
    },
    sunlight: {
        name: 'Sol e ar livre',
        description: 'Tempo fora de casa, especialmente pela manhã',
        subvariables: ['Tempo fora', 'Luz pela manhã?'],
    },
    cycle: {
        name: 'Ciclo menstrual',
        description: 'Dias de menstruação, fluxo e cólicas',
        subvariables: ['Menstruação hoje?', 'Fluxo', 'Cólicas'],
    },
    journal: {
        name: 'Diário e gratidão',
        description: 'Uma linha sobre o seu dia',
        subvariables: ['Escreveu hoje?', 'Nota do dia'],
    },
    family: {
        name: 'Família e parceiro',
        description: 'Tempo de qualidade com quem está mais perto de você',
        subvariables: ['Tempo de qualidade', 'Conexão'],
    },
    chores: {
        name: 'Casa e tarefas',
        description: 'Mantendo a casa em ordem',
        subvariables: ['Fez a arrumação do dia?', 'Tempo'],
    },
    'work-hours': {
        name: 'Horas de trabalho e renda',
        description: 'Horas trabalhadas e o que renderam',
        subvariables: ['Horas trabalhadas', 'Ganhos'],
    },
    hobby: {
        name: 'Hobby e tempo criativo',
        description: 'Música, arte, projetos pessoais, jogos',
        subvariables: ['Tempo', 'Prazer'],
    },
};

interface BundleTranslation {
    name: string;
    description: string;
    whyItCorrelates: string;
}

export const PROTOCOL_BUNDLE_PT: Record<string, BundleTranslation> = {
    'sleep-optimization': {
        name: 'Otimizar o sono',
        description: 'Entenda o que afeta a qualidade do seu sono',
        whyItCorrelates:
            'O horário da cafeína e a exposição a telas são os 2 maiores disruptores do sono',
    },
    'workout-recovery': {
        name: 'Recuperação do treino',
        description: 'Otimize os ciclos de treino e recuperação',
        whyItCorrelates:
            'A qualidade do sono prevê diretamente a recuperação e o desempenho do dia seguinte',
    },
    'focus-productivity': {
        name: 'Foco e produtividade',
        description: 'Descubra o que impulsiona suas melhores sessões de trabalho profundo',
        whyItCorrelates:
            'Exercício, sono e cafeína formam o triângulo do desempenho cognitivo',
    },
    'mood-baseline': {
        name: 'Base do humor',
        description: 'Descubra o que move o seu humor',
        whyItCorrelates:
            'Exercício e convivência social são os impulsionadores de humor com mais evidência',
    },
    'energy-management': {
        name: 'Gestão de energia',
        description: 'Evite as quedas da tarde e sinta energia o dia todo',
        whyItCorrelates:
            'Os níveis de energia se correlacionam com o horário das refeições, o sono e os padrões de cafeína',
    },
    'learning-performance': {
        name: 'Desempenho no aprendizado',
        description: 'Aprenda mais rápido otimizando as condições',
        whyItCorrelates: 'Sono e qualidade do foco afetam diretamente a retenção de memória',
    },
    'reading-habit': {
        name: 'Hábito de leitura',
        description: 'Construa uma rotina de leitura consistente',
        whyItCorrelates:
            'O tempo de tela compete com a leitura; a energia prevê a qualidade da leitura',
    },
    'mindful-wellness': {
        name: 'Bem-estar consciente',
        description: 'Acompanhe meditação, humor e sono juntos',
        whyItCorrelates: 'A meditação melhora a qualidade do sono e o humor. Veja isso nos seus dados',
    },
    'spending-awareness': {
        name: 'Consciência dos gastos',
        description: 'Encontre padrões no seu comportamento de gastos',
        whyItCorrelates: 'Humor e níveis de energia preveem gastos por impulso',
    },
    'migraine-triggers': {
        name: 'Gatilhos de enxaqueca',
        description: 'Descubra o que dispara suas dores de cabeça',
        whyItCorrelates:
            'Sono, cafeína, álcool, estresse e hidratação são os gatilhos de enxaqueca mais relatados',
    },
    'gut-triggers': {
        name: 'Gatilhos do intestino',
        description: 'Ligue o que você come e como vive a como seu intestino se sente',
        whyItCorrelates:
            'Refeições, estresse, álcool e sono mexem com os sintomas intestinais, muitas vezes um dia depois',
    },
    'pain-flares': {
        name: 'Crises de dor',
        description: 'Veja o que melhora ou piora a dor crônica',
        whyItCorrelates:
            'Movimento, sono e estresse preveem a dor do dia seguinte para muita gente',
    },
    'cycle-symptoms': {
        name: 'Ciclo e sintomas',
        description: 'Mapeie humor, energia e dor ao longo do ciclo',
        whyItCorrelates:
            'A fase do ciclo muda humor, energia e cólicas em um padrão que você pode prever',
    },
    'daily-basics': {
        name: 'O básico do dia',
        description: 'As pequenas coisas diárias que sustentam sua vida',
        whyItCorrelates:
            'Água, sol, passos e medicação na hora certa movem a energia e o humor sem alarde',
    },
    relationships: {
        name: 'Relacionamentos',
        description: 'Perceba como as suas pessoas moldam os seus dias',
        whyItCorrelates:
            'Tempo com família e amigos é um dos maiores previsores de humor',
    },
    'life-balance': {
        name: 'Equilíbrio de vida',
        description: 'Trabalho, casa e lazer em uma visão só',
        whyItCorrelates:
            'Dias longos de trabalho espremem hobbies e casa, e o estresse vem junto',
    },
    'body-composition': {
        name: 'Corpo e peso',
        description: 'Tendências de peso com os hábitos por trás',
        whyItCorrelates:
            'Álcool, sono e passos diários explicam a maior parte da variação de peso de um dia para o outro',
    },
    reflection: {
        name: 'Reflexão',
        description: 'Um diário de uma linha que vira percepção',
        whyItCorrelates:
            'A nota do seu dia ao lado de sono e estresse mostra o que os bons dias têm em comum',
    },
};

/** A template with its display strings in `locale`; ids, types and units untouched. */
export function localizeTemplate<
    T extends { id: string; name: string; description: string; subvariables: Array<{ name: string }> },
>(template: T, locale: Locale): T {
    const translation = HABIT_TEMPLATE_PT[template.id];
    if (locale !== 'pt-BR' || !translation) return template;

    return {
        ...template,
        name: translation.name,
        description: translation.description,
        subvariables: template.subvariables.map((subvariable, index) => ({
            ...subvariable,
            name: translation.subvariables[index] ?? subvariable.name,
        })),
    } as T;
}

/** A protocol bundle with its display strings in `locale`; ids and protocol list untouched. */
export function localizeBundle<
    T extends { id: string; name: string; description: string; whyItCorrelates: string },
>(bundle: T, locale: Locale): T {
    const translation = PROTOCOL_BUNDLE_PT[bundle.id];
    if (locale !== 'pt-BR' || !translation) return bundle;

    return {
        ...bundle,
        name: translation.name,
        description: translation.description,
        whyItCorrelates: translation.whyItCorrelates,
    } as T;
}
