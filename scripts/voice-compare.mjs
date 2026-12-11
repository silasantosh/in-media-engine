#!/usr/bin/env node
// One line of the chapter script, read three times in three voices, so a voice
// can be chosen in a single watch instead of one sample at a time.
//
// Same text, same pace, same pitch and loudness for every take: the only thing
// that differs is the speaker. The takes are joined with a fixed hold before
// each one, and timings.json tells the VoiceCompare composition where each
// voice starts, so the label on screen matches the voice being heard.
//
// Needs SARVAM_API_KEY. Writes nothing to usage/usage.json: the same read-only
// rule as scripts/usage-guard.mjs. Prints the characters spent.
//
// Usage: node scripts/voice-compare.mjs [--pace 0.62] [--speakers ritu,priya,neha]
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {audioExtension} from './audio-ext.mjs';

const FPS = 30;
const args = Object.fromEntries(
  process.argv
    .slice(2)
    .map((a, i, arr) => (a.startsWith('--') ? [a.slice(2), arr[i + 1]] : null))
    .filter(Boolean),
);

const key = process.env.SARVAM_API_KEY;
if (!key) {
  console.error('SARVAM_API_KEY missing. The comparison is never faked: run this where the key lives.');
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync('content/voice-compare.json', 'utf8'));
const pace = Number(args.pace ?? manifest.pace ?? 0.62);
const language = manifest.language ?? 'en-IN';
const model = manifest.model ?? 'bulbul:v3';
const SAMPLE_RATE = manifest.sampleRate ?? 24000;
const text = manifest.text.trim();
const voices = args.speakers
  ? args.speakers.split(',').map((speaker, i) => ({label: String.fromCharCode(65 + i), speaker: speaker.trim()}))
  : manifest.voices;

if (model !== 'bulbul:v3') {
  console.error(`refused: model ${model}. The series is voiced on bulbul:v3, which is the model that carries Odia.`);
  process.exit(1);
}

const dir = path.join('public/voice/voice-compare');
fs.mkdirSync(dir, {recursive: true});
for (const file of fs.readdirSync(dir)) {
  if (/^(voice-|silence-|voiceover|concat)/.test(file)) fs.unlinkSync(path.join(dir, file));
}

const probeDuration = (file) =>
  Number.parseFloat(
    execFileSync(
      'npx',
      ['remotion', 'ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file],
      {encoding: 'utf8'},
    ).trim(),
  );

const silenceFor = (seconds) => {
  const file = path.join(dir, `silence-${String(seconds).replace('.', '_')}.wav`);
  if (!fs.existsSync(file)) {
    execFileSync('npx', [
      'remotion', 'ffmpeg', '-v', 'error', '-y',
      '-f', 'lavfi', '-i', `anullsrc=r=${SAMPLE_RATE}:cl=mono`,
      '-t', String(seconds), '-c:a', 'pcm_s16le', file,
    ]);
  }
  return file;
};

console.log(`${voices.length} voices, ${text.length} characters each, ${text.length * voices.length} characters in total`);
console.log(`pace ${pace}, ${model}, ${language}, ${SAMPLE_RATE} Hz\n`);

const takes = [];
for (const {label, speaker} of voices) {
  const res = await fetch('https://api.sarvam.ai/text-to-speech', {
    method: 'POST',
    headers: {'api-subscription-key': key, 'content-type': 'application/json'},
    body: JSON.stringify({
      text,
      target_language_code: language,
      speaker,
      model,
      pace,
      pitch: 0,
      loudness: 1.0,
      speech_sample_rate: SAMPLE_RATE,
      enable_preprocessing: true,
    }),
  });
  if (!res.ok) {
    console.error(`voice ${label} (${speaker}): Sarvam API ${res.status}: ${(await res.text()).slice(0, 300)}`);
    process.exit(1);
  }
  const body = await res.json();
  const b64 = body.audios?.[0];
  if (!b64) {
    console.error(`voice ${label} (${speaker}): Sarvam returned no audio`);
    process.exit(1);
  }
  const bytes = Buffer.from(b64, 'base64');
  const ext = audioExtension(bytes);
  const raw = path.join(dir, `voice-${label}.src${ext}`);
  fs.writeFileSync(raw, bytes);
  // The raw bytes never share a path with the normalised file, so a wav reply
  // cannot collide with the file ffmpeg is about to write.
  const pcm = path.join(dir, `voice-${label}.wav`);
  execFileSync('npx', ['remotion', 'ffmpeg', '-v', 'error', '-y', '-i', raw, '-ac', '1', '-ar', String(SAMPLE_RATE), '-c:a', 'pcm_s16le', pcm]);
  if (raw !== pcm) fs.unlinkSync(raw);
  const seconds = probeDuration(pcm);
  takes.push({label, speaker, file: pcm, seconds});
  console.log(`  voice ${label} (${speaker.padEnd(8)}) ${seconds.toFixed(2)}s`);
}

// One track: a lead-in so the label is read before the voice starts, then each
// take with a fixed hold between them, then a tail so the last one is not cut.
const leadIn = Number(manifest.leadInSec ?? 1.8);
const gap = Number(manifest.gapSec ?? 1.6);
const tail = Number(manifest.tailSec ?? 2.2);
const lead = silenceFor(leadIn);
const between = silenceFor(gap);
const end = silenceFor(tail);

const list = path.join(dir, 'concat.txt');
const order = [lead];
takes.forEach((take, i) => {
  if (i > 0) order.push(between);
  order.push(take.file);
});
order.push(end);
fs.writeFileSync(list, order.map((f) => `file '${path.resolve(f)}'`).join('\n') + '\n');
const voiceover = path.join(dir, 'voiceover.wav');
execFileSync('npx', ['remotion', 'ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', voiceover]);
execFileSync('npx', [
  'remotion', 'ffmpeg', '-v', 'error', '-y', '-i', voiceover,
  '-codec:a', 'libmp3lame', '-q:a', '4', path.join(dir, 'voiceover-listening.mp3'),
]);

let cursor = leadIn;
const segments = takes.map((take, i) => {
  const startSec = cursor;
  const audioFrames = Math.round(take.seconds * FPS);
  const leadFrames = Math.round((i === 0 ? leadIn : gap) * FPS);
  const tailFrames = i === takes.length - 1 ? Math.round(tail * FPS) : 0;
  const frames = leadFrames + audioFrames + tailFrames;
  cursor += (i === 0 ? leadIn : gap) + take.seconds + (i === takes.length - 1 ? tail : 0);
  return {
    label: take.label,
    speaker: take.speaker,
    startSec: Number(startSec.toFixed(2)),
    seconds: Number(take.seconds.toFixed(2)),
    frames,
    audioFrames,
  };
});

const totalFrames = segments.reduce((sum, s) => sum + s.frames, 0);
fs.writeFileSync(
  path.join(dir, 'timings.json'),
  `${JSON.stringify(
    {
      provisional: false,
      audioFile: 'voice/voice-compare/voiceover.wav',
      listeningFile: 'voice/voice-compare/voiceover-listening.mp3',
      fps: FPS,
      model,
      language,
      pace,
      chars: text.length,
      text,
      segments,
      totalFrames,
    },
    null,
    2,
  )}\n`,
);

segments.forEach((s) => {
  console.log(`  segment ${s.label} starts ${s.startSec}s, speaks ${s.seconds}s, ${s.frames} frames`);
});
console.log(`video ${(totalFrames / FPS).toFixed(2)}s at ${FPS} fps`);
console.log(`${text.length * takes.length} characters spent (${takes.length} takes of ${text.length})`);
