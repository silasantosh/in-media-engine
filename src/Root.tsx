import React from 'react';
import {Composition, staticFile} from 'remotion';
import {ICShort, ShortContent, TimedLine} from './ICShort';
import {ICLong, LongContent} from './ICLong';
import {Chapter, ChapterProps} from './Chapter';
import {ChapterContent} from './chapter/types';
import {FPS} from './chapter/theme';
import calendar from '../content/shorts.json';
import longCalendar from '../content/longs.json';
import chaptersManifest from '../content/chapters.json';

const days = calendar.days as unknown as ShortContent[];
const longDays = longCalendar.days as unknown as LongContent[];
const chapters = chaptersManifest.chapters as unknown as ChapterContent[];

// Fixed fallback timing when no TTS timings exist (local preview with silent track)
function fallbackLines(pointCount: number): TimedLine[] {
  const lines: TimedLine[] = [{text: '', start: 0, duration: 75}];
  for (let i = 0; i < pointCount; i++) {
    lines.push({text: '', start: 75 + i * 100, duration: 100});
  }
  lines.push({text: '', start: 75 + pointCount * 100, duration: 100});
  return lines;
}

function fallbackLongLines(sectionCount: number): TimedLine[] {
  const lines: TimedLine[] = [{text: '', start: 0, duration: 90}];
  for (let i = 0; i < sectionCount; i++) {
    lines.push({text: '', start: 90 + i * 150, duration: 150});
  }
  lines.push({text: '', start: 90 + sectionCount * 150, duration: 120});
  return lines;
}

export const Root: React.FC = () => {
  return (
    <>
      <Composition
        id="ICShort"
        component={ICShort}
        width={1080}
        height={1920}
        fps={30}
        durationInFrames={475}
        defaultProps={{
          content: days[0],
          voiceoverFile: 'voice/silence.mp3',
          lines: fallbackLines(3),
        }}
        calculateMetadata={async ({props}) => {
          const day = ((props as Record<string, unknown>).day as number) ?? 1;
          const content =
            days.find((d) => d.day === day) ?? days[(day - 1) % days.length];
          let lines = fallbackLines(content.points.length);
          let voiceoverFile = 'voice/silence.mp3';
          let durationInFrames = 75 + content.points.length * 100 + 100;
          try {
            const res = await fetch(staticFile('voice/timings.json'));
            if (res.ok) {
              const t = await res.json();
              lines = t.lines;
              voiceoverFile = t.audioFile;
              durationInFrames = t.totalFrames;
            }
          } catch {
            // no TTS timings - silent fallback
          }
          return {props: {content, voiceoverFile, lines}, durationInFrames};
        }}
      />

      <Composition
        id="ICLong"
        component={ICLong}
        width={1920}
        height={1080}
        fps={30}
        durationInFrames={2700}
        defaultProps={{
          content: longDays[0],
          voiceoverFile: 'voice/silence.mp3',
          lines: fallbackLongLines(longDays[0].sections.length),
        }}
        calculateMetadata={async ({props}) => {
          const day = ((props as Record<string, unknown>).day as number) ?? 1;
          const content =
            longDays.find((d) => d.day === day) ?? longDays[(day - 1) % longDays.length];
          let lines = fallbackLongLines(content.sections.length);
          let voiceoverFile = 'voice/silence.mp3';
          let durationInFrames = 90 + content.sections.length * 150 + 120;
          try {
            const res = await fetch(staticFile('voice/timings.json'));
            if (res.ok) {
              const t = await res.json();
              lines = t.lines;
              voiceoverFile = t.audioFile;
              durationInFrames = t.totalFrames;
            }
          } catch {
            // no TTS timings - silent fallback
          }
          return {props: {content, voiceoverFile, lines}, durationInFrames};
        }}
      />

      <Composition
        id="Chapter"
        component={Chapter}
        width={1920}
        height={1080}
        fps={FPS}
        durationInFrames={Math.round(35 * FPS)}
        defaultProps={
          {
            chapter: chapters[0],
            sceneFrames: chapters[0].scenes.map((s) => Math.round(s.seconds * FPS)),
            voiceoverFile: null,
          } as ChapterProps
        }
        calculateMetadata={async ({props}) => {
          const wanted = (props as {chapterId?: string}).chapterId ?? '';
          const chapter = chapters.find((c) => c.id === wanted) ?? chapters[0];
          let sceneFrames: number[] | null = null;
          let voiceoverFile: string | null = null;
          try {
            const res = await fetch(staticFile(`voice/${chapter.id}/timings.json`));
            if (res.ok) {
              const timings = await res.json();
              if (
                Array.isArray(timings.scenes) &&
                timings.scenes.length === chapter.scenes.length
              ) {
                sceneFrames = timings.scenes.map((s: {frames: number}) => Math.round(s.frames));
                voiceoverFile = typeof timings.audioFile === 'string' ? timings.audioFile : null;
              }
            }
          } catch {
            // No narration timings for this chapter yet: use the manifest seconds.
          }
          const frames =
            sceneFrames ?? chapter.scenes.map((s) => Math.round(s.seconds * FPS));
          return {
            props: {...props, chapter, sceneFrames: frames, voiceoverFile},
            durationInFrames: frames.reduce((a, b) => a + b, 0),
          };
        }}
      />
    </>
  );
};
