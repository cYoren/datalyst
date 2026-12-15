import { test, expect } from '@playwright/test';

// Prisma 7 hands the URL to `pg`, which silently falls back to localhost when it is empty.
const disposableDatabaseUrl = () => {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL is not set');
    return url;
};

test('edits and stops a schedule across mobile widths', async ({ page }) => {
    test.skip(process.env.MEDICATION_E2E_DISPOSABLE !== '1', 'Requires a disposable, consented self-hosted database.');
    const name = `Synthetic schedule ${Date.now()}`;
    await page.goto('/medications');
    await page.getByLabel('Substance', { exact: true }).fill(name);
    await page.getByRole('button', { name: 'Add record' }).click();
    const record = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name }) });
    await record.getByRole('button', { name: 'Show schedule' }).click();
    await expect(record.getByText('No structured schedule yet.')).toBeVisible();
    await record.getByLabel('Start date').fill('2026-01-01');
    await record.getByLabel('Time zone (IANA name)').fill('America/New_York');
    await record.getByLabel('Local times, separated by commas (24-hour format)').fill('01:30, 02:30');
    await record.getByRole('button', { name: 'Save schedule change' }).click();
    await expect(record.getByText(/2026-01-01/)).toBeVisible();
    await record.getByLabel('Check a date for clock changes').fill('2026-03-08');
    await record.getByRole('button', { name: 'Check date' }).click();
    await expect(record.getByText(/02:30.*does not exist/)).toBeVisible();
    await record.getByLabel('Check a date for clock changes').fill('2026-11-01');
    await record.getByRole('button', { name: 'Check date' }).click();
    await expect(record.getByText(/01:30.*occurs twice/)).toBeVisible();
    for (const width of [360, 390, 412]) {
        await page.setViewportSize({ width, height: 850 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
    await record.getByLabel('Start date').fill('2026-12-01');
    await record.getByLabel('Local times, separated by commas (24-hour format)').fill('09:00');
    await record.getByRole('button', { name: 'Save schedule change' }).click();
    await expect(record.locator('li').filter({ hasText: '2026-12-01' })).toContainText('09:00');
    await record.getByLabel('Start date').fill('2027-01-01');
    await record.getByLabel('Stop schedule from this date').check();
    await record.getByRole('button', { name: 'Save schedule change' }).click();
    await expect(record.locator('li').filter({ hasText: '2027-01-01' })).toContainText('Stopped');
    const exported = await (await page.request.get('/api/user/export')).json();
    const medication = exported.medications.find((item: { substance: string }) => item.substance === name);
    expect(medication.scheduleHistory).toEqual([
        expect.objectContaining({ effectiveDate: '2026-01-01', times: ['01:30', '02:30'] }),
        expect.objectContaining({ effectiveDate: '2026-12-01', times: ['09:00'] }),
        expect.objectContaining({ effectiveDate: '2027-01-01', weekdays: [], times: [] }),
    ]);
    page.once('dialog', dialog => dialog.accept());
    await record.getByRole('button', { name: 'Delete' }).click();
});

// Run only against a disposable, consented self-hosted account.
test('records can be saved, edited, archived, restored, exported and deleted', async ({ page }) => {
    test.skip(process.env.MEDICATION_E2E_DISPOSABLE !== '1', 'Requires a disposable, consented self-hosted database.');
    const name = `Synthetic medication ${Date.now()}`;
    await page.goto('/medications');
    for (const width of [360, 390, 412]) {
        await page.setViewportSize({ width, height: 850 });
        await expect(page.getByRole('heading', { name: 'Medications and supplements' })).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
    await page.getByLabel('Substance', { exact: true }).fill(name);
    await page.getByLabel('Formulation').fill('tablet');
    await page.getByLabel('Dose amount').fill('1');
    await page.getByLabel('Dose unit').fill('tablet');
    await page.getByRole('button', { name: 'Add record' }).click();
    const row = page.getByRole('listitem').filter({ hasText: name });
    await expect(row).toBeVisible();
    if (process.env.MEDICATION_SCREENSHOT) await page.screenshot({ path: process.env.MEDICATION_SCREENSHOT, fullPage: true });
    await row.getByRole('button', { name: 'Edit' }).click();
    await page.getByLabel('Strength').fill('10 mg');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(row).toContainText('10 mg');
    await row.getByRole('button', { name: 'Show dose history' }).click();
    await row.getByRole('button', { name: 'Record dose', exact: true }).click();
    await expect(row.getByText(/Taken ·/)).toBeVisible();
    await row.getByRole('button', { name: 'Correct dose' }).click();
    await row.getByLabel('Dose status').selectOption('skipped');
    await row.getByRole('button', { name: 'Save correction' }).click();
    await expect(row.locator('p').filter({ hasText: /Skipped ·/ })).toBeVisible();
    await row.getByText('Show correction history').click();
    await expect(row.getByText(/Taken ·/)).toBeVisible();
    await row.getByRole('button', { name: 'Archive' }).click();
    await expect(row).toContainText('Archived');
    await row.getByRole('button', { name: 'Restore' }).click();
    await expect(row).toContainText('Active');
    const exported = await page.request.get('/api/user/export');
    expect(exported.ok()).toBe(true);
    const exportData = await exported.json();
    const exportedRecord = exportData.medications.find((item: { substance: string }) => item.substance === name);
    expect(exportedRecord).toMatchObject({ strength: '10 mg' });
    expect(exportData.medicationDoses).toEqual(expect.arrayContaining([expect.objectContaining({ medicationId: exportedRecord.id, status: 'skipped', revisions: expect.arrayContaining([expect.objectContaining({ status: 'taken' }), expect.objectContaining({ status: 'skipped' })]) })]));
    page.once('dialog', (dialog) => dialog.accept());
    await row.getByRole('button', { name: 'Delete' }).click();
    await expect(row).toHaveCount(0);
});

test.describe('historical dose times', () => {
    test.use({ timezoneId: 'America/New_York' });
    test('handles gaps and repeated times on mobile', async ({ page }) => {
        test.skip(process.env.MEDICATION_E2E_DISPOSABLE !== '1', 'Requires a disposable, consented self-hosted database.');
        const name = `Synthetic time test ${Date.now()}`;
        await page.goto('/medications');
        await page.getByLabel('Substance', { exact: true }).fill(name);
        await page.getByRole('button', { name: 'Add record' }).click();
        const row = page.getByRole('listitem').filter({ hasText: name });
        await row.getByRole('button', { name: 'Show dose history' }).click();
        for (const width of [360, 390, 412]) {
            await page.setViewportSize({ width, height: 850 });
            expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        }
        await row.getByLabel('Dose date and time').fill('2026-03-08T02:30');
        await expect(row.getByRole('alert')).toContainText('does not exist');
        await row.getByLabel('Dose date and time').fill('2026-11-01T01:30');
        await expect(row.getByText('This time occurs twice. Choose which one.')).toBeVisible();
        await row.getByLabel('This time occurs twice. Choose which one.').selectOption({ label: 'Second occurrence (UTC-05:00)' });
        await row.getByRole('button', { name: 'Record dose', exact: true }).click();
        await row.getByRole('button', { name: 'Correct dose' }).click();
        await row.getByLabel('Dose date and time').fill('2026-10-31T12:00');
        await row.getByRole('button', { name: 'Save correction' }).click();
        await expect(row.getByRole('button', { name: 'Save correction' })).toHaveCount(0);
        const exported = await (await page.request.get('/api/user/export')).json();
        const medication = exported.medications.find((item: { substance: string }) => item.substance === name);
        const dose = exported.medicationDoses.find((item: { medicationId: string }) => item.medicationId === medication.id);
        expect(dose.occurredAt).toBe('2026-10-31T16:00:00.000Z');
        expect(dose.revisions[0].occurredAt).toBe('2026-11-01T06:30:00.000Z');
        page.once('dialog', dialog => dialog.accept());
        await row.getByRole('button', { name: 'Delete' }).click();
    });
});

test('a lost save response requires checking history before retry', async ({ page }) => {
    test.skip(process.env.MEDICATION_E2E_DISPOSABLE !== '1', 'Requires a disposable, consented self-hosted database.');
    const name = `Synthetic response loss ${Date.now()}`;
    await page.goto('/medications');
    await page.getByLabel('Substance', { exact: true }).fill(name);
    await page.getByRole('button', { name: 'Add record' }).click();
    const row = page.getByRole('listitem').filter({ hasText: name });
    await row.getByRole('button', { name: 'Show dose history' }).click();
    await expect(row.getByText('No doses recorded yet.')).toBeVisible();
    let lost = false;
    await page.route('**/api/medications/doses', async (route) => {
        if (route.request().method() === 'POST' && !lost) { lost = true; await route.fetch(); await route.abort(); }
        else await route.continue();
    });
    await row.getByRole('button', { name: 'Record dose', exact: true }).click();
    await expect(row.getByRole('alert')).toContainText('may have succeeded');
    await expect(row.getByRole('button', { name: 'Record dose', exact: true })).toBeDisabled();
    await page.reload();
    await row.getByRole('button', { name: 'Show dose history' }).click();
    await expect(row.getByRole('alert')).toContainText('may have succeeded');
    await expect(row.getByRole('button', { name: 'Record dose', exact: true })).toBeDisabled();
    await row.getByRole('button', { name: 'Hide dose history' }).click();
    await row.getByRole('button', { name: 'Show dose history' }).click();
    await expect(row.getByRole('button', { name: 'Record dose', exact: true })).toBeDisabled();
    await row.getByRole('button', { name: 'Reload dose history' }).click();
    await expect(row.getByText(/Taken ·/)).toBeVisible();
    await expect(row.getByRole('button', { name: 'Record dose', exact: true })).toBeDisabled();
    await row.getByRole('button', { name: 'Retry the same dose safely' }).click();
    await expect(row.getByRole('button', { name: 'Record dose', exact: true })).toBeEnabled();
    await expect(row.locator('p').filter({ hasText: /Taken ·/ })).toHaveCount(1);
    page.once('dialog', dialog => dialog.accept());
    await row.getByRole('button', { name: 'Delete' }).click();
});

test('shows correction conflicts and consent denial without retrying writes', async ({ page }) => {
    test.skip(process.env.MEDICATION_E2E_DISPOSABLE !== '1', 'Requires a disposable, consented self-hosted database.');
    const name = `Synthetic write errors ${Date.now()}`;
    await page.goto('/medications');
    await page.getByLabel('Substance', { exact: true }).fill(name);
    await page.getByRole('button', { name: 'Add record' }).click();
    const row = page.getByRole('listitem').filter({ hasText: name });
    await row.getByRole('button', { name: 'Show dose history' }).click();
    await row.getByRole('button', { name: 'Record dose', exact: true }).click();
    await row.getByRole('button', { name: 'Correct dose' }).click();
    await page.route('**/api/medications/doses', async route => {
        if (route.request().method() === 'PATCH') await route.fulfill({ status: 409, json: { error: 'conflict' } });
        else if (route.request().method() === 'POST') await route.fulfill({ status: 403, json: { error: 'consent_required' } });
        else await route.continue();
    });
    await row.getByRole('button', { name: 'Save correction' }).click();
    await expect(row.getByRole('alert')).toContainText('changed elsewhere');
    await expect(row.getByRole('button', { name: 'Save correction' })).toBeDisabled();
    await row.getByRole('button', { name: 'Reload dose history' }).click();
    await row.getByRole('button', { name: 'Record dose', exact: true }).click();
    await expect(row.getByRole('alert')).toContainText('consent is required');
    await expect(row.getByRole('button', { name: 'Record dose', exact: true })).toBeDisabled();
    page.once('dialog', dialog => dialog.accept());
    await row.getByRole('button', { name: 'Delete' }).click();
});

test('does not send a dose if recovery storage is unavailable', async ({ page }) => {
    test.skip(process.env.MEDICATION_E2E_DISPOSABLE !== '1', 'Requires a disposable, consented self-hosted database.');
    const name = `Synthetic storage failure ${Date.now()}`;
    await page.goto('/medications');
    await page.getByLabel('Substance', { exact: true }).fill(name);
    await page.getByRole('button', { name: 'Add record' }).click();
    const row = page.getByRole('listitem').filter({ hasText: name });
    await row.getByRole('button', { name: 'Show dose history' }).click();
    await expect(row.getByText('No doses recorded yet.')).toBeVisible();
    let writes = 0;
    await page.route('**/api/medications/doses', async route => {
        if (route.request().method() === 'POST') writes++;
        await route.continue();
    });
    await page.evaluate(() => {
        const original = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, value) {
            if (key.startsWith('datalyst.pending-dose.v2.')) throw new Error('storage unavailable');
            return original.call(this, key, value);
        };
    });
    await row.getByRole('button', { name: 'Record dose', exact: true }).click();
    await expect(row.getByRole('alert')).toContainText('temporary browser storage is unavailable');
    expect(writes).toBe(0);
    page.once('dialog', dialog => dialog.accept());
    await row.getByRole('button', { name: 'Delete' }).click();
});

test('redacted recovery marker pauses new writes', async ({ page }) => {
    test.skip(process.env.MEDICATION_E2E_DISPOSABLE !== '1', 'Requires a disposable, consented self-hosted database.');
    const name = `Synthetic redaction ${Date.now()}`;
    await page.goto('/medications');
    await page.getByLabel('Substance', { exact: true }).fill(name);
    await page.getByRole('button', { name: 'Add record' }).click();
    const row = page.getByRole('listitem').filter({ hasText: name });
    await expect(row).toBeVisible();
    const records = await (await page.request.get('/api/medications')).json();
    const id = records.records.find((record: { substance: string }) => record.substance === name).id;
    await page.evaluate(key => sessionStorage.setItem(key, JSON.stringify({ redacted: true })), `datalyst.pending-dose.v2.${encodeURIComponent(records.ownerId)}.${encodeURIComponent(id)}`);
    let failHistory = true;
    await page.route('**/api/medications/doses?**', async route => {
        if (failHistory) await route.fulfill({ status: 503 });
        else await route.continue();
    });
    await row.getByRole('button', { name: 'Show dose history' }).click();
    await expect(row.getByText(/recording is paused/)).toBeVisible();
    await expect(row.getByRole('button', { name: 'Reload dose history' })).toBeVisible();
    failHistory = false;
    await row.getByRole('button', { name: 'Reload dose history' }).click();
    await expect(row.getByText(/recording is paused/)).toBeVisible();
    await expect(row.getByRole('button', { name: 'Record dose', exact: true })).toBeDisabled();
    await row.getByRole('button', { name: 'Resolve previous save' }).click();
    await expect(row.getByText('The earlier save cannot arrive later. Check your history to see whether it was recorded.')).toBeVisible();
    const oldClient = await page.request.post('/api/medications/doses', { data: { medicationId: id, requestId: await page.evaluate(() => crypto.randomUUID()), values: { status: 'taken', occurredAt: '2026-01-01T10:00:00Z', timeZone: 'UTC', amount: 1, unit: 'tablet' } } });
    expect(oldClient.status()).toBe(409);
    expect((await oldClient.json()).error).toBe('generation_expired');
    await row.getByRole('button', { name: 'Record dose', exact: true }).click();
    await expect(row.getByText(/Taken ·/)).toBeVisible();
    page.once('dialog', dialog => dialog.accept());
    await row.getByRole('button', { name: 'Delete' }).click();
});

test('a late save response cannot erase a redacted recovery marker', async ({ page }) => {
    test.skip(process.env.MEDICATION_E2E_DISPOSABLE !== '1', 'Requires a disposable, consented self-hosted database.');
    const name = `Synthetic late response ${Date.now()}`;
    await page.goto('/medications');
    await page.getByLabel('Substance', { exact: true }).fill(name);
    await page.getByRole('button', { name: 'Add record' }).click();
    const row = page.getByRole('listitem').filter({ hasText: name });
    await expect(row).toBeVisible();
    const records = await (await page.request.get('/api/medications')).json();
    const medicationId = records.records.find((record: { substance: string }) => record.substance === name).id;
    const key = `datalyst.pending-dose.v2.${encodeURIComponent(records.ownerId)}.${encodeURIComponent(medicationId)}`;
    await row.getByRole('button', { name: 'Show dose history' }).click();
    await expect(row.getByText('No doses recorded yet.')).toBeVisible();
    let posts = 0;
    await page.route('**/api/medications/doses', async route => {
        if (route.request().method() !== 'POST') return route.continue();
        posts++;
        const requestId = route.request().postDataJSON().requestId;
        const response = await route.fetch();
        await page.evaluate(({ key, requestId }) => sessionStorage.setItem(key, JSON.stringify({ redacted: true, requestId })), { key, requestId });
        await route.fulfill({ response });
    });
    await row.getByRole('button', { name: 'Record dose', exact: true }).click();
    await expect(row.getByRole('alert')).toContainText('may have succeeded');
    expect(JSON.parse((await page.evaluate(key => sessionStorage.getItem(key), key))!).redacted).toBe(true);
    await row.getByRole('button', { name: 'Retry the same dose safely' }).click();
    await expect(row.getByRole('alert')).toContainText('temporary browser storage is unavailable or invalid');
    expect(posts).toBe(1);
    await page.unroute('**/api/medications/doses');
    await page.reload();
    await row.getByRole('button', { name: 'Show dose history' }).click();
    await row.getByRole('button', { name: 'Resolve previous save' }).click();
    await expect(row.getByText('The previous dose was recorded. Check your history before adding another.')).toBeVisible();
    await expect(row.locator('p').filter({ hasText: /Taken ·/ })).toHaveCount(1);
    page.once('dialog', dialog => dialog.accept());
    await row.getByRole('button', { name: 'Delete' }).click();
});

test('resolves a redacted request before a delayed write reaches the server', async ({ page }) => {
    test.skip(process.env.MEDICATION_E2E_DISPOSABLE !== '1', 'Requires a disposable, consented self-hosted database.');
    const name = `Synthetic recovery ${Date.now()}`;
    await page.goto('/medications');
    await page.getByLabel('Substance', { exact: true }).fill(name);
    await page.getByRole('button', { name: 'Add record' }).click();
    const row = page.getByRole('listitem').filter({ hasText: name });
    await expect(row).toBeVisible();
    const records = await (await page.request.get('/api/medications')).json();
    const id = records.records.find((record: { substance: string }) => record.substance === name).id;
    const key = `datalyst.pending-dose.v2.${encodeURIComponent(records.ownerId)}.${encodeURIComponent(id)}`;
    const requestId = await page.evaluate(key => {
        const id = crypto.randomUUID();
        sessionStorage.setItem(key, JSON.stringify({ redacted: true, requestId: id }));
        return id;
    }, key);
    await row.getByRole('button', { name: 'Show dose history' }).click();
    await page.route('**/api/medications/doses', async route => {
        if (route.request().method() === 'DELETE') await route.fulfill({ status: 503 });
        else await route.continue();
    });
    await row.getByRole('button', { name: 'Resolve previous save' }).click();
    await expect(row.getByText('Could not resolve the previous save. Recording remains paused. Try again when connected.')).toBeVisible();
    await expect(row.getByRole('button', { name: 'Record dose', exact: true })).toBeDisabled();
    expect(await page.evaluate(key => sessionStorage.getItem(key), key)).not.toBeNull();
    await page.unroute('**/api/medications/doses');
    await row.getByRole('button', { name: 'Resolve previous save' }).click();
    await expect(row.getByRole('status').filter({ hasText: 'cannot be recorded later' })).toBeVisible();
    expect(await page.evaluate(key => sessionStorage.getItem(key), key)).toBeNull();
    const late = await page.request.post('/api/medications/doses', { data: { medicationId: id, requestId, values: { status: 'taken', occurredAt: '2026-01-01T10:00:00Z', timeZone: 'UTC', amount: 1, unit: 'tablet' } } });
    expect(late.status()).toBe(409);
    expect((await late.json()).error).toBe('request_cancelled');
    await expect(row.getByRole('button', { name: 'Record dose', exact: true })).toBeEnabled();
    page.once('dialog', dialog => dialog.accept());
    await row.getByRole('button', { name: 'Delete' }).click();
});

test('recovers conflicting keyed and keyless saves without allowing delayed writes', async ({ page }) => {
    test.skip(process.env.MEDICATION_E2E_DISPOSABLE !== '1', 'Requires a disposable, consented self-hosted database.');
    const name = `Synthetic mixed recovery ${Date.now()}`;
    await page.goto('/medications');
    await page.getByLabel('Substance', { exact: true }).fill(name);
    await page.getByRole('button', { name: 'Add record' }).click();
    const row = page.getByRole('listitem').filter({ hasText: name });
    await expect(row).toBeVisible();
    const records = await (await page.request.get('/api/medications')).json();
    const medicationId = records.records.find((record: { substance: string }) => record.substance === name).id;
    const key = `datalyst.pending-dose.v2.${encodeURIComponent(records.ownerId)}.${encodeURIComponent(medicationId)}`;
    const legacy = `datalyst.pending-dose.v1.${medicationId}`;
    const requestId = await page.evaluate(({ key, legacy }) => {
        const requestId = crypto.randomUUID();
        sessionStorage.setItem(key, JSON.stringify({ redacted: true, requestId }));
        sessionStorage.setItem(legacy, JSON.stringify({ redacted: true }));
        return requestId;
    }, { key, legacy });
    await row.getByRole('button', { name: 'Show dose history' }).click();
    await page.route('**/api/medications/doses', async route => {
        if (route.request().method() === 'PUT') await route.fulfill({ status: 503 });
        else await route.continue();
    });
    await row.getByRole('button', { name: 'Resolve both previous saves' }).click();
    await expect(row.getByText('Could not resolve the previous save. Recording remains paused. Try again when connected.')).toBeVisible();
    for (const marker of [key, legacy]) expect(await page.evaluate(k => sessionStorage.getItem(k), marker)).not.toBeNull();
    await page.unroute('**/api/medications/doses');
    await row.getByRole('button', { name: 'Resolve both previous saves' }).click();
    await expect(row.getByText('The earlier save cannot arrive later. Check your history to see whether it was recorded.')).toBeVisible();
    for (const marker of [key, legacy]) expect(await page.evaluate(k => sessionStorage.getItem(k), marker)).toBeNull();
    const values = { status: 'taken', occurredAt: '2026-01-01T10:00:00Z', timeZone: 'UTC', amount: 1, unit: 'tablet' };
    const known = await page.request.post('/api/medications/doses', { data: { medicationId, requestId, values } });
    expect((await known.json()).error).toBe('request_cancelled');
    const unknown = await page.request.post('/api/medications/doses', { data: { medicationId, requestId: await page.evaluate(() => crypto.randomUUID()), values } });
    expect((await unknown.json()).error).toBe('generation_expired');
    await row.getByRole('button', { name: 'Record dose', exact: true }).click();
    await expect(row.locator('p').filter({ hasText: /Taken ·/ })).toHaveCount(1);
    page.once('dialog', dialog => dialog.accept());
    await row.getByRole('button', { name: 'Delete' }).click();
});

test('recovers a committed dose after consent withdrawal', async ({ page }) => {
    test.skip(process.env.MEDICATION_E2E_DISPOSABLE !== '1', 'Requires a disposable, consented self-hosted database.');
    const { PrismaClient } = await import('@prisma/client');
    const { PrismaPg } = await import('@prisma/adapter-pg');
    const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: disposableDatabaseUrl() }) });
    let ownerId = '';
    try {
        const name = `Synthetic committed recovery ${Date.now()}`;
        await page.goto('/medications');
        await page.getByLabel('Substance', { exact: true }).fill(name);
        await page.getByRole('button', { name: 'Add record' }).click();
        const row = page.getByRole('listitem').filter({ hasText: name });
        await expect(row).toBeVisible();
        const records = await (await page.request.get('/api/medications')).json();
        ownerId = records.ownerId;
        const medicationId = records.records.find((record: { substance: string }) => record.substance === name).id;
        const requestId = await page.evaluate(() => crypto.randomUUID());
        const saved = await page.request.post('/api/medications/doses', { data: { medicationId, requestId, values: { status: 'taken', occurredAt: '2026-01-01T10:00:00Z', timeZone: 'UTC', amount: 1, unit: 'tablet' } } });
        expect(saved.status()).toBe(201);
        const key = `datalyst.pending-dose.v2.${encodeURIComponent(ownerId)}.${encodeURIComponent(medicationId)}`;
        await page.evaluate(({ key, requestId }) => sessionStorage.setItem(key, JSON.stringify({ redacted: true, requestId })), { key, requestId });
        await db.user.update({ where: { id: ownerId }, data: { healthDataConsent: false } });
        await page.reload();
        await row.getByRole('button', { name: 'Show dose history' }).click();
        await row.getByRole('button', { name: 'Resolve previous save' }).click();
        await expect(row.getByText('The previous dose was recorded. Check your history before adding another.')).toBeVisible();
        await expect(row.locator('p').filter({ hasText: /Taken ·/ })).toHaveCount(1);
        expect(await page.evaluate(key => sessionStorage.getItem(key), key)).toBeNull();
        expect(await db.medicationDose.count({ where: { userId: ownerId, requestId } })).toBe(1);
        page.once('dialog', dialog => dialog.accept());
        await row.getByRole('button', { name: 'Delete' }).click();
    } finally {
        if (ownerId) await db.user.update({ where: { id: ownerId }, data: { healthDataConsent: true } });
        await db.$disconnect();
    }
});

