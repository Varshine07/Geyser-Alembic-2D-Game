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
   * Aerin — the young alchemist protagonist of "Lost Alchemist: Secrets of the Geyser Kingdom".
   * Renders with smooth cartoon outlines, teal-green coat, protective goggles, brown boots & gloves,
   * tool backpack, potion belt, and animations for idle, walking, working, overheating, and celebration.
   */
  class AerinCharacter {
    constructor() {
      this.x = 340;
      this.y = 382;
      this.targetX = 340;
      this.targetY = 382;
      this.facing = 1; // 1 = right, -1 = left
      this.walkPhase = 0;
      this.idleTime = 0;
      this.workTimer = 0;
      this.celebrateTimer = 0;
      this.pose = 'IDLE'; // IDLE | WALK | WORK | OVERHEAT | VICTORY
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
      this.workTimer = 0.85;
    }

    triggerCelebrate() {
      this.celebrateTimer = 1.6;
    }

    computeTargetPos(state) {
      if (!state || !state.machines || state.machines.length === 0) {
        return { x: 340, y: 382, facing: 1 };
      }
      const m = state.machines[state.selectedMachineIndex] || state.machines[0];
      // Stand beside the selected machine in clear space without blocking valves or telemetry chips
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
        const speed = 260;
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
        if (state && (state.gameState === 'LEVEL_COMPLETE' || state.gameState === 'VICTORY' || this.celebrateTimer > 0)) {
          this.pose = 'VICTORY';
        } else if (state && state.overheating) {
          this.pose = 'OVERHEAT';
        } else if (this.workTimer > 0) {
          this.pose = 'WORK';
        } else {
          this.pose = 'IDLE';
        }
      }
    }

    render(ctx, xOverride = null, yOverride = null, scale = 1, poseOverride = null) {
      const drawX = xOverride !== null ? xOverride : this.x;
      const drawY = yOverride !== null ? yOverride : this.y;
      const pose = poseOverride || this.pose;
      const t = this.idleTime;

      const bob =
        pose === 'WALK'
          ? Math.abs(Math.sin(this.walkPhase)) * -5
          : pose === 'VICTORY'
            ? Math.abs(Math.sin(t * 7)) * -10
            : Math.sin(t * 3.2) * 1.8;

      const legSwing = pose === 'WALK' ? Math.sin(this.walkPhase) * 9 : 0;
      const armWave = pose === 'OVERHEAT' ? Math.sin(t * 18) * 10 : 0;

      ctx.save();
      ctx.translate(drawX, drawY + bob);
      ctx.scale(scale * (poseOverride ? 1 : this.facing), scale);

      // Ground shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 4 - bob, 20, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Alchemy tool backpack (behind torso)
      ctx.fillStyle = '#7c4a24';
      ctx.strokeStyle = '#2d180a';
      ctx.lineWidth = 2.4;
      roundRectPath(ctx, -22, -48, 14, 24, 5);
      ctx.fill();
      ctx.stroke();
      // Rolled blueprint / wrench peeking from backpack
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(-19, -54, 8, 7);
      ctx.strokeRect(-19, -54, 8, 7);

      // Brown boots
      ctx.fillStyle = '#6b4226';
      ctx.strokeStyle = '#231409';
      ctx.lineWidth = 2.4;
      // Back leg
      roundRectPath(ctx, -11 - legSwing * 0.5, -16, 10, 18, 4);
      ctx.fill();
      ctx.stroke();
      // Front leg
      roundRectPath(ctx, 1 + legSwing * 0.5, -16, 10, 18, 4);
      ctx.fill();
      ctx.stroke();

      // Teal-green alchemist coat
      ctx.fillStyle = '#14919b';
      ctx.strokeStyle = '#0b3942';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-14, -48);
      ctx.quadraticCurveTo(0, -54, 14, -48);
      ctx.lineTo(19, -12);
      ctx.quadraticCurveTo(0, -8, -19, -12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Coat lapel & brass buttons
      ctx.fillStyle = '#2dd4bf';
      ctx.beginPath();
      ctx.moveTo(-6, -48);
      ctx.lineTo(0, -34);
      ctx.lineTo(6, -48);
      ctx.closePath();
      ctx.fill();

      // Potion belt + glowing mini vials
      ctx.fillStyle = '#5c371d';
      ctx.strokeStyle = '#231409';
      ctx.lineWidth = 2;
      roundRectPath(ctx, -16, -27, 32, 6, 3);
      ctx.fill();
      ctx.stroke();
      // Belt buckle
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-3, -27, 6, 6);
      // Mini purple & cyan potions
      ctx.fillStyle = '#c084fc';
      ctx.beginPath();
      ctx.arc(-9, -20, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(9, -20, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Arms & Brown Gloves
      ctx.strokeStyle = '#0b3942';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      if (pose === 'WORK') {
        // Reaching forward with brass wrench
        ctx.beginPath();
        ctx.moveTo(10, -42);
        ctx.lineTo(26, -34 + Math.sin(t * 18) * 3);
        ctx.stroke();
        ctx.strokeStyle = '#14919b';
        ctx.lineWidth = 5;
        ctx.stroke();
        // Glove
        ctx.fillStyle = '#6b4226';
        ctx.strokeStyle = '#231409';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(27, -34 + Math.sin(t * 18) * 3, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Brass wrench
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(27, -34 + Math.sin(t * 18) * 3);
        ctx.lineTo(35, -42 + Math.sin(t * 18) * 3);
        ctx.stroke();
      } else if (pose === 'VICTORY') {
        // Both arms raised holding glowing elixir
        ctx.beginPath();
        ctx.moveTo(-11, -42);
        ctx.lineTo(-22, -62);
        ctx.moveTo(11, -42);
        ctx.lineTo(22, -62);
        ctx.stroke();
        ctx.strokeStyle = '#14919b';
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
        // Glowing purple elixir held high
        ctx.fillStyle = '#c084fc';
        ctx.strokeStyle = '#f5d0fe';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(22, -71, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (pose === 'OVERHEAT') {
        // Panicked waving arms
        ctx.beginPath();
        ctx.moveTo(-11, -42);
        ctx.lineTo(-23, -55 + armWave);
        ctx.moveTo(11, -42);
        ctx.lineTo(23, -55 - armWave);
        ctx.stroke();
        ctx.strokeStyle = '#14919b';
        ctx.lineWidth = 5;
        ctx.stroke();
      } else {
        // Friendly idle / walk arm swing
        const swing = pose === 'WALK' ? legSwing * 0.7 : Math.sin(t * 2.5) * 2;
        ctx.beginPath();
        ctx.moveTo(11, -42);
        ctx.lineTo(17, -28 + swing);
        ctx.stroke();
        ctx.strokeStyle = '#14919b';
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
      ctx.arc(0, -64, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Cute warm cartoon hair
      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = '#3b1d0f';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, -68, 17.5, Math.PI * 0.95, Math.PI * 2.05);
      ctx.quadraticCurveTo(8, -72, 0, -69);
      ctx.quadraticCurveTo(-8, -72, -17, -66);
      ctx.fill();
      ctx.stroke();

      // Large protective goggles (on forehead in idle/victory, over eyes when working!)
      const gogglesY = pose === 'WORK' ? -67 : -78;
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2.2;
      roundRectPath(ctx, -14, gogglesY, 12, 9, 4);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, 2, gogglesY, 12, 9, 4);
      ctx.fill();
      ctx.stroke();
      // Goggle glint
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.fillRect(-11, gogglesY + 2, 4, 2);
      ctx.fillRect(5, gogglesY + 2, 4, 2);

      // Eyes & expression (blink periodically when idle)
      const blinking = pose === 'IDLE' && (t % 4.2) > 4.05;
      if (pose === 'OVERHEAT') {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(-5, -62, 3.6, 0, Math.PI * 2);
        ctx.arc(6, -62, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(-5, -62, 1.5, 0, Math.PI * 2);
        ctx.arc(6, -62, 1.5, 0, Math.PI * 2);
        ctx.fill();
        // Open O mouth
        ctx.fillStyle = '#7f1d1d';
        ctx.beginPath();
        ctx.ellipse(1, -54, 4, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        // Alert bubble
        ctx.fillStyle = '#ef4444';
        ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('!!', 0, -90);
      } else {
        ctx.fillStyle = '#1e293b';
        if (blinking) {
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-8, -62);
          ctx.lineTo(-3, -62);
          ctx.moveTo(3, -62);
          ctx.lineTo(8, -62);
          ctx.stroke();
        } else if (pose !== 'WORK') {
          ctx.beginPath();
          ctx.arc(-5, -62, 2.3, 0, Math.PI * 2);
          ctx.arc(6, -62, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
        // Friendly smile
        ctx.strokeStyle = '#7c2d12';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(1, -57, 5, 0.15 * Math.PI, 0.85 * Math.PI);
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
