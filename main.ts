// SEEDKEEPER entrypoint: hands the game in.
// Copies game/ and screenshots/ from this repository into the output
// directory and writes /output/dossier.json with buildDossier from the
// kit's vendor library. Standard library only, no network, deterministic:
// two runs write the same bytes.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// The gate's caps for this competition, from the kit's RULES.txt.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000
};

function clearContents(dir: string): void {
  // Empty the directory itself is never removed: the grader mounts it and
  // a delete of the mount fails. Only its contents go.
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    return;
  }
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function copyTree(src: string, dest: string): void {
  if (!existsSync(src)) throw new Error(`SEEDKEEPER main.ts: missing ${src}`);
  cpSync(src, dest, { recursive: true });
}

function countFiles(dir: string): number {
  let n = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    n += entry.isDirectory() ? countFiles(join(dir, entry.name)) : 1;
  }
  return n;
}

function main(): void {
  clearContents(OUTPUT_DIR);
  copyTree(join(REPO_ROOT, 'game'), join(OUTPUT_DIR, 'game'));
  copyTree(join(REPO_ROOT, 'screenshots'), join(OUTPUT_DIR, 'screenshots'));
  const dossier = buildDossier(OUTPUT_DIR, CAPS);
  writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier);
  const gameFiles = countFiles(join(OUTPUT_DIR, 'game'));
  const shotFiles = countFiles(join(OUTPUT_DIR, 'screenshots'));
  console.log(`SEEDKEEPER: wrote ${OUTPUT_DIR}/dossier.json (${dossier.length} bytes) from ${gameFiles} game files and ${shotFiles} screenshots`);
}

main();
