/* =========================================================================
   MAIN — loop, entrada, ações, resize.
   ========================================================================= */
'use strict';

const DPR = Math.min(2, window.devicePixelRatio || 1);

function resize() {
  const vw = window.innerWidth, vh = window.innerHeight;
  const scale = Math.min(vw / W, vh / H);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  canvas.style.width = Math.round(W * scale) + 'px';
  canvas.style.height = Math.round(H * scale) + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener('resize', resize);

// --------------------------------------------------------------- ações
function tryBuyHero(id) {
  const d = HERO_DEFS.find(x => x.id === id);
  const st = G.heroes[id];
  if (d.isMain) { ui.panel = 'upgrades'; return; }   // leva para o painel de melhorias
  const cost = st.unlocked ? heroCost(id) : heroBaseCost(id);
  if (G.gold < cost) { toast('FALTAM ' + fmt(cost - G.gold) + ' DE OURO'); sfx('fail'); return; }
  G.gold -= cost; sfx('buy');
  if (!st.unlocked) { st.unlocked = true; st.level = 1; toast(d.name + ' ENTROU NO TIME!'); }
  else { st.level++; toast(d.name + ' Nv ' + st.level); }
  saveGame();
}

function tryUpgrade(id) {
  if (id === 'tap') {
    const c = tapCost();
    if (G.gold < c) { toast('OURO INSUFICIENTE'); sfx('fail'); return; }
    G.gold -= c; G.tapLevel++; sfx('buy');
    toast('TOQUE Nv ' + G.tapLevel);
  } else if (id === 'crit') {
    const c = critCost();
    if (G.gold < c) { toast('OURO INSUFICIENTE'); sfx('fail'); return; }
    if (critChance() >= BAL.critMax) { toast('CRÍTICO NO MÁXIMO'); return; }
    G.gold -= c; G.critLevel++; sfx('buy');
    toast('CRÍTICO ' + Math.round(critChance() * 100) + '%');
  }
  saveGame();
}

// -------------------------------------------------------------- entrada
function canvasToGame(clientX, clientY) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (clientX - r.left) / r.width * W,
    y: (clientY - r.top) / r.height * H
  };
}

function handleTap(gx, gy) {
  // botão de som (canto do HUD)
  if (Math.hypot(gx - MUTE_BTN.x, gy - MUTE_BTN.y) <= MUTE_BTN.r + 12) { sndToggle(); return; }

  // botões inferiores
  const bi = hitTestBottom(gx, gy);
  if (bi >= 0) {
    const b = BOTTOM_BTNS[bi];
    ui.press = { i: bi, age: 0 }; sfx('click');
    ui.panel = ui.panel === b.id ? null : b.id;      // abre / fecha o painel do botão
    return;
  }

  // painel aberto
  if (ui.panel) {
    const hit = panelHitTest(gx, gy);
    if (hit) {
      if (hit.type === 'hero') tryBuyHero(hit.id);
      else if (hit.type === 'upgrade') tryUpgrade(hit.id);
      return;
    }
    // tocar fora fecha
    const px = 30, pw = W - 60, py = ARENA.y + 40, ph = ARENA.h - 120;
    if (gx < px || gx > px + pw || gy < py || gy > py + ph) ui.panel = null;
    return;
  }

  // botão BOSS (fica por cima de tudo na arena)
  if (isBossSt(G.stage) && !(battle.isBossFight && battle.state === 'fighting')) {
    const b = BOSS_BTN;
    if (gx >= b.x && gx <= b.x + b.w && gy >= b.y && gy <= b.y + b.h) { tryBoss(); return; }
  }

  // toque no monstro
  if (gy >= ARENA.y && gy < ARENA.y + ARENA.h) {
    const e = battle.enemy;
    if (!e || e.isDead || battle.state !== 'fighting' || e.intro > 0) return;
    // área de acerto: o sprite com os pés em e.y, altura variável por chefe
    const hgt = e.boss ? 860 : 660;
    const wdt = hgt * 0.72;
    const top = e.y - hgt;
    const dx = (gx - e.x) / (wdt * 0.62);
    const dy = (gy - (top + hgt * 0.5)) / (hgt * 0.62);
    if (dx * dx + dy * dy <= 1.3) {
      const isCrit = Math.random() < critChance();
      const dmg = clickDamage() * (isCrit ? BAL.critMult : 1);
      battle.playerSwing = 1;                    // o principal golpeia
      hitEnemy(dmg, 'tap', isCrit);
    } else {
      // toque fora: pequeno feedback
      spawnParticles(gx, gy, '#6a5a7a', 3, { min: 40, max: 120, life: 0.3, r: 2 });
    }
  }
}

