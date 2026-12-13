// Typed shape of the Openings Academy library.
// Moves are authored as "SAN|comment|arrows" strings; arrows are space-separated
// square pairs like "g1f3 f1c4" (prefix "r:" for a red threat arrow).

export type Side = 'w' | 'b';
export type Difficulty = 'Beginner' | 'Intermediate' | 'Advanced';
export type Group = 'white' | 'vsE4' | 'vsD4' | 'gambit';

export interface Branch {
  name: string;
  /** Ply index (0-based) in the main line where this branch replaces the main move. */
  at: number;
  moves: string[];
  /** Relative popularity used by Practice mode (main line defaults to 60). */
  weight?: number;
}

export interface Trap {
  name: string;
  /** SAN moves from the start position that reach the trap. */
  setup: string;
  /** Solver's moves interleaved with the opponent's forced replies. */
  solution: string;
  explain: string;
}

export interface Variation {
  id: string;
  name: string;
  eco: string;
  side: Side;
  difficulty: Difficulty;
  eloFit: string;
  idea: string;
  plans: { white: string; black: string };
  structure: string;
  keySquares: string[];
  line: string[];
  branches: Branch[];
  traps: Trap[];
  gambit?: boolean;
  mainWeight?: number;
}

export interface ModelGame {
  id: string;
  white: string;
  black: string;
  event: string;
  year: number | string;
  result: string;
  moves: string;
  /** Ply number (1-based) → annotation. */
  notes: Record<number, string>;
  illustrative?: boolean;
}

export interface Opening {
  id: string;
  name: string;
  eco: string;
  side: Side;
  group: Group;
  summary: string;
  /** Puzzle opening tag used to pull extra tactics from the puzzle pool. */
  puzzleTag?: string;
  variations: Variation[];
  modelGames: ModelGame[];
}

export interface ParsedMove { san: string; comment?: string; arrows: { from: string; to: string; color: string }[] }

export function parseMove(s: string): ParsedMove {
  const [san, comment, arrows] = s.split('|');
  return {
    san: san.trim(),
    comment: comment?.trim() || undefined,
    arrows: (arrows ?? '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((a) => {
        const red = a.startsWith('r:');
        const sq = red ? a.slice(2) : a;
        return { from: sq.slice(0, 2), to: sq.slice(2, 4), color: red ? 'red' : 'green' };
      }),
  };
}
