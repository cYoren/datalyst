import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parallelCondition, withinSchedule } from '../lib/allocation.mjs';
import { agrees, parallelEstimate, studentTQuantile, withinPersonEstimate } from '../lib/estimators.mjs';
import { readVector } from '../testing.mjs';

test('within-person allocation reproduces A3\'s worked example', () => {
  const vector = readVector('allocation.json');
  const seed = Buffer.from(vector.seed, 'hex');
  const example = vector.withinPerson;
  const schedule = withinSchedule(seed, example.enrolmentIndex, example.durationDays, example.blockSize)
    .map(item => item.condition)
    .join('');
  assert.equal(schedule, example.assignments.map(item => item.condition).join(''));
  for (let index = 1; index < example.assignments.length; index += 1) {
    const gap = new Date(example.assignments[index].date) - new Date(example.assignments[index - 1].date);
    assert.equal(gap, 86_400_000, `assignment ${index} is not the next day`);
  }
});

test('parallel allocation reproduces A3\'s worked example', () => {
  const vector = readVector('allocation.json');
  const seed = Buffer.from(vector.seed, 'hex');
  const participants = vector.parallelTwoArm.participants;
  assert.deepEqual(
    participants.map(participant => parallelCondition(seed, participant.enrolmentIndex)),
    participants.map(participant => participant.condition),
  );
});

test('allocation rejects an invalid design parameter', () => {
  const seed = Buffer.alloc(32, 1);
  assert.throws(() => withinSchedule(seed, 0, 14, 3), /blockSize/);
  assert.throws(() => withinSchedule(Buffer.alloc(31), 0, 14, 4), /32 bytes/);
  assert.throws(() => parallelCondition(seed, -1), /enrolmentIndex/);
});

test('both estimators reproduce the vector expectations', () => {
  const vector = readVector('estimators.json');
  for (const item of vector.cases) {
    const computed = item.method === 'mean-difference-B-minus-A/DL-v1'
      ? withinPersonEstimate(item.participants)
      : parallelEstimate(item.participants);
    if (item.expected === null) {
      assert.equal(computed, null, item.name);
      continue;
    }
    assert.ok(computed, `${item.name} should compute an estimate`);
    for (const field of ['estimate', 'lower95', 'upper95']) {
      assert.ok(agrees(computed[field], item.expected[field]), `${item.name} ${field}: ${computed[field]} vs ${item.expected[field]}`);
    }
  }
});

test('Student t quantiles match published table values', () => {
  const table = { 1: 12.706204736174659, 2: 4.302652729749456, 5: 2.570581835636313, 10: 2.228138851986274, 30: 2.042272456301233 };
  for (const [df, expected] of Object.entries(table)) {
    assert.ok(Math.abs(studentTQuantile(Number(df)) - expected) < 1e-9, `df ${df}`);
  }
});

test('the agreement rule is 1e-9 relative to max(1, |reported|)', () => {
  assert.equal(agrees(1, 1 + 1e-10), true);
  assert.equal(agrees(1, 1 + 1e-8), false);
  assert.equal(agrees(1e6, 1e6 + 0.0005), true);
  assert.equal(agrees(1e6, 1e6 + 0.002), false);
  assert.equal(agrees(Number.NaN, 1), false);
});
