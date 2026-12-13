// Tiny typed localStorage wrapper with a change-event so React hooks can subscribe.
import { useEffect, useState, useCallback } from 'react';

const PREFIX = 'rg:';
const listeners = new Map<string, Set<() => void>>();

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function save<T>(key: string, value: T) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* quota or private mode – keep running in memory */
  }
  listeners.get(key)?.forEach((fn) => fn());
}

export function remove(key: string) {
  try { localStorage.removeItem(PREFIX + key); } catch { /* ignore */ }
  listeners.get(key)?.forEach((fn) => fn());
}

export function subscribe(key: string, fn: () => void) {
  if (!listeners.has(key)) listeners.set(key, new Set());
  listeners.get(key)!.add(fn);
  return () => { listeners.get(key)!.delete(fn); };
}

/** React state persisted under `key`, shared live across components. */
export function useStored<T>(key: string, fallback: T): [T, (v: T | ((p: T) => T)) => void] {
  const [val, setVal] = useState<T>(() => load(key, fallback));
  useEffect(() => subscribe(key, () => setVal(load(key, fallback))), [key]);
  const set = useCallback(
    (v: T | ((p: T) => T)) => {
      const next = typeof v === 'function' ? (v as (p: T) => T)(load(key, fallback)) : v;
      save(key, next);
    },
    [key]
  );
  return [val, set];
}

export const todayKey = () => new Date().toISOString().slice(0, 10);
