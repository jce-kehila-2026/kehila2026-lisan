import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

// Admin screens once filled failed requests with demo users, students, words
// and conversations, and "saved" edits only on screen. Admins could not tell
// fake numbers from real ones (Dec 2026 incident). These patterns must never
// come back into shipped code.
const FORBIDDEN = [
  { pattern: /from\s+['"][^'"]*\/data\/[^'"]*(mock|demo|seed)[^'"]*['"]/i, why: 'imports a mock/demo data module' },
  { pattern: /\b(usesLocalData|usingMockData|setUsesLocalData|setUsingMockData)\b/, why: 'local-only "save" mode' },
  { pattern: /\b(adminDemoUsers|adminStudentsSeed|adminTeachersSeed|mockPendingWords|mockConversations)\b/, why: 'placeholder records' },
  { pattern: /@(student|lisan)\.demo\b/, why: 'demo account address' },
  { pattern: /['"]mock-[a-z-]*token['"]/, why: 'fake session token' },
];

const SRC = join(__dirname);

function sourceFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    if (!/\.(jsx?|tsx?)$/.test(name) || /\.test\.(jsx?|tsx?)$/.test(name)) return [];
    return [path];
  });
}

describe('shipped code has no placeholder data paths', () => {
  it.each(FORBIDDEN.map((rule) => [rule.why, rule.pattern]))('none %s', (_why, pattern) => {
    const offenders = sourceFiles(SRC)
      .filter((file) => pattern.test(readFileSync(file, 'utf8')))
      .map((file) => relative(SRC, file));
    expect(offenders).toEqual([]);
  });
});
