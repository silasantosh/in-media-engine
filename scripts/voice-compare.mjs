#!/usr/bin/env node
// The same line of the chapter script, read in several voices at one pace, cut
// into one labelled video, so a voice can be chosen in a single watch.
//
// Two engines, because a voice set that stays inside one engine cannot tell us
// whether the engine is the problem:
//   sarvam - bulbul:v3 through the API, needs SARVAM_API_KEY
//   edge   - Microsoft Edge neural voices through edge-tts, no key at all
//
// Every take is normalised to one loudness before it is joined, so no segment
// sounds quieter than the rest, and the measured loudness is recorded per take.
// A take already on disk is reused, so the API takes and the keyless takes can
// be made on different machines and assembled wherever all of them exist.
//
// Usage:
//   node scripts/voice-compare.mjs [--pace 0.62] [--placeholder-missing]
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync, spawnSync} from 'node:child_process';
import {audioExtension} from './audio-ext.mjs';

const FPS = 30;
const args = Object.fromEntries(
  process.argv
    .slice(2)
    .map((a, i, arr) => (a.startsWith('--') ? [a.slice(2), arr[i + 1]] : null))
    .filter(Boolean),
);
const placeholderMissing = process.argv.includes('--placeholder-missing');

const manifest = JSON.parse(fs.readFileSync('content/voice-compare.json', 'utf8'));
const pace = Number(args.pace ?? manifest.pace ?? 0.62);
const language = manifest.language ?? 'en-IN';
const model = manifest.model ?? 'bulbul:v3';
const SAMPLE_RATE = manifest.sampleRate ?? 24000;
const TARGET_LUFS = Number(manifest.loudnessLufs ?? -18);
const text = manifest.text.trim();
const only = args.only ? args.only.split(',').map((l) => l.trim().toUpperCase()) : null;
const voices = only ? manifest.voices.filter((v) => only.includes(v.label)) : manifest.voices;

const key = process.env.SARVAM_API_KEY;
const dir = path.join('public/voice/voice-compare');
fs.mkdirSync(dir, {recursive: true});

const ff = (argv) => execFileSync('npx', ['remotion', 'ffmpeg', '-v', 'error', ...argv]);
const probeDuration = (file) =>
  Number.parseFloat(
    execFileSync('npx', ['remotion', 'ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], {
      encoding: 'utf8',
    }).trim(),
  );

// ffmpeg reports its measurements on stderr, so both streams are read.
const ffStderr = (argv) => {
  const res = spawnSync('npx', ['remotion', 'ffmpeg', '-hide_banner', '-nostats', ...argv], {encoding: 'utf8'});
  return `${res.stderr ?? ''}${res.stdout ?? ''}`;
};

// Integrated loudness of a file, from ffmpeg's own loudnorm measurement.
// Loudness and true peak from one loudnorm pass. loudnorm reports both in the
// same JSON block, so there is no second measurement that can fall out of step
// with the first, and no default to fall back on: a reading that cannot be
// parsed is an error. The old volumedetect parse silently returned -6 dB when it
// found nothing, which capped every take at the same 4.5 dB gain.
const measureLoudness = (file) => {
  const out = ffStderr(['-i', file, '-af', 'loudnorm=print_format=json', '-f', 'null', '-']);
  const i = out.match(/"input_i"\s*:\s*"(-?[\d.]+)"/);
  const tp = out.match(/"input_tp"\s*:\s*"(-?[\d.]+)"/);
  if (!i || !tp) throw new Error(`could not measure ${file}: loudnorm printed no input_i/input_tp`);
  return {lufs: Number.parseFloat(i[1]), truePeak: Number.parseFloat(tp[1])};
};

const measureLufs = (file) => measureLoudness(file).lufs;

const takePath = (label) => path.join(dir, `voice-${label}.wav`);
const rawPath = (label) => path.join(dir, `voice-${label}.raw.wav`);

