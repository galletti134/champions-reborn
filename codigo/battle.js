/* =========================================================================
   BATALHA — inimigo atual, heróis, toque, ondas, chefe com timer.
   ========================================================================= */
'use strict';

const battle = {
  farmAt: 0,          // fase (>0) de um mundo anterior em que o jogador está farmando; 0 = avanço normal
  enemy: null,
  heroes: [],
  popups: [],
  t: 0,
  combo: 0,
  comboTimer: 0,
  freeze: 0,           // segundos de CONGELAR
  shake: 0,
  playerSwing: 0,
  shots: [],            // projéteis e golpes dos aliados em voo
  fx: [],               // efeitos de impacto (corte, anel)
  coins: [],            // moedas que voam até o contador de ouro
  timers: [],           // ações atrasadas (ex.: som de vitória)
  banner: null,         // faixa grande no meio da tela
  slide: null,          // transição de mundo (cenário deslizando)
  flash: 0,             // clarão branco
  zoom: 0,              // pulso de zoom (crítico, chefe)
  fade: 0,
  comboPulse: 0,
  cheerT: 99,           // tempo desde a comemoração dos aliados
  deadTimer: 0,
  state: 'fighting'    // fighting | dead | bossLost
};

const MAIN_SLOT = { x: 450, y: 0 };
// 8 posições para os 8 aliados (ordem de desbloqueio). y negativo = fileira de trás
// (desenhada antes e um pouco menor), para ninguém ficar em cima de ninguém.
const HERO_SLOTS = [
  { x: 170, y: 0 },   { x: 275, y: 0 },   { x: 620, y: 0 },   { x: 730, y: 0 },
  { x: 560, y: -34 }, { x: 330, y: -34 }, { x: 62, y: -24 },   { x: 838, y: -24 }
];

function heroFootY() { return GROUND_Y + 210; }

// ------------------------------------------------- golpe animado do herói principal
// Cada FORMA (visual de KAEL_TIERS em core.js) pode ter a sua folha de golpe. As folhas originais ficam em
// codigo/arte-fonte/ e os quadros recortados em assets/<prefixo>1..N.webp (mesmo enquadramento em todas).
// Forma sem entrada aqui (ou com imagem faltando) usa a imagem parada de antes.
// O quadro 1 é a pose de espera. Cada toque toca os quadros 2 a N; se você tocar de novo no meio do golpe,
// ao terminar ele emenda outro golpe (tocando sem parar, fica em loop).
const KAEL_SWINGS = {
  'kael-00': { prefix: 'kael-forma1-', n: 8 },   // forma 1: roupas + espada de madeira (campeao1-golpe-folha-v5-madeira.jpg)
  'kael-05': { prefix: 'kael-forma2-', n: 8 },   // forma 2: Armadura de Ferro, nível 15 (campeao2-golpe-folha.webp)
  'kael-10': { prefix: 'kael-forma3-', n: 8 }    // forma 3: armadura de cristal, nível 30 (campeao3-golpe-folha.jpg)
};
const KAEL_SWING = {
  fps: 20,              // quadros por segundo do golpe (7 quadros = ~0,35 s por golpe)
  height: 383           // altura do quadro na tela (o personagem fica com ~300 px)
};
const kaelAnim = { f: 0, on: false, again: false };
// quadros da forma atual, ou null se ela não tiver animação (ou se as imagens ainda não carregaram)
function kaelSwingFrames() {
  const s = KAEL_SWINGS[kaelSprite()];
  if (!s) return null;
  const fr = [];
  for (let i = 1; i <= s.n; i++) fr.push(s.prefix + i);
  return fr.every(n => IMG[n] && IMG[n].naturalWidth) ? fr : null;
}
function kaelSwing() {
  if (!kaelAnim.on) { kaelAnim.on = true; kaelAnim.f = 1; kaelAnim.again = false; }
  else kaelAnim.again = true;                  // tocou durante o golpe: emenda mais um
}
function updateKaelAnim(dt) {
  if (!kaelAnim.on) return;
  kaelAnim.f += dt * KAEL_SWING.fps;
  const s = KAEL_SWINGS[kaelSprite()], n = s ? s.n : 1;
  if (kaelAnim.f >= n) {
    if (kaelAnim.again) { kaelAnim.f = 1 + (kaelAnim.f - n); kaelAnim.again = false; }
    else { kaelAnim.f = 0; kaelAnim.on = false; }
  }
}

// ------------------------------------------------------------ ataque dos aliados
// Cada aliado ataca no SEU ritmo. O dano por golpe é DPS x intervalo, então o DPS
// médio (e o balanceamento) continua exatamente o mesmo; só muda a sensação.
//   kind: 'arrow' | 'orb' | 'dagger' | 'slash'      flight: segundos até o impacto
const ALLY_ATTACK = {
  lyra:   { interval: 0.8, kind: 'arrow',  color: '#c8ffb0', flight: 0.20 },
  eldrin: { interval: 1.4, kind: 'orb',    color: '#b890ff', flight: 0.22 },
  vex:    { interval: 0.5, kind: 'dagger', color: '#ff9ec0', flight: 0.14 },
  siria:  { interval: 1.8, kind: 'orb',    color: '#ffe48a', flight: 0.24 },
  malok:  { interval: 1.1, kind: 'slash',  color: '#ffb070', flight: 0.12 },
  brann:  { interval: 1.5, kind: 'slash',  color: '#fff0b0', flight: 0.12 },
  nyx:    { interval: 1.6, kind: 'orb',    color: '#9a5aff', flight: 0.24 },
  zara:   { interval: 1.3, kind: 'slash',  color: '#ff6a5a', flight: 0.12 }
};
const ALLY_ATTACK_DEFAULT = { interval: 1.0, kind: 'orb', color: '#ffffff', flight: 0.2 };
const ALLY_ANIM_TIME = 0.35;      // duração do "golpe" do sprite

