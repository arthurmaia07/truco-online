import { io } from 'socket.io-client';
import type { Socket } from 'socket.io-client';
import type { ClientEvents, ServerEvents, Session } from '../../shared/protocol.js';

export const socket: Socket<ServerEvents, ClientEvents> = io(
  import.meta.env.VITE_SERVER_URL || 'http://localhost:3001',
);
const storageKey = 'truco-session';

export function readSession(): Session | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null');
    return value && typeof value.code === 'string' && typeof value.token === 'string' ? value : null;
  } catch {
    return null;
  }
}

export function saveSession(session: Session | null) {
  if (session) sessionStorage.setItem(storageKey, JSON.stringify(session));
  else sessionStorage.removeItem(storageKey);
}
