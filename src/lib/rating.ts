// Elo for puzzles and SM-2 spaced repetition for opening recall.

export function expected(user: number, opp: number) {
  return 1 / (1 + Math.pow(10, (opp - user) / 400));
}

/** K=32 normally, 16 for a puzzle the user has seen before (repeated line). */
export function eloUpdate(user: number, puzzle: number, won: boolean, repeated = false) {
  const k = repeated ? 16 : 32;
  return Math.round(user + k * ((won ? 1 : 0) - expected(user, puzzle)));
}

/** Target puzzle rating: around the user's rating, nudged up toward the goal. */
export function targetRating(user: number, goal = 1500) {
  const push = user < goal ? Math.min(40, (goal - user) * 0.1) : 0;
  return Math.round(user + push);
}

export interface SRCard { ef: number; interval: number; reps: number; due: number; streak: number; learned: boolean; lastQ?: number }
export const newCard = (): SRCard => ({ ef: 2.5, interval: 0, reps: 0, due: Date.now(), streak: 0, learned: false });

/** SM-2. q = 0..5 (5 perfect). Three correct recalls in a row (q>=4) marks the line learned. */
export function sm2(card: SRCard, q: number, now = Date.now()): SRCard {
  const c = { ...card, lastQ: q };
  if (q < 3) {
    c.reps = 0;
    c.interval = 1;
    c.streak = 0;
  } else {
    c.reps += 1;
    c.interval = c.reps === 1 ? 1 : c.reps === 2 ? 6 : Math.round(c.interval * c.ef);
    c.streak = q >= 4 ? c.streak + 1 : 0;
  }
  c.ef = Math.max(1.3, c.ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
  // a missed card comes back in 10 minutes inside the same session, otherwise days
  c.due = now + (q < 3 ? 10 * 60_000 : c.interval * 86_400_000);
  if (c.streak >= 3) c.learned = true;
  return c;
}
