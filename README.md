# Xadrez

Jogo de xadrez para navegador, feito em HTML, CSS e JavaScript puro — sem dependências.

## Recursos

- Todas as regras: roque, en passant, promoção (com escolha da peça), xeque, xeque-mate e afogamento
- Empates por material insuficiente, regra dos 50 lances e tripla repetição
- Modo contra o computador (3 níveis de dificuldade) ou 2 jogadores no mesmo dispositivo
- Histórico de lances em notação algébrica, peças capturadas, desfazer lance e girar o tabuleiro (para jogar de pretas contra o computador)

## Como jogar

Abra o `index.html` no navegador, ou sirva a pasta com qualquer servidor estático:

```bash
python -m http.server 8000
```

e acesse http://localhost:8000.

Clique numa peça para ver os lances possíveis e clique no destino para mover.
