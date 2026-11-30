import type { Card } from '../../shared/protocol.js';

const suitNames = { '♣': 'paus', '♥': 'copas', '♠': 'espadas', '♦': 'ouros' };
export const cardName = (card: Card | null) => card ? `${card.rank} de ${suitNames[card.suit]}` : 'Carta fechada';

export function PlayingCard({ card }: { card: Card | null }) {
  if (!card) return <span className="playing-card card-back" aria-hidden="true"><i>✦</i></span>;
  return <span className={'playing-card ' + (card.suit === '♥' || card.suit === '♦' ? 'red' : '')} aria-hidden="true">
    <span className="card-corner">{card.rank}<small>{card.suit}</small></span>
    <span className="card-suit">{card.suit}</span>
    <span className="card-corner opposite">{card.rank}<small>{card.suit}</small></span>
  </span>;
}
