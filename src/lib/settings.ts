import { useStored } from './storage';

export type BoardTheme = 'wood' | 'green' | 'brown' | 'blue';
export const BOARD_THEMES: Record<BoardTheme, { light: string; dark: string; label: string; texture?: boolean; coordLight?: string; coordDark?: string }> = {
  // Wood: original procedurally generated grain (public/wood-*.jpg); colours are fallbacks.
  wood: { light: '#e3c79c', dark: '#a8754a', label: 'Wood', texture: true, coordLight: '#8a5a33', coordDark: '#f0dcb8' },
  green: { light: '#eeeed2', dark: '#769656', label: 'Green' },
  brown: { light: '#f0d9b5', dark: '#b58863', label: 'Brown' },
  blue: { light: '#dee3e6', dark: '#8ca2ad', label: 'Blue' },
};

export type PieceSet = 'cburnett' | 'carved';
export const PIECE_SETS: Record<PieceSet, string> = { cburnett: 'Classic (cburnett)', carved: 'Carved' };
export interface AppSettings { pieceSet: PieceSet; boardTheme: BoardTheme; showCoords: boolean; puzzleStart: number; goal: number; engineDepth: number }
export const DEFAULT_SETTINGS: AppSettings = { pieceSet: 'cburnett', boardTheme: 'wood', showCoords: true, puzzleStart: 1050, goal: 1500, engineDepth: 12 };
export const useSettings = (): [AppSettings, (v: AppSettings) => void] => {
  const [s, set] = useStored<AppSettings>('settings', DEFAULT_SETTINGS);
  return [{ ...DEFAULT_SETTINGS, ...s }, set]; // fill in settings added after a user's first save
};

export const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
