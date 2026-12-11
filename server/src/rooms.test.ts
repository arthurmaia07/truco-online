import assert from 'node:assert/strict';
import { test } from 'node:test';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { io, type Socket } from 'socket.io-client';
import type { Action, ClientEvents, PrivateMessage, PrivateMessageInput, Reply, RoomView, ServerEvents, Session, SpectatorView } from '../../shared/protocol.js';
import { createTrucoServer } from './index.js';

type Client = Socket<ServerEvents, ClientEvents>;
type Peer = { socket: Client; view?: RoomView; spectating?: SpectatorView; privateMessages: PrivateMessage[] };

async function waitFor<T>(read: () => T | undefined | false) {
  const deadline = Date.now() + 3000;
  while (Date.now() < deadline) {
    const result = read();
    if (result !== undefined && result !== false) return result;
    await delay(5);
  }
  throw new Error('O estado esperado não chegou.');
}

function unwrap<T>(reply: Reply<T>) {
  if (!reply.ok) throw new Error(reply.error);
  return reply.data;
}

for (const size of [2, 4] as const) {
  test(`partida completa ${size === 2 ? '1×1' : '2×2'} via WebSocket`, { timeout: 15000 }, async t => {
    const { http, io: server } = createTrucoServer(['http://localhost:5173'], 100);
    const clients: Peer[] = [];
    t.after(async () => {
      clients.forEach(({ socket }) => socket.disconnect());
      await server.close();
    });
    http.listen(0, '127.0.0.1');
    await once(http, 'listening');
    const address = http.address();
    assert(address && typeof address !== 'string');
    const url = `http://127.0.0.1:${address.port}`;
    assert.equal((await fetch(url + '/health')).status, 200);

    async function connect() {
      const socket: Client = io(url, { transports: ['websocket'], forceNew: true });
      const peer: Peer = { socket, privateMessages: [] };
      clients.push(peer);
      socket.on('room', view => { peer.view = view; });
      socket.on('spectating', view => { peer.spectating = view; });
      socket.on('privateMessage', message => { peer.privateMessages.push(message); });
      await once(socket, 'connect');
      return peer;
    }

    const act = (peer: Peer, action: Action) => peer.socket.timeout(2000).emitWithAck('action', action);
    const host = await connect();
    const session = unwrap(await host.socket.timeout(2000).emitWithAck('create', { name: 'Ana', size }));
    assert.match(session.code, /^\d{6}$/);
    assert.equal((await act(host, { type: 'start' })).ok, false);
    const watch = (peer: Peer) => peer.socket.timeout(2000).emitWithAck('watch', { code: session.code });
    const whisper = (peer: Peer, input: PrivateMessageInput) => peer.socket.timeout(2000).emitWithAck('privateMessage', input);
    let spectator = await connect();
    unwrap(await watch(spectator));
    await waitFor(() => spectator.spectating?.table === null);
    assert.equal(spectator.spectating!.players.length, 1);
    assert.equal((await whisper(spectator, { seat: 0, text: 'Antes da partida' })).ok, false);
    assert.equal((await watch(host)).ok, false);
    const players = [host];
    const sessions: Session[] = [session];
    for (let index = 1; index < size; index++) {
      const peer = await connect();
      sessions.push(unwrap(await peer.socket.timeout(2000).emitWithAck('join', { name: 'Jogador ' + index, code: session.code })));
      players.push(peer);
    }

    unwrap(await act(players[1], { type: 'chat', text: 'Boa partida!' }));
    await waitFor(() => host.view?.messages.some(message => message.text === 'Boa partida!'));
    assert.equal((await act(players[1], { type: 'start' })).ok, false);
    if (size === 4) {
      unwrap(await act(host, { type: 'swap', seat: 1 }));
      await waitFor(() => host.view?.seat === 1);
    }
    unwrap(await act(host, { type: 'start' }));
    await waitFor(() => players.every(peer => peer.view?.table?.hand.length === 3));
    await waitFor(() => spectator.spectating?.table);
    assert.equal(spectator.spectating!.players.length, size);
    for (const action of [
      { type: 'start' }, { type: 'play', index: 0, covered: false }, { type: 'bid' },
      { type: 'answer', response: 'accept' }, { type: 'emoji', emoji: '🔥' }, { type: 'rematch' },
    ] as const) assert.equal((await act(spectator, action)).ok, false);

    spectator.socket.disconnect();
    spectator = await connect();
    unwrap(await watch(spectator));
    const publicView = await waitFor(() => spectator.spectating);
    assert.equal(spectator.view, undefined);
    assert(!('messages' in publicView));
    assert(!('reactions' in publicView));
    assert(!('hand' in publicView.table!));
    assert(!('partnerHand' in publicView.table!));
    assert(!('canBid' in publicView.table!));

    const dealt = players.flatMap(peer => peer.view!.table!.hand);
    assert.equal(new Set(dealt.map(card => JSON.stringify(card))).size, size * 3);
    for (const peer of players) {
      const view = peer.view!;
      assert.deepEqual(publicView.table!.hands[view.seat], view.table!.hand);
      assert(!('hands' in view.table!));
    }
    for (const peer of players) {
      const view = peer.view!;
      assert.equal(view.table!.partnerHand.length, 0);
      const wire = JSON.stringify(view);
      for (const card of dealt) {
        if (!view.table!.hand.some(own => JSON.stringify(own) === JSON.stringify(card))) {
          assert(!wire.includes(JSON.stringify(card)));
        }
      }
      assert(!wire.includes(session.token));
    }

    const otherSpectator = await connect();
    unwrap(await watch(otherSpectator));
    const outsider = await connect();
    assert.equal((await whisper(outsider, { seat: host.view!.seat, text: 'De fora da sala' })).ok, false);
    assert.equal((await whisper(spectator, { seat: size, text: 'Lugar inválido' })).ok, false);
    assert.equal((await whisper(spectator, { seat: host.view!.seat, text: ' '.repeat(3) })).ok, false);
    assert.equal((await whisper(spectator, { seat: host.view!.seat, text: 'a'.repeat(301) })).ok, false);
    unwrap(await whisper(spectator, { seat: host.view!.seat, text: 'Guarde a manilha.' }));
    const firstMessage = await waitFor(() => host.privateMessages[0]);
    await waitFor(() => spectator.privateMessages[0]);
    assert.deepEqual(spectator.privateMessages[0], firstMessage);
    assert.equal(firstMessage.from, 'spectator');
    const { spectatorId } = firstMessage;
    assert.equal((await whisper(players[1], { spectatorId, text: 'Tentando responder à conversa de outro jogador' })).ok, false);
    unwrap(await whisper(host, { spectatorId, text: 'Entendi, valeu!' }));
    await waitFor(() => spectator.privateMessages[1]);
    assert.equal(spectator.privateMessages[1].text, 'Entendi, valeu!');
    assert.equal(spectator.privateMessages[1].from, 'player');
    assert.deepEqual(otherSpectator.privateMessages, []);
    assert(players.slice(1).every(peer => peer.privateMessages.length === 0));
    assert(!JSON.stringify(host.view).includes(firstMessage.text));
    assert(!JSON.stringify(spectator.spectating).includes(firstMessage.text));
    unwrap(await whisper(spectator, { seat: players[1].view!.seat, text: 'Conversa separada.' }));
    await waitFor(() => players[1].privateMessages[0]);
    assert.equal(host.privateMessages.length, 2);

    assert.equal((await act(host, { type: 'chat', text: 'Texto durante partida' })).ok, false);
    if (size === 2) {
      assert.equal((await act(host, { type: 'emoji', emoji: '🔥' })).ok, false);
      assert.deepEqual(host.view!.reactions, []);
    } else {
      const sender = players[1];
      const senderSeat = sender.view!.seat;
      const partner = players.find(peer => peer.view!.seat === (senderSeat + 2) % 4)!;
      const opponents = players.filter(peer => peer !== sender && peer !== partner);
      const opponentPackets: unknown[][] = [];
      spectator.socket.onAny((...args) => opponentPackets.push(args));
      for (const peer of opponents) peer.socket.onAny((...args) => opponentPackets.push(args));
      const raw = (action: unknown) => sender.socket.timeout(2000).emitWithAck('action', action as Action);
      assert.equal((await raw({ type: 'emoji', emoji: 'um texto' })).ok, false);
      assert.equal((await raw({ type: 'emoji', emoji: '🃏' })).ok, false);
      assert.equal((await raw({ type: 'emoji', emoji: '🔥', recipient: opponents[0].view!.seat })).ok, false);
      unwrap(await act(sender, { type: 'emoji', emoji: '🔥' }));
      assert.equal((await act(sender, { type: 'emoji', emoji: '👍' })).ok, false);
      await waitFor(() => partner.view?.reactions[0]?.emoji === '🔥');
      assert.equal(sender.view!.reactions[0].emoji, '🔥');
      await delay(1050);
      unwrap(await act(sender, { type: 'emoji', emoji: '👍' }));
      await waitFor(() => partner.view?.reactions.length === 2);
      assert.deepEqual(opponentPackets, []);
      spectator.socket.offAny();
      for (const peer of opponents) {
        assert.deepEqual(peer.view!.reactions, []);
        peer.socket.offAny();
      }
    }

    const original = players[1].view!;
    players[1].socket.disconnect();
    await waitFor(() => host.view?.players.some(player => player.seat === original.seat && !player.online));
    const reconnect = await connect();
    const invalid = await reconnect.socket.timeout(2000).emitWithAck('resume', { code: session.code, token: 'incorreto' });
    assert.equal(invalid.ok, false);
    unwrap(await reconnect.socket.timeout(2000).emitWithAck('resume', sessions[1]));
    players[1] = reconnect;
    await waitFor(() => reconnect.view?.table);
    assert.equal(reconnect.view!.seat, original.seat);
    assert.deepEqual(reconnect.view!.table!.hand, original.table!.hand);
    assert.deepEqual(reconnect.view!.reactions, original.reactions);
    if (size === 4) assert.equal((await act(reconnect, { type: 'emoji', emoji: '👍' })).ok, false);

    const find = (seat: number) => players.find(peer => peer.view?.seat === seat)!;
    const initial = host.view!.table!;
    assert.equal((await act(find((initial.turn + 1) % size), { type: 'play', index: 0, covered: false })).ok, false);
    for (let hand = 1; hand <= 5; hand++) {
      const table = await waitFor(() => host.view?.table?.number === hand && host.view.table);
      const opening = find(table.turn);
      const opponent = find((table.turn + 1) % size);
      if (hand === 1) {
        for (let index = 0; index < size; index++) {
          const state = host.view!.table!;
          unwrap(await act(find(state.turn), { type: 'play', index: 0, covered: false }));
          await waitFor(() => host.view!.table!.rounds.length > 0 || host.view!.table!.plays.length > index);
        }
        const state = host.view!.table!;
        const player = find(state.turn);
        const hidden = player.view!.table!.hand[0];
        unwrap(await act(player, { type: 'play', index: 0, covered: true }));
        await waitFor(() => host.view!.table!.plays.length === 1);
        assert.equal(host.view!.table!.plays[0].card, null);
        assert(!JSON.stringify(host.view).includes(JSON.stringify(hidden)));
        const watchedTable = await waitFor(() => spectator.spectating?.table?.plays.length === 1 && spectator.spectating.table);
        assert.equal(watchedTable.rounds[0].plays.length, size);
        assert.equal(watchedTable.plays[0].card, null);
        assert.equal(watchedTable.hands[state.turn].length, 1);
        assert(!JSON.stringify(watchedTable).includes(JSON.stringify(hidden)));
      }

      const turn = host.view!.table!.turn;
      const caller = hand === 1 ? find(turn) : opening;
      const responder = hand === 1 ? find((turn + 1) % size) : opponent;
      const requests = new Set<string>();
      for (const [value, sender] of [[3, caller], [6, responder], [9, caller], [12, responder]] as const) {
        unwrap(await act(sender, value === 3 ? { type: 'bid' } : { type: 'answer', response: 'raise' }));
        await waitFor(() => players.every(peer => peer.view?.table?.bid?.value === value));
        const bid = host.view!.table!.bid!;
        assert.equal(bid.seat, sender.view!.seat);
        await waitFor(() => spectator.spectating?.table?.bid?.id === bid.id);
        assert(!requests.has(bid.id));
        requests.add(bid.id);
        for (const peer of players) {
          assert.equal(peer.view!.table!.bid!.id, bid.id);
          assert(peer.view!.table!.bid!.ageMs >= 0);
        }
      }
      unwrap(await act(caller, { type: 'answer', response: 'fold' }));
      const outcome = await waitFor(() => host.view?.table?.number === hand && host.view.table.result && host.view.table);
      assert.equal(outcome.result!.points, 9);
      if (outcome.winner !== null) break;
    }
    assert.notEqual(host.view!.table!.winner, null);
    assert.equal(Math.max(...host.view!.table!.score), 12);
    await waitFor(() => spectator.spectating?.table?.score.includes(12));
    for (const peer of players) unwrap(await act(peer, { type: 'rematch' }));
    await waitFor(() => players.every(peer => peer.view?.table?.score.every(score => score === 0) && peer.view.reactions.length === 0));
    unwrap(await act(players.at(-1)!, { type: 'leave' }));
    await waitFor(() => host.view?.table === null && host.view.players.length === size - 1);
    await waitFor(() => spectator.spectating?.table === null);

    unwrap(await act(spectator, { type: 'leave' }));
    assert.equal((await whisper(spectator, { seat: host.view!.seat, text: 'Depois de sair' })).ok, false);
    const nextSpectator = await connect();
    unwrap(await watch(nextSpectator));
    const closed = once(nextSpectator.socket, 'spectatorClosed');
    for (const player of players.slice(0, -1)) unwrap(await act(player, { type: 'leave' }));
    await closed;
    assert.equal((await watch(spectator)).ok, false);
  });
}
