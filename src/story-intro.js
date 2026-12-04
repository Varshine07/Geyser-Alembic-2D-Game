(function (global) {
  'use strict';

  const ns = (global.G1031 = global.G1031 || {});
  const Collision = ns.Collision || (typeof require === 'function' ? require('./collision.js') : null);
  const HUD = ns.HUD || (typeof require === 'function' ? require('./hud.js') : null);
  const clamp = Collision ? Collision.clamp : (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  const CROSSFADE_SEC = 0.78;
  const TOTAL_SCENES = 5;

  const SCENES = [
    {
      id: 1,
      roman: 'I',
      title: 'THE GOLDEN AGE',
      duration: 10.0,
      narration:
        'Long before our time, beyond the forgotten mountains, stood a kingdom powered by an extraordinary source of magic… The Eternal Geyser.',
    },
    {
      id: 2,
      roman: 'II',
      title: 'THE GREAT CATASTROPHE',
      duration: 9.5,
      narration:
        'But one fateful day, the balance was broken. The ancient machines lost control… and the power that once protected the kingdom became its greatest danger.',
    },
    {
      id: 3,
      roman: 'III',
      title: 'THE FORGOTTEN KINGDOM',
      duration: 9.5,
      narration:
        'The five regions fell into silence. Their machines stopped. Their magic disappeared. And the once-great kingdom was lost to time.',
    },
    {
      id: 4,
      roman: 'IV',
      title: "AERIN'S DISCOVERY",
      duration: 10.5,
      narration:
        'Until one day, a young alchemist named Aerin discovered an ancient secret… a forgotten way to awaken the machines and restore the lost magic.',
    },
    {
      id: 5,
      roman: 'V',
      title: 'THE JOURNEY BEGINS',
      duration: 11.0,
      narration:
        'Five regions. Five forgotten machines. One final source of power. The kingdom awaits its revival… and the journey begins.',
    },
  ];

  const REGION_NAMES = ['Emerald Springs', 'Crystal Caverns', 'Inferno Basin', 'Alchemy Works', 'Eternal Geyser'];

  class StoryIntro {
    constructor() {
      this.sceneIndex = 0;
      this.sceneTime = 0;
      this.globalTime = 0;
      this.finished = false;
      this.transitionAlpha = 0.9;
      this._firedCues = {};
      this._lastFootstepBeat = -1;
    }

    reset(audio) {
      if (audio && typeof audio.stopCinematicAudio === 'function') {
        audio.stopCinematicAudio();
      }
      this.sceneIndex = 0;
      this.sceneTime = 0;
      this.globalTime = 0;
      this.finished = false;
      this.transitionAlpha = 0.9;
      this._firedCues = {};
      this._lastFootstepBeat = -1;
    }

    getCurrentScene() {
      return SCENES[this.sceneIndex] || SCENES[0];
    }

    advanceScene(audio) {
      if (audio && typeof audio.stopCinematicAudio === 'function') {
        audio.stopCinematicAudio();
      }
      if (this.sceneIndex < TOTAL_SCENES - 1) {
        this.sceneIndex += 1;
        this.sceneTime = 0;
        this.transitionAlpha = 0.85;
        this._firedCues = {};
        this._lastFootstepBeat = -1;
        if (audio && typeof audio.playClick === 'function') {
          audio.playClick();
        }
        return false;
      }
      this.finished = true;
      return true;
    }

    _cueOnce(key, fn) {
      if (this._firedCues[key]) return;
      this._firedCues[key] = true;
      fn();
    }

    _triggerSceneAudio(audio) {
      if (!audio || !audio.unlocked) return;
      const t = this.sceneTime;
      const s = this.sceneIndex;

      if (s === 0) {
        if (t >= 0.4 && typeof audio.playCinematicMagicSpark === 'function') {
          this._cueOnce('s1_spark', () => audio.playCinematicMagicSpark());
        }
        if (t >= 1.8 && typeof audio.playCinematicWater === 'function') {
          this._cueOnce('s1_water', () => audio.playCinematicWater(4.6));
        }
        if (t >= 2.2 && typeof audio.playCinematicWind === 'function') {
          this._cueOnce('s1_wind', () => audio.playCinematicWind(4.4, 520));
        }
      } else if (s === 1) {
        if (t >= 0.5 && typeof audio.playCinematicMachinery === 'function') {
          this._cueOnce('s2_gear1', () => audio.playCinematicMachinery(false));
        }
        if (t >= 2.4 && typeof audio.playCinematicMachinery === 'function') {
          this._cueOnce('s2_gear2', () => audio.playCinematicMachinery(true));
        }
        if (t >= 3.3 && typeof audio.playValve === 'function') {
          this._cueOnce('s2_steam', () => audio.playValve());
        }
        if (t >= 4.8 && typeof audio.playEruption === 'function') {
          this._cueOnce('s2_erupt', () => audio.playEruption());
        }
      } else if (s === 2) {
        if (t >= 0.9 && typeof audio.playCinematicWind === 'function') {
          this._cueOnce('s3_wind', () => audio.playCinematicWind(5.2, 310));
        }
      } else if (s === 3) {
        if (t >= 0.3 && t < 3.4 && typeof audio.playCinematicFootstep === 'function') {
          const stepBeat = Math.floor(t / 0.62);
          if (stepBeat !== this._lastFootstepBeat) {
            this._lastFootstepBeat = stepBeat;
            audio.playCinematicFootstep();
          }
        }
        if (t >= 3.8 && typeof audio.playCinematicJournalOpen === 'function') {
          this._cueOnce('s4_journal', () => audio.playCinematicJournalOpen());
        }
        if (t >= 5.2 && typeof audio.playCinematicMagicSpark === 'function') {
          this._cueOnce('s4_magic', () => audio.playCinematicMagicSpark());
        }
      } else if (s === 4) {
        if (t >= 0.6 && typeof audio.playCinematicWind === 'function') {
          this._cueOnce('s5_wind', () => audio.playCinematicWind(4.5, 440));
        }
        if (t >= 4.2 && typeof audio.playCinematicMagicSpark === 'function') {
          this._cueOnce('s5_beacon', () => audio.playCinematicMagicSpark());
        }
      }
    }

    update(dt, audio) {
      if (this.finished) return true;
      this.sceneTime += dt;
      this.globalTime += dt;
      if (this.transitionAlpha > 0) {
        this.transitionAlpha = Math.max(0, this.transitionAlpha - dt * 1.35);
      }

      this._triggerSceneAudio(audio);

      const dur = this.getCurrentScene().duration;
      if (this.sceneTime >= dur) {
        return this.advanceScene(audio);
      }
      return false;
    }

    getHitboxes() {
      return [
        { id: 'story_skip', action: 'SKIP_STORY_INTRO', x: 1106, y: 22, width: 150, height: 42 },
        { id: 'story_next', action: 'ADVANCE_STORY_SCENE', x: 1116, y: 644, width: 140, height: 42 },
      ];
    }

    _drawCloud(ctx, x, y, scale, alpha) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.fillStyle = `rgba(255, 250, 232, ${alpha})`;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.arc(32, -10, 36, 0, Math.PI * 2);
      ctx.arc(70, -2, 26, 0, Math.PI * 2);
      ctx.arc(36, 12, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawSunShaft(ctx, x1, x2, x3, x4, alpha) {
      ctx.save();
      const g = ctx.createLinearGradient(x1, 0, x3, 660);
      g.addColorStop(0, `rgba(254, 240, 138, ${alpha})`);
      g.addColorStop(0.65, `rgba(253, 224, 71, ${alpha * 0.42})`);
      g.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x1, 0);
      ctx.lineTo(x2, 0);
      ctx.lineTo(x3, 680);
      ctx.lineTo(x4, 680);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    _drawAnimatedWaterfall(ctx, x, y, w, h, t, alpha = 0.72) {
      ctx.save();
      const g = ctx.createLinearGradient(x, y, x, y + h);
      g.addColorStop(0, `rgba(186, 230, 253, ${alpha})`);
      g.addColorStop(0.5, `rgba(56, 189, 248, ${alpha * 0.85})`);
      g.addColorStop(1, `rgba(224, 242, 254, ${alpha * 0.94})`);
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);

      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.78})`;
      ctx.lineWidth = 2;
      for (let s = 0; s < 5; s++) {
        const sx = x + ((s + 0.5) / 5) * w;
        const offset = (t * 105 + s * 37) % 44;
        for (let py = y - 30 + offset; py < y + h - 8; py += 44) {
          ctx.beginPath();
          ctx.moveTo(sx, Math.max(y, py));
          ctx.lineTo(sx, Math.min(y + h, py + 22));
          ctx.stroke();
        }
      }

      for (let m = 0; m < 4; m++) {
        const mx = x + (m / 3) * w + Math.sin(t * 2.5 + m) * 6;
        const my = y + h + Math.cos(t * 2.1 + m) * 3;
        ctx.fillStyle = `rgba(224, 242, 254, ${0.42 * alpha})`;
        ctx.beginPath();
        ctx.arc(mx, my, 12 + Math.sin(t * 3 + m) * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawGlowingRiver(ctx, yBase, t, alpha = 0.75) {
      ctx.save();
      const rg = ctx.createLinearGradient(0, yBase - 20, 1280, yBase + 60);
      rg.addColorStop(0, `rgba(56, 189, 248, ${alpha * 0.55})`);
      rg.addColorStop(0.5, `rgba(253, 224, 71, ${alpha * 0.7})`);
      rg.addColorStop(1, `rgba(45, 212, 191, ${alpha * 0.65})`);
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(-40, yBase + 22);
      ctx.quadraticCurveTo(360, yBase - 14, 720, yBase + 16);
      ctx.quadraticCurveTo(1040, yBase + 42, 1320, yBase + 6);
      ctx.lineTo(1320, yBase + 54);
      ctx.quadraticCurveTo(1000, yBase + 82, 660, yBase + 56);
      ctx.quadraticCurveTo(300, yBase + 24, -40, yBase + 62);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = `rgba(255, 251, 235, ${alpha * 0.6})`;
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const rx = ((t * 90 + i * 230) % 1360) - 40;
        const ry = yBase + 18 + Math.sin(rx * 0.008) * 14;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + 46, ry + 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawAlchemyTower(ctx, x, baseY, scale, t, ruined = false) {
      ctx.save();
      ctx.translate(x, baseY);
      ctx.scale(scale, scale);

      ctx.fillStyle = ruined ? '#1e293b' : '#3b2f4a';
      ctx.strokeStyle = ruined ? '#475569' : '#e6b655';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-32, 0);
      ctx.lineTo(-24, -145);
      if (ruined) {
        ctx.lineTo(-6, -120);
        ctx.lineTo(12, -138);
      } else {
        ctx.lineTo(0, -195);
      }
      ctx.lineTo(24, -145);
      ctx.lineTo(32, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (!ruined) {
        const orb = ctx.createRadialGradient(0, -195, 2, 0, -195, 32);
        orb.addColorStop(0, 'rgba(254, 249, 195, 0.95)');
        orb.addColorStop(0.5, 'rgba(250, 204, 21, 0.45)');
        orb.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = orb;
        ctx.beginPath();
        ctx.arc(0, -195, 32, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(0, -195, 6 + Math.sin(t * 4) * 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawGeyserPlume(ctx, cx, baseY, height, t, warm = true) {
      ctx.save();
      const g = ctx.createLinearGradient(cx, baseY - height, cx, baseY);
      if (warm) {
        g.addColorStop(0, 'rgba(254, 249, 195, 0)');
        g.addColorStop(0.42, 'rgba(253, 224, 71, 0.48)');
        g.addColorStop(0.85, 'rgba(245, 158, 11, 0.78)');
        g.addColorStop(1, 'rgba(56, 189, 248, 0.85)');
      } else {
        g.addColorStop(0, 'rgba(239, 68, 68, 0)');
        g.addColorStop(0.45, 'rgba(249, 115, 22, 0.62)');
        g.addColorStop(1, 'rgba(254, 202, 202, 0.9)');
      }
      ctx.fillStyle = g;
      const sway = Math.sin(t * 4.2) * 9;
      ctx.beginPath();
      ctx.moveTo(cx - 16, baseY);
      ctx.quadraticCurveTo(cx - 34 + sway, baseY - height * 0.55, cx - 44 + sway, baseY - height);
      ctx.lineTo(cx + 44 + sway, baseY - height);
      ctx.quadraticCurveTo(cx + 34 + sway, baseY - height * 0.55, cx + 16, baseY);
      ctx.closePath();
      ctx.fill();

      for (let i = 0; i < 10; i++) {
        const p = (t * 0.85 + i * 0.11) % 1;
        const px = cx + Math.sin(t * 5 + i * 2) * (10 + p * 22);
        const py = baseY - p * height;
        ctx.fillStyle = warm ? `rgba(254, 240, 138, ${1 - p})` : `rgba(254, 215, 170, ${1 - p})`;
        ctx.beginPath();
        ctx.arc(px, py, 2.8 * (1 - p * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawCentralAlembicRig(ctx, cx, cy, scale, t, options = {}) {
      const { broken = false, glowHeat = 0, gearAngle = 0, crackLevel = 0 } = options;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);

      // Glowing copper pipes feeding the rig
      ctx.strokeStyle = broken ? '#475569' : glowHeat > 0.25 ? '#fb923c' : '#d97706';
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(-110, 42);
      ctx.lineTo(-56, 42);
      ctx.lineTo(-56, -24);
      ctx.moveTo(110, 42);
      ctx.lineTo(56, 42);
      ctx.lineTo(56, -24);
      ctx.stroke();

      if (glowHeat > 0.35 && !broken) {
        ctx.strokeStyle = `rgba(254, 240, 138, ${glowHeat * 0.78})`;
        ctx.lineWidth = 5;
        ctx.stroke();
      }

      // Base chassis
      ctx.fillStyle = broken ? '#1e293b' : '#78350f';
      ctx.strokeStyle = broken ? '#475569' : '#f59e0b';
      ctx.lineWidth = 3;
      if (HUD) HUD.roundRect(ctx, -74, 16, 148, 42, 9);
      else ctx.rect(-74, 16, 148, 42);
      ctx.fill();
      ctx.stroke();

      // Interlocking brass gears
      [-40, 0, 40].forEach((gx, idx) => {
        ctx.save();
        ctx.translate(gx, 38);
        ctx.rotate(broken ? 0.28 : idx % 2 === 0 ? gearAngle : -gearAngle * 1.15);
        ctx.fillStyle = broken ? '#334155' : '#b45309';
        ctx.strokeStyle = broken ? '#64748b' : '#fde68a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 11, Math.sin(a) * 11);
          ctx.lineTo(Math.cos(a) * 18, Math.sin(a) * 18);
          ctx.stroke();
        }
        ctx.restore();
      });

      // Glass core dome
      if (broken) {
        ctx.save();
        ctx.rotate(-0.14);
        ctx.strokeStyle = '#64748b';
        ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, -28, 42, 0.2 * Math.PI, 1.55 * Math.PI);
        ctx.lineTo(-8, -36);
        ctx.lineTo(14, -18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else {
        const halo = ctx.createRadialGradient(0, -28, 8, 0, -28, 66);
        halo.addColorStop(0, glowHeat > 0.35 ? 'rgba(251, 146, 60, 0.85)' : 'rgba(56, 189, 248, 0.68)');
        halo.addColorStop(0.55, glowHeat > 0.35 ? 'rgba(220, 38, 38, 0.45)' : 'rgba(250, 204, 21, 0.3)');
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, -28, 66, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = glowHeat > 0.35 ? 'rgba(185, 28, 28, 0.62)' : 'rgba(14, 116, 144, 0.56)';
        ctx.strokeStyle = glowHeat > 0.35 ? '#fecaca' : '#e0f2fe';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, -28, 42, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const coreR = 17 + Math.sin(t * (3.5 + glowHeat * 14)) * (2 + glowHeat * 5);
        ctx.fillStyle = glowHeat > 0.35 ? '#fb923c' : '#fde047';
        ctx.beginPath();
        ctx.arc(0, -28, coreR, 0, Math.PI * 2);
        ctx.fill();

        if (crackLevel > 0.05) {
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(-24, -48);
          ctx.lineTo(-4, -26);
          ctx.lineTo(14, -34);
          ctx.lineTo(28, -10);
          ctx.stroke();
          if (crackLevel > 0.45) {
            ctx.beginPath();
            ctx.moveTo(16, -56);
            ctx.lineTo(2, -32);
            ctx.lineTo(-18, -10);
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    }

    _drawForegroundSilhouette(ctx, leftH, rightH, parallaxShift, color = '#06101e') {
      ctx.save();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-60 + parallaxShift, 720);
      ctx.lineTo(-60 + parallaxShift, 720 - leftH);
      ctx.quadraticCurveTo(120 + parallaxShift, 720 - leftH * 0.72, 260 + parallaxShift, 720);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(1340 + parallaxShift, 720);
      ctx.lineTo(1340 + parallaxShift, 720 - rightH);
      ctx.quadraticCurveTo(1140 + parallaxShift, 720 - rightH * 0.74, 980 + parallaxShift, 720);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    _renderScene1GoldenAge(ctx, engine, t, dur) {
      const p = clamp(t / dur, 0, 1);

      // Phase 1: Black screen -> tiny golden spark -> world reveal
      if (t < 1.2) {
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, 1280, 720);
        const sparkFade = clamp((t - 0.25) / 0.95, 0, 1);
        if (sparkFade > 0) {
          const rad = 6 + sparkFade * 42;
          const sp = ctx.createRadialGradient(640, 360, 1, 640, 360, rad);
          sp.addColorStop(0, `rgba(255, 251, 235, ${sparkFade})`);
          sp.addColorStop(0.45, `rgba(253, 224, 71, ${sparkFade * 0.7})`);
          sp.addColorStop(1, 'rgba(253, 224, 71, 0)');
          ctx.fillStyle = sp;
          ctx.beginPath();
          ctx.arc(640, 360, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        return;
      }

      const worldReveal = clamp((t - 1.2) / 1.8, 0, 1);
      const aerialP = clamp((t - 1.2) / (dur - 1.2), 0, 1);
      const camZoom = 1.15 - aerialP * 0.1;
      const camX = -56 + aerialP * 92;
      const camY = -18 + aerialP * 24;

      ctx.save();
      ctx.globalAlpha = worldReveal;
      ctx.translate(640 + camX, 360 + camY);
      ctx.scale(camZoom, camZoom);
      ctx.translate(-640, -360);

      // Layer 1: Background Kingdom & Drifting Golden Clouds
      engine.drawThemeBackdrop(ctx, 'citadel', camX * 0.22, 0.02);
      this._drawCloud(ctx, 130 + aerialP * 75, 118, 1.25, 0.3);
      this._drawCloud(ctx, 790 - aerialP * 40, 96, 1.0, 0.24);
      this._drawSunShaft(ctx, 210, 340, 560, 360, 0.14);
      this._drawSunShaft(ctx, 760, 900, 1120, 920, 0.16);

      // Layer 2: Midground Waterfalls, Towers, Glowing River & Central Eternal Geyser
      this._drawAnimatedWaterfall(ctx, 185, 290, 48, 255, this.globalTime, 0.78);
      this._drawAnimatedWaterfall(ctx, 1045, 275, 52, 265, this.globalTime + 1.2, 0.78);
      this._drawGlowingRiver(ctx, 515, this.globalTime, 0.75);
      this._drawAlchemyTower(ctx, 355, 505, 0.85, this.globalTime, false);
      this._drawAlchemyTower(ctx, 915, 495, 0.92, this.globalTime + 0.8, false);

      // Central Eternal Geyser monument
      this._drawGeyserPlume(ctx, 640, 510, 320, this.globalTime, true);
      this._drawCentralAlembicRig(ctx, 480, 525, 0.78, this.globalTime, { gearAngle: this.globalTime * 1.1 });
      this._drawCentralAlembicRig(ctx, 800, 525, 0.78, this.globalTime, { gearAngle: this.globalTime * 1.1 });

      // Layer 3: Foreground silhouette framing & golden sparks
      this._drawForegroundSilhouette(ctx, 175, 195, camX * 0.45, '#091526');
      for (let i = 0; i < 26; i++) {
        const sp = (this.globalTime * 0.28 + i * 0.08) % 1;
        const sx = 80 + ((i * 53) % 1120) + Math.sin(sp * 6 + i) * 18;
        const sy = 640 - sp * 560;
        ctx.fillStyle = i % 3 === 0 ? `rgba(125, 211, 252, ${0.85 * (1 - sp)})` : `rgba(254, 240, 138, ${0.9 * (1 - sp)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (t < 2.2) {
        const bloomAlpha = clamp(1 - (t - 1.2) / 1.0, 0, 1) * 0.75;
        ctx.fillStyle = `rgba(254, 243, 199, ${bloomAlpha})`;
        ctx.fillRect(0, 0, 1280, 720);
      }
      void p;
    }

    _renderScene2Catastrophe(ctx, engine, t, dur) {
      const p = clamp(t / dur, 0, 1);
      const build = clamp(p / 0.5, 0, 1);
      const erupt = clamp((p - 0.5) / 0.5, 0, 1);
      const quakeAmp = (build > 0.6 ? (build - 0.6) * 8 : 0) + (erupt > 0 ? (1 - erupt * 0.35) * 14 : 0);
      const qx = Math.sin(this.globalTime * 52) * quakeAmp;
      const qy = Math.cos(this.globalTime * 44) * quakeAmp * 0.75;
      const camZoom = 1.02 + p * 0.22;

      ctx.save();
      ctx.translate(640 + qx, 360 + qy);
      ctx.scale(camZoom, camZoom);
      ctx.translate(-640, -360);

      engine.drawThemeBackdrop(ctx, 'inferno', qx * 0.7, 0.26);

      const storm = ctx.createRadialGradient(640, 390, 60, 640, 390, 740);
      storm.addColorStop(0, `rgba(249, 115, 22, ${0.18 + build * 0.3 + erupt * 0.25})`);
      storm.addColorStop(1, 'rgba(24, 6, 8, 0.74)');
      ctx.fillStyle = storm;
      ctx.fillRect(0, 0, 1280, 720);

      // Erupting side geysers + billowing smoke clouds
      if (build > 0.45) {
        this._drawGeyserPlume(ctx, 210, 610, 220 + build * 150 + erupt * 140, this.globalTime * 1.9, false);
        this._drawGeyserPlume(ctx, 1070, 610, 220 + build * 150 + erupt * 140, this.globalTime * 1.9 + 0.7, false);
      }

      // Escaping high-pressure steam jets from machine vents
      for (let j = 0; j < 6; j++) {
        const sp = (this.globalTime * (1.2 + build * 1.8) + j * 0.19) % 1;
        const side = j % 2 === 0 ? -1 : 1;
        const sx = 640 + side * (72 + sp * 145);
        const sy = 370 - sp * 110;
        ctx.fillStyle = `rgba(254, 215, 170, ${(1 - sp) * (0.35 + build * 0.45)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 10 + sp * 26, 0, Math.PI * 2);
        ctx.fill();
      }

      // Accelerating gears, glowing hot pipes, cracking central alchemy machine
      const gearAngle = t * (1.5 + build * build * 11.0);
      this._drawCentralAlembicRig(ctx, 640, 420, 1.88, this.globalTime, {
        broken: false,
        glowHeat: clamp(0.2 + build * 0.8, 0, 1),
        gearAngle,
        crackLevel: build,
      });

      // Oversized brass pressure gauge rising past redline
      ctx.save();
      ctx.translate(835, 330);
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const needleAng = -2.2 + build * 2.95 + Math.sin(this.globalTime * 40) * 0.14;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(needleAng) * 28, Math.sin(needleAng) * 28);
      ctx.stroke();
      ctx.restore();

      // Dramatic eruption energy shockwave rings & hot debris sparks
      if (erupt > 0) {
        [0, 0.25].forEach((delay) => {
          const rp = clamp((erupt - delay) * 1.35, 0, 1);
          if (rp > 0 && rp < 1) {
            ctx.strokeStyle = `rgba(254, 240, 138, ${(1 - rp) * 0.9})`;
            ctx.lineWidth = 7 * (1 - rp);
            ctx.beginPath();
            ctx.arc(640, 380, 40 + rp * 540, 0, Math.PI * 2);
            ctx.stroke();
          }
        });

        for (let i = 0; i < 32; i++) {
          const ep = (erupt * 1.4 + i * 0.05) % 1;
          const ang = (i / 32) * Math.PI * 2;
          const ex = 640 + Math.cos(ang) * ep * 560;
          const ey = 380 + Math.sin(ang) * ep * 360;
          ctx.fillStyle = i % 2 === 0 ? `rgba(254, 215, 170, ${1 - ep})` : `rgba(239, 68, 68, ${1 - ep})`;
          ctx.beginPath();
          ctx.arc(ex, ey, 3.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // Explosive white-amber flash fading into smoke toward scene end
      if (erupt > 0 && erupt < 0.35) {
        const flash = clamp(1 - erupt / 0.35, 0, 1) * 0.72;
        ctx.fillStyle = `rgba(255, 247, 214, ${flash})`;
        ctx.fillRect(0, 0, 1280, 720);
      }
    }

    _renderScene3Forgotten(ctx, engine, t, dur) {
      const p = clamp(t / dur, 0, 1);
      const camX = -70 + p * 140;
      const camZoom = 1.07 - p * 0.04;

      ctx.save();
      ctx.translate(640 + camX * 0.5, 360);
      ctx.scale(camZoom, camZoom);
      ctx.translate(-640, -360);

      // Layer 1: Dark desolate twilight sky & smoke clearing
      engine.drawThemeBackdrop(ctx, 'works', camX * 0.25, 0.62);
      const gloom = ctx.createLinearGradient(0, 0, 0, 720);
      gloom.addColorStop(0, 'rgba(10, 16, 28, 0.72)');
      gloom.addColorStop(0.55, 'rgba(15, 23, 42, 0.55)');
      gloom.addColorStop(1, 'rgba(2, 6, 14, 0.92)');
      ctx.fillStyle = gloom;
      ctx.fillRect(-100, 0, 1480, 720);

      // Layer 2: Ruined towers, broken machinery, overgrown pipes, 5 silent regions
      this._drawAlchemyTower(ctx, 210, 520, 0.95, this.globalTime, true);
      this._drawAlchemyTower(ctx, 1080, 515, 0.88, this.globalTime, true);

      this._drawCentralAlembicRig(ctx, 430, 495, 1.05, this.globalTime, { broken: true });
      this._drawCentralAlembicRig(ctx, 855, 500, 0.95, this.globalTime, { broken: true });

      // Overgrown mossy vine strands draped across broken copper pipes
      ctx.strokeStyle = '#365314';
      ctx.lineWidth = 3;
      [390, 465, 815, 895].forEach((vx, idx) => {
        ctx.beginPath();
        ctx.moveTo(vx, 435);
        ctx.quadraticCurveTo(vx + (idx % 2 === 0 ? 18 : -16), 495, vx + 6, 565);
        ctx.stroke();
      });

      // 5 inactive region basins & extinguished vent wisps along the horizon path
      for (let i = 0; i < 5; i++) {
        const vx = 180 + i * 230;
        const vy = 562;
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(vx, vy, 48, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Pale dying smoke wisp
        for (let w = 0; w < 3; w++) {
          const wp = (this.globalTime * 0.18 + w * 0.33 + i * 0.14) % 1;
          ctx.fillStyle = `rgba(148, 163, 184, ${0.18 * (1 - wp)})`;
          ctx.beginPath();
          ctx.arc(vx + Math.sin(wp * 4 + w) * 12, vy - 10 - wp * 85, 8 + wp * 12, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
        ctx.font = 'bold 12px "Georgia", serif';
        ctx.textAlign = 'center';
        ctx.fillText(REGION_NAMES[i], vx, vy + 28);
      }

      // Layer 3: Foreground ruins & drifting ash particles
      this._drawForegroundSilhouette(ctx, 165, 155, -camX * 0.45, '#030712');
      for (let i = 0; i < 24; i++) {
        const ap = (this.globalTime * 0.22 + i * 0.09) % 1;
        const ax = 60 + ((i * 57) % 1160) + Math.sin(ap * 5 + i) * 20;
        const ay = 30 + ap * 550;
        ctx.fillStyle = `rgba(203, 213, 225, ${0.38 * (1 - ap)})`;
        ctx.beginPath();
        ctx.arc(ax, ay, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Residual smoke clearing from Scene 2 explosion at very start of Scene 3
      if (t < 1.5) {
        const smokeFade = clamp(1 - t / 1.5, 0, 1) * 0.62;
        ctx.fillStyle = `rgba(203, 213, 225, ${smokeFade})`;
        ctx.fillRect(0, 0, 1280, 720);
      }
    }

    _renderScene4Discovery(ctx, engine, t, dur) {
      const walkT = clamp(t / 3.5, 0, 1);
      const openT = clamp((t - 3.5) / 3.0, 0, 1);
      const closeUpT = clamp((t - 6.6) / (dur - 6.6), 0, 1);

      // Smooth camera transition from library wide shot -> journal -> close-up of Aerin's curious expression
      const camZoom = 1.0 + closeUpT * 0.72;
      const camFocusX = 640 - closeUpT * 175;
      const camFocusY = 360 - closeUpT * 28;

      ctx.save();
      ctx.translate(640, 360);
      ctx.scale(camZoom, camZoom);
      ctx.translate(-camFocusX, -camFocusY);

      // Ancient library vaulted interior
      engine.drawThemeBackdrop(ctx, 'crystal', -8, 0.56);
      const libShade = ctx.createLinearGradient(0, 0, 0, 720);
      libShade.addColorStop(0, 'rgba(8, 15, 30, 0.78)');
      libShade.addColorStop(1, 'rgba(6, 10, 20, 0.92)');
      ctx.fillStyle = libShade;
      ctx.fillRect(0, 0, 1280, 720);

      // Ancient library arches & dusty moonbeam shafts
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      [140, 320, 960, 1140].forEach((bx) => {
        ctx.fillRect(bx - 52, 85, 104, 495);
        ctx.strokeStyle = 'rgba(71, 85, 105, 0.45)';
        ctx.lineWidth = 2;
        for (let row = 0; row < 5; row++) {
          ctx.beginPath();
          ctx.moveTo(bx - 42, 145 + row * 72);
          ctx.lineTo(bx + 42, 145 + row * 72);
          ctx.stroke();
        }
      });
      this._drawSunShaft(ctx, 510, 620, 820, 640, 0.08);

      // Carved ancient pedestal + alchemy journal
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2.4;
      if (HUD) HUD.roundRect(ctx, 645, 440, 184, 148, 10);
      else ctx.rect(645, 440, 184, 148);
      ctx.fill();
      ctx.stroke();

      // Journal closed until openT > 0, then opens revealing glowing golden runes & 5-region map
      ctx.save();
      ctx.translate(737, 428);
      ctx.fillStyle = '#78350f';
      if (openT <= 0.02) {
        if (HUD) HUD.roundRect(ctx, -36, -14, 72, 18, 4);
        else ctx.rect(-36, -14, 72, 18);
        ctx.fill();
      } else {
        const wing = 26 + openT * 38;
        if (HUD) HUD.roundRect(ctx, -wing - 6, -12, wing * 2 + 12, 22, 4);
        else ctx.rect(-wing - 6, -12, wing * 2 + 12, 22);
        ctx.fill();
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        ctx.moveTo(-wing, -10);
        ctx.quadraticCurveTo(-wing * 0.45, -26 * openT, 0, -10);
        ctx.quadraticCurveTo(wing * 0.45, -26 * openT, wing, -10);
        ctx.lineTo(wing, 4);
        ctx.quadraticCurveTo(wing * 0.45, -8 * openT, 0, 4);
        ctx.quadraticCurveTo(-wing * 0.45, -8 * openT, -wing, 4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Floating golden map & alchemy symbols emerging from open journal
      if (openT > 0.1) {
        const mapAlpha = clamp((openT - 0.1) / 0.75, 0, 1);
        ctx.save();
        ctx.translate(737, 305 - mapAlpha * 14);
        ctx.globalAlpha = mapAlpha;
        const jHalo = ctx.createRadialGradient(0, 0, 8, 0, 0, 145);
        jHalo.addColorStop(0, 'rgba(254, 240, 138, 0.56)');
        jHalo.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = jHalo;
        ctx.beginPath();
        ctx.arc(0, 0, 145, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 78, 0, Math.PI * 2);
        ctx.stroke();

        ctx.rotate(this.globalTime * 0.42);
        const colors = ['#34d399', '#22d3ee', '#fb923c', '#fbbf24', '#e879f9'];
        for (let i = 0; i < 5; i++) {
          const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
          const rx = Math.cos(a) * 58;
          const ry = Math.sin(a) * 58;
          ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(rx, ry);
          ctx.stroke();

          ctx.fillStyle = colors[i];
          ctx.beginPath();
          ctx.arc(rx, ry, 9 + Math.sin(this.globalTime * 4 + i) * 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Aerin entering carrying a glowing brass lantern (exact game character preserved)
      const aerinX = 180 + walkT * 285;
      const aerinPose = walkT < 0.96 ? 'WALK' : openT < 0.85 ? 'WORK' : 'IDLE';
      if (engine.aerin) {
        const prevFacing = engine.aerin.facing;
        const prevWalkPhase = engine.aerin.walkPhase;
        engine.aerin.facing = 1;
        engine.aerin.walkPhase = this.globalTime * 11;
        engine.aerin.render(ctx, aerinX, 588, 2.38, aerinPose);
        engine.aerin.facing = prevFacing;
        engine.aerin.walkPhase = prevWalkPhase;
      }

      // Brass lantern glowing softly near Aerin's right hand (fades cleanly during close-up focus)
      const lanternX = aerinX + 66;
      const lanternY = 446 + Math.sin(this.globalTime * 6) * 2;
      const lg = ctx.createRadialGradient(lanternX, lanternY, 4, lanternX, lanternY, 170);
      lg.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
      lg.addColorStop(0.5, 'rgba(245, 158, 11, 0.22)');
      lg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(lanternX, lanternY, 170, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 2;
      if (HUD) HUD.roundRect(ctx, lanternX - 7, lanternY - 10, 14, 20, 4);
      else ctx.rect(lanternX - 7, lanternY - 10, 14, 20);
      ctx.fill();
      ctx.stroke();

      // Swirling dusty library fireflies illuminated by lantern & journal
      for (let i = 0; i < 18; i++) {
        const a = this.globalTime * 0.85 + i * 0.7;
        const fx = 340 + ((i * 43) % 600) + Math.sin(a) * 18;
        const fy = 210 + ((i * 37) % 340) + Math.cos(a * 1.2) * 14;
        ctx.fillStyle = `rgba(253, 224, 71, ${0.42 + 0.35 * Math.sin(a * 2)})`;
        ctx.beginPath();
        ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _renderScene5JourneyBegins(ctx, engine, t, dur, Screens) {
      const p = clamp(t / dur, 0, 1);
      // Sweeping camera from close beside/behind Aerin rising up to reveal vast fantasy kingdom
      const craneP = clamp(p / 0.65, 0, 1);
      const camZoom = 1.26 - craneP * 0.24;
      const camX = -85 + craneP * 85;
      const camY = 58 - craneP * 58;

      ctx.save();
      ctx.translate(640 + camX, 360 + camY);
      ctx.scale(camZoom, camZoom);
      ctx.translate(-640, -360);

      // Huge fantasy horizon world backdrop
      engine.drawThemeBackdrop(ctx, 'citadel', craneP * 14, 0.14);

      // Golden dawn glow behind horizon spires
      const dawn = ctx.createRadialGradient(840, 260, 20, 840, 260, 520);
      dawn.addColorStop(0, `rgba(254, 240, 138, ${0.24 + p * 0.28})`);
      dawn.addColorStop(0.55, 'rgba(56, 189, 248, 0.12)');
      dawn.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = dawn;
      ctx.fillRect(0, 0, 1280, 720);

      // Distant geyser lighting up as first sign of returning magic (t >= 3.8s)
      const geyserIgnite = clamp((t - 3.8) / 2.2, 0, 1);
      if (geyserIgnite > 0) {
        this._drawGeyserPlume(ctx, 945, 472, 110 + geyserIgnite * 190, this.globalTime, true);
      }

      // Magical particles soaring across the valley toward the horizon
      if (t >= 4.4) {
        const streamAlpha = clamp((t - 4.4) / 1.4, 0, 1);
        for (let i = 0; i < 26; i++) {
          const mp = (this.globalTime * 0.36 + i * 0.08) % 1;
          const mx = 290 + mp * 820;
          const my = 470 - Math.sin(mp * Math.PI) * 190 + Math.sin(mp * 9 + i) * 14;
          ctx.fillStyle =
            i % 3 === 0
              ? `rgba(103, 232, 249, ${streamAlpha * (1 - mp * 0.4)})`
              : `rgba(254, 240, 138, ${streamAlpha * (1 - mp * 0.35)})`;
          ctx.beginPath();
          ctx.arc(mx, my, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Foreground cliff overlook + Aerin standing looking out toward the horizon
      ctx.fillStyle = '#091525';
      ctx.beginPath();
      ctx.moveTo(-80, 720);
      ctx.lineTo(-80, 520);
      ctx.quadraticCurveTo(180, 495, 395, 588);
      ctx.lineTo(445, 720);
      ctx.closePath();
      ctx.fill();

      if (engine.aerin) {
        const prevFacing = engine.aerin.facing;
        engine.aerin.facing = 1;
        engine.aerin.render(ctx, 245, 582, 2.38, 'IDLE');
        engine.aerin.facing = prevFacing;
      }
      ctx.restore();

      // Fade into GEYSER ALEMBIC title + subtitle THE LOST ALCHEMIST
      if (t >= 6.8 && Screens && typeof Screens.drawTitleLogo === 'function') {
        const titleAlpha = clamp((t - 6.8) / 1.8, 0, 1);
        ctx.save();
        ctx.globalAlpha = titleAlpha;
        Screens.drawTitleLogo(ctx, 795, 165, 1.06);
        ctx.textAlign = 'center';
        ctx.font = 'bold 24px "Georgia", "Palatino Linotype", serif';
        ctx.strokeStyle = 'rgba(10, 18, 32, 0.9)';
        ctx.lineWidth = 4;
        if (typeof ctx.strokeText === 'function') {
          ctx.strokeText('THE LOST ALCHEMIST', 795, 328);
        }
        ctx.fillStyle = '#fde68a';
        ctx.fillText('THE LOST ALCHEMIST', 795, 328);
        ctx.restore();
      }
    }

    render(ctx, engine, Screens) {
      const sc = this.getCurrentScene();
      const t = this.sceneTime;
      const dur = sc.duration;

      ctx.save();
      ctx.fillStyle = '#030711';
      ctx.fillRect(0, 0, 1280, 720);

      if (this.sceneIndex === 0) {
        this._renderScene1GoldenAge(ctx, engine, t, dur);
      } else if (this.sceneIndex === 1) {
        this._renderScene2Catastrophe(ctx, engine, t, dur);
      } else if (this.sceneIndex === 2) {
        this._renderScene3Forgotten(ctx, engine, t, dur);
      } else if (this.sceneIndex === 3) {
        this._renderScene4Discovery(ctx, engine, t, dur);
      } else {
        this._renderScene5JourneyBegins(ctx, engine, t, dur, Screens);
      }

      // Film letterbox bars & soft radial vignette
      ctx.fillStyle = 'rgba(2, 5, 12, 0.92)';
      ctx.fillRect(0, 0, 1280, 48);
      ctx.fillRect(0, 672, 1280, 48);

      const vig = ctx.createLinearGradient(0, 48, 0, 672);
      vig.addColorStop(0, 'rgba(3, 8, 18, 0.35)');
      vig.addColorStop(0.2, 'rgba(3, 8, 18, 0)');
      vig.addColorStop(0.75, 'rgba(3, 8, 18, 0)');
      vig.addColorStop(1, 'rgba(3, 8, 18, 0.52)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 48, 1280, 624);

      // Top-left Scene Banner
      if (HUD) HUD.roundRect(ctx, 24, 14, 520, 46, 12);
      else ctx.rect(24, 14, 520, 46);
      ctx.fillStyle = 'rgba(6, 15, 30, 0.86)';
      ctx.fill();
      ctx.strokeStyle = '#e6b655';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 12px Consolas, monospace';
      ctx.fillText("THE LOST KINGDOM'S MEMORY", 42, 32);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 16px "Georgia", "Palatino Linotype", serif';
      ctx.fillText(`Scene ${sc.roman}: ${sc.title}`, 42, 51, 485);

      // Progress pips
      for (let i = 0; i < TOTAL_SCENES; i++) {
        const px = 918 + i * 32;
        const py = 37;
        ctx.fillStyle =
          i === this.sceneIndex ? '#fde047' : i < this.sceneIndex ? '#38bdf8' : 'rgba(148, 163, 184, 0.35)';
        ctx.beginPath();
        ctx.arc(px, py, i === this.sceneIndex ? 7 : 5, 0, Math.PI * 2);
        ctx.fill();
        if (i === this.sceneIndex) {
          ctx.strokeStyle = '#fffbeb';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
      }

      // Synchronized Narration Subtitle Card (fallback-complete without voice files)
      const subFade = clamp(t / 0.55, 0, 1);
      ctx.save();
      ctx.globalAlpha = subFade;
      if (HUD) HUD.roundRect(ctx, 160, 578, 940, 108, 14);
      else ctx.rect(160, 578, 940, 108);
      ctx.fillStyle = 'rgba(5, 12, 24, 0.9)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(230, 182, 85, 0.78)';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#fffbeb';
      ctx.font = 'bold 18px "Georgia", "Palatino Linotype", serif';
      if (typeof engine.drawWrappedText === 'function') {
        engine.drawWrappedText(ctx, sc.narration, 630, 614, 895, 28, 3);
      } else {
        ctx.fillText(sc.narration, 630, 628, 895);
      }
      ctx.restore();

      // Film crossfade transitions at scene boundaries
      let veil = this.transitionAlpha;
      if (t < CROSSFADE_SEC) {
        veil = Math.max(veil, 1 - t / CROSSFADE_SEC);
      } else if (t > dur - CROSSFADE_SEC) {
        veil = Math.max(veil, (t - (dur - CROSSFADE_SEC)) / CROSSFADE_SEC);
      }
      if (veil > 0.01) {
        ctx.fillStyle = `rgba(3, 7, 16, ${clamp(veil, 0, 0.94)})`;
        ctx.fillRect(0, 0, 1280, 720);
      }

      // Skip Intro & Next / Continue controls
      if (Screens && typeof Screens.drawOrnateButton === 'function') {
        Screens.drawOrnateButton(ctx, engine, 1106, 22, 150, 42, 'Skip Intro', 'navy');
        const nextLabel = this.sceneIndex === TOTAL_SCENES - 1 ? 'Continue  >' : 'Next  >';
        Screens.drawOrnateButton(ctx, engine, 1116, 644, 140, 42, nextLabel, 'gold');
      }

      ctx.restore();
    }
  }

  StoryIntro.SCENES = SCENES;
  StoryIntro.TOTAL_SCENES = TOTAL_SCENES;

  ns.StoryIntro = StoryIntro;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { StoryIntro, SCENES, TOTAL_SCENES };
  }
})(typeof window !== 'undefined' ? window : globalThis);
