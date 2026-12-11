#!/usr/bin/env node
// Render every chapter in the manifest, or the ids passed on the command line.
//
// Each chapter renders, gets its QA sheet, and is written to
// out/chapters/<id>/<id>.mp4 + <id>.qa.json. The run stops on the first chapter
// that fails its checks, so a broken card never reaches the rest of the set.
//
// Usage:
//   node scripts/batch-render.mjs                 # all chapters
//   node scripts/batch-render.mjs sdg1-ch01 sdg1-ch02
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

const only = process.argv.slice(2);
const manifest = JSON.parse(fs.readFileSync('content/chapters.json', 'utf8'));
const wanted = manifest.chapters
  .map((c) => c.id)
  .filter((id) => only.length === 0 || only.includes(id));

if (wanted.length === 0) {
  console.error(`no chapters matched ${only.join(', ')}`);
  process.exit(1);
}

console.log(`Rendering ${wanted.length} chapter${wanted.length === 1 ? '' : 's'}: ${wanted.join(', ')}`);
const started = Date.now();
const results = [];

for (const id of wanted) {
  const t0 = Date.now();
  execFileSync('node', ['scripts/render-chapter.mjs', id], {stdio: 'inherit'});
  const qa = JSON.parse(
    fs.readFileSync(path.join('out/chapters', id, `${id}.qa.json`), 'utf8'),
  );
  const seconds = (Date.now() - t0) / 1000;
  results.push({id, seconds: Number(seconds.toFixed(1)), ...qa});
  console.log(`  ${id}: ${seconds.toFixed(1)}s wall clock, ${qa.durationSeconds}s of video`);
}

const totalSeconds = (Date.now() - started) / 1000;
const summary = {
  chapters: results.map((r) => ({
    id: r.id,
    file: r.file,
    seconds: r.seconds,
    durationSeconds: r.durationSeconds,
    narration: r.narration,
    sheet: r.sheet,
  })),
  totalSeconds: Number(totalSeconds.toFixed(1)),
  perChapterSeconds: Number((totalSeconds / results.length).toFixed(1)),
  finishedAt: new Date().toISOString(),
};
fs.writeFileSync('out/chapters/summary.json', `${JSON.stringify(summary, null, 2)}\n`);
console.log(
  `Done: ${results.length} chapters in ${totalSeconds.toFixed(1)}s (${summary.perChapterSeconds}s each).`,
);
