import { defineConfig } from 'vite';
import { resolve } from 'path';
import { readFileSync } from 'fs';

// The three.js release whose examples are bundled: the one installed when the library is built.
const threeRevision = JSON.parse(readFileSync(resolve(__dirname, 'node_modules/three/package.json'), 'utf8')).version.split('.')[1];

export default defineConfig({
  build: {
    lib: {
      entry: resolve(__dirname, 'src/index.js'),
      name: 'DiceRollEngine',
      formats: ['es', 'umd'],
      fileName: (format) => `open-dice-dnd.${format}.js`,
    },
    rollupOptions: {
      external: ['three', 'cannon-es'],
      output: {
        banner: `/*! open-dice-dnd (MIT). Includes ConvexHull (a port of quickhull3d by Mauricio Poppe), ConvexGeometry and DecalGeometry from the three.js r${threeRevision} examples, MIT License, Copyright (c) 2010-2026 three.js authors. Full notices: THIRD_PARTY_NOTICES.txt */`,
        globals: {
          three: 'THREE',
          'cannon-es': 'CANNON',
        },
      },
    },
  },
});

