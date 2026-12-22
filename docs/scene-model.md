# Scene model

How one entry in `content/shorts.json` becomes a video. Read this before adding or editing scenes.

## The pieces

| Piece | File | Job |
|---|---|---|
| Content plan | `content/shorts.json` | One entry per video: `day`, `module`, `hook`, `points`. The shipped file is an example 90-day plan; replace it with your own entries |
| Short scene | `src/ICShort.tsx` | 16 second vertical video: hook scene, then one card per point |
| Long scene | `src/ICLong.tsx` | Lesson-length video from the same entry |
| Brand | `src/Brand.tsx` | Colours and font in one place |
| Voice | `scripts/tts.mjs` | Reads the text out, saves audio to `public/voice/` |
| Render | `npm run render` | Builds `out/ic-short.mp4` |

## Timing rules

- Animations are spring-based (`spring`, `interpolate` from Remotion). A scene never hard-codes seconds; it works in frames, so changing `fps` keeps the motion intact.
- The hook enters with a spring scale and a 12-frame fade. Point cards enter one after another, 120 px rise with a 10-frame fade.
- Every video is vertical (1080x1920) and silent-safe: all words are on screen, the voice is a bonus.

## Adding a new video

1. Add an entry to `content/shorts.json` (day, module, hook, up to 3 short points).
2. Run `npm run dev` and check the scenes in the studio preview.
3. Run `npm run render` when the preview looks right.

Keep hooks under 8 words and points under 12 words; longer lines overflow the card.
