// EYEWALL — hand-in program (Node 22, standard library only).
//
// The game is the static site under game/ (open game/index.html in a
// desktop browser; it plays offline with no network request). This
// program is what the grader runs: it copies game/ and screenshots/
// from beside this file into the output directory and writes
// dossier.json there with buildDossier from the vendored make.fun
// library, unchanged.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Serve the game locally with:  node serve.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty: dossier text budget, at most four
// screenshots of 256 KiB, and the game/ tree limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntry(): void {
  if (!existsSync(join(here, 'game', 'index.html'))) {
    console.error('main.ts: game/index.html is missing beside main.ts; nothing handed in.');
    process.exit(1);
  }
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
}

function writeDossier(): boolean {
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
    return true;
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    console.error('Check game/ and screenshots/ against the kit caps, then run again.');
    process.exitCode = 1;
    return false;
  }
}

copyEntry();
if (writeDossier()) {
  console.log(`EYEWALL handed in: game/, screenshots/ and dossier.json written to ${out}`);
}
