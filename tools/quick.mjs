// The tests without the long simulated games: node tools/quick.mjs. `npm test` runs everything.
import { readdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const LONG = /^(raise-|soak|ravel|knots|cloud|saves)/,
  files = readdirSync('tests').filter((f) => f.endsWith('.test.js') && !LONG.test(f));
spawn(process.execPath, ['--test', ...files.map((f) => `tests/${f}`)], { stdio: 'inherit' }).on('exit', (code) =>
  process.exit(code ?? 1),
);
