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
// sprite recolorido ("base|matiz|saturação|brilho"): gerado uma vez e guardado
const VARIANTS = {};
function variantSprite(key) {
  if (VARIANTS[key] !== undefined) return VARIANTS[key];
  const [base, h, sat, bri] = key.split('|');
  const im = IMG[base];
  if (!im || !im.complete || !im.naturalWidth) return undefined;      // ainda carregando: tenta no próximo quadro
  let out = im;
  try {
    const cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight;
    const c2 = cv.getContext('2d'); c2.drawImage(im, 0, 0);
    const id = c2.getImageData(0, 0, cv.width, cv.height), d = id.data;
    const dh = (+h) / 360, ds = +sat, db = +bri;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l0 = (mx + mn) / 2, dl = mx - mn;
      let hh = 0, ss = 0;
      if (dl > 0) {
        ss = l0 > 0.5 ? dl / (2 - mx - mn) : dl / (mx + mn);
        hh = mx === r ? (g - b) / dl + (g < b ? 6 : 0) : (mx === g ? (b - r) / dl + 2 : (r - g) / dl + 4);
        hh /= 6;
      }
      hh = (hh + dh + 1) % 1; if (hh < 0) hh += 1;
      ss = Math.min(1, ss * ds); const l = Math.min(1, l0 * db);
      const q = l < 0.5 ? l * (1 + ss) : l + ss - l * ss, p = 2 * l - q;
      const f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : (t < 0.5 ? q : (t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p)); };
      d[i] = ss === 0 ? l * 255 : f(hh + 1 / 3) * 255; d[i + 1] = ss === 0 ? l * 255 : f(hh) * 255; d[i + 2] = ss === 0 ? l * 255 : f(hh - 1 / 3) * 255;
    }
    c2.putImageData(id, 0, 0);
    cv.complete = true; cv.naturalWidth = cv.width;
    out = cv;
  } catch (e) { out = im; }          // canvas "sujo" (arquivos locais separados): usa o sprite original
  VARIANTS[key] = out;
  return out;
}
function spr(n) { return n && n.indexOf('|') > 0 ? variantSprite(n) : IMG[n]; }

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
  const kick = opt.kick || 0, rage = opt.rage || 0, kdir = opt.kdir || 1;

  const breathe = Math.sin(t * (2.2 + rage * 3)) * pxHeight * (0.012 + rage * 0.01);
  // morte: infla um instante e desaba
  const pop = dead > 0 && dead < 0.25 ? Math.sin(dead / 0.25 * Math.PI) * 0.08 : 0;
  const sq = (1 - easeOut(dead) * 0.35) * (1 - kick * 0.05);
  const sc = (0.85 + 0.15 * spawn);
  const h = pxHeight * sc;
  const w = (im.width / im.height) * h * (1 + kick * 0.06 + pop);

  // anda/balança de leve; o chefe furioso treme mais
  const sway = Math.sin(t * (1.7 + rage * 5)) * (0.018 + rage * 0.025) + kick * kdir * 0.035;
  // pulinho da entrada (só no monstro comum que chega andando)
  const hop = opt.hop ? Math.abs(Math.sin(spawn * Math.PI * 3)) * 26 * (1 - spawn) : 0;

  // ancora os PÉS na linha do chão
  const cy = footY - h * 0.5 - hop;

  ctx.save();
  ctx.translate(cx + (opt.offX || 0), cy + breathe);
  ctx.rotate(sway);
  ctx.scale(1, sq);
  const baseA = opt.alpha === undefined ? 1 : opt.alpha;
  ctx.globalAlpha = (1 - dead * 0.9) * baseA;

  // sombra
  if (dead === 0) {
    ctx.save();
    ctx.rotate(-sway);
    ctx.scale(1, 1 / sq);
    ctx.globalAlpha = 0.4 * (1 - hop / 60);
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(0, h * 0.5 + hop, w * 0.32, pxHeight * 0.045, 0, 0, 7);
    ctx.fill();
    ctx.restore();
  }

  const tint = hurt > 0 ? hurt / 0.14 * 0.55 : 0;
  const deadTint = dead > 0 ? Math.max(0, 0.9 - dead * 1.6) : 0;
  const white = Math.max(tint, deadTint, kick * 0.18);
  const tcA = opt.tc ? (opt.ta || 0) : 0;
  if (white > 0 || rage > 0 || tcA > 0) {
    // pinta em um canvas à parte: o "source-atop" no canvas principal coloriria o cenário (um retângulo)
    const cw = Math.ceil(w), ch = Math.ceil(h);
    if (!drawMonsterSprite.cv) drawMonsterSprite.cv = document.createElement('canvas');
    const cv = drawMonsterSprite.cv; cv.width = cw; cv.height = ch;
    const c2 = cv.getContext('2d');
    c2.drawImage(im, 0, 0, cw, ch);
    c2.globalCompositeOperation = 'source-atop';
    if (rage > 0) {
      c2.globalAlpha = rage * (0.2 + 0.14 * Math.sin(t * 11));
      c2.fillStyle = '#ff2a10'; c2.fillRect(0, 0, cw, ch);
    }
    if (tcA > 0) {
      c2.globalAlpha = tcA;
      c2.fillStyle = opt.tc; c2.fillRect(0, 0, cw, ch);
    }
    if (white > 0) {
      c2.globalAlpha = white;
      c2.fillStyle = '#ffffff'; c2.fillRect(0, 0, cw, ch);
    }
    ctx.drawImage(cv, -w / 2, -h * 0.5, w, h);
  } else {
    ctx.drawImage(im, -w / 2, -h * 0.5, w, h);
  }

  ctx.restore();
}

