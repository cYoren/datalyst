import { canonicalUrl } from '@/lib/brand';
import { CONDITIONS, conditionPath } from '@/lib/conditions';

// The condition guides in one file, for assistants that want the whole public
// text rather than a map of links. Every page here is already public.
const LAST_UPDATED = '2026-12-05';

function body() {
    const guides = CONDITIONS.map((condition) => {
        const url = canonicalUrl(conditionPath(condition));
        const log = condition.log.map((item) => `- **${item.label}**: ${item.detail}`).join('\n');
        const patterns = condition.patterns.map((item) => `- ${item}`).join('\n');
        const limits = condition.limits.map((item) => `- ${item}`).join('\n');
        const faq = condition.faq.map((item) => `### ${item.q}\n\n${item.a}`).join('\n\n');
        return `## ${condition.name}

Source: ${url}

${condition.summary}

${condition.intro.join('\n\n')}

### What to log

${log}

### What the record can show

${patterns}

### What it cannot tell you

${limits}

### Questions

${faq}`;
    }).join('\n\n---\n\n');

    return `# Datalyst condition guides

> What a self-tracked record can show for migraine, POTS, IBS, perimenopause and the other conditions Datalyst has a guide for, plus what it cannot tell you. Last updated ${LAST_UPDATED}.

${guides}

---

## Records beyond symptom check-ins

Medications and supplements keep their own records: product, dose, a structured schedule, a dose history and a supply count, with a low-supply warning. Recording a taken dose takes the dose out of the count, correcting that dose puts it back, and adding a refill raises the count. Lab results are stored as reported, with the test name, value, unit, reference range, collection time and the source of the result: recorded by the person, imported, or modeled. The timeline shows tracker entries, medication doses and lab results together for the period the person picks.

## Researcher studies

The studies area at /lab/studies serves a research team that runs a two-condition study with many participants. A team imports or writes a protocol, the team's sponsor reviews and approves it, and Datalyst locks it with a frozen SHA-256 digest before any enrollment, a receipt of that lock is published on Base through EAS, participants join by invitation and log the outcome on their normal check-ins, assignment to one of the two conditions is random, and withdrawal is permanent and available at any time. The team exports pseudonymous evidence as CSV with a codebook or as JSON, and a reviewer checks the protocol and report chain offline with a standalone verifier, without a Datalyst account. No pilot study has run yet.

---

Datalyst is a symptom, habit and medication tracker for web, iOS and Android, published by MedHub (Brazil). A correlation in a personal log is a question for a clinician, not a diagnosis. Contact: support@datalyst.one.
`;
}

export function GET() {
    return new Response(body(), {
        headers: {
            'Content-Type': 'text/markdown; charset=utf-8',
            'Cache-Control': 'public, max-age=3600',
        },
    });
}
