/* =========================================================================
   BATALHA — inimigo atual, heróis, toque, ondas, chefe com timer.
   ========================================================================= */
'use strict';

const battle = {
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
}

function fireAllies(dt, e) {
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
  if (e && s.e === e && !e.isDead && battle.state === 'fighting') hitEnemy(s.dmg, 'ally', false, { color: s.color });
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
function spawnEnemy(farm) {
  const st = G.stage;
  const boss = isBossSt(st) && !farm;
  const m = boss ? monsterFor(st) : monsterFor(1 + Math.floor(Math.random() * Math.max(1, st)));
  const hp = boss ? bossHp(st) : enemyHp(st);
  battle.enemy = {
    kind: m,
    sprite: m.sprite,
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
    spawnAnim: 0
  };
  battle.state = 'fighting';
  battle.deadTimer = 0;
  battle.combo = 0;
  battle.farming = !!farm;
  battle.isBossFight = boss;
}

// O jogador aperta o botão BOSS: só faz sentido no fim do mundo
function tryBoss() {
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
  // NÃO arredondar: nos primeiros níveis o dano é 1,07 / 1,14 / 1,22...
  // arredondar aqui fazia 3 níveis comprados continuarem mostrando "2".
  const dmg = amount;
  e.hp -= dmg;
  if (src === 'tap') e.hurt = 0.14;          // aliados batem muitas vezes por segundo: sem flash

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
    battle.comboTimer = 1.2;
    if (battle.combo > G.bestCombo) G.bestCombo = battle.combo;
  }

  if (e.hp <= 0) {
    e.hp = 0;
    e.isDead = true;
    onEnemyDead();
  }
}

function onEnemyDead() {
  const e = battle.enemy;
  const gold = killGold(e.maxHp, G.stage) * (e.boss ? 6 : 1);
  G.gold += gold;
  G.kills++;
  battle.popups.push({
    x: e.x, y: e.y - 60, vy: -90, text: '+' + fmt(gold) + ' ◈',
    life: 1.4, age: 0, color: '#ffd24a', size: 46, crit: false
  });
  spawnParticles(e.x, e.y, '#ffcf5a', e.boss ? 60 : 26, { min: 200, max: 620, life: 1.0, r: 5 });
  battle.shake = e.boss ? 1 : 0.45;
  battle.deadTimer = 0;
  battle.state = 'dead';
  if (e.boss) {
    // sobe mundo ao matar chefe? não: só avança fase
  }
}

// ---------------------------------------------------------------- timer
function updateBattle(dt) {
  battle.t += dt;
  if (battle.shake > 0) battle.shake = Math.max(0, battle.shake - dt * 2.2);
  if (battle.playerSwing > 0) battle.playerSwing = Math.max(0, battle.playerSwing - dt * 4.5);
  if (battle.freeze > 0) battle.freeze = Math.max(0, battle.freeze - dt);

  updateParticles(dt);
  updateShots(dt);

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

  if (e.spawnAnim < 1) e.spawnAnim = Math.min(1, e.spawnAnim + dt * 4);

  if (battle.state === 'fighting') {
    // combo decai
    if (battle.comboTimer > 0) {
      battle.comboTimer -= dt;
      if (battle.comboTimer <= 0) battle.combo = 0;
    }
    // aliados atacam, cada um no seu ritmo (ver ALLY_ATTACK)
    // (depois que o tempo do chefe acaba, não sai golpe novo; os que já estão em voo ainda contam)
    if (!e.isDead && !(e.boss && e.timer <= 0)) fireAllies(dt, e);
    // timer do chefe
    if (e.boss && battle.freeze <= 0) {
      e.timer = Math.max(0, e.timer - dt);
      // golpes dos aliados já disparados dentro do tempo ainda podem derrotar o chefe
      if (e.timer <= 0 && !battle.shots.some(s => s.e === e)) {
        battle.state = 'bossLost';
        battle.shake = 1;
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
    if (battle.deadTimer > 0.85) {
      if (battle.farming) {
        // preso no boss: continua farmando monstros ate o jogador apertar BOSS
        spawnEnemy(true);
      } else {
        // boss derrotado -> avanca e troca de mundo a cada 10
        G.stage++;
        if (G.stage > G.bestStage) G.bestStage = G.stage;
        G.worldIndex = worldOf(G.stage);
        G.maxWorld = Math.max(G.maxWorld || 1, worldNumber(G.stage));
        spawnEnemy(false);
        saveGame();
      }
    }
  }

  if (e.hurt > 0) e.hurt = Math.max(0, e.hurt - dt);
}

// --------------------------------------------------------------- desenho
function drawBattle() {
  const e = battle.enemy;
  const t = battle.t;

  // chão + cenário
  drawScene(worldOf(G.stage), t);

  if (!e) return;

  // monstro
  const sc = e.scale * (0.6 + 0.4 * easeOut(e.spawnAnim));
  const shakeX = battle.shake > 0 ? rand(-1, 1) * battle.shake * 12 : 0;
  const shakeY = battle.shake > 0 ? rand(-1, 1) * battle.shake * 12 : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  drawMonsterSprite(e.sprite, e.x, e.y, (e.boss ? 860 : 660), { t, hurt: e.hurt, dead: e.dead, spawn: e.spawnAnim });
  ctx.restore();

  // PERSONAGENS
  // O principal (isMain) fica à frente, centro-esquerda, e SÓ se anima quando o
  // jogador clica. Os aliados ficam atrás, cada um atacando no seu próprio ritmo.
  const yh = heroFootY();

  // ---- aliados: monta a lista e desenha a fileira de trás -> principal -> fileira da frente
  const allies = allyList().map(a => ({ d: a.d, sp: a.sp, attacking: allyState(a.d.id).anim }));
  const drawAlly = a => drawHeroSprite(a.d.sprite, a.sp.x, yh + a.sp.y, 236 * (1 + a.sp.y / 600), { t, attack: a.attacking });
  allies.filter(a => a.sp.y < 0).forEach(drawAlly);

  // ---- principal
  const mh = mainHero();
  const swing = battle.playerSwing || 0;                       // 0..1, decai com o tempo
  drawHeroSprite(mh.sprite, MAIN_SLOT.x, yh + 16, 288, { t, attack: swing });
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
  drawParticles();
  drawPopups();
}

function drawPopups() {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const p of battle.popups) {
    const a = 1 - p.age / p.life;
    const pop = p.age < 0.12 ? 1.3 - (p.age / 0.12) * 0.3 : 1;
    ctx.globalAlpha = Math.min(1, a * 1.6);
    ctx.font = `900 ${Math.round(p.size * pop)}px "Trebuchet MS", sans-serif`;
    ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.strokeText(p.text, p.x, p.y);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;
}
