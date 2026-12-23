import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Cross-platform test runner.
 *
 * Test files are listed explicitly (no shell globbing, no extra dependencies) so
 * the same command works on Windows PowerShell, cmd, Git Bash and CI. Files that
 * have not been created yet are skipped with a warning instead of failing.
 */

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const TEST_FILES = [
  'src/utils/campus.test.ts',
  'src/utils/hospitalSearch.test.ts',
  'src/data/parkingData.test.ts',
  'src/utils/emergency.test.ts',
  'src/utils/patientJourney.test.ts',
  'src/utils/operatingHours.test.ts',
  'src/utils/campusRouting.geometry.test.ts',
  'src/scene/fieldGeometry.test.ts',
  'src/data/contentIntegrity.test.ts',
  'src/server/app.test.ts',
];

const argv = process.argv.slice(2);
const listOnly = argv.includes('--list');

const present = TEST_FILES.filter((rel) => existsSync(path.join(ROOT, rel)));
const missing = TEST_FILES.filter((rel) => !existsSync(path.join(ROOT, rel)));

if (missing.length > 0) {
  console.log(`[run-tests] Bỏ qua ${missing.length} tệp chưa tồn tại: ${missing.join(', ')}`);
}
console.log(`[run-tests] Chạy ${present.length} tệp: ${present.join(', ')}`);

if (listOnly) {
  process.exit(0);
}

if (present.length === 0) {
  console.error('[run-tests] Không tìm thấy tệp test nào để chạy.');
  process.exit(1);
}

const child = spawn(process.execPath, ['--import', 'tsx', '--test', ...present], {
  cwd: ROOT,
  stdio: 'inherit',
  env: { ...process.env, NODE_OPTIONS: '' },
});

child.on('exit', (code, signal) => {
  if (signal) {
    console.error(`[run-tests] Tiến trình test bị dừng bởi tín hiệu ${signal}`);
    process.exit(1);
  }
  process.exit(code ?? 1);
});

child.on('error', (error) => {
  console.error('[run-tests] Không khởi chạy được node:test:', error);
  process.exit(1);
});
