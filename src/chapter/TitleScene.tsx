import React from 'react';
import {AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {CHAPTER, LAYOUT} from './theme';
import {fontFamily} from './font';
import {useEnter} from './anim';
import {Logo} from './Logo';
import {ChapterContent, TitleScene as TitleSceneType} from './types';

// Chapter opening: the chapter's own picture drifting slowly, with the chapter
// number, chapter title and course line burned in over a soft dark scrim.
export const TitleScene: React.FC<{
  chapter: ChapterContent;
  scene: TitleSceneType;
}> = ({chapter, scene}) => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const scale = interpolate(frame, [0, durationInFrames], [1.02, 1.1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const pan = interpolate(frame, [0, durationInFrames], [0, -18], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const chapterIn = useEnter(8, 20);
  const titleIn = useEnter(16, 24);
  const courseIn = useEnter(30, 16);
  return (
    <AbsoluteFill style={{backgroundColor: CHAPTER.paper, overflow: 'hidden'}}>
      <Img
        src={staticFile(chapter.picture)}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `scale(${scale}) translateY(${pan}px)`,
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(to top, rgba(250,252,250,0.97) 0%, rgba(250,252,250,0.88) 28%, rgba(250,252,250,0.30) 56%, rgba(250,252,250,0) 80%)',
        }}
      />
      <div style={{position: 'absolute', top: 60, right: LAYOUT.padX}}>
        <Logo size={96} style={{filter: 'drop-shadow(0 4px 16px rgba(18,59,46,0.18))'}} />
      </div>
      <AbsoluteFill
        style={{
          justifyContent: 'flex-end',
          padding: `0 ${LAYOUT.padX}px 140px`,
          fontFamily,
        }}
      >
        <div style={{...chapterIn, fontSize: 56, fontWeight: 700, color: CHAPTER.forest, lineHeight: 1.12}}>
          Chapter {chapter.chapter}
        </div>
        <div style={{...titleIn, fontSize: 56, fontWeight: 700, color: CHAPTER.forest, lineHeight: 1.12}}>
          {scene.heading}
        </div>
        <div
          style={{
            ...courseIn,
            fontSize: 26,
            fontWeight: 500,
            color: CHAPTER.slate,
            marginTop: 24,
            letterSpacing: 0.2,
          }}
        >
          {chapter.course} · SDG {chapter.sdg} {chapter.sdgName}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
