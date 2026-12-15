import { expect, test } from '@playwright/test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { participationDisclosure } from '../src/studies/protocol';
import { protocolFixture } from '../src/studies/record-fixture';

const v2Protocol = {
  ...protocolFixture,
  consent: { ...protocolFixture.consent, texts: { en: protocolFixture.consent.texts.en, 'pt-BR': 'Entendo que este é um estudo de pesquisa voluntário.' } },
};

test('DR1 rehearsal completes synthetic study lifecycle without chain writes', async ({ page }) => {
  const code = 'a'.repeat(36);
  const protocolHash = 'b'.repeat(64);
  const lockCommitment = 'c'.repeat(64);
  const actions: string[] = [];
  const forbiddenChainRequests: string[] = [];
  let withdrawn = false;
  let status = 'DRAFT';
  const repoRoot = resolve(__dirname, '..');
  const evidence = readFileSync(resolve(repoRoot, 'verifier/vectors/evidence.json'), 'utf8');

  page.on('request', request => {
    const payload = request.postData() ?? '';
    if (/base-sepolia|eth_send(?:Transaction|RawTransaction)/i.test(`${request.url()}\n${payload}`)) forbiddenChainRequests.push(request.url());
  });
  await page.route('**/api/studies/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const post = request.method() === 'POST';
    if (path === `/api/studies/join/${code}`) {
      if (post) {
        const body = JSON.parse(request.postData() ?? '{}') as Record<string, unknown>;
        if (body.accepted !== true || typeof body.lockCommitment !== 'string' || body.locale !== 'en' || !Array.isArray(body.eligibilityAnswers)) return route.fulfill({ json: { error: 'invalid consent fixture' }, status: 400 });
        actions.push('consent');
        return route.fulfill({ json: { id: 'study-1', experimentId: 'experiment-1' }, status: 201 });
      }
      return route.fulfill({ json: { name: 'Synthetic focus study', protocol: v2Protocol, protocolHash, lockCommitment, consentVersion: '1', participationDisclosure } });
    }
    if (path === '/api/studies/study-1/participation') {
      return route.fulfill({ json: { name: 'Synthetic focus study', protocol: v2Protocol, withdrawnAt: withdrawn ? '2026-12-02T12:00:00Z' : null, experimentId: 'experiment-1', today: '2099-01-01', scheduledDays: 14, schedule: withdrawn ? [] : [{ date: '2099-01-01', condition: 'B' }], consent: { acceptedAt: '2026-12-02T12:00:00Z', protocolHash, text: `${v2Protocol.consent.texts.en}\n\n${participationDisclosure}` } } });
    }
    if (path === '/api/studies/study-1/withdraw') { withdrawn = true; actions.push('withdraw'); return route.fulfill({ json: { withdrawn: true } }); }
    if (path === '/api/studies/study-1/reviewer-export') return route.fulfill({ body: evidence, headers: { 'content-type': 'application/json', 'content-disposition': 'attachment; filename="reviewer-export.json"' } });
    const action = path.match(/^\/api\/studies\/study-1\/(lock|approve|enrolment-open|enrolment-close|collection-close|report-publish)$/)?.[1];
    if (post && action) {
      const body = JSON.parse(request.postData() ?? '{}') as Record<string, unknown>;
      const validBody = action === 'approve' ? body.kind === 'lock' : Object.keys(body).length === 0;
      if (!validBody) return route.fulfill({ json: { error: 'invalid lifecycle fixture' }, status: 400 });
      actions.push(action);
      if (action === 'collection-close') status = 'ANALYSIS';
      if (action === 'report-publish') status = 'REPORTED';
      return route.fulfill({ json: { status } });
    }
    if (path === '/api/studies/study-1') return route.fulfill({ json: { study: { id: 'study-1', name: 'Synthetic focus study', status, protocol: v2Protocol, protocolHash }, role: 'OWNER', joinCode: code, participants: [], rows: [], effects: [], excluded: [], invalidDays: 0, metaAnalysis: null, limitations: 'Synthetic rehearsal.' } });
    return route.fulfill({ json: { error: 'unmatched synthetic route' }, status: 404 });
  });
  await page.route('**/api/entries', route => { actions.push('check-in'); return route.fulfill({ json: { id: 'entry-1' }, status: 201 }); });

  await page.setExtraHTTPHeaders({ 'cf-ipcountry': 'US' });
  await page.goto(`/join/${code}`);
  await expect(page.getByText(participationDisclosure)).toBeVisible();
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Join study' }).click();
  await page.getByRole('link', { name: 'Open participant home' }).click();
  await expect(page.getByText('Synthetic focus study')).toBeVisible();
  const checkIn = await page.evaluate(async () => { const response = await fetch('/api/entries', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ synthetic: true }) }); return response.status; });
  expect(checkIn).toBe(201);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Confirm leaving' }).click();
  await expect(page.getByText(/withdrew/i)).toBeVisible();

  const postStudyAction = async (action: string, body?: unknown) => page.evaluate(async ({ actionName, requestBody }) => { const response = await fetch(`/api/studies/study-1/${actionName}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(requestBody ?? {}) }); return { status: response.status, body: await response.json() }; }, { actionName: action, requestBody: body });
  for (const action of ['lock', 'approve', 'enrolment-open', 'enrolment-close', 'collection-close', 'report-publish']) expect((await postStudyAction(action, action === 'approve' ? { kind: 'lock' } : {})).status).toBe(200);
  const exportResponse = await page.evaluate(async () => { const response = await fetch('/api/studies/study-1/reviewer-export'); return { status: response.status, body: await response.text() }; });
  expect(exportResponse.status).toBe(200);
  expect(JSON.parse(exportResponse.body)).toEqual(JSON.parse(evidence));
  expect(actions).toEqual(['consent', 'check-in', 'withdraw', 'lock', 'approve', 'enrolment-open', 'enrolment-close', 'collection-close', 'report-publish']);
  expect(forbiddenChainRequests).toEqual([]);

  const rehearsalDir = mkdtempSync(join(tmpdir(), 'datalyst-dr1-'));
  const exportPath = join(rehearsalDir, 'reviewer-export.json');
  writeFileSync(exportPath, exportResponse.body);
  const verification = spawnSync(process.execPath, ['verifier/cli.mjs', exportPath, '--offline'], { cwd: repoRoot, encoding: 'utf8', timeout: 30_000 });
  rmSync(rehearsalDir, { recursive: true, force: true });
  expect(verification.error).toBeUndefined();
  expect(verification.status, verification.stderr || verification.stdout).toBe(0);
});
