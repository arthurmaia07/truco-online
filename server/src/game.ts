import { strength } from '../../shared/cards.js';
import { randomInt, randomUUID } from 'node:crypto';
import { otherTeam, ranks, suits, teamOf } from '../../shared/protocol.js';
import type { Bid, Card, PublicTable, Play, Round, SpectatorTable, Stake, Table, Team } from '../../shared/protocol.js';

export function assertRule(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

export const makeDeck = () => ranks.flatMap(rank => suits.map(suit => ({ rank, suit })));
export { manilha, strength } from '../../shared/cards.js';

export function shuffle(deck: Card[]): Card[] {
  const cards = [...deck];
  for (let index = cards.length - 1; index > 0; index--) {
    const chosen = randomInt(index + 1);
    [cards[index], cards[chosen]] = [cards[chosen], cards[index]];
  }
  return cards;
}

export function resolveRound(plays: Play[], vira: Card) {
  const values = plays.map(({ card }) => card ? strength(card, vira) : -1);
  const highest = Math.max(...values);
  const leaders = plays.filter((_, index) => values[index] === highest);
  const team = teamOf(leaders[0].seat);
  return {
    winner: highest >= 0 && leaders.every(play => teamOf(play.seat) === team) ? team : null,
    next: leaders[0].seat,
  };
}

export function resolveHand(rounds: (Team | null)[]): Team | null | undefined {
  const [first, second, third] = rounds;
  if (rounds.length < 2) return undefined;
  if (first === null || second === null || first === second) {
    const winner = first ?? second;
    if (winner !== null) return winner;
  }
  return rounds.length === 3 ? third ?? first : undefined;
}

const nextStake = (stake: Stake) => ({ 1: 3, 3: 6, 6: 9, 9: 12, 12: null } as const)[stake];

export class Game {
  score: [number, number] = [0, 0];
  dealer: number;
  number = 0;
  turn = 0;
  vira!: Card;
  hands: Card[][] = [];
  rounds: Round[] = [];
  plays: Play[] = [];
  stake: Stake = 1;
  bid: (Omit<Bid, 'ageMs'> & { startedAt: number }) | null = null;
  lastBid: Team | null = null;
  eleven: Team | null = null;
  iron = false;
  result: Table['result'] = null;
  winner: Team | null = null;

  constructor(readonly size: 2 | 4, private readonly deal = () => shuffle(makeDeck())) {
    this.dealer = size - 1;
    this.nextHand();
  }

  nextHand() {
    const deck = this.deal();
    this.number++;
    this.dealer = (this.dealer + 1) % this.size;
    this.turn = (this.dealer + 1) % this.size;
    this.hands = Array.from({ length: this.size }, (_, seat) => [
      deck[seat], deck[seat + this.size], deck[seat + this.size * 2],
    ]);
    this.vira = deck[this.size * 3];
    this.rounds = [];
    this.plays = [];
    this.stake = 1;
    this.bid = null;
    this.lastBid = null;
    this.result = null;
    this.iron = this.score.every(score => score === 11);
    this.eleven = this.iron ? null : this.score[0] === 11 ? 0 : this.score[1] === 11 ? 1 : null;
  }

  private canPlay(seat: number) {
    return this.turn === seat && !this.result && !this.bid && this.eleven === null;
  }

  private canBid(seat: number) {
    return this.canPlay(seat) && !this.iron && !this.score.includes(11)
      && nextStake(this.stake) !== null && this.lastBid !== teamOf(seat);
  }

  play(seat: number, index: number, covered: boolean) {
    assertRule(this.canPlay(seat), 'Aguarde a sua vez ou a decisão da mesa.');
    const hand = this.hands[seat];
    assertRule(Number.isInteger(index) && index >= 0 && index < hand.length, 'Carta inválida.');
    assertRule(!covered || (!this.iron && this.rounds.length > 0), 'Ainda não é permitido cobrir a carta.');
    const [card] = hand.splice(index, 1);
    this.plays.push({ seat, card: covered ? null : card });
    if (this.plays.length < this.size) {
      this.turn = (seat + 1) % this.size;
      return;
    }
    const { winner, next } = resolveRound(this.plays, this.vira);
    this.rounds.push({ plays: this.plays, winner });
    this.plays = [];
    this.turn = next;
    const result = resolveHand(this.rounds.map(round => round.winner));
    if (result !== undefined) this.finish(result, this.stake, 'cartas');
  }

  requestBid(seat: number) {
    const value = nextStake(this.stake);
    assertRule(value && this.canBid(seat), 'Você não pode aumentar a aposta agora.');
    this.openBid(seat, value);
  }

  answer(seat: number, response: 'accept' | 'raise' | 'fold') {
    const team = teamOf(seat);
    assertRule(!this.result, 'A mão terminou.');
    if (this.eleven !== null) {
      assertRule(team === this.eleven && response !== 'raise', 'A decisão é da equipe com onze pontos.');
      this.eleven = null;
      if (response === 'fold') this.finish(otherTeam(team), 1, 'recusa');
      else this.stake = 3;
      return;
    }
    const bid = this.bid;
    assertRule(bid && bid.by !== team, 'A sua equipe não tem um pedido para responder.');
    const increase = nextStake(bid.value);
    assertRule(response !== 'raise' || increase, 'A aposta já está no máximo.');
    this.bid = null;
    if (response === 'fold') {
      this.finish(bid.by, this.stake, 'recusa');
      return;
    }
    this.stake = bid.value;
    this.lastBid = bid.by;
    if (response === 'raise' && increase) this.openBid(seat, increase);
  }

  private openBid(seat: number, value: Bid['value']) {
    this.bid = { id: randomUUID(), by: teamOf(seat), seat, value, startedAt: Date.now() };
  }

  private finish(winner: Team | null, points: number, reason: NonNullable<Table['result']>['reason']) {
    this.result = { winner, points: winner === null ? 0 : points, reason };
    if (winner === null) return;
    this.score[winner] = Math.min(12, this.score[winner] + points);
    if (this.score[winner] === 12) this.winner = winner;
  }

  publicView(): PublicTable {
    const bid = this.bid && {
      id: this.bid.id, by: this.bid.by, seat: this.bid.seat, value: this.bid.value,
      ageMs: Math.max(0, Date.now() - this.bid.startedAt),
    };
    return {
      number: this.number, score: this.score, dealer: this.dealer, turn: this.turn,
      vira: this.vira, counts: this.hands.map(hand => hand.length), rounds: this.rounds,
      plays: this.plays, stake: this.stake, bid, eleven: this.eleven,
      iron: this.iron, result: this.result, winner: this.winner,
    };
  }

  spectatorView(): SpectatorTable {
    return { ...this.publicView(), hands: this.hands };
  }

  view(seat: number): Table {
    return {
      ...this.publicView(),
      hand: this.hands[seat].map(card => this.iron ? null : card),
      partnerHand: this.size === 4 && this.eleven === teamOf(seat) ? this.hands[(seat + 2) % 4] : [],
      canBid: this.canBid(seat),
    };
  }
}
