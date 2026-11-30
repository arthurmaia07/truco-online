import { manilhaCards } from '../../shared/cards.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game, makeDeck, manilha, resolveHand, resolveRound, strength } from './game.js';
import { ranks, suits } from '../../shared/protocol.js';

test('baralho, hierarquia, naipes e retorno da manilha ao 4', () => {
  const deck = makeDeck();
  assert.equal(new Set(deck.map(card => card.rank + card.suit)).size, 40);
  const vira = { rank: '3', suit: '♠' } as const;
  assert.equal(manilha(vira), '4');
  assert.deepEqual(ranks.slice(1).map(rank => strength({ rank, suit: '♠' }, vira)), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual(suits.map(suit => strength({ rank: '4', suit }, vira)), [10, 11, 12, 13]);
  assert.equal(strength({ rank: 'A', suit: '♠' }, vira), strength({ rank: 'A', suit: '♦' }, vira));
});

test('distribuição sem duplicatas, alternância, turnos e carta coberta', () => {
  for (const size of [2, 4] as const) {
    const game = new Game(size);
    const cards = [...game.hands.flat(), game.vira];
    assert.equal(cards.length, 3 * size + 1);
    assert.equal(new Set(cards.map(card => card.rank + card.suit)).size, cards.length);
    const first = game.turn;
    assert.throws(() => game.play((first + 1) % size, 0, false));
    assert.throws(() => game.play(first, 3, false));
    assert.throws(() => game.play(first, 0, true));
    for (let index = 0; index < size; index++) game.play(game.turn, 0, false);
    game.play(game.turn, 0, true);
    assert.equal(game.plays[0].card, null);
    game.nextHand();
    assert.equal(game.turn, (first + 1) % size);
    assert.equal(game.dealer, 1);
  }
});

test('empates entre adversários, parceiros, cobertas e critérios da mão', () => {
  const vira = { rank: '4', suit: '♣' } as const;
  const card = { rank: 'A', suit: '♦' } as const;
  assert.deepEqual(resolveRound([{ seat: 3, card }, { seat: 0, card: { ...card, suit: '♣' } }], vira),
    { winner: null, next: 3 });
  assert.equal(resolveRound([{ seat: 0, card }, { seat: 2, card }], vira).winner, 0);
  assert.equal(resolveRound([{ seat: 0, card: null }, { seat: 1, card: null }], vira).winner, null);
  assert.equal(resolveHand([null, 0]), 0);
  assert.equal(resolveHand([1, null]), 1);
  assert.equal(resolveHand([0, 1, null]), 0);
  assert.equal(resolveHand([0, 1, 1]), 1);
  assert.equal(resolveHand([null, null, 0]), 0);
  assert.equal(resolveHand([null, null, null]), null);
  assert.equal(resolveHand([null, null]), undefined);
});

test('truco, seis, nove, doze, recusa no valor anterior e vitória', () => {
  const game = new Game(2);
  game.score = [5, 3];
  game.requestBid(1);
  assert.throws(() => game.answer(1, 'accept'));
  assert.throws(() => game.play(1, 0, false));
  game.answer(0, 'raise');
  assert.equal(game.stake, 3);
  game.answer(1, 'raise');
  assert.equal(game.stake, 6);
  game.answer(0, 'raise');
  assert.equal(game.bid?.value, 12);
  assert.throws(() => game.answer(1, 'raise'));
  game.answer(1, 'fold');
  assert.deepEqual(game.score, [12, 3]);
  assert.equal(game.result?.points, 9);
  assert.equal(game.winner, 0);
});

test('mão de onze protege as cartas dos adversários e bloqueia aumentos', () => {
  const game = new Game(4);
  game.score = [11, 10];
  game.nextHand();
  assert.deepEqual(game.view(0).partnerHand, game.hands[2]);
  assert.deepEqual(game.view(1).partnerHand, []);
  assert.throws(() => game.answer(1, 'accept'));
  assert.throws(() => game.answer(0, 'raise'));
  game.answer(0, 'accept');
  assert.equal(game.stake, 3);
  assert.equal(game.view(0).partnerHand.length, 0);
  assert.throws(() => game.requestBid(game.turn));
  game.nextHand();
  game.answer(2, 'fold');
  assert.deepEqual(game.score, [11, 11]);
  game.nextHand();
  for (let seat = 0; seat < 4; seat++) assert.deepEqual(game.view(seat).hand, [null, null, null]);
  assert.throws(() => game.requestBid(game.turn));
  for (let index = 0; index < 12 && !game.result; index++) game.play(game.turn, 0, false);
  if (game.result?.winner !== null) assert.equal(game.winner, game.result?.winner);
});


test('o guia acompanha cada vira e apresenta as manilhas em ordem decrescente', () => {
  const game = new Game(2, makeDeck);
  for (const rank of ranks) {
    const nextRank = ranks[(ranks.indexOf(rank) + 1) % ranks.length];
    game.vira = { rank, suit: '♦' };
    const cards = manilhaCards(game.view(0).vira);
    assert.deepEqual(cards.map(card => card.rank), [nextRank, nextRank, nextRank, nextRank]);
    assert.deepEqual(cards.map(card => card.suit), ['♣', '♥', '♠', '♦']);
    assert.deepEqual(cards.map(card => strength(card, game.vira)), [13, 12, 11, 10]);
  }
});