test('redacts pending data in another tab without touching another account', async ({ page, context }) => {
    test.skip(process.env.MEDICATION_E2E_DISPOSABLE !== '1', 'Requires a disposable, consented self-hosted database.');
    const name = `Synthetic cross tab ${Date.now()}`;
    await page.goto('/medications');
    await page.getByLabel('Substance', { exact: true }).fill(name);
    await page.getByRole('button', { name: 'Add record' }).click();
    const row = page.getByRole('listitem').filter({ hasText: name });
    await expect(row).toBeVisible();
    const records = await (await page.request.get('/api/medications')).json();
    const medicationId = records.records.find((record: { substance: string }) => record.substance === name).id;
    const key = `datalyst.pending-dose.v2.${encodeURIComponent(records.ownerId)}.${encodeURIComponent(medicationId)}`;
    const otherKey = 'datalyst.pending-dose.v2.other.synthetic';
    const requestId = await page.evaluate(({ key, otherKey, medicationId }) => {
        const requestId = crypto.randomUUID();
        sessionStorage.setItem(key, JSON.stringify({ medicationId, requestId, values: { amount: 10 } }));
        sessionStorage.setItem(otherKey, 'other account data');
        return requestId;
    }, { key, otherKey, medicationId });
    const sender = await context.newPage();
    await sender.goto('/medications');
    const reloaded = page.waitForEvent('load');
    await sender.evaluate(ownerId => localStorage.setItem('datalyst.pending-dose.redact.v1', JSON.stringify({ ownerId, nonce: crypto.randomUUID() })), records.ownerId);
    await reloaded;
    await expect.poll(() => page.evaluate(key => sessionStorage.getItem(key), key)).toBe(JSON.stringify({ redacted: true, requestId }));
    expect(await page.evaluate(key => sessionStorage.getItem(key), otherKey)).toBe('other account data');
    await sender.close();
    await expect(row).toBeVisible();
    await row.getByRole('button', { name: 'Show dose history' }).click();
    await expect(row.getByRole('button', { name: 'Resolve previous save' })).toBeVisible();
    page.once('dialog', dialog => dialog.accept());
    await row.getByRole('button', { name: 'Delete' }).click();
});

