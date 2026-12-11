// Manifest types for chapter videos.
// One entry in content/chapters.json is one chapter: a title scene over its own
// picture, then a few data cards, then a close. Each scene carries its own
// narration text (read by the narration step) and a fallback length in seconds
// used until the narration timings exist.

export type ListItem = {num?: string; text: string; tone?: 'amber' | 'forest'};
export type ListGroup = {label?: string; items: ListItem[]};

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
  // A line at the foot of the opening frame: the sources behind the chapter, or
  // the disclosure that a story figure is an illustration and not a case study.
  source?: string;
  narration?: string;
  // Silence after this scene, in seconds. Overrides the chapter default, so a
  // turn in the story can breathe and a payoff line is not rushed.
  gap?: number;
};

export type CloseScene = {
  type: 'close';
  seconds: number;
  heading: string;
  gap?: number;
  // One short credit line under the course line, for a licensed picture or a
  // data source that has to be named. Kept to a single line so it never crowds
  // the mark.
  credit?: string;
  narration?: string;
};

export type ListScene = {
  type: 'list';
  seconds: number;
  heading: string;
  gap?: number;
  groups: ListGroup[];
  source: string;
  narration?: string;
  // Optional two-column rows: a wider left label and an emphasis tone for the
  // right-hand figure. Defaults suit the numbered-target list.
  labelWidth?: number;
  labelTone?: 'amber' | 'forest';
  textTone?: 'forest' | 'amber';
};

export type DialsScene = {
  type: 'dials';
  seconds: number;
  heading: string;
  gap?: number;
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
  gap?: number;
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
  // Where the narration comes from: 'sarvam' (the engine voice, the default) or
  // 'recording' (the author's own read, cut by scripts/chapter-audio.mjs).
  voice?: 'sarvam' | 'recording';
  // The chapter's own picture under public/. Optional so the manifest stays
  // valid before the licensed photographs land; without it the opening falls
  // back to the brand mint field.
  picture?: string;
  scenes: Scene[];
};
