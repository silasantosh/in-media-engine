# Chapters

The course chapters are one Remotion composition, `Chapter`, driven by
`content/chapters.json`. Each chapter is a 1920x1080 video cut to its narration,
with a contact sheet and a QA record beside it.

## What a chapter looks like

1. An opening frame: the chapter's own picture full-bleed under a Paper wash,
   the Impact Connect mark top right, `Chapter N`, the chapter title and the
   course line. The picture drifts slowly across the scene. Until a chapter's
   picture lands, the same frame renders on the brand mint field.
2. Two to four data cards, each with its own heading, its content and a source
   line printed on the card. Card types: `list` (bullets, optionally two
   columns with an emphasised first column), `dials` (two rings with a caption
   each), `bars` (horizontal bars with a max and a note).
3. A close: the logo, the takeaway line, the course line and, when the chapter
   carries one, a single short credit line under it.

Motion runs through every card (staggered entrance, rings filling, bars growing,
a rule drawing in), so nothing sits still for more than a couple of seconds.
Palette is the light brand kit: Paper `#FAFCFA`, Mint Field `#E3F3EA`, Deep
Forest `#123B2E`, Impact Green `#0E6B45`, Signal Amber `#F2A93B`, Slate
`#4E6259`, Border Mint `#D5E6DC`.

## The manifest

```jsonc
{
  "tts": {"language": "en-IN", "speaker": "priya", "model": "bulbul:v3", "sampleRate": 24000},
  "chapters": [
    {
      "id": "sdg1-ch01",
      "chapter": 1,
      "sdg": 1,
      "sdgName": "No Poverty",
      "course": "Companies and non-profits working on SDG 1",
      "title": "Who works on poverty in India",
      "scenes": [
        {"type": "title", "heading": "...", "narration": "...", "seconds": 7},
        {"type": "list",  "heading": "...", "source": "NITI Aayog SDG India Index 2023-24",
         "items": [{"num": "₹6,515", "text": "..."}], "narration": "...", "seconds": 9},
        {"type": "close", "heading": "...", "narration": "...", "seconds": 6}
      ]
    }
  ]
}
```

Rules the renderer enforces before it renders anything:

- a chapter opens with a `title` scene and ends with a `close` scene;
- every data card has a `source` line;
- every scene has a heading and `seconds` > 0;
- `picture` is optional and, if present, must exist under `public/`. It is the
  chapter's licensed photograph; the opening falls back to the brand mint field
  when it is absent, so a chapter renders before its picture arrives.
- `credit` on the close scene is optional and one line: it names the picture or
  a source that has to be credited, and sits under the course line, clear of
  the mark.

`seconds` is the fallback length. When `public/voice/<id>/timings.json` exists,
the frame count per scene comes from the narration instead, so the picture
follows the words.

## Narration

```bash
node scripts/chapter-voice.mjs --chapter sdg1-ch02 --pace 0.87   # needs SARVAM_API_KEY
```

One request per scene, not one per chapter. That is what lets a card hold
through the pause after its own last word: each scene gets its own audio, the
pieces are joined with a fixed `--gap` (0.6s by default) and a `--tail` hold at
the end, and `timings.json` records the measured length of every piece. The
picture therefore follows the voice exactly, and no card is cut on top of the
next sentence.

`--pace` is a rate multiplier sent to Sarvam, never a time-stretch applied
afterwards: 1.0 is normal, lower is slower, and a slower read has real pauses
rather than stretched audio. The pace he approved by ear is **0.77**, the one
that produced take B on chapter 2 (59.31 seconds). That is a starting point, not
a universal speed: the same 0.77 on the rewritten v2 story came out at 11.06
characters per second and a 48 second video, which is the fast read he rejected.
A script that reads faster at 0.77 gets a lower pace of its own, measured from
its take. `--out-name` on the render keeps two takes of the same chapter side by
side, for a pace comparison.

### Holds that let a scene breathe

Every scene takes the chapter `gap` (0.6s by default). A scene can carry its own
`"gap"` to hold longer, which is how a turn in the story gets its beat and how a
payoff line is not rushed:

```jsonc
{"type": "dials", "heading": "...", "gap": 1.4, "dials": [...], "narration": "..."}
```

The voice step prints every scene as `speech + hold = slot` and warns when the
total passes `tts.maxSeconds` (59 for this set), so an over-long take is caught
before it is rendered rather than after.

### What a pace number means

Three measured takes on chapter 2, ishita, bulbul:v3:

| script | pace | speech | video | characters per second |
| ------ | ---- | ------ | ----- | --------------------- |
| v1, 474 characters | 0.87 | 47.28s | 53.08s | 10.025 |
| v1, 474 characters | 0.77 | 53.49s | 59.31s | 8.862 |
| v2 story, 464 characters | 0.77 | 41.77s | 48.09s | 11.062 |
| v2 story, 464 characters | 0.62 | 53.07s | 59.37s | 8.744 |