test('replays a privacy signal missed before ownership data loads', async ({ page }) => {
    test.skip(process.env.MEDICATION_E2E_DISPOSABLE !== '1', 'Requires a disposable, consented self-hosted database.');
    const name = `Synthetic missed signal ${Date.now()}`;
    await page.goto('/medications');
    await page.getByLabel('Substance', { exact: true }).fill(name);
    await page.getByRole('button', { name: 'Add record' }).click();
    const row = page.getByRole('listitem').filter({ hasText: name });
    await expect(row).toBeVisible();
    const records = await (await page.request.get('/api/medications')).json();
    const medicationId = records.records.find((record: { substance: string }) => record.substance === name).id;
    const legacy = `datalyst.pending-dose.v1.${medicationId}`;
    const signal = `datalyst.pending-dose.redact.v2.${encodeURIComponent(records.ownerId)}`;
    const requestId = await page.evaluate(({ legacy, signal, medicationId }) => {
        const requestId = crypto.randomUUID();
        sessionStorage.setItem(legacy, JSON.stringify({ medicationId, requestId, values: { amount: 10 } }));
        localStorage.setItem(signal, crypto.randomUUID());
        return requestId;
    }, { legacy, signal, medicationId });
    await page.reload();
    await expect.poll(async () => page.evaluate(key => sessionStorage.getItem(key), legacy).catch(() => null)).toBe(JSON.stringify({ redacted: true, requestId }));
    await expect(row).toBeVisible();
    page.once('dialog', dialog => dialog.accept());
    await row.getByRole('button', { name: 'Delete' }).click();
});

