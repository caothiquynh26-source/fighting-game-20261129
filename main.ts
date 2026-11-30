// Ember Clash — a two-player fighting game (Node 22, standard library only).
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library and no
// network request). This program hands it in: it copies game/ and screenshots/
// from beside this file to /output and writes /output/dossier.json, the summary
// the judge reads, with the vendored make.fun library.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps: text_max_bytes shapes the dossier's bytes; the others
// refuse an entry the scorer would refuse (more than 4 screenshots or one over
// 256 KiB; game/ over 993 files or 48 MiB, or a path over 1000 bytes).
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  // buildDossier returns canonical JSON *bytes* (a Uint8Array), not a string,
  // so decode before parsing — passing it straight to JSON.parse reads the
  // byte list as text and fails.
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  // One line on stdout so the caller can see what was written without
  // opening the file: byte size, screenshot count and source-text size.
  const parsed = JSON.parse(Buffer.from(dossier).toString('utf8'));
  const shots = Array.isArray(parsed.images) ? parsed.images.length : 0;
  const textLen = typeof parsed.text === 'string' ? parsed.text.length : 0;
  console.log(`main.ts: wrote dossier.json (${dossier.length} bytes, ${shots} screenshots, ${textLen} chars of source text)`);
} catch (err) {
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
