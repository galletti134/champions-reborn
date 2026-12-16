/* =========================================================================
   HUD — faixa superior (chefe/nível/HP), moeda, botões inferiores, painéis.
   ========================================================================= */
'use strict';

const ui = {
  panel: null,        // 'map' | 'heroes' | 'upgrades' | 'status' | null
  mapSel: 0,          // no MAPA: número do mundo aberto para escolher a fase (0 = lista de mundos)
  btnFlash: {},
  toast: null,
  toastTimer: 0,
  scrollY: 0,
  hoverBtn: -1,
  tab: 'status',       // aba do painel MAIS: status | relics | missions | rebirth
  rebirthConfirm: 0,
  offline: null,       // { secs, gold } enquanto o aviso de ganho offline está aberto
  login: true,         // tela de escolha de perfil (começa aberta)
  modalOpen: false
};

const BOTTOM_BTNS = [
  { id: 'map',      label: 'MAPA',      x: 0 },
  { id: 'heroes',   label: 'HERÓIS',    x: 1 },
  { id: 'upgrades', label: 'MELHORIAS', x: 2 },
  { id: 'status',   label: 'MAIS',      x: 3 }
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
  const vs = viewStage();
  const wn = WORLDS[worldOf(vs)].name;
  txt(wn, 26, 40, 22, '#c8a8ff', { weight: 800 });
  const wnum = worldNumber(vs), sw = stageInWorld(vs);
  let farmTag = '';
  if (battle.farmAt) farmTag = '  ·  FARMANDO';
  else if (battle.farming) farmTag = '  ·  FARMANDO';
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
    const name = e.label || e.kind.name;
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
    const gfrac = clamp((e.ghost === undefined ? e.hp : e.ghost) / e.maxHp, 0, 1);
    if (gfrac > frac) {                               // rastro claro do dano que acabou de entrar
      ctx.fillStyle = '#fff1c8';
      roundRect(ctx, bx, by, bw * gfrac, bh, 9); ctx.fill();
    }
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
      if (G.gold >= (st.unlocked ? heroCost(d.id) : heroBuyCost(d.id))) return true;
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
  if (battle.farmAt) {                      // farmando um mundo anterior: botão para voltar ao avanço
    const b = BOSS_BTN, pulse = 0.5 + 0.5 * Math.sin(battle.t * 3);
    ctx.save(); ctx.globalAlpha = 0.9;
    const g = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
    g.addColorStop(0, '#6a4aff'); g.addColorStop(1, '#2a1a8a');
    ctx.fillStyle = g; roundRect(ctx, b.x, b.y, b.w, b.h, 18); ctx.fill();
    ctx.strokeStyle = '#d8c8ff'; ctx.lineWidth = 3; roundRect(ctx, b.x, b.y, b.w, b.h, 18); ctx.stroke();
    ctx.restore();
    txt('VOLTAR', b.x + b.w / 2, b.y + 46, 30, '#fff8e8', { align: 'center', weight: 900, stroke: '#1a0a4a', strokeSize: 6 });
    txt('ao avanço · mundo ' + worldNumber(G.stage), b.x + b.w / 2, b.y + 78, 15, '#d8d0ff', { align: 'center', weight: 700 });
    return;
  }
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
  if (ui.panel === 'status') drawTabs(px, py, pw);
  else txt(title, W / 2, py + 46, 32, '#e0d0ff', { align: 'center', weight: 900 });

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
    drawHeroSprite(kaelSprite(), px + 74, y + rowH - 22, 84, { t: battle.t, attack: 0 });
    ctx.restore();

    txt(mh.name + '  ·  ' + kaelInfo().name, px + 118, y + 34, 22, '#ffe08a', { weight: 900 });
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

    const cost = st.unlocked ? heroCost(d.id) : heroBuyCost(d.id);
    const afford = G.gold >= cost;
    // linha (o principal ganha destaque dourado)
    ctx.fillStyle = st.unlocked ? 'rgba(70,50,110,0.5)' : 'rgba(40,28,60,0.5)';
    roundRect(ctx, px + 20, y, pw - 40, rowH - 12, 14); ctx.fill();

    // miniatura
    ctx.save();
    drawHeroSprite(d.sprite, px + 74, y + rowH - 22, 84, { t: battle.t, attack: 0, tier: evoTier(st.level), aura: d.body });
    ctx.restore();

    // nome + nível
    txt(d.name + (st.unlocked && evoTier(st.level) ? '  ' + '★'.repeat(evoTier(st.level)) : ''), px + 118, y + 34, 24, '#fff', { weight: 900 });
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

// retângulos da tela de escolher a fase (usados para desenhar e para detectar o toque)
function mapSelRects(px, py, pw) {
  const gx = px + 20, gw = (pw - 40 - 32) / 3, ch = 124, top = py + 190;
  const cells = [];
  for (let i = 0; i < 9; i++) cells.push({ x: gx + (i % 3) * (gw + 16), y: top + Math.floor(i / 3) * (ch + 16), w: gw, h: ch, s: i + 1 });
  return { back: { x: px + 20, y: py + 84, w: 210, h: 58 }, cells,
           avanco: { x: px + 20, y: top + 3 * (ch + 16) + 90, w: pw - 40, h: 90 } };
}
// no mapa, um mundo é "farmável" se alguma fase dele já foi superada
const worldFarmable = num => (num - 1) * 10 + 1 < G.stage;

function drawMapPanel(px, py, pw, ph) {
  const curWorld = worldNumber(G.stage), viewWorld = worldNumber(viewStage());
  if (ui.mapSel) {                                         // ---- escolher a fase do mundo
    const num = ui.mapSel, w = WORLDS[num - 1], R = mapSelRects(px, py, pw);
    ctx.fillStyle = 'rgba(80,60,130,0.8)'; roundRect(ctx, R.back.x, R.back.y, R.back.w, R.back.h, 12); ctx.fill();
    txt('◀ MUNDOS', R.back.x + R.back.w / 2, R.back.y + 38, 22, '#fff', { align: 'center', weight: 900 });
    txt(`${num}. ${w.name}`, px + pw / 2, py + 176, 28, '#ffe08a', { align: 'center', weight: 900 });
    for (const c of R.cells) {
      const st = (num - 1) * 10 + c.s, ok = st < G.stage, on = battle.farmAt === st;
      ctx.fillStyle = on ? 'rgba(150,90,30,0.85)' : (ok ? 'rgba(70,52,115,0.75)' : 'rgba(28,20,40,0.6)');
      roundRect(ctx, c.x, c.y, c.w, c.h, 14); ctx.fill();
      ctx.strokeStyle = on ? '#ffd24a' : (ok ? '#8a6ad8' : '#3a2f52'); ctx.lineWidth = on ? 3 : 2; ctx.stroke();
      txt((ok ? '' : '🔒 ') + 'FASE ' + c.s, c.x + c.w / 2, c.y + 50, 28, ok ? '#fff' : '#6a5a82', { align: 'center', weight: 900 });
      txt(ok ? (on ? 'FARMANDO' : '◈ ' + fmt(killGold(1, st)) + ' por monstro') : 'ainda não superada', c.x + c.w / 2, c.y + 90, 16,
          on ? '#ffd24a' : (ok ? '#ffd98a' : '#6a5a82'), { align: 'center', weight: 700 });
    }
    txt('Toque numa fase superada para farmar nela.', px + pw / 2, R.cells[8].y + R.cells[8].h + 48, 16, '#b8a8d0', { align: 'center' });
    if (battle.farmAt) {
      const a = R.avanco;
      ctx.fillStyle = 'rgba(90,60,220,0.85)'; roundRect(ctx, a.x, a.y, a.w, a.h, 16); ctx.fill();
      ctx.strokeStyle = '#d8c8ff'; ctx.lineWidth = 3; ctx.stroke();
      txt('VOLTAR AO AVANÇO · mundo ' + curWorld + ' fase ' + stageInWorld(G.stage), a.x + a.w / 2, a.y + 56, 26, '#fff', { align: 'center', weight: 900 });
    }
    return;
  }
  let y = py + 92;
  const rowH = 62;
  for (let i = 0; i < WORLDS.length; i++) {
    const w = WORLDS[i], num = i + 1;
    const unlocked = num <= (G.maxWorld || 1);
    const isHere = num === viewWorld;                       // o mundo que está na tela
    const canFarm = worldFarmable(num);                     // alguma fase já superada: dá para escolher e farmar
    ctx.fillStyle = isHere ? 'rgba(120,90,40,0.72)' : (unlocked ? 'rgba(60,44,95,0.55)' : 'rgba(28,20,40,0.55)');
    roundRect(ctx, px + 20, y, pw - 40, rowH - 10, 12); ctx.fill();
    if (isHere) { ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 2; ctx.stroke(); }
    else if (canFarm) { ctx.strokeStyle = '#8a6ad8'; ctx.lineWidth = 2; ctx.stroke(); }

    txt((unlocked ? '' : '🔒 ') + num + '. ' + w.name, px + 40, y + 26, 19,
        isHere ? '#ffe08a' : (unlocked ? '#e0d0ff' : '#6a5a82'), { weight: 800 });
    let tag = unlocked ? 'concluído' : 'bloqueado', tagCol = '#8a7aa8';
    if (isHere && battle.farmAt) { tag = 'FARMANDO AQUI · toque p/ escolher'; tagCol = '#ff9a5a'; }
    else if (isHere) { tag = canFarm ? 'VOCÊ ESTÁ AQUI · toque p/ farmar' : 'VOCÊ ESTÁ AQUI'; tagCol = '#ffd24a'; }
    else if (canFarm) { tag = 'toque p/ escolher a fase'; tagCol = '#c8b0ff'; }
    txt(tag, px + pw - 60, y + 26, 14, tagCol, { align: 'right', weight: canFarm || isHere ? 800 : 400 });

    // faixa de dificuldade
    ctx.fillStyle = w.accent + '33';
    roundRect(ctx, px + 40, y + 34, pw - 100, 6, 3); ctx.fill();
    y += rowH;
    if (y > py + ph - rowH) break;
  }
  txt(battle.farmAt ? `Farmando: mundo ${viewWorld}, fase ${stageInWorld(viewStage())}. Seu avanço: mundo ${curWorld}, fase ${stageInWorld(G.stage)}/10` : `Fase atual: ${stageInWorld(G.stage)}/10 do mundo ${curWorld}`,
      px + 40, y + 18, 16, '#b8a8d0');
}

function drawUpgradesPanel(px, py, pw, ph) {
  let y = py + 100;
  const critMaxed = critChance() >= BAL.critMax;
  const items = [
    { name: 'ATAQUE', lv: G.tapLevel, cost: tapCost(),
      desc: fmtDmg(clickDamage()) + ' por clique  →  ' + fmtDmg(tapDmgNext()) + ' no próximo', id: 'tap' },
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

const TABS = [
  { id: 'status', label: 'STATUS' }, { id: 'relics', label: 'RELÍQUIAS' },
  { id: 'missions', label: 'MISSÕES' }, { id: 'rebirth', label: 'RENASCER' }, { id: 'profile', label: 'PERFIL' }
];
function drawTabs(px, py, pw) {
  const tw = (pw - 24) / TABS.length;
  TABS.forEach((t, i) => {
    const x = px + 12 + i * tw, on = ui.tab === t.id;
    ctx.fillStyle = on ? '#5a3f8a' : '#2a1c40';
    roundRect(ctx, x + 3, py + 16, tw - 6, 54, 12); ctx.fill();
    ctx.strokeStyle = on ? '#c8a8ff' : '#4a3868'; ctx.lineWidth = 2; ctx.stroke();
    txt(t.label, x + tw / 2, py + 51, 16, on ? '#ffffff' : '#a898c0', { align: 'center', weight: 900 });
  });
}

function drawStatusPanel(px, py, pw, ph) {
  if (ui.tab === 'relics') return drawRelicsPanel(px, py, pw, ph);
  if (ui.tab === 'missions') return drawMissionsPanel(px, py, pw, ph);
  if (ui.tab === 'rebirth') return drawRebirthPanel(px, py, pw, ph);
  if (ui.tab === 'profile') return drawProfilePanel(px, py, pw, ph);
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
    ['Melhor combo', '×' + G.bestCombo, '#b8a8d0'],
    ['Essência / renascimentos', G.essence + ' / ' + G.rebirths, '#ffb0e8']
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

function wrapText(str, x, y, maxW, size, color, lh) {
  ctx.font = `700 ${size}px "Trebuchet MS", "DejaVu Sans", sans-serif`;   // mesma fonte do txt()
  let line = '';
  for (const w of str.split(' ')) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { txt(line, x, y, size, color); y += lh; line = w; }
    else line = test;
  }
  if (line) txt(line, x, y, size, color);
  return y + lh;
}

// ------------------------------------------------------------- relíquias
function drawRelicsPanel(px, py, pw, ph) {
  let y = py + 100;
  y = wrapText('Os chefes e as conquistas dão relíquias. Cada nível melhora um bônus para sempre (mesmo depois de renascer).',
               px + 36, y + 6, pw - 100, 16, '#b8a8d0', 22) + 10;
  for (const r of RELICS) {
    const lv = relicLv(r.id), bonus = r.unit === '%' ? Math.round(lv * r.per * 100) + '%' : Math.round(lv * r.per * 100) + ' pt';
    ctx.fillStyle = 'rgba(50,36,80,0.5)';
    roundRect(ctx, px + 20, y, pw - 40, 100, 14); ctx.fill();
    ctx.fillStyle = lv ? r.color : '#3a2f50';
    ctx.beginPath(); ctx.arc(px + 76, y + 50, 32, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ffffff55'; ctx.lineWidth = 3; ctx.stroke();
    txt(String(lv), px + 76, y + 62, 34, lv ? '#1a0a2a' : '#6a5a82', { align: 'center', weight: 900 });
    txt(r.name, px + 130, y + 38, 22, lv ? '#fff' : '#8a7aa8', { weight: 900 });
    txt(lv ? `+${bonus} ${r.desc}` : `${r.desc}: ainda sem nível`, px + 130, y + 70, 16, lv ? '#a8e0b0' : '#6a5a82');
    y += 112;
  }
  txt(`Bônus de renascimentos: +${Math.round(DMG_BONUS * (G.rebirths||0) * 100)}% de dano`, px + 36, y + 24, 18, '#ffb0e8', { weight: 800 });
}

// ------------------------------------------------------- missões / conquistas
function drawMissionsPanel(px, py, pw, ph) {
  dailyEnsure();
  let y = py + 104;
  txt('MISSÕES DO DIA', px + 36, y + 14, 22, '#e0d0ff', { weight: 900 });
  txt('as 3 juntas dão uma relíquia', px + pw - 36, y + 14, 14, '#8a7aa8', { align: 'right' });
  y += 30;
  G.daily.ids.forEach((id, i) => {
    const m = MISSION_POOL.find(x => x.id === id), done = G.daily.done[i];
    const cur = Math.min(m.n, G.daily.prog[m.stat] || 0);
    ctx.fillStyle = done ? 'rgba(40,90,60,0.55)' : 'rgba(50,36,80,0.5)';
    roundRect(ctx, px + 20, y, pw - 40, 84, 12); ctx.fill();
    txt(m.txt(m.n), px + 40, y + 32, 20, done ? '#b8f0c8' : '#fff', { weight: 800 });
    txt(done ? 'FEITA' : `${cur} / ${m.n}`, px + pw - 40, y + 32, 18, done ? '#8aff9a' : '#d8c8f0', { align: 'right', weight: 800 });
    ctx.fillStyle = '#2a1c40'; roundRect(ctx, px + 40, y + 48, pw - 80, 14, 7); ctx.fill();
    ctx.fillStyle = done ? '#5adc7a' : '#ffb84a';
    roundRect(ctx, px + 40, y + 48, Math.max(6, (pw - 80) * cur / m.n), 14, 7); ctx.fill();
    y += 94;
  });
  txt('Recompensa de cada missão: ' + fmt(missionGold()) + ' de ouro', px + 36, y + 14, 15, '#a898c0');
  y += 44;
  const n = ACHIEVEMENTS.filter(a => G.ach[a.id]).length;
  txt(`CONQUISTAS  ${n} / ${ACHIEVEMENTS.length}`, px + 36, y + 14, 22, '#e0d0ff', { weight: 900 });
  txt('cada uma dá uma relíquia', px + pw - 36, y + 14, 14, '#8a7aa8', { align: 'right' });
  y += 30;
  for (const a of ACHIEVEMENTS) {
    const ok = !!G.ach[a.id];
    ctx.fillStyle = ok ? 'rgba(90,70,30,0.55)' : 'rgba(40,28,60,0.5)';
    roundRect(ctx, px + 20, y, pw - 40, 40, 10); ctx.fill();
    txt((ok ? '★ ' : '☆ ') + a.txt, px + 40, y + 27, 17, ok ? '#ffe08a' : '#8a7aa8', { weight: 700 });
    y += 46;
    if (y > py + ph - 30) break;
  }
}

// ------------------------------------------------------------------ renascer
const REBIRTH_BTN = { x: 90, y: 700, w: 0, h: 96 };
function drawRebirthPanel(px, py, pw, ph) {
  let y = py + 104;
  txt(`ESSÊNCIA: ${G.essence}`, px + 36, y + 20, 30, '#ffb0e8', { weight: 900 });
  txt(`bônus atual: +${Math.round(DMG_BONUS * (G.rebirths||0) * 100)}% de dano (toque e aliados)`, px + 36, y + 52, 18, '#e8c8f0');
  txt(`${G.rebirths || 0} renascimento(s): +${Math.round(REBIRTH_BONUS * (G.rebirths || 0) * 100)}% de ouro`, px + 36, y + 76, 18, '#ffd98a');
  y += 100;
  y = wrapText('Renascer volta você para a fase 1 sem ouro, melhorias e aliados, mas cada renascimento dá +3% de dano (toque e aliados) e +5% de ouro, para sempre (10 renascimentos = +30% de dano e +50% de ouro). Relíquias, conquistas e missões ficam.',
               px + 36, y + 10, pw - 100, 18, '#d8c8f0', 26) + 10;
  y = wrapText('Você ganha Essência pelos mundos completos nesta rodada, depois do 3º mundo (fase 31 em diante).',
               px + 36, y + 10, pw - 100, 17, '#a898c0', 24) + 16;
  const gain = essenceGain(), cost = rebirthCost(), hasGold = G.gold >= cost;
  ctx.fillStyle = 'rgba(50,36,80,0.5)'; roundRect(ctx, px + 20, y, pw - 40, 160, 14); ctx.fill();
  txt(`Melhor fase desta rodada: ${G.runBest}`, px + 44, y + 38, 20, '#fff', { weight: 800 });
  txt(gain > 0 ? `Renascer agora: +${Math.round(DMG_BONUS * 100)}% de dano e +${Math.round(REBIRTH_BONUS * 100)}% de ouro (+${gain} Essência)`
              : 'Ainda não dá: chegue à fase 31', px + 44, y + 76, 19, gain > 0 ? '#8aff9a' : '#ff9a8a', { weight: 800 });
  txt(`Custo: ${fmt(cost)} de ouro (você tem ${fmt(G.gold)})`, px + 44, y + 114, 19, hasGold ? '#8aff9a' : '#ffd98a', { weight: 800 });
  txt(`O custo sobe 20% a cada renascimento`, px + 44, y + 142, 15, '#a898c0');
  y += 180;
  // armadura do herói principal
  const ar = kaelInfo(), arNext = ar.nextName;
  ctx.fillStyle = 'rgba(50,36,80,0.5)'; roundRect(ctx, px + 20, y, pw - 40, 130, 14); ctx.fill();
  drawHeroSprite(kaelSprite(), px + 96, y + 122, 112, { t: battle.t, attack: 0 });
  txt(ar.name, px + 190, y + 40, 22, '#ffe08a', { weight: 900 });
  txt(arNext ? `Próxima: ${arNext} no nível ${G.tapLevel + ar.toNext} do ATAQUE` : 'Armadura máxima!', px + 190, y + 74, 16, '#d8c8f0');
  txt('Ao renascer, o ATAQUE volta ao nível 1 e a armadura recomeça', px + 190, y + 102, 14, '#a898c0');
  y += 150;
  const bx = px + 60, bw = pw - 120, by = y, bh = 96;
  REBIRTH_BTN.x = bx; REBIRTH_BTN.y = by; REBIRTH_BTN.w = bw; REBIRTH_BTN.h = bh;
  const ok = gain > 0 && hasGold, conf = ui.rebirthConfirm > 0;
  ctx.fillStyle = !ok ? '#2a1f38' : (conf ? '#a02a2a' : '#6a2a8a');
  roundRect(ctx, bx, by, bw, bh, 16); ctx.fill();
  ctx.strokeStyle = !ok ? '#4a3a5a' : (conf ? '#ff8a8a' : '#d8a0ff'); ctx.lineWidth = 3; ctx.stroke();
  txt(!ok ? (gain > 0 ? `FALTA OURO (${fmt(cost)})` : 'RENASCER (bloqueado)') : (conf ? 'TOQUE DE NOVO PARA CONFIRMAR' : `RENASCER · ${fmt(cost)}`),
      bx + bw / 2, by + 58, conf ? 26 : 32, ok ? '#fff' : '#7a6a8a', { align: 'center', weight: 900 });
}

// ------------------------------------------------------------------ perfil
const PROF_BTNS = [];
function installState() {
  const standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone;
  return standalone ? 'installed' : (window.__installPrompt ? 'can' : 'manual');
}
function drawProfilePanel(px, py, pw, ph) {
  PROF_BTNS.length = 0;
  txt('Champions Reborn v' + GAME_VERSION, px + pw - 30, py + 96, 15, '#8a7aa8', { align: 'right', weight: 700 });
  const pr = profActive();
  let y = py + 104;
  ctx.fillStyle = 'rgba(50,36,80,0.5)'; roundRect(ctx, px + 20, y, pw - 40, 130, 16); ctx.fill();
  drawAvatar(pr.avatar, px + 100, y + 65, 46);
  txt(pr.name, px + 170, y + 62, 38, '#ffe08a', { weight: 900 });
  txt('Perfil neste aparelho · Melhor fase ' + G.bestStage, px + 170, y + 98, 17, '#b8a8d0');
  y += 156;
  const btn = (id, label, sub, col, enabled) => {
    const b = { id, x: px + 30, y, w: pw - 60, h: 92 };
    if (enabled !== false) PROF_BTNS.push(b);
    ctx.fillStyle = enabled === false ? '#2a1f38' : col; roundRect(ctx, b.x, b.y, b.w, b.h, 16); ctx.fill();
    ctx.strokeStyle = enabled === false ? '#4a3a5a' : 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3; ctx.stroke();
    txt(label, b.x + b.w / 2, b.y + 40, 26, enabled === false ? '#7a6a8a' : '#fff', { align: 'center', weight: 900 });
    txt(sub, b.x + b.w / 2, b.y + 68, 15, enabled === false ? '#6a5a7a' : 'rgba(255,255,255,0.75)', { align: 'center' });
    y += 108;
  };
  btn('switch', 'TROCAR DE PERFIL', 'volta para a tela de escolha de perfil', '#3a2a8a');
  btn('export', 'EXPORTAR PROGRESSO', 'gera um código para guardar ou levar a outro aparelho', '#2a6a8a');
  btn('import', 'IMPORTAR PROGRESSO', 'cola um código e SUBSTITUI o progresso deste perfil', '#8a5a2a');
  const ins = installState();
  btn('install', ins === 'installed' ? 'APP INSTALADO' : 'INSTALAR APP',
      ins === 'installed' ? 'você já está usando o app' : (ins === 'can' ? 'ícone na tela inicial, tela cheia e funciona sem internet' : 'veja como instalar abaixo'),
      '#2f8a4a', ins === 'can');
  if (ins === 'manual') {
    y = wrapText('iPhone (Safari): botão Compartilhar > "Adicionar à Tela de Início".  Android (Chrome): menu ⋮ > "Instalar app" ou "Adicionar à tela inicial".',
                 px + 36, y + 6, pw - 100, 15, '#a898c0', 21);
  }
  txt('Conta na nuvem (sincronizar entre aparelhos): em breve.', px + 36, y + 22, 15, '#8a7aa8');
}

// avatar redondo: recorta o topo do sprite do herói
function drawAvatar(name, cx, cy, r) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fillStyle = '#1a1028'; ctx.fill(); ctx.clip();
  const im = spr(name);
  if (im && im.complete && im.naturalWidth) {
    const sw = im.width * 0.72, sx = (im.width - sw) / 2, sy = im.height * 0.02;
    ctx.drawImage(im, sx, sy, sw, sw, cx - r, cy - r, r * 2, r * 2);
  }
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 4; ctx.stroke();
}

// ------------------------------------------------------------ tela de login
const LOGIN = { hits: [] };
function drawLogin() {
  const t = performance.now() / 1000;
  ctx.fillStyle = '#07040d'; ctx.fillRect(0, 0, W, H);
  drawScene(0, t);
  ctx.fillStyle = 'rgba(7,4,13,0.66)'; ctx.fillRect(0, 0, W, H);
  // heróis ao fundo
  ['hero-lyra', 'hero-eldrin', 'hero-kael', 'hero-siria', 'hero-vex'].forEach((n, i) => {
    ctx.globalAlpha = 0.9;
    drawHeroSprite(n, 130 + i * 160, 1600, i === 2 ? 470 : 400, { t });
  });
  ctx.globalAlpha = 1;
  txt('CHAMPIONS', W / 2, 215, 92, '#e8dcff', { align: 'center', weight: 900, stroke: '#1a0a2a', strokeSize: 16 });
  txt('REBORN', W / 2, 335, 128, '#ffd24a', { align: 'center', weight: 900, stroke: '#3a2000', strokeSize: 20 });
  txt('v' + GAME_VERSION, W / 2, 380, 24, '#b8a8d0', { align: 'center', weight: 700 });
  txt('ESCOLHA SEU PERFIL', W / 2, 440, 34, '#c8b8e8', { align: 'center', weight: 800, stroke: '#0a0514', strokeSize: 7 });

  LOGIN.hits.length = 0;
  const list = Prof.data ? Prof.data.list : [];
  for (let i = 0; i < MAX_PROFILES; i++) {
    const x = 60, y = 490 + i * 168, w = 780, h = 148;
    const p = list[i];
    if (!p && i !== list.length) continue;
    if (p) {
      const sm = profSummary(p.id), last = p.id === Prof.data.active;
      ctx.fillStyle = 'rgba(30,18,52,0.92)'; roundRect(ctx, x, y, w, h, 24); ctx.fill();
      ctx.strokeStyle = last ? '#ffd24a' : '#6a4a98'; ctx.lineWidth = last ? 6 : 4; ctx.stroke();
      drawAvatar(p.avatar, x + 90, y + h / 2, 56);
      txt(p.name, x + 175, y + 62, 46, '#fff', { weight: 900 });
      txt(sm ? `Fase ${sm.stage} · Mundo ${sm.world}` + (sm.essence ? ` · Essência ${sm.essence}` : '') : 'Perfil novo',
          x + 175, y + 106, 24, '#b8a8d0', { weight: 700 });
      if (last) txt('ÚLTIMO', x + w - 110, y + 44, 20, '#ffd24a', { align: 'center', weight: 900 });
      txt('ENTRAR ▶', x + w - 110, y + 100, 26, '#9ae0a8', { align: 'center', weight: 900 });
      txt('✕', x + w - 36, y + 38, 30, '#8a7aa8', { align: 'center', weight: 900 });
      LOGIN.hits.push({ kind: 'del', id: p.id, name: p.name, x: x + w - 80, y, w: 80, h: 70 });
      LOGIN.hits.push({ kind: 'enter', id: p.id, x, y, w, h });
    } else {
      ctx.fillStyle = 'rgba(30,18,52,0.6)'; roundRect(ctx, x, y, w, h, 24); ctx.fill();
      ctx.setLineDash([16, 12]); ctx.strokeStyle = '#6a4a98'; ctx.lineWidth = 4; ctx.stroke(); ctx.setLineDash([]);
      txt('+  NOVO PERFIL', x + w / 2, y + 92, 42, '#c8b8e8', { align: 'center', weight: 900 });
      LOGIN.hits.push({ kind: 'new', x, y, w, h });
    }
  }
  const iy = 490 + MAX_PROFILES * 168 + 10;
  ctx.fillStyle = 'rgba(40,30,70,0.9)'; roundRect(ctx, 200, iy, 500, 84, 20); ctx.fill();
  ctx.strokeStyle = '#8a5a2a'; ctx.lineWidth = 3; ctx.stroke();
  txt('IMPORTAR PROGRESSO', W / 2, iy + 54, 30, '#ffc890', { align: 'center', weight: 900 });
  LOGIN.hits.push({ kind: 'import', x: 200, y: iy, w: 500, h: 84 });
  txt('Seus perfis ficam salvos neste aparelho', W / 2, H - 24, 20, '#8a7aa8', { align: 'center' });
}
function loginHit(gx, gy) {
  for (let i = LOGIN.hits.length - 1; i >= 0; i--) {     // botões de apagar vêm antes dos cartões
    const h = LOGIN.hits[i];
    if (h.kind === 'del' && gx >= h.x && gx <= h.x + h.w && gy >= h.y && gy <= h.y + h.h) return h;
  }
  for (const h of LOGIN.hits) if (h.kind !== 'del' && gx >= h.x && gx <= h.x + h.w && gy >= h.y && gy <= h.y + h.h) return h;
  return null;
}

// -------------------------------------------------- aviso de ganho offline
function drawOfflineModal() {
  const o = ui.offline; if (!o) return;
  ctx.fillStyle = 'rgba(6,3,12,0.82)'; ctx.fillRect(0, 0, W, H);
  const bx = 70, bw = W - 140, by = 480, bh = 520;
  const g = ctx.createLinearGradient(0, by, 0, by + bh); g.addColorStop(0, '#2c1a46'); g.addColorStop(1, '#170d26');
  ctx.fillStyle = g; roundRect(ctx, bx, by, bw, bh, 26); ctx.fill();
  ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 5; ctx.stroke();
  txt('BEM-VINDO DE VOLTA!', W / 2, by + 80, 44, '#ffe08a', { align: 'center', weight: 900, stroke: '#2a1500', strokeSize: 8 });
  const h = Math.floor(o.secs / 3600), m = Math.floor((o.secs % 3600) / 60);
  txt('Você ficou fora por ' + (h ? h + 'h ' : '') + m + 'min', W / 2, by + 140, 26, '#d8c8f0', { align: 'center', weight: 700 });
  txt('Seus aliados farmaram:', W / 2, by + 200, 26, '#d8c8f0', { align: 'center', weight: 700 });
  drawCoin(W / 2 - 150, by + 290, 30);
  txt(fmt(o.gold), W / 2 - 100, by + 310, 66, '#ffd24a', { weight: 900, stroke: '#3a2500', strokeSize: 10 });
  txt('(até ' + OFFLINE.maxHours + 'h, a ' + Math.round(OFFLINE.eff * 100) + '% do ritmo normal)', W / 2, by + 370, 18, '#8a7aa8', { align: 'center' });
  const pulse = 0.6 + 0.4 * Math.sin(battle.t * 5);
  ctx.globalAlpha = 0.6 + 0.4 * pulse;
  ctx.fillStyle = '#2f8a4a'; roundRect(ctx, bx + 80, by + 410, bw - 160, 72, 16); ctx.fill();
  ctx.globalAlpha = 1;
  txt('COLETAR', W / 2, by + 459, 38, '#fff', { align: 'center', weight: 900, stroke: '#0a2a14', strokeSize: 7 });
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

  if (ui.panel === 'status') {
    if (my >= py + 16 && my <= py + 70) {
      const tw = (pw - 24) / TABS.length;
      const i = Math.floor((mx - px - 12) / tw);
      if (i >= 0 && i < TABS.length) return { type: 'tab', id: TABS[i].id };
    }
    if (ui.tab === 'profile') {
      for (const b of PROF_BTNS) if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) return { type: 'prof', id: b.id };
    }
    if (ui.tab === 'rebirth') {
      const b = REBIRTH_BTN;
      if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) return { type: 'rebirth' };
    }
    return { type: 'none' };      // tocar dentro do painel não fecha nem bate
  }

  if (ui.panel === 'map') {
    if (ui.mapSel) {
      const R = mapSelRects(px, py, pw), inR = r => mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h;
      if (inR(R.back)) return { type: 'mapback' };
      for (const c of R.cells) if (inR(c)) { const st = (ui.mapSel - 1) * 10 + c.s; return st < G.stage ? { type: 'fstage', st } : { type: 'none' }; }
      if (battle.farmAt && inR(R.avanco)) return { type: 'avanco' };
      return { type: 'none' };
    }
    let y = py + 92; const rowH = 62;
    for (let i = 0; i < WORLDS.length; i++) {
      if (my >= y && my <= y + rowH - 10 && mx >= px + 20 && mx <= px + pw - 20) {
        const num = i + 1;
        return worldFarmable(num) ? { type: 'world', num } : { type: 'none' };
      }
      y += rowH; if (y > py + ph - rowH) break;
    }
    return { type: 'none' };
  }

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
