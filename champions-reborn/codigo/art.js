/* =========================================================================
   ARTE — sprites e cenários. Toda a arte é gerada por IA e recortada.
   ========================================================================= */
'use strict';

// ------------------------------------------------------------- carregador
const IMG = {};
const SPRITE_LIST = [
  'boss-dragao','boss-rei-goblin','boss-demonio','mon-goblin','mon-esqueleto','mon-orco','mon-golem',
  'hero-kael','hero-lyra','hero-eldrin','hero-vex','hero-siria','hero-malok',
  'hero-brann','hero-nyx','hero-zara',
  'bg-floresta','bg-deserto','bg-gelo','bg-vulcao','bg-abismo','bg-ruinas','bg-caverna','bg-ceu'
];
let loadedCount = 0;
function loadAssets(cb) {
  SPRITE_LIST.forEach(n => {
    const im = new Image();
    im.onload = () => { loadedCount++; if (loadedCount === SPRITE_LIST.length) cb(); };
    im.onerror = () => { loadedCount++; if (loadedCount === SPRITE_LIST.length) cb(); };
    im.src = 'assets/' + (n.startsWith('bg-') ? n + '.jpg' : n + '.png');
    IMG[n] = im;
  });
}
function spr(n) { return IMG[n]; }

// --------------------------------------------------------------- cenário
// mesma ordem de WORLDS (core.js): um fundo para cada um dos 8 mundos
const BG_BY_WORLD = ['bg-floresta', 'bg-deserto', 'bg-gelo', 'bg-vulcao', 'bg-abismo',
                     'bg-ruinas', 'bg-caverna', 'bg-ceu'];

function drawScene(world, t) {
  const im = spr(BG_BY_WORLD[world]);
  if (im && im.complete && im.naturalWidth) {
    // cobre a arena inteira mantendo proporção
    const ar = im.width / im.height;
    let dw = ARENA.h * ar, dh = ARENA.h;
    if (dw < W) { dw = W; dh = W / ar; }
    const dx = (W - dw) / 2;
    const dy = ARENA.y + (ARENA.h - dh) * 0.42;
    ctx.drawImage(im, dx, dy, dw, dh);
    // vinheta
    const vg = ctx.createRadialGradient(W/2, ARENA.y+ARENA.h*0.5, ARENA.h*0.25, W/2, ARENA.y+ARENA.h*0.5, ARENA.h*0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(5,2,12,0.72)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, ARENA.y, W, ARENA.h);
  } else {
    ctx.fillStyle = '#1a0f2a';
    ctx.fillRect(0, ARENA.y, W, ARENA.h);
  }
}

// ---------------------------------------------------------------- monstro
// desenha sprite do monstro com leve respiração, flash de dano e morte
function drawMonsterSprite(name, cx, footY, pxHeight, opt) {
  const im = spr(name);
  if (!im || !im.complete || !im.naturalWidth) return;
  const t = opt.t || 0, hurt = opt.hurt || 0, dead = opt.dead || 0, spawn = opt.spawn === undefined ? 1 : opt.spawn;

  const breathe = Math.sin(t * 2.2) * pxHeight * 0.012;
  const sq = 1 - easeOut(dead) * 0.35;
  const sc = (0.85 + 0.15 * spawn);
  const h = pxHeight * sc;
  const w = (im.width / im.height) * h;

  // ancora os PÉS na linha do chão
  const cy = footY - h * 0.5;

  ctx.save();
  ctx.translate(cx, cy + breathe);
  ctx.scale(1, sq);
  ctx.globalAlpha = 1 - dead * 0.9;

  // sombra
  if (dead === 0) {
    ctx.save();
    ctx.scale(1, 1 / sq);
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(0, h * 0.5, w * 0.32, pxHeight * 0.045, 0, 0, 7);
    ctx.fill();
    ctx.restore();
  }

  const drawImg = (tint) => {
    ctx.drawImage(im, -w / 2, -h * 0.5, w, h);
    if (tint) {
      // flash branco por cima usando composite
      ctx.globalCompositeOperation = 'source-atop';
      ctx.globalAlpha = tint;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-w / 2, -h * 0.5, w, h);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
  };
  drawImg(hurt > 0 ? hurt / 0.14 * 0.55 : 0);

  ctx.restore();
}

// ---------------------------------------------------------------- herói
function drawHeroSprite(name, cx, footY, pxHeight, opt) {
  const im = spr(name);
  if (!im || !im.complete || !im.naturalWidth) return;
  const t = opt.t || 0;
  const atk = opt.attack || 0;
  const bob = Math.sin(t * 3.2 + name.length) * pxHeight * 0.012;
  const lunge = Math.sin(atk * Math.PI) * 10;

  const h = pxHeight;
  const w = (im.width / im.height) * h;

  // sombra
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.ellipse(cx, footY + 4, w * 0.32, h * 0.045, 0, 0, 7);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.drawImage(im, cx - w / 2 + lunge * 0.5, footY - h + bob, w, h);
}

// =========================================================== partículas
const particles = [];
function spawnParticles(x, y, color, n, opt) {
  opt = opt || {};
  for (let i = 0; i < n; i++) {
    const a = opt.dir !== undefined ? opt.dir + rand(-0.8, 0.8) : rand(0, Math.PI * 2);
    const sp = rand(opt.min || 120, opt.max || 420);
    particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (opt.up || 60),
      life: opt.life || rand(0.35, 0.75), age: 0,
      r: opt.r || rand(2, 6), color, grav: opt.grav !== undefined ? opt.grav : 900
    });
  }
}
function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.age += dt;
    if (p.age >= p.life) { particles.splice(i, 1); continue; }
    p.vy += p.grav * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
}
function drawParticles() {
  for (const p of particles) {
    const a = 1 - p.age / p.life;
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r * a, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
