import { DateTime } from 'luxon';
import type { DemoState } from './state';

const KEY = 'bookify.demo';
const today = () => DateTime.now().toISODate();

export function loadState(): DemoState | null {
  const raw = localStorage.getItem(KEY);
  if (!raw) return null;
  const saved = JSON.parse(raw) as { day: string; state: DemoState };
  return saved.day === today() ? saved.state : null;
}

export function saveState(state: DemoState) {
  localStorage.setItem(KEY, JSON.stringify({ day: today(), state }));
}

export function resetDemo() {
  localStorage.removeItem(KEY);
  window.location.reload();
}
