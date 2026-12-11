# Truco Besties 3.0 Pro Max

Truco Paulista em tempo real para dois ou quatro jogadores. Cada pessoa entra com um apelido e o código da mesa ou abre um convite. A mesa inclui placar, sons que podem ser silenciados e revanche por consenso. A sala de espera tem chat de texto. Durante a partida 2×2, a comunicação passa a ser por emojis privados da dupla.

## Tecnologias e estrutura

| Diretório | Conteúdo |
| --- | --- |
| `client/` | React, TypeScript, Vite, Tailwind CSS, React Router e Socket.IO Client. Os componentes da mesa e do lobby ficam em `client/src`. |
| `server/` | Node.js, TypeScript, Express e Socket.IO. `game.ts` implementa as regras sem dependência de rede. `rooms.ts` gerencia sessões, valida ações e envia uma visão individual da mesa. |
| `shared/` | Tipos, eventos e constantes usados pelo cliente e pelo servidor. |

## Executar localmente

Com Node.js 22 ou superior, execute na raiz:

```sh
npm ci
npm run dev
```

Abra [localhost:5173](http://localhost:5173). Crie uma sala e abra o convite em outra aba sem duplicar a aba atual. Cada aba nova pode assumir um lugar. A sessão é mantida ao recarregar a mesma aba. Em 2×2, lugares opostos são parceiros. Antes do início, cada jogador pode ocupar um lugar vazio. Quem criou a sala também pode trocar de lugar com um jogador da equipe oposta para acertar as duplas com a mesa cheia.

Os padrões locais funcionam sem arquivos de ambiente. Para personalizá-los, copie `.env.example` para `.env` e `client/.env.example` para `client/.env`.

| Variável | Onde definir | Padrão |
| --- | --- | --- |
| `PORT` | Servidor | `3001` localmente. Em produção, use a porta fornecida pelo Render. |
| `CLIENT_ORIGINS` | Servidor | `http://localhost:5173`. Aceita várias origens exatas separadas por vírgulas, incluindo protocolo e porta quando aplicável. |
| `VITE_SERVER_URL` | Cliente, durante o build | `http://localhost:3001`. Em produção, use o endereço HTTPS público do backend. |

## Modo espectador

Abra o link de uma sala ou informe seu código e clique em **Assistir à partida**. Até 30 espectadores por sala podem acompanhar partidas 1×1 e 2×2, inclusive com todas as vagas ocupadas. A mesa mostra o placar, as cartas abertas, as mãos de todos os jogadores e os pedidos de aposta em tempo real. Quem tem o link também pode assistir em outra aba e ver as mãos. As cartas jogadas cobertas e as conversas continuam ocultas na visão de espectador. Recarregar a aba retoma o modo espectador enquanto a sala existir.

### Chat privado durante a partida

Em **Chat privado**, o espectador escolhe um jogador pelo nome e pode enviar uma dica mesmo durante a mão. O jogador encontra a conversa no mesmo painel e pode responder. Cada mensagem vai apenas ao jogador escolhido e ao espectador que iniciou aquela conversa. O chat aceita até 300 caracteres por mensagem. O histórico fica na aba e é descartado ao sair da sala, recarregar a página ou encerrar a partida.

## Tutorial, guia e emojis

- **Como jogar** abre o tutorial com exemplos interativos de manilhas, força e empate. O tutorial e o guia usam a mesma hierarquia do servidor.
- **Guia de cartas** fica no canto superior da mesa e atualiza as manilhas conforme a vira. Ele mostra a ordem dos naipes e a carta comum mais forte e mais fraca da mão.
- **Emojis da dupla** abre o seletor perto da sua mão em partidas 2×2. O servidor aceita apenas os 20 emojis do seletor, com um intervalo mínimo de um segundo por sessão. Os adversários não recebem os eventos que contêm as reações da dupla.
- A dupla tem um histórico de até 20 reações da partida. Você pode silenciar as notificações recebidas e continuar consultando o histórico. Uma revanche começa com o histórico vazio.

## Regras da mesa

- O baralho tem 40 cartas, sem 8, 9, 10 ou coringas. Cada jogador recebe três. A ordem crescente é 4, 5, 6, 7, Q, J, K, A, 2, 3. O valor seguinte à vira vira manilha, voltando ao 4 depois do 3. Entre manilhas, a ordem crescente de naipes é ouros, espadas, copas e paus. Os outros valores empatam independentemente do naipe.
- Quem distribui muda a cada mão e o próximo lugar abre a primeira rodada. Quem joga a carta mais forte abre a rodada seguinte. Quando as maiores empatam, abre quem colocou uma delas primeiro. Cartas mais fortes iguais de parceiros dão a rodada à dupla.
- Duas rodadas ganhas fecham a mão. Um empate entre as duas primeiras favorece quem ganhou a outra. Dois empates deixam a terceira decidir. Se cada equipe ganhar uma e a terceira empatar, vence quem ganhou a primeira. Três empates valem zero.
- Pode-se cobrir uma carta a partir da segunda rodada. Ela fica sem valor e seu conteúdo permanece oculto. Uma rodada só de cobertas empata. Após empate na primeira rodada, o jogador continua livre para escolher sua carta.
- A mão começa valendo 1. Na vez de jogar, antes de baixar a carta, pode-se pedir Truco (3). A equipe desafiada pode aceitar, correr ou subir para 6, 9 e 12. Subir aceita o valor anterior. Quem pede recebe o valor anterior se o outro lado correr. Depois de aceitar, a vez continua com o jogador que precisava baixar a carta. A equipe que fez o último pedido aceito precisa aguardar um aumento da outra equipe para voltar a aumentar.
- Quando só uma equipe tem 11, ela decide se joga por 3 ou entrega 1 ao adversário. Em 2×2, seus integrantes veem a mão do parceiro durante a decisão. As duas equipes ficam sem aumentos.
- Em 11 a 11, a mão de ferro vale 1 e as cartas próprias ficam fechadas até serem jogadas, quando passam a valer normalmente. A vira fica à vista e os aumentos ficam desativados. Três empates levam a outra mão de ferro.
- O primeiro lado a alcançar 12 vence. A mesa usa uma partida por vez e a revanche depende de todos os jogadores.

Esta mesa segue a variante recreativa com cartas cobertas a partir da segunda rodada, mão de ferro às cegas e desempate pela ordem das rodadas. A regra de perda em empate por trucar sobre carta exposta aparece em regulamentos de torneio e fica fora desta variante. [Regulamento da UFFS](https://site-antigo-2025.uffs.edu.br/pastas-ocultas/bd/pro-reitoria-de-assuntos-estudantis/arquivos/regulamento-truco-paulista/%40%40download/file) · [Regulamento da CAASP](https://www.caasp.org.br/siteold/JAP/doc/Regulamentos/Truco/Regulamento.pdf)

## Testes e build

```sh
npm test
npm run lint
npm run build
```

Os testes de regras cobrem distribuição, hierarquia, manilhas, turnos, empates, apostas, pontuação, mão de onze, mão de ferro e vitória. Os testes de integração abrem servidores locais e conectam dois e quatro clientes por WebSocket para jogar partidas completas, testar chat, retomar uma sessão, verificar a visão privada, jogar carta coberta, pedir revanche e confirmar que só a dupla recebe emojis válidos, com proteção contra spam.

O build gera `client/dist/` e `dist-server/`. Para iniciar o servidor compilado, execute `npm start`.

## Publicar no Render e na Vercel

1. Envie o projeto para um repositório Git e conecte-o ao Render como Blueprint usando `render.yaml`. Mantenha uma instância. O serviço usa `npm ci --include=dev && npm run build:server`, inicia com `npm start` e responde em `/health`.
2. No Render, configure `CLIENT_ORIGINS` com o domínio HTTPS da Vercel. Se ainda estiver escolhendo esse domínio, atualize a variável assim que o endereço definitivo existir. Use apenas a origem, sem barra final ou caminho.
3. Na Vercel, importe o mesmo repositório com a raiz do projeto na raiz do repositório. Configure `VITE_SERVER_URL` com a URL HTTPS pública do Render. O `vercel.json` configura o build, a pasta publicada e a rota direta `/sala/:code`.
4. Acesse `/health` no Render e confirme que retorna `{"ok":true}`. Abra a URL da Vercel, crie uma mesa e mande o link a alguém em outra rede. O cliente conecta direto ao Render em `/socket.io/`, com negociação de WebSocket seguro e fallback para polling HTTP. A origem da Vercel precisa constar em `CLIENT_ORIGINS` para pares de domínios personalizados e ambientes de preview. Alterar `VITE_SERVER_URL` exige um novo build.

[WebSockets no Render](https://render.com/docs/websocket) · [Blueprints no Render](https://render.com/docs/blueprint-spec) · [Vite na Vercel](https://vercel.com/docs/frameworks/frontend/vite)

## Limitações

- Salas, chat e partidas vivem na memória de uma única instância. Reinícios, suspensão do processo e deploys encerram as sessões.
- Uma queda de conexão pausa as jogadas e reserva o lugar por cinco minutos. O token aleatório fica no armazenamento da aba e permite recarregar ou reconectar nessa aba. Sair voluntariamente ou deixar a reserva vencer encerra a partida e libera o lugar.
- O código é o convite da mesa. Qualquer pessoa com um código válido pode ocupar um lugar livre antes do início. Cada jogador recebe apenas suas cartas, a vira, as jogadas abertas e, na decisão da mão de onze, as cartas do parceiro elegível.
