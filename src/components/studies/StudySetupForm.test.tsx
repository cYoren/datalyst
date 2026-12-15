import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { canonicalJson } from '@/lib/crypto/eas';
import { StudySetupForm } from './StudySetupForm';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

const plan = {
  schemaVersion: 'datalyst.study.v2',
  hypothesis: 'Morning light exposure improves evening sleep quality.',
  startDate: '2099-01-10',
  durationDays: 14,
  intervention: { name: 'Morning routine', a: 'Usual morning', b: 'Bright light for 20 minutes' },
  team: {
    sponsor: 'MedHub', investigator: 'A. Researcher', coordinator: 'B. Coordinator',
    participantContact: 'study@example.invalid', incidentContact: 'incident@example.invalid',
  },
  ethics: { determination: 'Exempt under the local policy for low risk behavioural research.', approvingBody: 'Local ethics board', reference: 'REF-2099-1' },
  eligibility: { inclusion: 'Adults who track sleep daily.', exclusion: 'People who work night shifts.', minAge: 18, questions: [], maxConcurrentStudies: 1 },
  consent: { version: '1.0', texts: { en: 'I understand this is a voluntary research study and I may withdraw at any time.' } },
  design: { type: 'within-person-blocks', blockSize: 4 },
  outcome: { name: 'Sleep quality', unit: 'points', min: 0, max: 10, windowDays: 1 },
  analysis: {
    primary: 'mean-difference-B-minus-A/DL-v1', exploratory: ['Sleep latency'], targetSampleSize: 20,
    sampleSizeRationale: 'Detect a one point change with 20 adults.', cutoffGraceDays: 2, minCellSize: 5,
  },
  compensation: { type: 'none' },
  retention: { withdrawalData: 'exclude-all', months: 12 },
};

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

function mockServer() {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url !== '/api/studies' || init?.method !== 'POST') throw new Error(`unexpected request ${init?.method ?? 'GET'} ${url}`);
    return new Response(JSON.stringify({ id: 'study-1' }), { status: 200, headers: { 'content-type': 'application/json' } });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function sentBody(fetchMock: ReturnType<typeof mockServer>) {
  const init = fetchMock.mock.calls[0][1] as RequestInit | undefined;
  return JSON.parse(String(init?.body)) as { name: string; protocol: unknown };
}

