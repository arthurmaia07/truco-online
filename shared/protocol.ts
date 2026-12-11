export const ranks = ['4', '5', '6', '7', 'Q', 'J', 'K', 'A', '2', '3'] as const;
export const suits = ['♦', '♠', '♥', '♣'] as const;
export type Card = { rank: typeof ranks[number]; suit: typeof suits[number] };
export const partnerEmojis = ['👍', '👎', '😂', '😎', '😡', '😬', '😱', '🤔', '🤫', '🔥', '👀', '💪', '🤝', '❤️', '💀', '🙏', '🎉', '😏', '😭', '🤦'] as const;
export type PartnerEmoji = typeof partnerEmojis[number];
export type PartnerReaction = { id: number; seat: number; emoji: PartnerEmoji; at: number };
export const emojiInterval = 1000;

export type Team = 0 | 1;
export type Stake = 1 | 3 | 6 | 9 | 12;
export type Bid = {
  id: string;
  by: Team;
  seat: number;
  value: Exclude<Stake, 1>;
  ageMs: number;
};
export type Play = { seat: number; card: Card | null };
export type Round = { plays: Play[]; winner: Team | null };
export type Message = { id: number; name: string; text: string };
export const privateMessageMaxLength = 300;
export type PrivateMessageInput = { seat: number; text: string } | { spectatorId: string; text: string };
export type PrivateMessage = {
  id: number;
  seat: number;
  spectatorId: string;
  spectatorName: string;
  from: 'player' | 'spectator';
  text: string;
};
export type Player = { name: string; seat: number; online: boolean };
export type PublicTable = {
  number: number;
  score: [number, number];
  dealer: number;
  turn: number;
  vira: Card;
  counts: number[];
  rounds: Round[];
  plays: Play[];
  stake: Stake;
  bid: Bid | null;
  eleven: Team | null;
  iron: boolean;
  result: { winner: Team | null; points: number; reason: 'cartas' | 'recusa' } | null;
  winner: Team | null;
};
export type Table = PublicTable & { hand: (Card | null)[]; partnerHand: Card[]; canBid: boolean };
export type SpectatorTable = PublicTable & { hands: Card[][] };
export type SpectatorView = {
  code: string;
  size: 2 | 4;
  players: Player[];
  table: SpectatorTable | null;
};
export type RoomView = {
  code: string;
  size: 2 | 4;
  players: Player[];
  seat: number;
  host: number;
  table: Table | null;
  messages: Message[];
  rematch: number[];
  reactions: PartnerReaction[];
};
export type Action =
  | { type: 'seat' | 'swap'; seat: number }
  | { type: 'start' | 'bid' | 'leave' | 'rematch' }
  | { type: 'play'; index: number; covered: boolean }
  | { type: 'answer'; response: 'accept' | 'raise' | 'fold' }
  | { type: 'chat'; text: string }
  | { type: 'emoji'; emoji: PartnerEmoji };
export type Reply<T = undefined> = { ok: true; data: T } | { ok: false; error: string };
export type Session = { code: string; token: string };
export interface ClientEvents {
  create: (input: { name: string; size: 2 | 4 }, ack: (reply: Reply<Session>) => void) => void;
  join: (input: { code: string; name: string }, ack: (reply: Reply<Session>) => void) => void;
  watch: (input: { code: string }, ack: (reply: Reply) => void) => void;
  resume: (input: Session, ack: (reply: Reply<Session>) => void) => void;
  privateMessage: (input: PrivateMessageInput, ack: (reply: Reply) => void) => void;
  action: (action: Action, ack: (reply: Reply) => void) => void;
}
export interface ServerEvents {
  room: (room: RoomView) => void;
  spectating: (room: SpectatorView) => void;
  spectatorClosed: () => void;
  privateMessage: (message: PrivateMessage) => void;
}
export const teamOf = (seat: number): Team => seat % 2 === 0 ? 0 : 1;
export const otherTeam = (team: Team): Team => team === 0 ? 1 : 0;
export const stakeNames = { 1: 'Um', 3: 'Truco', 6: 'Seis', 9: 'Nove', 12: 'Doze' };
