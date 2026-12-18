# Meowtch Point

Jogo de tênis com gatos (Mochi contra Stache), em pixel art no estilo dos jogos de tênis do NES.
TypeScript + Vite + Canvas 2D, sem engine.

```bash
npm install
npm run dev     # http://localhost:5173
npm run build   # gera dist/ (arquivos estáticos)
```

## Publicação

O jogo roda no GitHub Pages. A cada push na `master`, o workflow
`.github/workflows/deploy.yml` faz o build e publica a pasta `dist/`. Em
Settings → Pages, o campo Source precisa estar em **GitHub Actions**.

## Controles

| Tecla | Ação |
|---|---|
| Setas / WASD | Mover o gato; no momento da rebatida, mirar (esq./dir. = direção, cima/baixo = bola funda/curta) |
| Z / J / Espaço | Jogar a bola pra cima e sacar (bater no alto da bola = saque melhor); rebater |
| X / K | Lob |
| P / Esc | Pausa |
| M | Liga/desliga o som |

Controle de videogame (gamepad) também funciona.

Todos os textos do jogo estão em inglês.

## Cheat mode

Na tela de título, a linha **CHEATS** abre um prompt de código secreto. A
pergunta é sobre a praia do ano novo (sem diferença de maiúsculas, acentos ou
espaços extras). A resposta não está no código: `src/cheat.ts` guarda só um hash
dela (FNV-1a de 32 bits); para trocar a resposta, troque `ANSWER_HASH`.

Com o cheat ligado, o Mochi fica musculoso (faixa na cabeça e braços enormes),
os golpes saem bem mais rápidos e o saque sai pegando fogo, com tremida de tela.
Depois de desbloqueado, setas ou Z ligam e desligam o cheat no menu. Os
multiplicadores de velocidade ficam em `src/config.ts` (`CHEAT_*_BOOST`; saque e
golpes 2x, lob 1,3x). Uma bola k vezes mais rápida recebe k² de gravidade, como
um topspin exagerado: faz exatamente o mesmo caminho, só que k vezes mais rápido,
e por isso continua passando a rede e caindo dentro da quadra.

## Estrutura

- `src/game.ts`: máquina de estados da partida (saque, rally, pontos) e regras
- `src/ball.ts`: física da bola e cálculo de trajetória dos golpes
- `src/ai.ts`: oponente controlado pelo computador e níveis de dificuldade
- `src/human.ts`: controle do jogador
- `src/match.ts`: placar (15/30/40, iguais, vantagem, games, tie-break)
- `src/projection.ts`: câmera pseudo-3D (mundo em metros → pixels na tela)
- `src/render.ts`: desenho dos gatos, bola, efeitos (faísca e poeira), placar, telas e o modal do código
- `src/cheat.ts`: prompt do código secreto (digitação e validação)
- `src/fire.ts`: rastro de fogo da bola no saque do cheat mode
- `src/scenery.ts`: estádio: piso da quadra, arquibancadas, placas de publicidade, rede e torcida animada
- `src/art.ts`: pixel art (gatos normais e musculosos, raquete, bola, torcida, juiz, banco) e paleta de cores do NES
- `src/font.ts`: fonte bitmap de 5 px de altura (3 px de largura; M e W com 5)
- `src/audio.ts`: efeitos sonoros estilo chip do NES (Web Audio)

A resolução interna é 256x240 (a do NES), ampliada em escala inteira.
