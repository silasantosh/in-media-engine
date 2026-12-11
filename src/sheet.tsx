// Contact sheet for a rendered chapter: one still from each scene, laid out in
// a grid. Built with Remotion's own still renderer because the ffmpeg that
// Remotion ships has a cut-down filter set with no stacking filter in it.
import React from 'react';
import {AbsoluteFill, Composition, Img, registerRoot, staticFile} from 'remotion';

export type SheetProps = {title: string; cells: string[]};

const Sheet: React.FC<SheetProps> = ({title, cells}) => {
  const cols = cells.length > 6 ? 3 : 2;
  const rows = Math.max(1, Math.ceil(cells.length / cols));
  return (
    <AbsoluteFill style={{backgroundColor: '#FAFCFA', fontFamily: 'system-ui, sans-serif'}}>
      <AbsoluteFill style={{display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)`}}>
        {cells.map((cell, i) => (
          <div key={cell} style={{position: 'relative', overflow: 'hidden', border: '1px solid #D5E3EA', background: '#FFFFFF'}}>
            <Img src={staticFile(cell)} style={{width: '100%', height: '100%', objectFit: 'contain'}} />
            <div style={{position: 'absolute', left: 10, top: 10, background: 'rgba(18,49,63,0.85)', color: '#FFFFFF', fontSize: 26, fontWeight: 700, padding: '4px 12px', borderRadius: 8}}>
              {i + 1}
            </div>
          </div>
        ))}
      </AbsoluteFill>
      <div style={{position: 'absolute', right: 14, bottom: 10, fontSize: 20, color: '#5b7684'}}>{title}</div>
    </AbsoluteFill>
  );
};

const Root: React.FC = () => (
  <Composition
    id="Sheet"
    component={Sheet}
    durationInFrames={1}
    fps={30}
    width={1920}
    height={1080}
    defaultProps={{title: '', cells: [] as string[]}}
  />
);

registerRoot(Root);
