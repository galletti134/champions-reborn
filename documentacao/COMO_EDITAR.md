# Como editar o jogo

## Jeito rápido (1 comando)

Editou qualquer arquivo em `codigo/`, gere novamente o arquivo único:

```bash
cd codigo
python3 bundle.py
```

O script junta os 5 arquivos JS e converte as 24 imagens em base64, gerando
`jogo/champions-reborn.html` — o arquivo que você abre com duplo clique. O script
confere se todo asset citado no `art.js` existe e para com erro se faltar algum.

## Onde mexer para cada coisa

| Quero mudar... | Arquivo | O que procurar |
|---|---|---|
| Dificuldade / ouro / crítico | `core.js` | objeto `BAL` |
| Quanto cada herói causa | `core.js` | `heroDpsFactor`, `heroCostKills` |
| Nomes e ordem dos mundos | `core.js` | `WORLDS` |
| Elenco de heróis | `core.js` | `HERO_DEFS` |
| Tempo do chefe | `core.js` | `bossTime` |
| Onde o herói fica na tela | `battle.js` | `HERO_SLOTS`, `MAIN_SLOT` |
| Tamanho do monstro | `battle.js` | `drawMonsterSprite(...)` |
| Cores e layout do HUD | `ui.js` | `drawHUD`, `drawBottomBar` |
| Textos dos painéis | `ui.js` | `drawHeroPanel`, `drawBankPanel` |
| Botão vermelho do BOSS | `ui.js` | `BOSS_BTN`, `drawBossButton` |
| Velocidade do jogo | `main.js` | `frame(now)` |

## Estrutura do código

```
core.js    -> constantes, estado (G), formulas, save/load
art.js     -> carrega as imagens e desenha personagens/cenario
battle.js  -> combate: dano, morte, boss, farm, popups
ui.js      -> HUD, paineis (herois, melhorias, mapa), botoes
main.js    -> loop de render, toque/clique, acoes
```

Ordem de carregamento importa: `core -> art -> battle -> ui -> main`.

## Trocar uma imagem

1. Coloque o novo arquivo em `codigo/assets/` com o mesmo nome do antigo.
   - Sprites de personagem: PNG com fundo transparente
   - Cenários: JPG
2. Rode `python3 bundle.py`.

## Adicionar um mundo novo

1. Em `core.js`, adicione uma entrada no array `WORLDS` (nome + cores).
2. Coloque o cenário em `assets/bg-seu-mundo.jpg`.
3. Em `art.js`, adicione o nome no array `SPRITE_LIST` e no `BG_BY_WORLD`
   (`BG_BY_WORLD` precisa ter uma entrada para cada mundo de `WORLDS`, na mesma ordem).
4. Rode o bundle.

## Adicionar um herói novo

1. Sprite em `assets/hero-nome.png` (PNG transparente).
2. Em `core.js`, adicione no `HERO_DEFS`:
   ```js
   { id: 'nome', sprite: 'hero-nome', name: 'NOME', title: 'CLASSE',
     style: 'knight', costMul: 1.13, dpsMul: 1.20, unlockStage: 81 }
   ```
   O DPS e o custo são calculados sozinhos a partir do `unlockStage`.
3. Em `art.js`, adicione `'hero-nome'` no `SPRITE_LIST` (sem isso o herói fica invisível).
4. Em `battle.js`, confira se `HERO_SLOTS` tem uma posição para ele (hoje são 8 aliados / 8 posições).
5. Rode o bundle.

## Teclas de teste (somente PC)

`h` heróis · `u` melhorias · `s` status · `m` mapa · `Esc` fecha · `g` **dá 100.000 de ouro**
(atalho de teste, remova a linha em `main.js` antes de publicar).

## Cuidados

- O jogo usa `localStorage`. Se mudar a chave `SAVE_KEY`, todo mundo perde o
  progresso antigo (é intencional quando o balanceamento muda muito).
- `enemyHp` usa `worldLevel` (sem volta), não `worldOf` (que dá a volta). Trocar
  isso quebra a dificuldade a partir do mundo 9.
- Depois de qualquer edição, **sempre** rode `node --check arquivo.js` para pegar
  erro de sintaxe antes de abrir no navegador.

## Ritmo e tipo de ataque dos aliados (v1.2)

Em `codigo/battle.js`, tabela `ALLY_ATTACK`: `interval` (segundos entre golpes), `kind` (`arrow`, `orb`, `dagger`, `slash`), `color` e `flight` (tempo de voo). Isso só muda o visual e o ritmo; o dano médio vem de `heroDps` em `core.js`. Depois de editar, rode `python3 bundle.py` na pasta `codigo`.

## Sons e animações (v1.3)

- Sons: tabela `SFX` no fim de `core.js` (cada efeito é uma função curta com `tone` e `noiseBurst`).
  Música: `MUSIC_WORLDS` (nota base e escala por mundo) e `MUSIC_PAT` (padrão do arpejo).
- Entrada do chefe: `INTRO_TIME` e `LAND_AT` em `battle.js`.
- Fúria do chefe: limite de 30% em `hitEnemy`. Moedas e faixas: `updateExtras` / `drawBanner`.

## Progressão (v1.4)

Em `core.js`: `RELICS` (nome, bônus por nível), `ESSENCE_BONUS`, `essenceGain()` (quando e quanto renascer
dá), `OFFLINE` (horas máximas, eficiência), `MISSION_POOL` e `ACHIEVEMENTS`. Tipos de monstro e mecânicas
de chefe ficam em `spawnEnemy` e `startMech` (`battle.js`).
