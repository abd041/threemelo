import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const base = process.env.STL_OBJ_URL || 'http://127.0.0.1:3026';
const cwd = '.audit/stl-to-obj/regressions';
fs.mkdirSync(cwd, { recursive: true });
for (const file of ['stl-browser.mjs', 'obj-browser.mjs']) {
  console.log('Running', file);
  execFileSync(process.execPath, [fileURLToPath(new URL(file, import.meta.url))], {
    cwd,
    env: { ...process.env, STL_URL: base, OBJ_URL: base },
    stdio: 'inherit',
  });
}
