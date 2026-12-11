import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {CHAPTER} from './theme';
import {fontFamily} from './font';
import {useEnter} from './anim';
import {Logo} from './Logo';
import {ChapterContent, CloseScene as CloseSceneType} from './types';

// Closing card: the mark, the closing line and the chapter, so a chapter never
// ends on a data card.
export const CloseScene: React.FC<{
  chapter: ChapterContent;
  scene: CloseSceneType;
}> = ({chapter, scene}) => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const logoIn = useEnter(2, 18);
  const glow = interpolate(frame, [0, durationInFrames], [0.05, 0.13], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const lineIn = useEnter(18, 14);
  const noteIn = useEnter(30, 12);
  const creditIn = useEnter(38, 12);
  return (
    <AbsoluteFill
      style={{
        backgroundColor: CHAPTER.paper,
        justifyContent: 'center',
        alignItems: 'center',
        padding: `0 ${120}px`,
        fontFamily,
      }}
    >
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 50% 42%, rgba(14,107,69,${glow}) 0%, rgba(250,252,250,0) 58%)`,
        }}
      />
      <div style={{...logoIn, transform: `${logoIn.transform} scale(${1 + (frame / durationInFrames) * 0.03})`}}>
        <Logo size={200} />
      </div>
      <div
        style={{
          ...lineIn,
          fontSize: 44,
          fontWeight: 700,
          color: CHAPTER.forest,
          marginTop: 46,
          textAlign: 'center',
          maxWidth: 1400,
          lineHeight: 1.2,
        }}
      >
        {scene.heading}
      </div>
      <div style={{...noteIn, fontSize: 26, color: CHAPTER.slate, marginTop: 18, letterSpacing: 0.2}}>
        {chapter.course} · SDG {chapter.sdg} {chapter.sdgName} · Chapter {chapter.chapter}
      </div>
      {scene.credit ? (
        <div
          style={{
            ...creditIn,
            fontSize: 20,
            color: CHAPTER.slate,
            opacity: 0.75,
            marginTop: 16,
            textAlign: 'center',
            maxWidth: 1200,
            lineHeight: 1.35,
          }}
        >
          {scene.credit}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
