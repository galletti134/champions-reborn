/* =========================================================================
   CHAMPIONS REBORN — núcleo: constantes, util, estado, fórmulas, save.
   Arte 100% desenhada por código.
   ========================================================================= */
'use strict';

const W = 900, H = 1600;
const SAVE_KEY = 'champions_reborn_v3';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const HUD_H = 214;
const ARENA = { y: HUD_H, h: 1250 };
const BTN_H = 136;
const GROUND_Y = ARENA.y + 960;

// ------------------------------------------------------------------ util
const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeIn = t => t * t * t;

const SUF = ['', 'K', 'M', 'B', 'T', 'aa', 'ab', 'ac', 'ad', 'ae', 'af', 'ag'];
function fmt(n) {
  if (n < 1000) return String(Math.floor(n));
  let t = 0;
  while (n >= 1000 && t < SUF.length - 1) { n /= 1000; t++; }
  const s = n >= 100 ? n.toFixed(0) : n >= 10 ? n.toFixed(1) : n.toFixed(2);
  return s.replace('.', ',') + SUF[t];
}

// formata dano: mostra decimal quando o número é pequeno
function fmtDmg(n) { return fmt(Math.round(n)); }

function roundRect(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function starPath(c, x, y, spikes, outer, inner, rot) {
  let step = Math.PI / spikes;
  c.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = i * step - Math.PI / 2 + (rot || 0);
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    i === 0 ? c.moveTo(px, py) : c.lineTo(px, py);
  }
  c.closePath();
}

// ------------------------------------------------------------------ paletas
const WORLDS = [
  { name: 'FLORESTA SOMBRIA', sky: ['#1d0f33', '#43215f', '#8a3f6a'],
    far: '#1a0e28', mid: '#2b1640',
    ground: ['#331d47', '#150a1f'], accent: '#b48cff', ember: '#e0a6ff', mist: 'rgba(150,100,220,0.09)' },
  { name: 'DESERTO DE OSSOS', sky: ['#3d1a10', '#8a3d1e', '#e08a44'],
    far: '#5c2a16', mid: '#7a3a1e',
    ground: ['#a86a34', '#4a2914'], accent: '#ffc05a', ember: '#ffe0a0', mist: 'rgba(255,190,110,0.10)' },
  { name: 'PICOS DE GELO', sky: ['#0c2138', '#1a4460', '#4a86a8'],
    far: '#122a40', mid: '#1c4058',
    ground: ['#2f5a74', '#0c2230'], accent: '#8fe0ff', ember: '#d4f6ff', mist: 'rgba(160,230,255,0.10)' },
  { name: 'TRONO DE MAGMA', sky: ['#200708', '#571212', '#a83018'],
    far: '#2e0a0a', mid: '#45140e',
    ground: ['#4e1a10', '#120303'], accent: '#ff7440', ember: '#ffb070', mist: 'rgba(255,120,60,0.12)' },
  { name: 'ABISMO ETERNO', sky: ['#08051a', '#160c33', '#33196b'],
    far: '#100628', mid: '#1a0c3d',
    ground: ['#241350', '#07031a'], accent: '#c79cff', ember: '#e0c4ff', mist: 'rgba(180,130,255,0.12)' },
  { name: 'RUÍNAS ESQUECIDAS', sky: ['#2a1630', '#4a2a4a', '#8a6a7a'],
    far: '#2a1628', mid: '#3d2038',
    ground: ['#4a3040', '#180c14'], accent: '#d8a0c0', ember: '#f0d0e0', mist: 'rgba(220,160,200,0.10)' },
  { name: 'CAVERNA DE CRISTAL', sky: ['#061c1e', '#0e3a3a', '#2a7a70'],
    far: '#08262a', mid: '#0e3a3c',
    ground: ['#1a4a48', '#04141a'], accent: '#7ff0d8', ember: '#c8fff0', mist: 'rgba(130,240,220,0.10)' },
  { name: 'CÉU CELESTIAL', sky: ['#1a2a4e', '#3a5a8e', '#8ab0d8'],
    far: '#22365c', mid: '#33507a',
    ground: ['#4a6a94', '#18243c'], accent: '#ffe08a', ember: '#fff4c8', mist: 'rgba(255,224,150,0.10)' }
];

