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
  const cost = st.unlocked ? heroCost(id) : heroBuyCost(id);
  if (G.gold < cost) { toast('FALTAM ' + fmt(cost - G.gold) + ' DE OURO'); sfx('fail'); return; }
  G.gold -= cost; sfx('buy');
  if (!st.unlocked) { st.unlocked = true; st.level = 1; toast(d.name + ' ENTROU NO TIME!'); }
  else { st.level++; toast(evoTier(st.level) > evoTier(st.level - 1) ? d.name + ' EVOLUIU! ' + '★'.repeat(evoTier(st.level)) : d.name + ' Nv ' + st.level); if (evoTier(st.level) > evoTier(st.level - 1)) { sfx('world'); battle.zoom = 0.8; } }
  saveGame();
}

function tryRebirth() {
  if (essenceGain() < 1) { toast('CHEGUE À FASE 31 PRIMEIRO'); sfx('fail'); return; }
  if (G.gold < rebirthCost()) { toast('PRECISA DE ' + fmt(rebirthCost()) + ' DE OURO'); sfx('fail'); return; }
  if (!(ui.rebirthConfirm > 0)) { ui.rebirthConfirm = 4; sfx('click'); return; }   // 1º toque: pede confirmação
  const gain = essenceGain(), cost = rebirthCost();
  if (!doRebirth()) { toast('FALTA OURO PARA RENASCER'); sfx('fail'); ui.rebirthConfirm = 0; return; }
  ui.rebirthConfirm = 0; ui.panel = null;
  battle.shots.length = 0; battle.coins.length = 0; battle.fx.length = 0;
  for (const k in allyStates) delete allyStates[k];
  battle.slide = null; battle.freeze = 0; battle.farmAt = 0;
  spawnEnemy(false);
  battle.banner = { title: 'RENASCEU!', sub: '+' + gain + ' ESSÊNCIA · ' + kaelInfo().name.toUpperCase(), color: '#ffb0e8', age: 0, life: 2.2 };
  battle.zoom = 1; battle.flash = 0.6; sfx('world'); vib([60, 40, 120]);
  { const a = checkAchievements(); if (a.length) toast(a[0]); }
  saveGame();
}

function tryUpgrade(id) {
  if (id === 'tap') {
    const c = tapCost();
    if (G.gold < c) { toast('OURO INSUFICIENTE'); sfx('fail'); return; }
    G.gold -= c; G.tapLevel++; sfx('buy');
    const up = kaelTierAt(G.tapLevel) > kaelTierAt(G.tapLevel - 1);
    toast(up ? 'NOVA ARMADURA! ' + kaelInfo().name.toUpperCase() : 'TOQUE Nv ' + G.tapLevel);
    if (up) { sfx('world'); battle.zoom = 0.8; spawnParticles(MAIN_SLOT.x, GROUND_Y - 120, '#ffd24a', 28); }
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
  if (ui.modalOpen) return;
  // tela de login
  if (ui.login) {
    const h = loginHit(gx, gy);
    if (!h) return;
    sfx('click');
    if (h.kind === 'enter') enterProfile(h.id);
    else if (h.kind === 'new') openNewProfile();
    else if (h.kind === 'import') openImport(true);
    else if (h.kind === 'del' && confirm('Apagar o perfil ' + h.name + ' e todo o progresso dele?')) profDelete(h.id);
    return;
  }
  // aviso de ganho offline: qualquer toque coleta
  if (ui.offline) { G.gold += ui.offline.gold; ui.offline = null; sfx('win'); saveGame(); return; }

  // botão de som (canto do HUD)
  if (Math.hypot(gx - MUTE_BTN.x, gy - MUTE_BTN.y) <= MUTE_BTN.r + 12) { sndToggle(); return; }

  // botões inferiores
  const bi = hitTestBottom(gx, gy);
  if (bi >= 0) {
    const b = BOTTOM_BTNS[bi];
    ui.press = { i: bi, age: 0 }; sfx('click');
    ui.panel = ui.panel === b.id ? null : b.id;      // abre / fecha o painel do botão
    ui.mapSel = 0;
    return;
  }

  // painel aberto
  if (ui.panel) {
    const hit = panelHitTest(gx, gy);
    if (hit) {
      if (hit.type === 'hero') tryBuyHero(hit.id);
      else if (hit.type === 'upgrade') tryUpgrade(hit.id);
      else if (hit.type === 'tab') { ui.tab = hit.id; ui.rebirthConfirm = 0; sfx('click'); }
      else if (hit.type === 'rebirth') tryRebirth();
      else if (hit.type === 'world') { ui.mapSel = hit.num; sfx('click'); }
      else if (hit.type === 'mapback') { ui.mapSel = 0; sfx('click'); }
      else if (hit.type === 'fstage') startFarm(hit.st);
      else if (hit.type === 'avanco') backToProgress();
      else if (hit.type === 'prof') profAction(hit.id);
      return;
    }
    // tocar fora fecha
    const px = 30, pw = W - 60, py = ARENA.y + 40, ph = ARENA.h - 120;
    if (gx < px || gx > px + pw || gy < py || gy > py + ph) ui.panel = null;
    return;
  }

  // botão BOSS (fica por cima de tudo na arena)
  if (battle.farmAt) {
    const b = BOSS_BTN;
    if (gx >= b.x && gx <= b.x + b.w && gy >= b.y && gy <= b.y + b.h) { backToProgress(); return; }
  } else if (isBossSt(G.stage) && !(battle.isBossFight && battle.state === 'fighting')) {
    const b = BOSS_BTN;
    if (gx >= b.x && gx <= b.x + b.w && gy >= b.y && gy <= b.y + b.h) { tryBoss(); return; }
  }

  // toque em QUALQUER lugar livre da tela = golpe no inimigo
  // (botões, painéis e o botão BOSS já foram tratados acima e não chegam aqui)
  const e = battle.enemy;
  if (!e || e.isDead || battle.state !== 'fighting' || e.intro > 0) return;
  const isCrit = Math.random() < critChance();
  const dmg = clickDamage() * (isCrit ? BAL.critMult : 1) * (battle.freeze > 0 ? 2 : 1);   // congelado: toque x2
  battle.playerSwing = 1;                    // o principal golpeia
  kaelSwing();                               // quadros do golpe (quando o visual tem animação)
  hitEnemy(dmg, 'tap', isCrit, { fromX: gx });
  // marca visual no ponto tocado
  battle.fx.push({ kind: 'ring', x: gx, y: gy, color: isCrit ? '#ffcf3a' : '#ffffff', age: 0, life: 0.22 });
  spawnParticles(gx, gy, isCrit ? '#ffcf3a' : '#fff3b0', isCrit ? 8 : 4, { min: 60, max: 220, life: 0.3, r: 3 });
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
  sndInit(); wakeLock();
  const g = canvasToGame(ev.clientX, ev.clientY);
  handleTap(g.x, g.y);
}, { passive: false });

