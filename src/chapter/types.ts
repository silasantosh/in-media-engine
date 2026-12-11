// Manifest types for chapter videos.
// One entry in content/chapters.json is one chapter: a title scene over its own
// picture, then a few data cards. Each scene carries its own narration text
// (read by the narration step) and a fallback length in seconds used until the
// narration timings exist.

export type ListItem = {num: string; text: string};
export type ListGroup = {label: string; items: ListItem[]};

export type Dial = {
  value: number;
  max: number;
  display: string;
  label: string;
  caption: string;
  accent: 'amber' | 'green';
};

export type Bar = {label: string; value: number; tone?: 'amber' | 'green' | 'mint'};
export type Stat = {value: string; label: string; tone?: 'amber' | 'green' | 'mint'};

export type TitleScene = {
  type: 'title';
  seconds: number;
  heading: string;
  narration?: string;
};

export type CloseScene = {
  type: 'close';
  seconds: number;
  heading: string;
  narration?: string;
};

export type ListScene = {
  type: 'list';
  seconds: number;
  heading: string;
  groups: ListGroup[];
  source: string;
  narration?: string;
};

export type DialsScene = {
  type: 'dials';
  seconds: number;
  heading: string;
  dials: Dial[];
  unit: string;
  note?: string;
  source: string;
  narration?: string;
};

export type BarsScene = {
  type: 'bars';
  seconds: number;
  heading: string;
  bars: Bar[];
  max: number;
  stats?: Stat[];
  note?: string;
  source: string;
  narration?: string;
};

export type Scene = TitleScene | CloseScene | ListScene | DialsScene | BarsScene;

export type ChapterContent = {
  id: string;
  sdg: number;
  sdgName: string;
  chapter: number;
  course: string;
  title: string;
  picture: string;
  scenes: Scene[];
};