/** Everything the researcher types, by the label they read. */
function enterPlan(overrides: Record<string, string> = {}) {
  const values: Record<string, string> = {
    'Study name': 'Evening sleep pilot',
    Hypothesis: plan.hypothesis,
    'What changes': plan.intervention.name,
    'Condition A': plan.intervention.a,
    'Condition B': plan.intervention.b,
    'Outcome name': plan.outcome.name,
    'Outcome unit': plan.outcome.unit,
    'Outcome minimum': String(plan.outcome.min),
    'Outcome maximum': String(plan.outcome.max),
    'Check-in window in days': String(plan.outcome.windowDays),
    'Start date': plan.startDate,
    'Study days': String(plan.durationDays),
    'Block size': String(plan.design.blockSize),
    'Who can take part': plan.eligibility.inclusion,
    'Who cannot take part': plan.eligibility.exclusion,
    'Minimum age': String(plan.eligibility.minAge),
    'Maximum concurrent studies': String(plan.eligibility.maxConcurrentStudies),
    'Consent version': plan.consent.version,
    'Consent text in English': plan.consent.texts.en,
    Sponsor: plan.team.sponsor,
    Investigator: plan.team.investigator,
    Coordinator: plan.team.coordinator,
    'Ethics determination': plan.ethics.determination,
    'Approving body': plan.ethics.approvingBody,
    Reference: plan.ethics.reference,
    'Participant questions': plan.team.participantContact,
    'Incident contact': plan.team.incidentContact,
    'Target sample size': String(plan.analysis.targetSampleSize),
    'Sample size rationale': plan.analysis.sampleSizeRationale,
    'Minimum report cell size': String(plan.analysis.minCellSize),
    'Cutoff grace days': String(plan.analysis.cutoffGraceDays),
    'Retention months': String(plan.retention.months),
    'Exploratory analyses': plan.analysis.exploratory.join('\n'),
    ...overrides,
  };
  for (const [label, value] of Object.entries(values)) fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe('study setup', () => {
  beforeEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it('sets a fresh start date when the form is opened, including across a year boundary', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-12-29T12:00:00Z'));
      const first = render(<StudySetupForm />);
      expect(screen.getByLabelText('Start date')).toHaveValue('2027-01-05');
      expect(JSON.parse((screen.getByLabelText('Import protocol JSON') as HTMLTextAreaElement).value).startDate).toBe('2027-01-05');
      first.unmount();
      vi.setSystemTime(new Date('2027-01-03T12:00:00Z'));
      render(<StudySetupForm />);
      expect(screen.getByLabelText('Start date')).toHaveValue('2027-01-10');
    } finally { vi.useRealTimers(); }
  });

  it('requires an explicit qualifying answer before adding a question', () => {
    render(<StudySetupForm />);
    fireEvent.change(screen.getByLabelText('Yes or no question'), { target: { value: 'Do you work nights?' } });
    expect(screen.getByRole('button', { name: 'Add question' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Answer needed to qualify'), { target: { value: 'no' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add question' }));
    expect(screen.getByText('No qualifies')).toBeInTheDocument();
    const protocol = JSON.parse((screen.getByLabelText('Import protocol JSON') as HTMLTextAreaElement).value);
    expect(protocol.eligibility.questions).toEqual([{ question: 'Do you work nights?', qualifyingAnswer: false }]);
    fireEvent.click(screen.getByRole('button', { name: 'Remove question: Do you work nights?' }));
    expect(screen.queryByText('No qualifies')).not.toBeInTheDocument();
  });

  it('changes the analysis method with the design', () => {
    render(<StudySetupForm />);
    fireEvent.change(screen.getByLabelText('Study design'), { target: { value: 'parallel-two-arm' } });
    const protocol = JSON.parse((screen.getByLabelText('Import protocol JSON') as HTMLTextAreaElement).value);
    expect(protocol.design.type).toBe('parallel-two-arm');
    expect(protocol.analysis.primary).toBe('difference-in-means/Welch-v1');
  });

  it('does not submit an invalid protocol', () => {
    const fetchMock = mockServer();
    render(<StudySetupForm />);
    fireEvent.click(screen.getByRole('button', { name: 'Create study draft' }));
    expect(screen.getByText('Fix the fields marked in red before creating the draft.')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
    const hypothesis = screen.getByLabelText(/^Hypothesis/);
    expect(hypothesis).toHaveAttribute('aria-invalid', 'true');
    // The rule and the hint are both announced, so both ids are in the description.
    expect(hypothesis).toHaveAttribute('aria-describedby', 'study-hypothesis-error study-hypothesis-hint');
    expect(document.getElementById('study-hypothesis-error')).toHaveTextContent(/./);
    fireEvent.change(hypothesis, { target: { value: 'A test hypothesis' } });
    expect(hypothesis).not.toHaveAttribute('aria-invalid');
    expect(hypothesis).toHaveAttribute('aria-describedby', 'study-hypothesis-hint');
  });

  it('preserves unapplied JSON edits and refuses to submit the older form values', () => {
    const fetchMock = mockServer();
    render(<StudySetupForm />);
    const json = screen.getByLabelText('Import protocol JSON') as HTMLTextAreaElement;
    fireEvent.change(json, { target: { value: '{ "draft": "unfinished"' } });
    fireEvent.change(screen.getByLabelText('Study design'), { target: { value: 'parallel-two-arm' } });
    expect(json.value).toBe('{ "draft": "unfinished"');
    fireEvent.click(screen.getByRole('button', { name: 'Create study draft' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Apply your JSON changes before creating the draft.');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('produces the same canonical bytes and hash from the form and from the JSON import', async () => {
    const formFetch = mockServer();
    const formView = render(<StudySetupForm />);
    enterPlan();
    fireEvent.click(screen.getByRole('button', { name: 'Create study draft' }));
    await waitFor(() => expect(formFetch).toHaveBeenCalledTimes(1));
    const fromForm = sentBody(formFetch);
    formView.unmount();

    const importFetch = mockServer();
    render(<StudySetupForm />);
    fireEvent.change(screen.getByLabelText('Study name'), { target: { value: 'Evening sleep pilot' } });
    fireEvent.change(screen.getByLabelText('Import protocol JSON'), { target: { value: JSON.stringify(plan, null, 2) } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply JSON' }));
    fireEvent.click(screen.getByRole('button', { name: 'Create study draft' }));
    await waitFor(() => expect(importFetch).toHaveBeenCalledTimes(1));
    const fromImport = sentBody(importFetch);

    expect(canonicalJson(fromForm.protocol)).toBe(canonicalJson(fromImport.protocol));
    expect(sha256(canonicalJson(fromForm.protocol))).toBe(sha256(canonicalJson(fromImport.protocol)));
    expect(canonicalJson(fromForm.protocol)).toBe(canonicalJson(plan));
    expect(fromForm.name).toBe(fromImport.name);
  }, 20_000);

  it('marks every rejected field with the rule that rejected it', () => {
    const fetchMock = mockServer();
    render(<StudySetupForm />);
    fireEvent.click(screen.getByRole('button', { name: 'Create study draft' }));
    expect(fetchMock).not.toHaveBeenCalled();
    for (const label of ['Hypothesis', 'What changes', 'Condition A', 'Condition B', 'Outcome name', 'Outcome unit', 'Consent text in English', 'Who can take part']) {
      const field = screen.getByLabelText(label);
      expect(field, label).toHaveAttribute('aria-invalid', 'true');
      // The description carries the rule and the hint, so every id in it has to resolve.
      const described = (field.getAttribute('aria-describedby') ?? '').split(' ').map(id => document.getElementById(id));
      expect(described.length, label).toBeGreaterThan(0);
      for (const node of described) expect(node, label).not.toBeNull();
      expect(described.map(node => node?.textContent ?? '').join(' '), label).toMatch(/./);
    }

    enterPlan({ 'Outcome minimum': '20' });
    fireEvent.click(screen.getByRole('button', { name: 'Create study draft' }));
    // The scale is one rule, so both ends say it.
    expect(screen.getAllByText('The maximum must be greater than the minimum.')).toHaveLength(2);

    fireEvent.change(screen.getByLabelText('Outcome minimum'), { target: { value: '0' } });
    fireEvent.change(screen.getByLabelText('Block size'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create study draft' }));
    expect(screen.getByText('Block size must be an even number from 2 to 8.')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Block size'), { target: { value: '4' } });
    fireEvent.change(screen.getByLabelText('Start date'), { target: { value: '2020-01-01' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create study draft' }));
    expect(screen.getByText('The start date must be today or later.')).toBeInTheDocument();
  }, 20_000);

  it('keeps the line breaks while an exploratory analysis is typed', () => {
    render(<StudySetupForm />);
    const lines = () => screen.getByLabelText('Exploratory analyses');
    const planInForm = () => JSON.parse((screen.getByLabelText('Import protocol JSON') as HTMLTextAreaElement).value);
    fireEvent.change(lines(), { target: { value: 'a' } });
    fireEvent.change(lines(), { target: { value: 'a\n' } });
    fireEvent.change(lines(), { target: { value: 'a\nb' } });
    expect(lines()).toHaveValue('a\nb');
    // The protocol takes the lines when the field is left, not on every keystroke.
    expect(planInForm().analysis.exploratory).toEqual([]);
    fireEvent.blur(lines());
    expect(lines()).toHaveValue('a\nb');
    expect(planInForm().analysis.exploratory).toEqual(['a', 'b']);
  });

  it('sends the analyses that were typed but never blurred', async () => {
    const fetchMock = mockServer();
    render(<StudySetupForm />);
    enterPlan({ 'Exploratory analyses': '' });
    const lines = screen.getByLabelText('Exploratory analyses');
    fireEvent.change(lines, { target: { value: 'sleep latency' } });
    fireEvent.change(lines, { target: { value: 'sleep latency\nwake count' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create study draft' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(sentBody(fetchMock).protocol).toMatchObject({ analysis: { exploratory: ['sleep latency', 'wake count'] } });
  });

  it('shows a sentence, never a message key, for every rule it reports', () => {
    render(<StudySetupForm />);
    fireEvent.change(screen.getByLabelText('Block size'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create study draft' }));
    // A short field names the catalog's own sentence, which is where `tooShort` used to point nowhere.
    expect(document.getElementById('study-hypothesis-error')).toHaveTextContent('Value is too short or too small.');
    expect(screen.getByText('Block size must be an even number from 2 to 8.')).toBeInTheDocument();
    for (const node of screen.getAllByRole('alert')) expect(node.textContent ?? '').not.toMatch(/studiesSetup\./);
  });

  it('reports a cleared number instead of writing a zero', () => {
    render(<StudySetupForm />);
    const minimum = screen.getByLabelText('Outcome minimum');
    fireEvent.change(minimum, { target: { value: '' } });
    expect(minimum).toHaveValue('');
    fireEvent.blur(minimum);
    expect(screen.getByText('Enter a number.')).toBeInTheDocument();
    expect(minimum).toHaveAttribute('aria-invalid', 'true');
  });

  it('reads a comma as the decimal separator and keeps a negative scale', async () => {
    const fetchMock = mockServer();
    render(<StudySetupForm />);
    enterPlan({ 'Outcome minimum': '-1,5' });
    fireEvent.click(screen.getByRole('button', { name: 'Create study draft' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(sentBody(fetchMock).protocol).toMatchObject({ outcome: { min: -1.5 } });
  });

  it('keeps the ethics registry out of the plan until it is filled', async () => {
    const fetchMock = mockServer();
    render(<StudySetupForm />);
    enterPlan();
    fireEvent.change(screen.getByLabelText('Ethics registry name (optional)'), { target: { value: 'ReBEC' } });
    fireEvent.change(screen.getByLabelText('Ethics registry URL (optional)'), { target: { value: 'https://example.invalid/registry' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create study draft' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(sentBody(fetchMock).protocol).toMatchObject({ ethics: { registry: { name: 'ReBEC', url: 'https://example.invalid/registry' } } });
  });

  it('lists the problems that have no control of their own', () => {
    render(<StudySetupForm />);
    const questions = Array.from({ length: 11 }, (_, index) => ({ question: `Question ${index + 1}`, qualifyingAnswer: true }));
    fireEvent.change(screen.getByLabelText('Import protocol JSON'), { target: { value: JSON.stringify({ ...plan, eligibility: { ...plan.eligibility, questions } }) } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply JSON' }));
    // The list of questions has a length rule and no control that could carry its message.
    expect(screen.getAllByText('Value is too long or too large.').length).toBeGreaterThan(0);
    expect(screen.getAllByText('eligibility.questions').length).toBeGreaterThan(0);
  });

  it('refuses a plan the request body would be too large to carry', async () => {
    const fetchMock = mockServer();
    render(<StudySetupForm />);
    const long = {
      ...plan,
      consent: { version: '1.0', texts: { en: 'x'.repeat(10000), 'pt-BR': 'y'.repeat(10000) } },
      analysis: { ...plan.analysis, sampleSizeRationale: 'z'.repeat(2000) },
      ethics: { ...plan.ethics, determination: 'd'.repeat(2000) },
      eligibility: { ...plan.eligibility, inclusion: 'i'.repeat(2000) },
    };
    fireEvent.change(screen.getByLabelText('Import protocol JSON'), { target: { value: JSON.stringify(long) } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply JSON' }));
    fireEvent.click(screen.getByRole('button', { name: 'Create study draft' }));
    expect(screen.getAllByText('The plan is too long to save. Shorten the consent texts or the analysis notes.').length).toBeGreaterThan(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('drops the Portuguese consent message once the text is corrected', () => {
    render(<StudySetupForm />);
    const portuguese = screen.getByLabelText('Consent text in Brazilian Portuguese (optional)');
    fireEvent.change(portuguese, { target: { value: 'curto' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create study draft' }));
    expect(document.getElementById('study-consent-portuguese-error')).toHaveTextContent('Value is too short or too small.');
    fireEvent.change(portuguese, { target: { value: 'curto, mas ainda longe dos trinta caracteres' } });
    expect(document.getElementById('study-consent-portuguese-error')).toBeNull();
  });

  it('refuses an imported plan the validator rejects', () => {
    const fetchMock = mockServer();
    render(<StudySetupForm />);
    fireEvent.change(screen.getByLabelText('Import protocol JSON'), { target: { value: JSON.stringify({ ...plan, startDate: '2020-01-01' }) } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply JSON' }));
    expect(screen.getByText('The start date must be today or later.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Create study draft' }));
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
