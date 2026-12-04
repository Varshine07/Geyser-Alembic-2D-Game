(function (global) {
  'use strict';

  const ns = (global.G1031 = global.G1031 || {});
  const Collision = ns.Collision || (typeof require === 'function' ? require('./collision.js') : null);

  /**
   * Upgraded Particle & VFX System: soft steam clouds, cooling cryo-crystals,
   * bubbling vapor, heat-wave rings, magical elixir sparkles, droplet-flask collisions,
   * and screen light flashes.
   */
  class ParticleSystem {
    constructor() {
      this.particles = [];
      this.maxParticles = 380;
      this.ambientDust = [];
      this.flashAlpha = 0;
      this.flashColor = '#c084fc';
      this.initAmbientDust();
    }

    initAmbientDust() {
      this.ambientDust = [];
      for (let i = 0; i < 42; i++) {
        this.ambientDust.push({
          x: 20 + Math.random() * 1240,
          y: 60 + Math.random() * 600,
          vx: (Math.random() - 0.5) * 16,
          vy: -8 - Math.random() * 16,
          radius: 1.5 + Math.random() * 2.8,
          alpha: 0.16 + Math.random() * 0.36,
          phase: Math.random() * Math.PI * 2,
          hue: i % 3 === 0 ? '#fde047' : i % 2 === 0 ? '#5ce1e6' : '#c084fc',
        });
      }
    }

    clear() {
      this.particles = [];
      this.flashAlpha = 0;
    }

    triggerFlash(color = '#c084fc', alpha = 0.28) {
      this.flashColor = color;
      this.flashAlpha = Math.max(this.flashAlpha, alpha);
    }

    spawn(p) {
      if (this.particles.length >= this.maxParticles) {
        this.particles.shift();
      }
      this.particles.push({
        x: p.x,
        y: p.y,
        vx: p.vx || 0,
        vy: p.vy || -40,
        radius: p.radius || 5,
        grow: p.grow || 0,
        gravity: p.gravity || 0,
        life: p.life || 1.0,
        maxLife: p.life || 1.0,
        color: p.color || '#7dd3fc',
        alpha: p.alpha !== undefined ? p.alpha : 0.75,
        kind: p.kind || 'steam',
      });
    }

    emitGeyserPlume(geyser, erupting, theme = 'emerald') {
      const count = erupting ? 3 : 1;
      const baseCol =
        theme === 'inferno'
          ? '#fb923c'
          : theme === 'eternal'
            ? '#fde047'
            : theme === 'crystal'
              ? '#22d3ee'
              : '#7dd3fc';
      for (let i = 0; i < count; i++) {
        this.spawn({
          x: geyser.x + (Math.random() - 0.5) * 18,
          y: geyser.y - 12,
          vx: (Math.random() - 0.5) * (erupting ? 64 : 24),
          vy: erupting ? -160 - Math.random() * 90 : -72 - Math.random() * 38,
          radius: erupting ? 8 + Math.random() * 7 : 5 + Math.random() * 5,
          grow: erupting ? 18 : 13,
          life: erupting ? 1.05 : 0.85,
          color: erupting ? (i % 2 === 0 ? '#fb923c' : '#fef08a') : baseCol,
          alpha: erupting ? 0.78 : 0.48,
          kind: erupting ? 'eruption' : 'steam',
        });
      }
      if (erupting && Math.random() < 0.45) {
        this.spawn({
          x: geyser.x + (Math.random() - 0.5) * 24,
          y: geyser.y - 16,
          vx: (Math.random() - 0.5) * 45,
          vy: -95 - Math.random() * 40,
          radius: 10,
          grow: 24,
          life: 0.9,
          color: '#475569',
          alpha: 0.42,
          kind: 'smoke',
        });
      }
    }

    emitVentBurst(x, y) {
      for (let i = 0; i < 20; i++) {
        const angle = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.2;
        const speed = 75 + Math.random() * 125;
        this.spawn({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: 6 + Math.random() * 6,
          grow: 18,
          life: 0.65 + Math.random() * 0.35,
          color: i % 3 === 0 ? '#ffffff' : '#bae6fd',
          alpha: 0.85,
          kind: 'vent',
        });
      }
    }

    emitCoolMist(x, y) {
      this.triggerFlash('#38bdf8', 0.14);
      for (let i = 0; i < 22; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 35 + Math.random() * 82;
        this.spawn({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: 4 + Math.random() * 5,
          grow: 15,
          life: 0.7 + Math.random() * 0.35,
          color: i % 3 === 0 ? '#e0f2fe' : '#22d3ee',
          alpha: 0.84,
          kind: i % 4 === 0 ? 'spark' : 'cool',
        });
      }
    }

    emitElixirBurst(x, y, pure) {
      this.triggerFlash(pure ? '#c084fc' : '#f59e0b', pure ? 0.25 : 0.18);
      const count = pure ? 34 : 18;
      const color = pure ? '#c084fc' : '#f59e0b';
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 45 + Math.random() * 140;
        this.spawn({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 24,
          radius: 3.2 + Math.random() * 4.5,
          grow: -1.4,
          gravity: 110,
          life: 0.8 + Math.random() * 0.5,
          color: i % 3 === 0 ? '#fde047' : i % 2 === 0 ? '#f0abfc' : color,
          alpha: 0.96,
          kind: 'spark',
        });
      }
    }

    emitCondenseDroplet(machine) {
      const tubeX = machine.x + machine.width * 0.74 + (Math.random() - 0.5) * 8;
      const tubeY = machine.y + 42;
      this.spawn({
        x: tubeX,
        y: tubeY,
        vx: (Math.random() - 0.5) * 6,
        vy: 58 + Math.random() * 32,
        radius: 3.4,
        grow: 0,
        gravity: 90,
        life: 1.2,
        color: machine.purity >= 78 ? '#d8b4fe' : '#60a5fa',
        alpha: 0.95,
        kind: 'droplet',
      });
    }

    update(dt, state) {
      if (this.flashAlpha > 0) {
        this.flashAlpha = Math.max(0, this.flashAlpha - dt * 0.85);
      }

      for (let i = 0; i < this.ambientDust.length; i++) {
        const d = this.ambientDust[i];
        d.phase += dt * 2.4;
        d.x += (d.vx + Math.sin(d.phase) * 8) * dt;
        d.y += d.vy * dt;
        if (d.y < 55) {
          d.y = 655;
          d.x = 20 + Math.random() * 1240;
        }
        if (d.x < 16) d.x = 1260;
        if (d.x > 1264) d.x = 20;
      }

      if (state && state.gameState === 'PLAYING') {
        const erupting = state.eruptionPhase === 'ERUPTING';
        const theme = (state.levelConfig && state.levelConfig.theme) || 'emerald';
        state.geysers.forEach((g) => {
          if (Math.random() < (erupting ? 0.68 : 0.3)) {
            this.emitGeyserPlume(g, erupting, theme);
          }
        });

        state.machines.forEach((m) => {
          if (!m.routeBlocked && m.steamFlow >= 14 && m.temperature >= 42 && Math.random() < 0.24) {
            this.emitCondenseDroplet(m);
          }
          // Magical sparkles around high-purity active flasks
          if (m.purity >= state.levelConfig.minPurity && m.condensation > 15 && Math.random() < 0.14) {
            this.spawn({
              x: m.x + m.width * 0.74 + (Math.random() - 0.5) * 26,
              y: m.y + m.height * 0.74 + (Math.random() - 0.5) * 22,
              vx: (Math.random() - 0.5) * 14,
              vy: -24 - Math.random() * 20,
              radius: 2.5 + Math.random() * 2,
              grow: -0.6,
              life: 0.75,
              color: '#f0abfc',
              alpha: 0.9,
              kind: 'spark',
            });
          }
          // Heat distortion & warning sparks on overheating rigs
          if (m.overheating && Math.random() < 0.52) {
            this.spawn({
              x: m.x + m.width * 0.36 + (Math.random() - 0.5) * 34,
              y: m.y + m.height * 0.45,
              vx: (Math.random() - 0.5) * 44,
              vy: -60 - Math.random() * 50,
              radius: 3.5 + Math.random() * 3,
              grow: 5,
              life: 0.55,
              color: Math.random() > 0.4 ? '#ef4444' : '#fbbf24',
              alpha: 0.9,
              kind: 'heat',
            });
          }
        });
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.radius = Math.max(0.8, p.radius + p.grow * dt);

        if (p.kind === 'droplet' && state && state.machines) {
          for (let j = 0; j < state.machines.length; j++) {
            const m = state.machines[j];
            const flaskRect = {
              x: m.x + m.width * 0.6,
              y: m.y + m.height * 0.62,
              width: m.width * 0.28,
              height: m.height * 0.28,
            };
            if (Collision.circleIntersectsRect({ x: p.x, y: p.y, radius: p.radius }, flaskRect)) {
              this.particles.splice(i, 1);
              break;
            }
          }
        }
      }
    }

    render(ctx) {
      // Ambient magical motes
      for (let i = 0; i < this.ambientDust.length; i++) {
        const d = this.ambientDust[i];
        ctx.save();
        ctx.globalAlpha = d.alpha * (0.65 + 0.35 * Math.sin(d.phase));
        ctx.fillStyle = d.hue;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Dynamic simulation particles
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const ratio = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = p.alpha * ratio;

        if (p.kind === 'spark') {
          // 4-point glowing star sparkle
          ctx.fillStyle = p.color;
          const r = p.radius;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - r * 1.4);
          ctx.lineTo(p.x + r * 0.45, p.y - r * 0.45);
          ctx.lineTo(p.x + r * 1.4, p.y);
          ctx.lineTo(p.x + r * 0.45, p.y + r * 0.45);
          ctx.lineTo(p.x, p.y + r * 1.4);
          ctx.lineTo(p.x - r * 0.45, p.y + r * 0.45);
          ctx.lineTo(p.x - r * 1.4, p.y);
          ctx.lineTo(p.x - r * 0.45, p.y - r * 0.45);
          ctx.closePath();
          ctx.fill();
        } else {
          // Soft radial puff / droplet
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fill();
          if (p.kind === 'droplet') {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(p.x - p.radius * 0.3, p.y - p.radius * 0.3, p.radius * 0.35, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }

    renderFlash(ctx, width, height) {
      if (this.flashAlpha <= 0.005) return;
      ctx.save();
      ctx.globalAlpha = this.flashAlpha;
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }

  ns.ParticleSystem = ParticleSystem;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = ParticleSystem;
  }
})(typeof window !== 'undefined' ? window : globalThis);