canvas.addEventListener('contextmenu', e => e.preventDefault());

// atalhos de teclado (debug)
const DEBUG = /[?&#]debug/.test(location.href);        // atalhos de trapaça só com ?debug na URL
window.addEventListener('keydown', e => {
  if (!DEBUG || /^(INPUT|TEXTAREA)$/.test((e.target && e.target.tagName) || '')) return;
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
    if (ui.login) {                                  // tela de escolha de perfil: o jogo ainda não começou
      drawLogin(); drawToast(dt);
      return;
    }

    acc += dt;
    updateBattle(dt);
    musicTick(worldOf(viewStage()), !!(battle.isBossFight && battle.state === 'fighting' && battle.enemy && battle.enemy.intro <= 0));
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
    drawOfflineModal();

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

// ganho offline: calcula o ouro do tempo em que o jogo ficou fechado
function checkOffline() {
  dailyEnsure();
  if (!G.lastSeen) return;
  const secs = (Date.now() - G.lastSeen) / 1000;
  const gold = offlineGold(secs);
  if (gold > 0) ui.offline = { secs: Math.min(secs, OFFLINE.maxHours * 3600), gold };
}

// ------------------------------------------------------------- boot
// entra no perfil escolhido: carrega o save dele e começa o jogo
function enterProfile(id) {
  Prof.data.active = id; profSave();
  window.__loaded = true;
  loadGame();
  checkOffline();
  battle.farmAt = 0;
  spawnEnemy();
  ui.login = false; ui.panel = null;
  lastT = performance.now();
}

// ---------------------------------------------------- janelas HTML (digitar / colar)
function closeModal() { const m = document.getElementById('crmodal'); if (m) m.remove(); ui.modalOpen = false; }
function openModal(title, build, buttons) {
  closeModal();
  const ov = document.createElement('div'); ov.id = 'crmodal'; ov.className = 'cr-ov';
  const box = document.createElement('div'); box.className = 'cr-box';
  const h = document.createElement('h2'); h.textContent = title; box.appendChild(h);
  const body = document.createElement('div'); box.appendChild(body); build(body);
  const bar = document.createElement('div'); bar.className = 'cr-bar';
  for (const b of buttons) {
    const bt = document.createElement('button'); bt.textContent = b.label; if (b.sec) bt.className = 'sec';
    bt.onclick = () => b.fn(bt, body); bar.appendChild(bt);
  }
  box.appendChild(bar); ov.appendChild(box); document.body.appendChild(ov);
  ui.modalOpen = true;
  return body;
}
const mk = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };

function openNewProfile() {
  let avatar = AVATARS[Prof.data.list.length % AVATARS.length];
  let input;
  openModal('NOVO PERFIL', body => {
    body.appendChild(mk('label', 'Nome do jogador (até 12 letras ou números)'));
    input = mk('input'); input.type = 'text'; input.maxLength = 12; input.placeholder = 'Seu nome'; input.autocomplete = 'off';
    body.appendChild(input);
    body.appendChild(mk('label', 'Escolha seu herói'));
    const row = mk('div', '', 'cr-av');
    for (const a of AVATARS) {
      const im = mk('img'); im.src = spr(a) ? spr(a).src : ''; im.alt = a; if (a === avatar) im.className = 'on';
      im.onclick = () => { avatar = a; [...row.children].forEach(c => c.className = ''); im.className = 'on'; };
      row.appendChild(im);
    }
    body.appendChild(row);
  }, [
    { label: 'CRIAR E JOGAR', fn: () => { const p = profNew(input.value, avatar); closeModal(); if (p) enterProfile(p.id); } },
    { label: 'CANCELAR', sec: true, fn: closeModal }
  ]);
  setTimeout(() => input && input.focus(), 50);
}

function copyText(text, ta) {
  try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text); return true; } } catch (e) {}
  try { ta.focus(); ta.select(); return document.execCommand('copy'); } catch (e) { return false; }
}
function openExport() {
  const code = exportCode();
  openModal('EXPORTAR PROGRESSO', body => {
    body.appendChild(mk('p', 'Guarde este código (anote, mande para você mesmo). Para jogar em outro aparelho, use IMPORTAR PROGRESSO lá.'));
    const ta = mk('textarea'); ta.readOnly = true; ta.value = code; ta.id = 'crcode'; body.appendChild(ta);
    body.appendChild(mk('div', '', 'cr-err'));
  }, [
    { label: 'COPIAR', fn: (bt, body) => { const ok = copyText(code, body.querySelector('textarea')); bt.textContent = ok ? 'COPIADO!' : 'SELECIONE E COPIE'; } },
    { label: 'BAIXAR ARQUIVO', fn: () => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([code], { type: 'text/plain' }));
        a.download = 'champions-reborn-' + profActive().name.toLowerCase().replace(/\s+/g, '-') + '.txt';
        document.body.appendChild(a); a.click(); a.remove();
    } },
    { label: 'FECHAR', sec: true, fn: closeModal }
  ]);
}
// fromLogin: cria um perfil novo com o código; senão substitui o perfil atual
function openImport(fromLogin) {
  let ta, err;
  openModal('IMPORTAR PROGRESSO', body => {
    body.appendChild(mk('p', fromLogin ? 'Cole o código para criar um perfil novo com esse progresso.'
                                       : 'Cole o código. Atenção: isto SUBSTITUI o progresso do perfil ' + profActive().name + '.'));
    ta = mk('textarea'); ta.placeholder = 'CR1-...'; body.appendChild(ta);
    const f = mk('input'); f.type = 'file'; f.accept = '.txt,text/plain'; f.style.marginBottom = '8px';
    f.onchange = () => { const r = new FileReader(); r.onload = () => { ta.value = String(r.result).trim(); }; if (f.files[0]) r.readAsText(f.files[0]); };
    body.appendChild(mk('label', 'ou escolha o arquivo .txt salvo')); body.appendChild(f);
    err = mk('div', '', 'cr-err'); body.appendChild(err);
  }, [
    { label: 'IMPORTAR', fn: () => {
        let data;
        try { data = parseCode(ta.value); } catch (e) { err.textContent = e.message; return; }
        data.save.lastSeen = Date.now();                   // sem bônus offline por código antigo
        if (fromLogin) {
          const p = profNew(data.name, 'hero-kael');
          if (!p) { err.textContent = 'Os 4 perfis estão cheios. Apague um primeiro.'; return; }
          try { localStorage.setItem(saveKeyFor(p.id), JSON.stringify(data.save)); } catch (e) {}
          closeModal(); enterProfile(p.id);
        } else {
          if (!confirm('Substituir o progresso do perfil ' + profActive().name + ' por este código?')) return;
          try { localStorage.setItem(saveKeyFor(Prof.data.active), JSON.stringify(data.save)); } catch (e) {}
          window.__noSave = true;                          // o save de saída não pode apagar o importado
          location.reload();
        }
    } },
    { label: 'CANCELAR', sec: true, fn: closeModal }
  ]);
}