// ---- resiliência: recria o canvas se o contexto morrer (comum em headless)
canvas.addEventListener('contextlost', e => { e.preventDefault(); window.__ctxLost = true; });
(function watchCtx() {
  setInterval(() => {
    try {
      const d = ctx.getImageData(0, 0, 1, 1);
      if (!d || !d.data) throw new Error('no data');
    } catch (err) {
      // contexto morto: substitui o canvas por um novo
      const novo = document.createElement('canvas');
      novo.id = 'game';
      canvas.parentNode.replaceChild(novo, canvas);
      window.location.reload();
    }
  }, 4000);
})();

canvas.addEventListener('pointerdown', ev => {
  ev.preventDefault();
  sndInit();
  const g = canvasToGame(ev.clientX, ev.clientY);
  handleTap(g.x, g.y);
}, { passive: false });

canvas.addEventListener('contextmenu', e => e.preventDefault());

// atalhos de teclado (debug)
window.addEventListener('keydown', e => {
  if (e.key === 'h') ui.panel = ui.panel === 'heroes' ? null : 'heroes';
  if (e.key === 'u') ui.panel = ui.panel === 'upgrades' ? null : 'upgrades';
  if (e.key === 's') ui.panel = ui.panel === 'status' ? null : 'status';
  if (e.key === 'm') ui.panel = ui.panel === 'map' ? null : 'map';
  if (e.key === 'Escape') ui.panel = null;
  if (e.key === 'g') { G.gold += 100000; }
});

// ------------------------------------------------------------------ loop
let lastT = performance.now();
let acc = 0;

window.__err = null;
function frame(now) {
  requestAnimationFrame(frame);
  try {
    let dt = (now - lastT) / 1000;
    lastT = now;
    dt = Math.min(dt, 0.05);

    acc += dt;
    updateBattle(dt);
    musicTick(worldOf(G.stage), !!(battle.isBossFight && battle.state === 'fighting' && battle.enemy && battle.enemy.intro <= 0));
    autosaveTick(dt);

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#07040d';
    ctx.fillRect(0, 0, W, H);

    drawBattle();
    drawHUD();
    drawBossButton();
    drawPanel();
    drawBottomBar();
    drawToast(dt);

    if (battle.state === 'bossLost') drawBossLost();
  } catch (e) {
    if (!window.__err) {
      window.__err = (e && e.stack) || String(e);
      console.error(e);
    }
  }
}

function drawBossLost() {
  ctx.fillStyle = 'rgba(40,0,0,0.7)';
  ctx.fillRect(0, ARENA.y, W, ARENA.h);
  txt('O CHEFE VENCEU!', W / 2, ARENA.y + ARENA.h * 0.42, 52, '#ff5a5a',
    { align: 'center', weight: 900, stroke: '#200', strokeSize: 10 });
  txt('O tempo acabou. Recomeçando a fase…', W / 2, ARENA.y + ARENA.h * 0.42 + 60, 24, '#ffb0b0',
    { align: 'center', weight: 700 });
}

// ------------------------------------------- autosave: nao perde progresso
// O save so acontecia ao comprar algo ou vencer o boss. Ouro ganho em farm,
// combo e nivel de heroi ficavam so na memoria e sumiam ao fechar a aba.
let __saveTimer = 0;
function autosaveTick(dt) {
  __saveTimer += dt;
  if (__saveTimer >= 3) { __saveTimer = 0; saveGame(); }
}
window.addEventListener('pagehide', () => saveGame());
window.addEventListener('beforeunload', () => saveGame());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') saveGame();
});

// ------------------------------------------------------------- boot
function boot() {
  resize();
  loadGame();
  loadAssets(() => { spawnEnemy(); });
  requestAnimationFrame(frame);
}
boot();
