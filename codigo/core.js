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
  sound: false, shake: true,
  // ---- v1.4 (saves antigos não têm estes campos: ficam com o valor padrão)
  taps: 0, crits: 0, bosses: 0, treasures: 0,
  relics: {},              // id -> nível da relíquia
  essence: 0, rebirths: 0, runBest: 1,
  daily: null,             // missões do dia
  ach: {},                 // conquistas já ganhas
  lastSeen: 0              // para o ganho offline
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
  heroDpsFactor: 0.45,          // DPS do herói = 45% do HP da fase em que aparece (era 55%)
  // Toque proporcional ao time: com 'taps' toques por segundo, o toque soma 'share' do DPS dos aliados.
  // Começa em 5% no nível 1, sobe em linha reta até 25% no nível 40 e depois +0,25% por nível.
  tapShare: { lv1: 0.05, refLv: 40, ref: 0.25, after: 0.0025, taps: 4 },
  heroCostKills: 4,             // base do custo = 4 mortes nessa fase (as melhorias partem daqui e não mudam)
  heroBuyMul: 1.6               // preço de COMPRA (desbloqueio) do aliado = 160% da base (+60%)
};
// dentro do mundo o HP cresce 30%; ao trocar de mundo o HP multiplica
const worldLevel = st => Math.floor((st - 1) / STAGES_PER_WORLD);  // nao da a volta
const enemyHp  = st => Math.ceil(BAL.hpBase * Math.pow(BAL.hpGrowth, st - 1) * Math.pow(BAL.worldMult, worldLevel(st)));
const bossHp   = st => {
  const extra = (st === 10) ? BAL.firstBossMult : 1;
  return Math.ceil(enemyHp(st) * BAL.bossMult * extra);
};
const GAME_VERSION = '1.9';
const isBossSt = st => st % 10 === 0;   // boss = fim de mundo
// fase "vista": a do mundo anterior que o jogador escolheu para farmar, ou a do avanço (G.stage)
const viewStage = () => (typeof battle !== 'undefined' && battle.farmAt) || G.stage;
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
  return Math.round(Math.max(cur + 1, Math.round(cur * BAL.tapDmgMul)) * tapMul() + tapAllyPart(G.tapLevel + 1));   // já com os bônus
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
  return lv <= 0 ? 0 : heroBaseDps(id) * Math.pow(d.dpsMul, lv - 1) * allyMul();
}
// preço para contratar o aliado (só a primeira compra; as melhorias seguem heroCost)
const heroBuyCost = id => Math.ceil(heroBaseCost(id) * BAL.heroBuyMul);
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
  return Math.min(BAL.critMax, BAL.critChanceBase + G.critLevel * BAL.critPerLevel + relicLv('critico') * 0.02);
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
// parte do clique que acompanha os aliados (a Essência/renascimento já entram no DPS dos aliados; aqui só a
// relíquia de toque). Cada clique = fração do DPS do time dividida pelos toques por segundo de referência.
function tapShareAt(lv) {
  const T = BAL.tapShare, l = Math.max(1, lv);
  if (l >= T.refLv) return T.ref + (l - T.refLv) * T.after;
  return T.lv1 + (T.ref - T.lv1) * (l - 1) / (T.refLv - 1);
}
const tapAllyPart = lv => totalDps() * tapShareAt(lv) / BAL.tapShare.taps * relicMul('toque');
function clickDamage() { return Math.round(tapDmg() * tapMul() + tapAllyPart(G.tapLevel)); }
function worldOf(stage) { return Math.floor((stage - 1) / STAGES_PER_WORLD) % WORLDS.length; }
function worldNumber(stage) { return Math.floor((stage - 1) / STAGES_PER_WORLD) + 1; }
function stageInWorld(stage) { return ((stage - 1) % STAGES_PER_WORLD) + 1; }

