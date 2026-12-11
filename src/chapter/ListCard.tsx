import React from 'react';
import {useVideoConfig} from 'remotion';
import {Frame, kickerFor} from './Frame';
import {CHAPTER} from './theme';
import {spread, useEnter} from './anim';
import {ChapterContent, ListScene} from './types';

const Row: React.FC<{
  num?: string;
  text: string;
  tone?: 'amber' | 'forest';
  delay: number;
  labelWidth: number;
  labelTone: 'amber' | 'forest';
  textTone: 'forest' | 'amber';
  roomy: boolean;
  divider: boolean;
}> = ({num, text, tone, delay, labelWidth, labelTone, textTone, roomy, divider}) => {
  const enter = useEnter(delay, 16);
  const wide = labelWidth > 200;
  const size = roomy ? 52 : 40;
  return (
    <div
      style={{
        ...enter,
        display: 'flex',
        alignItems: 'baseline',
        gap: 30,
        width: '100%',
        marginBottom: roomy ? 30 : 16,
        paddingBottom: roomy && divider ? 22 : 0,
        borderBottom: roomy && divider ? `1px solid ${CHAPTER.borderMint}` : undefined,
      }}
    >
      {num ? (
        <div
          style={{
            fontSize: wide ? (roomy ? 46 : 34) : roomy ? 44 : 40,
            fontWeight: 700,
            color: (tone ?? labelTone) === 'amber' ? CHAPTER.amber : CHAPTER.forest,
            minWidth: labelWidth,
            textAlign: wide ? 'right' : 'left',
            lineHeight: 1.2,
          }}
        >
          {num}
        </div>
      ) : null}
      <div
        style={{
          fontSize: size,
          fontWeight: 500,
          color: (tone ?? textTone) === 'amber' ? CHAPTER.amber : CHAPTER.forest,
          lineHeight: 1.25,
        }}
      >
        {text}
      </div>
    </div>
  );
};

const GroupLabel: React.FC<{label: string; delay: number; first: boolean}> = ({
  label,
  delay,
  first,
}) => {
  const enter = useEnter(delay, 12);
  return (
    <div
      style={{
        ...enter,
        fontSize: 22,
        fontWeight: 700,
        letterSpacing: 3.2,
        color: CHAPTER.amber,
        marginTop: first ? 0 : 30,
        marginBottom: 12,
      }}
    >
      {label}
    </div>
  );
};

type Line =
  | {kind: 'label'; label: string; first: boolean}
  | {kind: 'row'; num?: string; text: string; tone?: 'amber' | 'forest'};

// A list card: numbered targets, plain bullet lines, or two-column rows,
// revealed one line at a time across the scene, with the source at the foot.
export const ListCard: React.FC<{chapter: ChapterContent; scene: ListScene}> = ({
  chapter,
  scene,
}) => {
  const {durationInFrames} = useVideoConfig();
  const labelWidth = scene.labelWidth ?? 76;
  const labelTone = scene.labelTone ?? 'amber';
  const textTone = scene.textTone ?? 'forest';
  const lines: Line[] = [];
  scene.groups.forEach((group, gi) => {
    if (group.label) lines.push({kind: 'label', label: group.label, first: gi === 0});
    group.items.forEach((item) =>
      lines.push({kind: 'row', num: item.num, text: item.text, tone: item.tone}),
    );
  });
  const beats = spread(durationInFrames, lines.length, 14, Math.round(durationInFrames * 0.3));
  // A card carrying only a few lines gives each of them more room: bigger type,
  // wider spacing and a hairline between rows, so the card reads as full rather
  // than as three lines floating in white space.
  const roomy = lines.length <= 3;
  return (
    <Frame kicker={kickerFor(chapter)} heading={scene.heading} source={scene.source}>
      <div style={{display: 'flex', flexDirection: 'column'}}>
        {lines.map((line, i) => {
          const delay = beats[i] ?? 14 + i * 5;
          if (line.kind === 'label') {
            return (
              <GroupLabel key={`l-${i}`} label={line.label} delay={delay} first={line.first} />
            );
          }
          return (
            <Row
              key={`r-${i}`}
              num={line.num}
              text={line.text}
              tone={line.tone}
              delay={delay}
              labelWidth={labelWidth}
              labelTone={labelTone}
              textTone={textTone}
              roomy={roomy}
              divider={i < lines.length - 1}
            />
          );
        })}
      </div>
    </Frame>
  );
};
