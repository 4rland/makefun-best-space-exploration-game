// Determinism check for the hand-in program: run main.ts twice into two directories and compare
// every file's sha256, so the dossier the judge reads is the same dossier every run.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('.', import.meta.url).pathname;

function tree(dir, prefix = '') {
  const entries = [];
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) entries.push(...tree(path, `${prefix}${name}/`));
    else entries.push(`${prefix}${name}`);
  }
  return entries;
}

function digest(dir) {
  const out = {};
  for (const relative of tree(dir)) {
    out[relative] = createHash('sha256').update(readFileSync(join(dir, relative))).digest('hex');
  }
  return out;
}

const first = '/tmp/handin-a';
const second = '/tmp/handin-b';
execFileSync('node', [join(root, 'main.ts')], { env: { ...process.env, MAKEFUN_OUTPUT_DIR: first }, stdio: 'inherit' });
execFileSync('node', [join(root, 'main.ts')], { env: { ...process.env, MAKEFUN_OUTPUT_DIR: second }, stdio: 'inherit' });

const left = digest(first);
const right = digest(second);
const names = new Set([...Object.keys(left), ...Object.keys(right)]);
let same = 0;
let different = 0;
for (const name of names) {
  if (left[name] === right[name]) same += 1;
  else {
    different += 1;
    console.log(`DIFFERS ${name}`);
  }
}
console.log(`determinism: ${same} identical, ${different} differing`);
process.exit(different === 0 ? 0 : 1);
