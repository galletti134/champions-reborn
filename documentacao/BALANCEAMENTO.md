# Balanceamento — números atuais e como mexer

Tudo fica em `codigo/core.js`, no objeto `BAL` (perto do topo do arquivo).

## Valores atuais

```js
const BAL = {
  hpBase: 8,            // HP do monstro da fase 1
  hpGrowth: 1.30,       // +30% de HP por fase
  bossMult: 3.5,        // chefe tem 3,5x o HP do monstro
  firstBossMult: 1.9,   // o 1o chefe (fase 10) e mais duro ainda
  goldRate: 0.9,        // ouro base da fase 1
  goldGrowth: 1.20,     // +20% de ouro por fase
  bossTime: 20,         // segundos para matar o chefe (fixo)
  worldMult: 7.5,       // salto de HP ao mudar de mundo
  worldGoldMult: 3.5,   // salto de ouro ao mudar de mundo
  tapDmgMul: 1.07,      // +7% de dano por nivel de ATAQUE
  tapCostMul: 1.22,     // custo do ATAQUE cresce 22% por nivel
  critChanceBase: 0.05, // 5% de critico no inicio
  critPerLevel: 0.03,   // +3% por nivel
  critMax: 0.50,        // teto de 50%
  critMult: 2,          // critico causa dano dobrado
  critCostBase: 80,     // custo do 1o nivel de critico
  critCostMul: 1.30,    // custo do critico cresce 30% por nivel
  heroDpsFactor: 0.55,  // DPS do heroi = 55% do HP da fase que ele aparece
  heroCostKills: 4      // custo de recrutar = 4 mortes nessa fase
};
```

## Bônus da v1.4 (relíquias, Essência, offline)

Ficam por cima da economia base (`RELICS`, `ESSENCE_BONUS`, `OFFLINE` no fim de `core.js`).
Multiplicam dano do toque, DPS dos aliados, ouro ganho e chance de crítico, mas NÃO os custos.
Monstros: veloz HP x0,5 / ouro x0,5; blindado HP x2 / ouro x2,4; tesouro HP x0,7 / ouro x8.
Mecânicas de chefe pausam o tempo, então não mudam a folga dos 20 s.

## Golpes dos aliados (v1.2)

Cada aliado ataca em intervalos fixos (`ALLY_ATTACK` em `battle.js`) com dano = DPS x intervalo. A média é a mesma de antes; só o ritmo muda. Projéteis em voo no fim dos 20 s do chefe ainda contam.

## Resultado da simulação (inalterado na v1.1 e v1.2)

A simulação cobre as fases 10 a 90. O jogo tem 8 cenários, mas a dificuldade não para no
mundo 8: `worldOf()` repete o visual e `worldLevel()` continua subindo.

| Mundo | Tempo do chefe | % dos 20s |
|---|---|---|
| 1 | 18,1s | 91% |
| 2 | 19,3s | 96% |
| 3 | 19,7s | 98% |
| 4 | 18,4s | 92% |
| 5 | 19,5s | 97% |
| 6 | 18,1s | 90% |
| 7 | 19,2s | 96% |
| 8 | 17,8s | 89% |
| 9 | 18,2s | 91% |

**Todos os mundos entre 89% e 98%** do tempo — apertado do começo ao fim.
Sem melhorar o personagem, o chefe NAO cai: os chefes exigem farm e upgrades.

## Como o dano do ATAQUE funciona

O dano e INTEIRO e sempre cresce no minimo +1 por nivel:

```js
function tapDmg() {
  let d = 1;
  for (let i = 1; i < G.tapLevel; i++) d = Math.max(d + 1, Math.round(d * BAL.tapDmgMul));
  return d;
}
```

Niveis 1 a 12: `1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12`
Nivel 50: 152 · Nivel 100: 4.476

## Avisos importantes

1. **Ouro por fase precisa ser >= HP por fase.** Se `goldGrowth` ficar abaixo de
   `hpGrowth`, o jogo vira um muro: o jogador nunca alcanca o inimigo.
2. **`worldGoldMult` e a alavanca do fim de jogo.** Acima de 4,5 deixa os mundos
   7 e 8 faceis. Abaixo de 2,5 vira farm de centenas de monstros.
3. **`worldOf()` da a volta** nos 8 mundos (para o visual repetir), mas a
   dificuldade usa `worldLevel()`, que nao da volta. Nao troque um pelo outro.

## Como rodar a simulação

```bash
cd codigo
node simulacao/sim3.js
```

Funciona de qualquer pasta (os scripts localizam o `core.js` sozinhos).
A simulação assume 4 toques por segundo do jogador (`TAPS` no `sim3.js`).
