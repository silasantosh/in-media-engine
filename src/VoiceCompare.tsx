import React from 'react';
import {AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {CHAPTER, LAYOUT} from './chapter/theme';
import {fontFamily} from './chapter/font';
import {Logo} from './chapter/Logo';
import {useEnter} from './chapter/anim';

export type VoiceSegment = {
  label: string;
  speaker: string;
  startSec: number;
  seconds: number;
  frames: number;
  audioFrames: number;
};

export type VoiceCompareProps = {
  title: string;
  kicker: string;
  text: string;
  footNote: string;
  segments: VoiceSegment[];
  voiceoverFile?: string | null;
};

// One voice being judged: the label, the same line of script, and a bar that
// runs for exactly as long as the voice is speaking. Nothing else moves, so the
// only thing that changes between segments is the voice itself.
const SegmentView: React.FC<{segment: VoiceSegment; index: number; total: number; text: string}> = ({
  segment,
  index,
  total,
  text,
}) => {
  const frame = useCurrentFrame();
  const labelIn = useEnter(2, 14);
  const textIn = useEnter(10, 16);
  const ruleWidth = interpolate(frame, [14, 40], [0, 168], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const progress = interpolate(frame, [0, Math.max(1, segment.audioFrames)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (
    <AbsoluteFill style={{backgroundColor: CHAPTER.paper, fontFamily}}>
      <AbsoluteFill
        style={{
          backgroundImage: `radial-gradient(circle at 12% 78%, rgba(14,107,69,0.06) 0%, rgba(250,252,250,0) 58%)`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: LAYOUT.padX,
          top: 232,
          ...labelIn,
          display: 'flex',
          alignItems: 'flex-start',
          gap: 44,
        }}
      >
        <div style={{display: 'flex', flexDirection: 'column'}}>
          <div style={{fontSize: 30, letterSpacing: 6, color: CHAPTER.slate}}>VOICE</div>
          <div
            style={{
              fontSize: 210,
              lineHeight: 0.92,
              fontWeight: 700,
              color: CHAPTER.forest,
              marginTop: 6,
            }}
          >
            {segment.label}
          </div>
          <div
            style={{
              height: 8,
              width: ruleWidth,
              backgroundColor: CHAPTER.amber,
              marginTop: 18,
              borderRadius: 4,
            }}
          />
        </div>
        <div
          style={{
            maxWidth: 900,
            paddingTop: 34,
            fontSize: 56,
            lineHeight: 1.34,
            fontWeight: 500,
            color: CHAPTER.forest,
            ...textIn,
          }}
        >
          {text}
        </div>
      </div>
      <div
        style={{
          position: 'absolute',
          left: LAYOUT.padX,
          right: LAYOUT.padX,
          bottom: 168,
        }}
      >
        <div style={{height: 10, backgroundColor: CHAPTER.borderMint, borderRadius: 5, overflow: 'hidden'}}>
          <div
            style={{
              height: '100%',
              width: `${Math.round(progress * 100)}%`,
              backgroundColor: CHAPTER.amber,
            }}
          />
        </div>
        <div
          style={{
            marginTop: 26,
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 30,
            color: CHAPTER.slate,
          }}
        >
          <div>{index + 1} of {total}</div>
          <div>{segment.seconds.toFixed(1)} seconds</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const VoiceCompare: React.FC<VoiceCompareProps> = ({
  title,
  kicker,
  text,
  footNote,
  segments,
  voiceoverFile,
}) => {
  let cursor = 0;
  const placed = segments.map((segment, index) => {
    const from = cursor;
    cursor += segment.frames;
    return {segment, index, from};
  });
  return (
    <AbsoluteFill style={{backgroundColor: CHAPTER.paper, fontFamily}}>
      {voiceoverFile ? <Audio src={staticFile(voiceoverFile)} /> : null}
      {placed.map(({segment, index, from}) => (
        <Sequence
          key={segment.label}
          from={from}
          durationInFrames={segment.frames}
          name={`Voice ${segment.label}`}
        >
          <SegmentView segment={segment} index={index} total={segments.length} text={text} />
        </Sequence>
      ))}
      <div
        style={{
          position: 'absolute',
          left: LAYOUT.padX,
          top: LAYOUT.padTop,
          fontSize: 26,
          letterSpacing: 4,
          color: CHAPTER.slate,
        }}
      >
        {kicker}
      </div>
      <div
        style={{
          position: 'absolute',
          left: LAYOUT.padX,
          top: LAYOUT.padTop + 44,
          fontSize: 42,
          fontWeight: 600,
          color: CHAPTER.forest,
        }}
      >
        {title}
      </div>
      <div
        style={{
          position: 'absolute',
          left: LAYOUT.padX,
          bottom: LAYOUT.padBottom,
          fontSize: 28,
          color: CHAPTER.slate,
        }}
      >
        {footNote}
      </div>
      <Logo size={72} style={{position: 'absolute', right: LAYOUT.padX, bottom: LAYOUT.padBottom}} />
    </AbsoluteFill>
  );
};
