(function (global) {
  'use strict';

  const ns = (global.G1031 = global.G1031 || {});
  const Collision = ns.Collision || (typeof require === 'function' ? require('./collision.js') : null);

  /**
   * Particle System managing geothermal steam, cooling mist, droplets,
   * eruption sparks, and elixir completion bursts with circle-rect collisions.
   */
  class ParticleSystem {
    constructor() {
      this.particles = [];
      this.maxParticles = 360;
      this.ambientDust = [];
      this.initAmbientDust();
    }

    initAmbientDust() {
      this.ambientDust = [];
      for (let i = 0; i < 34; i++) {
        this.ambientDust.push({
          x: 30 + Math.random() * 900,
          y: 90 + Math.random() * 540,
          vx: (Math.random() - 0.5) * 14,
          vy: -6 - Math.random() * 14,
          radius: 1.5 + Math.random() * 2.5,
          alpha: 0.15 + Math.random() * 0.3,
          hue: Math.random() > 0.5 ? '#5ce1e6' : '#c084fc',
        });
      }
    }

    clear() {
      this.particles = [];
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

    emitGeyserPlume(geyser, erupting) {
      const count = erupting ? 3 : 1;
      for (let i = 0; i < count; i++) {
        this.spawn({
          x: geyser.x + (Math.random() - 0.5) * 18,
          y: geyser.y - 12,
          vx: (Math.random() - 0.5) * (erupting ? 55 : 22),
          vy: erupting ? -145 - Math.random() * 80 : -65 - Math.random() * 35,
          radius: erupting ? 7 + Math.random() * 6 : 5 + Math.random() * 4,
          grow: 12,
          life: erupting ? 0.95 : 0.75,
          color: erupting ? '#fb923c' : '#5ce1e6',
          alpha: erupting ? 0.78 : 0.52,
          kind: erupting ? 'eruption' : 'steam',
        });
      }
    }

    emitVentBurst(x, y) {
      for (let i = 0; i < 16; i++) {
        const angle = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.1;
        const speed = 70 + Math.random() * 110;
        this.spawn({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: 5 + Math.random() * 5,
          grow: 16,
          life: 0.6 + Math.random() * 0.3,
          color: '#bae6fd',
          alpha: 0.85,
          kind: 'vent',
        });
      }
    }

    emitCoolMist(x, y) {
      for (let i = 0; i < 18; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 35 + Math.random() * 75;
        this.spawn({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: 4 + Math.random() * 5,
          grow: 14,
          life: 0.65 + Math.random() * 0.3,
          color: '#38bdf8',
          alpha: 0.8,
          kind: 'cool',
        });
      }
    }

    emitElixirBurst(x, y, pure) {
      const count = pure ? 28 : 16;
      const color = pure ? '#c084fc' : '#f59e0b';
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 45 + Math.random() * 125;
        this.spawn({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 20,
          radius: 3 + Math.random() * 4,
          grow: -1.5,
          gravity: 110,
          life: 0.75 + Math.random() * 0.45,
          color: i % 3 === 0 ? '#f0abfc' : color,
          alpha: 0.95,
          kind: 'spark',
        });
      }
    }

    emitCondenseDroplet(machine) {
      // Spawn inside the right-side glass condenser tube, falling toward the collection flask
      const tubeX = machine.x + machine.width * 0.74 + (Math.random() - 0.5) * 8;
      const tubeY = machine.y + 42;
      this.spawn({
        x: tubeX,
        y: tubeY,
        vx: (Math.random() - 0.5) * 6,
        vy: 55 + Math.random() * 30,
        radius: 3.2,
        grow: 0,
        gravity: 90,
        life: 1.2,
        color: machine.purity >= 78 ? '#c084fc' : '#60a5fa',
        alpha: 0.92,
        kind: 'droplet',
      });
    }

    update(dt, state) {
      // Ambient geothermal motes
      for (let i = 0; i < this.ambientDust.length; i++) {
        const d = this.ambientDust[i];
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.y < 82) {
          d.y = 635;
          d.x = 30 + Math.random() * 900;
        }
        if (d.x < 24) d.x = 930;
        if (d.x > 936) d.x = 30;
      }

      // Emit continuous geyser plumes & active condensation droplets
      if (state && state.gameState === 'PLAYING') {
        const erupting = state.eruptionPhase === 'ERUPTING';
        state.geysers.forEach((g) => {
          if (Math.random() < (erupting ? 0.65 : 0.28)) {
            this.emitGeyserPlume(g, erupting);
          }
        });

        state.machines.forEach((m) => {
          if (!m.routeBlocked && m.steamFlow >= 14 && m.temperature >= 42 && Math.random() < 0.2) {
            this.emitCondenseDroplet(m);
          }
          if (m.overheating && Math.random() < 0.45) {
            this.spawn({
              x: m.x + m.width * 0.36 + (Math.random() - 0.5) * 32,
              y: m.y + m.height * 0.45,
              vx: (Math.random() - 0.5) * 40,
              vy: -55 - Math.random() * 45,
              radius: 3 + Math.random() * 3,
              grow: 3,
              life: 0.55,
              color: '#ef4444',
              alpha: 0.9,
              kind: 'heat',
            });
          }
        });
      }

      // Update active particles + circle-rect collision detection for droplets & flasks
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

        // Droplet collision against collection flask bounds triggers splash & absorption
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
              // Absorbed into elixir flask immediately
              this.particles.splice(i, 1);
              break;
            }
          }
        }
      }
    }

    render(ctx) {
      // Ambient floating geothermal particles
      for (let i = 0; i < this.ambientDust.length; i++) {
        const d = this.ambientDust[i];
        ctx.save();
        ctx.globalAlpha = d.alpha;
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
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  ns.ParticleSystem = ParticleSystem;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = ParticleSystem;
  }
})(typeof window !== 'undefined' ? window : globalThis);
