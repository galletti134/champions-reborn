# Histórico de versões

## 1.3.1 — toque em qualquer lugar

- Tocar em qualquer lugar livre da tela agora bate no inimigo (antes só valia tocar nele).
  Botões, painéis, botão BOSS e botão de som continuam funcionando normalmente.
- O ponto tocado ganha um anel e faíscas. Dano por toque e crítico não mudaram.

## 1.3 — animações, sons e vibração (só visual e áudio; balanceamento igual)

Animações:
- Entrada do chefe: tela escurece, ele cai do alto, a tela treme, aparece "CHEFE!" com o nome.
  Durante a entrada (1,9 s) o tempo de 20 s e os golpes ficam parados.
- Chefe furioso abaixo de 30% de vida: tom vermelho, balanço mais forte, faíscas e aviso "FÚRIA!".
- Morte: clarão, onda de impacto e moedas que voam até o contador de ouro (que agora "conta").
- Monstros comuns chegam andando e dão um pulinho; todo monstro treme ao apanhar.
- Aliados respiram, dão um passo à frente ao atacar e comemoram ao derrotar o chefe.
- Crítico com zoom rápido e número que treme; marcos de combo (25, 50...) com efeito.
- Troca de mundo: o cenário desliza e aparece a faixa do novo mundo. Vitória sobre o chefe
  mostra "CHEFE DERROTADO! / FASE CONCLUÍDA".
- Botões inferiores afundam ao tocar e brilham quando já dá para comprar algo.

Sons e vibração (sintetizados no código, sem arquivos de áudio):
- Efeitos de toque, crítico, cada tipo de ataque, moedas, morte, chefe, vitória, derrota e compras.
- Música de fundo por mundo (mais rápida e grave durante o chefe).
- Botão de alto-falante no canto do HUD liga/desliga som e vibração (chave própria `cr_mute`).
- Vibração no celular em crítico, chefe, fúria e derrota.
- O som só começa depois do primeiro toque (regra dos navegadores).

Correção: o flash de dano do monstro pintava um retângulo claro por cima do cenário; agora é
pintado só sobre o sprite.

Não mudou: fórmulas, custos, DPS, tempo do chefe, save. A simulação (`sim3.js`) continua com os
chefes entre 89% e 98% dos 20 s.

## 1.2 — combate individual dos aliados

Novo:
- Cada aliado ataca no próprio ritmo e com o próprio tipo de ataque:
  flecha (Lyra), orbe (Eldrin, Siria, Nyx), adaga (Vex) e golpe (Malok, Brann, Zara).
- Cada golpe tem projétil, número de dano colorido e efeito de impacto.
- Dano por golpe = DPS do herói x intervalo do ataque, então o DPS médio e o balanceamento
  continuam os mesmos.
- Tabela editável em `codigo/battle.js` (`ALLY_ATTACK`: intervalo, tipo, cor, tempo de voo).

Regra do chefe: ao acabar os 20 s não saem golpes novos, mas os projéteis já no ar ainda contam.
Medido (fase 80, 8 aliados): tempo médio de morte do chefe 18,7 s -> cerca de 19,0 s.
No limite de 20 s a versão nova ficou até 0,3 s mais permissiva para o jogador.
Simulação (`sim3.js`) inalterada. Chave de save inalterada (`champions_reborn_v3`).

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
