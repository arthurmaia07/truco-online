import { Layers3 } from 'lucide-react';
import { manilha, manilhaCards, strongestRanks } from '../../shared/cards.js';
import type { Card } from '../../shared/protocol.js';
import { cardName, PlayingCard } from './Cards.js';

export function CardGuide({ vira, compact = false }: { vira: Card; compact?: boolean }) {
  const rank = manilha(vira);
  const common = strongestRanks.filter(value => value !== rank);
  const manilhas = manilhaCards(vira);
  return <details className={compact ? "card-guide compact-guide" : "card-guide"}>
    <summary>
      <span className="guide-label"><Layers3 size={17} /> {compact ? 'Manilha' : 'Guia de cartas'} <strong>{rank}</strong></span>
      {compact && <span className="guide-order" aria-label={`Ordem base da carta mais forte à mais fraca: ${strongestRanks.join(', ')}`}>
        {strongestRanks.map(value => <span key={value} className={value === rank ? 'promoted' : ''}>{value}</span>)}
      </span>}
    </summary>
    <div className="guide-content">
      <h3>Manilhas · {rank}</h3>
      <div className="guide-manilhas">
        {manilhas.map(card => <div key={card.suit}>
          <PlayingCard card={card} /><small>{cardName(card)}</small>
        </div>)}
      </div>
      <p>Da mais forte à mais fraca · todas vencem as comuns</p>
      <h3>Ordem das cartas comuns</h3>
      <div className="rank-list">
        {strongestRanks.map(value => <span key={value} className={value === rank ? 'promoted' : ''}>{value}</span>)}
      </div>
      <p>{rank} virou manilha. Nesta mão, {common[0]} é a comum mais forte e {common.at(-1)} é a mais fraca.</p>
      <p>{cardName(manilhas[0])} é a carta mais forte da mão.</p>
    </div>
  </details>;
}
