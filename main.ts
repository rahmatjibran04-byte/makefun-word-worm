// Word Worm — the hand-in program (Node 22, standard library only).
//
// The game is plain static files in game/ (game/index.html and its ES modules,
// no library, no network request), and this program hands it in: it copies
// game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored make.fun
// library from vendor/makefun-game.ts.
//
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the bytes; the others refuse
// an entry the scorer would refuse (more than 4 screenshots or one over 256 KiB;
// more than 993 files in game/ or 48 MiB of game files in all, or a path under
// game/ over 1000 bytes: game/ counts beside /output's own 1000-entry cap, with
// its screenshots/ and dossier.json).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`Word Worm dossier written to ${join(out, 'dossier.json')}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every one found, each path
  // with the cap it is over, and exit 1. The grader keeps a run's output from
  // you, so a local run (above) is where you read this before you submit.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  for (const line of findRefusals(out)) console.error(`  ${line}`);
  process.exitCode = 1;
}

/**
 * Every refusal buildDossier would make of the entry in `dir`, one line each.
 * It reads only directory listings, file sizes and each screenshot's first
 * 8 bytes, and checks the same caps buildDossier enforces.
 */
function findRefusals(dir: string): string[] {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  let entries = 0;
  let totalBytes = 0;
  let indexBytes = -1;
  const stack: string[] = [''];
  let gameMissing = false;
  try {
    if (!lstatSync(gameDir).isDirectory()) gameMissing = true;
  } catch {
    gameMissing = true;
  }
  if (gameMissing) {
    found.push('dossier: game/ is missing or not a directory');
  } else {
    while (stack.length > 0) {
      const rel = stack.pop()!;
      let listing: string[] = [];
      try {
        listing = readdirSync(rel === '' ? gameDir : join(gameDir, rel));
      } catch {
        found.push(`dossier: game/${rel} cannot be read`);
        continue;
      }
      for (const name of listing) {
        const path = rel === '' ? name : `${rel}/${name}`;
        if (Buffer.byteLength(path) > GAME_PATH_MAX_BYTES) found.push(`dossier cap: game/${path} is over ${GAME_PATH_MAX_BYTES} bytes long`);
        entries += 1;
        const full = join(gameDir, path);
        let stat;
        try {
          stat = lstatSync(full);
        } catch {
          found.push(`dossier: game/${path} cannot be read`);
          continue;
        }
        if (stat.isDirectory()) stack.push(path);
        else if (stat.isFile()) {
          totalBytes += stat.size;
          if (path === 'index.html') indexBytes = stat.size;
        } else found.push(`dossier: game/${path} is a symbolic link or special file`);
      }
    }
    if (entries > 993) found.push(`dossier cap: game/ has ${entries} files and directories (max 993)`);
    if (totalBytes > 50331648) found.push(`dossier cap: game/'s files come to ${totalBytes} bytes (max 50331648)`);
    if (indexBytes === -1) found.push('dossier: game/index.html is missing');
    else if (indexBytes > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: game/index.html is ${indexBytes} bytes (max ${INDEX_HTML_MAX_BYTES})`);
  }
  const shotsDir = join(dir, 'screenshots');
  let shots: string[] = [];
  try {
    shots = readdirSync(shotsDir).filter((name) => {
      try {
        return lstatSync(join(shotsDir, name)).isFile() && !name.startsWith('.');
      } catch {
        return false;
      }
    }).sort();
  } catch {
    found.push('dossier: screenshots/ is missing or not a directory');
  }
  if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
  if (shots.length > Math.min(4, DOSSIER_MAX_IMAGES)) found.push(`dossier cap: screenshots/ has ${shots.length} files (max 4)`);
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    const full = join(shotsDir, name);
    const size = lstatSync(full).size;
    if (size > Math.min(262144, DOSSIER_MAX_BYTES)) found.push(`dossier cap: screenshots/${name} is ${size} bytes (max 262144)`);
    const head = readFileSync(full).subarray(0, 8);
    if (!head.equals(pngMagic) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
      found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return found;
}
