import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {CHAPTER, LAYOUT} from './theme';
import {fontFamily} from './font';
import {useEnter} from './anim';
import {Logo} from './Logo';
import {ChapterContent} from './types';

export const kickerFor = (chapter: Pick<ChapterContent, 'sdg' | 'sdgName' | 'chapter'>) =>
  `SDG ${chapter.sdg} · ${chapter.sdgName.toUpperCase()} · CHAPTER ${chapter.chapter}`;

// Shared card frame: logo, kicker, heading, amber rule that draws in, body,
// source at the foot. Everything enters on its own beat.
export const Frame: React.FC<{
  kicker: string;
  heading: string;
  source?: string;
  headingSize?: number;
  children?: React.ReactNode;
}> = ({kicker, heading, source, headingSize = 66, children}) => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const logoIn = useEnter(2, 10);
  const kickerIn = useEnter(6, 14);
  const headingIn = useEnter(12, 22);
  const ruleWidth = interpolate(frame, [20, 44], [0, 84], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const sourceIn = useEnter(Math.max(30, durationInFrames - 34), 10);
  return (
    <AbsoluteFill
      style={{
        backgroundColor: CHAPTER.paper,
        padding: `${LAYOUT.padTop}px ${LAYOUT.padX}px ${LAYOUT.padBottom}px`,
        display: 'flex',
        flexDirection: 'column',
        fontFamily,
      }}
    >
      <div style={{...logoIn, position: 'absolute', top: LAYOUT.padTop - 8, right: LAYOUT.padX}}>
        <Logo size={76} />
      </div>
      <div
        style={{
          ...kickerIn,
          fontSize: 22,
          fontWeight: 700,
          letterSpacing: 3.2,
          color: CHAPTER.slate,
        }}
      >
        {kicker}
      </div>
      <div
        style={{
          ...headingIn,
          fontSize: headingSize,
          fontWeight: 700,
          color: CHAPTER.forest,
          lineHeight: 1.08,
          marginTop: 18,
          maxWidth: 1500,
        }}
      >
        {heading}
      </div>
      <div
        style={{
          width: ruleWidth,
          height: 5,
          backgroundColor: CHAPTER.amber,
          marginTop: 24,
        }}
      />
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          marginTop: 12,
        }}
      >
        {children}
      </div>
      {source ? (
        <div style={{...sourceIn, fontSize: 22, color: CHAPTER.slate, letterSpacing: 0.2, lineHeight: 1.3}}>
          {source}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
