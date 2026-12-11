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
  "tts": {"language": "en-IN", "speaker": "anushka", "model": "bulbul:v3", "sampleRate": 24000},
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
node scripts/chapter-voice.mjs --chapter sdg1-ch02   # needs SARVAM_API_KEY
```

One Sarvam request per chapter (`bulbul:v3`, `anushka`, `en-IN`, 24 kHz). It
writes `public/voice/<id>/voiceover.mp3` and `public/voice/<id>/timings.json`,
and adds the character count to `usage/usage.json`. The free reserve is 26,000
characters; the script refuses to start a request that would pass it. Narration
is never invented: a chapter with a missing scene line fails instead of voicing
made-up text.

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

The QA sheet is part of the deliverable, not an extra: a chapter is not finished
until the sheet has been opened and looked at, frame by frame, for clipped text,
a rupee glyph that fell back to a box, a source line running off the card, or a
bar that overshoots its track.

## On Actions

`.github/workflows/chapters.yml` renders the set on a matrix, one job per
chapter. Tick `voice` to generate narration first (needs the `SARVAM_API_KEY`
secret). Leave `chapters` empty for the whole set, or list ids to render a
subset. Each job uploads its chapter folder as an artifact.
