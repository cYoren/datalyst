import 'server-only';
import { FREE_CAPS } from './plans';
import { ServiceError } from '@/lib/error-utils';

type CountFn = (args: { where: Record<string, unknown> }) => Promise<number>;

interface CapClient {
  habit?: { count?: CountFn };
  experiment?: { count?: CountFn };
  $queryRaw?: unknown;
}

async function lockUserRow(client: CapClient, userId: string): Promise<void> {
  if (typeof client.$queryRaw !== 'function') return;
  await (client.$queryRaw as (strings: TemplateStringsArray, ...values: unknown[]) => Promise<unknown>)`
    SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE
  `;
}

async function countOrZero(counter: CountFn | undefined, where: Record<string, unknown>): Promise<number> {
  if (typeof counter !== 'function') return 0;
  const count = await counter({ where });
  return typeof count === 'number' && Number.isFinite(count) ? count : 0;
}

/** Check-and-claim tracker capacity under the user's row lock inside the caller's transaction. */
export async function assertTrackerCapacity(
  client: unknown,
  userId: string,
  options: { adding?: number; isPro: boolean },
): Promise<void> {
  if (options.isPro) return;
  const adding = options.adding ?? 1;
  if (adding <= 0) return;
  const db = client as CapClient;
  await lockUserRow(db, userId);
  const active = await countOrZero(db.habit?.count, { userId, archived: false });
  if (active + adding > FREE_CAPS.trackers) {
    throw new ServiceError('Free plan supports up to 3 trackers. Upgrade to Pro for unlimited trackers.', 403);
  }
}

/** Check-and-claim Lab experiment capacity under the user's row lock inside the caller's transaction. */
export async function assertExperimentCapacity(
  client: unknown,
  userId: string,
  options: { adding?: number; isPro: boolean },
): Promise<void> {
  if (options.isPro) return;
  const adding = options.adding ?? 1;
  if (adding <= 0) return;
  const db = client as CapClient;
  await lockUserRow(db, userId);
  const ongoing = await countOrZero(db.experiment?.count, { userId, status: { in: ['PLANNING', 'ACTIVE'] } });
  if (ongoing + adding > FREE_CAPS.activeExperiments) {
    throw new ServiceError('Free plan supports 1 active Lab experiment. Upgrade to Pro for unlimited experiments.', 403);
  }
}
