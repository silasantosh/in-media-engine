import React from 'react';
import {AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {CHAPTER, LAYOUT} from './theme';
import {fontFamily} from './font';
import {useEnter} from './anim';
import {Logo} from './Logo';
import {ChapterContent, TitleScene as TitleSceneType} from './types';

// Chapter opening: the chapter's picture full-bleed, washed up into Paper at the
// bottom so the title reads, the mark top right, the chapter number, the title
// and the course line. The picture moves slowly across the scene, so the frame
// is never static. Without a picture the same frame falls back to the brand
// mint field, which keeps a chapter renderable before its picture lands.
export const TitleScene: React.FC<{
  chapter: ChapterContent;
  scene: TitleSceneType;
}> = ({chapter, scene}) => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const hasPicture = Boolean(chapter.picture);
  const drift = interpolate(frame, [0, durationInFrames], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const logoIn = useEnter(4, 14);
  const chapterIn = useEnter(12, 18);
  const titleIn = useEnter(20, 22);
  const ruleWidth = interpolate(frame, [26, 50], [0, 120], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const courseIn = useEnter(36, 14);
  return (
    <AbsoluteFill style={{backgroundColor: CHAPTER.paper, overflow: 'hidden', fontFamily}}>
      {hasPicture ? (
        <Img
          src={staticFile(chapter.picture as string)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: `scale(${1.02 + drift * 0.05})`,
          }}
        />
      ) : (
        <AbsoluteFill
          style={{
            backgroundColor: CHAPTER.mintField,
            backgroundImage: `radial-gradient(circle at 78% 22%, rgba(14,107,69,${0.05 + drift * 0.06}) 0%, rgba(227,243,234,0) 62%)`,
          }}
        />
      )}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(to top, rgba(250,252,250,0.97) 0%, rgba(250,252,250,0.88) 28%, rgba(250,252,250,0.30) 56%, rgba(250,252,250,0) 80%)',
        }}
      />
      <div
        style={{
          ...logoIn,
          position: 'absolute',
          top: LAYOUT.padTop - 8,
          right: LAYOUT.padX,
          filter: 'drop-shadow(0 4px 16px rgba(18,59,46,0.18))',
        }}
      >
        <Logo size={96} />
      </div>
      <div
        style={{
          position: 'absolute',
          left: LAYOUT.padX,
          right: LAYOUT.padX,
          bottom: LAYOUT.padBottom + 40,
        }}
      >
        <div
          style={{
            ...chapterIn,
            fontSize: 30,
            fontWeight: 700,
            letterSpacing: 3.4,
            color: CHAPTER.slate,
            textTransform: 'uppercase',
          }}
        >
          Chapter {chapter.chapter}
        </div>
        <div
          style={{
            ...titleIn,
            fontSize: 88,
            fontWeight: 700,
            color: CHAPTER.forest,
            lineHeight: 1.08,
            marginTop: 18,
            maxWidth: 1400,
          }}
        >
          {scene.heading}
        </div>
        <div style={{width: ruleWidth, height: 6, backgroundColor: CHAPTER.amber, marginTop: 30}} />
        <div
          style={{
            ...courseIn,
            fontSize: 28,
            fontWeight: 500,
            color: CHAPTER.slate,
            marginTop: 26,
            letterSpacing: 0.2,
          }}
        >
          {chapter.course} · SDG {chapter.sdg} {chapter.sdgName}
        </div>
        {scene.source ? (
          <div style={{...courseIn, fontSize: 21, color: CHAPTER.slate, opacity: 0.8, marginTop: 18, lineHeight: 1.35, maxWidth: 1500}}>
            {scene.source}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};
