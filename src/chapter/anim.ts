import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';

// Small entrance for one element: a settle upward with a fade.
// delay is in frames from the start of the scene.
export const useEnter = (delay = 0, distance = 26) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const local = Math.max(0, frame - delay);
  const p = spring({frame: local, fps, config: {damping: 200, stiffness: 90, mass: 0.6}});
  const opacity = interpolate(local, [0, 12], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return {opacity, transform: `translateY(${(1 - p) * distance}px)`};
};

// Spread a number of beats evenly across a scene so something new lands every
// couple of seconds instead of all at once. Returns one delay per beat.
export const spread = (frames: number, count: number, start = 12, tail = 26): number[] => {
  if (count <= 0) return [];
  if (count === 1) return [start];
  const step = Math.max(3, (frames - start - tail) / (count - 1));
  return Array.from({length: count}, (_, i) => Math.round(start + i * step));
};

// Count a figure up from zero. Used for dial values and highlight numbers so
// they move instead of sitting still.
export const countUp = (
  frame: number,
  delay: number,
  target: number,
  decimals = 0,
  duration = 30,
): string => {
  const t = interpolate(frame - delay, [0, duration], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (target * t).toFixed(decimals);
};

// Split "5.25%" into its number, decimals and suffix so it can be animated.
export const parseFigure = (display: string) => {
  const match = display.match(/^([\d.,]+)(.*)$/);
  if (!match) return null;
  const plain = match[1].replace(/,/g, '');
  const decimals = plain.includes('.') ? plain.split('.')[1].length : 0;
  return {value: Number.parseFloat(plain), decimals, suffix: match[2]};
};
