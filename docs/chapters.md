# Chapter videos

One 16:9 chapter video per entry in `content/chapters.json`, rendered by
`src/Chapter.tsx`. Built for the SDG course: an opening picture with the
chapter title and course line burned in, two to four data cards, a close card.

## Manifest

- `id`, `sdg`, `sdgName`, `chapter`, `course`, `title`, `picture` (a path under
  `public/`), then `scenes` in order.
- Scene types: `title`, `list`, `dials`, `bars`, `close`.
- Every data card needs a `source`; the check in `scripts/render-chapter.mjs`
  refuses to render without it.
- A chapter must open with `title` and end with `close`.
- `seconds` is the fallback length. When `public/voice/<id>/timings.json` exists
  the scene lengths come from the narration instead, so the video follows the
  voice. That file is written by the narration step, which is not built yet.

Example scene shapes:

```json
{"type": "list", "seconds": 11, "heading": "...", "groups": [{"label": "OUTCOMES", "items": [{"num": "1.1", "text": "..."}]}], "source": "..."}
{"type": "dials", "seconds": 8, "heading": "...", "unit": "per cent of people", "dials": [{"value": 5.25, "max": 15, "display": "5.25%", "label": "Money line", "caption": "...", "accent": "amber"}], "note": "...", "source": "..."}
{"type": "bars", "seconds": 9, "heading": "...", "max": 100, "bars": [{"label": "Tamil Nadu", "value": 92, "tone": "amber"}], "stats": [{"value": "39", "label": "Bihar", "tone": "alert"}], "note": "...", "source": "..."}
```

## Render

```bash
node scripts/render-chapter.mjs sdg1-ch01     # one chapter, plus its QA sheet
node scripts/batch-render.mjs                 # every chapter
CHAPTERS=sdg1-ch01 node scripts/batch-render.mjs
```

Output per chapter in `out/chapters/<id>/`: the MP4, one still per scene, a
contact sheet and `<id>.qa.json` (duration, size, fps, codec, audio, hash).

On GitHub Actions, `Chapter videos` (`.github/workflows/chapters.yml`) renders
every chapter in one run, one job per chapter, each with its own video artifact
and QA artifact.

## Motion

Cards are not held still: the amber rule draws in, list lines land one at a
time, dial arcs fill while their figures count up, bars grow with the value
riding the end of each bar, highlight figures count up, the opening picture
drifts slowly, and the close has a slow glow. The logo sits on every card and
on the open and close.

## Narration

```bash
SARVAM_API_KEY=... node scripts/chapter-voice.mjs --chapter sdg1-ch01
```

One Sarvam Bulbul v3 request per chapter for the whole script. It writes
`public/voice/<id>/voiceover.mp3` and `timings.json`, and the render then cuts
the picture to that voice. Every scene needs its own `narration` text in the
manifest first; without it the step refuses to run rather than inventing words.
On Actions, dispatch `Chapter videos` with `voice` ticked and the repository
secret `SARVAM_API_KEY` is used.