const allyStates = {};
function allyState(id) {
  if (!allyStates[id]) {
    const cfg = ALLY_ATTACK[id] || ALLY_ATTACK_DEFAULT;
    allyStates[id] = { t: Math.random() * cfg.interval, anim: 0 };   // fase aleatória: não batem juntos
  }
  return allyStates[id];
}

// aliados desbloqueados, na ordem de desbloqueio, já com a posição de cada um
function allyList() {
  const list = [];
  let slot = 0;
  for (const d of HERO_DEFS) {
    if (d.isMain || !G.heroes[d.id].unlocked) continue;
    list.push({ d, sp: HERO_SLOTS[slot % HERO_SLOTS.length], slot });
    slot++;
  }
  return list;
}

function allyHand(a) {
  const h = 236 * (1 + a.sp.y / 600);
  return { x: a.sp.x + (a.sp.x < MAIN_SLOT.x ? 46 : -46), y: heroFootY() + a.sp.y - h * 0.62 };
}

function launchAllyShot(a, cfg, e) {
  const dmg = heroDps(a.d.id) * cfg.interval;
  if (!(dmg > 0)) return;
  const from = allyHand(a);
  const hgt = e.boss ? 860 : 660;
  const to = { x: e.x + rand(-hgt * 0.08, hgt * 0.08), y: e.y - hgt * 0.5 + rand(-hgt * 0.14, hgt * 0.1) };
  battle.shots.push({ e, id: a.d.id, kind: cfg.kind, color: cfg.color, dmg,
                      from, to, t: 0, dur: cfg.flight, trail: 0, spin: rand(0, 6) });
  allyState(a.d.id).anim = 0.0001;
  sfx(cfg.kind);
}

function fireAllies(dt, e) {
  if (battle.freeze > 0 || e.invul) return;           // aliados congelados / alvo sumido
  for (const a of allyList()) {
    const cfg = ALLY_ATTACK[a.d.id] || ALLY_ATTACK_DEFAULT;
    const st = allyState(a.d.id);
    st.t += dt;
    let n = 0;
    while (st.t >= cfg.interval && n++ < 3) { st.t -= cfg.interval; launchAllyShot(a, cfg, e); }
    if (st.t > cfg.interval) st.t = cfg.interval * 0.99;          // sem rajada acumulada
  }
}

function shotPos(s, k) {
  const arc = s.kind === 'orb' ? 70 : (s.kind === 'arrow' ? 45 : (s.kind === 'dagger' ? 18 : 0));
  return { x: lerp(s.from.x, s.to.x, k), y: lerp(s.from.y, s.to.y, k) - Math.sin(Math.PI * k) * arc };
}

// chega no alvo: aplica o dano (só se o alvo ainda for o mesmo e estiver vivo) + efeito
function resolveShot(s) {
  const e = battle.enemy;
  battle.fx.push({ kind: s.kind === 'slash' ? 'slash' : 'ring', x: s.to.x, y: s.to.y, color: s.color,
                   age: 0, life: s.kind === 'slash' ? 0.26 : 0.22, rot: rand(-0.9, 0.9) });
  spawnParticles(s.to.x, s.to.y, s.color, 6, { min: 100, max: 300, life: 0.35, r: 4 });
  sfx('hit');
  if (e && s.e === e && !e.isDead && battle.state === 'fighting') hitEnemy(s.dmg, 'ally', false, { color: s.color, inflight: true, fromX: s.from.x });
}

function updateShots(dt) {
  for (let i = battle.shots.length - 1; i >= 0; i--) {
    const s = battle.shots[i];
    s.t += dt;
    if (s.kind === 'orb') {
      s.trail -= dt;
      if (s.trail <= 0) {
        s.trail = 0.03;
        const p = shotPos(s, Math.min(1, s.t / s.dur));
        spawnParticles(p.x, p.y, s.color, 1, { min: 10, max: 60, life: 0.25, r: 4, grav: 0, up: 0 });
      }
    }
    if (s.t >= s.dur) { battle.shots.splice(i, 1); resolveShot(s); }
  }
  for (let i = battle.fx.length - 1; i >= 0; i--) {
    battle.fx[i].age += dt;
    if (battle.fx[i].age >= battle.fx[i].life) battle.fx.splice(i, 1);
  }
  for (const id in allyStates) {                      // animação do sprite
    const st = allyStates[id];
    if (st.anim > 0) { st.anim += dt / ALLY_ANIM_TIME; if (st.anim >= 1) st.anim = 0; }
  }
}

