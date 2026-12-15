import { render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { StudyCreationForm } from './StudyWorkspace';

vi.mock('swr', () => ({ default: () => ({ mutate: vi.fn() }) }));

afterEach(() => vi.useRealTimers());

it('starts the example protocol in the future instead of using the expired fixture date', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-30T12:00:00Z'));
  render(<StudyCreationForm />);
  const protocol = JSON.parse((screen.getByLabelText('Protocol JSON') as HTMLTextAreaElement).value);
  expect(protocol.startDate).toBe('2027-01-06');
  expect(protocol.schemaVersion).toBe('datalyst.study.v1');
});
