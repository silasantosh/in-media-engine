#!/usr/bin/env node
// Render the voice comparison and write its qa file next to it.
//
// Usage: node scripts/render-voice-compare.mjs [--out-name voice-compare]
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

const ROOT = process.cwd();
const FPS = 30;
const args = Object.fromEntries(
  process.argv
    .slice(2)
    .map((a, i, arr) => (a.startsWith('--') ? [a.slice(2), arr[i + 1]] : null))
    .filter(Boolean),
);
const outName = args['out-name'] ?? 'voice-compare';
const manifest = JSON.parse(fs.readFileSync('content/voice-compare.json', 'utf8'));
const timingsFile = path.join(ROOT, 'public/voice/voice-compare/timings.json');
const timings = fs.existsSync(timingsFile) ? JSON.parse(fs.readFileSync(timingsFile, 'utf8')) : null;

const dir = path.join(ROOT, 'out/voice-compare');
fs.mkdirSync(dir, {recursive: true});
const mp4 = path.join(dir, `${outName}.mp4`);

if (!timings) {
  console.log('No takes yet: rendering the silent layout check, three equal slots.');
}

const concurrency = process.env.REMOTION_CONCURRENCY ?? String(Math.max(1, os.cpus().length));
execFileSync(
  'npx',
  ['remotion', 'render', 'src/index.ts', 'VoiceCompare', mp4, `--concurrency=${concurrency}`, '--log=error'],
  {stdio: 'inherit'},
);

// Both streams are probed: the video stream carries width and height, the audio
// stream carries the codec. Reading only the first stream reported h264 as the
// audio codec, which is wrong whenever there is sound.
const probe = () =>
  execFileSync('npx', ['remotion', 'ffprobe', '-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height,channels,sample_rate', '-show_entries', 'format=duration', '-of', 'json', mp4], {
    encoding: 'utf8',
  });

const meta = JSON.parse(probe());
const videoStream = (meta.streams ?? []).find((s) => s.codec_type === 'video') ?? {};
const audioStream = (meta.streams ?? []).find((s) => s.codec_type === 'audio') ?? null;
const durationSeconds = Number.parseFloat(meta.format?.duration ?? '0');
const bytes = fs.readFileSync(mp4);
const qa = {
  id: outName,
  file: path.relative(ROOT, mp4),
  bytes: bytes.length,
  sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
  durationSeconds,
  width: videoStream.width ?? 1920,
  height: videoStream.height ?? 1080,
  fps: FPS,
  audio: audioStream ? {codec: audioStream.codec_name, channels: audioStream.channels, sampleRate: audioStream.sample_rate} : null,
  durationEstimated: Boolean(timings?.provisional) || !timings,
  pace: timings ? {pace: timings.pace, model: timings.model, language: timings.language, chars: timings.chars} : null,
  segments: timings?.segments ?? [],
  voices: manifest.voices,
  checkedAt: new Date().toISOString(),
};
fs.writeFileSync(path.join(dir, `${outName}.qa.json`), `${JSON.stringify(qa, null, 2)}\n`);
console.log(`Rendered ${qa.file}, ${durationSeconds.toFixed(2)}s, ${qa.width}x${qa.height}, ${FPS} fps`);
if (!timings) console.log('Duration is the silent layout check, not a measured take.');
