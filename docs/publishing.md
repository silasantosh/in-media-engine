# Publishing a day's video

How a day gets from the calendar to Instagram, and the rules that stop it going
out twice or not at all.

## The three steps

| Step | Job | What it refuses to do |
|:--|:--|:--|
| Readiness | Checks the day's content, the review note, the voice reserve and the ledger | Renders nothing; a held result is not a render |
| Render | Voiceover, video, phone-safe encode, artifact, usage counter | Publishes nothing itself |
| Publish | Sends the file to Instagram, writes the ledger | Skips when the day is not visual-approved |

## The ledger

`usage/publishing.json` holds one entry per slot. The key is the slot date and
the kind, for example `2026-12-30-short-instagram` or `2026-12-30-long-youtube`.

| Field | Meaning |
|:--|:--|
| `state` | `publishing` (written before the send), `published` (after the receipt), `uncertain` (a send was attempted and the outcome is unknown) |
| `day` | The calendar day of the video, not the date it was posted |
| `media_id` | Instagram's receipt for the published post |
| `run` | The Actions run that published it |

## A slot is blocked by the same day, not by the same date

This is the rule the incident of 30 December 2026 bought.

The day 85 video published at 00:53 IST, which is already the next calendar day.
It therefore wrote the key `2026-12-30-short-instagram` while carrying `day: 85`.
When the 12:30 IST run for day 86 read that key it saw `published`, returned
`held: already published for this date`, and skipped the render job entirely.
Nothing was produced that day.

So an entry only blocks a slot when its `day` matches the day being rendered.
A same-day repeat is still blocked, which is the duplicate protection. A
different day sitting under the same key is a late post from the day before and
must not hold the slot shut.

The check lives in three places and they must agree:

1. `readiness` holds when the stored state for the same day is `published`,
   `publishing` or `uncertain`.
2. The "Skip duplicate publication" step skips the render when the same day is
   already published.
3. `scripts/publish-instagram.mjs` exits "Already published" only for the same
   day, and refuses a retry only when the same day is `publishing` or
   `uncertain`.

## The slot date is computed once

Readiness works out the slot date in Asia/Kolkata and publishes it as the
`slot_date` output. The duplicate guard and the publish script take it from
there through `SLOT_DATE`. Nothing re-reads the clock at send time: a publish
that finishes after midnight belongs to the slot it started in, not to the day
it happens to land on.

## Frame 0 is the cover

Instagram's `thumb_offset` defaults to 0, so a reel's cover and its 1:1 grid tile
are the first frame. The hook card must be fully on screen at frame 0 and must
not fade in from an empty background. `cover_url` is not needed while frame 0
carries the title.

## AI disclosure

The caption carries a plain line, "The voice in this video is AI-generated.",
directly under the hook, and the container asks for `is_ai_generated`. The
caption line is the disclosure that must never be dropped; the platform flag is
best effort, and a route that rejects it logs the fact rather than failing the
post.

## When an entry says publishing or uncertain

Do not retry. Check the account first: the `media_id` if the entry has one, the
profile if it does not. Then correct the entry by hand. A blind retry is how a
double post happens.