The first two rows are one text at two paces, and the ratio of their speech
lengths is 1.131, which is exactly 0.87 / 0.77. So Sarvam's `pace` is a plain
rate multiplier: duration scales as 1 / pace, and the speaking rate scales with
pace.

The third row is the trap. Same pace, same speaker and model, a different
script, and the read is 25 per cent faster. The fourth row is the answer to it:
the same script at 0.62 lands at 59.37 seconds, 60 ms from take B's 59.31,
which is the delivery he approved. Characters per second belongs to
the text, not to the pace: inside take B the individual scenes measured between
6.3 and 13.3 characters per second, a factor of two, because commas, digits and
sentence breaks decide how much silence the engine leaves around them. A short
story with short sentences therefore reads much faster at the same setting.

So there is no single planning rate, and no figure is carried from one script to
another:

- A take is the only measurement. Render it, then read `charsPerSecond` from
  `timings.json` or the qa file.
- To hit a target length on a script that has a take, use that take's own rate:
  `new pace = old pace x (spoken seconds now / spoken seconds wanted)`. Scene
  holds and the tail are added on top and do not scale with pace.
- On a script with no take yet, the duration is unknown. The voice step says so
  instead of printing an estimate from another chapter's rate, and it never
  reports a figure it did not measure from audio.
- A `timings.json` marked `provisional` is a budget guess written before any
  audio exists. The render labels that run as an estimate and leaves the rate
  empty, so an estimated duration can never be mistaken for a measured one.

Chapter 2's v2 story needed exactly that: 464 characters measured 11.062 at
0.77 and 8.744 at 0.62, so the pace for the take he heard is 0.62, and 59.37
seconds of video against take B's 59.31. The rate moved with the pace by 1.27
where the pace ratio was 1.24, so the setting itself is sound; the script was
what had changed.

### Pace is per voice, not per series

The same line at the same pace reads at very different speeds in different
voices. Measured 11 Dec on the voice comparison, 90 characters at pace 0.62,
bulbul:v3 en-IN:

| voice | speech | characters per second | pace for 59 s | characters that fit 59 s |
| ----- | ------ | --------------------- | ------------- | ------------------------ |
| ritu | 11.13s | 8.09 | 0.68 | about 426 |
| priya | 12.78s | 7.04 | 0.78 | about 371 |
| neha | 15.23s | 5.91 | 0.92 | about 311 |
| ishita | 11.40s | 8.744 | 0.62 | about 420 |

A pace chosen for one voice means nothing for another, and the character budget
moves with it. Set the pace from the chosen voice's own take, exactly as the
rate is measured from its own script.

### Free voice options, and why Edge cannot carry the series

Sarvam is the only engine wired into the pipeline and it is credit-based: Rs 2
per 1,000 characters once the free credits are gone. Microsoft Edge's neural
voices, reached through `edge-tts`, are the one genuinely free and keyless
option: three Indian-English voices (two female, one male), no account, no card,
and on the comparison line they read at comparable pitch movement to the Sarvam
voices. Two limits, not the sound, decide the series:

- There is no Odia voice. The Edge catalogue has 309 voices, including Hindi
  (hi-IN-SwaraNeural, hi-IN-MadhurNeural), and not one `or-IN`.
- `edge-tts` is an unofficial client of the read-aloud endpoint inside Microsoft
  Edge. It is not a published API, there is no SLA, and it can break, throttle or
  be blocked without notice.

So the Odia chapters cannot rest on Edge. They need Sarvam's `od-IN` or the
author's own recording. Any voice comparison that mixes engines must normalise
every take to one loudness before it is joined, or one segment will sound quieter
than the rest; the earlier three-voice render was not normalised and its segments
measured -20.9, -18.5 and -22.9 LUFS, a 4.4 dB spread.

### Loudness matching: keep the gain, limit the peak

The first four-voice run matched nothing. Every take was reported as "gain 4.5
dB" because the peak reader fell back to a default of -6 dB whenever its
`volumedetect` parse found nothing, and -1.5 - (-6) is 4.5 for every take
regardless of how loud it was. Measured on the files that run produced: D -18.6
LUFS, E -22.3, F -25.6, a 7 LU spread with D and E sitting on 0.0 dBFS.

The fix reads loudness and true peak from the one `loudnorm` pass, so a missing
reading is an error instead of a default, and it applies the full gain, holding
the peak with `alimiter` when the gain would pass -1.5 dBTP. On the same three
takes:

| take | in | gain | limiter | out |
| ---- | -- | ---- | ------- | --- |
| D soham | -23.14 LUFS / -4.20 dBTP | 5.14 dB | yes | -18.31 LUFS / -1.20 dBTP |
| E anand | -26.80 LUFS / -4.35 dBTP | 8.80 dB | yes | -19.38 LUFS / -1.19 dBTP |
| F advait | -30.10 LUFS / -9.44 dBTP | 12.10 dB | yes | -18.27 LUFS / -1.20 dBTP |

