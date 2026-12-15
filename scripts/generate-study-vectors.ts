/** Synthetic vectors only. Run with esbuild: bundle for node, then execute the bundle. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { generateStudyVectors } from '../src/studies/study-vectors';

mkdirSync('verifier/vectors', { recursive: true });
for (const [name, value] of Object.entries(generateStudyVectors())) {
  writeFileSync(`verifier/vectors/${name}.json`, `${JSON.stringify(value, null, 2)}\n`);
}