// ------------------------------------------------------------------ perfis
// Perfis locais (até 4 por aparelho). O perfil 'p0' usa a chave de save antiga, então quem já
// jogava continua com o progresso. Não há servidor: é "login" local + código de backup.
const PROFILE_KEY = 'cr_profiles', MAX_PROFILES = 4;
const Prof = { data: null };
const AVATARS = ['hero-kael', 'hero-lyra', 'hero-eldrin', 'hero-vex', 'hero-siria', 'hero-malok', 'hero-brann', 'hero-nyx', 'hero-zara'];
const saveKeyFor = id => id === 'p0' ? SAVE_KEY : SAVE_KEY + '_' + id;
function profSave() { try { localStorage.setItem(PROFILE_KEY, JSON.stringify(Prof.data)); } catch (e) {} }
function profLoad() {
  try {
    const r = JSON.parse(localStorage.getItem(PROFILE_KEY));
    if (r && Array.isArray(r.list) && r.list.length && r.list.every(p => p && typeof p.id === 'string')) { Prof.data = r; return; }
  } catch (e) {}
  Prof.data = { active: 'p0', n: 1, list: [{ id: 'p0', name: 'JOGADOR', avatar: 'hero-kael' }] };
  profSave();
}
const profActive = () => Prof.data.list.find(p => p.id === Prof.data.active) || Prof.data.list[0];
const cleanName = n => (String(n || '').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 12) || 'JOGADOR').toUpperCase();
function profNew(name, avatar) {
  if (Prof.data.list.length >= MAX_PROFILES) return null;
  let id; do { id = 'p' + (Prof.data.n++); } while (Prof.data.list.some(p => p.id === id));
  const p = { id, name: cleanName(name), avatar: AVATARS.includes(avatar) ? avatar : 'hero-kael' };
  Prof.data.list.push(p); profSave();
  return p;
}
function profDelete(id) {
  try { localStorage.removeItem(saveKeyFor(id)); } catch (e) {}
  Prof.data.list = Prof.data.list.filter(p => p.id !== id);
  if (!Prof.data.list.length) { Prof.data.list.push({ id: 'p' + (Prof.data.n++), name: 'JOGADOR', avatar: 'hero-kael' }); }
  if (Prof.data.active === id) Prof.data.active = Prof.data.list[0].id;
  profSave();
}
// resumo mostrado no cartão do perfil
function profSummary(id) {
  try {
    const r = localStorage.getItem(saveKeyFor(id));
    if (!r) return null;
    const s = JSON.parse(r);
    return { stage: s.bestStage || 1, world: Math.floor(((s.bestStage || 1) - 1) / STAGES_PER_WORLD) + 1, essence: s.essence || 0 };
  } catch (e) { return null; }
}

// ---- código de backup: "CR1-<base64 do json>-<verificação>"
function codeHash(str) { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); }
function exportCode() {
  const json = JSON.stringify({ v: 1, name: profActive().name, save: G });
  const b64 = btoa(unescape(encodeURIComponent(json)));
  return 'CR1-' + b64 + '-' + codeHash(b64);
}
// devolve { name, save } já limpo, ou lança Error com a mensagem para o jogador
function parseCode(code) {
  const m = /^CR1-([A-Za-z0-9+/=]+)-([a-z0-9]+)$/.exec(String(code || '').replace(/\s+/g, ''));
  if (!m) throw new Error('Código inválido. Cole o código completo (começa com CR1-).');
  if (codeHash(m[1]) !== m[2]) throw new Error('Código corrompido (faltou ou sobrou algum pedaço).');
  let o;
  try { o = JSON.parse(decodeURIComponent(escape(atob(m[1])))); } catch (e) { throw new Error('Não consegui ler o código.'); }
  if (!o || o.v !== 1 || !o.save || typeof o.save !== 'object') throw new Error('Código de outra versão do jogo.');
  const clean = {};
  for (const k of Object.keys(G)) {
    const dv = G[k], sv = o.save[k];
    if (sv === undefined) continue;
    if (typeof dv === 'number') { if (typeof sv === 'number' && isFinite(sv) && sv >= 0) clean[k] = sv; }
    else if (typeof dv === 'boolean') { if (typeof sv === 'boolean') clean[k] = sv; }
    else if (dv === null || typeof dv === 'object') { if (sv === null || typeof sv === 'object') clean[k] = sv; }
  }
  if (!(clean.stage >= 1) || !clean.heroes || typeof clean.heroes !== 'object') throw new Error('O código não tem um progresso válido.');
  return { name: cleanName(o.name), save: clean };
}