function profAction(id) {
  sfx('click');
  if (id === 'switch') { saveGame(); window.__noSave = true; location.reload(); }
  else if (id === 'export') openExport();
  else if (id === 'import') openImport(false);
  else if (id === 'install' && window.__installPrompt) {
    const pr = window.__installPrompt; window.__installPrompt = null;
    pr.prompt(); pr.userChoice.then(() => {}).catch(() => {});
  }
}

// ------------------------------------------------------------ app instalável (PWA)
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); window.__installPrompt = e; });
window.addEventListener('appinstalled', () => { window.__installPrompt = null; toast('APP INSTALADO!'); });
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  navigator.serviceWorker.register('../sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('message', e => {
    if (e.data && e.data.type === 'updated') toast('NOVA VERSÃO! FECHE E ABRA O JOGO');
  });
}
// mantém a tela acesa enquanto joga (quando o aparelho permite)
let __wl = null;
function wakeLock() {
  try { if (navigator.wakeLock && !__wl) navigator.wakeLock.request('screen').then(l => { __wl = l; l.addEventListener('release', () => { __wl = null; }); }).catch(() => {}); } catch (e) {}
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') wakeLock(); });

function boot() {
  profLoad();
  resize();
  loadAssets(() => {});
  requestAnimationFrame(frame);
}
boot();
