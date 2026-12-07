/**
 * Full-viewport particle burst FX canvas for pack opening, tear sparks,
 * claim fountains & level-up celebrations.
 */

const RARITY_COLORS = {
  N: ['#d6cfbf', '#a39985', '#f3ede0'],
  R: ['#6ea8ff', '#2f62b8', '#d7e8ff'],
  SR: ['#D92B1E', '#ff6a4d', '#ffd2c8'],
  SSR: ['#f1c253', '#ffe89c', '#b77a12'],
  UR: ['#ff8fb8', '#ffe785', '#7be3c8', '#7fb4ff', '#d49eff'],
};

function isReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    Boolean(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  );
}

function drawFourPointStar(ctx, radius) {
  const inner = radius * 0.34;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? radius : inner;
    const a = (i * Math.PI) / 4;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

class FxEngine {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.particles = [];
    this.rings = [];
    this.raf = null;
    this.viewW = typeof window !== 'undefined' ? window.innerWidth : 0;
    this.viewH = typeof window !== 'undefined' ? window.innerHeight : 0;
  }

  attach(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.resize();
    let resizeRaf = 0;
    window.addEventListener(
      'resize',
      () => {
        if (resizeRaf) return;
        resizeRaf = requestAnimationFrame(() => {
          resizeRaf = 0;
          this.resize();
        });
      },
      { passive: true }
    );
  }

  resize() {
    if (!this.canvas) return;
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    const maxDpr = this.viewW <= 640 ? 1.5 : 2;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    this.canvas.width = Math.round(this.viewW * dpr);
    this.canvas.height = Math.round(this.viewH * dpr);
    if (this.ctx) this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  _enforceParticleCap(incomingCount) {
    const maxParticles = this.viewW <= 640 ? 110 : 180;
    const overflow = this.particles.length + incomingCount - maxParticles;
    if (overflow > 0) {
      this.particles.splice(0, Math.min(this.particles.length, overflow));
    }
  }

  _ensureLoop() {
    if (!this.raf && (this.particles.length > 0 || this.rings.length > 0)) {
      this.loop();
    }
  }

  _spawnRing(x, y, color, { maxRadius = 110, speed = 4.6, lineWidth = 4, delay = 0 } = {}) {
    const duration = Math.max(
      18,
      Math.min(42, Math.round((maxRadius - 10) / Math.max(2.5, speed * 0.65)))
    );
    this.rings.push({
      x,
      y,
      color,
      startRadius: 10,
      radius: 10,
      maxRadius,
      frame: 0,
      duration,
      lineWidth,
      alpha: 0.92,
      delay,
    });
  }

  burst(rarity = 'N', originX = window.innerWidth / 2, originY = window.innerHeight * 0.45, options = {}) {
    if (!this.canvas || !this.ctx) return;
    const { countScale = 1, accentColor = null } = options;
    const reduced = isReducedMotion();
    const basePalette = RARITY_COLORS[rarity] || RARITY_COLORS.N;
    const colors = accentColor ? [...basePalette, accentColor] : basePalette;

    const baseCount = { N: 22, R: 42, SR: 68, SSR: 98, UR: 140 }[rarity] || 24;
    const finalCount = Math.max(6, Math.round(baseCount * countScale * (reduced ? 0.25 : 1)));
    this._enforceParticleCap(finalCount);

    const isHigh = rarity === 'SSR' || rarity === 'UR';
    const isMidHigh = rarity === 'SR' || isHigh;

    if (!reduced) {
      if (rarity === 'R' || rarity === 'SR') {
        this._spawnRing(originX, originY, colors[0], {
          maxRadius: rarity === 'SR' ? 140 : 105,
          speed: rarity === 'SR' ? 6.2 : 4.8,
          lineWidth: rarity === 'SR' ? 4.5 : 3.2,
        });
      } else if (isHigh) {
        this._spawnRing(originX, originY, colors[0], {
          maxRadius: rarity === 'UR' ? 185 : 155,
          speed: 6.8,
          lineWidth: 5,
        });
        this._spawnRing(originX, originY, colors[1] || '#ffffff', {
          maxRadius: rarity === 'UR' ? 235 : 195,
          speed: 5.4,
          lineWidth: 3.5,
          delay: 4,
        });
      }
    }

    for (let i = 0; i < finalCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.4 + Math.random() * (isHigh ? 11.5 : isMidHigh ? 8.5 : 6.8);
      let kind = 'rect';
      if (isHigh && i % 4 === 0) {
        kind = 'star';
      } else if (i % 3 === 1) {
        kind = 'foil';
      }

      this.particles.push({
        kind,
        x: originX,
        y: originY,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (isHigh ? 3.0 : 2.2),
        size: kind === 'star' ? 5 + Math.random() * 5 : 3.2 + Math.random() * 5.2,
        color: colors[i % colors.length],
        alpha: 1,
        decay: 0.013 + Math.random() * 0.015,
        rot: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 0.22,
        spin: Math.random() * Math.PI * 2,
        vSpin: 0.14 + Math.random() * 0.18,
        gravity: kind === 'star' ? 0.11 : 0.18,
      });
    }

    this._ensureLoop();
  }

  tearSparks(x1, y1, x2, y2, rarity = 'N', accentColor = null) {
    if (!this.canvas || !this.ctx) return;
    const reduced = isReducedMotion();
    const basePalette = RARITY_COLORS[rarity] || RARITY_COLORS.N;
    const colors = accentColor ? [accentColor, ...basePalette] : basePalette;
    const count = reduced ? 4 : rarity === 'SSR' || rarity === 'UR' ? 22 : 14;
    this._enforceParticleCap(count);

    for (let i = 0; i < count; i++) {
      const t = count <= 1 ? 0.5 : i / (count - 1);
      const px = x1 + (x2 - x1) * t + (Math.random() - 0.5) * 8;
      const py = y1 + (y2 - y1) * t + (Math.random() - 0.5) * 4;
      const dirX = (t - 0.5) * 4.2 + (Math.random() - 0.5) * 2.2;
      const dirY = -1.6 - Math.random() * 3.8;
      const kind = (rarity === 'SSR' || rarity === 'UR') && i % 4 === 0 ? 'star' : 'foil';

      this.particles.push({
        kind,
        x: px,
        y: py,
        vx: dirX,
        vy: dirY,
        size: 3 + Math.random() * 3.8,
        color: colors[i % colors.length],
        alpha: 1,
        decay: 0.025 + Math.random() * 0.02,
        rot: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 0.28,
        spin: Math.random() * Math.PI * 2,
        vSpin: 0.2 + Math.random() * 0.2,
        gravity: 0.14,
      });
    }

    this._ensureLoop();
  }

  claimBurst(
    originX = window.innerWidth / 2,
    originY = window.innerHeight * 0.5,
    { isRare = false, isSpecialty = false, accentColor = null, scale = 1 } = {}
  ) {
    if (!this.canvas || !this.ctx) return;
    const reduced = isReducedMotion();

    let colors;
    if (isRare) {
      colors = ['#f2d27a', '#9a6b16', '#fff2bd', '#D92B1E'];
    } else if (isSpecialty) {
      colors = ['#D92B1E', '#F2B705', '#141414', '#fff5cc'];
    } else {
      colors = [accentColor || '#1B4D9E', '#F2B705', '#141414', '#FBF8F1'];
    }

    const baseCount = isRare ? 34 : isSpecialty ? 28 : 20;
    const count = Math.max(5, Math.round(baseCount * scale * (reduced ? 0.25 : 1)));
    this._enforceParticleCap(count);

    if (!reduced) {
      this._spawnRing(originX, originY, colors[0], {
        maxRadius: (isRare ? 95 : 74) * Math.max(0.65, scale),
        speed: 4.5,
        lineWidth: isRare ? 3.5 : 2.5,
      });
    }

    for (let i = 0; i < count; i++) {
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.45;
      const spd = 2.0 + Math.random() * (isRare ? 6.8 : 5.2);
      const kind = isRare && i % 3 === 0 ? 'star' : i % 2 === 0 ? 'foil' : 'rect';

      this.particles.push({
        kind,
        x: originX,
        y: originY,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.0,
        size: (kind === 'star' ? 4.5 : 3.2) + Math.random() * 3.8,
        color: colors[i % colors.length],
        alpha: 1,
        decay: 0.02 + Math.random() * 0.016,
        rot: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 0.22,
        spin: Math.random() * Math.PI * 2,
        vSpin: 0.16 + Math.random() * 0.18,
        gravity: 0.16,
      });
    }

    this._ensureLoop();
  }

  rarityShowcaseBurst(
    rarity = 'SSR',
    originX = window.innerWidth / 2,
    originY = window.innerHeight * 0.42,
    { secondary = false } = {}
  ) {
    if (!this.canvas || !this.ctx) return;
    const isUr = rarity === 'UR';
    const reduced = isReducedMotion();
    const colors = isUr
      ? ['#ff3fa4', '#ffe600', '#29e3ff', '#b28bff', '#ffffff']
      : ['#f2d27a', '#ffe89c', '#d9a738', '#9a6b16', '#ffffff'];

    if (!reduced) {
      this._spawnRing(originX, originY, colors[0], {
        maxRadius: isUr ? (secondary ? 210 : 270) : 210,
        speed: isUr ? 7.6 : 6.8,
        lineWidth: isUr ? 5.5 : 4.8,
      });
      this._spawnRing(originX, originY, colors[1], {
        maxRadius: isUr ? 320 : 255,
        speed: 5.8,
        lineWidth: 3.6,
        delay: 4,
      });
      if (isUr && !secondary) {
        this._spawnRing(originX, originY, colors[2], {
          maxRadius: 365,
          speed: 5.2,
          lineWidth: 2.8,
          delay: 8,
        });
      }
    }

    const baseCount = isUr ? (secondary ? 52 : 118) : 82;
    const count = Math.max(8, Math.round(baseCount * (reduced ? 0.2 : 1)));
    this._enforceParticleCap(count);

    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const spd = (secondary ? 2.6 : 3.4) + Math.random() * (isUr ? 13.5 : 10.5);
      const kind = i % 3 === 0 ? 'star' : i % 2 === 0 ? 'foil' : 'rect';

      this.particles.push({
        kind,
        x: originX + (Math.random() - 0.5) * 18,
        y: originY + (Math.random() - 0.5) * 14,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (secondary ? 1.5 : 2.6),
        size: kind === 'star' ? 5.5 + Math.random() * 6.5 : 3.8 + Math.random() * 5.6,
        color: colors[i % colors.length],
        alpha: 1,
        decay: kind === 'star' ? 0.011 + Math.random() * 0.01 : 0.013 + Math.random() * 0.012,
        rot: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 0.24,
        spin: Math.random() * Math.PI * 2,
        vSpin: 0.16 + Math.random() * 0.2,
        gravity: kind === 'star' ? 0.075 : 0.13,
      });
    }

    this._ensureLoop();
  }

  loop() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.viewW, this.viewH);

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      if (r.delay > 0) {
        r.delay -= 1;
        continue;
      }
      r.frame += 1;
      if (r.frame >= r.duration) {
        const last = this.rings.length - 1;
        if (i !== last) this.rings[i] = this.rings[last];
        this.rings.pop();
        continue;
      }
      const t = r.frame / r.duration;
      const eased = 1 - Math.pow(1 - t, 3);
      r.radius = r.startRadius + (r.maxRadius - r.startRadius) * eased;
      r.alpha = Math.max(0, 1 - t);

      ctx.save();
      ctx.globalAlpha = r.alpha * 0.85;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = Math.max(1, r.lineWidth * r.alpha);
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity != null ? p.gravity : 0.18;
      p.vx *= 0.985;
      p.rot += p.vRot;
      p.spin = (p.spin || 0) + (p.vSpin || 0);
      p.alpha -= p.decay;

      if (p.alpha <= 0) {
        const last = this.particles.length - 1;
        if (i !== last) this.particles[i] = this.particles[last];
        this.particles.pop();
        continue;
      }

      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;

      if (p.kind === 'star') {
        drawFourPointStar(ctx, p.size * 0.72);
      } else if (p.kind === 'foil') {
        const flip = Math.cos(p.spin);
        ctx.scale(1, Math.abs(flip) < 0.2 ? 0.2 : flip);
        ctx.beginPath();
        ctx.moveTo(-p.size * 0.55, -p.size * 0.35);
        ctx.lineTo(p.size * 0.35, -p.size * 0.35);
        ctx.lineTo(p.size * 0.55, p.size * 0.35);
        ctx.lineTo(-p.size * 0.35, p.size * 0.35);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
      }
      ctx.restore();
    }

    if (this.particles.length > 0 || this.rings.length > 0) {
      this.raf = requestAnimationFrame(() => this.loop());
    } else {
      this.raf = null;
      ctx.clearRect(0, 0, this.viewW, this.viewH);
    }
  }
}

export const fxEngine = new FxEngine();