// ------------------------------------------------------------------ personagens
// O PRINCIPAL (isMain) não faz dano automático: ataca SÓ pelo clique do jogador.
// Os aliados atacam sozinhos (DPS automático).
const HERO_DEFS = [
  { id: 'kael', sprite: 'hero-kael',   name: 'VOCÊ',   title: 'CAMPEÃO', style: 'knight',
    isMain: true, cost: 8,
    body: '#7f9fd8', trim: '#2c4f9e', skin: '#e8b98f',
    baseCost: 32,     baseDps: 0,     costMul: 1.13, dpsMul: 1.2, unlockStage: 1 },
  { id: 'lyra', sprite: 'hero-lyra',   name: 'LYRA',   title: 'ARQUEIRA', style: 'archer',
    body: '#7fc47a', trim: '#2c6b34', skin: '#f0c9a0',
    baseCost: 40,    baseDps: 10,     costMul: 1.13, dpsMul: 1.2, unlockStage: 1 },
  { id: 'eldrin', sprite: 'hero-eldrin', name: 'ELDRIN', title: 'ARCANO', style: 'mage',
    body: '#a97fe0', trim: '#5a2c9e', skin: '#e8c0a8',
    baseCost: 56,    baseDps: 18,    costMul: 1.13, dpsMul: 1.2, unlockStage: 11 },
  { id: 'vex', sprite: 'hero-vex',    name: 'VEX',    title: 'SOMBRA', style: 'rogue',
    body: '#d8739e', trim: '#7a1e42', skin: '#d8a888',
    baseCost: 116, baseDps: 66,   costMul: 1.13, dpsMul: 1.2, unlockStage: 21 },
  { id: 'siria', sprite: 'hero-siria',  name: 'SIRIA',  title: 'CLÉRIGA', style: 'cleric',
    body: '#e8cf7a', trim: '#a87820', skin: '#f0d0b0',
    baseCost: 236, baseDps: 340,  costMul: 1.13, dpsMul: 1.2, unlockStage: 31 },
  { id: 'malok', sprite: 'hero-malok',  name: 'MALOK',  title: 'BERSERKER', style: 'berserk',
    body: '#d8764a', trim: '#8a2e14', skin: '#c89468',
    baseCost: 708,   baseDps: 2380,  costMul: 1.13, dpsMul: 1.20, unlockStage: 41 },
  { id: 'brann', sprite: 'hero-brann', name: 'BRANN', title: 'PALADINO', style: 'knight',
    body: '#f0e0b0', trim: '#b08a30', skin: '#f0c8a0',
    baseCost: 1700,  baseDps: 6800,  costMul: 1.13, dpsMul: 1.20, unlockStage: 51 },
  { id: 'nyx',   sprite: 'hero-nyx',   name: 'NYX',   title: 'NECROMANTE', style: 'mage',
    body: '#8a5ad8', trim: '#2a1050', skin: '#c8b0d8',
    baseCost: 4300,  baseDps: 19000, costMul: 1.13, dpsMul: 1.20, unlockStage: 61 },
  { id: 'zara',  sprite: 'hero-zara',  name: 'ZARA',  title: 'CAVALEIRA DRAGÃO', style: 'berserk',
    body: '#d84a4a', trim: '#5a1010', skin: '#f0d0b8',
    baseCost: 11000, baseDps: 54000, costMul: 1.13, dpsMul: 1.20, unlockStage: 71 }
];

// MAGIAS REMOVIDAS a pedido do dono — o botão passou a ser MELHORIAS.

// ------------------------------------------------------------------ estado
const G = {
  gold: 0, stage: 1, worldIndex: 0, bestStage: 1, maxWorld: 1,
  tapLevel: 1, critLevel: 0,
  heroes: {},
  kills: 0, bestCombo: 0,
  sound: false, shake: true
};
HERO_DEFS.forEach(d => G.heroes[d.id] = { unlocked: false, level: 0 });

G.heroes.kael.unlocked = true;
G.heroes.kael.level = 1;

const STAGES_PER_WORLD = 10;
// ----------------------------------------------------------------- fórmulas
const BAL = {
  hpBase: 8, hpGrowth: 1.30, bossMult: 3.5, bossRamp: 1.0,
  goldRate: 0.9, goldGrowth: 1.20,
  bossTime: 20,                 // FIXO: nao existe melhoria de tempo
  firstBossMult: 1.9,           // o 1º chefe é mais duro (sem melhorias ainda)
  worldMult: 7.5,               // salto de dificuldade ao entrar em outro mundo
  worldGoldMult: 3.5,           // salto de ouro junto
  tapDmgMul: 1.07, tapCostMul: 1.22,
  critChanceBase: 0.05, critPerLevel: 0.03, critMax: 0.50, critMult: 2,
  critCostBase: 80, critCostMul: 1.30,
  heroDpsFactor: 0.55,          // DPS do herói = 55% do HP da fase em que aparece
  heroCostKills: 4              // custo de recrutar = 4 mortes nessa fase
};
// dentro do mundo o HP cresce 30%; ao trocar de mundo o HP multiplica
const worldLevel = st => Math.floor((st - 1) / STAGES_PER_WORLD);  // nao da a volta
const enemyHp  = st => Math.ceil(BAL.hpBase * Math.pow(BAL.hpGrowth, st - 1) * Math.pow(BAL.worldMult, worldLevel(st)));
const bossHp   = st => {
  const extra = (st === 10) ? BAL.firstBossMult : 1;
  return Math.ceil(enemyHp(st) * BAL.bossMult * extra);
};
const isBossSt = st => st % 10 === 0;   // boss = fim de mundo
// ouro cresce exatamente 20% por fase, independente do HP
const GOLD_STAGE1 = Math.ceil(BAL.hpBase * BAL.goldRate);
// ouro acompanha o mundo tambem
const killGold = (hp, st) => Math.max(3, Math.round(GOLD_STAGE1 * Math.pow(BAL.goldGrowth, st - 1) * Math.pow(BAL.worldGoldMult, worldLevel(st))));
// DANO INTEIRO e sempre crescente: cada nível soma no mínimo +1,
// e a partir do momento em que 7% vale mais que 1, o percentual domina.
function tapDmg() {
  let d = 1;
  for (let i = 1; i < G.tapLevel; i++) d = Math.max(d + 1, Math.round(d * BAL.tapDmgMul));
  return d;
}
// valor do próximo nível (para mostrar na tela)
function tapDmgNext() {
  const cur = tapDmg();
  return Math.max(cur + 1, Math.round(cur * BAL.tapDmgMul));
}
const tapCost  = () => Math.ceil(10 * Math.pow(BAL.tapCostMul, G.tapLevel - 1));
const bossTime = () => BAL.bossTime;


