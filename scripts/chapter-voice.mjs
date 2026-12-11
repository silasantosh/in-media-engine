#!/usr/bin/env node
// Chapter narration: one Sarvam Bulbul v3 request per chapter, then the scene
// lengths the picture follows.
//
// Writes:
//   public/voice/<id>/voiceover.mp3
//   public/voice/<id>/timings.json   {audioFile, fps, durationSec, scenes:[{frames}], totalFrames}
//
// src/Chapter.tsx reads that timings file in calculateMetadata, so the picture
// is cut to the voice. Without it the manifest seconds are used and the video
// has no audio track.
//
// Usage: node scripts/chapter-voice.mjs --chapter sdg1-ch01
// Needs SARVAM_API_KEY in the environment (a repository secret on Actions).
// The key is never printed.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

const FPS = 30;
const args = Object.fromEntries(
  process.argv
    .slice(2)
    .map((a, i, arr) => (a.startsWith('--') ? [a.slice(2), arr[i + 1]] : null))
    .filter(Boolean),
);

const id = args.chapter;
if (!id) {
  console.error('pass --chapter <id>, for example: --chapter sdg1-ch01');
  process.exit(1);
}

const key = process.env.SARVAM_API_KEY;
if (!key) {
  console.error('SARVAM_API_KEY missing. Narration is never faked: run this where the key lives.');
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync('content/chapters.json', 'utf8'));
const chapter = manifest.chapters.find((c) => c.id === id);
if (!chapter) {
  console.error(`unknown chapter ${id}`);
  process.exit(1);
}

const tts = manifest.tts ?? {};
const language = tts.language ?? 'en-IN';
const speaker = tts.speaker;
const model = tts.model ?? 'bulbul:v3';
const sampleRate = tts.sampleRate ?? 24000;

if (!speaker) {
  console.error('chapters.json needs a tts.speaker');
  process.exit(1);
}

const missing = chapter.scenes
  .map((scene, i) => ({i, scene}))
  .filter(({scene}) => !scene.narration || !scene.narration.trim());
if (missing.length > 0) {
  console.error(
    `chapter ${id}: no narration for scene ${missing.map((m) => m.i + 1).join(', ')}. A chapter is never voiced from made-up text.`,
  );
  process.exit(1);
}

const lines = chapter.scenes.map((scene) => scene.narration.trim());
const text = lines.join('\n');

const usageFile = 'usage/usage.json';
const usage = fs.existsSync(usageFile)
  ? JSON.parse(fs.readFileSync(usageFile, 'utf8'))
  : {total_chars: 0, total_requests: 0, log: []};
if ((usage.total_chars ?? 0) + text.length > 26000) {
  console.error('Free Sarvam reserve reached: ' + usage.total_chars + ' chars used of 26000.');
  process.exit(1);
}

console.log(`${id}: ${lines.length} scenes, ${text.length} chars, speaker ${speaker}, ${language}`);

const res = await fetch('https://api.sarvam.ai/text-to-speech', {
  method: 'POST',
  headers: {'api-subscription-key': key, 'content-type': 'application/json'},
  body: JSON.stringify({
    text,
    target_language_code: language,
    speaker,
    model,
    speech_sample_rate: sampleRate,
    enable_preprocessing: true,
  }),
});
if (!res.ok) {
  console.error(`Sarvam API ${res.status}: ${(await res.text()).slice(0, 300)}`);
  process.exit(1);
}
const body = await res.json();
const b64 = body.audios?.[0];
if (!b64) {
  console.error('Sarvam returned no audio');
  process.exit(1);
}

const dir = path.join('public/voice', id);
fs.mkdirSync(dir, {recursive: true});
const audioPath = path.join(dir, 'voiceover.mp3');
fs.writeFileSync(audioPath, Buffer.from(b64, 'base64'));

const probed = execFileSync(
  'npx',
  ['remotion', 'ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', audioPath],
  {encoding: 'utf8'},
).trim();
const durationSec = Number.parseFloat(probed);
if (!Number.isFinite(durationSec) || durationSec <= 0) {
  console.error(`could not read narration duration, ffprobe said: ${probed}`);
  process.exit(1);
}

// Scene length follows the words in that scene, with a floor so a short line
// still gets read time, and the last scene holds the close a little longer.
const weights = lines.map((line) => Math.max(line.length, 20));
const totalWeight = weights.reduce((a, b) => a + b, 0);
const audioFrames = Math.round(durationSec * FPS);
const MIN_FRAMES = 60;
let frames = weights.map((w) => Math.max(MIN_FRAMES, Math.round((w / totalWeight) * audioFrames)));
const drift = audioFrames - frames.reduce((a, b) => a + b, 0);
frames[frames.length - 1] = Math.max(MIN_FRAMES, frames[frames.length - 1] + drift);
const totalFrames = frames.reduce((a, b) => a + b, 0) + 36; // 1.2s hold on the close

fs.writeFileSync(
  path.join(dir, 'timings.json'),
  `${JSON.stringify(
    {
      audioFile: `voice/${id}/voiceover.mp3`,
      fps: FPS,
      durationSec: Number(durationSec.toFixed(2)),
      totalFrames,
      scenes: chapter.scenes.map((scene, i) => ({
        index: i + 1,
        type: scene.type,
        frames: frames[i],
        text: lines[i],
      })),
    },
    null,
    2,
  )}\n`,
);

usage.total_chars = (usage.total_chars ?? 0) + text.length;
usage.total_requests = (usage.total_requests ?? 0) + 1;
usage.log = usage.log ?? [];
usage.log.push({ts: new Date().toISOString(), chapter: id, chars: text.length});
fs.writeFileSync(usageFile, `${JSON.stringify(usage, null, 2)}\n`);

console.log(`${id}: narration ${durationSec.toFixed(2)}s, video ${(totalFrames / FPS).toFixed(2)}s`);
