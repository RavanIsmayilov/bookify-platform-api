import { setTransport } from '@/api/http';
import { session } from '@/api/session';
import { createSeed } from './seed';
import { handleRequest } from './server';
import { loadState, saveState } from './storage';

const SIGNED_OUT = 'bookify.demo.signed-out';

export function startDemo() {
  const readState = () => {
    const saved = loadState();
    if (saved) return saved;
    const seed = createSeed();
    saveState(seed);
    return seed;
  };
  readState();

  if (!session.get() && !sessionStorage.getItem(SIGNED_OUT)) {
    session.set({ accessToken: 'demo', refreshToken: 'demo' });
  }
  session.subscribe(() => {
    if (!session.get()) sessionStorage.setItem(SIGNED_OUT, 'yes');
  });

  setTransport(async (url, init) => {
    const state = readState();
    const response = handleRequest(state, url, init);
    if (init.method !== 'GET' && response.ok) saveState(state);
    return response;
  });
}
