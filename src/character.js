(function (global) {
  'use strict';

  const ns = (global.G1031 = global.G1031 || {});

  const SPRITE_SOURCES = {
    IDLE: 'assets/characters/aerin-idle.png',
    WALK: 'assets/characters/aerin-walk.png',
    WORK: 'assets/characters/aerin-working.png',
    COOL: 'assets/characters/aerin-cool.png',
    OVERHEAT: 'assets/characters/aerin-overheat.png',
    CELEBRATE: 'assets/characters/aerin-victory.png',
    VICTORY: 'assets/characters/aerin-victory.png',
  };

  function loadSprite(src) {
    if (typeof Image === 'undefined') return null;
    const img = new Image();
    img.src = src;
    return img;
  }

  /**
   * Aerin — animated cartoon fantasy alchemist protagonist.
   * Uses transparent PNG character artwork for all states (IDLE, WALK, WORK, COOL,
   * OVERHEAT, CELEBRATE, VICTORY) with secondary motion (breathing, blinking, stride bob,
   * aura glow) plus clean Canvas fallback for headless Node tests.
   */
  class AerinCharacter {
    constructor() {
      this.x = 335;
      this.y = 382;
      this.targetX = 335;
      this.targetY = 382;
      this.facing = 1;
      this.walkPhase = 0;
      this.idleTime = 0;
      this.workTimer = 0;
      this.coolTimer = 0;
      this.celebrateTimer = 0;
      this.pose = 'IDLE';

      this.sprites = {};
      if (typeof Image !== 'undefined') {
        const cache = {};
        Object.keys(SPRITE_SOURCES).forEach((key) => {
          const path = SPRITE_SOURCES[key];
          if (!cache[path]) cache[path] = loadSprite(path);
          this.sprites[key] = cache[path];
        });
      }
    }

    resetForLevel(state) {
      const target = this.computeTargetPos(state);
      this.x = target.x;
      this.y = target.y;
      this.targetX = target.x;
      this.targetY = target.y;
      this.facing = target.facing;
      this.workTimer = 0;
      this.coolTimer = 0;
      this.celebrateTimer = 0;
      this.pose = 'IDLE';
    }

    triggerWork() {
      this.workTimer = 0.95;
    }

    triggerCool() {
      this.coolTimer = 1.25;
    }

    triggerCelebrate() {
      this.celebrateTimer = 2.0;
    }

    computeTargetPos(state) {
      if (!state || !state.machines || state.machines.length === 0) {
        return { x: 465, y: 452, facing: 1 };
      }
      const m = state.machines[state.selectedMachineIndex] || state.machines[0];
      if (m.x < 120) {
        return { x: m.x + m.width + 38, y: m.y + m.height + 2, facing: -1 };
      }
      return { x: m.x - 44, y: m.y + m.height + 2, facing: 1 };
    }

    update(dt, state) {
      this.idleTime += dt;
      if (this.workTimer > 0) this.workTimer = Math.max(0, this.workTimer - dt);
      if (this.coolTimer > 0) this.coolTimer = Math.max(0, this.coolTimer - dt);
      if (this.celebrateTimer > 0) this.celebrateTimer = Math.max(0, this.celebrateTimer - dt);

      const target = this.computeTargetPos(state);
      this.targetX = target.x;
      this.targetY = target.y;

      const dx = this.targetX - this.x;
      const dy = this.targetY - this.y;
      const dist = Math.hypot(dx, dy);

      if (dist > 3) {
        const speed = 285;
        const step = Math.min(dist, speed * dt);
        this.x += (dx / dist) * step;
        this.y += (dy / dist) * step;
        this.facing = dx >= 0 ? 1 : -1;
        this.walkPhase += dt * 14;
        this.pose = 'WALK';
      } else {
        this.x = this.targetX;
        this.y = this.targetY;
        this.facing = target.facing;
        if (state && (state.gameState === 'LEVEL_COMPLETE' || state.gameState === 'VICTORY')) {
          this.pose = 'VICTORY';
        } else if (this.celebrateTimer > 0) {
          this.pose = 'CELEBRATE';
        } else if (state && state.overheating) {
          this.pose = 'OVERHEAT';
        } else if (this.coolTimer > 0) {
          this.pose = 'COOL';
        } else if (this.workTimer > 0) {
          this.pose = 'WORK';
        } else {
          this.pose = 'IDLE';
        }
      }
    }

    /**
     * Renders Aerin's face portrait centered cleanly inside a circular HUD medallion.
     */
    renderPortrait(ctx, cx, cy, radius, state) {
      const pose =
        state && state.overheating
          ? 'OVERHEAT'
          : this.celebrateTimer > 0
            ? 'CELEBRATE'
            : this.coolTimer > 0
              ? 'COOL'
              : this.workTimer > 0
                ? 'WORK'
                : 'IDLE';

      const img = this.sprites[pose] || this.sprites.IDLE;

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      const bg = ctx.createRadialGradient(cx, cy - radius * 0.25, 2, cx, cy, radius);
      bg.addColorStop(0, pose === 'OVERHEAT' ? '#7f1d1d' : '#1e4066');
      bg.addColorStop(1, '#0b1322');
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.clip();

      if (img && img.complete && img.naturalWidth > 0) {
        // Crop tightly to the upper bust/head region so Aerin's face & goggles fill the medallion cleanly
        const cropSize = Math.min(img.naturalWidth, img.naturalHeight * 0.44);
        const sx = Math.max(0, (img.naturalWidth - cropSize) * 0.5);
        const sy = Math.max(0, img.naturalHeight * 0.02);
        const drawSize = radius * 2.15;
        ctx.drawImage(
          img,
          sx,
          sy,
          cropSize,
          cropSize,
          cx - drawSize * 0.5,
          cy - drawSize * 0.46,
          drawSize,
          drawSize
        );
      } else {
        // Fallback portrait circle for headless tests
        ctx.fillStyle = pose === 'OVERHEAT' ? '#fecaca' : '#ffd8be';
        ctx.beginPath();
        ctx.arc(cx, cy + 2, radius * 0.52, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = pose === 'OVERHEAT' ? '#ef4444' : '#f6c46f';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, radius - 2.5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(92, 225, 230, 0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    render(ctx, xOverride = null, yOverride = null, scale = 1, poseOverride = null, skipShadow = false) {
      const drawX = xOverride !== null ? xOverride : this.x;
      const drawY = yOverride !== null ? yOverride : this.y;
      const pose = poseOverride || this.pose;
      const t = this.idleTime;

      const isJumping = pose === 'VICTORY' || pose === 'CELEBRATE';
      const bob =
        pose === 'WALK'
          ? Math.abs(Math.sin(this.walkPhase)) * -6
          : isJumping
            ? Math.abs(Math.sin(t * 6.5)) * -11
            : Math.sin(t * 2.8) * 2;

      const tilt =
        pose === 'WALK'
          ? Math.sin(this.walkPhase) * 0.04
          : pose === 'OVERHEAT'
            ? Math.sin(t * 22) * 0.045
            : Math.sin(t * 1.9) * 0.015;

      const breatheScaleY = pose === 'IDLE' ? 1 + Math.sin(t * 3.1) * 0.018 : 1;
      const img = this.sprites[pose] || this.sprites.IDLE;
      const baseHeight = 122 * scale;

      ctx.save();
      ctx.translate(drawX, drawY + bob);

      if (!skipShadow) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
        ctx.beginPath();
        ctx.ellipse(0, 3 - bob, 26 * scale, 7 * scale, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Magical aura for COOL / VICTORY / OVERHEAT
      if (pose === 'COOL') {
        const aura = ctx.createRadialGradient(0, -baseHeight * 0.5, 6, 0, -baseHeight * 0.5, 68 * scale);
        aura.addColorStop(0, 'rgba(34, 211, 238, 0.35)');
        aura.addColorStop(1, 'rgba(34, 211, 238, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, -baseHeight * 0.5, 68 * scale, 0, Math.PI * 2);
        ctx.fill();
      } else if (isJumping) {
        const aura = ctx.createRadialGradient(0, -baseHeight * 0.55, 6, 0, -baseHeight * 0.55, 76 * scale);
        aura.addColorStop(0, 'rgba(192, 132, 252, 0.35)');
        aura.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, -baseHeight * 0.55, 76 * scale, 0, Math.PI * 2);
        ctx.fill();
      }

      const flip = poseOverride ? 1 : this.facing;
      ctx.scale(flip, breatheScaleY);
      ctx.rotate(tilt);

      if (img && img.complete && img.naturalWidth > 0) {
        const aspect = img.naturalWidth / img.naturalHeight;
        const drawH = baseHeight;
        const drawW = drawH * aspect;
        ctx.drawImage(img, -drawW * 0.5, -drawH, drawW, drawH);

        // Subtle periodic blink overlay on IDLE pose
        if (pose === 'IDLE' && (t % 4.4) > 4.26) {
          ctx.fillStyle = 'rgba(244, 198, 166, 0.72)';
          ctx.beginPath();
          ctx.ellipse(drawW * 0.04, -drawH * 0.75, drawW * 0.12, drawH * 0.022, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Lightweight fallback silhouette when running in headless Node tests
        ctx.fillStyle = '#1fb6aa';
        ctx.beginPath();
        ctx.arc(0, -45 * scale, 18 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffd8be';
        ctx.beginPath();
        ctx.arc(0, -76 * scale, 14 * scale, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  ns.AerinCharacter = AerinCharacter;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AerinCharacter;
  }
})(typeof window !== 'undefined' ? window : globalThis);
