import { randomBytes, randomInt } from 'node:crypto';
import type { Server, Socket } from 'socket.io';
import type { ClientEvents, Message, Reply, ServerEvents, Session } from '../../shared/protocol.js';
import { emojiInterval, partnerEmojis, teamOf } from '../../shared/protocol.js';
import type { PartnerReaction } from '../../shared/protocol.js';
import { assertRule, Game } from './game.js';

type Connection = Socket<ClientEvents, ServerEvents>;
type Member = { token: string; name: string; seat: number; socket?: Connection; expiry?: NodeJS.Timeout; lastReaction?: number };
type Room = {
  code: string;
  size: 2 | 4;
  members: Member[];
  spectators: Set<Connection>;
  game?: Game;
  messages: Message[];
  reactions: [PartnerReaction[], PartnerReaction[]];
  rematch: Set<Member>;
  timer?: NodeJS.Timeout;
  expires?: NodeJS.Timeout;
};

function record(value: unknown): Record<string, unknown> {
  assertRule(typeof value === 'object' && value !== null, 'Dados inválidos.');
  return value as Record<string, unknown>;
}

function clean(value: unknown, limit: number, label: string) {
  assertRule(typeof value === 'string', label + ' inválido.');
  const text = value.trim();
  assertRule(text.length > 0 && text.length <= limit, label + ' inválido.');
  return text;
}

function respond<T>(ack: (reply: Reply<T>) => void, work: () => T) {
  if (typeof ack !== 'function') return;
  try {
    ack({ ok: true, data: work() });
  } catch (error) {
    ack({ ok: false, error: error instanceof Error ? error.message : 'Não foi possível realizar a ação.' });
  }
}

