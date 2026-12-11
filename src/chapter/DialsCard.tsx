import React from 'react';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {Frame, kickerFor} from './Frame';
import {CHAPTER} from './theme';
import {countUp, parseFigure, useEnter} from './anim';
import {ChapterContent, Dial, DialsScene} from './types';

const R = 198;
const STROKE = 26;
const CX = 270;
const CY = 248;
const ARC = `M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY}`;
const ARC_LENGTH = Math.PI * R;
const COL = 540;

const accentOf = (dial: Dial) => (dial.accent === 'amber' ? CHAPTER.amber : CHAPTER.green);

const Arc: React.FC<{dial: Dial; delay: number; fillFrames: number}> = ({
  dial,
  delay,
  fillFrames,
}) => {
  const frame = useCurrentFrame();
  const fraction = Math.min(1, Math.max(0, dial.value / dial.max));
  const sweep = interpolate(frame - delay, [0, fillFrames], [0, fraction], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const figure = parseFigure(dial.display);
  const shown = figure
    ? `${countUp(frame, delay + 4, figure.value, figure.decimals, fillFrames)}${figure.suffix}`
    : dial.display;
  return (
    <div style={{position: 'relative', width: COL, height: 274}}>
      <svg width={COL} height={274} viewBox="0 0 540 274">
        <path
          d={ARC}
          fill="none"
          stroke={CHAPTER.borderMint}
          strokeWidth={STROKE}
          strokeLinecap="butt"
        />
        <path
          d={ARC}
          fill="none"
          stroke={accentOf(dial)}
          strokeWidth={STROKE}
          strokeLinecap="butt"
          strokeDasharray={`${ARC_LENGTH} ${ARC_LENGTH}`}
          strokeDashoffset={ARC_LENGTH * (1 - sweep)}
        />
        <text x={CX - R - 20} y={CY + 8} fill={CHAPTER.slate} fontSize={20} textAnchor="end">
          0
        </text>
        <text x={CX + R + 20} y={CY + 8} fill={CHAPTER.slate} fontSize={20} textAnchor="start">
          {dial.max}
        </text>
      </svg>
      <div
        style={{
          position: 'absolute',
          top: 132,
          left: 0,
          right: 0,
          textAlign: 'center',
          fontSize: 74,
          fontWeight: 700,
          color: CHAPTER.forest,
          lineHeight: 1,
        }}
      >
        {shown}
      </div>
    </div>
  );
};

// Two measures side by side: same country, same year, different question.
export const DialsCard: React.FC<{chapter: ChapterContent; scene: DialsScene}> = ({
  chapter,
  scene,
}) => {
  const {durationInFrames} = useVideoConfig();
  const fillFrames = Math.max(30, Math.round(durationInFrames * 0.3));
  const starts = scene.dials.map((_, i) => 10 + i * Math.round(durationInFrames * 0.12));
  const unitIn = useEnter(Math.round(durationInFrames * 0.34), 10);
  const noteIn = useEnter(Math.round(durationInFrames * 0.46), 12);
  const labelIn = useEnter(Math.round(durationInFrames * 0.58), 12);
  const captionIn = useEnter(Math.round(durationInFrames * 0.66), 12);
  return (
    <Frame kicker={kickerFor(chapter)} heading={scene.heading} source={scene.source}>
      <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
        <div style={{display: 'flex', gap: 90, justifyContent: 'center'}}>
          {scene.dials.map((dial, i) => (
            <Arc key={dial.label} dial={dial} delay={starts[i]} fillFrames={fillFrames} />
          ))}
        </div>
        <div style={{...unitIn, display: 'flex', gap: 90, marginTop: 2}}>
          {scene.dials.map((dial) => (
            <div
              key={dial.label}
              style={{width: COL, textAlign: 'center', fontSize: 26, color: CHAPTER.slate}}
            >
              {scene.unit}
            </div>
          ))}
        </div>
        {scene.note ? (
          <div
            style={{
              ...noteIn,
              fontSize: 30,
              fontStyle: 'italic',
              color: CHAPTER.slate,
              marginTop: 26,
              textAlign: 'center',
            }}
          >
            {scene.note}
          </div>
        ) : null}
        <div style={{...labelIn, display: 'flex', gap: 90, marginTop: 34}}>
          {scene.dials.map((dial) => (
            <div
              key={dial.label}
              style={{
                width: COL,
                textAlign: 'center',
                fontSize: 34,
                fontWeight: 700,
                color: accentOf(dial),
              }}
            >
              {dial.label}
            </div>
          ))}
        </div>
        <div style={{...captionIn, display: 'flex', gap: 90, marginTop: 8}}>
          {scene.dials.map((dial) => (
            <div
              key={dial.label}
              style={{width: COL, textAlign: 'center', fontSize: 26, color: CHAPTER.forest}}
            >
              {dial.caption}
            </div>
          ))}
        </div>
      </div>
    </Frame>
  );
};
