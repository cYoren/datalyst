import { test, expect } from '@playwright/test';

test('schedule editor handles mobile DST and an uncertain save', async ({ page }) => {
    const history: Array<{ effectiveDate: string; timeZone: string; weekdays: number[]; times: string[] }> = [];
    let generation = 0;
    let loseResponse = false;
    await page.route('**/api/user', route => route.fulfill({ json: { id: 'synthetic-owner', email: 'synthetic@example.invalid' } }));
    await page.route('**/api/medications', route => route.fulfill({ json: { ownerId: 'synthetic-owner', consent: true, records: [{ id: 'synthetic-med', substance: 'Synthetic medication', formulation: null, strength: null, dose: null, doseUnit: null, route: null, schedule: 'Existing note', archived: false }] } }));
    await page.route('**/api/medications/schedule**', async route => {
        const method = route.request().method();
        if (method === 'PUT') return route.fulfill({ json: { generation: ++generation } });
        if (method === 'GET') return route.fulfill({ json: { history, generation } });
        const body = route.request().postDataJSON();
        if (body.generation !== generation || body.expectedLength !== history.length) return route.fulfill({ status: 409, json: { error: 'conflict' } });
        history.push(body.version);
        if (loseResponse) { loseResponse = false; return route.abort(); }
        return route.fulfill({ status: 201, json: { history } });
    });
    await page.goto('/medications');
    const record = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Synthetic medication' }) });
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
    await record.getByLabel('Start date').fill('2027-01-01');
    await record.getByLabel('Stop schedule from this date').check();
    loseResponse = true;
    await record.getByRole('button', { name: 'Save schedule change' }).click();
    await expect(record.getByRole('alert')).toContainText('may have been saved');
    await record.getByRole('button', { name: 'Resolve and reload schedule' }).click();
    await expect(record.locator('li').filter({ hasText: '2027-01-01' })).toContainText('Stopped');
    expect(generation).toBe(2);
    await expect(record.getByText('Existing note')).toBeVisible();
});
