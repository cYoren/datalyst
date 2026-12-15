/** Synthetic allocation vectors only. Run with esbuild for node, then execute the bundle. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { allocateParallel, allocateWithinPerson } from '../src/studies/allocation';

const seed = Buffer.alloc(32, 3);
mkdirSync('verifier/vectors', { recursive: true });
const within = allocateWithinPerson(seed, 2, '2026-01-01', 6, 4);
const parallel = Array.from({ length: 8 }, (_, enrolmentIndex) => ({ enrolmentIndex, condition: allocateParallel(seed, enrolmentIndex) }));
writeFileSync('verifier/vectors/allocation.json', `${JSON.stringify({ seed: seed.toString('hex'), withinPerson: { enrolmentIndex: 2, durationDays: 6, blockSize: 4, assignments: within }, parallelTwoArm: { participants: parallel } }, null, 2)}\n`);