// DPS e custo de cada herói são ancorados no HP da fase em que ele desbloqueia,
// então eles acompanham o salto de cada mundo automaticamente.
function heroBaseDps(id) {
  const d = HERO_DEFS.find(x => x.id === id);
  if (d.isMain) return 0;
  return Math.ceil(enemyHp(d.unlockStage) * BAL.heroDpsFactor);
}
function heroBaseCost(id) {
  const d = HERO_DEFS.find(x => x.id === id);
  return Math.max(10, Math.round(killGold(enemyHp(d.unlockStage), d.unlockStage) * BAL.heroCostKills
    * (d.costBias || 1)));
}
function heroDps(id) {
  const d = HERO_DEFS.find(x => x.id === id), lv = G.heroes[id].level;
  return lv <= 0 ? 0 : heroBaseDps(id) * Math.pow(d.dpsMul, lv - 1);
}
function heroCost(id) {
  const d = HERO_DEFS.find(x => x.id === id), lv = G.heroes[id].level;
  return Math.ceil(heroBaseCost(id) * Math.pow(d.costMul, lv));
}
function totalDps() {
  let s = 0;
  for (const d of HERO_DEFS) {
    if (d.isMain) continue;                 // principal NÃO bate sozinho
    if (G.heroes[d.id].unlocked) s += heroDps(d.id);
  }
  return s;
}
function mainHero() { return HERO_DEFS.find(d => d.isMain); }
// ---------------- crítico
function critChance() {
  return Math.min(BAL.critMax, BAL.critChanceBase + G.critLevel * BAL.critPerLevel);
}
function critCost() {
  return Math.ceil(BAL.critCostBase * Math.pow(BAL.critCostMul, G.critLevel));
}
// dano médio esperado por clique (já considerando o crítico)
function clickDamageAvg() {
  const c = critChance();
  return clickDamage() * (1 - c + c * BAL.critMult);
}

// dano do clique do jogador — SEM arredondar (a casa decimal importa nos
// primeiros níveis, senão comprar 3 níveis não muda nada na tela)
function clickDamage() { return Math.round(tapDmg()); }
function worldOf(stage) { return Math.floor((stage - 1) / STAGES_PER_WORLD) % WORLDS.length; }
function worldNumber(stage) { return Math.floor((stage - 1) / STAGES_PER_WORLD) + 1; }
function stageInWorld(stage) { return ((stage - 1) % STAGES_PER_WORLD) + 1; }

// --------------------------------------------------------------------- save
function saveGame() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(G)); } catch (e) {}
}
function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const s = JSON.parse(raw);
    for (const k of Object.keys(G)) if (s[k] !== undefined) G[k] = s[k];

    for (const d of HERO_DEFS)
      if (!G.heroes[d.id]) G.heroes[d.id] = { unlocked: false, level: 0 };

  } catch (e) {}
}

// ------------------------------------------------------------------ monstros
const MONSTER_KINDS = [
  { id: 'goblin',    name: 'GOBLIN SAQUEADOR',  sprite: 'mon-goblin',    unlock: 1 },
  { id: 'orco',      name: 'ORCO CARNICEIRO',   sprite: 'mon-orco',      unlock: 1 },
  { id: 'esqueleto', name: 'ESQUELETO ANTIGO',  sprite: 'mon-esqueleto', unlock: 1 },
  { id: 'golem',     name: 'GOLEM DE MAGMA',    sprite: 'mon-golem',     unlock: 1 }
];
const BOSS_KINDS = [
  { id: 'reiGoblin', name: 'REI GOBLIN',       sprite: 'boss-rei-goblin' },
  { id: 'dragao',    name: 'DRAGÃO DE SOMBRA', sprite: 'boss-dragao' },
  { id: 'demonio',   name: 'DEMÔNIO DE FOGO',  sprite: 'boss-demonio' }
];
function monsterFor(stage) {
  if (isBossSt(stage)) return BOSS_KINDS[Math.floor(stage / 10 - 1) % BOSS_KINDS.length];
  return MONSTER_KINDS[(stage * 3 + 1) % MONSTER_KINDS.length];
}
