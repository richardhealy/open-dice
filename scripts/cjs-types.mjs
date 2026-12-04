// The CommonJS build (UMD, the package's `require` entry) gets the same declarations as a .d.cts:
// TypeScript reads a .d.ts in this "type": "module" package as ESM, which a CommonJS consumer
// cannot import (TS1479). The declarations import only 'three' and 'cannon-es', so a copy works.
import { copyFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
copyFileSync(resolve(repo, 'types/index.d.ts'), resolve(repo, 'dist/open-dice-dnd.d.cts'));
console.log('dist/open-dice-dnd.d.cts written');
