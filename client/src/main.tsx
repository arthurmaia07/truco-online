import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import type { Action, RoomView } from '../../shared/protocol.js';
import { unlockAudio } from './audio.js';
import { Waiting, Welcome } from './Lobby.js';
import { Match } from './Match.js';
import { useRoom } from './useRoom.js';
import './style.css';

function Chat({ room, act, disabled }: { room: RoomView; act: (action: Action, done?: () => void) => void; disabled: boolean }) {
  const [message, setMessage] = useState('');
  return <aside className="panel chat">
    <h2>Conversa da mesa</h2>
    <div className="messages" role="log">
      {room.messages.length === 0 && <p>Ainda sem mensagens.</p>}
      {room.messages.map(item => <p key={item.id}><strong>{item.name}</strong> {item.text}</p>)}
    </div>
    <form onSubmit={event => {
      event.preventDefault();
      if (message.trim()) act({ type: 'chat', text: message }, () => setMessage(current => current === message ? '' : current));
    }}>
      <input aria-label="Mensagem" placeholder="Escreva no chat" value={message} maxLength={250}
        onChange={event => setMessage(event.target.value)} disabled={disabled} />
      <button disabled={disabled || !message.trim()}>Enviar</button>
    </form>
  </aside>;
}

function App() {
  const { code } = useParams();
  const navigate = useNavigate();
  const { room, online, restoring, error, busy, enter, act } = useRoom();
  const [muted, setMuted] = useState(() => localStorage.getItem('truco-muted') === 'true');
  const [copyStatus, setCopyStatus] = useState('');

  useEffect(() => {
    if (room && room.code !== code) navigate('/sala/' + room.code, { replace: true });
  }, [room, code, navigate]);

  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopyStatus(label + ' copiado.');
    } catch {
      setCopyStatus('Copie manualmente: ' + value);
    }
  }

  const disabled = !online || restoring;
  return <div onPointerDown={unlockAudio} onKeyDown={unlockAudio}>
    <header className="topbar">
      <div className="shell flex items-center justify-between gap-3">
        {room ? <span className="brand"><i>♣</i> Truco com Amigos</span> :
          <Link className="brand" to="/"><i>♣</i> Truco com Amigos</Link>}
        <div className="top-controls">
          <span className="network"><i className={online ? 'connected' : ''} />{online ? 'Conectado' : 'Reconectando…'}</span>
          <button aria-pressed={muted} onClick={() => {
            localStorage.setItem('truco-muted', String(!muted));
            setMuted(!muted);
          }}>{muted ? 'Ativar som' : 'Silenciar'}</button>
        </div>
      </div>
    </header>
    {error && <p className="notice shell" role="alert">{error}</p>}
    {room ? <main className="shell room">
      <div className="room-bar">
        <span>Sala <strong>{room.code}</strong></span>
        <div>
          <button onClick={() => void copy(room.code, 'Código')}>Copiar código</button>
          <button onClick={() => void copy(new URL('/sala/' + room.code, location.origin).href, 'Link')}>Copiar link</button>
          <button disabled={disabled} onClick={() => {
            if (!room.table || window.confirm('Sair agora encerra a partida. Deseja sair?')) {
              act({ type: 'leave' }, () => {
                setCopyStatus('');
                navigate('/');
              });
            }
          }}>Sair</button>
        </div>
      </div>
      {copyStatus && <p className="copy-status" role="status">{copyStatus}</p>}
      <div className="room-grid">
        {room.table ? <Match key={room.table.number} room={room} table={room.table} act={act} muted={muted} disabled={disabled} />
          : <Waiting room={room} act={act} disabled={disabled} />}
        <Chat room={room} act={act} disabled={disabled} />
      </div>
    </main> : restoring ? <main className="shell notice" role="status">Recuperando seu lugar na mesa…</main> :
      <Welcome key={code ?? ''} invite={code ?? ''} disabled={disabled || busy} enter={enter} />}
  </div>;
}

function Router() {
  return <BrowserRouter><RoutesForApp /></BrowserRouter>;
}

function RoutesForApp() {
  return <Routes><Route path="/" element={<App />} /><Route path="sala/:code" element={<App />} /><Route path="*" element={<App />} /></Routes>;
}

createRoot(document.getElementById('root')!).render(<Router />);
