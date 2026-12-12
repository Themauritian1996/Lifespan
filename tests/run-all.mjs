// Lance calibrate puis tous les tests/*.test.mjs (node:test, sans dépendance).
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const dir = dirname(fileURLToPath(import.meta.url));
const run = (args) => spawnSync(process.execPath, args, { stdio: 'inherit', cwd: join(dir, '..') }).status ?? 1;

let code = run([join(dir, 'calibrate.mjs')]);
const files = readdirSync(dir).filter((f) => f.endsWith('.test.mjs')).sort().map((f) => join('tests', f));
if (files.length) code = run(['--test', ...files]) || code;
process.exit(code);
