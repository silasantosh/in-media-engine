import React from 'react';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {Frame, kickerFor} from './Frame';
import {CHAPTER} from './theme';
import {countUp, parseFigure, spread, useEnter} from './anim';
import {Bar, BarsScene, ChapterContent, Stat} from './types';

const toneColour = (tone: Bar['tone'] | Stat['tone']) => {
  if (tone === 'amber') return CHAPTER.amber;
  if (tone === 'green') return CHAPTER.green;
  return CHAPTER.borderMint;
};

const BarRow: React.FC<{bar: Bar; max: number; delay: number; growFrames: number}> = ({
  bar,
  max,
  delay,
  growFrames,
}) => {
  const frame = useCurrentFrame();
  const pct = Math.min(1, Math.max(0, bar.value / max));
  const grow = interpolate(frame - delay, [0, growFrames], [0, pct], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const enter = useEnter(delay, 10);
  const fill = toneColour(bar.tone);
  const shown = pct === 0 ? bar.value : Math.round(bar.value * (grow / pct));
  return (
    <div style={{...enter, display: 'flex', alignItems: 'center', marginBottom: 14}}>
      <div style={{width: 330, textAlign: 'right', paddingRight: 22, fontSize: 26, color: CHAPTER.forest}}>
        {bar.label}
      </div>
      <div style={{flex: 1, display: 'flex', alignItems: 'center'}}>
        <div style={{width: `${grow * 100}%`, height: 26, backgroundColor: fill}} />
        <div style={{flex: 1, height: 26, backgroundColor: 'rgba(18, 59, 46, 0.05)'}} />
        <div
          style={{
            marginLeft: 14,
            fontSize: 26,
            fontWeight: 700,
            color: CHAPTER.forest,
            opacity: grow > 0.02 ? 1 : 0,
            minWidth: 90,
          }}
        >
          {shown}
        </div>
      </div>
    </div>
  );
};

const StatFigure: React.FC<{stat: Stat; delay: number}> = ({stat, delay}) => {
  const frame = useCurrentFrame();
  const figure = parseFigure(stat.value);
  const shown = figure
    ? `${countUp(frame, delay, figure.value, figure.decimals, 26)}${figure.suffix}`
    : stat.value;
  const enter = useEnter(delay, 14);
  return (
    <div style={enter}>
      <div style={{fontSize: 88, fontWeight: 700, color: toneColour(stat.tone), lineHeight: 1}}>{shown}</div>
      <div style={{fontSize: 34, color: CHAPTER.forest, marginTop: 8}}>{stat.label}</div>
    </div>
  );
};

// Ranked bars on a fixed 0..max scale, growing one after another, with up to
// two highlight figures counting up beside them.
export const BarsCard: React.FC<{chapter: ChapterContent; scene: BarsScene}> = ({
  chapter,
  scene,
}) => {
  const {durationInFrames} = useVideoConfig();
  // Bars start early and finish well before the card ends, however few or many
  // there are: a two-bar card should not still be growing at the halfway mark,
  // and a ten-bar card must not run past the scene.
  const beats = spread(durationInFrames, scene.bars.length, 10, Math.round(durationInFrames * 0.55));
  const growFrames = Math.max(18, Math.min(40, Math.round(durationInFrames * 0.16)));
  const axisIn = useEnter(Math.round(durationInFrames * 0.75), 10);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(scene.max * f));
  return (
    <Frame kicker={kickerFor(chapter)} heading={scene.heading} source={scene.source}>
      <div style={{display: 'flex', alignItems: 'flex-start'}}>
        <div style={{flex: 1}}>
          {scene.bars.map((bar, i) => (
            <BarRow key={bar.label} bar={bar} max={scene.max} delay={beats[i] ?? 10} growFrames={growFrames} />
          ))}
          <div style={{...axisIn, display: 'flex', marginLeft: 352, marginRight: 104, marginTop: 6}}>
            <div style={{flex: 1, display: 'flex', justifyContent: 'space-between'}}>
              {ticks.map((t) => (
                <div key={t} style={{fontSize: 20, color: CHAPTER.slate}}>
                  {t}
                </div>
              ))}
            </div>
          </div>
        </div>
        {scene.stats && scene.stats.length > 0 ? (
          <div style={{width: 330, paddingLeft: 40, display: 'flex', flexDirection: 'column', gap: 34}}>
            {scene.stats.map((stat, i) => (
              <StatFigure key={stat.label} stat={stat} delay={Math.round(durationInFrames * (0.45 + i * 0.18))} />
            ))}
            {scene.note ? (
              <div style={{fontSize: 24, color: CHAPTER.slate, marginTop: 10, lineHeight: 1.35}}>{scene.note}</div>
            ) : null}
          </div>
        ) : null}
      </div>
    </Frame>
  );
};
