#!/usr/bin/env node
// Four voice samples of one line, so a speaker can be chosen by ear.
//
// Same text, same pace, pitch and loudness, four model/speaker pairs. Writes
// out/voice-samples/<model>-<speaker>.wav and prints the character count for
// each. A pair that errors is reported and dropped; the rest still run.
//
// Needs SARVAM_API_KEY in the environment. Nothing is written to
// usage/usage.json: the same read-only rule as scripts/usage-guard.mjs.
//
// Usage: node scripts/voice-samples.mjs [--chapter sdg1-ch02] [--scene 1]
import fs from 'node:fs';
import path from 'node:path';

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .map((a, i, arr) => (a.startsWith('--') ? [a.slice(2), arr[i + 1]] : null))
    .filter(Boolean),
);

const key = process.env.SARVAM_API_KEY;
if (!key) {
  console.error(
    'SARVAM_API_KEY is not set. These samples cannot be made without it; run this where the key lives (the repository secret on Actions, or a machine that has it).',
  );
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync('content/chapters.json', 'utf8'));
const chapterId = args.chapter ?? manifest.chapters[1]?.id;
const chapter = manifest.chapters.find((c) => c.id === chapterId);
if (!chapter) {
  console.error(`unknown chapter ${chapterId}`);
  process.exit(1);
}
const sceneIndex = Number(args.scene ?? 1) - 1;
const scene = chapter.scenes[sceneIndex];
if (!scene?.narration) {
  console.error(`${chapterId} scene ${sceneIndex + 1} has no narration to read`);
  process.exit(1);
}

const text = scene.narration.trim();
const language = manifest.tts?.language ?? 'en-IN';
const sampleRate = manifest.tts?.sampleRate ?? 24000;

// One pair per sample. Pace, pitch and loudness are held at the API defaults
// for every one of them, so the only thing that differs is model and speaker.
const pairs = [
  {model: 'bulbul:v3', speaker: 'priya'},
  {model: 'bulbul:v3', speaker: 'ishita'},
  {model: 'bulbul:v3', speaker: 'kavya'},
  {model: 'bulbul:v2', speaker: 'anushka'},
];

const outDir = path.join('out/voice-samples');
fs.mkdirSync(outDir, {recursive: true});

console.log(`Line: ${text}`);
console.log(`${text.length} characters per sample, ${text.length * pairs.length} in total for four\n`);

const made = [];
const failed = [];
for (const {model, speaker} of pairs) {
  const res = await fetch('https://api.sarvam.ai/text-to-speech', {
    method: 'POST',
    headers: {'api-subscription-key': key, 'content-type': 'application/json'},
    body: JSON.stringify({
      text,
      target_language_code: language,
      speaker,
      model,
      pace: 1.0,
      pitch: 0,
      loudness: 1.0,
      speech_sample_rate: sampleRate,
      enable_preprocessing: true,
    }),
  });
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 300);
    failed.push({model, speaker, status: res.status, detail});
    console.error(`  ${model} / ${speaker}: HTTP ${res.status} ${detail}`);
    continue;
  }
  const body = await res.json();
  const b64 = body.audios?.[0];
  if (!b64) {
    failed.push({model, speaker, status: res.status, detail: 'no audio in the response'});
    console.error(`  ${model} / ${speaker}: no audio in the response`);
    continue;
  }
  const name = `${model.replace(':', '-')}-${speaker}.wav`;
  const file = path.join(outDir, name);
  fs.writeFileSync(file, Buffer.from(b64, 'base64'));
  made.push({file, name, model, speaker, chars: text.length});
  console.log(`  ${model} / ${speaker}: ${file}`);
}

console.log(`\n${made.length} sample(s) written, ${failed.length} failed`);
if (failed.length > 0) {
  failed.forEach((f) => console.log(`  failed: ${f.model} / ${f.speaker} - ${f.detail}`));
}
