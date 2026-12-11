#!/usr/bin/env node
// Render every chapter in content/chapters.json in one go, for local runs.
// On GitHub Actions the same work runs as one matrix job per chapter
// (.github/workflows/chapters.yml), so each chapter gets its own artifact.
//
// Usage:
//   node scripts/batch-render.mjs                 # every chapter
//   CHAPTERS=sdg1-ch01,sdg2-ch01 node scripts/batch-render.mjs
import fs from 'node:fs';
import path from 'node:path';
import {loadManifest, renderChapter} from './render-chapter.mjs';

const ROOT = process.cwd();
const only = (process.env.CHAPTERS ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const manifest = loadManifest();
const wanted = manifest.chapters.filter((c) => only.length === 0 || only.includes(c.id));

if (wanted.length === 0) {
  console.error('No chapters matched.');
  process.exit(1);
}

const results = [];
for (const chapter of wanted) {
  console.log(`\n=== ${chapter.id} ===`);
  results.push(renderChapter(chapter.id));
}

const lines = [
  '# Chapter render QA',
  '',
  `Run: ${new Date().toISOString()}  `,
  `Chapters: ${results.length}`,
  '',
  '| Chapter | Duration | Size | Audio | Sheet |',
  '|:--|:--|:--|:--|:--|',
  ...results.map(
    (r) =>
      `| ${r.id} | ${r.durationSeconds}s | ${r.width}x${r.height} | ${r.audio ? r.audio.codec : 'none'} | ${path.basename(r.sheet)} |`,
  ),
  '',
];
fs.writeFileSync(path.join(ROOT, 'out/chapters/qa-summary.md'), lines.join('\n'));
console.log('\nWrote out/chapters/qa-summary.md');
