#!/usr/bin/env node
// Chapter narration from Sarvam, one request per scene, assembled with a real
// pause between scenes.
//
// One request per scene is what makes the pace work: each scene gets its own
// audio, so the picture can hold the card through the pause after the last word
// instead of cutting on top of the next sentence. The scene files are joined
// with a fixed gap and a longer hold at the end, and timings.json records the
// measured length of every piece, so the picture follows the voice exactly.
//
// Usage:
//   node scripts/chapter-voice.mjs --chapter sdg1-ch02 --pace 0.85
//   node scripts/chapter-voice.mjs --chapter sdg1-ch02 --pace 0.70 --gap 0.8
//
// pace 1.0 is the engine's normal rate; lower is slower. The value is sent to
// Sarvam, never applied afterwards: time-stretching a finished read sounds
// wrong. Needs SARVAM_API_KEY (a repository secret on Actions). The key is
// never printed.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {audioExtension} from './audio-ext.mjs';

const FPS = 30;
const RESERVE = 26000;
const SAMPLE_RATE = 24000;

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .map((a, i, arr) => (a.startsWith('--') ? [a.slice(2), arr[i + 1]] : null))
    .filter(Boolean),
);

const id = args.chapter;
if (!id) {
  console.error('usage: node scripts/chapter-voice.mjs --chapter <id> [--pace 0.85] [--gap 0.6]');
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync('content/chapters.json', 'utf8'));
const chapter = manifest.chapters.find((c) => c.id === id);
if (!chapter) {
  console.error(`unknown chapter ${id}`);
  process.exit(1);
}

if (chapter.voice === 'recording') {
  console.log(`${id}: keeps its own recording, nothing to generate. Cut it with scripts/chapter-audio.mjs.`);
  process.exit(0);
}

const tts = manifest.tts ?? {};
const language = tts.language ?? 'en-IN';
const speaker = tts.speaker;
const model = tts.model ?? 'bulbul:v3';
const pace = Number(args.pace ?? tts.pace ?? 1.0);
const gap = Number(args.gap ?? tts.gap ?? 0.6);
const tail = Number(args.tail ?? tts.tail ?? 1.0);
const maxSeconds = Number(args.max ?? tts.maxSeconds ?? 0);

if (model !== 'bulbul:v3') {
  console.error(`refused: model ${model}. bulbul:v2 is retired; the engine voice is bulbul:v3 and there is no fallback.`);
  process.exit(1);
}
if (!speaker) {
  console.error('chapters.json has no tts.speaker yet. The speaker is chosen by ear from the samples; set it there and run again.');
  process.exit(1);
}
if (!(pace > 0.4 && pace <= 1.5)) {
  console.error(`refused: pace ${pace} is outside 0.4 to 1.5.`);
  process.exit(1);
}

const key = process.env.SARVAM_API_KEY;
if (!key) {
  console.error('SARVAM_API_KEY missing. Narration is never faked: run this where the key lives.');
  process.exit(1);
}

const lines = chapter.scenes.map((scene) => (scene.narration ?? '').trim());
const missing = lines.map((line, i) => (line ? null : i + 1)).filter(Boolean);
if (missing.length > 0) {
  console.error(`chapter ${id}: no narration for scene ${missing.join(', ')}. A chapter is never voiced from made-up text.`);
  process.exit(1);
}

// Read-only guard on the free reserve: the counter is never written here,
// because a checkout with no write access would lose the increment anyway.
const usage = fs.existsSync('usage/usage.json')
  ? JSON.parse(fs.readFileSync('usage/usage.json', 'utf8'))
  : {total_chars: 0};
const used = Number(usage.total_chars ?? 0);
const needed = lines.reduce((sum, line) => sum + line.length, 0);
if (used + needed > RESERVE) {
  console.error(`refused: ${id} needs ${needed} characters, committed usage is ${used} of ${RESERVE}. Nothing was sent to Sarvam.`);
  process.exit(1);
}