test('replays a privacy signal after Chromium freezes and resumes a tab', async ({ page, context, browserName }) => {
    test.skip(process.env.MEDICATION_E2E_DISPOSABLE !== '1' || browserName !== 'chromium', 'Requires Chromium and a disposable, consented self-hosted database.');
    const name = `Synthetic frozen signal ${Date.now()}`;
    await page.goto('/medications');
    await page.getByLabel('Substance', { exact: true }).fill(name);
    await page.getByRole('button', { name: 'Add record' }).click();
    const row = page.getByRole('listitem').filter({ hasText: name });
    await expect(row).toBeVisible();
    const records = await (await page.request.get('/api/medications')).json();
    const medicationId = records.records.find((record: { substance: string }) => record.substance === name).id;
    const legacy = `datalyst.pending-dose.v1.${medicationId}`;
    const signal = `datalyst.pending-dose.redact.v2.${encodeURIComponent(records.ownerId)}`;
    const requestId = await page.evaluate(({ legacy, medicationId }) => {
        const requestId = crypto.randomUUID();
        sessionStorage.setItem(legacy, JSON.stringify({ medicationId, requestId, values: { amount: 10 } }));
        return requestId;
    }, { legacy, medicationId });
    const sender = await context.newPage();
    await sender.goto('/medications');
    const cdp = await context.newCDPSession(page);
    try {
        await cdp.send('Page.setWebLifecycleState', { state: 'frozen' });
        await sender.evaluate(key => localStorage.setItem(key, crypto.randomUUID()), signal);
    } finally {
        await cdp.send('Page.setWebLifecycleState', { state: 'active' });
        await cdp.detach();
        await sender.close();
    }
    await page.bringToFront();
    await expect.poll(async () => page.evaluate(key => sessionStorage.getItem(key), legacy).catch(() => null)).toBe(JSON.stringify({ redacted: true, requestId }));
    await expect(row).toBeVisible();
    page.once('dialog', dialog => dialog.accept());
    await row.getByRole('button', { name: 'Delete' }).click();
});