export function registerRooms(io: Server<ClientEvents, ServerEvents>, handDelay = 2400) {
  const rooms = new Map<string, Room>();
  let messageId = 0;

  function roster(room: Room) {
    return room.members.map(({ name, seat, socket }) => ({ name, seat, online: Boolean(socket) }));
  }

  function spectatorView(room: Room) {
    return { code: room.code, size: room.size, players: roster(room), table: room.game?.publicView() ?? null };
  }

  function publish(room: Room, team?: 0 | 1) {
    const players = roster(room);
    for (const member of room.members) {
      if (team !== undefined && teamOf(member.seat) !== team) continue;
      member.socket?.emit('room', {
        code: room.code, size: room.size, players, seat: member.seat, host: room.members[0].seat,
        table: room.game?.view(member.seat) ?? null, messages: room.game ? [] : room.messages,
        reactions: room.reactions[teamOf(member.seat)],
        rematch: [...room.rematch].map(player => player.seat),
      });
    }
    if (team === undefined && room.spectators.size) {
      const view = spectatorView(room);
      for (const spectator of room.spectators) spectator.emit('spectating', view);
    }
  }

  function discard(room: Room) {
    clearTimeout(room.timer);
    clearTimeout(room.expires);
    for (const member of room.members) clearTimeout(member.expiry);
    rooms.delete(room.code);
    for (const spectator of room.spectators) spectator.emit('spectatorClosed');
    room.spectators.clear();
  }

  function advance(room: Room) {
    if (!room.game?.result || room.game.winner !== null || room.timer) return;
    if (room.members.some(member => !member.socket)) return;
    room.timer = setTimeout(() => {
      room.timer = undefined;
      if (room.members.some(member => !member.socket)) return;
      room.game?.nextHand();
      publish(room);
    }, handDelay);
    room.timer.unref();
  }

  io.on('connection', socket => {
    let active: { room: Room; member: Member } | undefined;
    let watching: string | undefined;
    let attempts = 0;
    let windowStart = Date.now();

    function limit() {
      if (Date.now() - windowStart >= 10_000) {
        attempts = 0;
        windowStart = Date.now();
      }
      assertRule(++attempts <= 60, 'Muitas ações. Aguarde alguns segundos.');
    }

    function stopWatching() {
      if (watching) rooms.get(watching)?.spectators.delete(socket);
      watching = undefined;
    }

    function attach(room: Room, member: Member): Session {
      assertRule(!active || (active.room === room && active.member === member), 'Saia da sala atual primeiro.');
      stopWatching();
      const previous = member.socket;
      clearTimeout(member.expiry);
      member.socket = socket;
      active = { room, member };
      if (previous && previous !== socket) previous.disconnect();
      clearTimeout(room.expires);
      publish(room);
      advance(room);
      return { code: room.code, token: member.token };
    }

    function add(room: Room, name: string) {
      assertRule(!active, 'Saia da sala atual primeiro.');
      assertRule(!room.game && room.members.length < room.size, 'A sala está cheia ou a partida já começou.');
      const seat = Array.from({ length: room.size }, (_, index) => index)
        .find(index => !room.members.some(member => member.seat === index))!;
      const member = { token: randomBytes(32).toString('hex'), name, seat };
      room.members.push(member);
      return attach(room, member);
    }

    socket.on('create', (input, ack) => respond(ack, () => {
      limit();
      assertRule(!active && rooms.size < 1000, 'Não foi possível criar outra sala.');
      const { name, size } = record(input);
      const nickname = clean(name, 24, 'Apelido');
      assertRule(size === 2 || size === 4, 'Modalidade inválida.');
      let code: string;
      do code = String(randomInt(100000, 1000000)); while (rooms.has(code));
      const room: Room = { code, size, members: [], spectators: new Set(), messages: [], reactions: [[], []], rematch: new Set() };
      rooms.set(code, room);
      return add(room, nickname);
    }));

    socket.on('join', (input, ack) => respond(ack, () => {
      limit();
      const { code, name } = record(input);
      assertRule(typeof code === 'string' && /^\d{6}$/.test(code), 'Informe um código de seis dígitos.');
      const room = rooms.get(code);
      assertRule(room, 'Sala não encontrada.');
      return add(room, clean(name, 24, 'Apelido'));
    }));

    socket.on('watch', (input, ack) => respond(ack, () => {
      limit();
      assertRule(!active, 'Saia da mesa como jogador antes de assistir.');
      const { code } = record(input);
      const room = typeof code === 'string' && /^\d{6}$/.test(code) ? rooms.get(code) : undefined;
      assertRule(room, 'Sala não encontrada.');
      assertRule(room.spectators.has(socket) || room.spectators.size < 30, 'A sala atingiu o limite de espectadores.');
      stopWatching();
      watching = room.code;
      room.spectators.add(socket);
      socket.emit('spectating', spectatorView(room));
      return undefined;
    }));

    socket.on('resume', (input, ack) => respond(ack, () => {
      limit();
      const { code, token } = record(input);
      const room = typeof code === 'string' ? rooms.get(code) : undefined;
      const member = room?.members.find(player => player.token === token);
      assertRule(room && member, 'Sessão expirada ou sala encerrada.');
      return attach(room, member);
    }));

    socket.on('action', (input, ack) => respond(ack, () => {
      limit();
      const action = record(input);
      if (watching) {
        assertRule(action.type === 'leave', 'Espectadores só podem assistir à partida.');
        stopWatching();
        return undefined;
      }
      assertRule(active && active.member.socket === socket, 'Entre em uma sala primeiro.');
      const { room, member } = active;
      const game = room.game;
      switch (action.type) {
        case 'leave':
          member.socket = undefined;
          room.members = room.members.filter(player => player !== member);
          room.game = undefined;
          room.reactions = [[], []];
          room.rematch.clear();
          clearTimeout(room.timer);
          room.timer = undefined;
          active = undefined;
          if (!room.members.length || !room.members.some(player => player.socket)) discard(room);
          break;
        case 'seat': {
          const { seat } = action;
          assertRule(!game && typeof seat === 'number' && Number.isInteger(seat) &&
            seat >= 0 && seat < room.size && !room.members.some(player => player !== member && player.seat === seat),
          'Lugar indisponível.');
          member.seat = seat;
          break;
        }
        case 'swap': {
          const target = room.members.find(player => player.seat === action.seat);
          assertRule(!game && room.members[0] === member && target && target !== member,
            'Apenas quem criou a sala pode trocar lugares ocupados.');
          [target.seat, member.seat] = [member.seat, target.seat];
          break;
        }
        case 'start':
          assertRule(!game && room.members[0] === member && room.members.length === room.size &&
            room.members.every(player => player.socket), 'A mesa precisa estar completa e conectada.');
          room.game = new Game(room.size);
          break;
        case 'emoji': {
          assertRule(game && game.winner === null && room.size === 4, 'Os emojis estão disponíveis durante partidas em duplas.');
          const emoji = partnerEmojis.find(value => value === action.emoji);
          assertRule(emoji && Object.keys(action).length === 2, 'Emoji inválido.');
          const now = Date.now();
          assertRule(member.lastReaction === undefined || now - member.lastReaction >= emojiInterval,
            'Aguarde um segundo entre os emojis.');
          member.lastReaction = now;
          const team = teamOf(member.seat);
          const reaction: PartnerReaction = { id: ++messageId, emoji, seat: member.seat, at: now };
          room.reactions[team] = [...room.reactions[team], reaction].slice(-20);
          publish(room, team);
          return undefined;
        }
        case 'chat':
          assertRule(!game, 'O chat de texto está disponível na sala de espera.');
          room.messages.push({ id: ++messageId, name: member.name, text: clean(action.text, 250, 'Mensagem') });
          room.messages = room.messages.slice(-60);
          break;
        case 'rematch':
          assertRule(game && game.winner !== null, 'A partida ainda está em andamento.');
          room.rematch.add(member);
          if (room.members.every(player => room.rematch.has(player))) {
            room.game = new Game(room.size);
            room.reactions = [[], []];
            room.rematch.clear();
          }
          break;
        case 'play':
        case 'bid':
        case 'answer':
          assertRule(game && room.members.every(player => player.socket), 'Aguarde todos os jogadores se conectarem.');
          if (action.type === 'bid') game.requestBid(member.seat);
          if (action.type === 'play') {
            assertRule(typeof action.index === 'number' && typeof action.covered === 'boolean', 'Jogada inválida.');
            game.play(member.seat, action.index, action.covered);
          }
          if (action.type === 'answer') {
            const { response } = action;
            assertRule(response === 'accept' || response === 'raise' || response === 'fold', 'Resposta inválida.');
            game.answer(member.seat, response);
          }
          break;
        default:
          throw new Error('Ação inválida.');
      }
      publish(room);
      advance(room);
      return undefined;
    }));

    socket.on('disconnect', () => {
      stopWatching();
      if (!active || active.member.socket !== socket) return;
      const { room, member } = active;
      member.socket = undefined;
      member.expiry = setTimeout(() => {
        if (member.socket || rooms.get(room.code) !== room || !room.members.includes(member)) return;
        room.members = room.members.filter(player => player !== member);
        room.game = undefined;
        room.reactions = [[], []];
        room.rematch.clear();
        clearTimeout(room.timer);
        room.timer = undefined;
        if (!room.members.some(player => player.socket)) discard(room);
        else publish(room);
      }, 5 * 60_000);
      member.expiry.unref();
      if (!room.members.some(player => player.socket)) {
        room.expires = setTimeout(() => discard(room), 5 * 60_000);
        room.expires.unref();
      }
      publish(room);
    });
  });
}
