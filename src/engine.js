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

  /**
   * Computes clickable UI hitboxes for Menu, Level Select, Pause, Complete, Game Over, and Victory screens.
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
      boxes.push({ id: 'menu_mute', action: 'TOGGLE_MUTE', x: 646, y: 494, width: 164, height: 44 });
    } else if (gs === Physics.GAME_STATES.INSTRUCTIONS) {
      boxes.push({ id: 'inst_play', action: 'START_CAMPAIGN', x: 440, y: 578, width: 190, height: 48 });
      boxes.push({ id: 'inst_back', action: 'OPEN_MENU', x: 650, y: 578, width: 190, height: 48 });
    } else if (gs === Physics.GAME_STATES.LEVEL_SELECT) {
      for (let i = 0; i < Levels.LEVELS.length; i++) {
        const col = i < 3 ? i : i - 3;
        const row = i < 3 ? 0 : 1;
        const cardW = 350;
        const cardH = 196;
        const startX = row === 0 ? 85 : 272;
        const gap = 30;
        const x = startX + col * (cardW + gap);
        const y = 132 + row * 224;
        const lvlId = Levels.LEVELS[i].id;
        if (lvlId <= unlockedLevel) {
          boxes.push({
            id: `lvl_card_${lvlId}`,
            action: 'START_LEVEL',
            payload: lvlId,
            x,
            y,
            width: cardW,
            height: cardH,
          });
        }
      }
      boxes.push({ id: 'lvl_back', action: 'OPEN_MENU', x: 540, y: 616, width: 200, height: 46 });
    } else if (gs === Physics.GAME_STATES.PAUSED) {
      boxes.push({ id: 'pause_resume', action: 'RESUME', x: 480, y: 265, width: 320, height: 52 });
      boxes.push({ id: 'pause_restart', action: 'RESTART', x: 480, y: 332, width: 320, height: 52 });
      boxes.push({ id: 'pause_levels', action: 'OPEN_LEVEL_SELECT', x: 480, y: 399, width: 320, height: 52 });
      boxes.push({ id: 'pause_menu', action: 'OPEN_MENU', x: 480, y: 466, width: 320, height: 52 });
    } else if (gs === Physics.GAME_STATES.LEVEL_COMPLETE) {
      boxes.push({ id: 'complete_next', action: 'NEXT_LEVEL', x: 470, y: 376, width: 340, height: 56 });
      boxes.push({ id: 'complete_replay', action: 'RESTART', x: 470, y: 446, width: 162, height: 48 });
      boxes.push({ id: 'complete_levels', action: 'OPEN_LEVEL_SELECT', x: 648, y: 446, width: 162, height: 48 });
    } else if (gs === Physics.GAME_STATES.GAME_OVER) {
      boxes.push({ id: 'over_retry', action: 'RESTART', x: 470, y: 382, width: 340, height: 56 });
      boxes.push({ id: 'over_levels', action: 'OPEN_LEVEL_SELECT', x: 470, y: 452, width: 162, height: 48 });
      boxes.push({ id: 'over_menu', action: 'OPEN_MENU', x: 648, y: 452, width: 162, height: 48 });
    } else if (gs === Physics.GAME_STATES.VICTORY) {
      boxes.push({ id: 'victory_again', action: 'START_LEVEL', payload: 1, x: 470, y: 410, width: 340, height: 56 });
      boxes.push({ id: 'victory_levels', action: 'OPEN_LEVEL_SELECT', x: 470, y: 480, width: 162, height: 48 });
      boxes.push({ id: 'victory_menu', action: 'OPEN_MENU', x: 648, y: 480, width: 162, height: 48 });
    }
    return boxes;
  }

  class GameEngine {
    constructor(canvas, stateRef, particleSystem, audioEngine) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.stateRef = stateRef; // { state, unlockedLevel, hover }
      this.particles = particleSystem;
      this.audio = audioEngine;
      this.aerin = AerinCharacter ? new AerinCharacter() : null;
      this.rafId = null;
      this.lastTimestamp = 0;
      this.shakeTime = 0;
      this.heldFlowDir = 0; // -1, 0, +1
      this.flowRepeatAccum = 0;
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

      if (state.gameState === Physics.GAME_STATES.PLAYING) {
        // Smooth continuous adjustment when W/Up or S/Down is held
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
            this.shakeTime = 0.55;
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
            this.audio.playLevelComplete();
            break;
          case 'flask_shatter':
            this.shakeTime = 0.7;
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

      // Subtle camera tremor during eruptions or shatter
      if (this.shakeTime > 0 && state.gameState === Physics.GAME_STATES.PLAYING) {
        const intensity = 5 * (this.shakeTime / 0.6);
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
        HUD.renderHUD(ctx, state, this.audio);
      } else if (this.particles) {
        this.particles.render(ctx);
      }

      if (state.gameState !== Physics.GAME_STATES.PLAYING) {
        this.renderOverlayScreen(ctx, state);
      }

      ctx.restore();
    }

    renderBackground(ctx, state) {
      const theme = (state && state.levelConfig && state.levelConfig.theme) || 'emerald';
      const time = (state && state.elapsedTime) || 0;

      const palettes = {
        emerald: ['#1e6091', '#38bdf8', '#14532d'],
        crystal: ['#13103b', '#164e63', '#0f3d3e'],
        inferno: ['#240909', '#5c1d12', '#3b140c'],
        works: ['#23113a', '#1e293b', '#134e4a'],
        eternal: ['#171546', '#3b1670', '#1e295b'],
      };
      const [c0, c1, c2] = palettes[theme] || palettes.emerald;

      const grad = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
      grad.addColorStop(0, c0);
      grad.addColorStop(0.55, c1);
      grad.addColorStop(1, c2);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      // Theme-specific cartoon fantasy scenery
      if (theme === 'emerald') {
        // Soft sun glow
        ctx.fillStyle = 'rgba(254, 240, 138, 0.28)';
        ctx.beginPath();
        ctx.arc(160, 145, 70, 0, Math.PI * 2);
        ctx.fill();

        // Rolling emerald hills
        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.moveTo(0, 520);
        ctx.quadraticCurveTo(220, 410, 490, 490);
        ctx.quadraticCurveTo(780, 420, 1280, 495);
        ctx.lineTo(1280, 720);
        ctx.lineTo(0, 720);
        ctx.closePath();
        ctx.fill();

        // Animated sparkling waterfall on left cliff
        ctx.fillStyle = 'rgba(125, 211, 252, 0.72)';
        ctx.fillRect(58, 220, 46, 365);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
        for (let w = 0; w < 6; w++) {
          const wy = 230 + ((time * 90 + w * 58) % 340);
          ctx.fillRect(66 + (w % 2) * 18, wy, 10, 22);
        }

        // Foreground valley meadow
        ctx.fillStyle = '#047857';
        ctx.beginPath();
        ctx.moveTo(0, 580);
        ctx.quadraticCurveTo(320, 550, 660, 578);
        ctx.quadraticCurveTo(960, 555, 1280, 572);
        ctx.lineTo(1280, 720);
        ctx.lineTo(0, 720);
        ctx.closePath();
        ctx.fill();

        // Wildflowers along basin meadow
        const flowers = [130, 220, 310, 620, 740, 860];
        flowers.forEach((fx, i) => {
          ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#f472b6';
          ctx.beginPath();
          ctx.arc(fx, 610 + (i % 3) * 8, 5, 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (theme === 'crystal') {
        // Hanging stalactites
        ctx.fillStyle = '#1e1b4b';
        for (let sx = 40; sx < 940; sx += 110) {
          ctx.beginPath();
          ctx.moveTo(sx, 66);
          ctx.lineTo(sx + 28, 120 + (sx % 3) * 16);
          ctx.lineTo(sx + 56, 66);
          ctx.closePath();
          ctx.fill();
        }
        // Glowing turquoise & violet crystal clusters
        const crystals = [
          [75, 575, 42, '#22d3ee'],
          [110, 582, 28, '#a855f7'],
          [855, 575, 46, '#22d3ee'],
          [892, 582, 30, '#c084fc'],
          [530, 575, 26, '#2dd4bf'],
        ];
        crystals.forEach(([cx, cy, ch, col]) => {
          ctx.fillStyle = col;
          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(cx - 14, cy);
          ctx.lineTo(cx, cy - ch);
          ctx.lineTo(cx + 14, cy);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        });
        // Turquoise cavern floor
        ctx.fillStyle = '#0f2f3f';
        ctx.fillRect(0, 576, LOGICAL_WIDTH, 144);
        ctx.fillStyle = 'rgba(34, 211, 238, 0.25)';
        ctx.fillRect(0, 586, LOGICAL_WIDTH, 18);
      } else if (theme === 'inferno') {
        // Jagged volcanic ridges
        ctx.fillStyle = '#2d110c';
        ctx.beginPath();
        ctx.moveTo(0, 535);
        ctx.lineTo(130, 440);
        ctx.lineTo(290, 515);
        ctx.lineTo(480, 425);
        ctx.lineTo(680, 505);
        ctx.lineTo(860, 435);
        ctx.lineTo(1060, 510);
        ctx.lineTo(1280, 470);
        ctx.lineTo(1280, 720);
        ctx.lineTo(0, 720);
        ctx.closePath();
        ctx.fill();
        // Dark basalt floor & glowing molten lava river
        ctx.fillStyle = '#451a14';
        ctx.fillRect(0, 574, LOGICAL_WIDTH, 146);
        ctx.fillStyle = 'rgba(249, 115, 22, 0.72)';
        ctx.beginPath();
        ctx.moveTo(0, 618);
        ctx.quadraticCurveTo(310, 602 + Math.sin(time * 2) * 5, 640, 620);
        ctx.quadraticCurveTo(960, 635, 1280, 615);
        ctx.lineTo(1280, 646);
        ctx.lineTo(0, 646);
        ctx.closePath();
        ctx.fill();
      } else if (theme === 'works') {
        // Rotating ancient copper gears on workshop walls
        const gears = [
          [160, 260, 64, 0.28],
          [500, 220, 76, -0.22],
          [820, 270, 58, 0.34],
        ];
        gears.forEach(([gx, gy, gr, spd]) => {
          ctx.save();
          ctx.translate(gx, gy);
          ctx.rotate(time * spd);
          ctx.strokeStyle = 'rgba(217, 119, 6, 0.35)';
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
        // Stone & copper factory floor
        ctx.fillStyle = '#1e1b2e';
        ctx.fillRect(0, 574, LOGICAL_WIDTH, 146);
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, 574);
        ctx.lineTo(LOGICAL_WIDTH, 574);
        ctx.stroke();
      } else {
        // Level 5: The Eternal Geyser (royal purple, golden halo, ancient ruins)
        ctx.fillStyle = '#fde047';
        for (let s = 0; s < 24; s++) {
          const sx = (s * 137 + 45) % 940;
          const sy = 80 + ((s * 79) % 210);
          ctx.globalAlpha = 0.35 + Math.abs(Math.sin(time * 2 + s)) * 0.5;
          ctx.beginPath();
          ctx.arc(sx, sy, (s % 2) + 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Golden Eternal Halo
        const halo = ctx.createRadialGradient(482, 340, 20, 482, 340, 260);
        halo.addColorStop(0, 'rgba(250, 204, 21, 0.24)');
        halo.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(482, 340, 260, 0, Math.PI * 2);
        ctx.fill();

        // Ancient Temple Ruin Columns
        ctx.fillStyle = 'rgba(49, 46, 129, 0.72)';
        [70, 880].forEach((rx) => {
          ctx.fillRect(rx, 240, 34, 340);
          ctx.fillRect(rx - 8, 228, 50, 16);
        });

        // Royal Gilded Floor
        ctx.fillStyle = '#2e1065';
        ctx.fillRect(0, 574, LOGICAL_WIDTH, 146);
      }

      // Ambient thermal tint (warm amber during Expansion, frosty blue during Contraction)
      if (state && state.ambientPhase === 'EXPANSION') {
        ctx.fillStyle = 'rgba(249, 115, 22, 0.08)';
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      } else if (state && state.ambientPhase === 'CONTRACTION') {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      }
    }

    renderPlayfield(ctx, state) {
      // Playfield frame
      HUD.roundRect(ctx, 22, 66, 922, 582, 12);
      ctx.strokeStyle = 'rgba(179, 131, 67, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Alchemist wooden bridge (Level 1) or brass catwalk (Levels 2-5) supporting machines & Aerin
      const isBridge = state.levelConfig && state.levelConfig.theme === 'emerald';
      ctx.save();
      ctx.fillStyle = isBridge ? '#78350f' : '#334155';
      ctx.strokeStyle = isBridge ? '#d97706' : '#94a3b8';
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

        // Outer pipe casing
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
            ? '#8c6230'
            : '#334155';
        ctx.lineWidth = isActive ? 13 : 9;
        ctx.stroke();

        // Inner pipe core / animated steam stream
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(route.valveX, route.valveY);
        ctx.lineTo(endX, endY);
        if (route.blocked) {
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 5;
          ctx.setLineDash([8, 8]);
        } else if (isActive && machine.steamFlow > 4) {
          ctx.strokeStyle = machine.overheating ? '#fb923c' : '#5ce1e6';
          ctx.lineWidth = 5;
          ctx.setLineDash([12, 10]);
          ctx.lineDashOffset = -time * (30 + machine.steamFlow * 1.4);
        } else {
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 4;
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        // Draw Interactive Valve Wheel at (valveX, valveY)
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

        // Rotating spokes
        const spin = isActive && !route.blocked ? time * (machine.steamFlow * 0.04) : 0;
        ctx.rotate(spin);
        ctx.strokeStyle = route.blocked ? '#fecaca' : '#e7be74';
        ctx.lineWidth = 2.2;
        for (let s = 0; s < 4; s++) {
          ctx.rotate(Math.PI / 2);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(route.valveRadius - 4, 0);
          ctx.stroke();
        }
        ctx.restore();

        // Blockage clamp badge or route tag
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
      state.geysers.forEach((g) => {
        ctx.save();

        // Geothermal glow aura
        const pulse = 1 + Math.sin(state.elapsedTime * 4 + g.phaseOffset) * 0.12;
        const aura = ctx.createRadialGradient(g.x, g.y - 6, 4, g.x, g.y - 6, g.radius * 1.9 * pulse);
        aura.addColorStop(0, erupting ? 'rgba(251, 146, 60, 0.55)' : 'rgba(92, 225, 230, 0.42)');
        aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(g.x, g.y - 6, g.radius * 1.9 * pulse, 0, Math.PI * 2);
        ctx.fill();

        // Volcanic mound
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(g.x - g.radius * 1.35, g.y + 18);
        ctx.lineTo(g.x - g.radius * 0.65, g.y - 16);
        ctx.lineTo(g.x + g.radius * 0.65, g.y - 16);
        ctx.lineTo(g.x + g.radius * 1.35, g.y + 18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Vent throat
        ctx.fillStyle = erupting ? '#fb923c' : '#22d3ee';
        ctx.beginPath();
        ctx.ellipse(g.x, g.y - 14, g.radius * 0.55, 7, 0, 0, Math.PI * 2);
        ctx.fill();

        // Pressure tag
        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 11px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${g.name} (${Math.round(g.currentPressure)} PSI)`, g.x, g.y + 34);
        ctx.restore();
      });
    }

    renderMachines(ctx, state) {
      const cfg = state.levelConfig;

      state.machines.forEach((m, idx) => {
        ctx.save();

        // Shake individual overheating machine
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
          HUD.roundRect(ctx, x - 8, y - 8, w + 16, h + 16, 16);
          ctx.fillStyle = 'rgba(92, 225, 230, 0.08)';
          ctx.fill();
          ctx.strokeStyle = m.overheating ? '#ef4444' : '#5ce1e6';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        } else if (m.overheating) {
          HUD.roundRect(ctx, x - 6, y - 6, w + 12, h + 12, 14);
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }

        // Batch flash aura
        if (m.flashTimer > 0) {
          HUD.roundRect(ctx, x - 6, y - 6, w + 12, h + 12, 14);
          ctx.fillStyle =
            m.lastBatchStatus === 'PURE'
              ? `rgba(192, 132, 252, ${m.flashTimer * 0.3})`
              : `rgba(250, 204, 21, ${m.flashTimer * 0.25})`;
          ctx.fill();
        }

        // Base Pedestal / Copper Boiler Housing
        HUD.roundRect(ctx, x + 8, y + h * 0.62, w - 16, h * 0.34, 10);
        const brassGrad = ctx.createLinearGradient(x, y + h * 0.62, x + w, y + h);
        brassGrad.addColorStop(0, '#b38343');
        brassGrad.addColorStop(0.5, '#7c5323');
        brassGrad.addColorStop(1, '#4f3a21');
        ctx.fillStyle = brassGrad;
        ctx.fill();
        ctx.strokeStyle = '#e7be74';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Relief Vent Stack (top-left)
        ctx.fillStyle = m.ventingActive ? '#38bdf8' : '#64748b';
        ctx.fillRect(x + w * 0.16, y + 6, 16, 36);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + w * 0.16, y + 6, 16, 36);

        // Glass Boiling Retort Chamber (left-center)
        const cx = x + w * 0.34;
        const cy = y + h * 0.46;
        const bulbR = w * 0.22;

        ctx.beginPath();
        ctx.arc(cx, cy, bulbR, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fill();
        ctx.strokeStyle = m.coolingActive ? '#22d3ee' : tempColor;
        ctx.lineWidth = 4;
        ctx.stroke();

        // Swirling steam/heat core inside retort
        const coreGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, bulbR - 4);
        coreGrad.addColorStop(0, m.coolingActive ? '#67e8f9' : tempColor);
        coreGrad.addColorStop(1, 'rgba(15, 23, 42, 0.2)');
        ctx.fillStyle = coreGrad;
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.arc(cx, cy, bulbR - 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        // Arching Glass Condensation Tube (from retort top over to collection flask)
        const tubeStartX = cx;
        const tubeStartY = cy - bulbR;
        const tubeEndX = x + w * 0.74;
        const tubeEndY = y + h * 0.60;

        ctx.beginPath();
        ctx.moveTo(tubeStartX, tubeStartY);
        ctx.lineTo(tubeStartX, y + 22);
        ctx.lineTo(tubeEndX, y + 22);
        ctx.lineTo(tubeEndX, tubeEndY);
        ctx.strokeStyle = 'rgba(148, 226, 255, 0.35)';
        ctx.lineWidth = 12;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();

        ctx.strokeStyle = m.coolingActive ? '#22d3ee' : '#bae6fd';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Cooling Coil Helix around vertical condenser drop
        ctx.strokeStyle = m.coolingActive ? '#38bdf8' : '#64748b';
        ctx.lineWidth = 3;
        for (let c = 0; c < 4; c++) {
          const coilY = y + 38 + c * 14;
          ctx.beginPath();
          ctx.moveTo(tubeEndX - 11, coilY);
          ctx.lineTo(tubeEndX + 11, coilY + 6);
          ctx.stroke();
        }

        // Collection Flask (right side)
        const fx = x + w * 0.60;
        const fy = y + h * 0.58;
        const fw = w * 0.28;
        const fh = h * 0.30;

        HUD.roundRect(ctx, fx, fy, fw, fh, 10);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.fill();

        // Rising Liquid Fill inside Collection Flask
        const fillRatio = clamp(m.condensation / 100, 0, 1);
        if (fillRatio > 0.02) {
          const liquidH = (fh - 6) * fillRatio;
          const liquidY = fy + fh - 3 - liquidH;
          const pureColor = m.purity >= cfg.minPurity ? '#a855f7' : '#f59e0b';
          HUD.roundRect(ctx, fx + 3, liquidY, fw - 6, liquidH, 6);
          ctx.fillStyle = pureColor;
          ctx.fill();
        }

        HUD.roundRect(ctx, fx, fy, fw, fh, 10);
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Machine Nameplate & Badges above rig
        ctx.fillStyle = m.selected ? '#5ce1e6' : '#f1f5f9';
        ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`[${idx + 1}] ${m.name}`, x + w * 0.5, y - 16);

        // Live compact telemetry chip beneath rig
        HUD.roundRect(ctx, x + 6, y + h + 6, w - 12, 34, 7);
        ctx.fillStyle = 'rgba(13, 24, 38, 0.9)';
        ctx.fill();
        ctx.strokeStyle = tempColor;
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.fillStyle = tempColor;
        ctx.font = 'bold 12px Consolas, monospace';
        ctx.fillText(`${Math.round(m.temperature)}°C | ${Math.round(m.steamPressure)} PSI`, x + w * 0.5, y + h + 21);
        ctx.fillStyle = '#d8b4fe';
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
      HUD.roundRect(ctx, x, y, w, h, 10);
      ctx.fillStyle = disabled
        ? 'rgba(30, 41, 59, 0.65)'
        : primary
          ? 'rgba(14, 116, 144, 0.88)'
          : 'rgba(30, 41, 59, 0.92)';
      ctx.fill();
      ctx.strokeStyle = disabled
        ? 'rgba(148, 163, 184, 0.3)'
        : primary
          ? '#5ce1e6'
          : '#e7be74';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = disabled ? '#64748b' : '#f8fafc';
      ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, x + w / 2, y + h / 2 + 6);
      ctx.textAlign = 'left';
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

    renderOverlayScreen(ctx, state) {
      const gs = state.gameState;
      const unlockedLevel = this.stateRef.unlockedLevel;

      // Backdrop scrim
      ctx.fillStyle = gs === Physics.GAME_STATES.MENU || gs === Physics.GAME_STATES.LEVEL_SELECT
        ? 'rgba(9, 17, 29, 0.72)'
        : 'rgba(7, 13, 22, 0.78)';
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      if (gs === Physics.GAME_STATES.MENU) {
        // Decorative Alembic Emblem
        HUD.roundRect(ctx, 210, 68, 860, 560, 20);
        ctx.fillStyle = 'rgba(13, 24, 38, 0.94)';
        ctx.fill();
        ctx.strokeStyle = '#e7be74';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Render Aerin proudly on the Main Menu
        if (this.aerin) {
          this.aerin.render(ctx, 315, 535, 1.6, 'IDLE');
        }

        ctx.textAlign = 'center';
        ctx.fillStyle = '#5ce1e6';
        ctx.font = 'bold 14px Consolas, monospace';
        ctx.fillText('LOST ALCHEMIST: SECRETS OF THE GEYSER KINGDOM', 640, 114);

        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 52px "Trebuchet MS", sans-serif';
        ctx.fillText('GEYSER ALEMBIC', 640, 174);

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '16px "Trebuchet MS", sans-serif';
        ctx.fillText(
          'Help Aerin restore five ancient geothermal basins and distill pure elixirs without shattering a flask.',
          640,
          216,
          800
        );

        // 3 Mechanic Highlights
        const pillars = [
          ['STEAM & PRESSURE', 'W/S adjusts valve flow. SPACE vents excess PSI surges.'],
          ['THERMAL CYCLES', 'Use C cooling mist to survive Expansion & Eruptions.'],
          ['ROUTE VALVES', 'Click pipe valve wheels to bypass eruption blockages.'],
        ];
        pillars.forEach(([title, body], idx) => {
          const cx = 250 + idx * 270;
          HUD.roundRect(ctx, cx, 248, 246, 90, 10);
          ctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(92, 225, 230, 0.4)';
          ctx.lineWidth = 1.2;
          ctx.stroke();

          ctx.fillStyle = '#c084fc';
          ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
          ctx.fillText(title, cx + 123, 274);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '12px "Trebuchet MS", sans-serif';
          this.drawWrappedText(ctx, body, cx + 123, 298, 218, 18, 2);
        });
        ctx.textAlign = 'left';

        this.drawButton(ctx, 470, 368, 340, 54, 'PLAY CAMPAIGN', true);
        this.drawButton(ctx, 470, 434, 340, 48, 'SELECT LEVEL (5 LEVELS)', false);
        this.drawButton(ctx, 470, 494, 164, 44, 'INSTRUCTIONS', false);
        this.drawButton(
          ctx,
          646,
          494,
          164,
          44,
          this.audio && this.audio.muted ? 'SOUND: OFF' : 'SOUND: ON',
          false
        );
      } else if (gs === Physics.GAME_STATES.INSTRUCTIONS) {
        HUD.roundRect(ctx, 160, 62, 960, 590, 20);
        ctx.fillStyle = 'rgba(13, 24, 38, 0.96)';
        ctx.fill();
        ctx.strokeStyle = '#5ce1e6';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        if (this.aerin) {
          this.aerin.render(ctx, 245, 228, 1.3, 'WORK');
        }

        ctx.textAlign = 'center';
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 34px "Trebuchet MS", sans-serif';
        ctx.fillText('ALCHEMIST FIELD GUIDE & STORY', 640, 114);
        ctx.textAlign = 'left';

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '15px "Trebuchet MS", sans-serif';
        this.drawWrappedText(
          ctx,
          'Long ago, an ancient civilization powered its kingdom with geothermal alembic rigs. Play as Aerin, a young alchemist restoring all 5 unstable basins to rekindle the Eternal Geyser and distill the legendary pure elixir.',
          315,
          156,
          755,
          23,
          3
        );

        // Two info panels: Controls & Mechanics
        HUD.roundRect(ctx, 205, 260, 415, 290, 12);
        ctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(231, 190, 116, 0.5)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
        ctx.fillText('CONTROLS', 226, 292);
        const ctrlLines = [
          'W / UP ARROW     : Increase steam flow (+5%)',
          'S / DOWN ARROW   : Decrease steam flow (-5%)',
          'SPACEBAR         : Vent excess pressure surge',
          'C                : Blast cryo-cooling mist',
          'MOUSE CLICK      : Select rigs & swap route valves',
          '1-4 / TAB        : Quick switch active alembic rig',
          'R                : Instant restart current level',
          'ESC / M          : Pause game / Mute sound',
        ];
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '13px Consolas, monospace';
        ctrlLines.forEach((ln, idx) => {
          ctx.fillText(ln, 226, 326 + idx * 27);
        });

        HUD.roundRect(ctx, 645, 260, 430, 290, 12);
        ctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = '#c084fc';
        ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
        ctx.fillText('STRATEGY & COLOR INDICATORS', 666, 292);
        const guideLines = [
          ['#22c55e', 'GREEN  : Safe / Sweet-spot condensation range'],
          ['#facc15', 'YELLOW : Warning temperature — ease flow or cool'],
          ['#ef4444', 'RED    : Critical overheat! Cool (C) before shatter'],
          ['#38bdf8', 'BLUE   : Steam pressure, venting & cryo-cooling'],
          ['#c084fc', 'PURPLE : Elixir purity & liquid accumulation'],
          ['#fb923c', 'ERUPTION : Click alternate valve wheels to bypass'],
          ['#94a3b8', 'CYCLES : Expansion heats rigs; Contraction chills'],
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

        this.drawButton(ctx, 440, 578, 190, 48, 'PLAY LEVEL 1', true);
        this.drawButton(ctx, 650, 578, 190, 48, 'BACK TO MENU', false);
      } else if (gs === Physics.GAME_STATES.LEVEL_SELECT) {
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 34px "Trebuchet MS", sans-serif';
        ctx.fillText('SELECT GEOTHERMAL BASIN', 640, 74);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '15px "Trebuchet MS", sans-serif';
        ctx.fillText(`Unlocked Basins: ${unlockedLevel} / ${Levels.TOTAL_LEVELS}`, 640, 102);
        ctx.textAlign = 'left';

        Levels.LEVELS.forEach((lvl, i) => {
          const col = i < 3 ? i : i - 3;
          const row = i < 3 ? 0 : 1;
          const cardW = 350;
          const cardH = 196;
          const startX = row === 0 ? 85 : 272;
          const x = startX + col * (cardW + 30);
          const y = 132 + row * 224;
          const unlocked = lvl.id <= unlockedLevel;

          HUD.roundRect(ctx, x, y, cardW, cardH, 14);
          ctx.fillStyle = unlocked ? 'rgba(15, 29, 46, 0.95)' : 'rgba(15, 23, 42, 0.72)';
          ctx.fill();
          ctx.strokeStyle = unlocked ? '#5ce1e6' : 'rgba(148, 163, 184, 0.25)';
          ctx.lineWidth = unlocked ? 2 : 1.2;
          ctx.stroke();

          ctx.fillStyle = unlocked ? '#fde68a' : '#64748b';
          ctx.font = 'bold 18px "Trebuchet MS", sans-serif';
          ctx.fillText(`LEVEL ${lvl.id}: ${lvl.name}`, x + 18, y + 34);

          ctx.fillStyle = unlocked ? '#c084fc' : '#64748b';
          ctx.font = 'bold 12px Consolas, monospace';
          ctx.fillText(
            `${lvl.difficulty.toUpperCase()}  |  MACHINES: ${lvl.machines.length}  |  TARGET: ${lvl.requiredElixirs}`,
            x + 18,
            y + 58
          );

          ctx.fillStyle = unlocked ? '#cbd5e1' : '#64748b';
          ctx.font = '13px "Trebuchet MS", sans-serif';
          this.drawWrappedText(ctx, lvl.description, x + 18, y + 88, cardW - 36, 19, 3);

          HUD.roundRect(ctx, x + 18, y + 144, cardW - 36, 36, 8);
          ctx.fillStyle = unlocked ? 'rgba(14, 116, 144, 0.85)' : 'rgba(30, 41, 59, 0.6)';
          ctx.fill();
          ctx.fillStyle = unlocked ? '#f8fafc' : '#64748b';
          ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(unlocked ? 'LAUNCH RIGS' : 'LOCKED — CLEAR PREVIOUS LEVEL', x + cardW / 2, y + 167);
          ctx.textAlign = 'left';
        });

        this.drawButton(ctx, 540, 616, 200, 46, 'BACK TO MENU', false);
      } else if (gs === Physics.GAME_STATES.PAUSED) {
        HUD.roundRect(ctx, 410, 175, 460, 375, 18);
        ctx.fillStyle = 'rgba(13, 24, 38, 0.96)';
        ctx.fill();
        ctx.strokeStyle = '#e7be74';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 34px "Trebuchet MS", sans-serif';
        ctx.fillText('ALEMBIC PAUSED', 640, 234);
        ctx.textAlign = 'left';

        this.drawButton(ctx, 480, 265, 320, 52, 'RESUME [ESC]', true);
        this.drawButton(ctx, 480, 332, 320, 52, 'RESTART LEVEL [R]', false);
        this.drawButton(ctx, 480, 399, 320, 52, 'LEVEL SELECT', false);
        this.drawButton(ctx, 480, 466, 320, 52, 'MAIN MENU', false);
      } else if (gs === Physics.GAME_STATES.LEVEL_COMPLETE) {
        HUD.roundRect(ctx, 390, 180, 500, 350, 18);
        ctx.fillStyle = 'rgba(13, 24, 38, 0.96)';
        ctx.fill();
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#c084fc';
        ctx.font = 'bold 14px Consolas, monospace';
        ctx.fillText(`BASIN ${state.currentLevel} STABILIZED`, 640, 222);
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 34px "Trebuchet MS", sans-serif';
        ctx.fillText('LEVEL COMPLETE!', 640, 264);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '17px "Trebuchet MS", sans-serif';
        ctx.fillText(
          `Elixirs Isolated: ${state.completedElixirs} / ${state.requiredElixirs}  |  Total Score: ${state.score}`,
          640,
          312
        );
        ctx.fillStyle = '#86efac';
        ctx.font = '15px Consolas, monospace';
        ctx.fillText(`Level Bonus Earned: +${state.levelScoreEarned} pts`, 640, 344);
        ctx.textAlign = 'left';

        this.drawButton(ctx, 470, 376, 340, 56, `NEXT: LEVEL ${state.currentLevel + 1}`, true);
        this.drawButton(ctx, 470, 446, 162, 48, 'REPLAY [R]', false);
        this.drawButton(ctx, 648, 446, 162, 48, 'LEVELS', false);
      } else if (gs === Physics.GAME_STATES.GAME_OVER) {
        HUD.roundRect(ctx, 370, 180, 540, 350, 18);
        ctx.fillStyle = 'rgba(28, 12, 18, 0.96)';
        ctx.fill();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#fca5a5';
        ctx.font = 'bold 14px Consolas, monospace';
        ctx.fillText('THERMAL CONTAINMENT FAILURE', 640, 224);
        ctx.fillStyle = '#f87171';
        ctx.font = 'bold 38px "Trebuchet MS", sans-serif';
        ctx.fillText('FLASK SHATTERED!', 640, 268);
        ctx.fillStyle = '#f1f5f9';
        ctx.font = '16px "Trebuchet MS", sans-serif';
        ctx.fillText(state.gameOverReason || 'A flask overheated.', 640, 312);
        ctx.fillStyle = '#fde68a';
        ctx.font = '15px Consolas, monospace';
        ctx.fillText(`Score: ${state.score}  |  Tip: Use SPACE to Vent & C to Cool`, 640, 348);
        ctx.textAlign = 'left';

        this.drawButton(ctx, 470, 382, 340, 56, 'INSTANT RESTART [R]', true);
        this.drawButton(ctx, 470, 452, 162, 48, 'LEVELS', false);
        this.drawButton(ctx, 648, 452, 162, 48, 'MENU', false);
      } else if (gs === Physics.GAME_STATES.VICTORY) {
        HUD.roundRect(ctx, 320, 145, 640, 425, 20);
        ctx.fillStyle = 'rgba(18, 14, 38, 0.96)';
        ctx.fill();
        ctx.strokeStyle = '#e7be74';
        ctx.lineWidth = 3;
        ctx.stroke();

        if (this.aerin) {
          this.aerin.render(ctx, 405, 515, 1.5, 'VICTORY');
        }

        ctx.textAlign = 'center';
        ctx.fillStyle = '#5ce1e6';
        ctx.font = 'bold 15px Consolas, monospace';
        ctx.fillText('ALL FIVE GEOTHERMAL BASINS RESTORED', 640, 194);
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 40px "Trebuchet MS", sans-serif';
        ctx.fillText('THE ETERNAL ELIXIR!', 640, 244);
        ctx.fillStyle = '#d8b4fe';
        ctx.font = '17px "Trebuchet MS", sans-serif';
        ctx.fillText(
          'Aerin restored the Eternal Geyser and distilled every pure elixir without shattering a flask.',
          640,
          292,
          580
        );
        ctx.fillStyle = '#86efac';
        ctx.font = 'bold 26px Consolas, monospace';
        ctx.fillText(`FINAL SCORE: ${state.score}`, 640, 350);
        ctx.textAlign = 'left';

        this.drawButton(ctx, 470, 410, 340, 56, 'PLAY AGAIN (LEVEL 1)', true);
        this.drawButton(ctx, 470, 480, 162, 48, 'LEVELS', false);
        this.drawButton(ctx, 648, 480, 162, 48, 'MENU', false);
      }
    }
  }

  ns.GameEngine = GameEngine;
  ns.getScreenHitboxes = getScreenHitboxes;
  ns.LOGICAL_WIDTH = LOGICAL_WIDTH;
  ns.LOGICAL_HEIGHT = LOGICAL_HEIGHT;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      GameEngine,
      getScreenHitboxes,
      LOGICAL_WIDTH,
      LOGICAL_HEIGHT,
    };
  }
})(typeof window !== 'undefined' ? window : globalThis);
