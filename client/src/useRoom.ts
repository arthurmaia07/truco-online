import { useEffect, useState } from 'react';
import type { Action, Reply, RoomView, Session } from '../../shared/protocol.js';
import { readSession, saveSession, socket } from './connection.js';

export function useRoom() {
  const [room, setRoom] = useState<RoomView | null>(null);
  const [online, setOnline] = useState(socket.connected);
  const [restoring, setRestoring] = useState(() => Boolean(readSession()));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onRoom = (view: RoomView) => setRoom(view);
    const onConnect = () => {
      setOnline(true);
      const session = readSession();
      if (!session) return;
      setRestoring(true);
      socket.timeout(5000).emit('resume', session, (timeout, reply) => {
        setRestoring(false);
        if (timeout) {
          setError('O servidor demorou a responder. Atualize a página para tentar novamente.');
        } else if (!reply.ok) {
          saveSession(null);
          setRoom(null);
          setError(reply.error);
        }
      });
    };
    const onDisconnect = () => setOnline(false);
    socket.on('room', onRoom).on('connect', onConnect).on('disconnect', onDisconnect);
    if (socket.connected) onConnect();
    return () => {
      socket.off('room', onRoom).off('connect', onConnect).off('disconnect', onDisconnect);
    };
  }, []);

  function enter(name: string, choice: { code: string } | { size: 2 | 4 }) {
    if (!socket.connected || busy) return;
    setBusy(true);
    setError('');
    const done = (timeout: Error | null, reply: Reply<Session>) => {
      setBusy(false);
      if (timeout) setError('O servidor demorou a responder.');
      else if (!reply.ok) setError(reply.error);
      else saveSession(reply.data);
    };
    if ('code' in choice) socket.timeout(5000).emit('join', { name, code: choice.code }, done);
    else socket.timeout(5000).emit('create', { name, size: choice.size }, done);
  }

  function act(action: Action, done?: () => void) {
    if (!socket.connected || restoring) return;
    setError('');
    socket.timeout(5000).emit('action', action, (timeout, reply) => {
      if (timeout) setError('O servidor demorou a responder.');
      else if (!reply.ok) setError(reply.error);
      else {
        if (action.type === 'leave') {
          saveSession(null);
          setRoom(null);
        }
        done?.();
      }
    });
  }

  return { room, online, restoring, error, busy, enter, act };
}
