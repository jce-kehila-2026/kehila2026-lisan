// Fails the build if demo/placeholder data reached the production bundle.
// Runs after `vite build` (see package.json "build").
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const DIST = new URL('../dist/', import.meta.url).pathname;
const MARKERS = ['@student.demo', '@lisan.demo', 'mock-teacher-token', 'mock-recovery-token', 'student_001'];

const files = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });

const hits = files(DIST)
  .filter((file) => /\.(js|html)$/.test(file))
  .flatMap((file) => {
    const text = readFileSync(file, 'utf8');
    return MARKERS.filter((marker) => text.includes(marker)).map((marker) => `${file}: ${marker}`);
  });

if (hits.length > 0) {
  console.error('Placeholder data found in the production bundle:\n' + hits.join('\n'));
  process.exit(1);
}

console.log(`check-bundle: no placeholder data in ${DIST}`);
