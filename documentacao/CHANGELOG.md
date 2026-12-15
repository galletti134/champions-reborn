# Histórico de versões

## 1.9 — o ATAQUE do herói principal passa a valer a pena

- **Toque proporcional ao time:** com 4 toques por segundo, o toque soma uma fração do DPS dos aliados: 5% no
  nível 1 do ATAQUE, subindo em linha reta até **25% no nível 40**, e depois +0,25% por nível
  (`BAL.tapShare` em core.js). Cada clique = essa fração ÷ 4. Antes, melhorar o herói principal quase não
  mudava nada a partir da fase 30.
- **Aliados mais fracos:** `BAL.heroDpsFactor` de 0,55 para 0,45 (cerca de −18% de dano).
- Simulação (jogador ativo): o toque passa de 0% para 18–38% do dano nas fases 30 a 80 (com 4 toques/s; 11–23% com 2 toques/s); o ritmo
  é parecido com o anterior (fase 50 em ~28 min, fase 80 em ~49 min).
- A versão do jogo (`GAME_VERSION`) aparece na tela de login e na aba PERFIL. Ouro dos chefes e crescimento da vida: sem mudança.
- **Farmar uma fase já superada:** em MAPA, tocar num mundo abre a lista das fases 1 a 9 dele, com o ouro por
  monstro de cada uma; as já superadas (inclusive do mundo atual) dão para escolher e as outras ficam
  bloqueadas. Aparece "FARMANDO" no topo e o botão roxo **VOLTAR** (no lugar do BOSS), ou o botão dentro do
  mapa, devolve ao avanço. O avanço, o boss e a melhor fase não mudam enquanto você farma. Renascer ou trocar
  de perfil encerra o farm (`battle.farmAt`, `viewStage()`, `ui.mapSel`).
- **Aliados mais caros de contratar:** o preço de compra (primeira vez) de cada aliado subiu 60%
  (`BAL.heroBuyMul` = 1,6, função `heroBuyCost`). O custo de cada melhoria seguinte não mudou. Na simulação a
  fase 50 sai em ~34 min (era ~28) e a 80 em ~62 min (era ~49).
- Quem já jogava pode notar os aliados mais fracos e o clique maior; o ritmo geral é parecido.

## 1.8 — armaduras do herói principal e custo de renascer

- **Armaduras novas (arte feita por você com IA, limpa e ampliada):** o herói principal troca de visual a
  cada **15 níveis do ATAQUE**: roupas, Ferro (15), Real (30), Arcana (45), Sombria (60), Celestial (75),
  Lendária (90), Glacial (105) e Demoníaca (120, a última por enquanto; as armaduras Divina e Suprema foram
  deixadas de fora até serem geradas de novo em melhor qualidade). Com as roupas simples
  (níveis 1 a 14), os renascimentos 1 a 4 trocam a aura (verde, azul, roxa, dourada). Ao renascer o ATAQUE
  volta ao nível 1, então a armadura recomeça. Só visual; lista em `KAEL_TIERS` (core.js), imagens em
  `codigo/assets/kael-XX.webp` (13 arquivos). Ao ganhar uma armadura aparece "NOVA ARMADURA!".
- Substitui as estrelas ★ do herói principal e a armadura por código da primeira versão.
- **Custo para renascer:** 3 milhões de ouro no 1º renascimento, ×1,2 a cada um (`REBIRTH_COST` em core.js;
  na simulação, ×1,5 era pesado demais para quem renasce cedo). Aparece na tela e no botão, que fica
  bloqueado ("FALTA OURO") enquanto não houver ouro.
- A tela de renascer mostra o visual atual e quando chega o próximo.
- As imagens têm baixa resolução (recortadas de uma folha) e alguns pés/bordas ainda estão cortados;
  trocar pelas versões grandes quando forem geradas: ver `AFAZERES.md`.

## 1.7 — bônus por renascimento

- Cada renascimento dá **+5% de ouro** (`REBIRTH_BONUS` em core.js; vale também para o ganho offline) e
  **+3% de dano** de toque e aliados (`DMG_BONUS`; antes cada Essência dava +15%). A Essência continua sendo contada, mas não dá mais dano. A prévia de renascer
  mostra os dois. Aparece em MAIS > RENASCER.
