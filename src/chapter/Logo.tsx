import React from 'react';
import {Img, staticFile} from 'remotion';

// The official Impact Connect mark. It sits on every card, the open and the close.
export const Logo: React.FC<{
  size: number;
  style?: React.CSSProperties;
}> = ({size, style}) => (
  <Img
    src={staticFile('logo.png')}
    style={{width: size, height: size, ...style}}
  />
);
