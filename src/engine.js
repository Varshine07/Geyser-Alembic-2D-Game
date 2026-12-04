(function (global) {
  'use strict';

  const ns = (global.G1031 = global.G1031 || {});
  const Collision = ns.Collision || (typeof require === 'function' ? require('./collision.js') : null);
  const Levels = ns.Levels || (typeof require === 'function' ? require('./levels.js') : null);
  const Physics = ns.Physics || (typeof require === 'function' ? require('./physics.js') : null);
  const HUD = ns.HUD || (typeof require === 'function' ? require('./hud.js') : null);
  const AerinCharacter = ns.AerinCharacter || (typeof require === 'function' ? require('./character.js') : null);

  const LOGICAL_WIDTH = 1280;
  const LOGICAL_HEIGHT = 720;
  const clamp = Collision.clamp;

  const WORLD_MAP_NODES = [
    { id: 1, x: 185, y: 445, accent: '#10b981', landmark: 'springs' },
    { id: 2, x: 410, y: 270, accent: '#22d3ee', landmark: 'crystals' },
    { id: 3, x: 640, y: 440, accent: '#f97316', landmark: 'volcano' },
    { id: 4, x: 870, y: 265, accent: '#d97706', landmark: 'gears' },
    { id: 5, x: 1085, y: 415, accent: '#facc15', landmark: 'citadel' },
  ];

  /**
   * Computes clickable UI hitboxes for Menu, World Map, How to Play, Settings,
   * Pause, Level Complete, Game Over, and Victory screens.
   * @param {object} state
   * @param {number} unlockedLevel
   * @returns {Array<object>}
   */
  function getScreenHitboxes(state, unlockedLevel) {
    const gs = state.gameState;
    const boxes = [];

    if (gs === Physics.GAME_STATES.MENU) {
      boxes.push({ id: 'menu_play', action: 'START_CAMPAIGN', x: 470, y: 368, width: 340, height: 54 });
      boxes.push({ id: 'menu_levels', action: 'OPEN_LEVEL_SELECT', x: 470, y: 434, width: 340, height: 48 });
      boxes.push({ id: 'menu_instructions', action: 'OPEN_INSTRUCTIONS', x: 470, y: 494, width: 164, height: 44 });
      boxes.push({ id: 'menu_settings', action: 'OPEN_SETTINGS', x: 646, y: 494, width: 164, height: 44 });
    } else if (gs === Physics.GAME_STATES.INSTRUCTIONS) {
      boxes.push({ id: 'inst_play', action: 'START_CAMPAIGN', x: 440, y: 582, width: 190, height: 46 });
      boxes.push({ id: 'inst_back', action: 'OPEN_MENU', x: 650, y: 582, width: 190, height: 46 });
    } else if (gs === Physics.GAME_STATES.SETTINGS) {
      boxes.push({ id: 'set_sfx', action: 'TOGGLE_MUTE', x: 450, y: 255, width: 380, height: 54 });
      boxes.push({ id: 'set_music', action: 'TOGGLE_MUSIC', x: 450, y: 325, width: 380, height: 54 });
      boxes.push({ id: 'set_shake', action: 'TOGGLE_SHAKE', x: 450, y: 395, width: 380, height: 54 });
      boxes.push({ id: 'set_back', action: 'OPEN_MENU', x: 520, y: 486, width: 240, height: 48 });
    } else if (gs === Physics.GAME_STATES.LEVEL_SELECT) {
      for (let i = 0; i < WORLD_MAP_NODES.length; i++) {
        const node = WORLD_MAP_NODES[i];
        if (node.id <= unlockedLevel) {
          boxes.push({
            id: `lvl_card_${node.id}`,
            action: 'START_LEVEL',
            payload: node.id,
            x: node.x - 80,
            y: node.y - 68,
            width: 160,
            height: 146,
          });
        }
      }
      boxes.push({ id: 'lvl_back', action: 'OPEN_MENU', x: 540, y: 634, width: 200, height: 44 });
    } else if (gs === Physics.GAME_STATES.PAUSED) {
      boxes.push({ id: 'pause_resume', action: 'RESUME', x: 480, y: 265, width: 320, height: 52 });
      boxes.push({ id: 'pause_restart', action: 'RESTART', x: 480, y: 332, width: 320, height: 52 });
      boxes.push({ id: 'pause_levels', action: 'OPEN_LEVEL_SELECT', x: 480, y: 399, width: 320, height: 52 });
      boxes.push({ id: 'pause_menu', action: 'OPEN_MENU', x: 480, y: 466, width: 320, height: 52 });
    } else if (gs === Physics.GAME_STATES.LEVEL_COMPLETE) {
      boxes.push({ id: 'complete_next', action: 'NEXT_LEVEL', x: 470, y: 416, width: 340, height: 54 });
      boxes.push({ id: 'complete_replay', action: 'RESTART', x: 470, y: 482, width: 162, height: 46 });
      boxes.push({ id: 'complete_levels', action: 'OPEN_LEVEL_SELECT', x: 648, y: 482, width: 162, height: 46 });
    } else if (gs === Physics.GAME_STATES.GAME_OVER) {
      boxes.push({ id: 'over_retry', action: 'RESTART', x: 470, y: 392, width: 340, height: 54 });
      boxes.push({ id: 'over_levels', action: 'OPEN_LEVEL_SELECT', x: 470, y: 460, width: 162, height: 46 });
      boxes.push({ id: 'over_menu', action: 'OPEN_MENU', x: 648, y: 460, width: 162, height: 46 });
    } else if (gs === Physics.GAME_STATES.VICTORY) {
      boxes.push({ id: 'victory_again', action: 'START_LEVEL', payload: 1, x: 470, y: 432, width: 340, height: 54 });
      boxes.push({ id: 'victory_levels', action: 'OPEN_LEVEL_SELECT', x: 470, y: 498, width: 162, height: 46 });
      boxes.push({ id: 'victory_menu', action: 'OPEN_MENU', x: 648, y: 498, width: 162, height: 46 });
    }
    return boxes;
  }

  class GameEngine {
    constructor(canvas, stateRef, particleSystem, audioEngine) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.stateRef = stateRef;
      this.particles = particleSystem;
      this.audio = audioEngine;
      this.aerin = AerinCharacter ? new AerinCharacter() : null;
      this.rafId = null;
      this.lastTimestamp = 0;
      this.visualTime = 0;
      this.introTimer = 0;
      this.introDuration = 2.1;
      this.transitionAlpha = 0;
      this.shakeTime = 0;
      this.shakeEnabled = true;
      this.pointerX = 640;
      this.pointerY = 360;
      this.heldFlowDir = 0;
      this.flowRepeatAccum = 0;
    }

    isIntroPlaying() {
      const state = this.stateRef && this.stateRef.state;
      return Boolean(state && state.gameState === Physics.GAME_STATES.MENU && this.introTimer < this.introDuration);
    }

    skipIntro() {
      this.introTimer = this.introDuration;
    }

    triggerTransition() {
      this.transitionAlpha = 0.55;
    }

    start() {
      if (this.rafId !== null) return;
      this.lastTimestamp = performance.now();
      const tick = (now) => {
        const rawDt = (now - this.lastTimestamp) / 1000;
        this.lastTimestamp = now;
        const dt = Math.min(Math.max(rawDt, 0), 0.05);
        this.update(dt);
        this.render();
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    stop() {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    update(dt) {
      const state = this.stateRef.state;
      if (!state) return;

      this.visualTime += dt;
      if (state.gameState === Physics.GAME_STATES.MENU && this.introTimer < this.introDuration) {
        this.introTimer = Math.min(this.introDuration, this.introTimer + dt);
      }
      if (this.transitionAlpha > 0) {
        this.transitionAlpha = Math.max(0, this.transitionAlpha - dt * 1.8);
      }

      if (this.audio && typeof this.audio.updateAmbientMusic === 'function') {
        this.audio.updateAmbientMusic(dt, state.gameState);
      }

      if (state.gameState === Physics.GAME_STATES.PLAYING) {
        if (this.heldFlowDir !== 0) {
          this.flowRepeatAccum += dt;
          if (this.flowRepeatAccum >= 0.09) {
            this.flowRepeatAccum = 0;
            Physics.adjustSteamFlow(state, this.heldFlowDir * 3);
          }
        } else {
          this.flowRepeatAccum = 0;
        }

        Physics.stepPhysics(state, dt);
        this.handleSimulationEvents(state);
      }

      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - dt);
      }

      if (this.particles) {
        this.particles.update(dt, state);
      }

      if (this.aerin) {
        this.aerin.update(dt, state);
      }
    }

    handleSimulationEvents(state) {
      if (!state.events || state.events.length === 0) return;
      for (let i = 0; i < state.events.length; i++) {
        const ev = state.events[i];
        switch (ev.type) {
          case 'vent':
            this.particles.emitVentBurst(ev.x, ev.y);
            this.audio.playVent();
            if (this.aerin) this.aerin.triggerWork();
            break;
          case 'cool':
            this.particles.emitCoolMist(ev.x, ev.y);
            this.audio.playCool();
            if (this.aerin) this.aerin.triggerWork();
            break;
          case 'valve_adjust':
          case 'route_switch':
            this.audio.playValve();
            if (this.aerin) this.aerin.triggerWork();
            break;
          case 'elixir_pure':
            this.particles.emitElixirBurst(ev.x, ev.y, true);
            this.audio.playElixirPure();
            if (this.aerin) this.aerin.triggerCelebrate();
            break;
          case 'elixir_impure':
            this.particles.emitElixirBurst(ev.x, ev.y, false);
            this.audio.playImpure();
            break;
          case 'overheat_warning':
            this.audio.playOverheatWarning();
            break;
          case 'eruption_start':
            if (this.shakeEnabled) this.shakeTime = 0.6;
            this.particles.triggerFlash('#f97316', 0.22);
            this.audio.playEruption();
            break;
          case 'eruption_warning':
            this.audio.playOverheatWarning();
            break;
          case 'level_complete':
          case 'game_victory':
            this.stateRef.unlockedLevel = Math.max(this.stateRef.unlockedLevel, state.unlockedLevel || 1);
            try {
              if (typeof localStorage !== 'undefined') {
                localStorage.setItem(
                  'g1031_geyser_alembic_progress_v1',
                  JSON.stringify({ unlockedLevel: this.stateRef.unlockedLevel })
                );
              }
            } catch (_) {}
            this.particles.triggerFlash('#fde047', 0.26);
            this.audio.playLevelComplete();
            if (this.aerin) this.aerin.triggerCelebrate();
            break;
          case 'flask_shatter':
            if (this.shakeEnabled) this.shakeTime = 0.75;
            this.particles.triggerFlash('#ef4444', 0.35);
            this.particles.emitElixirBurst(ev.x, ev.y, false);
            this.audio.playGameOver();
            break;
          default:
            break;
        }
      }
      if (state.overheating && state.gameState === Physics.GAME_STATES.PLAYING) {
        this.audio.playOverheatWarning();
      }
    }

    render() {
      const ctx = this.ctx;
      const state = this.stateRef.state;
      ctx.save();

      if (this.shakeEnabled && this.shakeTime > 0 && state.gameState === Physics.GAME_STATES.PLAYING) {
        const intensity = 6 * (this.shakeTime / 0.7);
        const ox = (Math.random() - 0.5) * 2 * intensity;
        const oy = (Math.random() - 0.5) * 2 * intensity;
        ctx.translate(ox, oy);
      }

      this.renderBackground(ctx, state);

      if (
        state.gameState === Physics.GAME_STATES.PLAYING ||
        state.gameState === Physics.GAME_STATES.PAUSED ||
        state.gameState === Physics.GAME_STATES.LEVEL_COMPLETE ||
        state.gameState === Physics.GAME_STATES.GAME_OVER
      ) {
        this.renderPlayfield(ctx, state);
        if (this.particles) {
          this.particles.render(ctx);
        }
        HUD.renderHUD(ctx, state, this.audio, this.aerin);
      } else if (this.particles) {
        this.particles.render(ctx);
      }

      if (state.gameState !== Physics.GAME_STATES.PLAYING) {
        this.renderOverlayScreen(ctx, state);
      }

      if (this.particles) {
        this.particles.renderFlash(ctx, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      }

      // Smooth fade transition between screens
      if (this.transitionAlpha > 0.01) {
        ctx.fillStyle = `rgba(6, 12, 22, ${this.transitionAlpha})`;
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      }

      ctx.restore();
    }

    drawCloud(ctx, x, y, scale, alpha = 0.35) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.arc(28, -8, 32, 0, Math.PI * 2);
      ctx.arc(60, 0, 24, 0, Math.PI * 2);
      ctx.arc(30, 10, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    renderBackground(ctx, state) {
      const isMenuBg =
        state &&
        (state.gameState === Physics.GAME_STATES.MENU ||
          state.gameState === Physics.GAME_STATES.INSTRUCTIONS ||
          state.gameState === Physics.GAME_STATES.SETTINGS);
      const theme = isMenuBg
        ? 'kingdom'
        : (state && state.levelConfig && state.levelConfig.theme) || 'emerald';
      const time = this.visualTime;
      const px = ((this.pointerX - 640) / 640) * 14;

      const palettes = {
        kingdom: ['#133c68', '#2c7da0', '#0f4c5c'],
        emerald: ['#1a659e', '#52b788', '#0b4f3a'],
        crystal: ['#100b36', '#164e63', '#0a2e38'],
        inferno: ['#1d0707', '#6b1d12', '#330e08'],
        works: ['#23113a', '#1b263b', '#0f3f3c'],
        eternal: ['#151242', '#4c1d95', '#172554'],
      };
      const [c0, c1, c2] = palettes[theme] || palettes.emerald;

      const grad = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
      grad.addColorStop(0, c0);
      grad.addColorStop(0.55, c1);
      grad.addColorStop(1, c2);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      if (theme === 'kingdom') {
        // Full-screen enchanted kingdom backdrop for Main Menu & Cinematic Opening
        const sunGlow = ctx.createRadialGradient(250, 150, 15, 250, 150, 260);
        sunGlow.addColorStop(0, 'rgba(254, 240, 138, 0.45)');
        sunGlow.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = sunGlow;
        ctx.beginPath();
        ctx.arc(250, 150, 260, 0, Math.PI * 2);
        ctx.fill();

        // Drifting fantasy clouds
        this.drawCloud(ctx, ((time * 16 + 100) % 1460) - 120 + px * 0.4, 120, 1.1, 0.28);
        this.drawCloud(ctx, ((time * 11 + 650) % 1460) - 120 + px * 0.4, 175, 0.85, 0.22);
        this.drawCloud(ctx, ((time * 14 + 1050) % 1460) - 120 + px * 0.4, 96, 0.95, 0.25);

        // Distant crystal spires & kingdom peaks
        ctx.fillStyle = 'rgba(22, 78, 99, 0.7)';
        ctx.beginPath();
        ctx.moveTo(0, 500);
        ctx.lineTo(140 + px * 0.5, 340);
        ctx.lineTo(310 + px * 0.5, 450);
        ctx.lineTo(520 + px * 0.5, 290);
        ctx.lineTo(740 + px * 0.5, 430);
        ctx.lineTo(960 + px * 0.5, 310);
        ctx.lineTo(1160 + px * 0.5, 440);
        ctx.lineTo(1280, 380);
        ctx.lineTo(1280, 720);
        ctx.lineTo(0, 720);
        ctx.closePath();
        ctx.fill();

        // Cascading left kingdom waterfall
        ctx.fillStyle = 'rgba(125, 211, 252, 0.72)';
        ctx.fillRect(92 + px * 0.7, 368, 52, 230);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        for (let i = 0; i < 6; i++) {
          const wy = 376 + ((time * 85 + i * 38) % 210);
          ctx.fillRect(100 + px * 0.7 + (i % 2) * 20, wy, 10, 18);
        }

        // Lush emerald valley hills & glowing geyser vents
        ctx.fillStyle = '#065f46';
        ctx.beginPath();
        ctx.moveTo(0, 560);
        ctx.quadraticCurveTo(320, 495, 640, 565);
        ctx.quadraticCurveTo(960, 505, 1280, 555);
        ctx.lineTo(1280, 720);
        ctx.lineTo(0, 720);
        ctx.closePath();
        ctx.fill();

        [240, 1040].forEach((gx, idx) => {
          const pulse = 1 + Math.sin(time * 3 + idx) * 0.14;
          const aura = ctx.createRadialGradient(gx, 608, 4, gx, 608, 56 * pulse);
          aura.addColorStop(0, 'rgba(92, 225, 230, 0.6)');
          aura.addColorStop(1, 'rgba(92, 225, 230, 0)');
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(gx, 608, 56 * pulse, 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (theme === 'emerald') {
        // Sunlight rays
        ctx.save();
        ctx.fillStyle = 'rgba(254, 240, 138, 0.12)';
        for (let r = 0; r < 3; r++) {
          ctx.beginPath();
          ctx.moveTo(110 + r * 90, 60);
          ctx.lineTo(220 + r * 90, 60);
          ctx.lineTo(440 + r * 110, 620);
          ctx.lineTo(260 + r * 110, 620);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        this.drawCloud(ctx, ((time * 12 + 180) % 1050) - 80 + px * 0.3, 125, 0.85, 0.25);
        this.drawCloud(ctx, ((time * 9 + 580) % 1050) - 80 + px * 0.3, 152, 0.7, 0.2);

        // Rolling sunlit emerald hills
        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.moveTo(0, 515);
        ctx.quadraticCurveTo(220 + px * 0.5, 405, 490 + px * 0.5, 490);
        ctx.quadraticCurveTo(780 + px * 0.5, 420, 1280, 495);
        ctx.lineTo(1280, 720);
        ctx.lineTo(0, 720);
        ctx.closePath();
        ctx.fill();

        // Sparkling multi-stream waterfall on left cliff
        ctx.fillStyle = 'rgba(125, 211, 252, 0.78)';
        ctx.fillRect(54, 195, 52, 392);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        for (let w = 0; w < 7; w++) {
          const wy = 205 + ((time * 95 + w * 54) % 360);
          ctx.fillRect(62 + (w % 3) * 14, wy, 9, 24);
        }
        // Splash foam at waterfall base
        ctx.fillStyle = 'rgba(224, 242, 254, 0.65)';
        ctx.beginPath();
        ctx.ellipse(80, 584, 38 + Math.sin(time * 6) * 4, 10, 0, 0, Math.PI * 2);
        ctx.fill();

        // Foreground valley meadow & shrubs
        ctx.fillStyle = '#047857';
        ctx.beginPath();
        ctx.moveTo(0, 580);
        ctx.quadraticCurveTo(320, 548, 660, 578);
        ctx.quadraticCurveTo(960, 552, 1280, 572);
        ctx.lineTo(1280, 720);
        ctx.lineTo(0, 720);
        ctx.closePath();
        ctx.fill();

        // Wildflowers & mossy pebbles
        [140, 225, 315, 620, 745, 865].forEach((fx, i) => {
          ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#f472b6';
          ctx.beginPath();
          ctx.arc(fx, 612 + (i % 3) * 7, 5, 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (theme === 'crystal') {
        // Hanging stalactites & ambient cave arches
        ctx.fillStyle = '#171544';
        for (let sx = 35; sx < 950; sx += 95) {
          ctx.beginPath();
          ctx.moveTo(sx, 66);
          ctx.lineTo(sx + 24, 125 + (sx % 4) * 15);
          ctx.lineTo(sx + 48, 66);
          ctx.closePath();
          ctx.fill();
        }
        // Faceted glowing turquoise & violet crystal clusters
        const crystals = [
          [72, 576, 54, '#22d3ee'],
          [110, 582, 34, '#a855f7'],
          [852, 576, 58, '#22d3ee'],
          [892, 582, 36, '#c084fc'],
          [518, 578, 32, '#2dd4bf'],
        ];
        crystals.forEach(([cx, cy, ch, col]) => {
          const halo = ctx.createRadialGradient(cx, cy - ch * 0.5, 4, cx, cy - ch * 0.5, ch * 1.15);
          halo.addColorStop(0, col === '#a855f7' || col === '#c084fc' ? 'rgba(168,85,247,0.35)' : 'rgba(34,211,238,0.35)');
          halo.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(cx, cy - ch * 0.5, ch * 1.15, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = col;
          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(cx - 15, cy);
          ctx.lineTo(cx, cy - ch);
          ctx.lineTo(cx + 15, cy);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        });
        ctx.fillStyle = '#0d2b3b';
        ctx.fillRect(0, 576, LOGICAL_WIDTH, 144);
        ctx.fillStyle = 'rgba(45, 212, 191, 0.25)';
        ctx.fillRect(0, 586, LOGICAL_WIDTH, 18);
      } else if (theme === 'inferno') {
        // Volcanic red-orange horizon glow
        const lavaGlow = ctx.createRadialGradient(480, 620, 40, 480, 620, 460);
        lavaGlow.addColorStop(0, 'rgba(249, 115, 22, 0.35)');
        lavaGlow.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = lavaGlow;
        ctx.fillRect(0, 120, LOGICAL_WIDTH, 600);

        // Jagged obsidian spires
        ctx.fillStyle = '#2d110c';
        ctx.beginPath();
        ctx.moveTo(0, 535);
        ctx.lineTo(130 + px * 0.4, 430);
        ctx.lineTo(290 + px * 0.4, 515);
        ctx.lineTo(480 + px * 0.4, 415);
        ctx.lineTo(680 + px * 0.4, 505);
        ctx.lineTo(860 + px * 0.4, 425);
        ctx.lineTo(1060, 510);
        ctx.lineTo(1280, 470);
        ctx.lineTo(1280, 720);
        ctx.lineTo(0, 720);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#451a14';
        ctx.fillRect(0, 574, LOGICAL_WIDTH, 146);
        ctx.fillStyle = 'rgba(249, 115, 22, 0.82)';
        ctx.beginPath();
        ctx.moveTo(0, 618);
        ctx.quadraticCurveTo(310, 602 + Math.sin(time * 2.5) * 6, 640, 620);
        ctx.quadraticCurveTo(960, 636, 1280, 615);
        ctx.lineTo(1280, 648);
        ctx.lineTo(0, 648);
        ctx.closePath();
        ctx.fill();
      } else if (theme === 'works') {
        // Vaulted ancient alchemy arches & giant rotating copper gears
        ctx.strokeStyle = 'rgba(180, 83, 9, 0.25)';
        ctx.lineWidth = 10;
        [240, 560, 860].forEach((ax) => {
          ctx.beginPath();
          ctx.arc(ax, 380, 175, Math.PI, 0);
          ctx.stroke();
        });

        [
          [165, 260, 66, 0.28],
          [500, 215, 78, -0.22],
          [820, 270, 60, 0.34],
        ].forEach(([gx, gy, gr, spd]) => {
          ctx.save();
          ctx.translate(gx, gy);
          ctx.rotate(time * spd);
          ctx.strokeStyle = 'rgba(217, 119, 6, 0.36)';
          ctx.lineWidth = 14;
          ctx.setLineDash([14, 10]);
          ctx.beginPath();
          ctx.arc(0, 0, gr, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, gr - 18, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });

        ctx.fillStyle = '#1b162a';
        ctx.fillRect(0, 574, LOGICAL_WIDTH, 146);
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, 574);
        ctx.lineTo(LOGICAL_WIDTH, 574);
        ctx.stroke();
      } else {
        // Level 5: The Eternal Geyser
        ctx.fillStyle = '#fde047';
        for (let s = 0; s < 30; s++) {
          const sx = (s * 137 + 45) % 940;
          const sy = 80 + ((s * 79) % 210);
          ctx.globalAlpha = 0.35 + Math.abs(Math.sin(time * 2.2 + s)) * 0.55;
          ctx.beginPath();
          ctx.arc(sx, sy, (s % 2) + 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        const halo = ctx.createRadialGradient(482, 330, 24, 482, 330, 280);
        halo.addColorStop(0, 'rgba(250, 204, 21, 0.28)');
        halo.addColorStop(0.55, 'rgba(168, 85, 247, 0.14)');
        halo.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(482, 330, 280, 0, Math.PI * 2);
        ctx.fill();

        // Rotating celestial rune circle
        ctx.save();
        ctx.translate(482, 330);
        ctx.rotate(time * 0.15);
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.25)';
        ctx.lineWidth = 2;
        ctx.setLineDash([12, 10]);
        ctx.beginPath();
        ctx.arc(0, 0, 175, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = 'rgba(49, 46, 129, 0.78)';
        [68, 882].forEach((rx) => {
          ctx.fillRect(rx, 230, 36, 350);
          ctx.fillRect(rx - 8, 218, 52, 16);
        });

        ctx.fillStyle = '#2e1065';
        ctx.fillRect(0, 574, LOGICAL_WIDTH, 146);
      }

      if (state && state.ambientPhase === 'EXPANSION') {
        ctx.fillStyle = 'rgba(249, 115, 22, 0.08)';
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      } else if (state && state.ambientPhase === 'CONTRACTION') {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      }
    }

    renderPlayfield(ctx, state) {
      HUD.roundRect(ctx, 22, 66, 922, 582, 12);
      ctx.strokeStyle = 'rgba(212, 163, 89, 0.5)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Alchemist wooden bridge (Level 1) or riveted brass/stone catwalk (Levels 2-5)
      const isBridge = state.levelConfig && state.levelConfig.theme === 'emerald';
      ctx.save();
      ctx.fillStyle = isBridge ? '#78350f' : '#334155';
      ctx.strokeStyle = isBridge ? '#f59e0b' : '#94a3b8';
      ctx.lineWidth = 2;
      HUD.roundRect(ctx, 38, 374, 886, 14, 5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      this.renderRoutes(ctx, state);
      this.renderGeysers(ctx, state);
      this.renderMachines(ctx, state);

      if (this.aerin) {
        this.aerin.render(ctx);
      }
    }

    renderRoutes(ctx, state) {
      const time = state.elapsedTime;
      state.routes.forEach((route) => {
        const geyser = state.geysers.find((g) => g.id === route.geyserId);
        const machine = state.machines.find((m) => m.id === route.machineId);
        if (!geyser || !machine) return;

        const isActive = machine.activeRouteId === route.id;
        const startX = geyser.x;
        const startY = geyser.y - 14;
        const endX = machine.x + machine.width * 0.32;
        const endY = machine.y + machine.height - 16;

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(route.valveX, route.valveY);
        ctx.lineTo(endX, endY);
        ctx.strokeStyle = route.blocked
          ? '#7f1d1d'
          : isActive
            ? '#9a6b32'
            : '#334155';
        ctx.lineWidth = isActive ? 14 : 9;
        ctx.stroke();

        // Pipe glow energy flow
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(route.valveX, route.valveY);
        ctx.lineTo(endX, endY);
        if (route.blocked) {
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 5;
          ctx.setLineDash([8, 8]);
        } else if (isActive && machine.steamFlow > 4) {
          ctx.strokeStyle = machine.overheating
            ? '#fb923c'
            : machine.steamFlow > 68
              ? '#67e8f9'
              : '#38bdf8';
          ctx.lineWidth = 4 + (machine.steamFlow / 100) * 3;
          ctx.setLineDash([12, 10]);
          ctx.lineDashOffset = -time * (32 + machine.steamFlow * 1.6);
        } else {
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 4;
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        // Interactive Valve Wheel
        const multiRoute = state.routes.filter((r) => r.machineId === machine.id).length > 1;
        ctx.save();
        ctx.translate(route.valveX, route.valveY);
        ctx.beginPath();
        ctx.arc(0, 0, route.valveRadius, 0, Math.PI * 2);
        ctx.fillStyle = route.blocked
          ? '#991b1b'
          : isActive
            ? '#164e63'
            : '#1e293b';
        ctx.fill();
        ctx.lineWidth = isActive ? 3 : 2;
        ctx.strokeStyle = route.blocked
          ? '#f87171'
          : isActive
            ? '#5ce1e6'
            : '#94a3b8';
        ctx.stroke();

        const spin = isActive && !route.blocked ? time * (machine.steamFlow * 0.045) : 0;
        ctx.rotate(spin);
        ctx.strokeStyle = route.blocked ? '#fecaca' : '#fde68a';
        ctx.lineWidth = 2.4;
        for (let s = 0; s < 4; s++) {
          ctx.rotate(Math.PI / 2);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(route.valveRadius - 4, 0);
          ctx.stroke();
        }
        ctx.restore();

        if (route.blocked) {
          ctx.save();
          ctx.fillStyle = '#fecaca';
          ctx.font = 'bold 11px Consolas, monospace';
          ctx.textAlign = 'center';
          ctx.fillText('BLOCKED', route.valveX, route.valveY - 24);
          ctx.restore();
        } else if (multiRoute) {
          ctx.save();
          ctx.fillStyle = isActive ? '#a5f3fc' : '#94a3b8';
          ctx.font = 'bold 10px "Trebuchet MS", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(isActive ? 'OPEN' : 'SWAP', route.valveX, route.valveY + 30);
          ctx.restore();
        }
      });
    }

    renderGeysers(ctx, state) {
      const erupting = state.eruptionPhase === 'ERUPTING';
      const theme = (state.levelConfig && state.levelConfig.theme) || 'emerald';
      state.geysers.forEach((g) => {
        ctx.save();
        const pulse = 1 + Math.sin(state.elapsedTime * 4 + g.phaseOffset) * 0.14;
        const aura = ctx.createRadialGradient(g.x, g.y - 6, 4, g.x, g.y - 6, g.radius * 2.1 * pulse);
        const auraCol = erupting
          ? 'rgba(251, 146, 60, 0.65)'
          : theme === 'eternal'
            ? 'rgba(250, 204, 21, 0.55)'
            : 'rgba(92, 225, 230, 0.45)';
        aura.addColorStop(0, auraCol);
        aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(g.x, g.y - 6, g.radius * 2.1 * pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = theme === 'inferno' ? '#451a14' : '#334155';
        ctx.strokeStyle = theme === 'eternal' ? '#facc15' : '#64748b';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(g.x - g.radius * 1.38, g.y + 18);
        ctx.lineTo(g.x - g.radius * 0.65, g.y - 16);
        ctx.lineTo(g.x + g.radius * 0.65, g.y - 16);
        ctx.lineTo(g.x + g.radius * 1.38, g.y + 18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = erupting ? '#fb923c' : theme === 'eternal' ? '#fde047' : '#22d3ee';
        ctx.beginPath();
        ctx.ellipse(g.x, g.y - 14, g.radius * 0.56, 7.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 11px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${g.name} (${Math.round(g.currentPressure)} PSI)`, g.x, g.y + 34);
        ctx.restore();
      });
    }

    renderMachines(ctx, state) {
      const cfg = state.levelConfig;
      const time = state.elapsedTime;

      state.machines.forEach((m, idx) => {
        ctx.save();
        if (m.overheating) {
          ctx.translate((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4);
        }

        const x = m.x;
        const y = m.y;
        const w = m.width;
        const h = m.height;
        const tempColor = HUD.getTempColor(m.temperature, cfg);

        // Selection Halo
        if (m.selected) {
          HUD.roundRect(ctx, x - 9, y - 9, w + 18, h + 18, 16);
          ctx.fillStyle = 'rgba(92, 225, 230, 0.1)';
          ctx.fill();
          ctx.strokeStyle = m.overheating ? '#ef4444' : '#5ce1e6';
          ctx.lineWidth = 2.6;
          ctx.stroke();
        } else if (m.overheating) {
          HUD.roundRect(ctx, x - 7, y - 7, w + 14, h + 14, 15);
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }

        if (m.flashTimer > 0) {
          HUD.roundRect(ctx, x - 8, y - 8, w + 16, h + 16, 15);
          ctx.fillStyle =
            m.lastBatchStatus === 'PURE'
              ? `rgba(192, 132, 252, ${m.flashTimer * 0.35})`
              : `rgba(250, 204, 21, ${m.flashTimer * 0.25})`;
          ctx.fill();
        }

        // Copper-Brass Boiler Housing with rivets
        HUD.roundRect(ctx, x + 8, y + h * 0.62, w - 16, h * 0.34, 10);
        const brassGrad = ctx.createLinearGradient(x, y + h * 0.62, x + w, y + h);
        brassGrad.addColorStop(0, '#d4a359');
        brassGrad.addColorStop(0.5, '#8c5a27');
        brassGrad.addColorStop(1, '#4f3a21');
        ctx.fillStyle = brassGrad;
        ctx.fill();
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Spinning Brass Cogwheel on boiler side (speed scales with steamFlow!)
        ctx.save();
        ctx.translate(x + w * 0.2, y + h * 0.79);
        ctx.rotate(m.routeBlocked ? 0 : time * (0.4 + m.steamFlow * 0.05));
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 3;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#451a03';
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Analog Dial Pressure Gauge on boiler front
        const gx = x + w * 0.44;
        const gy = y + h * 0.79;
        ctx.beginPath();
        ctx.arc(gx, gy, 11, 0, Math.PI * 2);
        ctx.fillStyle = '#0f172a';
        ctx.fill();
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        const needleAngle = -Math.PI * 0.8 + clamp(m.steamPressure / 120, 0, 1) * Math.PI * 1.6;
        ctx.strokeStyle = m.steamPressure > cfg.sweetPressureMax ? '#facc15' : '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + Math.cos(needleAngle) * 8, gy + Math.sin(needleAngle) * 8);
        ctx.stroke();

        // Relief Vent Stack (top-left)
        ctx.fillStyle = m.ventingActive ? '#38bdf8' : '#64748b';
        ctx.fillRect(x + w * 0.16, y + 6, 16, 36);
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(x + w * 0.16, y + 6, 16, 36);

        // Glass Boiling Retort Chamber
        const cx = x + w * 0.34;
        const cy = y + h * 0.46;
        const bulbR = w * 0.22;

        ctx.beginPath();
        ctx.arc(cx, cy, bulbR, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(10, 20, 36, 0.88)';
        ctx.fill();
        ctx.strokeStyle = m.coolingActive ? '#22d3ee' : tempColor;
        ctx.lineWidth = 4;
        ctx.stroke();

        const coreGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, bulbR - 4);
        coreGrad.addColorStop(0, m.coolingActive ? '#67e8f9' : tempColor);
        coreGrad.addColorStop(1, 'rgba(15, 23, 42, 0.2)');
        ctx.fillStyle = coreGrad;
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.arc(cx, cy, bulbR - 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        // Animated rising bubbles inside boiling retort
        if (!m.routeBlocked && m.steamFlow > 8) {
          ctx.fillStyle = m.coolingActive ? '#bae6fd' : '#e0f2fe';
          for (let b = 0; b < 4; b++) {
            const prog = ((time * (1.1 + m.steamFlow * 0.015) + b * 0.27) % 1);
            const bx = cx + Math.sin(b * 2.4 + time * 3) * (bulbR * 0.42);
            const by = cy + bulbR * 0.55 - prog * (bulbR * 1.1);
            ctx.beginPath();
            ctx.arc(bx, by, 2.2 + (b % 2), 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Cooling cryo energy ring around retort
        if (m.coolingActive) {
          ctx.strokeStyle = 'rgba(34, 211, 238, 0.78)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(cx, cy, bulbR + 7 + Math.sin(time * 12) * 2, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Overheat heat-wave distortion ring
        if (m.overheating) {
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.75)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(cx, cy, bulbR + 6 + Math.sin(time * 20) * 3, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Arching Glass Condensation Tube
        const tubeStartX = cx;
        const tubeStartY = cy - bulbR;
        const tubeEndX = x + w * 0.74;
        const tubeEndY = y + h * 0.60;

        ctx.beginPath();
        ctx.moveTo(tubeStartX, tubeStartY);
        ctx.lineTo(tubeStartX, y + 22);
        ctx.lineTo(tubeEndX, y + 22);
        ctx.lineTo(tubeEndX, tubeEndY);
        ctx.strokeStyle = 'rgba(148, 226, 255, 0.38)';
        ctx.lineWidth = 12;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.strokeStyle = m.coolingActive ? '#22d3ee' : '#e0f2fe';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Cooling Coil Helix
        ctx.strokeStyle = m.coolingActive ? '#38bdf8' : '#94a3b8';
        ctx.lineWidth = 3;
        for (let c = 0; c < 4; c++) {
          const coilY = y + 38 + c * 14;
          ctx.beginPath();
          ctx.moveTo(tubeEndX - 11, coilY);
          ctx.lineTo(tubeEndX + 11, coilY + 6);
          ctx.stroke();
        }

        // Magical Collection Flask
        const fx = x + w * 0.60;
        const fy = y + h * 0.58;
        const fw = w * 0.28;
        const fh = h * 0.30;

        HUD.roundRect(ctx, fx, fy, fw, fh, 10);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.fill();

        const fillRatio = clamp(m.condensation / 100, 0, 1);
        if (fillRatio > 0.02) {
          const liquidH = (fh - 6) * fillRatio;
          const liquidY = fy + fh - 3 - liquidH;
          const pureColor = m.purity >= cfg.minPurity ? '#a855f7' : '#f59e0b';
          HUD.roundRect(ctx, fx + 3, liquidY, fw - 6, liquidH, 6);
          ctx.fillStyle = pureColor;
          ctx.fill();
          // Glowing surface shimmer
          ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
          ctx.fillRect(fx + 5, liquidY + 1, fw - 10, 3);
        }

        HUD.roundRect(ctx, fx, fy, fw, fh, 10);
        ctx.strokeStyle = m.purity >= cfg.minPurity && fillRatio > 0.2 ? '#f0abfc' : '#e2e8f0';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Nameplate
        ctx.fillStyle = m.selected ? '#5ce1e6' : '#fde68a';
        ctx.font = 'bold 13px "Georgia", "Trebuchet MS", serif';
        ctx.textAlign = 'center';
        ctx.fillText(`[${idx + 1}] ${m.name}`, x + w * 0.5, y - 16);

        // Live compact telemetry chip
        HUD.roundRect(ctx, x + 6, y + h + 6, w - 12, 34, 7);
        ctx.fillStyle = 'rgba(10, 20, 34, 0.92)';
        ctx.fill();
        ctx.strokeStyle = tempColor;
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.fillStyle = tempColor;
        ctx.font = 'bold 12px Consolas, monospace';
        ctx.fillText(`${Math.round(m.temperature)}°C | ${Math.round(m.steamPressure)} PSI`, x + w * 0.5, y + h + 21);
        ctx.fillStyle = '#e9d5ff';
        ctx.font = '11px Consolas, monospace';
        ctx.fillText(
          `Cond:${Math.round(m.condensation)}% Pur:${Math.round(m.purity)}% (${m.completedElixirs})`,
          x + w * 0.5,
          y + h + 35
        );

        ctx.restore();
      });
    }

    drawButton(ctx, x, y, w, h, label, primary = true, disabled = false) {
      const hovered =
        !disabled &&
        Collision.pointInRect(this.pointerX, this.pointerY, { x, y, width: w, height: h });

      ctx.save();
      if (hovered) {
        ctx.translate(0, -1.5);
      }

      HUD.roundRect(ctx, x, y, w, h, 11);
      const grad = ctx.createLinearGradient(x, y, x, y + h);
      if (disabled) {
        grad.addColorStop(0, 'rgba(30, 41, 59, 0.65)');
        grad.addColorStop(1, 'rgba(15, 23, 42, 0.72)');
      } else if (primary) {
        grad.addColorStop(0, hovered ? '#0ea5e9' : '#0284c7');
        grad.addColorStop(1, '#0c4a6e');
      } else {
        grad.addColorStop(0, hovered ? 'rgba(51, 65, 85, 0.95)' : 'rgba(24, 38, 58, 0.94)');
        grad.addColorStop(1, 'rgba(12, 22, 38, 0.96)');
      }
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.strokeStyle = disabled
        ? 'rgba(148, 163, 184, 0.28)'
        : hovered
          ? '#fde68a'
          : primary
            ? '#5ce1e6'
            : '#d4a359';
      ctx.lineWidth = hovered ? 2.4 : 1.8;
      ctx.stroke();

      ctx.fillStyle = disabled ? '#64748b' : '#f8fafc';
      ctx.font = 'bold 16px "Georgia", "Trebuchet MS", serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, x + w / 2, y + h / 2 + 6, w - 16);
      ctx.restore();
    }

    drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
      const words = String(text || '').split(/\s+/);
      const lines = [];
      let current = '';
      for (let i = 0; i < words.length; i++) {
        const next = current ? `${current} ${words[i]}` : words[i];
        if (ctx.measureText(next).width <= maxWidth) {
          current = next;
        } else {
          if (current) lines.push(current);
          current = words[i];
          if (lines.length >= maxLines) break;
        }
      }
      if (current && lines.length < maxLines) {
        lines.push(current);
      }
      lines.forEach((line, idx) => {
        ctx.fillText(line, x, y + idx * lineHeight, maxWidth);
      });
    }

    drawLandmarkIcon(ctx, kind, cx, cy, unlocked) {
      ctx.save();
      ctx.translate(cx, cy);
      if (!unlocked) ctx.globalAlpha = 0.45;
      if (kind === 'springs') {
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(-10, 6, 12, 0, Math.PI * 2);
        ctx.arc(10, 6, 12, 0, Math.PI * 2);
        ctx.arc(0, -4, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(-4, -2, 8, 22);
      } else if (kind === 'crystals') {
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.moveTo(-14, 14);
        ctx.lineTo(-4, -18);
        ctx.lineTo(6, 14);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#c084fc';
        ctx.beginPath();
        ctx.moveTo(0, 14);
        ctx.lineTo(10, -12);
        ctx.lineTo(18, 14);
        ctx.closePath();
        ctx.fill();
      } else if (kind === 'volcano') {
        ctx.fillStyle = '#7c2d12';
        ctx.beginPath();
        ctx.moveTo(-22, 16);
        ctx.lineTo(-8, -12);
        ctx.lineTo(8, -12);
        ctx.lineTo(22, 16);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(0, -12, 7, 0, Math.PI * 2);
        ctx.fill();
      } else if (kind === 'gears') {
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 6;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#2dd4bf';
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.moveTo(-18, 12);
        ctx.lineTo(-14, -12);
        ctx.lineTo(-4, -2);
        ctx.lineTo(0, -18);
        ctx.lineTo(4, -2);
        ctx.lineTo(14, -12);
        ctx.lineTo(18, 12);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    renderWorldMap(ctx, unlockedLevel) {
      // Illustrated Fantasy Kingdom Map backdrop
      HUD.drawFantasyPanel(ctx, 48, 34, 1184, 656, 18);

      // Subtle parchment-and-sea map inner tint
      HUD.roundRect(ctx, 64, 98, 1152, 520, 14);
      const mapGrad = ctx.createRadialGradient(640, 355, 60, 640, 355, 650);
      mapGrad.addColorStop(0, '#173854');
      mapGrad.addColorStop(1, '#0b1d33');
      ctx.fillStyle = mapGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(212, 163, 89, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Decorative map continents
      ctx.fillStyle = 'rgba(20, 83, 45, 0.35)';
      ctx.beginPath();
      ctx.ellipse(270, 360, 210, 165, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(124, 45, 18, 0.28)';
      ctx.beginPath();
      ctx.ellipse(650, 370, 195, 150, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(88, 28, 135, 0.35)';
      ctx.beginPath();
      ctx.ellipse(1000, 350, 190, 165, -0.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 30px "Georgia", "Trebuchet MS", serif';
      ctx.fillText('ATLAS OF THE GEYSER KINGDOM', 640, 74);
      ctx.fillStyle = '#7dd3fc';
      ctx.font = '14px "Trebuchet MS", sans-serif';
      ctx.fillText(
        `Select an Unlocked Geothermal Basin (${unlockedLevel} / ${Levels.TOTAL_LEVELS} Discovered)`,
        640,
        122
      );
      ctx.textAlign = 'left';

      // Glowing magical ley-paths connecting destinations
      for (let i = 0; i < WORLD_MAP_NODES.length - 1; i++) {
        const a = WORLD_MAP_NODES[i];
        const b = WORLD_MAP_NODES[i + 1];
        const pathUnlocked = b.id <= unlockedLevel;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo((a.x + b.x) * 0.5, (a.y + b.y) * 0.5 - 45, b.x, b.y);
        if (pathUnlocked) {
          ctx.strokeStyle = '#fde68a';
          ctx.lineWidth = 4;
          ctx.setLineDash([12, 8]);
          ctx.lineDashOffset = -this.visualTime * 36;
        } else {
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
          ctx.lineWidth = 3;
          ctx.setLineDash([6, 8]);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Draw each of the 5 regional landmarks
      WORLD_MAP_NODES.forEach((node) => {
        const lvl = Levels.LEVELS.find((l) => l.id === node.id);
        const unlocked = node.id <= unlockedLevel;
        const hovered =
          unlocked &&
          Collision.pointInRect(this.pointerX, this.pointerY, {
            x: node.x - 80,
            y: node.y - 68,
            width: 160,
            height: 146,
          });

        ctx.save();
        if (unlocked) {
          const halo = ctx.createRadialGradient(node.x, node.y, 10, node.x, node.y, hovered ? 70 : 56);
          halo.addColorStop(0, hovered ? 'rgba(253, 230, 138, 0.45)' : 'rgba(92, 225, 230, 0.28)');
          halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(node.x, node.y, hovered ? 70 : 56, 0, Math.PI * 2);
          ctx.fill();
        }

        // Medallion base
        ctx.beginPath();
        ctx.arc(node.x, node.y, 40, 0, Math.PI * 2);
        ctx.fillStyle = unlocked ? 'rgba(15, 29, 48, 0.96)' : 'rgba(15, 23, 42, 0.72)';
        ctx.fill();
        ctx.strokeStyle = hovered ? '#fde68a' : unlocked ? node.accent : '#475569';
        ctx.lineWidth = hovered ? 3.5 : 2.5;
        ctx.stroke();

        this.drawLandmarkIcon(ctx, node.landmark, node.x, node.y, unlocked);

        // Basin label banner under node
        HUD.roundRect(ctx, node.x - 82, node.y + 46, 164, 46, 8);
        ctx.fillStyle = unlocked ? 'rgba(11, 22, 38, 0.94)' : 'rgba(15, 23, 42, 0.78)';
        ctx.fill();
        ctx.strokeStyle = hovered ? '#fde68a' : unlocked ? 'rgba(212, 163, 89, 0.6)' : 'rgba(100, 116, 139, 0.35)';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = unlocked ? '#fde68a' : '#64748b';
        ctx.font = 'bold 12px "Georgia", "Trebuchet MS", serif';
        ctx.fillText(`${lvl.id}. ${lvl.name}`, node.x, node.y + 65, 152);
        ctx.fillStyle = unlocked ? '#7dd3fc' : '#64748b';
        ctx.font = 'bold 10px Consolas, monospace';
        ctx.fillText(
          unlocked
            ? `${lvl.difficulty.toUpperCase()} | ${lvl.machines.length} ${lvl.machines.length === 1 ? 'RIG' : 'RIGS'}`
            : 'LOCKED — CLEAR PREVIOUS',
          node.x,
          node.y + 82,
          152
        );
        ctx.restore();
      });

      // Aerin explorer marker on highest unlocked node
      const heroNode = WORLD_MAP_NODES[Math.min(unlockedLevel, WORLD_MAP_NODES.length) - 1];
      if (this.aerin && heroNode) {
        this.aerin.render(ctx, heroNode.x - 52, heroNode.y + 18, 0.75, 'IDLE');
      }

      this.drawButton(ctx, 540, 634, 200, 44, 'BACK TO MENU', false);
    }

    renderOverlayScreen(ctx, state) {
      const gs = state.gameState;
      const unlockedLevel = this.stateRef.unlockedLevel;

      if (gs !== Physics.GAME_STATES.MENU) {
        ctx.fillStyle = 'rgba(5, 11, 20, 0.68)';
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      }

      if (gs === Physics.GAME_STATES.MENU) {
        const introT = clamp(this.introTimer / Math.max(0.1, this.introDuration), 0, 1);
        const menuFade = clamp((introT - 0.35) / 0.65, 0, 1);

        // Cinematic Title Reveal
        ctx.save();
        const titleY = 148 - (1 - introT) * 28;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#bae6fd';
        ctx.font = 'bold 14px Consolas, monospace';
        ctx.fillText('LOST ALCHEMIST — SECRETS OF THE GEYSER KINGDOM', 640, titleY - 38);

        // Golden glow behind title
        const titleGlow = ctx.createRadialGradient(640, titleY, 10, 640, titleY, 280);
        titleGlow.addColorStop(0, 'rgba(250, 204, 21, 0.25)');
        titleGlow.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = titleGlow;
        ctx.fillRect(320, titleY - 70, 640, 140);

        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 58px "Georgia", "Trebuchet MS", serif';
        ctx.fillText('GEYSER ALEMBIC', 640, titleY + 12);
        ctx.restore();

        // Aerin standing heroically in foreground
        if (this.aerin) {
          this.aerin.render(ctx, 290, 560, 1.85, 'IDLE');
        }

        if (menuFade > 0.05) {
          ctx.save();
          ctx.globalAlpha = menuFade;
          HUD.drawFantasyPanel(ctx, 378, 224, 524, 344, 18);

          ctx.textAlign = 'center';
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '15px "Trebuchet MS", sans-serif';
          this.drawWrappedText(
            ctx,
            'Restore the ancient geothermal basins with Aerin. Master steam pressure, condensation, and purity to rekindle the Eternal Geyser.',
            640,
            262,
            465,
            22,
            3
          );
          ctx.textAlign = 'left';

          this.drawButton(ctx, 470, 368, 340, 54, 'PLAY', true);
          this.drawButton(ctx, 470, 434, 340, 48, 'LEVEL SELECT', false);
          this.drawButton(ctx, 470, 494, 164, 44, 'HOW TO PLAY', false);
          this.drawButton(ctx, 646, 494, 164, 44, 'SETTINGS', false);
          ctx.restore();
        }
      } else if (gs === Physics.GAME_STATES.INSTRUCTIONS) {
        HUD.drawFantasyPanel(ctx, 160, 62, 960, 590, 20);
        if (this.aerin) {
          this.aerin.render(ctx, 245, 228, 1.3, 'WORK');
        }

        ctx.textAlign = 'center';
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 34px "Georgia", "Trebuchet MS", serif';
        ctx.fillText('HOW TO PLAY — ALCHEMIST FIELD GUIDE', 640, 114);
        ctx.textAlign = 'left';

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '15px "Trebuchet MS", sans-serif';
        this.drawWrappedText(
          ctx,
          'Join Aerin to restore five unstable geothermal basins. Balance steam flow, pressure, and cooling so vapor condenses in the sweet spot without overheating and shattering any flask.',
          315,
          156,
          755,
          23,
          3
        );

        HUD.drawFantasyPanel(ctx, 205, 260, 415, 290, 12);
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 16px "Georgia", "Trebuchet MS", serif';
        ctx.fillText('CONTROLS', 226, 292);
        const ctrlLines = [
          'W / UP ARROW     : Increase steam flow (+5%)',
          'S / DOWN ARROW   : Decrease steam flow (-5%)',
          'SPACEBAR         : Vent excess pressure surge',
          'C                : Blast cryo-cooling mist',
          'MOUSE CLICK      : Select rigs & swap route valves',
          '1-4 / TAB        : Quick switch active alembic rig',
          'R                : Instant restart current level',
          'ESC / M          : Pause game / Mute audio',
        ];
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '13px Consolas, monospace';
        ctrlLines.forEach((ln, idx) => {
          ctx.fillText(ln, 226, 326 + idx * 27);
        });

        HUD.drawFantasyPanel(ctx, 645, 260, 430, 290, 12);
        ctx.fillStyle = '#c084fc';
        ctx.font = 'bold 16px "Georgia", "Trebuchet MS", serif';
        ctx.fillText('ELEMENTS & INDICATORS', 666, 292);
        const guideLines = [
          ['#22c55e', 'GREEN  : Optimal condensation temperature band'],
          ['#facc15', 'YELLOW : Warning heat — reduce flow or cool'],
          ['#ef4444', 'RED    : Critical overheat! Cool (C) before shatter'],
          ['#38bdf8', 'BLUE   : Steam pressure, venting & cryo-cooling'],
          ['#c084fc', 'PURPLE : Pure elixir accumulation & purity'],
          ['#fb923c', 'ERUPTION : Click alternate valve wheels to bypass'],
          ['#94a3b8', 'CYCLES : Expansion warms rigs; Contraction chills'],
        ];
        ctx.font = '13px "Trebuchet MS", sans-serif';
        guideLines.forEach(([col, txt], idx) => {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(674, 322 + idx * 30, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#e2e8f0';
          ctx.fillText(txt, 690, 327 + idx * 30, 370);
        });

        this.drawButton(ctx, 440, 582, 190, 46, 'PLAY LEVEL 1', true);
        this.drawButton(ctx, 650, 582, 190, 46, 'BACK TO MENU', false);
      } else if (gs === Physics.GAME_STATES.SETTINGS) {
        HUD.drawFantasyPanel(ctx, 360, 145, 560, 420, 20);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 32px "Georgia", "Trebuchet MS", serif';
        ctx.fillText('SETTINGS', 640, 208);
        ctx.textAlign = 'left';

        this.drawButton(
          ctx,
          450,
          255,
          380,
          54,
          `SOUND EFFECTS: ${this.audio && !this.audio.muted ? 'ON' : 'OFF'}`,
          !this.audio || !this.audio.muted
        );
        this.drawButton(
          ctx,
          450,
          325,
          380,
          54,
          `AMBIENT FANTASY MUSIC: ${this.audio && this.audio.musicEnabled ? 'ON' : 'OFF'}`,
          !this.audio || this.audio.musicEnabled
        );
        this.drawButton(
          ctx,
          450,
          395,
          380,
          54,
          `ERUPTION CAMERA SHAKE: ${this.shakeEnabled ? 'ON' : 'OFF'}`,
          this.shakeEnabled
        );
        this.drawButton(ctx, 520, 486, 240, 48, 'BACK TO MENU', false);
      } else if (gs === Physics.GAME_STATES.LEVEL_SELECT) {
        this.renderWorldMap(ctx, unlockedLevel);
      } else if (gs === Physics.GAME_STATES.PAUSED) {
        HUD.drawFantasyPanel(ctx, 410, 175, 460, 375, 18);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 34px "Georgia", "Trebuchet MS", serif';
        ctx.fillText('ALEMBIC PAUSED', 640, 234);
        ctx.textAlign = 'left';

        this.drawButton(ctx, 480, 265, 320, 52, 'RESUME [ESC]', true);
        this.drawButton(ctx, 480, 332, 320, 52, 'RESTART LEVEL [R]', false);
        this.drawButton(ctx, 480, 399, 320, 52, 'WORLD MAP', false);
        this.drawButton(ctx, 480, 466, 320, 52, 'MAIN MENU', false);
      } else if (gs === Physics.GAME_STATES.LEVEL_COMPLETE) {
        HUD.drawFantasyPanel(ctx, 355, 145, 570, 410, 20, '#c084fc');

        // Glowing Elixir Pedestal showcase
        const pedGlow = ctx.createRadialGradient(640, 310, 8, 640, 310, 72);
        pedGlow.addColorStop(0, 'rgba(192, 132, 252, 0.55)');
        pedGlow.addColorStop(1, 'rgba(192, 132, 252, 0)');
        ctx.fillStyle = pedGlow;
        ctx.beginPath();
        ctx.arc(640, 310, 72, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#a855f7';
        ctx.strokeStyle = '#fae8ff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(640, 310 + Math.sin(this.visualTime * 4) * 4, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (this.aerin) {
          this.aerin.render(ctx, 430, 392, 1.25, 'VICTORY');
        }

        ctx.textAlign = 'center';
        ctx.fillStyle = '#c084fc';
        ctx.font = 'bold 13px Consolas, monospace';
        ctx.fillText(`BASIN ${state.currentLevel} RESTORED`, 640, 190);
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 34px "Georgia", "Trebuchet MS", serif';
        ctx.fillText('PURE ELIXIR ISOLATED!', 640, 234);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '16px "Trebuchet MS", sans-serif';
        ctx.fillText(
          `Elixirs: ${state.completedElixirs}/${state.requiredElixirs}  |  Score: ${state.score} (+${state.levelScoreEarned})`,
          640,
          380
        );
        ctx.textAlign = 'left';

        this.drawButton(ctx, 470, 416, 340, 54, `NEXT: LEVEL ${state.currentLevel + 1}`, true);
        this.drawButton(ctx, 470, 482, 162, 46, 'REPLAY [R]', false);
        this.drawButton(ctx, 648, 482, 162, 46, 'WORLD MAP', false);
      } else if (gs === Physics.GAME_STATES.GAME_OVER) {
        HUD.drawFantasyPanel(ctx, 350, 165, 580, 370, 20, '#ef4444');
        if (this.aerin) {
          this.aerin.render(ctx, 402, 372, 1.12, 'OVERHEAT');
        }

        ctx.textAlign = 'center';
        ctx.fillStyle = '#fca5a5';
        ctx.font = 'bold 13px Consolas, monospace';
        ctx.fillText('THERMAL CONTAINMENT FAILURE', 665, 210);
        ctx.fillStyle = '#f87171';
        ctx.font = 'bold 34px "Georgia", "Trebuchet MS", serif';
        ctx.fillText('FLASK SHATTERED!', 665, 254);
        ctx.fillStyle = '#f1f5f9';
        ctx.font = '15px "Trebuchet MS", sans-serif';
        ctx.fillText(state.gameOverReason || 'A flask overheated.', 665, 304, 410);
        ctx.fillStyle = '#fde68a';
        ctx.font = '14px Consolas, monospace';
        ctx.fillText(`Score: ${state.score} | Tip: Press SPACE to Vent & C to Cool`, 665, 344, 420);
        ctx.textAlign = 'left';

        this.drawButton(ctx, 470, 392, 340, 54, 'INSTANT RESTART [R]', true);
        this.drawButton(ctx, 470, 460, 162, 46, 'WORLD MAP', false);
        this.drawButton(ctx, 648, 460, 162, 46, 'MAIN MENU', false);
      } else if (gs === Physics.GAME_STATES.VICTORY) {
        HUD.drawFantasyPanel(ctx, 290, 118, 700, 462, 22, '#fde68a');

        // All 5 Kingdom Beacons illuminated across top of crest
        ['#10b981', '#22d3ee', '#f97316', '#d97706', '#fde047'].forEach((col, i) => {
          const bx = 520 + i * 60;
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(bx, 162, 8 + Math.sin(this.visualTime * 4 + i) * 1.5, 0, Math.PI * 2);
          ctx.fill();
        });

        if (this.aerin) {
          this.aerin.render(ctx, 350, 520, 1.45, 'VICTORY');
        }

        ctx.textAlign = 'center';
        ctx.fillStyle = '#5ce1e6';
        ctx.font = 'bold 14px Consolas, monospace';
        ctx.fillText('THE LOST GEYSER KINGDOM IS RESTORED', 660, 206);
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 38px "Georgia", "Trebuchet MS", serif';
        ctx.fillText('THE ETERNAL ELIXIR!', 660, 256);
        ctx.fillStyle = '#e9d5ff';
        ctx.font = '16px "Trebuchet MS", sans-serif';
        this.drawWrappedText(
          ctx,
          'All five ancient basins glow with life once more! Aerin restored the Eternal Geyser and distilled every pure elixir safely.',
          660,
          302,
          470,
          24,
          3
        );
        ctx.fillStyle = '#86efac';
        ctx.font = 'bold 26px Consolas, monospace';
        ctx.fillText(`FINAL SCORE: ${state.score}`, 660, 392);
        ctx.textAlign = 'left';

        this.drawButton(ctx, 470, 432, 340, 54, 'PLAY AGAIN (LEVEL 1)', true);
        this.drawButton(ctx, 470, 498, 162, 46, 'WORLD MAP', false);
        this.drawButton(ctx, 648, 498, 162, 46, 'MAIN MENU', false);
      }
    }
  }

  ns.GameEngine = GameEngine;
  ns.getScreenHitboxes = getScreenHitboxes;
  ns.WORLD_MAP_NODES = WORLD_MAP_NODES;
  ns.LOGICAL_WIDTH = LOGICAL_WIDTH;
  ns.LOGICAL_HEIGHT = LOGICAL_HEIGHT;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      GameEngine,
      getScreenHitboxes,
      WORLD_MAP_NODES,
      LOGICAL_WIDTH,
      LOGICAL_HEIGHT,
    };
  }
})(typeof window !== 'undefined' ? window : globalThis);
