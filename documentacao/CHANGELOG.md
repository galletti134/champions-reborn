# Histórico de versões

## 1.1 — correções (sem mudar balanceamento nem save)

Corrigido:
- Mundos 6, 7 e 8 (fases 51–80) agora têm cenário (Ruínas, Caverna de Cristal, Céu Celestial).
- Brann, Nyx e Zara agora aparecem na batalha e no painel de heróis (os sprites não eram carregados).
- Botão MAPA agora abre o mapa dos mundos (antes só fechava painéis).
- MELHORIAS e STATUS viraram dois painéis diferentes. STATUS mostra DPS, dano, crítico,
  aliados, melhor fase, mundo mais longe, inimigos derrotados e melhor combo.
- 8 aliados cabem na tela sem sobreposição (fileira de trás menor e desenhada antes).
- `enemy.scale` não é mais `NaN`.
- Removidos os resíduos de "magia" (ids e tecla M abrindo painel sem título).
- `bundle.py` grava em `jogo/` e para com erro se faltar asset ou se o `art.js` mudar.
- Scripts de simulação rodam de qualquer pasta.
- Capturas de tela refeitas com o jogo atual.

Não mudou: fórmulas, custos, DPS, tempo de chefe, chave de save (`champions_reborn_v3`).
O progresso salvo continua válido.

## 1.0
Versão recebida: 8 mundos, 9 personagens, chefe com timer, crítico, autosave.
