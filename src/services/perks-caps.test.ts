// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HabitService } from './habit.service';
import { createExperiment, type ExperimentFormInput } from './experiment.service';

const mocks = vi.hoisted(() => ({
  prisma: {
    habit: { count: vi.fn(), create: vi.fn(), findFirst: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    subvariable: { createMany: vi.fn() },
    experiment: { count: vi.fn(), create: vi.fn() },
    assignment: { createMany: vi.fn() },
    $transaction: vi.fn(),
  },
  isProUser: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({ prisma: mocks.prisma }));
vi.mock('@/lib/billing/entitlement.server', () => ({ isProUser: mocks.isProUser }));
vi.mock('./template.service', () => ({ TemplateService: {} }));

const habitInput = {
  name: 'Sleep',
  color: '#000000',
  icon: 'moon',
  schedule: '{}',
  scheduleType: 'DAILY',
  scheduleDays: [],
  timeBlock: 'ANYTIME',
  subvariables: [],
} as never;

const experimentInput = {
  name: 'Synthetic trial',
  hypothesis: 'Synthetic',
  independentId: 'input',
  dependentId: 'outcome',
  startDate: '2026-10-01',
  endDate: '2026-10-08',
  status: 'PLANNING',
  type: 'OBSERVATIONAL',
  randomizationType: 'SIMPLE',
  washoutPeriod: 0,
  blockSize: 1,
  isBlind: false,
  conditions: [{ label: 'A' }, { label: 'B' }],
} as ExperimentFormInput;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.prisma.$transaction.mockImplementation(async (fn: (tx: typeof mocks.prisma) => unknown) => fn(mocks.prisma));
  mocks.prisma.habit.create.mockResolvedValue({ id: 'habit-1' });
  mocks.prisma.experiment.create.mockResolvedValue({ id: 'trial-1', status: 'PLANNING' });
  mocks.prisma.habit.findFirst.mockImplementation(async ({ where }) => ({ id: where.id }));
  mocks.prisma.habit.count.mockResolvedValue(0);
  mocks.prisma.experiment.count.mockResolvedValue(0);
  mocks.isProUser.mockResolvedValue(false);
});

describe('free plan caps', () => {
  it('blocks the fourth active tracker for free and allows it for Pro', async () => {
    mocks.prisma.habit.count.mockResolvedValue(3);
    await expect(HabitService.createHabit('owner', habitInput)).rejects.toMatchObject({ status: 403 });
    expect(mocks.prisma.habit.create).not.toHaveBeenCalled();

    mocks.isProUser.mockResolvedValue(true);
    await expect(HabitService.createHabit('owner', habitInput)).resolves.toMatchObject({ id: 'habit-1' });
    expect(mocks.prisma.habit.create).toHaveBeenCalledTimes(1);
  });

  it('blocks unarchiving a tracker when three are already active', async () => {
    mocks.prisma.habit.findUnique.mockResolvedValue({ id: 'habit-4', userId: 'owner', archived: true, subvariables: [] });
    mocks.prisma.habit.update.mockResolvedValue({ id: 'habit-4', archived: false });
    mocks.prisma.habit.count.mockResolvedValue(3);
    await expect(HabitService.updateHabit('owner', 'habit-4', { archived: false } as never)).rejects.toMatchObject({ status: 403 });
    expect(mocks.prisma.habit.update).not.toHaveBeenCalled();

    mocks.isProUser.mockResolvedValue(true);
    await expect(HabitService.updateHabit('owner', 'habit-4', { archived: false } as never)).resolves.toMatchObject({ id: 'habit-4' });
    expect(mocks.prisma.habit.update).toHaveBeenCalledTimes(1);
  });

  it('blocks a second ongoing Lab experiment for free and allows it for Pro', async () => {
    mocks.prisma.experiment.count.mockResolvedValue(1);
    await expect(createExperiment('owner', experimentInput)).rejects.toMatchObject({ status: 403 });
    expect(mocks.prisma.experiment.create).not.toHaveBeenCalled();

    mocks.isProUser.mockResolvedValue(true);
    await expect(createExperiment('owner', experimentInput)).resolves.toMatchObject({ id: 'trial-1' });
    expect(mocks.prisma.experiment.create).toHaveBeenCalledTimes(1);
  });
});
