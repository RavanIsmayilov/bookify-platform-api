import { useSyncExternalStore } from 'react';
import type { Tokens } from './types';

const KEY = 'bookify.session';
const listeners = new Set<() => void>();

function read(): Tokens | null {
  const raw = localStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as Tokens) : null;
}

let current = read();

export const session = {
  get: () => current,
  set(tokens: Tokens | null) {
    current = tokens;
    if (tokens) localStorage.setItem(KEY, JSON.stringify(tokens));
    else localStorage.removeItem(KEY);
    for (const listener of listeners) listener();
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

export function useSession() {
  return useSyncExternalStore(session.subscribe, session.get);
}
