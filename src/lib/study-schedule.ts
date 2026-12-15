import { buildScheduledRetentionRequest } from './retention-cron';

export const PUBLICATION_TICK_CRON = '*/5 * * * *';
export const RETENTION_DAILY_CRON = '0 3 * * *';

export function scheduledJobs(cron: string): ('retention' | 'tick' | 'daily')[] {
  if (cron === PUBLICATION_TICK_CRON) return ['tick'];
  if (cron === RETENTION_DAILY_CRON) return ['retention', 'daily'];
  throw new Error('Unknown scheduled event');
}

export function buildPublicationRequest(secret: string, job: 'tick' | 'daily', origin: string): Request {
  const url = new URL('/api/admin/study-publication', origin);
  if (url.protocol !== 'https:') throw new Error('Publication origin must use HTTPS');
  url.searchParams.set('job', job);
  return new Request(url, { method: 'POST', headers: { authorization: `Bearer ${secret}` } });
}

export async function dispatchScheduledJobs(cron: string, secret: string, send: (request: Request) => Promise<Response>, origin?: string): Promise<void> {
  let failed = false;
  for (const job of scheduledJobs(cron)) {
    if (job !== 'retention' && !origin) {
      failed = true;
      console.error('publication disabled: missing origin');
      continue;
    }
    const request = job === 'retention'
      ? buildScheduledRetentionRequest(secret)
      : buildPublicationRequest(secret, job, origin!);
    try {
      const response = await send(request);
      console.log(`${job} cron: ${response.status} ${(await response.text()).slice(0, 500)}`);
      if (!response.ok) failed = true;
    } catch { failed = true; console.error(`${job} cron request failed`); }
  }
  if (failed) throw new Error('scheduled job failed');
}