// --------------------------------------------------------------------- save
function saveGame() {
  // só salva depois de entrar em um perfil (senão a tela de login apagaria o save)
  if (!window.__loaded || window.__noSave) return;
  G.lastSeen = Date.now();
  try { localStorage.setItem(saveKeyFor(Prof.data.active), JSON.stringify(G)); } catch (e) {}
}
function loadGame() {
  try {
    const raw = localStorage.getItem(saveKeyFor(Prof.data.active));
    if (!raw) return;
    const s = JSON.parse(raw);
    for (const k of Object.keys(G)) if (s[k] !== undefined) G[k] = s[k];

    for (const d of HERO_DEFS)
      if (!G.heroes[d.id]) G.heroes[d.id] = { unlocked: false, level: 0 };
    if (!G.relics || typeof G.relics !== 'object') G.relics = {};
    if (!G.ach || typeof G.ach !== 'object') G.ach = {};
    if (!(G.runBest >= 1)) G.runBest = G.bestStage || 1;

  } catch (e) {}
}

// ============================================================ v1.4: relíquias etc.
// Tudo aqui é BÔNUS POR CIMA da economia base: sem relíquias nem essência todos os
// multiplicadores valem 1 e as fórmulas acima ficam exatamente como antes.
const RELICS = [
  { id: 'toque',   name: 'LUVA DO TITÃ',     desc: 'dano do toque',            per: 0.10, unit: '%', color: '#ffd24a' },
  { id: 'aliados', name: 'ESTANDARTE REAL',  desc: 'DPS dos aliados',          per: 0.10, unit: '%', color: '#7ad0ff' },
  { id: 'critico', name: 'OLHO DO FALCÃO',   desc: 'chance de crítico (pontos)', per: 0.02, unit: 'pt', color: '#ff7a7a' },
  { id: 'ouro',    name: 'COFRE DO DRAGÃO',  desc: 'ouro ganho',               per: 0.10, unit: '%', color: '#ffb84a' },
  { id: 'tesouro', name: 'BÚSSOLA DOURADA',  desc: 'chance de monstro de tesouro', per: 0.25, unit: '%', color: '#9aff9a' }
];
const relicLv = id => (G.relics && G.relics[id]) || 0;
function relicMul(id) {
  const r = RELICS.find(x => x.id === id);
  return 1 + (r ? r.per : 0) * relicLv(id);
}
const DMG_BONUS = 0.03;                           // +3% de dano (toque e aliados) por RENASCIMENTO
const essenceMul = () => 1 + DMG_BONUS * (G.rebirths || 0);
const REBIRTH_BONUS = 0.05;                       // +5% de ouro por renascimento
const rebirthMul = () => 1 + REBIRTH_BONUS * (G.rebirths || 0);   // só ouro
const tapMul  = () => relicMul('toque')   * essenceMul();
const allyMul = () => relicMul('aliados') * essenceMul();
const goldMul = () => relicMul('ouro') * rebirthMul();
function giveRelic(id) {
  const r = id ? RELICS.find(x => x.id === id) : pick(RELICS);
  G.relics[r.id] = relicLv(r.id) + 1;
  return r;
}

// ---- renascer (prestígio): precisa ter terminado pelo menos 3 mundos nesta rodada
function essenceGain() {
  const worldsDone = Math.floor((G.runBest - 1) / STAGES_PER_WORLD);
  return Math.max(0, worldsDone - 2);
}
// custo em ouro para renascer: 3 milhões no 1º, ×1,2 a cada renascimento (só o custo de renascer)
const REBIRTH_COST = { base: 3e6, mul: 1.2 };
const rebirthCost = () => Math.ceil(REBIRTH_COST.base * Math.pow(REBIRTH_COST.mul, G.rebirths || 0));
const canRebirth = () => essenceGain() >= 1 && G.gold >= rebirthCost();

