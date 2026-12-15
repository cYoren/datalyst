import { expect, it, vi } from 'vitest';
import { buildPublicationRequest, dispatchScheduledJobs, scheduledJobs } from './study-schedule';

it('dispatches only the configured cron expressions and authenticates publication requests', () => {
  expect(scheduledJobs('*/5 * * * *')).toEqual(['tick']);
  expect(scheduledJobs('0 3 * * *')).toEqual(['retention', 'daily']);
  expect(() => scheduledJobs('* * * * *')).toThrow();
  const request = buildPublicationRequest('synthetic-secret', 'daily', 'https://example.invalid');
  expect(request.method).toBe('POST');
  expect(request.headers.get('authorization')).toBe('Bearer synthetic-secret');
  expect(new URL(request.url).searchParams.get('job')).toBe('daily');
});

it('dispatches actual jobs and reports a daily failure after running retention', async () => {
  const send = vi.fn(async (request: Request) => new Response('', { status: new URL(request.url).searchParams.get('job') === 'daily' ? 503 : 200 }));
  await dispatchScheduledJobs('*/5 * * * *', 'secret', send, 'https://example.invalid');
  expect(send).toHaveBeenCalledTimes(1);
  expect(new URL(send.mock.calls[0][0].url).searchParams.get('job')).toBe('tick');
  send.mockClear();
  await expect(dispatchScheduledJobs('0 3 * * *', 'secret', send, 'https://example.invalid')).rejects.toThrow('scheduled job failed');
  expect(send).toHaveBeenCalledTimes(2);
  expect(new URL(send.mock.calls[0][0].url).pathname).toBe('/api/admin/retention');
  expect(new URL(send.mock.calls[1][0].url).searchParams.get('job')).toBe('daily');
});

it('marks the cron failed and logs when the publication origin is missing', async () => {
  const send = vi.fn(async (request: Request) => new Response('', { status: request ? 200 : 200 }));
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  await expect(dispatchScheduledJobs('0 3 * * *', 'secret', send)).rejects.toThrow('scheduled job failed');
  expect(send).toHaveBeenCalledTimes(1);
  expect(new URL(send.mock.calls[0][0].url).pathname).toBe('/api/admin/retention');
  expect(JSON.stringify(log.mock.calls)).toContain('publication disabled: missing origin');
  log.mockRestore();
});