const dir = path.join('public/voice', id);
fs.mkdirSync(dir, {recursive: true});
// Clear the previous take first, so a run that fails halfway cannot leave a
// stale voiceover for a later render to pick up.
for (const file of fs.readdirSync(dir)) {
  if (/^(scene-\d+|voiceover|silence|tail|concat)/.test(file)) fs.unlinkSync(path.join(dir, file));
}
const probeDuration = (file) =>
  Number.parseFloat(
    execFileSync(
      'npx',
      ['remotion', 'ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file],
      {encoding: 'utf8'},
    ).trim(),
  );

// Pre-flight: what a take of this script is likely to cost. Only a take of
// this same script counts as evidence. Characters per second is a property of
// the text, not of the pace: at one pace, scenes of a single take measured
// between 6.3 and 13.3 characters per second, because commas, digits and
// sentence breaks set how much silence the engine inserts. So a rate measured
// on a different script is not used here, and no figure is printed that was
// not measured from audio.
const previousFile = path.join(dir, 'timings.json');
const previous =
  fs.existsSync(previousFile) && !JSON.parse(fs.readFileSync(previousFile, 'utf8')).provisional
    ? JSON.parse(fs.readFileSync(previousFile, 'utf8'))
    : null;
const sceneGaps = chapter.scenes.reduce((sum, scene) => sum + Number(scene.gap ?? gap), 0);
const limit = maxSeconds > 0 ? ` of a ${maxSeconds}s budget` : '';
if (previous?.charsPerSecond && previous?.chars === needed && previous?.pace === pace) {
  const estimate = needed / previous.charsPerSecond + sceneGaps + tail;
  console.log(
    `${id}: this exact script measured ${previous.charsPerSecond} characters per second at pace ${pace}, so expect about ${estimate.toFixed(1)}s${limit} (${needed} characters + ${sceneGaps.toFixed(1)}s of holds + ${tail}s tail)`,
  );
  if (maxSeconds > 0 && estimate > maxSeconds) {
    console.warn(`${id}: ESTIMATED OVER BUDGET by ${(estimate - maxSeconds).toFixed(1)}s. Trim characters or a scene gap.`);
  }
} else {
  console.log(
    `${id}: no measured take of this script yet, so its duration is unknown until the audio exists (${needed} characters + ${sceneGaps.toFixed(1)}s of holds + ${tail}s tail${limit}). A rate from another script is not used.`,
  );
}

console.log(`${id}: ${lines.length} scenes, ${needed} characters, speaker ${speaker}, pace ${pace}, gap ${gap}s`);

const pieces = [];
for (let i = 0; i < lines.length; i += 1) {
  const text = lines[i];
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
    console.error(`scene ${i + 1}: Sarvam API ${res.status}: ${(await res.text()).slice(0, 300)}`);
    process.exit(1);
  }
  const body = await res.json();
  const b64 = body.audios?.[0];
  if (!b64) {
    console.error(`scene ${i + 1}: Sarvam returned no audio`);
    process.exit(1);
  }
  const bytes = Buffer.from(b64, 'base64');
  const ext = audioExtension(bytes);
  const raw = path.join(dir, `scene-${String(i + 1).padStart(2, '0')}.src${ext}`);
  fs.writeFileSync(raw, bytes);
  // The raw bytes never share a path with the normalised file: when Sarvam
  // returns wav the two names would collide and ffmpeg refuses to read and
  // write one file at once.
  // Normalise every piece to one PCM format so they can be joined without a
  // re-encode and the measured lengths stay exact.
  const pcm = path.join(dir, `scene-${String(i + 1).padStart(2, '0')}.wav`);
  execFileSync('npx', ['remotion', 'ffmpeg', '-v', 'error', '-y', '-i', raw, '-ac', '1', '-ar', String(SAMPLE_RATE), '-c:a', 'pcm_s16le', pcm]);
  if (raw !== pcm) fs.unlinkSync(raw);
  const seconds = probeDuration(pcm);
  const sceneGap = Number(chapter.scenes[i].gap ?? gap);
  pieces.push({index: i + 1, type: chapter.scenes[i].type, heading: chapter.scenes[i].heading, text, file: pcm, seconds, gap: sceneGap});
  console.log(`  scene ${i + 1} ${chapter.scenes[i].type.padEnd(5)} ${seconds.toFixed(2)}s`);
}