// visual do herói principal: troca a cada 15 níveis do ATAQUE. Com as roupas simples (níveis 1 a 14) a aura
// muda nos renascimentos 1 a 4 (verde, azul, roxa, dourada). Só visual; as imagens são assets/kael-XX.webp.
const KAEL_TIERS = [
  { lv: 0,   key: '00', name: 'Visual inicial' },
  { lv: 15,  key: '05', name: 'Armadura de Ferro' },
  { lv: 30,  key: '10', name: 'Armadura Real' },
  { lv: 45,  key: '15', name: 'Armadura Arcana' },
  { lv: 60,  key: '20', name: 'Armadura Sombria' },
  { lv: 75,  key: '25', name: 'Armadura Celestial' },
  { lv: 90,  key: '30', name: 'Armadura Lendária' },
  { lv: 105, key: '35', name: 'Armadura Glacial' },
  { lv: 120, key: '40', name: 'Armadura Demoníaca' }
];
const KAEL_AURAS = ['Aura verde', 'Aura azul', 'Aura roxa', 'Aura dourada'];
const kaelTierAt = lv => Math.min(KAEL_TIERS.length - 1, Math.floor(Math.max(0, lv) / 15));
function kaelInfo(lv) {
  const l = lv === undefined ? G.tapLevel : lv, i = kaelTierAt(l), t = KAEL_TIERS[i], nx = KAEL_TIERS[i + 1];
  const reb = Math.min(4, G.rebirths || 0), aura = i === 0 && reb >= 1;
  return { idx: i, sprite: 'kael-' + (aura ? '0' + reb : t.key), name: aura ? 'Roupas · ' + KAEL_AURAS[reb - 1] : t.name,
           nextName: nx ? nx.name : null, toNext: nx ? nx.lv - l : 0 };
}
const kaelSprite = () => kaelInfo().sprite;
function doRebirth() {
  const gain = essenceGain();
  if (gain < 1 || G.gold < rebirthCost()) return false;
  G.essence += gain; G.rebirths++;
  G.gold = 0; G.stage = 1; G.worldIndex = 0; G.runBest = 1;
  G.tapLevel = 1; G.critLevel = 0;
  HERO_DEFS.forEach(d => G.heroes[d.id] = { unlocked: false, level: 0 });
  G.heroes.kael.unlocked = true; G.heroes.kael.level = 1;
  return true;
}

// ---- evolução visual dos heróis (só aparência)
const evoTier = lv => lv >= 50 ? 3 : (lv >= 25 ? 2 : (lv >= 10 ? 1 : 0));

// ---- ganho offline: parte do ouro que os aliados ganhariam farmando a fase atual
const OFFLINE = { maxHours: 6, minSecs: 120, eff: 0.3, maxKps: 0.8 };
function offlineGold(secs) {
  secs = Math.min(secs, OFFLINE.maxHours * 3600);
  const dps = totalDps();
  if (!(dps > 0) || secs < OFFLINE.minSecs) return 0;
  const hp = enemyHp(G.stage);
  const kps = Math.min(dps / hp, OFFLINE.maxKps);
  return Math.floor(secs * kps * killGold(hp, G.stage) * OFFLINE.eff * goldMul());
}

