import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Copy, Link2, LogOut, Volume2, VolumeX } from 'lucide-react';
import { Brand } from './Brand.js';
import { Tutorial } from './Tutorial.js';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/space-grotesk/latin-700.css';
import type { Action, RoomView } from '../../shared/protocol.js';
import { unlockAudio } from './audio.js';
import { Waiting, Welcome } from './Lobby.js';
import { PrivateChat } from './PrivateChat.js';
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
  const tutorial = useLocation().hash === '#como-jogar';
  const { room: playerRoom, spectating, online, restoring, error, busy, enter, watch, act, privateMessages, sendPrivate } = useRoom();
  const room = playerRoom ?? spectating;
  const [muted, setMuted] = useState(() => localStorage.getItem('truco-muted') === 'true');
  const [copyStatus, setCopyStatus] = useState('');

  useEffect(() => {
    if (room && !tutorial && room.code !== code) navigate('/sala/' + room.code, { replace: true });
  }, [room, code, navigate, tutorial]);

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
        {room ? <Brand /> :
          <Link to="/" aria-label="Início"><Brand /></Link>}
        <div className="top-controls">
          <span className="network"><i className={online ? 'connected' : ''} />{online ? 'Conectado' : 'Reconectando…'}</span>
          <button aria-pressed={muted} onClick={() => {
            localStorage.setItem('truco-muted', String(!muted));
            setMuted(!muted);
          }} aria-label={muted ? 'Ativar som' : 'Silenciar som'}>{muted ? <VolumeX size={19} /> : <Volume2 size={19} />}</button>
        </div>
      </div>
    </header>
    {error && <p className="notice shell" role="alert">{error}</p>}
    {tutorial ? <Tutorial /> : room ? <main className="shell room">
      <div className="room-bar">
        <span>Sala <strong>{room.code}</strong>{spectating && <small className="ml-2">Modo espectador</small>}</span>
        <div>
          <button onClick={() => void copy(room.code, 'Código')}><Copy size={16} /> Copiar código</button>
          <button onClick={() => void copy(new URL('/sala/' + room.code, location.origin).href, 'Link')}><Link2 size={17} /> Copiar link</button>
          <button disabled={disabled} onClick={() => {
            if (spectating || !room.table || window.confirm('Sair agora encerra a partida. Deseja sair?')) {
              act({ type: 'leave' }, () => {
                setCopyStatus('');
                navigate('/');
              });
            }
          }}><LogOut size={17} /> Sair</button>
        </div>
      </div>
      {copyStatus && <p className="copy-status" role="status">{copyStatus}</p>}
      <div className={room.table ? "playing-layout" : "room-grid"}>
        {room.table ? <Match room={room} table={room.table} act={act} muted={muted} disabled={disabled} />
          : playerRoom ? <Waiting room={playerRoom} act={act} disabled={disabled} />
            : <section className="panel waiting"><h1>Aguardando a partida</h1>
              <p>{room.players.filter(player => player.online).length} de {room.size} jogadores conectados.</p>
            </section>}
        {!room.table && playerRoom && <Chat room={playerRoom} act={act} disabled={disabled} />}
      </div>
      {room.table && room.table.winner === null && <PrivateChat key={room.code}
        watching={Boolean(spectating)} players={room.players} messages={privateMessages}
        disabled={disabled} send={sendPrivate} />}
    </main> : restoring ? <main className="shell notice" role="status">Recuperando seu lugar na mesa…</main> :
      <Welcome key={code ?? ''} invite={code ?? ''} disabled={disabled || busy} enter={enter} watch={watch} />}
  </div>;
}

function Router() {
  return <BrowserRouter><RoutesForApp /></BrowserRouter>;
}

function RoutesForApp() {
  return <Routes><Route path="/" element={<App />} /><Route path="sala/:code" element={<App />} /><Route path="*" element={<App />} /></Routes>;
}

createRoot(document.getElementById('root')!).render(<Router />);
