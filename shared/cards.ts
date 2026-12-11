import { ranks, suits } from './protocol.js';
import type { Card } from './protocol.js';

export const manilha = (vira: Card) => ranks[(ranks.indexOf(vira.rank) + 1) % ranks.length];

export function strength(card: Card, vira: Card) {
  return card.rank === manilha(vira) ? ranks.length + suits.indexOf(card.suit) : ranks.indexOf(card.rank);
}

export const manilhaCards = (vira: Card): Card[] => suits.map(suit => ({ rank: manilha(vira), suit }));