// ---------------------------------------------------------------- herói
// armadura só visual, feita por código sobre o sprite: recolore o peitoral (mantendo luz e sombra),
// manchas de ferrugem e brilho de metal que passa. A parte recolorida é guardada em cache.
const _armorCv = document.createElement('canvas');
const _armorCache = {};
function hexRGB(c) { const m = /rgba?\((\d+),(\d+),(\d+)/.exec(c); return m ? [+m[1], +m[2], +m[3]] : [255, 255, 255]; }
function armorBase(im, W, H, ar) {
  const key = W + 'x' + H + '|' + ar.at + '|' + (im.src ? im.src.length : 0);
  if (_armorCache[key] !== undefined) return _armorCache[key];
  let out = null;
  try {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    c.drawImage(im, 0, 0, W, H);
    const id = c.getImageData(0, 0, W, H), d = id.data;
    const tc = hexRGB(ar.tint), cx = W * 0.47, cy = H * 0.46, rx = W * 0.19, ry = H * 0.21;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4; if (d[i + 3] < 20) continue;
      const dx = (x - cx) / rx, dy = (y - cy) / ry, e = dx * dx + dy * dy; if (e >= 1) continue;
      const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      if (mx > 0 && (mx - mn) / mx > 0.38 && r > b) continue;           // pele / cabelo / ouro do escudo ficam como estão
      const f = Math.min(1, (1 - e) * 2.4) * 0.92;
      const lum = (0.3 * r + 0.59 * g + 0.11 * b) / 255, k = 0.25 + 1.25 * lum;
      let nr = tc[0] * k, ng = tc[1] * k, nb = tc[2] * k;
      if (ar.rust) {
        const hsh = (Math.imul(x * 73856093 ^ y * 19349663, 83492791) >>> 0) % 100;
        const blob = Math.sin(x * 0.45) * Math.sin(y * 0.38) + Math.sin((x + y) * 0.21);
        if (blob > 0.55 && hsh < 70) { nr *= 0.55; ng *= 0.42; nb *= 0.3; }
      }
      d[i] = r + (Math.min(255, nr) - r) * f; d[i + 1] = g + (Math.min(255, ng) - g) * f; d[i + 2] = b + (Math.min(255, nb) - b) * f;
    }
    c.putImageData(id, 0, 0); out = cv;
  } catch (e) { out = null; }
  _armorCache[key] = out; return out;
}
function armoredSprite(im, w, h, ar, t) {
  const W = Math.ceil(w), H = Math.ceil(h), base = armorBase(im, W, H, ar);
  if (!base) return im;
  if (!ar.shine) return base;
  if (_armorCv.width !== W || _armorCv.height !== H) { _armorCv.width = W; _armorCv.height = H; }
  const c = _armorCv.getContext('2d');
  c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W, H); c.drawImage(base, 0, 0);
  c.globalCompositeOperation = 'source-atop';
  const x0 = W * 0.28, bw = W * 0.38, y0 = H * 0.25, bh = H * 0.42;
  const k = ((t * 0.45) % 1.8) - 0.4, gx = x0 + bw * k;
  const g = c.createLinearGradient(gx - bw * 0.15, y0, gx + bw * 0.15, y0 + bh);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(x0, y0, bw, bh);
  c.globalCompositeOperation = 'source-over';
  return _armorCv;
}