test('retries a privacy signal after browser storage rejects redaction', async ({ page, context }) => {
    test.skip(process.env.MEDICATION_E2E_DISPOSABLE !== '1', 'Requires a disposable, consented self-hosted database.');
    const name = `Synthetic storage failure ${Date.now()}`;
    await page.goto('/medications');
    await page.getByLabel('Substance', { exact: true }).fill(name);
    await page.getByRole('button', { name: 'Add record' }).click();
    const row = page.getByRole('listitem').filter({ hasText: name });
    await expect(row).toBeVisible();
    const records = await (await page.request.get('/api/medications')).json();
    const medicationId = records.records.find((record: { substance: string }) => record.substance === name).id;
    const legacy = `datalyst.pending-dose.v1.${medicationId}`;
    const signal = `datalyst.pending-dose.redact.v2.${encodeURIComponent(records.ownerId)}`;
    const requestId = await page.evaluate(({ legacy, medicationId }) => {
        const requestId = crypto.randomUUID();
        sessionStorage.setItem(legacy, JSON.stringify({ medicationId, requestId, values: { amount: 10 } }));
        const original = Storage.prototype.setItem;
        Storage.prototype.setItem = function(key, value) {
            if (this === sessionStorage && key === legacy) {
                document.documentElement.dataset.redactionBlocked = 'true';
                throw new DOMException('Storage unavailable', 'QuotaExceededError');
            }
            original.call(this, key, value);
        };
        return requestId;
    }, { legacy, medicationId });
    const sender = await context.newPage();
    await sender.goto('/medications');
    const version = await sender.evaluate(key => { const version = crypto.randomUUID(); localStorage.setItem(key, version); return version; }, signal);
    await expect.poll(() => page.evaluate(key => localStorage.getItem(key), signal)).toBe(version);
    await expect(page.locator('html')).toHaveAttribute('data-redaction-blocked', 'true');
    await expect(page.getByRole('alert').filter({ hasText: 'They may still be stored in this tab' })).toBeVisible();
    await expect(row).toHaveCount(0);
    expect(await page.evaluate(key => sessionStorage.getItem(key), signal)).not.toBe(version);
    await page.getByRole('button', { name: 'Retry removing temporary details' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'They may still be stored in this tab' })).toBeVisible();
    expect(await page.evaluate(key => sessionStorage.getItem(key), signal)).not.toBe(version);
    await page.reload();
    await expect.poll(async () => page.evaluate(key => sessionStorage.getItem(key), legacy).catch(() => null)).toBe(JSON.stringify({ redacted: true, requestId }));
    await expect.poll(async () => page.evaluate(key => sessionStorage.getItem(key), signal).catch(() => null)).toBe(version);
    await sender.close();
    await expect(row).toBeVisible();
    page.once('dialog', dialog => dialog.accept());
    await row.getByRole('button', { name: 'Delete' }).click();
});

