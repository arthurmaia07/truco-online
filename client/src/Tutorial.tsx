import { useState } from 'react';
import { ArrowLeft, BookOpen, RotateCcw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { strength } from '../../shared/cards.js';
import { ranks } from '../../shared/protocol.js';
import type { Card } from '../../shared/protocol.js';
import { Brand } from './Brand.js';
import { cardName, PlayingCard } from './Cards.js';
import { CardGuide } from './CardGuide.js';

const exercises: { vira: Card; cards: [Card, Card]; explanation: string }[] = [
  { vira: { rank: '5', suit: '♦' }, cards: [{ rank: '3', suit: '♣' }, { rank: '6', suit: '♦' }],
    explanation: 'Com vira 5, todo 6 é manilha e vence qualquer carta comum.' },
  { vira: { rank: '3', suit: '♠' }, cards: [{ rank: '4', suit: '♣' }, { rank: '4', suit: '♥' }],
    explanation: 'Depois do 3, a manilha volta ao 4. Entre manilhas, paus vence copas.' },
  { vira: { rank: '7', suit: '♠' }, cards: [{ rank: 'A', suit: '♦' }, { rank: 'A', suit: '♣' }],
    explanation: 'Com vira 7, a manilha é Q. As duas cartas de valor A têm a mesma força, independentemente do naipe.' },
];

function Exercise({ example }: { example: typeof exercises[number] }) {
  const [answer, setAnswer] = useState<number | null>(null);
  const [first, second] = example.cards.map(card => strength(card, example.vira));
  const correct = first === second ? 2 : first > second ? 0 : 1;
  return <div className="exercise">
    <div className="exercise-vira"><PlayingCard card={example.vira} /><span>Vira · {cardName(example.vira)}</span></div>
    <div className="exercise-options" role="group" aria-label="Qual carta vence?">
      {example.cards.map((card, index) => <button key={cardName(card)} aria-pressed={answer === index} onClick={() => setAnswer(index)}>
        <PlayingCard card={card} /><span>{cardName(card)}</span>
      </button>)}
      <button aria-pressed={answer === 2} onClick={() => setAnswer(2)}>Empate</button>
    </div>
    <p className={answer === correct ? 'correct' : ''} role="status">
      {answer === null ? 'Escolha uma opção.' : `${answer === correct ? 'Acertou!' : 'Boa tentativa!'} ${example.explanation}`}
    </p>
    {answer !== null && <button className="text-button" onClick={() => setAnswer(null)}><RotateCcw size={15} /> Tentar de novo</button>}
  </div>;
}

export function Tutorial() {
  return <main className="shell tutorial">
    <Link className="tutorial-link" to="/"><ArrowLeft size={18} /> Voltar ao jogo</Link>
    <header><Brand /><h1><BookOpen aria-hidden="true" /> Como jogar</h1>
      <p>Truco Paulista em 1×1 ou 2×2. A primeira equipe a chegar a 12 pontos vence.</p></header>
    <section><h2>A mesa e as cartas</h2>
      <p>Em 2×2, parceiros sentam em lados opostos. Cada jogador recebe três cartas de um baralho de 40, sem 8, 9, 10 ou coringas. Quem distribui muda a cada mão, e o próximo lugar joga primeiro.</p>
      <p>Ordem comum, da mais fraca para a mais forte: <strong>{ranks.join(' › ')}</strong>. O valor seguinte ao da vira vira manilha, voltando do 3 ao 4. Toda manilha vence as comuns. Entre manilhas, a ordem é ouros ♦, espadas ♠, copas ♥ e paus ♣.</p>
      <CardGuide vira={{ rank: '5', suit: '♦' }} />
    </section>
    <section><h2>Rodadas e empates</h2>
      <p>Cada jogador baixa uma carta na sua vez. A maior vence a rodada e quem a jogou abre a próxima. Se as maiores forem de adversários, a rodada empata e quem jogou a primeira das maiores abre. Se forem de parceiros, a rodada é deles.</p>
      <p>Duas vitórias fecham a mão. Se uma das duas primeiras empatar, quem ganhou a outra leva. Se as duas empatarem, a terceira decide. Se cada lado vencer uma e a terceira empatar, vence quem ganhou a primeira. Três empates rendem zero.</p>
      <p>Da segunda rodada em diante, você pode baixar carta coberta. Ela fica oculta e não tem força. Uma rodada só de cobertas empata.</p>
    </section>
    <section><h2>Truco, Seis, Nove e Doze</h2>
      <p>A mão vale 1. Na sua vez, antes de baixar, você pode pedir Truco para subir a 3. O outro lado pode aceitar, correr ou aumentar. A sequência é <strong>1 → 3 → 6 → 9 → 12</strong>.</p>
      <p>Aceitar fixa o valor pedido e devolve a vez a quem precisava jogar. Correr dá ao lado que pediu o valor anterior. Aumentar aceita o pedido anterior e passa a decisão à outra equipe. Depois de um pedido aceito, o lado que pediu por último precisa aguardar um aumento do outro lado.</p>
    </section>
    <section><h2>Mão de onze e mão de ferro</h2>
      <p>Se só um lado tem 11, ele decide se joga valendo 3 ou corre e entrega 1 ponto. Em duplas, os parceiros desse lado veem as cartas um do outro enquanto decidem. Ninguém pode aumentar.</p>
      <p>Em 11 a 11, a mão vale 1. A vira aparece, mas cada jogador escolhe entre as próprias cartas fechadas. Elas são reveladas ao jogar e valem normalmente. Não há aumentos nem carta coberta voluntária. Se as três rodadas empatarem, outra mão de ferro decide.</p>
    </section>
    <section><h2>Qual carta vence?</h2>
      <div className="exercises">{exercises.map(example => <Exercise key={example.vira.rank} example={example} />)}</div>
    </section>
  </main>;
}
