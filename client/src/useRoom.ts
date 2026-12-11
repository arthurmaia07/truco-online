import { useEffect, useState } from 'react';
import type { Action, PrivateMessage, PrivateMessageInput, Reply, RoomView, Session, SpectatorView } from '../../shared/protocol.js';
import { readSession, saveSession, socket } from './connection.js';

const watchKey = 'truco-spectator-room';

export function useRoom() {
  const [room, setRoom] = useState<RoomView | null>(null);
  const [spectating, setSpectating] = useState<SpectatorView | null>(null);
  const [online, setOnline] = useState(socket.connected);
  const [restoring, setRestoring] = useState(() => Boolean(readSession() || sessionStorage.getItem(watchKey)));
  const [error, setError] = useState('');
  const [privateMessages, setPrivateMessages] = useState<PrivateMessage[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onRoom = (view: RoomView) => {
      setRoom(view);
      if (!view.table || view.table.winner !== null) setPrivateMessages([]);
    };
    const onPrivateMessage = (message: PrivateMessage) => setPrivateMessages(previous => [...previous, message].slice(-120));
    const onSpectating = (view: SpectatorView) => {
      sessionStorage.setItem(watchKey, view.code);
      setSpectating(view);
      if (!view.table || view.table.winner !== null) setPrivateMessages([]);
    };
    const onSpectatorClosed = () => {
      sessionStorage.removeItem(watchKey);
      setSpectating(null);
      setPrivateMessages([]);
      setError('A sala que você estava assistindo foi encerrada.');
    };
    const onConnect = () => {
      setOnline(true);
      const session = readSession();
      if (!session) {
        const code = sessionStorage.getItem(watchKey);
        if (!code) return;
        setRestoring(true);
        socket.timeout(5000).emit('watch', { code }, (timeout, reply) => {
          setRestoring(false);
          if (timeout) setError('O servidor demorou a responder. Atualize a página para tentar novamente.');
          else if (!reply.ok) {
            sessionStorage.removeItem(watchKey);
            setSpectating(null);
            setError(reply.error);
          }
        });
        return;
      }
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
    socket.on('privateMessage', onPrivateMessage);
    socket.on('spectating', onSpectating).on('spectatorClosed', onSpectatorClosed).on('room', onRoom).on('connect', onConnect).on('disconnect', onDisconnect);
    if (socket.connected) onConnect();
    return () => {
      socket.off('privateMessage', onPrivateMessage);
      socket.off('spectating', onSpectating).off('spectatorClosed', onSpectatorClosed).off('room', onRoom).off('connect', onConnect).off('disconnect', onDisconnect);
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

  function watch(code: string) {
    if (!socket.connected || busy) return;
    setBusy(true);
    setError('');
    socket.timeout(5000).emit('watch', { code }, (timeout, reply) => {
      setBusy(false);
      if (timeout) setError('O servidor demorou a responder.');
      else if (!reply.ok) setError(reply.error);
    });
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
          sessionStorage.removeItem(watchKey);
          setRoom(null);
          setSpectating(null);
          setPrivateMessages([]);
        }
        done?.();
      }
    });
  }

  async function sendPrivate(input: PrivateMessageInput) {
    if (!socket.connected || restoring) throw new Error('Aguarde a reconexão.');
    const reply = await socket.timeout(5000).emitWithAck('privateMessage', input);
    if (!reply.ok) throw new Error(reply.error);
  }

  return { room, spectating, online, restoring, error, busy, enter, watch, act, privateMessages, sendPrivate };
}