test('redacts an owned legacy marker on a cross-tab privacy signal', async ({ page, context }) => {
    test.skip(process.env.MEDICATION_E2E_DISPOSABLE !== '1', 'Requires a disposable, consented self-hosted database.');
    const name = `Synthetic legacy signal ${Date.now()}`;
    await page.goto('/medications');
    await page.getByLabel('Substance', { exact: true }).fill(name);
    await page.getByRole('button', { name: 'Add record' }).click();
    const row = page.getByRole('listitem').filter({ hasText: name });
    await expect(row).toBeVisible();
    const records = await (await page.request.get('/api/medications')).json();
    const medicationId = records.records.find((record: { substance: string }) => record.substance === name).id;
    const legacy = `datalyst.pending-dose.v1.${medicationId}`;
    const requestId = await page.evaluate(({ legacy, medicationId }) => {
        const requestId = crypto.randomUUID();
        sessionStorage.setItem(legacy, JSON.stringify({ medicationId, requestId, values: { amount: 10 } }));
        sessionStorage.setItem('datalyst.pending-dose.v1.other', 'other account data');
        return requestId;
    }, { legacy, medicationId });
    const sender = await context.newPage();
    await sender.goto('/medications');
    const reloaded = page.waitForEvent('load');
    await sender.evaluate(ownerId => localStorage.setItem('datalyst.pending-dose.redact.v1', JSON.stringify({ ownerId, nonce: crypto.randomUUID() })), records.ownerId);
    await reloaded;
    expect(await page.evaluate(key => sessionStorage.getItem(key), legacy)).toBe(JSON.stringify({ redacted: true, requestId }));
    expect(await page.evaluate(() => sessionStorage.getItem('datalyst.pending-dose.v1.other'))).toBe('other account data');
    await sender.close();
    await expect(row).toBeVisible();
    await row.getByRole('button', { name: 'Show dose history' }).click();
    await expect(row.getByRole('button', { name: 'Resolve previous save' })).toBeVisible();
    page.once('dialog', dialog => dialog.accept());
    await row.getByRole('button', { name: 'Delete' }).click();
});

