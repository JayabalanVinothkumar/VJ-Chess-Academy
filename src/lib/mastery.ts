// Per-variation mastery, SM-2 recall cards and the chosen repertoire.
import { useStored, load, save } from './storage';
import { newCard, sm2, type SRCard } from './rating';

export interface VarProgress { viewed: boolean; practiceBest: number; testBest: number; card: SRCard }
export interface Repertoire { white: [string, string]; vsE4: [string, string]; vsD4: [string, string]; style: string }
interface MasteryState { vars: Record<string, VarProgress>; repertoire: Repertoire | null; studied: string[] }
const KEY = 'mastery';
const EMPTY: MasteryState = { vars: {}, repertoire: null, studied: [] };

export const useMastery = () => useStored<MasteryState>(KEY, EMPTY)[0];
const get = () => load<MasteryState>(KEY, EMPTY);
const vkey = (o: string, v: string) => `${o}/${v}`;
const blank = (): VarProgress => ({ viewed: false, practiceBest: 0, testBest: 0, card: newCard() });

function update(o: string, v: string, f: (p: VarProgress) => VarProgress) {
  const s = get();
  const k = vkey(o, v);
  save(KEY, { ...s, vars: { ...s.vars, [k]: f(s.vars[k] ?? blank()) }, studied: s.studied.includes(o) ? s.studied : [...s.studied, o] });
}
export const markViewed = (o: string, v: string) => update(o, v, (p) => ({ ...p, viewed: true }));
export const recordPractice = (o: string, v: string, score: number) => update(o, v, (p) => ({ ...p, practiceBest: Math.max(p.practiceBest, score) }));
export const recordTest = (o: string, v: string, score: number) => update(o, v, (p) => ({ ...p, testBest: Math.max(p.testBest, score) }));
export const recordRecall = (o: string, v: string, q: number) => update(o, v, (p) => ({ ...p, card: sm2(p.card, q) }));
export const setRepertoire = (r: Repertoire) => save(KEY, { ...get(), repertoire: r });

export function masteryPct(p?: VarProgress) {
  if (!p) return 0;
  const pct = (p.viewed ? 10 : 0) + p.practiceBest * 30 + (p.testBest / 10) * 30 + (Math.min(p.card.streak, 3) / 3) * 30;
  return Math.round(p.card.learned ? Math.max(70, pct) : pct);
}
export const progressOf = (s: MasteryState, o: string, v: string) => s.vars[vkey(o, v)];
export const dueCards = (s: MasteryState) => Object.entries(s.vars).filter(([, p]) => p.card.reps > 0 || p.card.lastQ != null).filter(([, p]) => p.card.due <= Date.now()).map(([k]) => k.split('/') as [string, string]);
