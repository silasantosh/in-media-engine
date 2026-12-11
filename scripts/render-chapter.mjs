#!/usr/bin/env node
// Render one chapter from content/chapters.json, then build its QA sheet.
//
// Checks run before anything renders: every card needs its source line, the
// chapter needs a picture on disk, and a chapter must open with a title scene
// and end with a close. Scene lengths come from public/voice/<id>/timings.json
// when a narration exists, otherwise from the fallback seconds in the manifest.
//
// Usage: node scripts/render-chapter.mjs <chapter-id>
import {execFileSync} from 'node:child_process';
import crypto from 'node:crypto';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const FPS = 30;

export const loadManifest = () =>
  JSON.parse(fs.readFileSync(path.join(ROOT, 'content/chapters.json'), 'utf8'));

const fail = (message) => {
  console.error(`Chapter check failed: ${message}`);
  process.exit(1);
};

export function checkChapter(chapter) {
  if (!chapter.id) fail('a chapter needs an id');
  if (!Array.isArray(chapter.scenes) || chapter.scenes.length < 2) {
    fail(`${chapter.id}: needs an opening scene and at least one card`);
  }
  if (chapter.scenes[0].type !== 'title') fail(`${chapter.id}: must open with a title scene`);
  if (chapter.scenes[chapter.scenes.length - 1].type !== 'close') {
    fail(`${chapter.id}: must end with a close scene`);
  }
  if (chapter.picture) {
    const picture = path.join(ROOT, 'public', chapter.picture);
    if (!fs.existsSync(picture)) fail(`${chapter.id}: picture not found at public/${chapter.picture}`);
  }
  chapter.scenes.forEach((scene, i) => {
    const where = `${chapter.id} scene ${i + 1} (${scene.type})`;
    if (!(scene.seconds > 0)) fail(`${where}: needs seconds > 0`);
    if (['list', 'dials', 'bars'].includes(scene.type) && !scene.source) {
      fail(`${where}: a data card needs its source line`);
    }
    if (!scene.heading) fail(`${where}: needs a heading`);
  });
}

function probe(file) {
  const raw = execFileSync(
    'npx',
    ['remotion', 'ffprobe', '-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', file],
    {encoding: 'utf8'},
  );
  return JSON.parse(raw);
}

function extractFrame(mp4, seconds, out) {
  execFileSync('npx', ['remotion', 'ffmpeg',
    '-v', 'error',
    '-ss', String(seconds),
    '-i', mp4,
    '-frames:v', '1',
    '-vf', 'scale=960:540',
    '-y', out,
  ]);
}

function contactSheet(cells, out, id, title) {
  // Remotion's bundled ffmpeg has no stacking filter, so the grid is drawn by
  // Remotion itself: the frames are copied under public/ and a one-frame
  // composition lays them out and renders a still.
  const staged = path.join(ROOT, 'public/qa', id);
  fs.mkdirSync(staged, {recursive: true});
  const rel = cells.map((cell) => {
    const name = path.basename(cell);
    fs.copyFileSync(cell, path.join(staged, name));
    return `qa/${id}/${name}`;
  });
  execFileSync(
    'npx',
    ['remotion', 'still', 'src/sheet.tsx', 'Sheet', out, `--props=${JSON.stringify({title: title || id, cells: rel})}`],
    {stdio: 'inherit'},
  );
}