test('redacts current and owned legacy pending data after remote consent withdrawal', async ({ page }) => {
    test.skip(process.env.MEDICATION_E2E_DISPOSABLE !== '1', 'Requires a disposable, consented self-hosted database.');
    const { PrismaClient } = await import('@prisma/client');
    const { PrismaPg } = await import('@prisma/adapter-pg');
    const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: disposableDatabaseUrl() }) });
    let ownerId = '';
    try {
        const names = [`Synthetic remote consent A ${Date.now()}`, `Synthetic remote consent B ${Date.now()}`, `Synthetic remote consent conflict ${Date.now()}`];
        await page.goto('/medications');
        for (const name of names) {
            await page.getByLabel('Substance', { exact: true }).fill(name);
            await page.getByRole('button', { name: 'Add record' }).click();
            await expect(page.getByRole('listitem').filter({ hasText: name })).toBeVisible();
        }
        const records = await (await page.request.get('/api/medications')).json();
        ownerId = records.ownerId;
        const ids = names.map(name => records.records.find((record: { substance: string }) => record.substance === name).id as string);
        const firstKey = `datalyst.pending-dose.v2.${encodeURIComponent(ownerId)}.${encodeURIComponent(ids[0])}`;
        const legacyKey = `datalyst.pending-dose.v1.${ids[1]}`;
        const secondKey = `datalyst.pending-dose.v2.${encodeURIComponent(ownerId)}.${encodeURIComponent(ids[1])}`;
        const conflictKey = `datalyst.pending-dose.v2.${encodeURIComponent(ownerId)}.${encodeURIComponent(ids[2])}`;
        const conflictLegacy = `datalyst.pending-dose.v1.${ids[2]}`;
        const requests = await page.evaluate(({ firstKey, legacyKey, conflictKey, conflictLegacy, ids }) => {
            const requests = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];
            sessionStorage.setItem(firstKey, JSON.stringify({ medicationId: ids[0], requestId: requests[0], values: { amount: 10 } }));
            sessionStorage.setItem(legacyKey, JSON.stringify({ medicationId: ids[1], requestId: requests[1], values: { amount: 20 } }));
            sessionStorage.setItem(conflictKey, JSON.stringify({ medicationId: ids[2], requestId: requests[2], values: { amount: 30 } }));
            sessionStorage.setItem(conflictLegacy, JSON.stringify({ medicationId: ids[2], requestId: requests[3], values: { amount: 40 } }));
            sessionStorage.setItem('datalyst.pending-dose.v2.other.synthetic', 'other account data');
            return requests;
        }, { firstKey, legacyKey, conflictKey, conflictLegacy, ids });
        await db.user.update({ where: { id: ownerId }, data: { healthDataConsent: false } });
        await page.reload();
        await expect.poll(() => page.evaluate(key => sessionStorage.getItem(key), firstKey)).toBe(JSON.stringify({ redacted: true, requestId: requests[0] }));
        expect(await page.evaluate(key => sessionStorage.getItem(key), secondKey)).toBe(JSON.stringify({ redacted: true, requestId: requests[1] }));
        expect(await page.evaluate(key => sessionStorage.getItem(key), legacyKey)).toBeNull();
        expect(await page.evaluate(key => sessionStorage.getItem(key), conflictKey)).toBe(JSON.stringify({ redacted: true, requestId: requests[2] }));
        expect(await page.evaluate(key => sessionStorage.getItem(key), conflictLegacy)).toBe(JSON.stringify({ redacted: true, requestId: requests[3] }));
        expect(await page.evaluate(() => sessionStorage.getItem('datalyst.pending-dose.v2.other.synthetic'))).toBe('other account data');
        const row = page.getByRole('listitem').filter({ hasText: names[0] });
        await row.getByRole('button', { name: 'Show dose history' }).click();
        await expect(row.getByRole('button', { name: 'Resolve previous save' })).toBeVisible();
        const conflictRow = page.getByRole('listitem').filter({ hasText: names[2] });
        await conflictRow.getByRole('button', { name: 'Show dose history' }).click();
        await expect(conflictRow.getByText('Two previous saves need checking. Resolve both before recording another dose.')).toBeVisible();
        let cancellationCount = 0;
        await page.route('**/api/medications/doses', async route => {
            if (route.request().method() === 'DELETE' && ++cancellationCount === 2) await route.fulfill({ status: 503 });
            else await route.continue();
        });
        await conflictRow.getByRole('button', { name: 'Resolve both previous saves' }).click();
        await expect(conflictRow.getByText('Could not resolve the previous save. Recording remains paused. Try again when connected.')).toBeVisible();
        expect(await page.evaluate(key => sessionStorage.getItem(key), conflictKey)).not.toBeNull();
        expect(await page.evaluate(key => sessionStorage.getItem(key), conflictLegacy)).not.toBeNull();
        await page.unroute('**/api/medications/doses');
        await conflictRow.getByRole('button', { name: 'Resolve both previous saves' }).click();
        await expect(conflictRow.getByText('The previous save did not complete. It cannot be recorded later.')).toBeVisible();
        expect(await page.evaluate(key => sessionStorage.getItem(key), conflictKey)).toBeNull();
        expect(await page.evaluate(key => sessionStorage.getItem(key), conflictLegacy)).toBeNull();
        await db.user.update({ where: { id: ownerId }, data: { healthDataConsent: true } });
        for (const requestId of requests.slice(2)) {
            const late = await page.request.post('/api/medications/doses', { data: { medicationId: ids[2], requestId, values: { status: 'taken', occurredAt: '2026-01-01T10:00:00Z', timeZone: 'UTC', amount: 1, unit: 'tablet' } } });
            expect(late.status()).toBe(409);
            expect((await late.json()).error).toBe('request_cancelled');
        }
        for (const name of names) {
            page.once('dialog', dialog => dialog.accept());
            await page.getByRole('listitem').filter({ hasText: name }).getByRole('button', { name: 'Delete' }).click();
        }
    } finally {
        if (ownerId) await db.user.update({ where: { id: ownerId }, data: { healthDataConsent: true } });
        await db.$disconnect();
    }
});