// ---- missões do dia e conquistas
const MISSION_POOL = [
  { id: 'kills',    n: 50,  stat: 'kills',     txt: n => 'Derrote ' + n + ' monstros' },
  { id: 'taps',     n: 200, stat: 'taps',      txt: n => 'Dê ' + n + ' toques' },
  { id: 'crits',    n: 25,  stat: 'crits',     txt: n => 'Acerte ' + n + ' críticos' },
  { id: 'boss',     n: 1,   stat: 'bosses',    txt: n => 'Derrote ' + n + ' chefe' },
  { id: 'treasure', n: 1,   stat: 'treasures', txt: n => 'Pegue ' + n + ' monstro de tesouro' },
  { id: 'combo',    n: 30,  stat: 'combo',     txt: n => 'Faça um combo de ' + n, max: true }
];
const todayKey = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
function dailyEnsure() {
  const k = todayKey();
  if (G.daily && G.daily.date === k) return;
  let h = 0; for (const c of k) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const pool = MISSION_POOL.map(m => m.id), ids = [];
  while (ids.length < 3) { h = (h * 1103515245 + 12345) >>> 0; const id = pool.splice(h % pool.length, 1)[0]; ids.push(id); }
  G.daily = { date: k, ids, prog: {}, done: [false, false, false], bonus: false };
}
const missionGold = () => Math.max(50, killGold(1, G.stage) * 40);
// registra progresso; devolve textos de recompensa para avisar o jogador
function track(stat, n, isMax) {
  dailyEnsure();
  const pr = G.daily.prog;
  pr[stat] = isMax ? Math.max(pr[stat] || 0, n) : (pr[stat] || 0) + (n === undefined ? 1 : n);
  const msgs = [];
  G.daily.ids.forEach((id, i) => {
    const m = MISSION_POOL.find(x => x.id === id);
    if (!G.daily.done[i] && m.stat === stat && (pr[stat] || 0) >= m.n) {
      G.daily.done[i] = true;
      const g = missionGold(); G.gold += g;
      msgs.push('MISSÃO CUMPRIDA! +' + fmt(g) + ' ouro');
    }
  });
  if (!G.daily.bonus && G.daily.done.every(Boolean)) {
    G.daily.bonus = true;
    const r = giveRelic();
    msgs.push('TODAS AS MISSÕES! ' + r.name + ' Nv ' + relicLv(r.id));
  }
  return msgs;
}
const ACHIEVEMENTS = [
  { id: 'k100',  txt: 'Derrote 100 monstros',   ok: () => G.kills >= 100 },
  { id: 'k1000', txt: 'Derrote 1.000 monstros', ok: () => G.kills >= 1000 },
  { id: 'k5000', txt: 'Derrote 5.000 monstros', ok: () => G.kills >= 5000 },
  { id: 'w2',    txt: 'Chegue ao mundo 2',      ok: () => G.bestStage >= 11 },
  { id: 'w4',    txt: 'Chegue ao mundo 4',      ok: () => G.bestStage >= 31 },
  { id: 'w7',    txt: 'Chegue ao mundo 7',      ok: () => G.bestStage >= 61 },
  { id: 'b5',    txt: 'Derrote 5 chefes',       ok: () => G.bosses >= 5 },
  { id: 'c50',   txt: 'Combo de 50',            ok: () => G.bestCombo >= 50 },
  { id: 'c100',  txt: 'Combo de 100',           ok: () => G.bestCombo >= 100 },
  { id: 't10',   txt: 'Pegue 10 tesouros',      ok: () => G.treasures >= 10 },
  { id: 'rb1',   txt: 'Renasça uma vez',        ok: () => G.rebirths >= 1 },
  { id: 'team',  txt: 'Recrute os 8 aliados',   ok: () => HERO_DEFS.filter(d => !d.isMain && G.heroes[d.id].unlocked).length >= 8 }
];
function checkAchievements() {
  const out = [];
  for (const a of ACHIEVEMENTS) {
    if (!G.ach[a.id] && a.ok()) {
      G.ach[a.id] = true;
      const r = giveRelic();
      out.push('CONQUISTA: ' + a.txt + '  +' + r.name);
    }
  }
  return out;
}

