import { readdir, readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
async function files(dir) {
  const entries = await readdir(dir, { withFileTypes:true });
  return (await Promise.all(entries.map(e => e.isDirectory() ? files(path.join(dir, e.name)) : path.join(dir, e.name)))).flat();
}
for (const file of [...await files('docs'), ...await files('scripts'), ...await files('tests')]) {
  if (/\.(m?js)$/.test(file)) execFileSync(process.execPath, ['--check', file]);
}
for (const file of await files('docs')) {
  if (!/\.(js|html|css)$/.test(file)) continue;
  const source = await readFile(file, 'utf8');
  for (const match of source.matchAll(/(?:from\s+|src=|href=)["'](\.[^"']+)["']/g)) {
    if (match[1].endsWith('/')) continue;
    await readFile(path.resolve(path.dirname(file), match[1].split(/[?#]/)[0]));
  }
}
console.log('Syntax and local asset references passed.');