function drawShots() {
  for (const s of battle.shots) {
    const k = Math.min(1, s.t / s.dur);
    const p = shotPos(s, k), q = shotPos(s, Math.max(0, k - 0.08));
    const ang = Math.atan2(p.y - q.y, p.x - q.x);
    ctx.save();
    ctx.translate(p.x, p.y);
    if (s.kind === 'arrow') {
      ctx.rotate(ang);
      ctx.strokeStyle = s.color; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-52, 0); ctx.lineTo(0, 0); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-6, -8); ctx.lineTo(-6, 8); ctx.closePath(); ctx.fill();
    } else if (s.kind === 'orb') {
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, s.color); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, 28, 0, 7); ctx.fill();
    } else if (s.kind === 'dagger') {
      ctx.rotate(s.spin + s.t * 40);
      ctx.fillStyle = s.color;
      ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(0, -6); ctx.lineTo(-12, 0); ctx.lineTo(0, 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-4, -2, 12, 4);
    } else {                                            // slash: risco rápido até o alvo
      ctx.rotate(ang);
      ctx.strokeStyle = s.color; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-90, 0); ctx.lineTo(0, 0); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-60, 0); ctx.lineTo(0, 0); ctx.stroke();
    }
    ctx.restore();
  }
  for (const f of battle.fx) {
    const a = f.age / f.life;
    ctx.save();
    ctx.globalAlpha = 1 - a;
    ctx.translate(f.x, f.y);
    if (f.kind === 'slash') {
      ctx.rotate(f.rot - 0.5);
      ctx.lineCap = 'round';
      ctx.strokeStyle = f.color; ctx.lineWidth = 20 * (1 - a) + 3;
      ctx.beginPath(); ctx.arc(0, 0, 80 + a * 30, -1.1, 1.1); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6 * (1 - a) + 1;
      ctx.beginPath(); ctx.arc(0, 0, 80 + a * 30, -1.1, 1.1); ctx.stroke();
    } else if (f.kind === 'burst') {
      ctx.strokeStyle = f.color; ctx.lineWidth = 18 * (1 - a) + 2;
      ctx.beginPath(); ctx.arc(0, 0, 20 + easeOut(a) * (f.size || 200), 0, 7); ctx.stroke();
    } else {
      ctx.strokeStyle = f.color; ctx.lineWidth = 8 * (1 - a) + 2;
      ctx.beginPath(); ctx.arc(0, 0, 16 + a * 56, 0, 7); ctx.stroke();
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------- inimigo
// modo 'farm': quando o jogador perde o boss, ele fica nessa fase matando
// monstros aleatorios (sem contar como avanco) ate conseguir matar o boss.
const INTRO_TIME = 1.9;
const LAND_AT = 0.3;           // fração da entrada em que o chefe encosta no chão

function spawnEnemy(farm) {
  const st = viewStage();
  const boss = isBossSt(st) && !farm && !battle.farmAt;
  const m = boss ? monsterFor(st) : monsterFor(st - (isBossSt(st) ? 1 : 0));   // monstro comum do mundo da fase
  // tipos de monstro comum (só a aparência e o HP mudam; ouro acompanha o HP, então
  // a média continua a mesma). O tesouro dá muito ouro mas foge e NÃO avança a fase.
  let type = 'normal', hpMul = 1, gMul = 1, label = null, life;
  if (!boss && st >= 2) {
    const tc = 0.04 * relicMul('tesouro'), r = Math.random();
    if (r < tc && !battle.lastTreasure) { type = 'tesouro'; hpMul = 0.7; gMul = 8; label = 'MONSTRO DO TESOURO'; life = 6; }
    else if (r < tc + 0.14) { type = 'veloz'; hpMul = 0.5; gMul = 0.5; label = 'VELOZ · ' + m.name; life = 5; }
    else if (r < tc + 0.28) { type = 'blindado'; hpMul = 2; gMul = 2.4; label = 'BLINDADO · ' + m.name; }
  }
  battle.lastTreasure = type === 'tesouro';
  const hp = (boss ? bossHp(st) : enemyHp(st)) * hpMul;
  // mecânica especial do chefe (a partir do mundo 2); sempre PAUSA o tempo, então não pesa no balanceamento
  const wn = worldNumber(st);
  const mech = boss && wn >= 2 ? ['vanish', 'freeze', 'shield'][(wn - 2) % 3] : null;
  battle.enemy = {
    type, goldMul: gMul, label, life, maxLife: life, mech, mechDone: false, invul: false, phase: null, fled: false,
    kind: m,
    sprite: m.sprite,
    stage: st,
    boss,
    hp, maxHp: hp,
    x: W / 2,
    y: GROUND_Y + 30,
    scale: boss ? 2.05 : 1.55,
    hurt: 0,
    dead: 0,
    isDead: false,
    timer: boss ? bossTime() : 0,
    maxTimer: boss ? bossTime() : 0,
    spawnAnim: 0,
    intro: boss ? INTRO_TIME : 0,     // entrada dramática do chefe (timer e golpes ficam parados)
    landed: false,
    kick: 0, kdir: 1,                 // tremida ao apanhar
    raged: false, rageK: 0,           // chefe furioso abaixo de 30% de vida
    rageT: 0
  };
  if (boss) { sfx('bossIn'); vib([40, 30, 40]); }
  battle.state = 'fighting';
  battle.deadTimer = 0;
  battle.combo = 0;
  battle.farming = !!farm || !!battle.farmAt;
  battle.isBossFight = boss;
}

// O jogador aperta o botão BOSS: só faz sentido no fim do mundo
// farmar uma fase já superada (de qualquer mundo, inclusive o atual) e voltar ao avanço
function startFarm(st) {
  if (!(st >= 1 && st < G.stage) || isBossSt(st)) return;
  battle.farmAt = st; ui.panel = null; ui.mapSel = 0;
  battle.shots.length = 0; battle.coins.length = 0; battle.fx.length = 0;
  for (const k in allyStates) delete allyStates[k];
  battle.slide = null; battle.freeze = 0;
  spawnEnemy(true);
  battle.banner = { title: 'FARMANDO', sub: 'MUNDO ' + worldNumber(st) + ' · FASE ' + stageInWorld(st) + ' · ' + WORLDS[worldOf(st)].name, color: '#ff9a5a', age: 0, life: 1.8 };
  sfx('world');
}
function backToProgress() {
  if (!battle.farmAt) return;
  battle.farmAt = 0; ui.panel = null;
  battle.shots.length = 0; battle.coins.length = 0; battle.fx.length = 0;
  for (const k in allyStates) delete allyStates[k];
  spawnEnemy(isBossSt(G.stage));            // no fim do mundo espera o botão BOSS em vez de lutar na hora
  battle.banner = { title: 'DE VOLTA AO AVANÇO', sub: 'MUNDO ' + worldNumber(G.stage), color: '#c8a8ff', age: 0, life: 1.6 };
  sfx('world');
}

function tryBoss() {
  if (battle.farmAt) { toast('VOLTE AO AVANÇO PARA DESAFIAR O BOSS'); return; }
  if (!isBossSt(G.stage)) { toast('O BOSS APARECE NA FASE 10'); return; }
  if (battle.state === 'fighting' && battle.isBossFight) return;   // já está com ele
  battle.farmCount = 0;
  spawnEnemy(false);
  battle.shake = 0.6;
}

// ---------------------------------------------------------------- dano
function hitEnemy(amount, src, isCrit, opt) {
  const e = battle.enemy;
  if (!e || e.isDead) return;
  if (e.invul && !(opt && opt.inflight)) {            // sumido ou com escudo
    if (e.phase && e.phase.type === 'shield' && src === 'tap') {
      e.phase.hits++; sfx('hit'); battle.shake = Math.min(1, battle.shake + 0.2);
      spawnParticles(e.x + rand(-120, 120), e.y - rand(150, 550), '#9ae8ff', 6, { min: 100, max: 300, life: 0.4, r: 4 });
      if (e.phase.hits >= e.phase.need) endPhase(e);
    }
    return;
  }
  // NÃO arredondar: nos primeiros níveis o dano é 1,07 / 1,14 / 1,22...
  // arredondar aqui fazia 3 níveis comprados continuarem mostrando "2".
  const dmg = amount;
  e.hp -= dmg;
  if (src === 'tap') e.hurt = 0.14;          // aliados batem muitas vezes por segundo: sem flash
  e.kick = Math.max(e.kick || 0, src === 'tap' ? (isCrit ? 1 : 0.7) : 0.3);   // tremida do monstro
  // RECUO (só visual): o golpe empurra o monstro para trás e ele volta como uma mola,
  // tombando para o lado oposto de quem bateu. Golpe grande (fração alta da vida) empurra mais.
  const fromX = opt && opt.fromX !== undefined ? opt.fromX : e.x + rand(-1, 1);
  e.kdir = fromX < e.x ? 1 : -1;
  const big = clamp(dmg / e.maxHp * (e.boss ? 25 : 8), 0, 1);
  const imp = src === 'tap' ? (isCrit ? 1.5 : 0.9) : (e.boss ? 0.35 : 0.2);
  e.recoilV = Math.min(18, (e.recoilV || 0) + (imp + big) * (e.boss ? 9 : 7));
  if (e.boss && src !== 'tap') e.hurt = Math.max(e.hurt || 0, 0.05);   // chefe pisca leve com os aliados
  e.lastHit = battle.t;
  if (src === 'tap') {
    G.taps++; if (isCrit) G.crits++;
    const ms = track('taps', 1).concat(isCrit ? track('crits', 1) : []);
    if (ms.length) { toast(ms[0]); sfx('win'); }
    sfx(isCrit ? 'crit' : 'tap');
    if (isCrit) {
      battle.zoom = 1; vib(15);
      battle.fx.push({ kind: 'burst', x: e.x, y: e.y - (e.boss ? 430 : 330), color: '#ffcf3a', age: 0, life: 0.35, size: 170 });
    }
  }

  // popup de dano (mostra decimal quando o número é pequeno)
  const col = isCrit ? '#ffcf3a' : (src === 'tap' ? '#ffffff' : ((opt && opt.color) || '#ffd0a0'));
  const sz = isCrit ? 84 : (src === 'tap' ? 58 : 36);
  const ally = src !== 'tap';
  battle.popups.push({
    x: e.x + rand(ally ? -110 : -70, ally ? 110 : 70),
    y: ally ? e.y - (e.boss ? 430 : 330) + rand(-50, 50) : e.y + rand(-40, 40),
    vy: isCrit ? -190 : -130,
    text: (isCrit ? fmtDmg(dmg) + '!' : fmtDmg(dmg)),
    life: isCrit ? 1.1 : 0.9, age: 0, color: col, size: sz, crit: isCrit
  });

  if (src === 'tap') {
    spawnParticles(e.x + rand(-40, 40), e.y + rand(-20, 20),
      isCrit ? '#ffcf3a' : '#fff3b0', isCrit ? 16 : 6, { min: 120, max: isCrit ? 520 : 320 });
    battle.shake = Math.min(1, battle.shake + (isCrit ? 0.45 : 0.25));
    battle.combo++;
    battle.comboPulse = 1;
    battle.comboTimer = 1.2;
    if (battle.combo % 25 === 0) {                      // marco de combo: 25, 50, 75...
      sfx('combo');
      battle.fx.push({ kind: 'burst', x: e.x, y: e.y - (e.boss ? 430 : 330), color: '#ffe066', age: 0, life: 0.5, size: 280 });
      battle.popups.push({ x: e.x, y: e.y - (e.boss ? 640 : 560), vy: -60, text: 'COMBO ×' + battle.combo + '!',
                           life: 1.3, age: 0, color: '#ffe066', size: 64, crit: true });
    }
    if (battle.combo > G.bestCombo) G.bestCombo = battle.combo;
    { const ms = track('combo', battle.combo, true); if (ms.length) { toast(ms[0]); sfx('win'); } }
  }

  if (e.boss && !e.raged && e.hp > 0 && e.hp / e.maxHp < 0.3) {   // FÚRIA: só visual
    e.raged = true;
    battle.shake = 0.8; battle.zoom = 1; sfx('rage'); vib([40, 30, 40]);
    battle.popups.push({ x: e.x, y: e.y - 700, vy: -40, text: 'FÚRIA!', life: 1.6, age: 0, color: '#ff4a3a', size: 76, crit: true });
  }

  if (e.hp <= 0) {
    e.hp = 0;
    e.isDead = true;
    onEnemyDead();
  }
}

function onEnemyDead() {
  const e = battle.enemy;
  const gold = killGold(e.maxHp, e.stage || G.stage) * (e.boss ? 6 : 1) * (e.goldMul || 1) * goldMul();
  G.gold += gold;
  G.kills++;
  const msgs = track('kills', 1);
  let relic = null;
  if (e.boss) { G.bosses++; msgs.push(...track('bosses', 1)); relic = giveRelic(); }
  if (e.type === 'tesouro') { G.treasures++; msgs.push(...track('treasures', 1)); }
  if (msgs.length) toast(msgs[0]);
  battle.popups.push({
    x: e.x, y: e.y - 60, vy: -90, text: '+' + fmt(gold) + ' ◈',
    life: 1.4, age: 0, color: '#ffd24a', size: 46, crit: false
  });
  spawnParticles(e.x, e.y, '#ffcf5a', e.boss ? 60 : 26, { min: 200, max: 620, life: 1.0, r: 5 });
  battle.shake = e.boss ? 1 : 0.45;
  battle.deadTimer = 0;
  battle.state = 'dead';
  // clarão + onda + moedas voando até o contador de ouro
  battle.flash = e.boss ? 0.55 : 0.22;
  battle.fx.push({ kind: 'burst', x: e.x, y: e.y - (e.boss ? 430 : 330), color: '#ffffff', age: 0, life: 0.5, size: e.boss ? 420 : 230 });
  const n = e.boss ? 18 : (e.type === 'tesouro' ? 22 : 6);
  for (let i = 0; i < n; i++) {
    battle.coins.push({ x: e.x + rand(-50, 50), y: e.y - (e.boss ? 430 : 330) + rand(-60, 60),
                        vx: rand(-420, 420), vy: -rand(500, 1000), age: 0, fly: rand(0.35, 0.6), phase: 0, sp: 0, spin: rand(0, 6) });
  }
  if (e.boss) {
    sfx('bossDie'); vib([80, 40, 160]);
    battle.zoom = 1; battle.cheerT = 0;
    battle.banner = { title: 'CHEFE DERROTADO!', sub: 'RELÍQUIA: ' + relic.name + ' Nv ' + relicLv(relic.id), color: '#ffd24a', age: 0, life: 1.7 };
    battle.timers.push({ t: 0.7, fn: () => sfx('win') });
  } else if (e.type === 'tesouro') {
    sfx('win');
    battle.popups.push({ x: e.x, y: e.y - 560, vy: -70, text: 'TESOURO!', life: 1.3, age: 0, color: '#ffd24a', size: 70, crit: true });
  } else {
    sfx('kill');
  }
}

// monstro veloz / de tesouro fugiu: sem ouro (o veloz avança a fase, o tesouro não)
function onEnemyFled() {
  const e = battle.enemy;
  e.isDead = true; e.fled = true;
  battle.deadTimer = 0; battle.state = 'dead';
  battle.popups.push({ x: e.x, y: e.y - 400, vy: -60, text: 'FUGIU!', life: 1.0, age: 0, color: '#b0b0c0', size: 56, crit: false });
  sfx('fail');
}

// ---- mecânicas dos chefes (mundo 2+): todas PAUSAM o tempo de 20 s
function startMech(e) {
  e.mechDone = true;
  const say = (t, c) => battle.popups.push({ x: e.x, y: e.y - 740, vy: -40, text: t, life: 1.6, age: 0, color: c, size: 70, crit: true });
  battle.shake = 0.7; battle.zoom = 0.8; sfx('rage'); vib([30, 20, 30]);
  if (e.mech === 'vanish') { say('SUMIU!', '#c8a8ff'); e.invul = true; e.phase = { type: 'vanish', t: 0, dur: 1.6 }; }
  else if (e.mech === 'shield') { say('ESCUDO! TOQUE!', '#9ae8ff'); e.invul = true; e.phase = { type: 'shield', t: 0, dur: 4, hits: 0, need: 8 }; }
  else if (e.mech === 'freeze') { say('CONGELOU!', '#7fd8ff'); battle.freeze = 3; }   // aliados param; seus toques valem x2
}
function endPhase(e) {
  battle.fx.push({ kind: 'burst', x: e.x, y: e.y - 400, color: e.phase && e.phase.type === 'shield' ? '#9ae8ff' : '#c8a8ff', age: 0, life: 0.5, size: 300 });
  spawnParticles(e.x, e.y - 350, '#ffffff', 20, { min: 150, max: 450, life: 0.6, r: 5 });
  e.invul = false; e.phase = null; battle.shake = 0.6; sfx('kill');
}

// ---------------------------------------------------------------- timer
function updateBattle(dt) {
  battle.t += dt;
  if (battle.shake > 0) battle.shake = Math.max(0, battle.shake - dt * 2.2);
  if (battle.playerSwing > 0) battle.playerSwing = Math.max(0, battle.playerSwing - dt * 4.5);
  if (battle.freeze > 0) battle.freeze = Math.max(0, battle.freeze - dt);

  updateParticles(dt);
  updateShots(dt);
  updateKaelAnim(dt);
  updateExtras(dt);

  // popups
  for (let i = battle.popups.length - 1; i >= 0; i--) {
    const p = battle.popups[i];
    p.age += dt;
    p.y += p.vy * dt;
    p.vy *= 0.94;
    if (p.age >= p.life) battle.popups.splice(i, 1);
  }

  const e = battle.enemy;
  if (!e) return;

  if (e.spawnAnim < 1) e.spawnAnim = Math.min(1, e.spawnAnim + dt * (e.boss ? 4 : 2.5));
  if (e.kick > 0) e.kick = Math.max(0, e.kick - dt * 5);
  // mola do recuo (volta para o lugar balançando um pouco)
  if (e.recoil || e.recoilV) {
    e.recoilV = (e.recoilV || 0) + (-220 * (e.recoil || 0) - 16 * e.recoilV) * dt;
    e.recoil = clamp((e.recoil || 0) + e.recoilV * dt, -0.6, 1);
    if (Math.abs(e.recoil) < 0.002 && Math.abs(e.recoilV) < 0.02) e.recoil = e.recoilV = 0;
  }
  // "rastro" da barra de vida: fica parado um instante e depois desce até a vida atual
  if (e.ghost === undefined || e.ghost < e.hp) e.ghost = e.hp;
  else if (battle.t - (e.lastHit || 0) > 0.35) e.ghost = Math.max(e.hp, e.ghost - e.maxHp * 0.8 * dt);
  if (e.raged) e.rageK = Math.min(1, e.rageK + dt * 2);

  // entrada do chefe: cai, treme a tela, e só então o tempo e os golpes começam
  if (e.intro > 0) {
    e.intro -= dt;
    const p = 1 - e.intro / INTRO_TIME;
    if (!e.landed && p >= LAND_AT) {
      e.landed = true;
      battle.shake = 1; battle.zoom = 1; e.kick = 1; vib([60, 30, 120]);
      spawnParticles(e.x, e.y, '#c9b896', 34, { min: 200, max: 640, life: 0.8, r: 8 });
      battle.fx.push({ kind: 'burst', x: e.x, y: e.y, color: '#e8dcc0', age: 0, life: 0.6, size: 420 });
    }
    if (e.intro <= 0) e.intro = 0;
  }

  // chefe furioso solta faíscas vermelhas
  if (e.rageK > 0 && !e.isDead) {
    e.rageT -= dt;
    if (e.rageT <= 0) {
      e.rageT = 0.08;
      spawnParticles(e.x + rand(-170, 170), e.y - rand(120, 560), '#ff4020', 1, { min: 20, max: 90, life: 0.7, r: 5, grav: -300 });
    }
  }

  if (battle.state === 'fighting' && !(e.intro > 0)) {
    if (e.life !== undefined && !e.isDead) {                    // veloz / tesouro: foge se demorar
      e.life -= dt;
      if (e.life <= 0) { onEnemyFled(); return; }
    }
    if (e.boss && e.mech && !e.mechDone && !e.isDead && e.hp / e.maxHp < 0.6) startMech(e);
    if (e.phase) { e.phase.t += dt; if (e.phase.t >= e.phase.dur) endPhase(e); }
    if (e.type === 'tesouro' && Math.random() < dt * 14)
      spawnParticles(e.x + rand(-140, 140), e.y - rand(80, 480), '#ffe066', 1, { min: 10, max: 60, life: 0.6, r: 4, grav: -120 });
    // combo decai
    if (battle.comboTimer > 0) {
      battle.comboTimer -= dt;
      if (battle.comboTimer <= 0) battle.combo = 0;
    }
    // aliados atacam, cada um no seu ritmo (ver ALLY_ATTACK)
    // (depois que o tempo do chefe acaba, não sai golpe novo; os que já estão em voo ainda contam)
    if (!e.isDead && !(e.boss && e.timer <= 0)) fireAllies(dt, e);
    // timer do chefe
    if (e.boss && battle.freeze <= 0 && !e.phase) {
      e.timer = Math.max(0, e.timer - dt);
      // golpes dos aliados já disparados dentro do tempo ainda podem derrotar o chefe
      if (e.timer <= 0 && !battle.shots.some(s => s.e === e)) {
        battle.state = 'bossLost';
        battle.shake = 1;
        sfx('lose'); vib([200, 80, 200]);
      }
    }
  }

  if (battle.state === 'bossLost') {
    battle.lostTimer = (battle.lostTimer || 0) + dt;
    if (battle.lostTimer > 2.2) { battle.lostTimer = 0; spawnEnemy(true); }
  }

  if (battle.state === 'dead') {
    battle.deadTimer += dt;
    e.dead = Math.min(1, battle.deadTimer * 2.2);
    if (battle.deadTimer > (e.boss ? 1.7 : 0.85)) {
      if (battle.farming || e.type === 'tesouro') {
        // preso no boss: continua farmando monstros ate o jogador apertar BOSS
        spawnEnemy(battle.farming);
      } else {
        // boss derrotado -> avanca e troca de mundo a cada 10
        const prevWorld = worldOf(G.stage);
        G.stage++;
        if (G.stage > G.bestStage) G.bestStage = G.stage;
        if (G.stage > G.runBest) G.runBest = G.stage;
        G.worldIndex = worldOf(G.stage);
        if (G.worldIndex !== prevWorld) {            // mudou de mundo: cenário desliza + faixa
          battle.slide = { from: prevWorld, to: G.worldIndex, k: 0 };
          battle.cheerT = 0;
          battle.banner = { title: 'MUNDO ' + worldNumber(G.stage), sub: WORLDS[G.worldIndex].name, color: '#c8a8ff', age: 0, life: 2.2 };
          sfx('world');
        }
        G.maxWorld = Math.max(G.maxWorld || 1, worldNumber(G.stage));
        spawnEnemy(false);
        saveGame();
      }
    }
  }

  if (e.hurt > 0) e.hurt = Math.max(0, e.hurt - dt);
}

// ---- animações auxiliares (só visual): moedas, clarão, zoom, faixas, transição
function updateExtras(dt) {
  if (battle.flash > 0) battle.flash = Math.max(0, battle.flash - dt * 2.4);
  if (battle.zoom > 0) battle.zoom = Math.max(0, battle.zoom - dt * 4);
  if (battle.comboPulse > 0) battle.comboPulse = Math.max(0, battle.comboPulse - dt * 6);
  if (battle.cheerT < 99) battle.cheerT += dt;
  if (battle.banner) { battle.banner.age += dt; if (battle.banner.age >= battle.banner.life) battle.banner = null; }
  if (battle.slide) { battle.slide.k += dt / 0.9; if (battle.slide.k >= 1) battle.slide = null; }
  for (let i = battle.timers.length - 1; i >= 0; i--) {
    const q = battle.timers[i]; q.t -= dt;
    if (q.t <= 0) { battle.timers.splice(i, 1); q.fn(); }
  }
  // ouro "contando" no HUD
  if (ui.goldShown === undefined || G.gold < ui.goldShown) ui.goldShown = G.gold;
  else {
    ui.goldShown += (G.gold - ui.goldShown) * Math.min(1, dt * 6);
    if (G.gold - ui.goldShown < Math.max(0.5, G.gold * 1e-4)) ui.goldShown = G.gold;
  }
  battle.chk = (battle.chk || 0) + dt;
  if (battle.chk > 2) {
    battle.chk = 0; dailyEnsure();
    const ach = checkAchievements();
    if (ach.length) { toast(ach[0]); sfx('win'); }
  }
  if (ui.rebirthConfirm > 0) ui.rebirthConfirm = Math.max(0, ui.rebirthConfirm - dt);
  if (ui.coinPulse > 0) ui.coinPulse = Math.max(0, ui.coinPulse - dt * 5);
  if (ui.press) { ui.press.age += dt; if (ui.press.age > 0.2) ui.press = null; }
  // moedas: sobem, e depois voam em direção ao contador
  const tg = ui.coinTarget || { x: W - 140, y: 40 };
  for (let i = battle.coins.length - 1; i >= 0; i--) {
    const c = battle.coins[i];
    c.age += dt;
    if (c.phase === 0) {
      c.vy += 1500 * dt; c.x += c.vx * dt; c.y += c.vy * dt;
      if (c.age > c.fly) { c.phase = 1; c.sp = 300; }
    } else {
      c.sp += 2800 * dt;
      const dx = tg.x - c.x, dy = tg.y - c.y, d = Math.hypot(dx, dy), step = c.sp * dt;
      if (d <= step + 16) { battle.coins.splice(i, 1); ui.coinPulse = 1; sfx('coin'); }
      else { c.x += dx / d * step; c.y += dy / d * step; }
    }
  }
}

function drawCoins() {
  for (const c of battle.coins) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(Math.max(0.15, Math.abs(Math.cos(c.spin + c.age * 12))), 1);
    drawCoin(0, 0, 16);
    ctx.restore();
  }
}

function drawBanner() {
  const b = battle.banner; if (!b) return;
  const k = b.age / b.life;
  const inK = Math.min(1, b.age / 0.25), outK = k > 0.8 ? (1 - k) / 0.2 : 1;
  const sc = 1 + (1 - easeOut(inK)) * 1.2;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, inK * outK));
  const y = ARENA.y + 300;
  ctx.fillStyle = 'rgba(8,2,16,0.6)';
  ctx.fillRect(0, y - 70 * Math.min(1, sc), W, 190);
  ctx.translate(W / 2, y);
  ctx.scale(sc, sc);
  txt(b.title, 0, 20, 72, b.color, { align: 'center', weight: 900, stroke: '#1a0a2a', strokeSize: 14 });
  if (b.sub) txt(b.sub, 0, 84, 38, '#ffffff', { align: 'center', weight: 800, stroke: '#1a0a2a', strokeSize: 8 });
  ctx.restore();
}

