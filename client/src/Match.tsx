import { useEffect, useState } from 'react';
import { Trophy, Flag } from 'lucide-react';
import { BidImpact, useBidImpact } from './BidImpact.js';
import { Brand } from './Brand.js';
import { CardGuide } from './CardGuide.js';
import { PartnerEmojis, useEmojiNotifications } from './PartnerEmojis.js';
import { manilha } from '../../shared/cards.js';
import { stakeNames, teamOf } from '../../shared/protocol.js';
import type { Action, RoomView, Table } from '../../shared/protocol.js';
import { PlayingCard, cardName } from './Cards.js';
import { Avatar } from './Lobby.js';
import { playSound } from './audio.js';

export function Match({ room, table, act, muted, disabled }: {
  room: RoomView; table: Table; act: (action: Action, done?: () => void) => void; muted: boolean; disabled: boolean;
}) {
  const [selection, setSelection] = useState<{ hand: number; index: number } | null>(null);
  const selected = selection?.hand === table.number ? selection.index : null;
  const { muted: emojisMuted, toggle, visible } = useEmojiNotifications(room.reactions ?? [], room.seat);
  const mine = teamOf(room.seat);
  const paused = disabled || room.players.some(player => !player.online);
  const myTurn = table.turn === room.seat && !table.result && !table.bid && table.eleven === null;
  const mayAnswer = table.eleven === mine || (table.bid !== null && table.bid.by !== mine);
  const plays = table.plays.length ? table.plays : (table.rounds.at(-1)?.plays ?? []);
  const playCount = table.rounds.length * room.size + table.plays.length;
  const position = (seat: number) => {
    const relative = (seat - room.seat + room.size) % room.size;
    return room.size === 2 ? ['south', 'north'][relative] : ['south', 'west', 'north', 'east'][relative];
  };
  const impact = useBidImpact(table.bid, muted);
  const bidder = (seat: number) => room.players.find(player => player.seat === seat)?.name ?? 'Jogador';
  const waitingForImpact = Boolean(impact && impact.id === table.bid?.id);
  useEffect(() => {
    if (!muted && table.winner !== null) playSound('end');
  }, [muted, table.winner]);
  useEffect(() => {
    if (!muted) playSound('deal');
  }, [muted, table.number]);
  useEffect(() => {
    if (!muted && playCount) playSound('card');
  }, [muted, playCount]);

  return <section className={impact ? "match match-impact" : "match"}>
    <div className="match-header">
      <div className="scoreboard">
        <span>Sua equipe <strong>{table.score[mine]}</strong></span>
        <div><b>Mão {table.number}</b><small>Vale {table.stake} {table.stake === 1 ? 'ponto' : 'pontos'}</small></div>
        <span><strong>{table.score[mine === 0 ? 1 : 0]}</strong> Adversários</span>
      </div>
      <CardGuide vira={table.vira} compact />
    </div>
    <div className="game-table">
      <div className="table-surface">
        <div className="table-line" />
        {room.players.map(player => <div key={player.seat}
          className={`table-player ${position(player.seat)} team-${teamOf(player.seat)} ${table.turn === player.seat && !table.result && !table.bid && table.eleven === null ? 'current' : ''}`}>
          <Avatar {...player} />
          {visible?.seat === player.seat && <span key={visible.id} className="emoji-toast" role="status">{visible.emoji}</span>}
          <span>{player.name}{player.seat === room.seat ? ' (você)' : ''}</span>
          <small>{player.seat === table.dealer ? 'Distribui · ' : ''}{table.counts[player.seat]} cartas</small>
        </div>)}
        <div className="table-center">
          <div className="vira">
            <span className="sr-only">Vira: {cardName(table.vira)}</span>
            <PlayingCard card={table.vira} />
            <small>Vira · Manilha {manilha(table.vira)}</small>
          </div>
          <div className="played">
            {plays.map(play => <div key={`${playCount - plays.length}-${play.seat}`} className="played-card">
              <span className="sr-only">{cardName(play.card)}</span><PlayingCard card={play.card} />
              <small>{room.players.find(player => player.seat === play.seat)?.name}</small>
            </div>)}
          </div>
        </div>
        <div className="round-markers" aria-label="Resultados das rodadas">
          {[0, 1, 2].map(index => {
            const round = table.rounds[index];
            const result = !round ? '·' : round.winner === null ? '=' : round.winner === mine ? '✓' : '×';
            return <span key={index} aria-label={`Rodada ${index + 1}: ${!round ? 'pendente' : round.winner === null ? 'empate' : round.winner === mine ? 'sua equipe' : 'adversários'}`}>{result}</span>;
          })}
        </div>
      </div>
    </div>
    {impact && <BidImpact key={impact.id} bid={impact} player={bidder(impact.seat)} />}
    <div className="game-status" aria-live="polite">
      {paused ? 'Aguardando reconexão…' :
        table.bid ? `${stakeNames[table.bid.value]} de ${bidder(table.bid.seat)}! ${mayAnswer ? 'Sua equipe decide.' : 'Aguardando adversários.'}` :
        table.eleven !== null ? `Mão de onze · ${mayAnswer ? 'Jogar ou correr?' : 'Aguardando adversários.'}` :
        table.result ? (table.result.winner === null ? 'Mão empatada' :
          `${table.result.winner === mine ? 'Sua equipe' : 'Equipe adversária'} +${table.result.points}${table.result.reason === 'recusa' ? ' · Recusa' : ''}`) :
        `${table.iron ? 'Mão de ferro · ' : ''}${myTurn ? 'Sua vez de jogar' : `Vez de ${room.players.find(player => player.seat === table.turn)?.name}`}`}
    </div>
    {table.partnerHand.length > 0 && <div className="partner-hand">Cartas do parceiro
      {table.partnerHand.map(card => <span key={card.rank + card.suit} aria-label={cardName(card)}>{card.rank}{card.suit}</span>)}
    </div>}
    {table.winner !== null ? <div className={`end panel ${table.winner === mine ? 'victory' : 'defeat'}`} role="status">
      <Brand />
      {table.winner === mine ? <Trophy size={36} /> : <Flag size={36} />}
      <h2>{table.winner === mine ? 'Vitória!' : 'Derrota'}</h2>
      <button className="primary" disabled={paused || room.rematch.includes(room.seat)}
        onClick={() => act({ type: 'rematch' })}>Revanche ({room.rematch.length}/{room.size})</button>
    </div> : <>
      <div className="hand" key={table.number} aria-label="Suas cartas">
        {table.hand.map((card, index) => <button key={card ? card.rank + card.suit : index}
          aria-label={cardName(card)} aria-pressed={selected === index} disabled={paused || !myTurn}
          onClick={() => setSelection({ hand: table.number, index })}><PlayingCard card={card} /></button>)}
      </div>
      {room.size === 4 && <PartnerEmojis room={room} act={act} muted={emojisMuted} toggle={toggle} disabled={disabled} />}
      <div className={`game-controls${mayAnswer && table.bid && !waitingForImpact && !paused ? ' bid-response' : ''}`}>
        {mayAnswer ? <>
          <button className="primary" disabled={paused || waitingForImpact} onClick={() => act({ type: 'answer', response: 'accept' })}>
            {table.eleven !== null ? 'Jogar' : 'Aceitar'}
          </button>
          {table.bid && table.bid.value < 12 && <button disabled={paused || waitingForImpact}
            onClick={() => act({ type: 'answer', response: 'raise' })}>{stakeNames[(table.bid.value + 3) as 6 | 9 | 12]}</button>}
          <button disabled={paused || waitingForImpact} onClick={() => act({ type: 'answer', response: 'fold' })}>Correr</button>
        </> : <>
          <button className="primary" disabled={paused || !myTurn || selected === null}
            onClick={() => selected !== null && act({ type: 'play', index: selected, covered: false }, () => setSelection(null))}>Jogar carta</button>
          {table.rounds.length > 0 && !table.iron && <button disabled={paused || !myTurn || selected === null}
            onClick={() => selected !== null && act({ type: 'play', index: selected, covered: true }, () => setSelection(null))}>Cobrir carta</button>}
          {table.canBid && <button className="bid-button" disabled={paused}
            onClick={() => act({ type: 'bid' })}>{stakeNames[table.stake === 1 ? 3 : (table.stake + 3) as 6 | 9 | 12]}!</button>}
        </>}
      </div>
    </>}
  </section>;
}