- Dano do toque base (7%) e demais valores: sem mudança.
- **Correção:** em MELHORIAS o "→ no próximo" do ATAQUE ignorava os bônus (Essência, relíquias, renascimentos) e mostrava um valor menor que o atual (ex.: 24 → 18). Agora mostra o dano real do próximo nível.

## 1.6 — monstros e chefes de cada mundo

- Cada um dos 8 mundos tem **4 monstros próprios e um chefe próprio**, com nome e cores do mundo
  (ex.: Goblin Congelado, Golem de Gelo e Dragão de Gelo no mundo 3). Antes, os monstros eram
  sorteados entre 4 iguais em qualquer mundo, e farmar no chefe podia sortear um chefe.
- A arte é recolorida a partir dos sprites que já existem (feito no carregamento, sem arquivos novos).
  `documentacao/ARTE_MONSTROS.md` explica como trocar por arte nova e sugere os monstros de cada mundo.
- Depois do mundo 8 o bestiário recomeça.
- Balanceamento: sem mudança.

## 1.5 — perfis, backup e app instalável

- **Tela de login (perfis locais):** até 4 perfis por aparelho, cada um com nome, herói de avatar e
  save próprio. Criar, entrar, apagar (com confirmação) e trocar de perfil em MAIS > PERFIL.
  O perfil JOGADOR reaproveita o save antigo (`champions_reborn_v3`); os outros usam
  `champions_reborn_v3_<id>`.
- **Backup por código:** EXPORTAR gera um código `CR1-...` (copiar ou baixar .txt); IMPORTAR valida
  o código (formato, verificação e campos) e limpa valores inválidos. Na tela de login cria um perfil
  novo; dentro do jogo substitui o perfil atual (com confirmação). Importar não dá ganho offline.
- **App instalável (PWA):** `manifest.webmanifest`, ícones e `sw.js` (service worker). Abre rápido,
  funciona sem internet depois do primeiro acesso, avisa "NOVA VERSÃO" quando há atualização, trava
  em retrato e mantém a tela acesa. Botão INSTALAR APP em MAIS > PERFIL (Android) ou dica para iPhone.
- Atalhos de trapaça (tecla G etc.) agora só funcionam com `?debug` na URL.
- Não há conta na nuvem: login e salvamento continuam locais.

Balanceamento, fórmulas e economia: sem mudança.

## 1.4 — progressão e variedade

Novo:
- **Ganho offline:** ao voltar depois de 2 min ou mais, os aliados "farmaram" ouro (até 6 h, a 30% do
  ritmo normal, na fase em que você parou). Toque para coletar.
- **Renascer (prestígio):** depois de completar 3 mundos na rodada (fase 31+) dá Essência. Cada
  Essência = +15% de dano para sempre. Volta à fase 1 sem ouro, melhorias e aliados. Relíquias,
  conquistas e melhor fase ficam. Pede confirmação (2 toques).
- **Relíquias:** 5 tipos (toque, aliados, crítico, ouro, tesouro). Cada chefe derrotado dá uma;
  conquistas e missões também. Cada nível soma um bônus fixo.
- **Missões do dia:** 3 por dia (muda à meia-noite), ouro por missão e uma relíquia se cumprir as 3.
  **12 conquistas** permanentes, cada uma dá uma relíquia.
- **Evolução dos heróis:** níveis 10 / 25 / 50 ganham aura (★, ★★, ★★★). Só visual.
- **Tipos de monstro:** veloz (metade do HP, foge em 5 s), blindado (dobro do HP, mais ouro) e
  tesouro (foge em 6 s, 8x o ouro, não avança a fase). O ouro acompanha o HP.
- **Mecânicas dos chefes (mundo 2+), a 60% de vida:** sumiço (1,6 s), escudo (quebre com 8 toques)
  e congelamento (aliados param 3 s, seus toques valem x2). Todas pausam o tempo de 20 s.
- O botão STATUS virou **MAIS**, com abas: Status, Relíquias, Missões e Renascer.

Balanceamento: sem relíquias nem Essência todos os bônus valem 1 e a simulação (`sim3.js`) é igual
(chefes entre 89% e 98% dos 20 s). Save antigo continua válido (campos novos entram com valor padrão).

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
