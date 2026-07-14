// Copy static assets into the standalone output so `node .next/standalone/server.js`
// (used by both `npm start` and Docker) can serve them.
import { cp, mkdir, access } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const standalone = path.join(root, '.next', 'standalone');

async function safeCopy(from, to) {
  if (!existsSync(from)) return;
  await mkdir(path.dirname(to), { recursive: true });
  await cp(from, to, { recursive: true });
}

async function main() {
  if (!existsSync(standalone)) {
    console.warn('[postbuild] no standalone output, skipping asset copy');
    return;
  }
  await safeCopy(path.join(root, 'public'), path.join(standalone, 'public'));
  await safeCopy(
    path.join(root, '.next', 'static'),
    path.join(standalone, '.next', 'static'),
  );
  console.log('[postbuild] copied public/ and .next/static into standalone');
}

main().catch((e) => {
  console.error('[postbuild] failed:', e);
  process.exit(1);
});