function drawHeroSprite(name, cx, footY, pxHeight, opt) {
  const im = spr(name);
  if (!im || !im.complete || !im.naturalWidth) return;
  const t = opt.t || 0;
  const atk = opt.attack || 0;                 // 0..1 durante o golpe
  const dir = opt.dir || 0;                    // +1 = o alvo está à direita, -1 à esquerda
  const ph = name.length;                      // fase própria: ninguém respira junto
  const pulse = Math.sin(atk * Math.PI);
  const cheer = opt.cheer || 0;                // 0..1 comemoração
  const hop = cheer > 0 && cheer < 1 ? Math.abs(Math.sin(cheer * Math.PI * 2)) * 42 : 0;
  const droop = opt.droop ? 1 : 0;

  const h = pxHeight;
  const w = (im.width / im.height) * h;
  const breathe = Math.sin(t * 3.2 + ph) * 0.014;          // respira (sobe e desce o peito)

  // sombra (encolhe quando pula)
  ctx.globalAlpha = 0.35 * (1 - hop / 90);
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.ellipse(cx, footY + 4, w * 0.32 * (1 - hop / 160), h * 0.045, 0, 0, 7);
  ctx.fill();
  ctx.globalAlpha = 1;

  // aura da armadura (renascimentos): cresce a cada renascimento entre um degrau e o outro
  const ar = opt.armor;
  if (ar && ar.aura && ar.auraLv > 0) {
    const lv = ar.auraLv;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pu = 0.8 + 0.2 * Math.sin(t * 2.4 + ph);
    const R = h * (0.42 + lv * 0.06) * pu;
    const g2 = ctx.createRadialGradient(cx, footY - h * 0.5, R * 0.15, cx, footY - h * 0.5, R);
    g2.addColorStop(0, ar.aura + (lv >= 5 ? 'B0' : '80')); g2.addColorStop(1, ar.aura + '00');
    ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(cx, footY - h * 0.5, R, 0, 7); ctx.fill();
    ctx.fillStyle = ar.aura;
    for (let i = 0; i < Math.min(lv, 6); i++) {
      const a = t * 1.3 + i * (Math.PI * 2 / Math.min(lv, 6));
      ctx.globalAlpha = 0.75;
      ctx.beginPath(); ctx.arc(cx + Math.cos(a) * h * 0.30, footY - h * 0.5 + Math.sin(a) * h * 0.46, 3 + (lv > 4 ? 1.5 : 0), 0, 7); ctx.fill();
    }
    ctx.restore();
  }
  // aura de evolução (níveis 10 / 25 / 50): brilho atrás, pulsando e com faíscas
  const tier = opt.tier || 0;
  if (tier > 0) {
    const ac = opt.aura || '#ffd24a';
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pu = 0.75 + 0.25 * Math.sin(t * (2 + tier) + ph);
    const R = h * (0.42 + tier * 0.08) * (1 + (tier > 1 ? 0.06 * pu : 0));
    const gx = ctx.createRadialGradient(cx, footY - h * 0.5, R * 0.1, cx, footY - h * 0.5, R);
    gx.addColorStop(0, ac + (tier === 1 ? '55' : '77')); gx.addColorStop(1, ac + '00');
    ctx.fillStyle = gx;
    ctx.beginPath(); ctx.arc(cx, footY - h * 0.5, R, 0, 7); ctx.fill();
    if (tier >= 3) {
      ctx.fillStyle = ac;
      for (let i = 0; i < 4; i++) {
        const a = t * 1.6 + i * Math.PI / 2;
        ctx.globalAlpha = 0.8;
        ctx.beginPath(); ctx.arc(cx + Math.cos(a) * h * 0.34, footY - h * 0.5 + Math.sin(a) * h * 0.5, 4, 0, 7); ctx.fill();
      }
    }
    ctx.restore();
  }
  ctx.save();
  ctx.translate(cx + dir * pulse * 26, footY - hop - pulse * 6);   // dá um passo à frente
  ctx.rotate(dir * pulse * 0.07 + (droop ? 0.05 * Math.sin(ph) : 0));
  ctx.scale(1 + pulse * 0.05 - breathe * 0.4 - droop * 0.02, 1 - pulse * 0.04 + breathe - droop * 0.06);
  ctx.drawImage(ar && ar.tint ? armoredSprite(im, w, h, ar, t) : im, -w / 2, -h, w, h);
  if (opt.frozen) {
    ctx.fillStyle = 'rgba(150,225,255,0.38)';
    roundRect(ctx, -w * 0.3, -h * 0.98, w * 0.6, h * 0.98, 18); ctx.fill();
    ctx.strokeStyle = 'rgba(230,250,255,0.85)'; ctx.lineWidth = 3; ctx.stroke();
  }
  ctx.restore();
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
