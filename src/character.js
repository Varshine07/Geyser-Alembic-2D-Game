(function (global) {
  'use strict';

  const ns = (global.G1031 = global.G1031 || {});

  function roundRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, Math.abs(w) * 0.5, Math.abs(h) * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  /**
   * Aerin — the young alchemist heroine of Geyser Alembic.
   * Crafted with layered animated-film cartoon shading: teal-green alchemist coat with gold trim,
   * large brass-rimmed protective goggles, flowing scarf, brown boots & gloves, tool backpack,
   * glowing potion belt, and fluid state-driven poses (IDLE, WALK, WORK, CELEBRATE, OVERHEAT, VICTORY).
   */
  class AerinCharacter {
    constructor() {
      this.x = 340;
      this.y = 382;
      this.targetX = 340;
      this.targetY = 382;
      this.facing = 1;
      this.walkPhase = 0;
      this.idleTime = 0;
      this.workTimer = 0;
      this.celebrateTimer = 0;
      this.pose = 'IDLE';
    }

    resetForLevel(state) {
      const target = this.computeTargetPos(state);
      this.x = target.x;
      this.y = target.y;
      this.targetX = target.x;
      this.targetY = target.y;
      this.facing = target.facing;
      this.workTimer = 0;
      this.celebrateTimer = 0;
      this.pose = 'IDLE';
    }

    triggerWork() {
      this.workTimer = 0.9;
    }

    triggerCelebrate() {
      this.celebrateTimer = 1.85;
    }

    computeTargetPos(state) {
      if (!state || !state.machines || state.machines.length === 0) {
        return { x: 340, y: 382, facing: 1 };
      }
      const m = state.machines[state.selectedMachineIndex] || state.machines[0];
      if (m.x < 85) {
        return { x: m.x + m.width + 26, y: m.y + m.height - 6, facing: -1 };
      }
      return { x: m.x - 28, y: m.y + m.height - 6, facing: 1 };
    }

    update(dt, state) {
      this.idleTime += dt;
      if (this.workTimer > 0) this.workTimer = Math.max(0, this.workTimer - dt);
      if (this.celebrateTimer > 0) this.celebrateTimer = Math.max(0, this.celebrateTimer - dt);

      const target = this.computeTargetPos(state);
      this.targetX = target.x;
      this.targetY = target.y;

      const dx = this.targetX - this.x;
      const dy = this.targetY - this.y;
      const dist = Math.hypot(dx, dy);

      if (dist > 3) {
        const speed = 275;
        const step = Math.min(dist, speed * dt);
        this.x += (dx / dist) * step;
        this.y += (dy / dist) * step;
        this.facing = dx >= 0 ? 1 : -1;
        this.walkPhase += dt * 15;
        this.pose = 'WALK';
      } else {
        this.x = this.targetX;
        this.y = this.targetY;
        this.facing = target.facing;
        if (
          state &&
          (state.gameState === 'LEVEL_COMPLETE' || state.gameState === 'VICTORY')
        ) {
          this.pose = 'VICTORY';
        } else if (this.celebrateTimer > 0) {
          this.pose = 'CELEBRATE';
        } else if (state && state.overheating) {
          this.pose = 'OVERHEAT';
        } else if (this.workTimer > 0) {
          this.pose = 'WORK';
        } else {
          this.pose = 'IDLE';
        }
      }
    }

    /**
     * Draws Aerin's expressive cartoon bust portrait inside a circular HUD medallion.
     */
    renderPortrait(ctx, cx, cy, radius, state) {
      const pose = state && state.overheating
        ? 'OVERHEAT'
        : this.celebrateTimer > 0
          ? 'CELEBRATE'
          : this.workTimer > 0
            ? 'WORK'
            : 'IDLE';

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      const bg = ctx.createRadialGradient(cx, cy - radius * 0.25, 2, cx, cy, radius);
      bg.addColorStop(0, pose === 'OVERHEAT' ? '#7f1d1d' : '#1e3a5f');
      bg.addColorStop(1, '#0b1322');
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.clip();

      // Draw zoomed head/shoulders centered inside portrait
      this.render(ctx, cx, cy + radius * 1.48, radius / 23, pose, true);
      ctx.restore();

      // Ornate gold medallion rim
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = pose === 'OVERHEAT' ? '#ef4444' : '#e7be74';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, radius - 2.5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(92, 225, 230, 0.45)';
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
          ? Math.abs(Math.sin(this.walkPhase)) * -5
          : isJumping
            ? Math.abs(Math.sin(t * 7.2)) * -10
            : Math.sin(t * 3.1) * 1.8;

      const legSwing = pose === 'WALK' ? Math.sin(this.walkPhase) * 9 : 0;
      const armWave = pose === 'OVERHEAT' ? Math.sin(t * 18) * 10 : 0;
      const scarfSway = Math.sin(t * 4.5 + (pose === 'WALK' ? 2 : 0)) * 4;

      ctx.save();
      ctx.translate(drawX, drawY + bob);
      ctx.scale(scale * (poseOverride ? 1 : this.facing), scale);

      if (!skipShadow) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
        ctx.beginPath();
        ctx.ellipse(0, 4 - bob, 22, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Flowing amber-gold alchemist scarf tail behind shoulder
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-10, -48);
      ctx.quadraticCurveTo(-28, -44 + scarfSway, -32, -28 + scarfSway);
      ctx.quadraticCurveTo(-22, -26 + scarfSway, -14, -38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Alchemy tool backpack with brass clasp & glowing scroll
      ctx.fillStyle = '#7c4a24';
      ctx.strokeStyle = '#2d180a';
      ctx.lineWidth = 2.4;
      roundRectPath(ctx, -23, -50, 15, 26, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      roundRectPath(ctx, -20, -57, 8, 8, 2);
      ctx.fill();
      ctx.stroke();

      // Brown boots with cuff highlights
      ctx.fillStyle = '#6b4226';
      ctx.strokeStyle = '#231409';
      ctx.lineWidth = 2.4;
      roundRectPath(ctx, -11 - legSwing * 0.5, -16, 10, 18, 4);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, 1 + legSwing * 0.5, -16, 10, 18, 4);
      ctx.fill();
      ctx.stroke();
      // Boot cuffs
      ctx.fillStyle = '#925e39';
      ctx.fillRect(-11 - legSwing * 0.5, -16, 10, 4);
      ctx.fillRect(1 + legSwing * 0.5, -16, 10, 4);

      // Teal-green alchemist coat with layered shading & gold trim
      const coatGrad = ctx.createLinearGradient(-18, -50, 18, -10);
      coatGrad.addColorStop(0, '#1fb6aa');
      coatGrad.addColorStop(1, '#0f6c74');
      ctx.fillStyle = coatGrad;
      ctx.strokeStyle = '#072f37';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-14, -49);
      ctx.quadraticCurveTo(0, -55, 14, -49);
      ctx.lineTo(20 + Math.sin(t * 3) * 1.2, -11);
      ctx.quadraticCurveTo(0, -7, -20 - Math.sin(t * 3) * 1.2, -11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Gold coat hem accent
      ctx.strokeStyle = '#f6c46f';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-17, -14);
      ctx.quadraticCurveTo(0, -10, 17, -14);
      ctx.stroke();

      // Collar lapel & scarf knot
      ctx.fillStyle = '#5eead4';
      ctx.beginPath();
      ctx.moveTo(-7, -49);
      ctx.lineTo(0, -34);
      ctx.lineTo(7, -49);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.8;
      roundRectPath(ctx, -11, -51, 22, 6, 3);
      ctx.fill();
      ctx.stroke();

      // Potion belt + glowing mini vials
      ctx.fillStyle = '#5c371d';
      ctx.strokeStyle = '#231409';
      ctx.lineWidth = 2;
      roundRectPath(ctx, -17, -27, 34, 6, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-3.5, -27, 7, 6);

      // Glowing belt potions
      ctx.fillStyle = '#c084fc';
      ctx.beginPath();
      ctx.arc(-10, -20, 4.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(10, -20, 4.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Arms & Brown Gloves
      ctx.lineCap = 'round';
      if (pose === 'WORK') {
        const wrenchBob = Math.sin(t * 18) * 3;
        ctx.strokeStyle = '#072f37';
        ctx.lineWidth = 7.5;
        ctx.beginPath();
        ctx.moveTo(10, -42);
        ctx.lineTo(27, -34 + wrenchBob);
        ctx.stroke();
        ctx.strokeStyle = '#1fb6aa';
        ctx.lineWidth = 5;
        ctx.stroke();
        // Glove
        ctx.fillStyle = '#6b4226';
        ctx.strokeStyle = '#231409';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(27, -34 + wrenchBob, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Brass wrench
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(27, -34 + wrenchBob);
        ctx.lineTo(36, -43 + wrenchBob);
        ctx.stroke();
      } else if (isJumping) {
        ctx.strokeStyle = '#072f37';
        ctx.lineWidth = 7.5;
        ctx.beginPath();
        ctx.moveTo(-11, -42);
        ctx.lineTo(-22, -62);
        ctx.moveTo(11, -42);
        ctx.lineTo(22, -62);
        ctx.stroke();
        ctx.strokeStyle = '#1fb6aa';
        ctx.lineWidth = 5;
        ctx.stroke();

        ctx.fillStyle = '#6b4226';
        ctx.strokeStyle = '#231409';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(-22, -62, 4.5, 0, Math.PI * 2);
        ctx.arc(22, -62, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Radiant pure elixir orb held aloft
        const glow = ctx.createRadialGradient(22, -73, 2, 22, -73, 18);
        glow.addColorStop(0, 'rgba(216, 180, 254, 0.9)');
        glow.addColorStop(1, 'rgba(168, 85, 247, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(22, -73, 18, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#c084fc';
        ctx.strokeStyle = '#fae8ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(22, -72, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (pose === 'OVERHEAT') {
        ctx.strokeStyle = '#072f37';
        ctx.lineWidth = 7.5;
        ctx.beginPath();
        ctx.moveTo(-11, -42);
        ctx.lineTo(-23, -55 + armWave);
        ctx.moveTo(11, -42);
        ctx.lineTo(23, -55 - armWave);
        ctx.stroke();
        ctx.strokeStyle = '#1fb6aa';
        ctx.lineWidth = 5;
        ctx.stroke();
      } else {
        const swing = pose === 'WALK' ? legSwing * 0.7 : Math.sin(t * 2.5) * 2;
        ctx.strokeStyle = '#072f37';
        ctx.lineWidth = 7.5;
        ctx.beginPath();
        ctx.moveTo(11, -42);
        ctx.lineTo(17, -28 + swing);
        ctx.stroke();
        ctx.strokeStyle = '#1fb6aa';
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.fillStyle = '#6b4226';
        ctx.strokeStyle = '#231409';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(17, -27 + swing, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Head
      ctx.fillStyle = pose === 'OVERHEAT' ? '#fecaca' : '#ffd8be';
      ctx.strokeStyle = '#3b2110';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, -65, 17.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Rosy cheeks
      if (pose !== 'OVERHEAT') {
        ctx.fillStyle = 'rgba(244, 114, 182, 0.35)';
        ctx.beginPath();
        ctx.ellipse(-9, -59, 3.6, 2.2, 0, 0, Math.PI * 2);
        ctx.ellipse(10, -59, 3.6, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Expressive hair locks & bangs
      ctx.fillStyle = '#8b4513';
      ctx.strokeStyle = '#3b1d0f';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, -69, 18, Math.PI * 0.9, Math.PI * 2.1);
      ctx.quadraticCurveTo(9, -74, 2, -68);
      ctx.quadraticCurveTo(-5, -75, -17.5, -66);
      ctx.fill();
      ctx.stroke();

      // Large brass-rimmed protective goggles (on forehead in idle/celebrate, over eyes when working)
      const gogglesY = pose === 'WORK' ? -68 : -80;
      ctx.fillStyle = '#b45309';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2;
      roundRectPath(ctx, -16, gogglesY - 1, 32, 11, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#38bdf8';
      roundRectPath(ctx, -14, gogglesY, 12, 9, 4);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, 2, gogglesY, 12, 9, 4);
      ctx.fill();
      ctx.stroke();

      // Specular goggle glint
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.fillRect(-11, gogglesY + 2, 5, 2.2);
      ctx.fillRect(5, gogglesY + 2, 5, 2.2);

      // Eyes, eyebrows, & expressions
      const blinking = pose === 'IDLE' && (t % 4.1) > 3.96;
      if (pose === 'OVERHEAT') {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(-5, -63, 3.8, 0, Math.PI * 2);
        ctx.arc(6, -63, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(-5, -63, 1.5, 0, Math.PI * 2);
        ctx.arc(6, -63, 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#7f1d1d';
        ctx.beginPath();
        ctx.ellipse(1, -54, 4.2, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
        // Sweat drop
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(14, -71 + Math.sin(t * 14) * 2, 2.5, 0, Math.PI * 2);
        ctx.fill();
        // Alert mark
        ctx.fillStyle = '#ef4444';
        ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('!!', 0, -93);
      } else {
        ctx.fillStyle = '#1e293b';
        if (blinking) {
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-8, -63);
          ctx.lineTo(-2, -63);
          ctx.moveTo(3, -63);
          ctx.lineTo(9, -63);
          ctx.stroke();
        } else if (pose !== 'WORK') {
          ctx.beginPath();
          ctx.arc(-5, -63, 2.5, 0, Math.PI * 2);
          ctx.arc(6, -63, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(-5.8, -64, 0.9, 0, Math.PI * 2);
          ctx.arc(5.2, -64, 0.9, 0, Math.PI * 2);
          ctx.fill();
        }
        // Smile
        ctx.strokeStyle = '#7c2d12';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(1, -58, isJumping ? 6 : 4.8, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  ns.AerinCharacter = AerinCharacter;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AerinCharacter;
  }
})(typeof window !== 'undefined' ? window : globalThis);
