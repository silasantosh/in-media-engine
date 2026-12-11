#!/usr/bin/env node
// Read-only guard on the Sarvam free reserve.
//
// Reads the committed usage/usage.json, adds up the characters every chapter in
// the manifest needs, and refuses the run when that sum would pass the reserve.
// It never writes the counter: a workflow that has only contents: read cannot
// persist an increment, and parallel jobs would each read the same stale total.
// Erring on the safe side is the point: if the committed number is behind, this
// guard stops the run rather than spending past the reserve.
//
// Usage: node scripts/usage-guard.mjs [chapter-id ...]
import fs from 'node:fs';

// Sarvam's free tier is 26,000 characters. The counter lives in usage/usage.json.
const RESERVE = 26000;

const usage = JSON.parse(fs.readFileSync('usage/usage.json', 'utf8'));
const manifest = JSON.parse(fs.readFileSync('content/chapters.json', 'utf8'));
const asked = process.argv.slice(2).filter(Boolean);

const used = Number(usage.total_chars ?? 0);
const chapters = manifest.chapters.filter((c) => asked.length === 0 || asked.includes(c.id));

if (chapters.length === 0) {
  console.error(`usage guard: no chapters matched ${asked.join(', ')}`);
  process.exit(1);
}

const recorded = chapters.filter((c) => c.voice === 'recording');
recorded.forEach((c) => console.log(`  ${c.id}: keeps its own recording, not counted against the reserve`));

const perChapter = chapters
  .filter((c) => c.voice !== 'recording')
  .map((chapter) => {
    const lines = chapter.scenes.map((scene) => (scene.narration ?? '').trim());
    const missing = lines.map((line, i) => (line ? null : i + 1)).filter(Boolean);
    return {id: chapter.id, chars: lines.join('\n').length, missing};
  });

const broken = perChapter.filter((c) => c.missing.length > 0);
if (broken.length > 0) {
  broken.forEach((c) => {
    console.error(`usage guard: ${c.id} has no narration for scene ${c.missing.join(', ')}`);
  });
  process.exit(1);
}

const needed = perChapter.reduce((sum, c) => sum + c.chars, 0);
const projected = used + needed;
perChapter.forEach((c) => console.log(`  ${c.id}: ${c.chars} characters`));
console.log(`usage guard: ${used} used, ${needed} needed by ${perChapter.length} chapter(s), ${projected} of ${RESERVE}`);

if (projected > RESERVE) {
  console.error(
    `usage guard: refused. This run would reach ${projected} characters, past the ${RESERVE} free reserve. Nothing was sent to Sarvam.`,
  );
  process.exit(1);
}
console.log(`usage guard: ${RESERVE - projected} characters left after this run`);