So the spread goes from 7 LU to 1.1 LU and nothing is left on full scale. The
cost is honest: limiting pulls a high-crest take slightly under target, which is
why E lands 1.4 LU low. The step warns when a take is more than 1.5 LU off.

### Deferred fixes from the voice comparison

Two defects in the comparison renderer, both record only, to fold into the next
real chapter render rather than a rebuild: `scripts/render-voice-compare.mjs`
reads the first stream for the audio codec and so reports h264 for an aac track,
and the footnote in `content/voice-compare.json` still says eleven seconds when
the three takes run 11.1, 12.8 and 15.2.

A pace is only repeatable if the pipeline records what it produced. Every voice
run writes the measured speaking rate into `timings.json`: the characters of
script, the seconds of actual speech, and `charsPerSecond`. The render copies
that into `<out>.qa.json` under `pace`, and prints it. So "pace 0.87" is a
setting with a measured meaning, not a guess to re-make next time.

To move a chapter from one length to another, the rate gives the factor
directly: `new pace = old pace x (spoken seconds now / spoken seconds wanted)`.
Scene gaps and the tail are added on top and do not scale with pace.

One Sarvam request per chapter (`bulbul:v3`, `en-IN`, 24 kHz). The speaker is set
in `tts` once it is picked by ear; a chapter with no speaker fails loudly. v2 is
retired and no script falls back to it. It
writes `public/voice/<id>/voiceover.mp3` and `public/voice/<id>/timings.json`,
and adds the character count to `usage/usage.json`. The free reserve is 26,000
characters; the script refuses to start a request that would pass it. Narration
is never invented: a chapter with a missing scene line fails instead of voicing
made-up text.

## Narration from a recording

When a chapter keeps the author's own read instead of the engine voice, mark it
`"voice": "recording"` in the manifest and cut the picture to the file:

```bash
node scripts/chapter-audio.mjs --chapter sdg1-ch01 --file /path/to/read.wav
```

The recording is copied to `public/voice/<id>/` byte for byte, never re-encoded.
Scene cuts come from the pauses in the read, snapped from each scene's share of
the spoken script; `--boundaries 4.58,13.46,21.41,33.03` sets them by hand when
a pause falls inside a sentence. `timings.json` records which method was used,
every cut point, and a short hold after the last word.

`public/voice/` is not committed: audio is produced locally or by the voice step.

## Choosing the engine voice

```bash
node scripts/voice-samples.mjs        # four samples of chapter 2's opening line
```

Same line, same pace, pitch and loudness, one `bulbul:v3` speaker per file:
priya, ishita and kavya. The files land in `out/voice-samples/` as
`<model>-<speaker>.mp3`, 96 kbps mono. On Actions, dispatch with `samples`
ticked and they come back as the `voice-samples` artifact. The chosen speaker
goes into `tts` in `content/chapters.json`.

Anything sent for someone to listen to is mp3 or ogg, never wav: WhatsApp
rejects audio/wav outright. The sample step transcodes whatever container
Sarvam returns, so the delivered file is always mp3.

## The character reserve

`scripts/usage-guard.mjs` reads the committed `usage/usage.json`, adds up the
characters every chapter in the manifest needs, and refuses the run when the sum
would pass the 26,000 character free reserve. It is read-only by design: a
workflow with `contents: read` cannot persist an increment, and parallel jobs
would each read the same stale total. Chapters marked `"voice": "recording"` are
not counted. The voice step repeats the same check for its own chapter before it
calls Sarvam.

## Rendering

```bash
node scripts/render-chapter.mjs sdg1-ch01       # one chapter, with its QA sheet
node scripts/batch-render.mjs                   # the whole set
node scripts/batch-render.mjs sdg1-ch01 sdg1-ch02
```

Output:

```
out/chapters/<id>/<id>.mp4         1920x1080, 30 fps, H.264
out/chapters/<id>/<id>.qa.json     duration, frame count, sha256, per-scene stills
out/chapters/<id>/<id>-sheet.png   contact sheet, one settled frame per scene
out/chapters/<id>/cell-NN-*.png    the individual stills
out/chapters/summary.json          batch only: wall clock per chapter and in total
```

Sample frames come from the lengths the video actually used: the narration
timings when they exist, the manifest fallback seconds only when they do not.

The QA sheet is part of the deliverable, not an extra: a chapter is not finished
until the sheet has been opened and looked at, frame by frame, for clipped text,
a rupee glyph that fell back to a box, a source line running off the card, or a
bar that overshoots its track.

## On Actions

`.github/workflows/chapters.yml` renders the set on a matrix, one job per
chapter. Tick `voice` to generate narration first (needs the `SARVAM_API_KEY`
secret). Leave `chapters` empty for the whole set, or list ids to render a
subset. Each job uploads its chapter folder as an artifact.