const synthesizeSarvam = async (voice) => {
  if (!key) {
    throw new Error(`voice ${voice.label} (${voice.speaker}) needs SARVAM_API_KEY, and this machine does not have it`);
  }
  const res = await fetch('https://api.sarvam.ai/text-to-speech', {
    method: 'POST',
    headers: {'api-subscription-key': key, 'content-type': 'application/json'},
    body: JSON.stringify({
      text,
      target_language_code: language,
      speaker: voice.speaker,
      model,
      pace,
      pitch: 0,
      loudness: 1.0,
      speech_sample_rate: SAMPLE_RATE,
      enable_preprocessing: true,
    }),
  });
  if (!res.ok) {
    throw new Error(`voice ${voice.label} (${voice.speaker}): Sarvam API ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
  const body = await res.json();
  const b64 = body.audios?.[0];
  if (!b64) throw new Error(`voice ${voice.label} (${voice.speaker}): Sarvam returned no audio`);
  const bytes = Buffer.from(b64, 'base64');
  const ext = audioExtension(bytes);
  const src = path.join(dir, `voice-${voice.label}.src${ext}`);
  fs.writeFileSync(src, bytes);
  // The raw reply never shares a path with the normalised file: a wav reply
  // would otherwise collide with the file ffmpeg is about to write.
  const out = rawPath(voice.label);
  ff(['-y', '-i', src, '-ac', '1', '-ar', String(SAMPLE_RATE), '-c:a', 'pcm_s16le', out]);
  if (src !== out) fs.unlinkSync(src);
  return out;
};

const synthesizeEdge = (voice) => {
  const mp3 = path.join(dir, `voice-${voice.label}.src.mp3`);
  execFileSync('edge-tts', [
    '--voice', voice.speaker,
    `--rate=${voice.rate ?? '-20%'}`,
    '--text', text,
    '--write-media', mp3,
  ], {stdio: ['ignore', 'ignore', 'inherit']});
  const out = rawPath(voice.label);
  ff(['-y', '-i', mp3, '-ac', '1', '-ar', String(SAMPLE_RATE), '-c:a', 'pcm_s16le', out]);
  fs.unlinkSync(mp3);
  return out;
};

const silenceFor = (seconds) => {
  const file = path.join(dir, `silence-${String(seconds).replace('.', '_')}.wav`);
  if (!fs.existsSync(file)) {
    ff(['-y', '-f', 'lavfi', '-i', `anullsrc=r=${SAMPLE_RATE}:cl=mono`, '-t', String(seconds), '-c:a', 'pcm_s16le', file]);
  }
  return file;
};

console.log(`${voices.length} voices, ${text.length} characters each, ${text.length * voices.length} characters of script in total`);

const takes = [];
const missing = [];
for (const voice of voices) {
  const normalised = takePath(voice.label);
  if (fs.existsSync(normalised)) {
    const seconds = probeDuration(normalised);
    takes.push({...voice, file: normalised, seconds, lufs: measureLufs(normalised), placeholder: false, reused: true});
    console.log(`  voice ${voice.label} (${voice.speaker.padEnd(30)}) ${seconds.toFixed(2)}s  reused`);
    continue;
  }
  let raw = null;
  try {
    if (voice.engine === 'edge') {
      raw = synthesizeEdge(voice);
    } else if (voice.engine === 'sarvam') {
      raw = await synthesizeSarvam(voice);
    } else {
      throw new Error(`voice ${voice.label}: unknown engine ${voice.engine}`);
    }
  } catch (error) {
    if (!placeholderMissing) throw error;
    missing.push(voice.label);
    const seconds = 11;
    const file = rawPath(voice.label);
    ff(['-y', '-f', 'lavfi', '-i', `anullsrc=r=${SAMPLE_RATE}:cl=mono`, '-t', String(seconds), '-c:a', 'pcm_s16le', file]);
    takes.push({...voice, file, seconds, lufs: null, placeholder: true});
    console.log(`  voice ${voice.label} (${voice.speaker.padEnd(30)}) ${seconds.toFixed(2)}s  PLACEHOLDER silence: ${error.message.split('\n')[0]}`);
    continue;
  }
  // One loudness for every take. A static gain is used rather than dynamic
  // normalisation, so the read's own dynamics survive; the gain is capped so the
  // true peak stays under -1.5 dBFS.
  // One loudness for every take, applied as a static gain so the read's own
  // dynamics survive. When that gain would push the true peak past the ceiling,
  // the gain is kept and a limiter holds the peak. Capping the gain instead is
  // what left the last three takes 7 LUFS apart with two of them on full scale.
  const measured = measureLoudness(raw);
  const gainDb = TARGET_LUFS - measured.lufs;
  const CEILING_DB = -1.5;
  const limited = measured.truePeak + gainDb > CEILING_DB;
  const filter = limited
    ? `volume=${gainDb.toFixed(2)}dB,alimiter=level_in=1:level_out=1:limit=${(10 ** (CEILING_DB / 20)).toFixed(4)}:attack=5:release=50:level=false`
    : `volume=${gainDb.toFixed(2)}dB`;
  ff(['-y', '-i', raw, '-af', filter, '-ac', '1', '-ar', String(SAMPLE_RATE), '-c:a', 'pcm_s16le', normalised]);
  fs.unlinkSync(raw);
  const seconds = probeDuration(normalised);
  const after = measureLoudness(normalised);
  // Limiting a high-crest take costs up to about 1.5 LU before the peak settles
  // under the ceiling, so that is the tolerance. Beyond it, something is wrong.
  if (Math.abs(after.lufs - TARGET_LUFS) > 1.5) {
    console.log(`  warning: ${normalised} landed at ${after.lufs} LUFS, not ${TARGET_LUFS}`);
  }
  takes.push({...voice, file: normalised, seconds, lufs: after.lufs, truePeak: after.truePeak, gainDb: Number(gainDb.toFixed(2)), limited, placeholder: false});
  console.log(`  voice ${voice.label} (${voice.speaker.padEnd(30)}) ${seconds.toFixed(2)}s  ${measured.lufs} LUFS / ${measured.truePeak} dBTP -> gain ${gainDb.toFixed(1)} dB${limited ? ' with limiting' : ''} -> ${after.lufs} LUFS / ${after.truePeak} dBTP`);
}

// --only makes the named takes and stops, so the API takes and the keyless
// takes can be produced on two machines without either needing both engines.
if (only) {
  takes.forEach((t) => console.log(`  made ${t.label} ${t.speaker}: ${takePath(t.label)}`));
  console.log(`--only ${only.join(',')}: takes written, nothing assembled.`);
  process.exit(0);
}

const provisional = takes.some((t) => t.placeholder);
const leadIn = Number(manifest.leadInSec ?? 1);
const gap = Number(manifest.gapSec ?? 0.8);
const tail = Number(manifest.tailSec ?? 1);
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
ff(['-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', voiceover]);
ff(['-y', '-i', voiceover, '-codec:a', 'libmp3lame', '-q:a', '4', path.join(dir, 'voiceover-listening.mp3')]);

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
    engine: take.engine,
    startSec: Number(startSec.toFixed(2)),
    seconds: Number(take.seconds.toFixed(2)),
    lufs: take.lufs,
    frames,
    audioFrames,
  };
});

const totalFrames = segments.reduce((sum, s) => sum + s.frames, 0);
fs.writeFileSync(
  path.join(dir, 'timings.json'),
  `${JSON.stringify(
    {
      provisional,
      audioFile: 'voice/voice-compare/voiceover.wav',
      listeningFile: 'voice/voice-compare/voiceover-listening.mp3',
      fps: FPS,
      model,
      language,
      pace,
      targetLufs: TARGET_LUFS,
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
  console.log(`  segment ${s.label} ${s.speaker.padEnd(30)} starts ${String(s.startSec).padStart(5)}s  speaks ${s.seconds}s  ${s.lufs ?? '-'} LUFS`);
});
console.log(`video ${(totalFrames / FPS).toFixed(2)}s at ${FPS} fps`);
if (provisional) {
  console.log(`PROVISIONAL: ${missing.join(', ')} is silence, not a voice. The render will say so.`);
}