export function renderChapter(id, outName = id) {
  const manifest = loadManifest();
  const chapter = manifest.chapters.find((c) => c.id === id);
  if (!chapter) fail(`unknown chapter ${id}`);
  checkChapter(chapter);

  // Two takes of the same chapter (a pace comparison, for instance) live side by
  // side: out/chapters/<outName>/<outName>.mp4.
  const dir = path.join(ROOT, 'out/chapters', outName);
  fs.mkdirSync(dir, {recursive: true});
  const mp4 = path.join(dir, `${outName}.mp4`);
  const timingsFile = path.join(ROOT, 'public/voice', id, 'timings.json');
  const hasNarration = fs.existsSync(timingsFile);
  const timings = hasNarration ? JSON.parse(fs.readFileSync(timingsFile, 'utf8')) : null;
  // The sample points must come from the lengths the video actually used: the
  // narration timings when they exist, the manifest seconds only when they do not.
  const framesFromTimings =
    timings && Array.isArray(timings.scenes) && timings.scenes.length === chapter.scenes.length;
  const sceneFrames = framesFromTimings
    ? timings.scenes.map((s) => s.frames)
    : chapter.scenes.map((scene) => Math.round(scene.seconds * FPS));
  const sampleSource = framesFromTimings ? 'narration timings' : 'manifest fallback seconds';
  // A provisional timings file is a budget estimate written before any audio
  // exists. Its lengths are not a measurement and its rate must never be
  // reported as one, so it is labelled everywhere it shows up.
  const durationEstimated = Boolean(timings?.provisional);

  console.log(
    `Rendering ${id} (${
      durationEstimated
        ? 'length from PROVISIONAL timings: this duration is an estimate, not a measured take'
        : hasNarration
          ? 'length from narration timings'
          : 'fallback seconds, no narration yet'
    })`,
  );
  // Use every core: a 58 second chapter renders in about 80 seconds on two.
  const concurrency = process.env.REMOTION_CONCURRENCY ?? String(Math.max(1, os.cpus().length));
  execFileSync(
    'npx',
    [
      'remotion', 'render', 'src/index.ts', 'Chapter', mp4,
      `--props=${JSON.stringify({chapterId: id})}`,
      `--concurrency=${concurrency}`,
      '--log=error',
    ],
    {stdio: 'inherit'},
  );

  const info = probe(mp4);
  const duration = Number(info.format.duration);
  const video = info.streams.find((s) => s.codec_type === 'video');
  const audio = info.streams.find((s) => s.codec_type === 'audio');
  const [num, den] = String(video.r_frame_rate).split('/').map(Number);

  // One settled frame from each scene (80% in, before the fade out), in manifest order.
  const cells = [];
  let cursor = 0;
  chapter.scenes.forEach((scene, i) => {
    const mid = (cursor + sceneFrames[i] * 0.8) / FPS;
    cursor += sceneFrames[i];
    const cell = path.join(dir, `cell-${String(i + 1).padStart(2, '0')}-${scene.type}.png`);
    extractFrame(mp4, mid.toFixed(2), cell);
    cells.push(cell);
  });
  const sheet = path.join(dir, `${outName}-sheet.png`);
  contactSheet(cells, sheet, id, chapter.title);

  const qa = {
    id: outName,
    chapterId: id,
    title: chapter.title,
    file: path.relative(ROOT, mp4),
    bytes: fs.statSync(mp4).size,
    sha256: crypto.createHash('sha256').update(fs.readFileSync(mp4)).digest('hex'),
    durationSeconds: Number(duration.toFixed(2)),
    width: video.width,
    height: video.height,
    fps: Math.round(num / den),
    videoCodec: video.codec_name,
    audio: audio ? {codec: audio.codec_name, channels: audio.channels} : null,
    narration: hasNarration,
    samplePointsFrom: sampleSource,
    // What the narration setting produced, so a pace choice can be repeated
    // exactly instead of re-guessed: the pace sent to Sarvam, and the measured
    // speaking rate of the audio the picture was cut to.
    durationEstimated,
    pace: timings
      ? {
          provisional: durationEstimated,
          pace: timings.pace ?? null,
          model: timings.model ?? null,
          speaker: timings.speaker ?? null,
          chars: timings.chars ?? null,
          spokenSeconds: timings.spokenSeconds ?? null,
          charsPerSecond: durationEstimated ? null : (timings.charsPerSecond ?? null),
          gapSec: timings.gapSec ?? null,
          tailSec: timings.tailSec ?? null,
          audioSeconds: timings.durationSec ?? null,
        }
      : null,
    scenes: chapter.scenes.map((scene, i) => ({
      index: i + 1,
      type: scene.type,
      heading: scene.heading,
      frames: sceneFrames[i],
      seconds: Number((sceneFrames[i] / FPS).toFixed(2)),
      cell: path.relative(ROOT, cells[i]),
    })),
    sheet: path.relative(ROOT, sheet),
    checkedAt: new Date().toISOString(),
  };
  fs.writeFileSync(path.join(dir, `${outName}.qa.json`), `${JSON.stringify(qa, null, 2)}\n`);
  console.log(`QA sheet: ${qa.sheet}`);
  console.log(`Duration ${qa.durationSeconds}s, ${qa.width}x${qa.height}, ${qa.fps} fps, audio ${qa.audio ? qa.audio.codec : 'none'}`);
  if (qa.durationEstimated) {
    console.log('Duration is an ESTIMATE from provisional timings, not a measured take: no audio was involved.');
  }
  if (qa.pace?.audioSeconds && qa.pace.charsPerSecond) {
    console.log(
      `Pace ${qa.pace.pace} with ${qa.pace.speaker}: ${qa.pace.charsPerSecond} characters per second, ${qa.pace.audioSeconds}s of narration`,
    );
  }
  return qa;
}

const invokedDirectly = process.argv[1] && process.argv[1].endsWith('render-chapter.mjs');
if (invokedDirectly) {
  const id = process.argv[2];
  const flag = process.argv.indexOf('--out-name');
  const outName = flag > -1 ? process.argv[flag + 1] : id;
  if (!id) fail('pass a chapter id, for example: node scripts/render-chapter.mjs sdg1-ch01');
  renderChapter(id, outName);
}
