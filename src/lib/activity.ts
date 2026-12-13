// Daily activity log that drives the daily plan, streak and achievements.
import { load, save, todayKey, useStored } from './storage';

export interface DayLog { drills: number; reviews: number; endgame: number }
type Log = Record<string, DayLog>;
const KEY = 'activity';

export function logActivity(kind: keyof DayLog) {
  const log = load<Log>(KEY, {});
  const d = todayKey();
  const cur = log[d] ?? { drills: 0, reviews: 0, endgame: 0 };
  save(KEY, { ...log, [d]: { ...cur, [kind]: cur[kind] + 1 } });
}
export const useActivity = () => useStored<Log>(KEY, {});

/** Consecutive days (ending today or yesterday) with any training activity. */
export function streakDays(log: Log, puzzleDaily: Record<string, number>) {
  const active = (d: string) => (puzzleDaily[d] ?? 0) > 0 || !!log[d] && (log[d].drills + log[d].reviews + log[d].endgame) > 0;
  let n = 0;
  const day = new Date();
  if (!active(todayKey())) day.setDate(day.getDate() - 1);
  while (active(day.toISOString().slice(0, 10))) { n++; day.setDate(day.getDate() - 1); }
  return n;
}

export function lastNDays(n: number) {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (n - 1 - i));
    return d.toISOString().slice(0, 10);
  });
}