// ------------------------------------------------------------------ monstros
// Bestiário: cada mundo tem seus 4 monstros e seu chefe. Hoje existem 4 sprites de monstro e 3 de chefe;
// cada monstro novo é um sprite-base recolorido (matiz/saturação/brilho) e com nome do mundo.
// Para usar arte nova, ponha o PNG em assets/, liste em SPRITE_LIST (art.js) e troque o `sprite` abaixo.
// Formato do sprite recolorido: base|matiz(graus)|saturação|brilho
const V = (base, h, sat, bri) => base + '|' + h + '|' + (sat === undefined ? 1 : sat) + '|' + (bri === undefined ? 1 : bri);
const BESTIARY = [
  { monsters: [ { name: 'GOBLIN SAQUEADOR', sprite: V('mon-goblin', 0, 1, 1) },
                { name: 'ORCO DA MATA', sprite: V('mon-orco', 65, 0.8, 1) },
                { name: 'ESQUELETO ERRANTE', sprite: V('mon-esqueleto', 0, 1, 1) },
                { name: 'GOLEM DE RAIZ', sprite: V('mon-golem', 95, 0.9, 0.95) } ],
    boss: { name: 'REI GOBLIN', sprite: V('boss-rei-goblin', 0, 1, 1) } },
  { monsters: [ { name: 'GOBLIN ESCAVADOR', sprite: V('mon-goblin', 330, 0.75, 1.05) },
                { name: 'ORCO NÔMADE', sprite: V('mon-orco', 10, 0.6, 1.15) },
                { name: 'MÚMIA ANTIGA', sprite: V('mon-esqueleto', 150, 1.2, 1.15) },
                { name: 'GOLEM DE AREIA', sprite: V('mon-golem', 20, 0.7, 1.2) } ],
    boss: { name: 'FARAÓ DRAGÃO', sprite: V('boss-dragao', 150, 1, 1.1) } },
  { monsters: [ { name: 'GOBLIN CONGELADO', sprite: V('mon-goblin', 160, 0.9, 1.15) },
                { name: 'ORCO GLACIAL', sprite: V('mon-orco', 170, 0.9, 1.1) },
                { name: 'ESQUELETO GÉLIDO', sprite: V('mon-esqueleto', 300, 1.6, 1.25) },
                { name: 'GOLEM DE GELO', sprite: V('mon-golem', 165, 0.9, 1.25) } ],
    boss: { name: 'DRAGÃO DE GELO', sprite: V('boss-dragao', 0, 0.7, 1.35) } },
  { monsters: [ { name: 'GOBLIN INCENDIÁRIO', sprite: V('mon-goblin', 300, 1.2, 1) },
                { name: 'ORCO ÍGNEO', sprite: V('mon-orco', -30, 1.3, 1) },
                { name: 'ESQUELETO EM BRASA', sprite: V('mon-esqueleto', 140, 1.6, 0.95) },
                { name: 'GOLEM DE MAGMA', sprite: V('mon-golem', 0, 1, 1) } ],
    boss: { name: 'DEMÔNIO DE FOGO', sprite: V('boss-demonio', 0, 1, 1) } },
  { monsters: [ { name: 'GOBLIN DAS SOMBRAS', sprite: V('mon-goblin', 240, 0.85, 0.85) },
                { name: 'ORCO SOMBRIO', sprite: V('mon-orco', 240, 0.8, 0.8) },
                { name: 'ESQUELETO ESPECTRAL', sprite: V('mon-esqueleto', 60, 1.3, 0.9) },
                { name: 'GOLEM ABISSAL', sprite: V('mon-golem', 250, 0.9, 0.8) } ],
    boss: { name: 'SENHOR DO ABISMO', sprite: V('boss-demonio', 270, 1, 0.9) } },
  { monsters: [ { name: 'LADRÃO DE TÚMULOS', sprite: V('mon-goblin', 20, 0.45, 0.95) },
                { name: 'ORCO GUARDIÃO', sprite: V('mon-orco', 15, 0.5, 1) },
                { name: 'ESQUELETO CAVALEIRO', sprite: V('mon-esqueleto', 180, 1.2, 1) },
                { name: 'GOLEM DE PEDRA', sprite: V('mon-golem', 20, 0.25, 0.9) } ],
    boss: { name: 'REI DAS RUÍNAS', sprite: V('boss-rei-goblin', 330, 0.9, 1) } },
  { monsters: [ { name: 'GOBLIN CRISTALINO', sprite: V('mon-goblin', 270, 1.1, 1.1) },
                { name: 'ORCO DE CRISTAL', sprite: V('mon-orco', 290, 1.1, 1.05) },
                { name: 'ESQUELETO GEMADO', sprite: V('mon-esqueleto', 30, 1.5, 1.1) },
                { name: 'GOLEM DE CRISTAL', sprite: V('mon-golem', 275, 1.1, 1.05) } ],
    boss: { name: 'DRAGÃO DE CRISTAL', sprite: V('boss-dragao', 60, 1.1, 1.15) } },
  { monsters: [ { name: 'GOBLIN CELESTIAL', sprite: V('mon-goblin', 0, 1, 1.4) },
                { name: 'ORCO DOURADO', sprite: V('mon-orco', 20, 1.1, 1.3) },
                { name: 'ESQUELETO SAGRADO', sprite: V('mon-esqueleto', 0, 0.5, 1.45) },
                { name: 'GOLEM RADIANTE', sprite: V('mon-golem', 20, 0.9, 1.4) } ],
    boss: { name: 'ARCANJO CAÍDO', sprite: V('boss-demonio', 30, 0.9, 1.3) } }
];
// chefe do mundo (fase de chefe) ou um monstro comum sorteado do mundo da fase
function monsterFor(stage) {
  const w = BESTIARY[worldOf(stage) % BESTIARY.length];
  return isBossSt(stage) ? w.boss : w.monsters[Math.floor(Math.random() * w.monsters.length)];
}

