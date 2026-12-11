import { BookOpen, Eye, TriangleAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Brand } from './Brand.js';
import { useState } from 'react';
import type { Action, RoomView } from '../../shared/protocol.js';
import { teamOf } from '../../shared/protocol.js';
import { PlayingCard } from './Cards.js';

type Enter = (name: string, choice: { code: string } | { size: 2 | 4 }) => void;

export function Welcome({ invite, disabled, enter, watch }: { invite: string; disabled: boolean; enter: Enter; watch: (code: string) => void }) {
  const [mode, setMode] = useState<'create' | 'join'>(invite ? 'join' : 'create');
  const [name, setName] = useState('');
  const [code, setCode] = useState(invite);
  const [size, setSize] = useState<2 | 4>(4);
  return <main className="welcome shell">
    <section className="hero">
      <Brand hero />
      <p>Truco Paulista online. Chame a turma e abra uma mesa.</p>
      <div className="hero-art" aria-hidden="true">
        <div className="hero-cards">
          <PlayingCard card={{ rank: 'A', suit: '♥' }} />
          <PlayingCard card={{ rank: '3', suit: '♠' }} />
          <PlayingCard card={{ rank: '4', suit: '♣' }} />
        </div>
      </div>
      <p className="lara-note"><TriangleAlert size={17} aria-hidden="true" /> Vai jogar com a Lara? Cuidado!</p>
    </section>
    <section className="entry panel">
      <div className="segmented" aria-label="Acesso à mesa">
        <button className={mode === 'create' ? 'chosen' : ''} onClick={() => setMode('create')}>Criar sala</button>
        <button className={mode === 'join' ? 'chosen' : ''} onClick={() => setMode('join')}>Entrar com código</button>
      </div>
      <h2>{mode === 'create' ? 'Abra sua mesa' : 'Encontre sua mesa'}</h2>
      <form onSubmit={event => {
        event.preventDefault();
        enter(name, mode === 'create' ? { size } : { code });
      }}>
        <label htmlFor="nickname">Seu apelido</label>
        <input id="nickname" autoComplete="nickname" required maxLength={24} value={name}
          onChange={event => setName(event.target.value)} placeholder="Como a turma te chama?" />
        {mode === 'create' ? <fieldset>
          <legend>Modalidade</legend>
          <div className="mode-grid">
            <button type="button" aria-pressed={size === 2} onClick={() => setSize(2)}>
              <strong>1 × 1</strong><span>Duelo</span>
            </button>
            <button type="button" aria-pressed={size === 4} onClick={() => setSize(4)}>
              <strong>2 × 2</strong><span>Em duplas</span>
            </button>
          </div>
        </fieldset> : <>
          <label htmlFor="code">Código da sala</label>
          <input id="code" inputMode="numeric" required pattern="[0-9]{6}" maxLength={6} value={code}
            onChange={event => setCode(event.target.value.replace(/\D/g, ''))} placeholder="000000" />
        </>}
        <button className="primary w-full" disabled={disabled || !name.trim()}>
          {mode === 'create' ? 'Criar sala privada' : 'Entrar na sala'}
        </button>
      </form>
      {mode === 'join' && <button type="button" className="w-full mt-2" disabled={disabled || !/^\d{6}$/.test(code)}
        onClick={() => watch(code)}><Eye size={17} className="inline mr-1" /> Assistir à partida</button>}
      <Link className="tutorial-link" to="/#como-jogar"><BookOpen size={18} /> Como jogar</Link>
    </section>
  </main>;
}

export function Avatar({ name, online }: { name: string; online: boolean }) {
  return <span className="avatar" aria-label={online ? 'Conectado' : 'Desconectado'}>
    {name.slice(0, 2).toLocaleUpperCase('pt-BR')}<i className={online ? 'connected' : ''} />
  </span>;
}

export function Waiting({ room, act, disabled }: { room: RoomView; act: (action: Action) => void; disabled: boolean }) {
  return <section className="panel waiting">
    <div className="eyebrow">MESA {room.size === 2 ? '1 × 1' : '2 × 2'}</div>
    <h1>Sala de espera</h1>
    <p>Quem assistir pelo link da sala poderá ver as mãos dos jogadores.</p>
    <p>{room.players.filter(player => player.online).length} de {room.size} conectados</p>
    <div className="teams">
      {([0, 1] as const).map(team => <section key={team} className={`team-${team}`}>
        <h2>Equipe {team === 0 ? 'A' : 'B'}</h2>
        {Array.from({ length: room.size }, (_, seat) => seat).filter(seat => teamOf(seat) === team).map(seat => {
          const player = room.players.find(member => member.seat === seat);
          return <div className="seat-slot" key={seat}>
            {player ? <><Avatar {...player} /><span>{player.name}{seat === room.seat ? ' (você)' : ''}</span>
              {room.host === room.seat && teamOf(seat) !== teamOf(room.seat) &&
                <button disabled={disabled} onClick={() => act({ type: 'swap', seat })}>Trocar</button>}</>
              : <button disabled={disabled} onClick={() => act({ type: 'seat', seat })}>Ocupar lugar</button>}
          </div>;
        })}
      </section>)}
    </div>
    {room.host === room.seat ? <button className="primary" disabled={disabled || room.players.length !== room.size ||
      room.players.some(player => !player.online)} onClick={() => act({ type: 'start' })}>Iniciar partida</button>
      : <p>Aguarde quem criou a sala iniciar a partida.</p>}
  </section>;
}
