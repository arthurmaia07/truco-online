import { useEffect, useState } from 'react';
import { Bell, BellOff, Smile, X } from 'lucide-react';
import { emojiInterval, partnerEmojis } from '../../shared/protocol.js';
import type { Action, PartnerReaction, RoomView } from '../../shared/protocol.js';

const notificationDuration = 3200;
const emojiLabels = ['Positivo', 'Negativo', 'Risada', 'Estiloso', 'Bravo', 'Tenso', 'Assustado', 'Pensando', 'Silêncio',
  'Fogo', 'De olho', 'Força', 'Parceria', 'Coração', 'Caveira', 'Por favor', 'Festa', 'Sorriso de canto', 'Choro', 'Mão no rosto'];

export function useEmojiNotifications(reactions: PartnerReaction[], seat: number) {
  const [muted, setMuted] = useState(() => localStorage.getItem('besties-emoji-muted') === 'true');
  const last = reactions.at(-1);
  const [expiredId, setExpiredId] = useState<number>();
  const id = last?.id;
  const at = last?.at;
  useEffect(() => {
    if (id === undefined || at === undefined) return;
    const timer = window.setTimeout(() => setExpiredId(id), Math.max(0, at + notificationDuration - Date.now()));
    return () => window.clearTimeout(timer);
  }, [id, at]);

  function toggle() {
    localStorage.setItem('besties-emoji-muted', String(!muted));
    setMuted(!muted);
  }
  const visible = last && last.id !== expiredId && last.at + notificationDuration > Date.now()
    && (!muted || last.seat === seat) ? last : undefined;
  return { muted, toggle, visible };
}

export function PartnerEmojis({ room, act, muted, toggle, disabled }: {
  room: RoomView; act: (action: Action, done?: () => void) => void; muted: boolean; toggle: () => void; disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [cooldown, setCooldown] = useState(false);
  useEffect(() => {
    if (!cooldown) return;
    const timer = window.setTimeout(() => setCooldown(false), emojiInterval);
    return () => window.clearTimeout(timer);
  }, [cooldown]);
  const received = (room.reactions ?? []).filter(reaction => reaction.seat !== room.seat);
  return <div className="emoji-control">
    <button type="button" className="emoji-toggle" aria-expanded={open}
      onClick={() => setOpen(!open)}><Smile size={18} /> Emojis da dupla</button>
    {open && <section className="emoji-picker" aria-label="Comunicação privada"
      onKeyDown={event => { if (event.key === 'Escape') setOpen(false); }}>
      <div className="emoji-heading"><h3>Só sua dupla</h3>
        <button type="button" aria-pressed={muted} aria-label="Silenciar notificações de emojis" onClick={toggle}>
          {muted ? <BellOff size={17} /> : <Bell size={17} />}</button>
        <button type="button" aria-label="Fechar emojis" onClick={() => setOpen(false)}><X size={17} /></button>
      </div>
      <div className="emoji-grid">{partnerEmojis.map((emoji, index) => <button type="button" key={emoji}
        aria-label={emojiLabels[index]} disabled={disabled || cooldown} onClick={() => {
          setCooldown(true);
          act({ type: 'emoji', emoji });
        }}>{emoji}</button>)}</div>
      <p>Recebidos</p>
      <div className="emoji-history" role={muted ? undefined : 'log'}>
        {received.length ? received.map(reaction => <span key={reaction.id}>{reaction.emoji}</span>) : 'Ainda sem emojis.'}
      </div>
    </section>}
  </div>;
}
