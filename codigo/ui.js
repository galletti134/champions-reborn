/* =========================================================================
   HUD — faixa superior (chefe/nível/HP), moeda, botões inferiores, painéis.
   ========================================================================= */
'use strict';

const ui = {
  panel: null,        // 'map' | 'heroes' | 'upgrades' | 'status' | null
  btnFlash: {},
  toast: null,
  toastTimer: 0,
  scrollY: 0,
  hoverBtn: -1
};

const BOTTOM_BTNS = [
  { id: 'map',      label: 'MAPA',      x: 0 },
  { id: 'heroes',   label: 'HERÓIS',    x: 1 },
  { id: 'upgrades', label: 'MELHORIAS', x: 2 },
  { id: 'status',   label: 'STATUS',    x: 3 }
];

// ------------------------------------------------------------------ texto
function txt(str, x, y, size, color, opt) {
  opt = opt || {};
  ctx.textAlign = opt.align || 'left';
  ctx.textBaseline = opt.baseline || 'alphabetic';
  ctx.font = `${opt.weight || 700} ${size}px "Trebuchet MS", "DejaVu Sans", sans-serif`;
  if (opt.stroke) {
    ctx.lineWidth = opt.strokeSize || Math.max(3, size * 0.22);
    ctx.strokeStyle = opt.stroke;
    ctx.strokeText(str, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

// ------------------------------------------------------------ barra sup.
function drawHUD() {
  const e = battle.enemy;

  // faixa superior em degradê escuro com borda
  const g = ctx.createLinearGradient(0, 0, 0, HUD_H);
  g.addColorStop(0, '#120a1e');
  g.addColorStop(1, '#1e1230');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HUD_H);
  ctx.fillStyle = '#4a2f6e';
  ctx.fillRect(0, HUD_H - 3, W, 3);

  // mundo + fase
  const wn = WORLDS[worldOf(G.stage)].name;
  txt(wn, 26, 40, 22, '#c8a8ff', { weight: 800 });
  const wnum = worldNumber(G.stage), sw = stageInWorld(G.stage);
  let farmTag = '';
  if (battle.farming) farmTag = '  ·  FARMANDO';
  else if (battle.isBossFight && battle.state === 'fighting') farmTag = '  ·  CHEFE';
  else if (isBossSt(G.stage)) farmTag = '  ·  BOSS DISPONÍVEL';
  txt(`MUNDO ${wnum} · FASE ${sw}/10`, 26, 68, 17, '#8a7aa8');
  if (farmTag) txt(farmTag.trim(), 26 + ctx.measureText(`MUNDO ${wnum} · FASE ${sw}/10`).width + 8, 68, 15,
      battle.farming ? '#ff9a5a' : '#ff6a5a', { weight: 800 });

  // moeda à direita
  const goldStr = fmt(ui.goldShown === undefined ? G.gold : ui.goldShown);
  ctx.font = '900 34px "Trebuchet MS", sans-serif';
  const gw = ctx.measureText(goldStr).width;
  txt(goldStr, W - 28, 50, 34, '#ffd24a', { align: 'right', weight: 900, stroke: '#3a2500', strokeSize: 6 });
  ui.coinTarget = { x: W - 28 - gw - 26, y: 40 };
  const cp = 1 + (ui.coinPulse || 0) * 0.45;
  ctx.save(); ctx.translate(W - 28 - gw - 26, 40); ctx.scale(cp, cp); drawCoin(0, 0, 16); ctx.restore();
  drawMuteButton();

  // nome do chefe + nível
  if (e) {
    const name = e.kind.name;
    const nm = e.boss ? '★ ' + name : name;
    txt(nm, W / 2, 100, e.boss ? 24 : 21, e.boss ? '#ffb07a' : '#e8dcff',
      { align: 'center', weight: 900, stroke: '#0a0514', strokeSize: 5 });

    // HP numérico
    txt(`${fmt(e.hp)} / ${fmt(e.maxHp)}`, W / 2, 124, 17, '#ffd0d8', { align: 'center', weight: 700 });

    // barra de HP
    const bx = 90, bw = W - 180, by = 132, bh = 18;
    ctx.fillStyle = '#2a0e18';
    roundRect(ctx, bx, by, bw, bh, 9); ctx.fill();
    ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.stroke();
    const frac = clamp(e.hp / e.maxHp, 0, 1);
    if (frac > 0) {
      const hg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      hg.addColorStop(0, e.boss ? '#ff5a3a' : '#d9374f');
      hg.addColorStop(1, e.boss ? '#ffb04a' : '#ff6a8a');
      ctx.fillStyle = hg;
      roundRect(ctx, bx, by, bw * frac, bh, 9); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      roundRect(ctx, bx + 3, by + 2, Math.max(0, bw * frac - 6), bh * 0.4, 6); ctx.fill();
    }

    // timer do chefe (dentro do HUD)
    if (e.boss) {
      const tw = 300, th = 12;
      const tx = W / 2 - tw / 2, ty = 150;
      const tfrac = clamp(e.timer / e.maxTimer, 0, 1);
      ctx.fillStyle = battle.freeze > 0 ? 'rgba(120,220,255,0.28)' : '#2a1420';
      roundRect(ctx, tx, ty, tw, th, 6); ctx.fill();
      ctx.fillStyle = battle.freeze > 0 ? '#7fd8ff' : (tfrac < 0.3 ? '#ff4040' : '#ffb04a');
      roundRect(ctx, tx, ty, Math.max(2, tw * tfrac), th, 6); ctx.fill();
      const label = battle.freeze > 0 ? `CONGELADO ${Math.ceil(battle.freeze)}s` : `${Math.ceil(e.timer)}s`;
      txt(label, W / 2, ty + 38, 19, battle.freeze > 0 ? '#7fd8ff' : (tfrac < 0.3 ? '#ff6060' : '#ffd090'),
        { align: 'center', weight: 800, stroke: '#0a0514', strokeSize: 4 });
    }
  }

  // combo
  if (battle.combo >= 5) {
    const c = battle.combo;
    const cs = 1 + battle.comboPulse * 0.28;
    ctx.save(); ctx.translate(W / 2, ARENA.y + 40); ctx.scale(cs, cs);
    txt(`COMBO ×${c}`, 0, 0, 30 + Math.min(30, c), '#ffe066',
      { align: 'center', weight: 900, stroke: '#3a2500', strokeSize: 7 });
    ctx.restore();
  }
}

function drawCoin(x, y, r) {
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.2, x, y, r);
  g.addColorStop(0, '#fff2b0');
  g.addColorStop(0.6, '#ffcf4a');
  g.addColorStop(1, '#c88a10');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 2; ctx.stroke();
}

// ---------------------------------------------------------- botões baixo
function drawBottomBar() {
  const y0 = H - BTN_H;
  const g = ctx.createLinearGradient(0, y0, 0, H);
  g.addColorStop(0, '#241638');
  g.addColorStop(1, '#120a1e');
  ctx.fillStyle = g;
  ctx.fillRect(0, y0, W, BTN_H);
  ctx.fillStyle = '#5a3a80';
  ctx.fillRect(0, y0, W, 3);

  const bw = W / 4;
  for (let i = 0; i < BOTTOM_BTNS.length; i++) {
    const b = BOTTOM_BTNS[i];
    const bx = i * bw, by = y0 + 10, iw = bw - 12, ih = BTN_H - 22;
    const px = bx + 6;
    const active = ui.panel === b.id;
    const pr = ui.press && ui.press.i === i ? Math.sin(Math.min(1, ui.press.age / 0.18) * Math.PI) : 0;
    ctx.save();
    ctx.translate(px + iw / 2, by + ih / 2); ctx.scale(1 - pr * 0.08, 1 - pr * 0.08); ctx.translate(-(px + iw / 2), -(by + ih / 2));
    drawMetalButton(px, by, iw, ih, b.label, active);
    if (!active && canAffordFor(b.id)) {
      ctx.globalAlpha = 0.45 + 0.4 * Math.sin(battle.t * 5);
      ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 5;
      roundRect(ctx, px, by, iw, ih, 16); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
}

// brilho nos botões HERÓIS / MELHORIAS quando já dá para comprar algo
function canAffordFor(id) {
  if (id === 'upgrades') return G.gold >= tapCost() || (G.gold >= critCost() && critChance() < BAL.critMax);
  if (id === 'heroes') {
    for (const d of HERO_DEFS) {
      if (d.isMain) continue;
      const st = G.heroes[d.id];
      if (G.gold >= (st.unlocked ? heroCost(d.id) : heroBaseCost(d.id))) return true;
    }
  }
  return false;
}

// botão de som: alto-falante (com risco quando mudo)
const MUTE_BTN = { x: W - 44, y: 96, r: 20 };
function drawMuteButton() {
  const m = MUTE_BTN;
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.fillStyle = 'rgba(20,10,34,0.8)';
  ctx.beginPath(); ctx.arc(0, 0, m.r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#5a4478'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = Snd.muted ? '#8a7aa8' : '#e8dcff';
  ctx.beginPath(); ctx.moveTo(-9, -4); ctx.lineTo(-4, -4); ctx.lineTo(3, -10); ctx.lineTo(3, 10); ctx.lineTo(-4, 4); ctx.lineTo(-9, 4); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = Snd.muted ? '#ff6a6a' : '#e8dcff'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
  if (Snd.muted) { ctx.beginPath(); ctx.moveTo(7, -6); ctx.lineTo(15, 6); ctx.moveTo(15, -6); ctx.lineTo(7, 6); ctx.stroke(); }
  else { ctx.beginPath(); ctx.arc(3, 0, 8, -0.9, 0.9); ctx.stroke(); ctx.beginPath(); ctx.arc(3, 0, 13, -0.9, 0.9); ctx.stroke(); }
  ctx.restore();
}

function drawMetalButton(x, y, w, h, label, active) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  if (active) { g.addColorStop(0, '#6a4a9a'); g.addColorStop(1, '#3a2460'); }
  else { g.addColorStop(0, '#3a2a52'); g.addColorStop(1, '#221636'); }
  ctx.fillStyle = g;
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = active ? '#c8a8ff' : '#5a4478';
  ctx.lineWidth = 3; ctx.stroke();
  // brilho superior
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, x + 4, y + 4, w - 8, h * 0.32, 12); ctx.fill();
  txt(label, x + w / 2, y + h / 2 + 9, 24, active ? '#fff2ff' : '#c8b8e0',
    { align: 'center', weight: 900, stroke: '#0a0514', strokeSize: 4 });
}

// ---------------------------------------------- botão vermelho do BOSS
const BOSS_BTN = { x: W - 210, y: ARENA.y + ARENA.h - 150, w: 190, h: 104 };

function drawBossButton() {
  if (!isBossSt(G.stage)) return;          // só no fim do mundo
  if (battle.isBossFight && battle.state === 'fighting') return;  // já está lutando

  const b = BOSS_BTN;
  const pulse = 0.5 + 0.5 * Math.sin(battle.t * 4);

  // halo pulsante
  ctx.save();
  ctx.globalAlpha = 0.35 + pulse * 0.35;
  ctx.shadowColor = '#ff3020'; ctx.shadowBlur = 30 + pulse * 24;
  const g = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
  g.addColorStop(0, '#ff5a3a');
  g.addColorStop(1, '#8a0a0a');
  ctx.fillStyle = g;
  roundRect(ctx, b.x, b.y, b.w, b.h, 18); ctx.fill();
  ctx.restore();

  ctx.strokeStyle = '#ffd0a0'; ctx.lineWidth = 3;
  roundRect(ctx, b.x, b.y, b.w, b.h, 18); ctx.stroke();

  // caveira
  ctx.save();
  ctx.translate(b.x + 46, b.y + b.h / 2);
  ctx.fillStyle = '#fff2e0';
  ctx.beginPath(); ctx.arc(0, -6, 20, Math.PI, 0); ctx.fill();
  ctx.fillRect(-20, -6, 40, 16);
  ctx.beginPath(); ctx.arc(0, 10, 16, 0, Math.PI); ctx.fill();
  ctx.fillStyle = '#8a0a0a';
  ctx.beginPath(); ctx.arc(-8, -6, 6, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(8, -6, 6, 0, 7); ctx.fill();
  ctx.fillRect(-7, 16, 4, 8); ctx.fillRect(3, 16, 4, 8);
  ctx.restore();

  txt('BOSS', b.x + 88, b.y + 44, 34, '#fff8e8',
      { weight: 900, stroke: '#4a0505', strokeSize: 7 });
  txt('desafiar', b.x + 88, b.y + 74, 16, '#ffd0c0', { weight: 700 });
}

// ---------------------------------------------------------------- toast
function toast(msg) { ui.toast = msg; ui.toastTimer = 1.8; }
function drawToast(dt) {
  if (ui.toastTimer > 0) {
    ui.toastTimer -= dt;
    const a = Math.min(1, ui.toastTimer * 2);
    ctx.globalAlpha = a;
    txt(ui.toast, W / 2, ARENA.y + ARENA.h * 0.42, 26, '#b9e5c5',
      { align: 'center', weight: 800, stroke: '#04140a', strokeSize: 6 });
    ctx.globalAlpha = 1;
  }
}

// --------------------------------------------------------------- painéis
function drawPanel() {
  if (!ui.panel) return;
  const px = 30, pw = W - 60;
  const py = ARENA.y + 40, ph = ARENA.h - 120;

  // fundo escurecido
  ctx.fillStyle = 'rgba(6,3,12,0.72)';
  ctx.fillRect(0, ARENA.y, W, ARENA.h);

  // moldura
  const g = ctx.createLinearGradient(0, py, 0, py + ph);
  g.addColorStop(0, '#241636');
  g.addColorStop(1, '#150c22');
  ctx.fillStyle = g;
  roundRect(ctx, px, py, pw, ph, 22); ctx.fill();
  ctx.strokeStyle = '#7a5aa8'; ctx.lineWidth = 4; ctx.stroke();

  const title = { heroes: 'HERÓIS', upgrades: 'MELHORIAS', status: 'STATUS', map: 'MAPA DOS MUNDOS' }[ui.panel];
  txt(title, W / 2, py + 46, 32, '#e0d0ff', { align: 'center', weight: 900 });

  if (ui.panel === 'heroes') drawHeroPanel(px, py, pw, ph);
  else if (ui.panel === 'map') drawMapPanel(px, py, pw, ph);
  else if (ui.panel === 'status') drawStatusPanel(px, py, pw, ph);
  else drawUpgradesPanel(px, py, pw, ph);
}

function drawHeroPanel(px, py, pw, ph) {
  let y = py + 90;
  const rowH = 104;

  // ---------- linha do PERSONAGEM PRINCIPAL (sempre primeiro) ----------
  {
    const mh = mainHero();
    ctx.fillStyle = 'rgba(96,74,30,0.62)';
    roundRect(ctx, px + 20, y, pw - 40, rowH - 12, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(255,210,74,0.55)'; ctx.lineWidth = 2; ctx.stroke();

    ctx.save();
    drawHeroSprite(mh.sprite, px + 74, y + rowH - 22, 84, { t: battle.t, attack: 0 });
    ctx.restore();

    txt(mh.name, px + 118, y + 34, 24, '#ffe08a', { weight: 900 });
    txt(`Nv ${G.tapLevel} · ${fmtDmg(clickDamage())} por clique · ${Math.round(critChance()*100)}% crit`,
        px + 118, y + 60, 15, '#ffe08a');

    // nota: a melhoria do personagem fica no painel MELHORIAS
    txt('melhorias no menu', px + pw - 224, y + 46, 14, '#8a7a5a', { align: 'left' });
    y += rowH;
  }

  for (const d of HERO_DEFS) {
    const st = G.heroes[d.id];
    if (d.isMain) continue;                  // o principal tem linha própria
    const isMain = false;
    const isLocked = G.stage < d.unlockStage && !st.unlocked;

    // linha de herói ainda bloqueado: mostra o que falta, sem preço confuso
    if (isLocked) {
      ctx.fillStyle = 'rgba(30,22,45,0.55)';
      roundRect(ctx, px + 20, y, pw - 40, 62, 14); ctx.fill();
      txt('🔒 ' + d.name + ' — ' + d.title, px + 40, y + 26, 19, '#6a5a82', { weight: 800 });
      txt(`desbloqueia na fase ${d.unlockStage}`, px + 40, y + 48, 15, '#5a4a72');
      y += 70;
      continue;
    }

    const cost = st.unlocked ? heroCost(d.id) : heroBaseCost(d.id);
    const afford = G.gold >= cost;
    // linha (o principal ganha destaque dourado)
    ctx.fillStyle = st.unlocked ? 'rgba(70,50,110,0.5)' : 'rgba(40,28,60,0.5)';
    roundRect(ctx, px + 20, y, pw - 40, rowH - 12, 14); ctx.fill();

    // miniatura
    ctx.save();
    drawHeroSprite(d.sprite, px + 74, y + rowH - 22, 84, { t: battle.t, attack: 0 });
    ctx.restore();

    // nome + nível
    txt(d.name, px + 118, y + 34, 24, '#fff', { weight: 900 });
    if (st.unlocked) {
      txt(`Nv ${st.level} · ${fmt(heroDps(d.id))} dps`, px + 118, y + 62, 17, '#a8e0b0');
    } else {
      txt(`${d.title} · DESBLOQUEAR`, px + 118, y + 62, 16, '#a898c0');
    }

    // botão de compra (duas linhas: ação em cima, custo embaixo)
    const bx = px + pw - 224, by = y + 16, bwid = 190, bh = 62;
    const bg = afford ? (st.unlocked ? '#2f6e42' : '#2f5e96') : '#2a1f38';
    ctx.fillStyle = bg;
    roundRect(ctx, bx, by, bwid, bh, 12); ctx.fill();
    ctx.strokeStyle = afford ? '#9ae0a8' : '#4a3a5a'; ctx.lineWidth = 2; ctx.stroke();
    txt(st.unlocked ? 'EVOLUIR' : 'RECRUTAR', bx + bwid / 2, by + 26, 19,
      afford ? '#ffffff' : '#7a6a8a', { align: 'center', weight: 900 });
    // custo com moeda, centrado
    ctx.font = '800 18px "Trebuchet MS", sans-serif';
    const cs = fmt(cost);
    const cw2 = ctx.measureText(cs).width;
    const totalW = cw2 + 30;
    const cx0 = bx + bwid / 2 - totalW / 2;
    drawCoin(cx0 + 10, by + 46, 10);
    txt(cs, cx0 + 26, by + 53, 18, afford ? '#ffd24a' : '#7a6a8a', { weight: 800 });
    y += rowH;
    if (y > py + ph - rowH) break;
  }
}

function drawMapPanel(px, py, pw, ph) {
  let y = py + 92;
  const rowH = 62;
  const curWorld = worldNumber(G.stage);
  for (let i = 0; i < WORLDS.length; i++) {
    const w = WORLDS[i], num = i + 1;
    const unlocked = num <= (G.maxWorld || 1);
    const isHere = num === curWorld;
    ctx.fillStyle = isHere ? 'rgba(120,90,40,0.72)' : (unlocked ? 'rgba(60,44,95,0.55)' : 'rgba(28,20,40,0.55)');
    roundRect(ctx, px + 20, y, pw - 40, rowH - 10, 12); ctx.fill();
    if (isHere) { ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 2; ctx.stroke(); }

    txt((unlocked ? '' : '🔒 ') + num + '. ' + w.name, px + 40, y + 26, 19,
        isHere ? '#ffe08a' : (unlocked ? '#e0d0ff' : '#6a5a82'), { weight: 800 });
    txt(isHere ? 'VOCÊ ESTÁ AQUI' : (unlocked ? 'concluído' : 'bloqueado'),
        px + pw - 60, y + 26, 14, isHere ? '#ffd24a' : '#8a7aa8', { align: 'right' });

    // faixa de dificuldade
    ctx.fillStyle = w.accent + '33';
    roundRect(ctx, px + 40, y + 34, pw - 100, 6, 3); ctx.fill();
    y += rowH;
    if (y > py + ph - rowH) break;
  }
  txt(`Fase atual: ${stageInWorld(G.stage)}/10 do mundo ${curWorld}`,
      px + 40, y + 18, 16, '#b8a8d0');
}

function drawUpgradesPanel(px, py, pw, ph) {
  let y = py + 100;
  const critMaxed = critChance() >= BAL.critMax;
  const items = [
    { name: 'ATAQUE', lv: G.tapLevel, cost: tapCost(),
      desc: clickDamage() + ' por clique  →  ' + tapDmgNext() + ' no próximo', id: 'tap' },
    { name: 'CRÍTICO', lv: G.critLevel, cost: critCost(),
      desc: critMaxed ? 'MÁXIMO: ' + Math.round(critChance() * 100) + '% de chance, dano x' + BAL.critMult
                      : Math.round(critChance() * 100) + '% de chance, dano x' + BAL.critMult, id: 'crit' }
  ];
  for (const it of items) {
    const afford = G.gold >= it.cost;
    const rowH = 130;
    ctx.fillStyle = 'rgba(50,36,80,0.5)';
    roundRect(ctx, px + 20, y, pw - 40, rowH - 14, 14); ctx.fill();

    txt(it.name, px + 44, y + 40, 24, '#fff', { weight: 900 });
    txt(`Nv ${it.lv}   ${it.desc}`, px + 44, y + 70, 16, '#b8a8d0');

    const bx = px + pw - 230, by = y + 28;
    ctx.fillStyle = afford ? '#7a5a2a' : '#3a2a48';
    roundRect(ctx, bx, by, 190, 52, 12); ctx.fill();
    ctx.strokeStyle = afford ? '#ffd24a' : '#5a4a6a'; ctx.lineWidth = 2; ctx.stroke();
    drawCoin(bx + 26, by + 26, 12);
    txt(fmt(it.cost), bx + 48, by + 33, 19, afford ? '#ffe08a' : '#8a7a9a', { weight: 800 });
    y += rowH;
  }

  // resumo rápido do que as melhorias fazem
  y += 20;
  txt(`Seu clique: ${fmtDmg(clickDamageAvg())} de dano médio (${fmtDmg(clickDamage())} + ${Math.round(critChance()*100)}% de crítico)`,
      px + 44, y + 26, 16, '#d8c8f0');
}

function drawStatusPanel(px, py, pw, ph) {
  const unlocked = HERO_DEFS.filter(d => !d.isMain && G.heroes[d.id].unlocked).length;
  const total = HERO_DEFS.filter(d => !d.isMain).length;
  const rows = [
    ['DPS dos aliados', fmt(totalDps()), '#9ae0a8'],
    ['Dano por clique', fmtDmg(clickDamage()) + '  (Nv ' + G.tapLevel + ')', '#ffe08a'],
    ['Dano médio com crítico', fmtDmg(clickDamageAvg()), '#ffe08a'],
    ['Chance de crítico', Math.round(critChance() * 100) + '%  (Nv ' + G.critLevel + ')', '#ffe08a'],
    ['Aliados no time', unlocked + ' / ' + total, '#c8b8ff'],
    ['Melhor fase', String(G.bestStage), '#b8a8d0'],
    ['Mundo mais longe', G.maxWorld + ' / ' + WORLDS.length, '#b8a8d0'],
    ['Inimigos derrotados', fmt(G.kills), '#b8a8d0'],
    ['Melhor combo', '×' + G.bestCombo, '#b8a8d0']
  ];
  let y = py + 100;
  for (const [label, value, col] of rows) {
    ctx.fillStyle = 'rgba(50,36,80,0.45)';
    roundRect(ctx, px + 20, y, pw - 40, 70, 12); ctx.fill();
    txt(label, px + 44, y + 44, 20, '#d8c8f0', { weight: 700 });
    txt(value, px + pw - 44, y + 44, 24, col, { align: 'right', weight: 900 });
    y += 80;
  }
}

// --------------------------------------------------------------- input
function hitTestBottom(mx, my) {
  const y0 = H - BTN_H;
  if (my < y0) return -1;
  const bw = W / 4;
  return clamp(Math.floor(mx / bw), 0, 3);
}

function panelHitTest(mx, my) {
  if (!ui.panel) return null;
  const px = 30, pw = W - 60, py = ARENA.y + 40, ph = ARENA.h - 120;
  if (mx < px || mx > px + pw || my < py || my > py + ph) return null;

  if (ui.panel === 'heroes') {
    let y = py + 90; const rowH = 104;
    for (const d of HERO_DEFS) {
      const st = G.heroes[d.id];
      if (!(G.stage >= d.unlockStage || st.unlocked)) continue;
      const bx = px + pw - 224, by = y + 16;
      if (mx >= bx && mx <= bx + 190 && my >= by && my <= by + 62) return { type: 'hero', id: d.id };
      y += rowH;
      if (y > py + ph - rowH) break;
    }
  } else if (ui.panel === 'upgrades') {
    let y = py + 100;
    for (const id of ['tap', 'crit']) {
      const bx = px + pw - 230, by = y + 28;
      if (mx >= bx && mx <= bx + 60 + 130 && my >= by && my <= by + 52) return { type: 'upgrade', id };
      y += 130;
    }
  }
  return null;
}
