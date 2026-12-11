# Picking the voice

One line of the chapter script, read three times in three voices at one pace,
cut into a single video with the label `Voice A`, `Voice B`, `Voice C` before
each read. The listener picks a voice in one watch instead of comparing separate
sample files, and the labels stay blind until the names are read out.

```bash
node scripts/voice-compare.mjs --pace 0.62 --speakers ritu,priya,neha   # needs SARVAM_API_KEY
node scripts/render-voice-compare.mjs --out-name voice-compare-p0.62
```

The line, the pace and the speaker list live in `content/voice-compare.json`, so
the same comparison can be rebuilt without remembering the flags. `--speakers`
overrides the list in A B C order.

`scripts/voice-compare.mjs` sends one request per voice, normalises each reply to
24 kHz mono PCM, and joins them with a fixed hold before each take and a tail
after the last one. It writes `public/voice/voice-compare/timings.json`, which is
what the `VoiceCompare` composition reads to place each label on the frame where
that voice starts, so the label and the audio cannot drift apart.

Cost: the characters of the line times the number of voices. Nothing is written
to `usage/usage.json`; the step prints what it spent.

## Which speakers

`bulbul:v3` carries 37 named speakers and is the model the series is voiced on,
because it covers the full 11-language set including Odia (`od-IN`) and Hindi
(`hi-IN`). `bulbul:v4-flash` has 200+ personas but is not offered for every v3
language yet. The voice does not limit the language on either model: any
supported `language_code` works with any speaker.

Sarvam's own descriptors for the v3 female speakers:

| speaker | descriptor |
| ------- | ---------- |
| ritu | Expressive & Lively |
| priya | Cheerful & Engaging |
| neha | Energetic & Warm |
| shreya | Energetic & Warm |
| shruti | Sweet & Melodious |
| kavya | Polished & Articulate |
| ishita | Polished & Articulate |
| roopa | Gentle & Soothing |
| suhani | Pleasant & Soothing |
| kavitha | Graceful & Articulate |
| rupali | Elegant & Refined |

`ishita` and `kavya` are the flat, level end of that list, which is what "making
me sleepy" sounds like. The comparison therefore defaults to the three liveliest
female voices, none of them the current one.
