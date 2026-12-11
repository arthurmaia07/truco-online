import { Layers3 } from 'lucide-react';
import { manilha, manilhaCards } from '../../shared/cards.js';
import { ranks } from '../../shared/protocol.js';
import type { Card } from '../../shared/protocol.js';
import { cardName, PlayingCard } from './Cards.js';

export function CardGuide({ vira, compact = false }: { vira: Card; compact?: boolean }) {
  const rank = manilha(vira);
  const common = ranks.filter(value => value !== rank);
  const manilhas = manilhaCards(vira);
  return <details className={compact ? "card-guide compact-guide" : "card-guide"}>
    <summary>
      <span className="guide-label"><Layers3 size={17} /> {compact ? 'Manilha' : 'Guia de cartas'} <strong>{rank}</strong></span>
      {compact && <span className="guide-order" aria-label={`Ordem base da carta mais fraca à mais forte: ${ranks.join(', ')}`}>
        {ranks.map(value => <span key={value} className={value === rank ? 'promoted' : ''}>{value}</span>)}
      </span>}
    </summary>
    <div className="guide-content">
      <h3>Manilhas · {rank}</h3>
      <div className="guide-manilhas">
        {manilhas.map(card => <div key={card.suit}>
          <PlayingCard card={card} /><small>{cardName(card)}</small>
        </div>)}
      </div>
      <p>Da mais fraca à mais forte · todas vencem as comuns</p>
      <h3>Ordem das cartas comuns</h3>
      <div className="rank-list">
        {ranks.map(value => <span key={value} className={value === rank ? 'promoted' : ''}>{value}</span>)}
      </div>
      <p>{rank} virou manilha. Nesta mão, {common[0]} é a comum mais fraca e {common.at(-1)} é a mais forte.</p>
      <p>{cardName(manilhas[manilhas.length - 1])} é a carta mais forte da mão.</p>
    </div>
  </details>;
}
