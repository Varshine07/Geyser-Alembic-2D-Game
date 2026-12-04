(function (global) {
  'use strict';

  const ns = (global.G1031 = global.G1031 || {});
  const Collision = ns.Collision || (typeof require === 'function' ? require('./collision.js') : null);
  const Levels = ns.Levels || (typeof require === 'function' ? require('./levels.js') : null);
  const Physics = ns.Physics || (typeof require === 'function' ? require('./physics.js') : null);
  const HUD = ns.HUD || (typeof require === 'function' ? require('./hud.js') : null);
  const AerinCharacter = ns.AerinCharacter || (typeof require === 'function' ? require('./character.js') : null);
  const Machinery = ns.Machinery || (typeof require === 'function' ? require('./machinery.js') : null);

  const LOGICAL_WIDTH = 1280;
  const LOGICAL_HEIGHT = 720;
  const clamp = Collision.clamp;

  const BG_SOURCES = {
    emerald: 'assets/backgrounds/emerald-springs.png',
    crystal: 'assets/backgrounds/crystal-caverns.png',
    inferno: 'assets/backgrounds/inferno-basin.png',
    works: 'assets/backgrounds/forgotten-alchemy-works.png',
    eternal: 'assets/backgrounds/eternal-geyser.png',
  };

  const WORLD_MAP_NODES = [
    { id: 1, x: 185, y: 445, accent: '#10b981', theme: 'emerald', region: 'Emerald Valley' },
    { id: 2, x: 410, y: 265, accent: '#22d3ee', theme: 'crystal', region: 'Sapphire Depths' },
    { id: 3, x: 640, y: 440, accent: '#f97316', theme: 'inferno', region: 'Caldera Ridge' },
    { id: 4, x: 870, y: 260, accent: '#d97706', theme: 'works', region: 'Copper Vaults' },
    { id: 5, x: 1085, y: 415, accent: '#facc15', theme: 'eternal', region: 'Sky Citadel' },
  ];

  function loadImage(src) {
    if (typeof Image === 'undefined') return null;
    const img = new Image();
    img.src = src;
    return img;
  }

  /**
   * Computes clickable UI hitboxes for all non-gameplay screens.
   */
  function getScreenHitboxes(state, unlockedLevel) {
    const gs = state.gameState;
    const boxes = [];

    if (gs === Physics.GAME_STATES.MENU) {
      boxes.push({ id: 'menu_play', action: 'START_CAMPAIGN', x: 750, y: 292, width: 350, height: 58 });
      boxes.push({ id: 'menu_levels', action: 'OPEN_LEVEL_SELECT', x: 750, y: 366, width: 350, height: 52 });
      boxes.push({ id: 'menu_instructions', action: 'OPEN_INSTRUCTIONS', x: 750, y: 434, width: 168, height: 48 });
      boxes.push({ id: 'menu_settings', action: 'OPEN_SETTINGS', x: 932, y: 434, width: 168, height: 48 });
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
            x: node.x - 86,
            y: node.y - 76,
            width: 172,
            height: 174,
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
      boxes.push({ id: 'complete_next', action: 'NEXT_LEVEL', x: 470, y: 430, width: 340, height: 54 });
      boxes.push({ id: 'complete_replay', action: 'RESTART', x: 470, y: 496, width: 162, height: 46 });
      boxes.push({ id: 'complete_levels', action: 'OPEN_LEVEL_SELECT', x: 648, y: 496, width: 162, height: 46 });
    } else if (gs === Physics.GAME_STATES.GAME_OVER) {
      boxes.push({ id: 'over_retry', action: 'RESTART', x: 470, y: 404, width: 340, height: 54 });
      boxes.push({ id: 'over_levels', action: 'OPEN_LEVEL_SELECT', x: 470, y: 472, width: 162, height: 46 });
      boxes.push({ id: 'over_menu', action: 'OPEN_MENU', x: 648, y: 472, width: 162, height: 46 });
    } else if (gs === Physics.GAME_STATES.VICTORY) {
      boxes.push({ id: 'victory_again', action: 'START_LEVEL', payload: 1, x: 470, y: 448, width: 340, height: 54 });
      boxes.push({ id: 'victory_levels', action: 'OPEN_LEVEL_SELECT', x: 470, y: 514, width: 162, height: 46 });
      boxes.push({ id: 'victory_menu', action: 'OPEN_MENU', x: 648, y: 514, width: 162, height: 46 });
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
      this.introDuration = 9.5;
      this.transitionAlpha = 0;
      this.shakeTime = 0;
      this.shakeEnabled = true;
      this.pointerX = 640;
      this.pointerY = 360;
      this.heldFlowDir = 0;
      this.flowRepeatAccum = 0;

      this.backgrounds = {};
      if (typeof Image !== 'undefined') {
        Object.keys(BG_SOURCES).forEach((k) => {
          this.backgrounds[k] = loadImage(BG_SOURCES[k]);
        });
      }
    }

    isIntroPlaying() {
      const state = this.stateRef && this.stateRef.state;
      return Boolean(state && state.gameState === Physics.GAME_STATES.MENU && this.introTimer < this.introDuration);
    }

    skipIntro() {
      this.introTimer = this.introDuration;
      this.transitionAlpha = 0.45;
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
            if (this.aerin) this.aerin.triggerCool();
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
            if (this.shakeEnabled) this.shakeTime = 0.65;
            this.particles.triggerFlash('#f97316', 0.24);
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
            this.particles.triggerFlash('#fde047', 0.3);
            this.audio.playLevelComplete();
            if (this.aerin) this.aerin.triggerCelebrate();
            break;
          case 'flask_shatter':
            if (this.shakeEnabled) this.shakeTime = 0.78;
            this.particles.triggerFlash('#ef4444', 0.38);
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
        const intensity = 6.5 * (this.shakeTime / 0.7);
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

      if (this.transitionAlpha > 0.01) {
        ctx.fillStyle = `rgba(6, 12, 22, ${this.transitionAlpha})`;
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      }

      ctx.restore();
    }

    drawCloud(ctx, x, y, scale, alpha = 0.28) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.fillStyle = `rgba(255, 252, 240, ${alpha})`;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.arc(28, -8, 32, 0, Math.PI * 2);
      ctx.arc(60, 0, 24, 0, Math.PI * 2);
      ctx.arc(30, 10, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawThemeBackdrop(ctx, themeKey, parallaxX = 0, darken = 0) {
      const img = this.backgrounds[themeKey];
      if (img && img.complete && img.naturalWidth > 0) {
        // Overscan slightly by 24px so mouse parallax never exposes black border edges
        ctx.drawImage(img, -14 + parallaxX, -8, LOGICAL_WIDTH + 28, LOGICAL_HEIGHT + 16);
      } else {
        const fallbacks = {
          emerald: '#166534',
          crystal: '#164e63',
          inferno: '#7c2d12',
          works: '#1e293b',
          eternal: '#312e81',
        };
        ctx.fillStyle = fallbacks[themeKey] || '#0f172a';
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      }
      if (darken > 0) {
        ctx.fillStyle = `rgba(6, 12, 22, ${darken})`;
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      }
    }

    renderBackground(ctx, state) {
      const time = this.visualTime;
      const px = clamp(((this.pointerX - 640) / 640) * -10, -10, 10);

      if (state && state.gameState === Physics.GAME_STATES.MENU && this.introTimer < this.introDuration) {
        // Opening cinematic handles its own multi-scene painted backdrops
        ctx.fillStyle = '#070c16';
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
        return;
      }

      if (state && state.gameState === Physics.GAME_STATES.VICTORY) {
        this.drawThemeBackdrop(ctx, 'eternal', px * 0.4, 0.14);
        return;
      }

      const isMenuBg =
        state &&
        (state.gameState === Physics.GAME_STATES.MENU ||
          state.gameState === Physics.GAME_STATES.INSTRUCTIONS ||
          state.gameState === Physics.GAME_STATES.SETTINGS);

      const theme = isMenuBg ? 'emerald' : (state && state.levelConfig && state.levelConfig.theme) || 'emerald';
      this.drawThemeBackdrop(ctx, theme, px, isMenuBg ? 0.18 : 0.12);

      // Living atmospheric effects layered on top of painted backgrounds
      if (theme === 'emerald') {
        this.drawCloud(ctx, ((time * 14 + 140) % 1480) - 120, 108, 1.05, 0.24);
        this.drawCloud(ctx, ((time * 9 + 760) % 1480) - 120, 146, 0.85, 0.2);

        // Warm diagonal sunbeams
        ctx.save();
        ctx.fillStyle = 'rgba(254, 240, 138, 0.08)';
        for (let r = 0; r < 3; r++) {
          ctx.beginPath();
          ctx.moveTo(60 + r * 95, 0);
          ctx.lineTo(150 + r * 95, 0);
          ctx.lineTo(420 + r * 110, 680);
          ctx.lineTo(240 + r * 110, 680);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      } else if (theme === 'crystal') {
        // Shimmering crystal reflection aura across cavern pool
        const shimmer = ctx.createRadialGradient(480, 560, 20, 480, 560, 320);
        shimmer.addColorStop(0, `rgba(45, 212, 191, ${0.12 + Math.sin(time * 2.5) * 0.04})`);
        shimmer.addColorStop(1, 'rgba(45, 212, 191, 0)');
        ctx.fillStyle = shimmer;
        ctx.fillRect(0, 240, LOGICAL_WIDTH, 480);
      } else if (theme === 'inferno') {
        // Pulsing lava underglow & heat haze tint
        const glow = 0.14 + Math.sin(time * 3.4) * 0.05;
        const lava = ctx.createLinearGradient(0, 360, 0, 720);
        lava.addColorStop(0, 'rgba(249, 115, 22, 0)');
        lava.addColorStop(1, `rgba(249, 115, 22, ${glow})`);
        ctx.fillStyle = lava;
        ctx.fillRect(0, 360, LOGICAL_WIDTH, 360);
      } else if (theme === 'works') {
        // Soft flickering amber lantern light pools
        const pulse = 0.1 + Math.sin(time * 4.2) * 0.03;
        ctx.fillStyle = `rgba(251, 191, 36, ${pulse})`;
        ctx.beginPath();
        ctx.arc(105, 340, 110, 0, Math.PI * 2);
        ctx.arc(905, 340, 110, 0, Math.PI * 2);
        ctx.fill();
      } else if (theme === 'eternal') {
        // Rotating golden celestial aura & shimmering energy streaks
        const halo = ctx.createRadialGradient(482, 310, 20, 482, 310, 320);
        halo.addColorStop(0, `rgba(250, 204, 21, ${0.18 + Math.sin(time * 2.8) * 0.05})`);
        halo.addColorStop(1, 'rgba(168, 85, 247, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(482, 310, 320, 0, Math.PI * 2);
        ctx.fill();
      }

      // Ambient thermal cycle atmospheric tint (Expansion vs Contraction)
      if (state && state.gameState === Physics.GAME_STATES.PLAYING) {
        if (state.ambientPhase === 'EXPANSION') {
          ctx.fillStyle = 'rgba(249, 115, 22, 0.09)';
          ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
        } else if (state.ambientPhase === 'CONTRACTION') {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.09)';
          ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
        }
      }
    }

    renderPlayfield(ctx, state) {
      // Subtle warm atmospheric vignette behind machines so copper & glass pop cleanly against rich scenery
      const stageShade = ctx.createRadialGradient(480, 360, 120, 480, 360, 520);
      stageShade.addColorStop(0, 'rgba(8, 16, 28, 0.24)');
      stageShade.addColorStop(1, 'rgba(8, 16, 28, 0.08)');
      ctx.fillStyle = stageShade;
      ctx.fillRect(24, 68, 916, 578);

      // Ornate wooden bridge (Emerald Springs) or riveted stone/brass gantry supporting rigs & Aerin
      const isBridge = state.levelConfig && state.levelConfig.theme === 'emerald';
      ctx.save();
      const platGrad = ctx.createLinearGradient(0, 376, 0, 396);
      if (isBridge) {
        platGrad.addColorStop(0, '#92400e');
        platGrad.addColorStop(1, '#451a03');
      } else {
        platGrad.addColorStop(0, '#475569');
        platGrad.addColorStop(1, '#1e293b');
      }
      ctx.fillStyle = platGrad;
      ctx.strokeStyle = isBridge ? '#f59e0b' : '#d4a359';
      ctx.lineWidth = 2;
      HUD.roundRect(ctx, 42, 378, 880, 16, 6);
      ctx.fill();
      ctx.stroke();

      // Bridge plank / girder rivets
      ctx.fillStyle = isBridge ? '#78350f' : '#94a3b8';
      for (let px = 62; px < 910; px += 44) {
        ctx.fillRect(px, 380, 4, 12);
      }
      ctx.restore();

      this.renderRoutes(ctx, state);
      this.renderGeysers(ctx, state);
      this.renderMachines(ctx, state);

      if (this.aerin) {
        this.aerin.render(ctx);
      }
    }

    renderRoutes(ctx, state) {
      if (Machinery) {
        Machinery.renderPipeNetwork(ctx, state);
      }
    }

    renderGeysers(ctx, state) {
      if (Machinery) {
        Machinery.renderGeothermalVents(ctx, state);
      }
    }

    renderMachines(ctx, state) {
      if (Machinery) {
        Machinery.renderAlembicApparatus(ctx, state);
      }
    }

    drawButton(ctx, x, y, w, h, label, primary = true, disabled = false) {
      const hovered =
        !disabled &&
        Collision.pointInRect(this.pointerX, this.pointerY, { x, y, width: w, height: h });

      ctx.save();
      if (hovered) {
        ctx.translate(0, -1.5);
      }

      HUD.roundRect(ctx, x, y, w, h, 12);
      const grad = ctx.createLinearGradient(x, y, x, y + h);
      if (disabled) {
        grad.addColorStop(0, 'rgba(30, 41, 59, 0.65)');
        grad.addColorStop(1, 'rgba(15, 23, 42, 0.72)');
      } else if (primary) {
        grad.addColorStop(0, hovered ? '#0ea5e9' : '#0369a1');
        grad.addColorStop(1, '#082f49');
      } else {
        grad.addColorStop(0, hovered ? 'rgba(51, 65, 85, 0.96)' : 'rgba(20, 34, 54, 0.92)');
        grad.addColorStop(1, 'rgba(10, 19, 34, 0.96)');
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
      ctx.lineWidth = hovered ? 2.6 : 1.8;
      ctx.stroke();

      // Inner filigree highlight
      HUD.roundRect(ctx, x + 3, y + 3, w - 6, h - 6, 9);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1;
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

    renderWorldMap(ctx, unlockedLevel) {
      // Full-screen Fantasy Kingdom Cartography Backdrop
      const mapSky = ctx.createLinearGradient(0, 0, 1280, 720);
      mapSky.addColorStop(0, '#0a1c30');
      mapSky.addColorStop(0.5, '#13314d');
      mapSky.addColorStop(1, '#0c182c');
      ctx.fillStyle = mapSky;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      // Painted sea currents & storybook continents
      ctx.strokeStyle = 'rgba(92, 225, 230, 0.12)';
      ctx.lineWidth = 2;
      for (let w = 0; w < 6; w++) {
        ctx.beginPath();
        ctx.moveTo(40, 140 + w * 95);
        ctx.quadraticCurveTo(420, 115 + w * 95, 840, 155 + w * 95);
        ctx.quadraticCurveTo(1060, 175 + w * 95, 1240, 130 + w * 95);
        ctx.stroke();
      }

      // Five geographic biome landmasses behind the nodes
      [
        [200, 430, 185, 145, 'rgba(16, 185, 129, 0.24)'],
        [420, 275, 165, 135, 'rgba(34, 211, 238, 0.22)'],
        [640, 435, 175, 140, 'rgba(249, 115, 22, 0.24)'],
        [870, 265, 165, 135, 'rgba(217, 119, 6, 0.24)'],
        [1075, 405, 175, 155, 'rgba(168, 85, 247, 0.28)'],
      ].forEach(([lx, ly, rx, ry, col]) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(lx, ly, rx, ry, 0.1, 0, Math.PI * 2);
        ctx.fill();
      });

      // Ornate border frame
      HUD.roundRect(ctx, 24, 20, 1232, 680, 18);
      ctx.strokeStyle = '#d4a359';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 32px "Georgia", "Trebuchet MS", serif';
      ctx.fillText('ATLAS OF THE GEYSER KINGDOM', 640, 68);
      ctx.fillStyle = '#7dd3fc';
      ctx.font = '14px "Trebuchet MS", sans-serif';
      ctx.fillText(
        `Choose a Discovered Basin (${unlockedLevel} / ${Levels.TOTAL_LEVELS} Unlocked)`,
        640,
        94
      );
      ctx.textAlign = 'left';

      // Glowing magical ley-paths between destinations
      for (let i = 0; i < WORLD_MAP_NODES.length - 1; i++) {
        const a = WORLD_MAP_NODES[i];
        const b = WORLD_MAP_NODES[i + 1];
        const pathUnlocked = b.id <= unlockedLevel;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo((a.x + b.x) * 0.5, (a.y + b.y) * 0.5 - 55, b.x, b.y);
        if (pathUnlocked) {
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 4.5;
          ctx.setLineDash([14, 9]);
          ctx.lineDashOffset = -this.visualTime * 38;
        } else {
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
          ctx.lineWidth = 3;
          ctx.setLineDash([6, 9]);
        }
        ctx.stroke();
        ctx.restore();
      }

      // 5 Illustrated Portal Landmarks clipping the real painted level backgrounds!
      WORLD_MAP_NODES.forEach((node) => {
        const lvl = Levels.LEVELS.find((l) => l.id === node.id);
        const unlocked = node.id <= unlockedLevel;
        const hovered =
          unlocked &&
          Collision.pointInRect(this.pointerX, this.pointerY, {
            x: node.x - 86,
            y: node.y - 76,
            width: 172,
            height: 174,
          });

        ctx.save();
        if (unlocked) {
          const halo = ctx.createRadialGradient(node.x, node.y, 14, node.x, node.y, hovered ? 84 : 68);
          halo.addColorStop(0, hovered ? 'rgba(253, 230, 138, 0.5)' : 'rgba(92, 225, 230, 0.3)');
          halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(node.x, node.y, hovered ? 84 : 68, 0, Math.PI * 2);
          ctx.fill();
        }

        // Circular Portal Clipping the real painted world artwork
        const portalR = hovered ? 56 : 52;
        ctx.save();
        ctx.beginPath();
        ctx.arc(node.x, node.y, portalR, 0, Math.PI * 2);
        ctx.clip();
        const bgImg = this.backgrounds[node.theme];
        if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
          ctx.drawImage(bgImg, node.x - portalR * 1.4, node.y - portalR, portalR * 2.8, portalR * 2);
        } else {
          ctx.fillStyle = node.accent;
          ctx.fillRect(node.x - portalR, node.y - portalR, portalR * 2, portalR * 2);
        }
        if (!unlocked) {
          ctx.fillStyle = 'rgba(10, 16, 28, 0.76)';
          ctx.fillRect(node.x - portalR, node.y - portalR, portalR * 2, portalR * 2);
        }
        ctx.restore();

        // Ornate Gold/Stone Portal Ring
        ctx.beginPath();
        ctx.arc(node.x, node.y, portalR, 0, Math.PI * 2);
        ctx.strokeStyle = hovered ? '#fde68a' : unlocked ? node.accent : '#475569';
        ctx.lineWidth = hovered ? 4.2 : 3.2;
        ctx.stroke();

        // Lock badge on locked basins
        if (!unlocked) {
          ctx.fillStyle = '#94a3b8';
          ctx.font = 'bold 12px Consolas, monospace';
          ctx.textAlign = 'center';
          ctx.fillText('LOCKED', node.x, node.y + 4);
        }

        // Scroll banner under landmark
        HUD.roundRect(ctx, node.x - 86, node.y + 58, 172, 46, 8);
        ctx.fillStyle = unlocked ? 'rgba(10, 20, 36, 0.94)' : 'rgba(15, 23, 42, 0.8)';
        ctx.fill();
        ctx.strokeStyle = hovered ? '#fde68a' : unlocked ? 'rgba(212, 163, 89, 0.7)' : 'rgba(100, 116, 139, 0.35)';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = unlocked ? '#fde68a' : '#64748b';
        ctx.font = 'bold 12px "Georgia", "Trebuchet MS", serif';
        ctx.fillText(`${lvl.id}. ${lvl.name}`, node.x, node.y + 77, 158);
        ctx.fillStyle = unlocked ? '#7dd3fc' : '#64748b';
        ctx.font = 'bold 10px Consolas, monospace';
        ctx.fillText(
          unlocked
            ? `${lvl.difficulty.toUpperCase()} | ${lvl.machines.length} ${lvl.machines.length === 1 ? 'RIG' : 'RIGS'}`
            : 'LOCKED — CLEAR PREVIOUS',
          node.x,
          node.y + 94,
          158
        );
        ctx.restore();
      });

      // Aerin explorer marker beside highest unlocked region
      const heroNode = WORLD_MAP_NODES[Math.min(unlockedLevel, WORLD_MAP_NODES.length) - 1];
      if (this.aerin && heroNode) {
        this.aerin.render(ctx, heroNode.x - 62, heroNode.y + 26, 0.78, 'IDLE');
      }

      this.drawButton(ctx, 540, 634, 200, 44, 'BACK TO MENU', false);
    }

    renderCinematicOpening(ctx) {
      const t = this.introTimer;
      let sceneText = '';
      let subText = '';

      if (t < 1.9) {
        // Scene 1: Peaceful kingdom with geysers & waterfalls
        this.drawThemeBackdrop(ctx, 'emerald', 0, 0.08);
        sceneText = 'Long ago, the Geyser Kingdom thrived on living steam and pure magic...';
      } else if (t < 3.8) {
        // Scene 2: Geysers lose energy, kingdom grows dark
        const fade = clamp((t - 1.9) / 1.9, 0, 1);
        this.drawThemeBackdrop(ctx, 'emerald', 0, 0.15 + fade * 0.62);
        sceneText = 'Until the ancient geysers faded, plunging the five basins into shadow.';
      } else if (t < 5.7) {
        // Scene 3: Ancient alembic machinery dormant
        this.drawThemeBackdrop(ctx, 'works', 0, 0.35);
        sceneText = 'In forgotten vaults, the great copper alembics fell silent.';
      } else if (t < 7.8) {
        // Scene 4: Aerin discovers & awakens the device
        this.drawThemeBackdrop(ctx, 'eternal', 0, 0.25);
        if (this.aerin) {
          this.aerin.render(ctx, 420 + (t - 5.7) * 28, 560, 2.0, 'WORK');
        }
        sceneText = 'Now Aerin, a young alchemist, has arrived to awaken the Eternal Geyser.';
      } else {
        // Scene 5-6: Device illuminates & Title GEYSER ALEMBIC reveals
        const reveal = clamp((t - 7.8) / 1.4, 0, 1);
        this.drawThemeBackdrop(ctx, 'eternal', 0, 0.18);
        if (this.aerin) {
          this.aerin.render(ctx, 480, 560, 2.0, 'VICTORY');
        }
        ctx.save();
        ctx.globalAlpha = reveal;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 64px "Georgia", "Trebuchet MS", serif';
        ctx.fillText('GEYSER ALEMBIC', 640, 220);
        ctx.fillStyle = '#bae6fd';
        ctx.font = 'bold 16px Consolas, monospace';
        ctx.fillText('LOST ALCHEMIST — SECRETS OF THE GEYSER KINGDOM', 640, 260);
        ctx.restore();
      }

      if (sceneText) {
        ctx.save();
        HUD.roundRect(ctx, 180, 610, 920, 54, 12);
        ctx.fillStyle = 'rgba(6, 12, 22, 0.82)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(212, 163, 89, 0.6)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'italic 19px "Georgia", "Trebuchet MS", serif';
        ctx.fillText(sceneText, 640, 643, 880);
        ctx.restore();
      }

      // Skip prompt
      ctx.save();
      ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
      ctx.font = 'bold 12px Consolas, monospace';
      ctx.textAlign = 'right';
      ctx.fillText('Click or press any key to Skip Intro >>', 1246, 36);
      ctx.restore();
    }

    renderOverlayScreen(ctx, state) {
      const gs = state.gameState;
      const unlockedLevel = this.stateRef.unlockedLevel;

      if (gs !== Physics.GAME_STATES.MENU && gs !== Physics.GAME_STATES.LEVEL_SELECT && gs !== Physics.GAME_STATES.VICTORY) {
        ctx.fillStyle = 'rgba(5, 11, 20, 0.65)';
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      }

      if (gs === Physics.GAME_STATES.MENU) {
        if (this.introTimer < this.introDuration) {
          this.renderCinematicOpening(ctx);
          return;
        }

        // Full-Screen Illustrated Main Menu (no bulky center dashboard!)
        // Soft atmospheric gradient scrim only on right side behind menu buttons
        const rightScrim = ctx.createLinearGradient(560, 0, 1280, 0);
        rightScrim.addColorStop(0, 'rgba(6, 14, 26, 0)');
        rightScrim.addColorStop(0.55, 'rgba(6, 14, 26, 0.65)');
        rightScrim.addColorStop(1, 'rgba(6, 14, 26, 0.85)');
        ctx.fillStyle = rightScrim;
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

        // Heroic large animated Aerin on the left valley path
        if (this.aerin) {
          this.aerin.render(ctx, 320, 650, 2.75, 'IDLE');
        }

        // Gilded Fantasy Title Crest at top-right/center-right
        ctx.save();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#bae6fd';
        ctx.font = 'bold 14px Consolas, monospace';
        ctx.fillText('LOST ALCHEMIST — SECRETS OF THE GEYSER KINGDOM', 925, 112);

        const titleGlow = ctx.createRadialGradient(925, 165, 10, 925, 165, 260);
        titleGlow.addColorStop(0, 'rgba(250, 204, 21, 0.28)');
        titleGlow.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = titleGlow;
        ctx.fillRect(640, 95, 570, 140);

        // Dark outline shadow for crisp readability over painted sky
        ctx.fillStyle = 'rgba(6, 12, 22, 0.78)';
        ctx.font = 'bold 58px "Georgia", "Trebuchet MS", serif';
        ctx.fillText('GEYSER ALEMBIC', 927, 174);
        ctx.fillStyle = '#fde68a';
        ctx.fillText('GEYSER ALEMBIC', 925, 172);

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '15px "Trebuchet MS", sans-serif';
        this.drawWrappedText(
          ctx,
          'Master geothermal steam, condensation, and purity to restore five ancient basins and awaken the Eternal Geyser.',
          925,
          216,
          440,
          22,
          2
        );
        ctx.restore();

        this.drawButton(ctx, 750, 292, 350, 58, 'PLAY', true);
        this.drawButton(ctx, 750, 366, 350, 52, 'LEVEL SELECT', false);
        this.drawButton(ctx, 750, 434, 168, 48, 'HOW TO PLAY', false);
        this.drawButton(ctx, 932, 434, 168, 48, 'SETTINGS', false);
      } else if (gs === Physics.GAME_STATES.INSTRUCTIONS) {
        HUD.drawFantasyPanel(ctx, 160, 62, 960, 590, 20);
        if (this.aerin) {
          this.aerin.render(ctx, 240, 238, 1.28, 'WORK');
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
        HUD.drawFantasyPanel(ctx, 330, 140, 620, 430, 20, '#c084fc');

        const pedGlow = ctx.createRadialGradient(640, 305, 8, 640, 305, 80);
        pedGlow.addColorStop(0, 'rgba(192, 132, 252, 0.55)');
        pedGlow.addColorStop(1, 'rgba(192, 132, 252, 0)');
        ctx.fillStyle = pedGlow;
        ctx.beginPath();
        ctx.arc(640, 305, 80, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#a855f7';
        ctx.strokeStyle = '#fae8ff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(640, 305 + Math.sin(this.visualTime * 4) * 4, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (this.aerin) {
          this.aerin.render(ctx, 418, 410, 1.35, 'VICTORY');
        }

        ctx.textAlign = 'center';
        ctx.fillStyle = '#c084fc';
        ctx.font = 'bold 13px Consolas, monospace';
        ctx.fillText(`BASIN ${state.currentLevel} RESTORED`, 650, 184);
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 34px "Georgia", "Trebuchet MS", serif';
        ctx.fillText('PURE ELIXIR ISOLATED!', 650, 228);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '16px "Trebuchet MS", sans-serif';
        ctx.fillText(
          `Elixirs: ${state.completedElixirs}/${state.requiredElixirs}  |  Score: ${state.score} (+${state.levelScoreEarned})`,
          650,
          392
        );
        ctx.textAlign = 'left';

        this.drawButton(ctx, 470, 430, 340, 54, `NEXT: LEVEL ${state.currentLevel + 1}`, true);
        this.drawButton(ctx, 470, 496, 162, 46, 'REPLAY [R]', false);
        this.drawButton(ctx, 648, 496, 162, 46, 'WORLD MAP', false);
      } else if (gs === Physics.GAME_STATES.GAME_OVER) {
        HUD.drawFantasyPanel(ctx, 340, 165, 600, 380, 20, '#ef4444');
        if (this.aerin) {
          this.aerin.render(ctx, 404, 390, 1.25, 'OVERHEAT');
        }

        ctx.textAlign = 'center';
        ctx.fillStyle = '#fca5a5';
        ctx.font = 'bold 13px Consolas, monospace';
        ctx.fillText('THERMAL CONTAINMENT FAILURE', 670, 210);
        ctx.fillStyle = '#f87171';
        ctx.font = 'bold 34px "Georgia", "Trebuchet MS", serif';
        ctx.fillText('FLASK SHATTERED!', 670, 254);
        ctx.fillStyle = '#f1f5f9';
        ctx.font = '15px "Trebuchet MS", sans-serif';
        ctx.fillText(state.gameOverReason || 'A flask overheated.', 670, 304, 410);
        ctx.fillStyle = '#fde68a';
        ctx.font = '14px Consolas, monospace';
        ctx.fillText(`Score: ${state.score} | Press SPACE to Vent & C to Cool`, 670, 348, 420);
        ctx.textAlign = 'left';

        this.drawButton(ctx, 470, 404, 340, 54, 'INSTANT RESTART [R]', true);
        this.drawButton(ctx, 470, 472, 162, 46, 'WORLD MAP', false);
        this.drawButton(ctx, 648, 472, 162, 46, 'MAIN MENU', false);
      } else if (gs === Physics.GAME_STATES.VICTORY) {
        // Full cinematic restoration ending over the illuminated Eternal Geyser!
        const beamGrad = ctx.createRadialGradient(640, 260, 20, 640, 260, 460);
        beamGrad.addColorStop(0, 'rgba(250, 204, 21, 0.32)');
        beamGrad.addColorStop(0.5, 'rgba(192, 132, 252, 0.16)');
        beamGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = beamGrad;
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

        HUD.drawFantasyPanel(ctx, 270, 110, 740, 480, 22, '#fde68a');

        // 5 Illuminated Kingdom Beacons
        ['#10b981', '#22d3ee', '#f97316', '#d97706', '#fde047'].forEach((col, i) => {
          const bx = 520 + i * 60;
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(bx, 154, 9 + Math.sin(this.visualTime * 4 + i) * 2, 0, Math.PI * 2);
          ctx.fill();
        });

        if (this.aerin) {
          this.aerin.render(ctx, 352, 545, 1.7, 'VICTORY');
        }

        ctx.textAlign = 'center';
        ctx.fillStyle = '#5ce1e6';
        ctx.font = 'bold 14px Consolas, monospace';
        ctx.fillText('THE LOST GEYSER KINGDOM IS RESTORED', 665, 202);
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 42px "Georgia", "Trebuchet MS", serif';
        ctx.fillText('THE ETERNAL ELIXIR!', 665, 254);
        ctx.fillStyle = '#e9d5ff';
        ctx.font = '16px "Trebuchet MS", sans-serif';
        this.drawWrappedText(
          ctx,
          'The Eternal Geyser shines across all five basins! Ancient machinery hums with life once more as Aerin celebrates the legendary elixir.',
          665,
          302,
          490,
          24,
          3
        );
        ctx.fillStyle = '#86efac';
        ctx.font = 'bold 28px Consolas, monospace';
        ctx.fillText(`FINAL SCORE: ${state.score}`, 665, 404);
        ctx.textAlign = 'left';

        this.drawButton(ctx, 470, 448, 340, 54, 'PLAY AGAIN (LEVEL 1)', true);
        this.drawButton(ctx, 470, 514, 162, 46, 'WORLD MAP', false);
        this.drawButton(ctx, 648, 514, 162, 46, 'MAIN MENU', false);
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
