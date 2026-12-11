import { useEffect, useRef, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { privateMessageMaxLength } from '../../shared/protocol.js';
import type { Player, PrivateMessage, PrivateMessageInput } from '../../shared/protocol.js';

export function PrivateChat({ watching, players, messages, disabled, send }: {
  watching: boolean;
  players: Player[];
  messages: PrivateMessage[];
  disabled: boolean;
  send: (input: PrivateMessageInput) => Promise<void>;
}) {
  const [selected, setSelected] = useState('');
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const contacts = watching
    ? players.map(player => ({ id: String(player.seat), name: player.name, online: player.online }))
    : [...new Map(messages.map(message => [message.spectatorId, message.spectatorName])).entries()]
      .map(([id, name]) => ({ id, name, online: true }));
  const contact = contacts.find(item => item.id === selected) ?? contacts[0];
  const conversation = messages.filter(message => contact?.id === (watching ? String(message.seat) : message.spectatorId));
  const lastMessage = conversation.at(-1)?.id;

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [contact?.id, lastMessage]);

  async function submit() {
    if (!contact?.online || !draft.trim() || sending) return;
    setSending(true);
    setError('');
    try {
      const text = draft.trim();
      await send(watching ? { seat: Number(contact.id), text } : { spectatorId: contact.id, text });
      setDraft('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível enviar a mensagem.');
    } finally {
      setSending(false);
    }
  }

  return <details className="panel private-chat">
    <summary><MessageCircle size={18} /> Chat privado
      {messages.length > 0 && <span aria-label={`${messages.length} mensagens`}>{messages.length}</span>}
    </summary>
    {contact ? <div className="private-chat-body">
      <label>Conversar com
        <select value={contact.id} disabled={sending} onChange={event => {
          setSelected(event.target.value);
          setDraft('');
          setError('');
        }}>
          {contacts.map(item => <option key={item.id} value={item.id}>
            {item.name}{item.online ? '' : ' (desconectado)'}
          </option>)}
        </select>
      </label>
      <div ref={log} className="private-chat-log" role="log" aria-label={`Conversa com ${contact.name}`}>
        {conversation.length === 0 && <p>Ainda sem mensagens nesta conversa.</p>}
        {conversation.map(message => {
          const mine = message.from === (watching ? 'spectator' : 'player');
          return <p key={message.id}><strong>{mine ? 'Você' : contact.name}</strong> {message.text}</p>;
        })}
      </div>
      <form onSubmit={event => { event.preventDefault(); void submit(); }}>
        <input aria-label="Mensagem privada" placeholder="Escreva uma mensagem" value={draft}
          maxLength={privateMessageMaxLength} disabled={disabled || sending || !contact.online}
          onChange={event => setDraft(event.target.value)} />
        <button disabled={disabled || sending || !contact.online || !draft.trim()}>Enviar</button>
      </form>
      {error && <p role="alert">{error}</p>}
    </div> : <p className="private-chat-body">Você pode responder quando um espectador enviar uma mensagem.</p>}
  </details>;
}
