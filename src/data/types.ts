export type Draw = [number, string, number[], number[]]; // [draw, date, 7 mains, 2 bonus]

export type Prediction = {
  name: string;
  nameJa: string;
  line: number[];
  registered: string;
  lockedBeforeCutoff: boolean;
};

export type MethodRecord = {
  group: string;
  name: string;
  nameJa?: string;
  status: string;
  histogram: number[]; // count of draws with 0..7 main matches
  first: number;
  last: number;
  draws: number;
  mean: number;
};

export type Score = {
  name: string;
  nameJa?: string;
  group: string;
  status: string;
  line: number[];
  matches: number;
  correct: number[];
  bonus: number[];
};

export type Snapshot = {
  schema: 1;
  game: 'loto7';
  publishedAt: string;
  draws: Draw[];
  latestPrizes: (number | null)[] | null;
  /** cutoff is null when the research system has not yet registered the next draw. */
  next: { draw: number; cutoff: string | null; predictions: Prediction[] };
  latestScores: Score[];
  prospective: MethodRecord[];
  /** Locked lines scored by the cloud for draws the research system has not exported yet. */
  cloudScores?: { draw: number; scores: { name: string; nameJa?: string; line: number[]; matches: number }[] }[];
  replay: MethodRecord[];
  studies: { id: string; methods: MethodRecord[] }[];
  reverse: {
    model: string;
    stages: number[];
    fairStages: Record<string, number>;
    /** [draw, trained through, lab order, random-control order ([] when not recorded)] */
    draws: [number, number, number[], number[]][];
    /** null until the research system ranks the next draw. */
    upcoming: { draw: number; date?: string; through: number; order: number[] } | null;
  };
  /** Jackpot money rolled over into this draw, read by the cloud from the result page. */
  pool?: { draw: number; carryover: number } | null;
  /** Draws added by the cloud after both public sources agreed. */
  cloudResults?: { draw: number; checkedAt: string; sources: string[] }[];
};