// ======================================================================== SOM
// Todos os sons são sintetizados aqui (Web Audio), sem arquivo de áudio.
// O áudio só liga depois do primeiro toque (regra dos navegadores).
// O mudo fica em uma chave própria ('cr_mute'), sem mexer no save do jogo.
const Snd = { ctx: null, master: null, bus: null, mus: null, noise: null, muted: false, last: {}, next: 0, step: 0 };
try { Snd.muted = localStorage.getItem('cr_mute') === '1'; } catch (e) {}

function sndInit() {
  try {
    if (!Snd.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const c = Snd.ctx = new AC();
      Snd.master = c.createGain(); Snd.master.gain.value = Snd.muted ? 0 : 0.6; Snd.master.connect(c.destination);
      Snd.bus = c.createGain(); Snd.bus.gain.value = 0.55; Snd.bus.connect(Snd.master);
      Snd.mus = c.createGain(); Snd.mus.gain.value = 0.14; Snd.mus.connect(Snd.master);
      const n = c.sampleRate, buf = c.createBuffer(1, n, n), d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      Snd.noise = buf;
    }
    if (Snd.ctx.state === 'suspended') Snd.ctx.resume();
  } catch (e) { Snd.ctx = null; }
}

function sndToggle() {
  Snd.muted = !Snd.muted;
  try { localStorage.setItem('cr_mute', Snd.muted ? '1' : '0'); } catch (e) {}
  if (Snd.master) Snd.master.gain.value = Snd.muted ? 0 : 0.6;
  if (!Snd.muted) { sndInit(); sfx('click'); }
}

function tone(f, dur, type, vol, f2, delay, bus) {
  const c = Snd.ctx; if (!c) return;
  const t0 = c.currentTime + (delay || 0);
  const o = c.createOscillator(), g = c.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(f, t0);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(bus || Snd.bus);
  o.start(t0); o.stop(t0 + dur + 0.03);
}

function noiseBurst(dur, vol, f1, f2, delay) {
  const c = Snd.ctx; if (!c || !Snd.noise) return;
  const t0 = c.currentTime + (delay || 0);
  const s = c.createBufferSource(); s.buffer = Snd.noise;
  const fl = c.createBiquadFilter(); fl.type = 'bandpass'; fl.Q.value = 1.2;
  fl.frequency.setValueAtTime(f1, t0);
  fl.frequency.exponentialRampToValueAtTime(f2 || f1, t0 + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(fl); fl.connect(g); g.connect(Snd.bus);
  s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.03);
}

