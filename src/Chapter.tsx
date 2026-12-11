import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
} from 'remotion';
import {CHAPTER} from './chapter/theme';
import {ChapterContent, Scene} from './chapter/types';
import {TitleScene} from './chapter/TitleScene';
import {CloseScene} from './chapter/CloseScene';
import {ListCard} from './chapter/ListCard';
import {DialsCard} from './chapter/DialsCard';
import {BarsCard} from './chapter/BarsCard';

export type ChapterProps = {
  chapter: ChapterContent;
  // Frames per scene, from the narration timings when they exist,
  // otherwise the fallback seconds in the manifest.
  sceneFrames: number[];
  voiceoverFile?: string | null;
};

const SceneShell: React.FC<{frames: number; children: React.ReactNode}> = ({
  frames,
  children,
}) => {
  const frame = useCurrentFrame();
  const opacity =
    frames >= 24
      ? interpolate(frame, [0, 10, frames - 8, frames], [0, 1, 1, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      : interpolate(frame, [0, Math.max(1, frames - 1)], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
  return <AbsoluteFill style={{opacity}}>{children}</AbsoluteFill>;
};

const SceneView: React.FC<{chapter: ChapterContent; scene: Scene}> = ({chapter, scene}) => {
  switch (scene.type) {
    case 'title':
      return <TitleScene chapter={chapter} scene={scene} />;
    case 'close':
      return <CloseScene chapter={chapter} scene={scene} />;
    case 'list':
      return <ListCard chapter={chapter} scene={scene} />;
    case 'dials':
      return <DialsCard chapter={chapter} scene={scene} />;
    case 'bars':
      return <BarsCard chapter={chapter} scene={scene} />;
    default:
      return null;
  }
};

// One chapter: the opening picture with its title, then the data cards, in order.
export const Chapter: React.FC<ChapterProps> = ({chapter, sceneFrames, voiceoverFile}) => {
  let cursor = 0;
  const placed = chapter.scenes.map((scene, i) => {
    const frames = sceneFrames[i] ?? 90;
    const from = cursor;
    cursor += frames;
    return {scene, frames, from, index: i};
  });
  return (
    <AbsoluteFill style={{backgroundColor: CHAPTER.paper}}>
      {voiceoverFile ? <Audio src={staticFile(voiceoverFile)} /> : null}
      {placed.map(({scene, frames, from, index}) => (
        <Sequence
          key={`${chapter.id}-${index}`}
          from={from}
          durationInFrames={frames}
          name={`${index + 1}. ${scene.type}`}
        >
          <SceneShell frames={frames}>
            <SceneView chapter={chapter} scene={scene} />
          </SceneShell>
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
