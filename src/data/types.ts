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
  next: { draw: number; cutoff: string; predictions: Prediction[] };
  latestScores: Score[];
  prospective: MethodRecord[];
  replay: MethodRecord[];
  studies: { id: string; methods: MethodRecord[] }[];
  reverse: {
    model: string;
    stages: number[];
    fairStages: Record<string, number>;
    draws: [number, number, number[], number[]][]; // [draw, trained through, lab order, fair order]
    upcoming: { draw: number; date: string; through: number; order: number[] };
  };
};
