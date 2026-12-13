import { useStored } from './storage';

export type BoardTheme = 'wood' | 'green' | 'brown' | 'blue';
export const BOARD_THEMES: Record<BoardTheme, { light: string; dark: string; label: string; texture?: boolean; coordLight?: string; coordDark?: string }> = {
  // Wood: original procedurally generated grain (public/wood-*.jpg); colours are fallbacks.
  wood: { light: '#e3c79c', dark: '#a8754a', label: 'Wood', texture: true, coordLight: '#8a5a33', coordDark: '#f0dcb8' },
  green: { light: '#eeeed2', dark: '#769656', label: 'Green' },
  brown: { light: '#f0d9b5', dark: '#b58863', label: 'Brown' },
  blue: { light: '#dee3e6', dark: '#8ca2ad', label: 'Blue' },
};

export interface AppSettings { boardTheme: BoardTheme; showCoords: boolean; puzzleStart: number; goal: number; engineDepth: number }
export const DEFAULT_SETTINGS: AppSettings = { boardTheme: 'wood', showCoords: true, puzzleStart: 1050, goal: 1500, engineDepth: 12 };
export const useSettings = () => useStored<AppSettings>('settings', DEFAULT_SETTINGS);

export const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
