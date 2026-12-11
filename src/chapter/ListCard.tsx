import React from 'react';
import {useVideoConfig} from 'remotion';
import {Frame, kickerFor} from './Frame';
import {CHAPTER} from './theme';
import {spread, useEnter} from './anim';
import {ChapterContent, ListScene} from './types';

const Row: React.FC<{num: string; text: string; delay: number}> = ({num, text, delay}) => {
  const enter = useEnter(delay, 16);
  return (
    <div style={{...enter, display: 'flex', alignItems: 'baseline', gap: 26, marginBottom: 16}}>
      <div style={{fontSize: 40, fontWeight: 700, color: CHAPTER.amber, minWidth: 76}}>{num}</div>
      <div style={{fontSize: 40, fontWeight: 500, color: CHAPTER.forest, lineHeight: 1.25}}>{text}</div>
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
  | {kind: 'row'; num: string; text: string};

// A list card: numbered targets or measures, grouped, revealed one line at a
// time across the scene, with the source at the foot.
export const ListCard: React.FC<{chapter: ChapterContent; scene: ListScene}> = ({
  chapter,
  scene,
}) => {
  const {durationInFrames} = useVideoConfig();
  const lines: Line[] = [];
  scene.groups.forEach((group, gi) => {
    lines.push({kind: 'label', label: group.label, first: gi === 0});
    group.items.forEach((item) => lines.push({kind: 'row', num: item.num, text: item.text}));
  });
  const beats = spread(durationInFrames, lines.length, 14, Math.round(durationInFrames * 0.3));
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
          return <Row key={`r-${i}`} num={line.num} text={line.text} delay={delay} />;
        })}
      </div>
    </Frame>
  );
};