// ---- cena de entrada do chefe (escurece, "CHEFE!" e o nome)
function bossIntroP(e) { return e.intro > 0 ? 1 - e.intro / INTRO_TIME : 1; }
function drawBossIntroDark(e) {
  if (!(e.intro > 0)) return;
  const p = bossIntroP(e);
  const a = 0.62 * (p < 0.85 ? 1 : (1 - p) / 0.15);
  ctx.fillStyle = `rgba(10,0,8,${a})`;
  ctx.fillRect(0, ARENA.y, W, ARENA.h);
  const pulse = 0.5 + 0.5 * Math.sin(battle.t * 9);
  const g = ctx.createRadialGradient(W / 2, ARENA.y + ARENA.h * 0.5, ARENA.h * 0.2, W / 2, ARENA.y + ARENA.h * 0.5, ARENA.h * 0.7);
  g.addColorStop(0, 'rgba(120,0,0,0)'); g.addColorStop(1, `rgba(160,10,0,${(0.25 + 0.2 * pulse) * (a / 0.62)})`);
  ctx.fillStyle = g; ctx.fillRect(0, ARENA.y, W, ARENA.h);
}
function drawBossIntroText(e) {
  if (!(e.intro > 0)) return;
  const p = bossIntroP(e);
  if (p < LAND_AT) return;
  const q = (p - LAND_AT) / 0.12, out = p > 0.85 ? (1 - p) / 0.15 : 1;
  const sc = 1 + (1 - easeOut(Math.min(1, q))) * 1.0;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, q * 2)) * out;
  ctx.translate(W / 2, ARENA.y + 330); ctx.scale(sc, sc);
  txt('CHEFE!', 0, 0, 130, '#ff4a3a', { align: 'center', weight: 900, stroke: '#1a0000', strokeSize: 22 });
  txt(e.kind.name, 0, 70, 46, '#ffe0c0', { align: 'center', weight: 900, stroke: '#1a0000', strokeSize: 10 });
  ctx.restore();
}

