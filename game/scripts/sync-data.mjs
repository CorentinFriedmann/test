// Copies the seven B1 design tables from docs/design/data/ (source of truth, B1_SPEC §0.4) into game/data/.
// Never edit game/data/*.csv by hand: change docs/design/data/ and run `npm run sync-data`.
import { copyFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { B1_TABLES } from '../src/data/tables.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const docs = resolve(root, '..', 'docs', 'design', 'data');
if (!existsSync(docs)) { console.log('docs/design/data not found: nothing to sync'); process.exit(0); }
for (const n of B1_TABLES) {
  copyFileSync(resolve(docs, `${n}.csv`), resolve(root, 'data', `${n}.csv`));
  console.log(`synced ${n}.csv`);
}