// nome -> [intervalo mínimo entre repetições (s), função que toca]
const SFX = {
  tap:    [0.03, () => { noiseBurst(0.07, 0.5, 1800, 600); tone(190, 0.09, 'triangle', 0.35, 90); }],
  crit:   [0.03, () => { noiseBurst(0.12, 0.6, 3000, 800); tone(520, 0.18, 'square', 0.18, 1040); tone(260, 0.2, 'triangle', 0.4, 100); }],
  arrow:  [0.05, () => noiseBurst(0.10, 0.22, 4200, 1800)],
  orb:    [0.06, () => tone(420, 0.2, 'sine', 0.22, 760)],
  dagger: [0.05, () => noiseBurst(0.06, 0.2, 5200, 3000)],
  slash:  [0.06, () => noiseBurst(0.12, 0.28, 2400, 700)],
  hit:    [0.07, () => tone(140, 0.07, 'triangle', 0.22, 70)],
  coin:   [0.045, () => { tone(1320, 0.07, 'square', 0.1); tone(1980, 0.12, 'square', 0.1, null, 0.05); }],
  kill:   [0.1, () => { noiseBurst(0.3, 0.5, 1400, 200); tone(330, 0.3, 'sawtooth', 0.15, 80); }],
  bossIn: [0.5, () => { tone(110, 1.1, 'sawtooth', 0.3, 38); noiseBurst(0.5, 0.4, 300, 80, 0.55); tone(60, 0.5, 'sine', 0.7, 30, 0.55); }],
  rage:   [0.5, () => { tone(160, 0.7, 'sawtooth', 0.28, 60); noiseBurst(0.5, 0.35, 900, 150); }],
  bossDie:[0.5, () => { noiseBurst(0.9, 0.7, 1200, 100); tone(220, 0.9, 'sawtooth', 0.25, 40); tone(60, 0.8, 'sine', 0.7, 28); }],
  win:    [0.5, () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 'triangle', 0.32, null, i * 0.12))],
  world:  [0.5, () => [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, 'sine', 0.26, null, i * 0.1))],
  lose:   [0.5, () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.36, 'sawtooth', 0.2, null, i * 0.16))],
  buy:    [0.05, () => { tone(660, 0.1, 'square', 0.14); tone(990, 0.16, 'square', 0.14, null, 0.07); }],
  fail:   [0.15, () => tone(150, 0.18, 'square', 0.16, 100)],
  click:  [0.03, () => tone(700, 0.05, 'triangle', 0.2, 500)],
  combo:  [0.2, () => [660, 880, 1320].forEach((f, i) => tone(f, 0.14, 'triangle', 0.25, null, i * 0.06))]
};
function sfx(name) {
  if (!Snd.ctx || Snd.muted) return;
  const s = SFX[name]; if (!s) return;
  const now = Snd.ctx.currentTime;
  if (Snd.last[name] !== undefined && now - Snd.last[name] < s[0]) return;
  Snd.last[name] = now;
  try { s[1](); } catch (e) {}
}
function vib(p) { try { if (!Snd.muted && navigator.vibrate) navigator.vibrate(p); } catch (e) {} }

// música de fundo: arpejo calmo por mundo; mais rápido e grave durante o chefe
const MUSIC_WORLDS = [
  { r: 57, s: [0, 3, 5, 7, 10] }, { r: 55, s: [0, 2, 4, 7, 9] }, { r: 52, s: [0, 3, 5, 6, 10] },
  { r: 59, s: [0, 2, 3, 7, 8] },  { r: 53, s: [0, 3, 5, 7, 10] }, { r: 50, s: [0, 1, 5, 7, 8] },
  { r: 56, s: [0, 3, 5, 7, 10] }, { r: 60, s: [0, 2, 4, 7, 9] }
];
const MUSIC_PAT = [0, 2, 4, 2, 3, 1, 5, 2];
function musicTick(world, boss) {
  const c = Snd.ctx;
  if (!c || Snd.muted || document.hidden) { Snd.next = 0; return; }
  if (Snd.next < c.currentTime) Snd.next = c.currentTime + 0.05;
  const m = MUSIC_WORLDS[world % MUSIC_WORLDS.length];
  const dur = boss ? 0.2 : 0.42;
  while (Snd.next < c.currentTime + 0.25) {
    const delay = Snd.next - c.currentTime, k = Snd.step % 8;
    const p = MUSIC_PAT[k] + (boss && k % 2 ? 1 : 0);
    const midi = m.r + (boss ? -5 : 0) + m.s[p % 5] + (p >= 5 ? 12 : 0);
    tone(440 * Math.pow(2, (midi - 69) / 12), dur * 1.6, boss ? 'sawtooth' : 'triangle', boss ? 0.5 : 0.8, null, delay, Snd.mus);
    if (k === 0) tone(440 * Math.pow(2, (m.r - 12 + (boss ? -5 : 0) - 69) / 12), dur * 7, 'sine', 1.2, null, delay, Snd.mus);
    Snd.step++; Snd.next += dur;
  }
}