// --------------------------------------------------------------- desenho
function drawBattle() {
  const e = battle.enemy;
  const t = battle.t;

  // pulso de zoom (crítico, chegada e morte do chefe)
  ctx.save();
  if (battle.zoom > 0) {
    const z = 1 + battle.zoom * 0.035, cy0 = ARENA.y + ARENA.h * 0.6;
    ctx.translate(W / 2, cy0); ctx.scale(z, z); ctx.translate(-W / 2, -cy0);
  }

  // chão + cenário (na troca de mundo o cenário antigo sai deslizando)
  if (battle.slide) {
    const k = battle.slide.k, ek = k * k * (3 - 2 * k);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, ARENA.y, W, ARENA.h); ctx.clip();
    ctx.save(); ctx.translate(-ek * W, 0); drawScene(battle.slide.from, t); ctx.restore();
    ctx.save(); ctx.translate((1 - ek) * W, 0); drawScene(battle.slide.to, t); ctx.restore();
    ctx.restore();
  } else {
    drawScene(worldOf(viewStage()), t);
  }

  if (!e) { ctx.restore(); return; }
  drawBossIntroDark(e);

  // monstro (o chefe cai do alto; o comum chega andando pela direita)
  const shakeX = battle.shake > 0 ? rand(-1, 1) * battle.shake * 12 : 0;
  const shakeY = battle.shake > 0 ? rand(-1, 1) * battle.shake * 12 : 0;
  let dropY = 0;
  if (e.boss && e.intro > 0) {
    const p = bossIntroP(e);
    dropY = p < LAND_AT ? -1100 * (1 - Math.pow(p / LAND_AT, 2)) : 0;
  }
  let enterX = e.boss ? 0 : (1 - easeOut(e.spawnAnim)) * 280;
  if (e.type === 'veloz') enterX += Math.sin(t * 7) * 50;           // não para quieto
  if (e.type === 'tesouro') enterX += Math.sin(t * 4) * 130;
  if (e.fled) enterX += battle.deadTimer * 1000;                    // sai correndo
  const tcMap = { tesouro: ['#ffd24a', 0.32 + 0.14 * Math.sin(t * 8)], blindado: ['#8ab4ff', 0.3], veloz: ['#7aff9a', 0.18] };
  const tc = tcMap[e.type];
  const vanishA = e.phase && e.phase.type === 'vanish' ? 0.08 + 0.06 * Math.sin(t * 30) : 1;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  drawMonsterSprite(e.sprite, e.x, e.y + dropY, (e.boss ? 860 : 660),
    { t, hurt: e.hurt, dead: e.dead, spawn: e.spawnAnim, kick: e.kick, kdir: e.kdir, rage: e.rageK, recoil: e.recoil || 0,
      hop: !e.boss, offX: enterX, tc: tc && tc[0], ta: tc && tc[1], alpha: vanishA });
  ctx.restore();

  // PERSONAGENS
  // O principal (isMain) fica à frente, centro-esquerda, e SÓ se anima quando o
  // jogador clica. Os aliados ficam atrás, cada um atacando no seu próprio ritmo.
  const yh = heroFootY();

  // ---- aliados: monta a lista e desenha a fileira de trás -> principal -> fileira da frente
  const lost = battle.state === 'bossLost';
  const allies = allyList().map((a, i) => ({ d: a.d, sp: a.sp, attacking: allyState(a.d.id).anim,
                                              cheer: (battle.cheerT - i * 0.07) / 0.9 }));
  const drawAlly = a => drawHeroSprite(a.d.sprite, a.sp.x, yh + a.sp.y, 236 * (1 + a.sp.y / 600),
    { t, attack: a.attacking, dir: Math.sign(e.x - a.sp.x), cheer: a.cheer, droop: lost,
      tier: evoTier(G.heroes[a.d.id].level), aura: a.d.body, frozen: battle.freeze > 0 });
  allies.filter(a => a.sp.y < 0).forEach(drawAlly);

  // ---- principal
  const mh = mainHero();
  const swing = battle.playerSwing || 0;                       // 0..1, decai com o tempo
  const kFrames = kaelSwingFrames();
  if (kFrames) {                                               // forma com golpe animado
    const fr = kFrames[kaelAnim.on ? Math.min(kFrames.length - 1, Math.floor(kaelAnim.f)) : 0];
    drawHeroSprite(fr, MAIN_SLOT.x, yh + 16, KAEL_SWING.height, { t, attack: swing * 0.3, cheer: battle.cheerT / 0.9, droop: lost });
  } else {
    drawHeroSprite(kaelSprite(), MAIN_SLOT.x, yh + 16, 288, { t, attack: swing, cheer: battle.cheerT / 0.9, droop: lost });
  }
  // anel de destaque sob o principal
  ctx.save();
  ctx.globalAlpha = 0.5 + Math.sin(t * 3) * 0.15;
  ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(MAIN_SLOT.x, yh + 18, 58, 16, 0, 0, 7);
  ctx.stroke();
  ctx.restore();

  allies.filter(a => a.sp.y >= 0).forEach(drawAlly);

  drawShots();
  if (e.phase && e.phase.type === 'shield') {                         // bolha de gelo do chefe
    const hh = e.boss ? 860 : 660, cy2 = e.y - hh * 0.5;
    ctx.fillStyle = 'rgba(140,225,255,0.22)';
    ctx.beginPath(); ctx.ellipse(e.x, cy2, hh * 0.42, hh * 0.55, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(220,248,255,0.9)'; ctx.lineWidth = 6; ctx.stroke();
    txt(String(Math.max(0, e.phase.need - e.phase.hits)), e.x, cy2 + 30, 110, '#e8fbff',
        { align: 'center', weight: 900, stroke: '#0a3a55', strokeSize: 14 });
  }
  drawParticles();
  drawCoins();
  ctx.restore();                                     // fim do zoom

  if (battle.flash > 0) {                            // clarão da morte
    ctx.fillStyle = `rgba(255,255,255,${battle.flash})`;
    ctx.fillRect(0, ARENA.y, W, ARENA.h);
  }
  drawPopups();
  if (e.maxLife && !e.isDead) {                                       // barra de fuga
    const k = clamp(e.life / e.maxLife, 0, 1);
    ctx.fillStyle = 'rgba(10,5,20,0.7)'; roundRect(ctx, W / 2 - 130, ARENA.y + 16, 260, 20, 10); ctx.fill();
    ctx.fillStyle = k > 0.4 ? '#ffd24a' : '#ff5a4a'; roundRect(ctx, W / 2 - 128, ARENA.y + 18, Math.max(4, 256 * k), 16, 8); ctx.fill();
    txt('FUGINDO! TOQUE!', W / 2, ARENA.y + 62, 22, '#ffffff', { align: 'center', weight: 900, stroke: '#1a0a2a', strokeSize: 6 });
  }
  drawBossIntroText(e);
  drawBanner();
}

function drawPopups() {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const p of battle.popups) {
    const a = 1 - p.age / p.life;
    const jx = p.crit && p.age < 0.25 ? rand(-6, 6) : 0, jy = p.crit && p.age < 0.25 ? rand(-6, 6) : 0;
    const pop = p.age < 0.12 ? 1.3 - (p.age / 0.12) * 0.3 : 1;
    ctx.globalAlpha = Math.min(1, a * 1.6);
    ctx.font = `900 ${Math.round(p.size * pop)}px "Trebuchet MS", sans-serif`;
    ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.strokeText(p.text, p.x + jx, p.y + jy);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x + jx, p.y + jy);
  }
  ctx.globalAlpha = 1;
}