// Silence for the gaps. One file per distinct gap length, so a scene can hold
// longer than the default without a second request to Sarvam.
const silenceFor = (seconds) => {
  const file = path.join(dir, `silence-${String(seconds).replace('.', '_')}.wav`);
  if (!fs.existsSync(file)) {
    execFileSync('npx', ['remotion', 'ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', `anullsrc=r=${SAMPLE_RATE}:cl=mono`, '-t', String(seconds), '-c:a', 'pcm_s16le', file]);
  }
  return file;
};
const tailFile = path.join(dir, 'tail.wav');
execFileSync('npx', ['remotion', 'ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', `anullsrc=r=${SAMPLE_RATE}:cl=mono`, '-t', String(tail), '-c:a', 'pcm_s16le', tailFile]);

const list = path.join(dir, 'concat.txt');
const entries = [];
pieces.forEach((piece, i) => {
  entries.push(`file '${path.basename(piece.file)}'`);
  if (piece.gap > 0) entries.push(`file '${path.basename(silenceFor(piece.gap))}'`);
  if (i === pieces.length - 1) entries.push(`file '${path.basename(tailFile)}'`);
});
fs.writeFileSync(list, `${entries.join('\n')}\n`);
const voiceover = path.join(dir, 'voiceover.wav');
execFileSync('npx', ['remotion', 'ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', voiceover]);
// A listening copy: WhatsApp rejects audio/wav outright.
execFileSync('npx', ['remotion', 'ffmpeg', '-v', 'error', '-y', '-i', voiceover, '-ac', '1', '-b:a', '96k', path.join(dir, 'voiceover-listening.mp3')]);

const totalAudio = probeDuration(voiceover);
// What the pace setting actually produced: characters of script per second of
// finished audio, measured, not assumed. This is the number that makes a pace
// choice repeatable instead of a guess next time.
const spokenSeconds = pieces.reduce((sum, piece) => sum + piece.seconds, 0);
const charsPerSecond = Number((needed / spokenSeconds).toFixed(3));
let cursor = 0;
const scenes = pieces.map((piece, i) => {
  const frames = Math.round((piece.seconds + piece.gap) * FPS);
  const startSec = cursor;
  cursor += frames / FPS;
  return {
    index: i + 1,
    type: piece.type,
    heading: piece.heading,
    seconds: Number(piece.seconds.toFixed(2)),
    gapSec: piece.gap,
    frames,
    startSec: Number(startSec.toFixed(2)),
    endSec: Number((startSec + frames / FPS).toFixed(2)),
  };
});
const totalFrames = Math.round((cursor + tail) * FPS);

fs.writeFileSync(
  path.join(dir, 'timings.json'),
  `${JSON.stringify(
    {
      provisional: false,
      audioFile: `voice/${id}/voiceover.wav`,
      listeningFile: `voice/${id}/voiceover-listening.mp3`,
      fps: FPS,
      model,
      speaker,
      pace,
      chars: needed,
      spokenSeconds: Number(spokenSeconds.toFixed(2)),
      charsPerSecond,
      gapSec: gap,
      tailSec: tail,
      durationSec: Number(totalAudio.toFixed(2)),
      totalFrames,
      scenes,
    },
    null,
    2,
  )}\n`,
);

const videoSeconds = totalFrames / FPS;
pieces.forEach((piece, i) => {
  const slot = (piece.seconds + piece.gap).toFixed(2);
  console.log(`  scene ${i + 1} ${piece.type.padEnd(5)} speech ${piece.seconds.toFixed(2)}s + hold ${piece.gap}s = ${slot}s`);
});
console.log(`${id}: ${pieces.length} scenes, audio ${totalAudio.toFixed(2)}s, video ${videoSeconds.toFixed(2)}s at pace ${pace}`);
if (maxSeconds > 0 && videoSeconds > maxSeconds) {
  console.warn(`${id}: OVER BUDGET by ${(videoSeconds - maxSeconds).toFixed(2)}s (limit ${maxSeconds}s). Shorten a scene gap or the script before rendering this take.`);
}
console.log(`${id}: pace ${pace} reads ${charsPerSecond} characters per second on THIS script (${needed} characters in ${spokenSeconds.toFixed(2)}s of speech). The figure belongs to this text, not to the pace.`);
if (previous?.charsPerSecond) {
  const drift = charsPerSecond / previous.charsPerSecond;
  console.log(
    `${id}: same script as the last take measured ${previous.charsPerSecond} characters per second at pace ${previous.pace}, so this take is ${drift.toFixed(3)}x that rate`,
  );
}
console.log(`${id}: ${needed} characters, committed usage stays ${used} of ${RESERVE} until usage/usage.json is updated by hand`);
