# Xadrez

Jogo de xadrez para navegador, feito em HTML, CSS e JavaScript puro — sem dependências.

## Recursos

- Todas as regras: roque, en passant, promoção (com escolha da peça), xeque, xeque-mate e afogamento
- Empates por material insuficiente, regra dos 50 lances e tripla repetição
- Modo contra o computador ou 2 jogadores no mesmo dispositivo
- 5 bots de níveis diferentes:
  1. **Iniciante** — olha só um lance à frente e erra bastante de propósito
  2. **Fácil** — olha um lance à frente, com erros ocasionais
  3. **Médio** — olha dois lances à frente
  4. **Difícil** — olha até quatro lances à frente (no máximo ~3 s por lance)
  5. **Mestre** — pensa até ~5 s por lance, cada vez mais fundo, e conhece aberturas
- Modos de tempo com relógio para os dois lados: sem relógio, Bullet (1 min, 2+1), Blitz (3 min, 3+2, 5 min), Rápido (10 min, 15+10) e Clássico (30 min). Quem zera o relógio perde. O relógio começa depois do primeiro lance das brancas, e o bot dosa o próprio tempo.
- Histórico de lances em notação algébrica, peças capturadas, desfazer lance e girar o tabuleiro (para jogar de pretas contra o computador)

## Como jogar

Abra o `index.html` no navegador, ou sirva a pasta com qualquer servidor estático:

```bash
python -m http.server 8000
```

e acesse http://localhost:8000.

Clique numa peça para ver os lances possíveis e clique no destino para mover.
