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
function hitEnemy(amount, src, isCrit) {
  const e = battle.enemy;
  if (!e || e.isDead) return;
  // NÃO arredondar: nos primeiros níveis o dano é 1,07 / 1,14 / 1,22...
  // arredondar aqui fazia 3 níveis comprados continuarem mostrando "2".
  const dmg = amount;
  e.hp -= dmg;
  e.hurt = 0.14;

  // popup de dano (mostra decimal quando o número é pequeno)
  const col = isCrit ? '#ffcf3a' : (src === 'tap' ? '#ffffff' : '#ffd0a0');
  const sz = isCrit ? 84 : (src === 'tap' ? 58 : 40);
  battle.popups.push({
    x: e.x + rand(-70, 70), y: e.y + rand(-40, 40),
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
    // heróis batem automático
    const dps = totalDps();
    if (dps > 0 && !e.isDead) {
      e._dpsAccum = (e._dpsAccum || 0) + dps * dt;
      if (e._dpsAccum >= 1) {
        const dmg = Math.floor(e._dpsAccum);
        e._dpsAccum -= dmg;
        // dano dos heróis não gera popup individual a cada frame; agrupa
        e.hp -= dmg;
        if (e.hp <= 0) { e.hp = 0; e.isDead = true; onEnemyDead(); }
      }
    }
    // timer do chefe
    if (e.boss && battle.freeze <= 0) {
      e.timer -= dt;
      if (e.timer <= 0) {
        e.timer = 0;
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
  const slots = HERO_SLOTS;

  // ---- aliados: monta a lista e desenha a fileira de trás -> principal -> fileira da frente
  const allies = [];
  let slot = 0;
  for (const d of HERO_DEFS) {
    if (d.isMain) continue;
    if (!G.heroes[d.id].unlocked) continue;
    const sp = slots[slot % slots.length];
    // cada aliado tem fase própria -> não batem todos juntos
    const phase = (t * 1.5 + slot * 0.37) % 1;
    const attacking = battle.state === 'fighting' ? Math.max(0, Math.sin(phase * Math.PI * 2)) : 0;
    allies.push({ d, sp, attacking });
    slot++;
  }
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
