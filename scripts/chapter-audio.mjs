#!/usr/bin/env node
// Cut a chapter to a recording that already exists (the author's own read),
// instead of generating narration.
//
// Takes the audio file, converts it to the chapter's voice track, works out
// where each scene starts, and writes public/voice/<id>/timings.json so the
// picture follows the words. Boundaries come from the pauses in the read when
// there are enough of them; otherwise they are placed in proportion to each
// scene's narration length. The script always prints which method it used and
// where every boundary landed, so the cut can be checked against the cards.
//
// Usage: node scripts/chapter-audio.mjs --chapter sdg1-ch01 --file /path/to/read.m4a
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync, spawnSync} from 'node:child_process';

const FPS = 30;
const args = Object.fromEntries(
  process.argv
    .slice(2)
    .map((a, i, arr) => (a.startsWith('--') ? [a.slice(2), arr[i + 1]] : null))
    .filter(Boolean),
);

const id = args.chapter;
const source = args.file;
const manual = args.boundaries
  ? args.boundaries.split(',').map((v) => Number.parseFloat(v.trim())).filter((v) => Number.isFinite(v))
  : null;
if (!id || !source) {
  console.error('usage: node scripts/chapter-audio.mjs --chapter <id> --file <audio>');
  process.exit(1);
}
if (!fs.existsSync(source)) {
  console.error(`audio not found: ${source}`);
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync('content/chapters.json', 'utf8'));
const chapter = manifest.chapters.find((c) => c.id === id);
if (!chapter) {
  console.error(`unknown chapter ${id}`);
  process.exit(1);
}
const sceneCount = chapter.scenes.length;

const dir = path.join('public/voice', id);
fs.mkdirSync(dir, {recursive: true});
// The recording is copied, never re-encoded: the bytes in the video are the
// bytes that were approved.
const ext = path.extname(source).toLowerCase() || '.wav';
const audioPath = path.join(dir, `voiceover${ext}`);
fs.copyFileSync(source, audioPath);

const probe = (file, entries) =>
  execFileSync(
    'npx',
    ['remotion', 'ffprobe', '-v', 'error', '-show_entries', entries, '-of', 'csv=p=0', file],
    {encoding: 'utf8'},
  ).trim();

const durationSec = Number.parseFloat(probe(audioPath, 'format=duration'));
if (!Number.isFinite(durationSec) || durationSec <= 0) {
  console.error('could not read the audio duration');
  process.exit(1);
}

// Pauses in the read, from ffmpeg's silence detector. ffmpeg logs the filter
// output to stderr, so both streams are collected.
const detected = spawnSync(
  'npx',
  ['remotion', 'ffmpeg', '-v', 'info', '-i', audioPath, '-af', 'silencedetect=noise=-35dB:d=0.28', '-f', 'null', '-'],
  {encoding: 'utf8'},
);
const silences = `${detected.stdout ?? ''}${detected.stderr ?? ''}`;
const gaps = [];
const re = /silence_start: ([\d.]+)[\s\S]*?silence_end: ([\d.]+)/g;
let m;
while ((m = re.exec(silences)) !== null) {
  const start = Number.parseFloat(m[1]);
  const end = Number.parseFloat(m[2]);
  if (start > 0.5 && end < durationSec - 0.3 && end - start >= 0.28) {
    gaps.push({start, end, mid: (start + end) / 2, length: end - start});
  }
}

const wanted = sceneCount - 1;

// Where each scene should start, as a share of the read: by spoken length when
// the manifest carries the script, otherwise evenly. Each guess then snaps to
// the nearest pause within SNAP seconds, so a cut lands in a gap and not in the
// middle of a word. A pause is never used for two cuts.
const texts = chapter.scenes.map((s) => (s.narration ?? '').trim());
const haveScript = texts.every((t) => t.length > 0);
const weights = haveScript
  ? texts.map((t) => Math.max(t.split(/\s+/).length, 1))
  : chapter.scenes.map(() => 1);
const total = weights.reduce((a, b) => a + b, 0);
const SNAP = 1.6;
const guesses = [];
let acc = 0;
for (let i = 0; i < wanted; i += 1) {
  acc += weights[i];
  guesses.push((acc / total) * durationSec);
}

const used = new Set();
const autoBoundaries = guesses.map((guess) => {
  let best = null;
  gaps.forEach((gap, gi) => {
    if (used.has(gi)) return;
    const distance = Math.abs(gap.mid - guess);
    if (distance <= SNAP && (best === null || distance < best.distance)) best = {gi, mid: gap.mid, distance};
  });
  if (best) {
    used.add(best.gi);
    return best.mid;
  }
  return guess;
});

const snapped = autoBoundaries.filter((b, i) => Math.abs(b - guesses[i]) > 0.001).length;
const boundaries = manual ?? autoBoundaries;
const method = manual
  ? `cut points given by hand: ${manual.join(', ')}`
  : `${haveScript ? 'spoken length' : 'even shares'}, ${snapped}/${wanted} cuts snapped to a pause (${gaps.length} pauses found)`;

if (manual && manual.length !== wanted) {
  console.error(`--boundaries needs ${wanted} values for ${sceneCount} scenes, got ${manual.length}`);
  process.exit(1);
}
if (manual) {
  for (let i = 1; i < manual.length; i += 1) {
    if (!(manual[i] > manual[i - 1])) {
      console.error('--boundaries must be in ascending order');
      process.exit(1);
    }
  }
}

const marks = [0, ...boundaries, durationSec];
const frames = marks.slice(1).map((t, i) => Math.max(24, Math.round((t - marks[i]) * FPS)));
const TAIL = 30;
const totalFrames = frames.reduce((a, b) => a + b, 0) + TAIL;

fs.writeFileSync(
  path.join(dir, 'timings.json'),
  `${JSON.stringify(
    {
      audioFile: `voice/${id}/voiceover${ext}`,
      source: path.basename(source),
      fps: FPS,
      durationSec: Number(durationSec.toFixed(2)),
      totalFrames,
      method,
      boundaries: boundaries.map((b) => Number(b.toFixed(2))),
      scenes: chapter.scenes.map((scene, i) => ({
        index: i + 1,
        type: scene.type,
        heading: scene.heading,
        startSec: Number(marks[i].toFixed(2)),
        endSec: Number(marks[i + 1].toFixed(2)),
        frames: frames[i],
      })),
    },
    null,
    2,
  )}\n`,
);

console.log(`${id}: ${durationSec.toFixed(2)}s of audio cut at ${method}`);
marks.slice(0, -1).forEach((t, i) => {
  console.log(`  scene ${i + 1} ${chapter.scenes[i].type.padEnd(5)} ${t.toFixed(2)}s - ${marks[i + 1].toFixed(2)}s  ${chapter.scenes[i].heading}`);
});
console.log(`video ${(totalFrames / FPS).toFixed(2)}s (includes a ${(TAIL / FPS).toFixed(1)}s hold at the end)`);
