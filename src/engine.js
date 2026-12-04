(function (global) {
  'use strict';

  const ns = (global.G1031 = global.G1031 || {});
  const Collision = ns.Collision || (typeof require === 'function' ? require('./collision.js') : null);
  const Levels = ns.Levels || (typeof require === 'function' ? require('./levels.js') : null);
  const Physics = ns.Physics || (typeof require === 'function' ? require('./physics.js') : null);
  const HUD = ns.HUD || (typeof require === 'function' ? require('./hud.js') : null);
  const AerinCharacter = ns.AerinCharacter || (typeof require === 'function' ? require('./character.js') : null);
  const Machinery = ns.Machinery || (typeof require === 'function' ? require('./machinery.js') : null);
  const WorldMapModule = ns.WorldMap
    ? { WorldMap: ns.WorldMap, REGIONS: ns.WORLD_MAP_NODES }
    : (typeof require === 'function' ? require('./worldmap.js') : null);
  const WorldMap = WorldMapModule ? WorldMapModule.WorldMap : null;
  const StoryIntroModule = ns.StoryIntro
    ? { StoryIntro: ns.StoryIntro }
    : (typeof require === 'function' ? require('./story-intro.js') : null);
  const StoryIntro = StoryIntroModule ? StoryIntroModule.StoryIntro : null;
  const Screens = ns.Screens || (typeof require === 'function' ? require('./screens.js') : null);

  const LOGICAL_WIDTH = 1280;
  const LOGICAL_HEIGHT = 720;
  const clamp = Collision.clamp;

  const BG_SOURCES = {
    citadel: 'assets/backgrounds/kingdom-citadel.png',
    emerald: 'assets/backgrounds/emerald-springs.png',
    crystal: 'assets/backgrounds/crystal-caverns.png',
    inferno: 'assets/backgrounds/inferno-basin.png',
    works: 'assets/backgrounds/forgotten-alchemy-works.png',
    eternal: 'assets/backgrounds/eternal-geyser.png',
  };

  const WORLD_MAP_NODES = WorldMapModule && WorldMapModule.REGIONS ? WorldMapModule.REGIONS : [
    { id: 1, x: 186, y: 532, accent: '#34d399', theme: 'emerald' },
    { id: 2, x: 384, y: 306, accent: '#22d3ee', theme: 'crystal' },
    { id: 3, x: 645, y: 516, accent: '#fb923c', theme: 'inferno' },
    { id: 4, x: 906, y: 288, accent: '#fbbf24', theme: 'works' },
    { id: 5, x: 1128, y: 522, accent: '#fde047', theme: 'eternal' },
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
  function getScreenHitboxes(state, unlockedLevel, stateRef = null) {
    const gs = state.gameState;
    if (gs === Physics.GAME_STATES.LEVEL_SELECT) {
      const boxes = [];
      for (let i = 0; i < WORLD_MAP_NODES.length; i++) {
        const node = WORLD_MAP_NODES[i];
        if (node.id <= unlockedLevel) {
          boxes.push({
            id: `lvl_card_${node.id}`,
            action: 'OPEN_LEVEL_INTRO',
            payload: node.id,
            x: node.x - 94,
            y: node.y - 68,
            width: 188,
            height: 126,
          });
        }
      }
      boxes.push({ id: 'lvl_back', action: 'OPEN_MENU', x: 26, y: 654, width: 190, height: 46 });
      return boxes;
    }

    if (Screens && typeof Screens.getHitboxes === 'function') {
      return Screens.getHitboxes(state, stateRef || { unlockedLevel, introLevelId: 1, settingsTab: 0 });
    }
    return [];
  }

  class GameEngine {
    constructor(canvas, stateRef, particleSystem, audioEngine) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.stateRef = stateRef;
      this.particles = particleSystem;
      this.audio = audioEngine;
      this.aerin = AerinCharacter ? new AerinCharacter() : null;
      this.worldMap = WorldMap ? new WorldMap() : null;
      this.storyIntro = StoryIntro ? new StoryIntro() : null;
      this.onStoryComplete = null;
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
      this.transitionAlpha = 0.55;
      const state = this.stateRef && this.stateRef.state;
      if (
        state &&
        state.gameState === Physics.GAME_STATES.MENU &&
        this.stateRef &&
        !this.stateRef.storyIntroSeen &&
        this.storyIntro
      ) {
        this.storyIntro.reset(this.audio);
        state.gameState = Physics.GAME_STATES.STORY_INTRO;
      }
    }

    completeStoryIntro() {
      const state = this.stateRef && this.stateRef.state;
      if (this.audio && typeof this.audio.stopCinematicAudio === 'function') {
        this.audio.stopCinematicAudio();
      }
      if (this.stateRef) {
        this.stateRef.storyIntroSeen = true;
      }
      if (typeof this.onStoryComplete === 'function') {
        this.onStoryComplete();
      }
      this.introTimer = this.introDuration;
      this.transitionAlpha = 0.72;
      if (state) {
        state.gameState = Physics.GAME_STATES.MENU;
      }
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
        if (this.introTimer >= this.introDuration && !this.stateRef.storyIntroSeen && this.storyIntro) {
          this.storyIntro.reset(this.audio);
          state.gameState = Physics.GAME_STATES.STORY_INTRO;
          this.transitionAlpha = 0.65;
        }
      } else if (state.gameState === Physics.GAME_STATES.STORY_INTRO && this.storyIntro) {
        const storyDone = this.storyIntro.update(dt, this.audio);
        if (storyDone) {
          this.completeStoryIntro();
        }
      }
      if (this.transitionAlpha > 0) {
        this.transitionAlpha = Math.max(0, this.transitionAlpha - dt * 1.8);
      }

      if (this.audio && typeof this.audio.syncMusicForScreen === 'function') {
        this.audio.syncMusicForScreen(state.gameState, state.currentLevel);
      }
      if (this.audio && typeof this.audio.updateAmbientMusic === 'function') {
        this.audio.updateAmbientMusic(dt, state.gameState);
      }

      if (state.gameState === Physics.GAME_STATES.LEVEL_SELECT && this.worldMap) {
        this.worldMap.update(dt, this.stateRef.unlockedLevel, this.pointerX, this.pointerY);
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
        if (
          this.audio &&
          typeof this.audio.playCondense === 'function' &&
          state.machines.some((m) => !m.routeBlocked && m.condensation > 8 && m.steamFlow >= 12)
        ) {
          this.audio.playCondense();
        }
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
            this.stateRef.completedUpTo = Math.max(
              this.stateRef.completedUpTo || 0,
              ev.type === 'game_victory' ? Levels.TOTAL_LEVELS : state.currentLevel
            );
            try {
              if (typeof localStorage !== 'undefined') {
                const key = 'g1031_geyser_alembic_progress_v1';
                let existing = {};
                try {
                  existing = JSON.parse(localStorage.getItem(key) || '{}') || {};
                } catch (_) {
                  existing = {};
                }
                localStorage.setItem(
                  key,
                  JSON.stringify({
                    ...existing,
                    unlockedLevel: this.stateRef.unlockedLevel,
                    completedUpTo: this.stateRef.completedUpTo,
                    storyIntroSeen: Boolean(this.stateRef.storyIntroSeen || existing.storyIntroSeen),
                  })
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
          citadel: '#1d3c68',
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

      if (
        (state && state.gameState === Physics.GAME_STATES.MENU && this.introTimer < this.introDuration) ||
        (state && state.gameState === Physics.GAME_STATES.STORY_INTRO)
      ) {
        ctx.fillStyle = '#070c16';
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
        return;
      }

      if (state && (state.gameState === Physics.GAME_STATES.VICTORY || state.gameState === Physics.GAME_STATES.CREDITS)) {
        this.drawThemeBackdrop(ctx, 'citadel', px * 0.4, 0.08);
        return;
      }

      const isMenuBg =
        state &&
        (state.gameState === Physics.GAME_STATES.MENU ||
          state.gameState === Physics.GAME_STATES.INSTRUCTIONS ||
          state.gameState === Physics.GAME_STATES.SETTINGS);

      const theme = isMenuBg ? 'citadel' : (state && state.levelConfig && state.levelConfig.theme) || 'emerald';
      this.drawThemeBackdrop(ctx, theme, px, isMenuBg ? 0.06 : 0.1);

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
      // Subtle localized atmospheric contrast behind equipment without boxing in scenery
      const stageShade = ctx.createRadialGradient(640, 380, 140, 640, 380, 620);
      stageShade.addColorStop(0, 'rgba(6, 14, 24, 0.22)');
      stageShade.addColorStop(1, 'rgba(6, 14, 24, 0)');
      ctx.fillStyle = stageShade;
      ctx.fillRect(0, 64, LOGICAL_WIDTH, 580);

      this.renderRoutes(ctx, state);
      this.renderGeysers(ctx, state);
      if (Machinery && typeof Machinery.renderSteampunkManifoldDeck === 'function') {
        Machinery.renderSteampunkManifoldDeck(ctx, state);
      }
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
      if (this.worldMap) {
        const completedUpTo = Math.max(
          this.stateRef.completedUpTo || 0,
          Math.max(0, unlockedLevel - 1)
        );
        this.worldMap.render(ctx, this, unlockedLevel, completedUpTo);
      }
    }

    renderCinematicOpening(ctx) {
      if (Screens && typeof Screens.renderCinematicOpening === 'function') {
        Screens.renderCinematicOpening(ctx, this);
      }
    }

    renderOverlayScreen(ctx, state) {
      const gs = state.gameState;
      const unlockedLevel = this.stateRef.unlockedLevel;

      if (gs === Physics.GAME_STATES.STORY_INTRO && this.storyIntro) {
        this.storyIntro.render(ctx, this, Screens);
        return;
      }

      if (
        gs !== Physics.GAME_STATES.MENU &&
        gs !== Physics.GAME_STATES.STORY_INTRO &&
        gs !== Physics.GAME_STATES.LEVEL_SELECT &&
        gs !== Physics.GAME_STATES.LEVEL_INTRO &&
        gs !== Physics.GAME_STATES.VICTORY &&
        gs !== Physics.GAME_STATES.CREDITS
      ) {
        ctx.fillStyle = 'rgba(5, 11, 20, 0.58)';
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      }

      if (gs === Physics.GAME_STATES.MENU) {
        if (this.introTimer < this.introDuration) {
          this.renderCinematicOpening(ctx);
          return;
        }
        if (Screens) Screens.renderMainMenu(ctx, this, unlockedLevel);
      } else if (gs === Physics.GAME_STATES.LEVEL_SELECT) {
        this.renderWorldMap(ctx, unlockedLevel);
      } else if (gs === Physics.GAME_STATES.LEVEL_INTRO) {
        if (Screens) Screens.renderLevelIntro(ctx, this, this.stateRef);
      } else if (gs === Physics.GAME_STATES.INSTRUCTIONS) {
        if (Screens) Screens.renderInstructions(ctx, this);
      } else if (gs === Physics.GAME_STATES.SETTINGS) {
        if (Screens) Screens.renderSettings(ctx, this, this.stateRef, unlockedLevel);
      } else if (gs === Physics.GAME_STATES.PAUSED) {
        if (Screens) Screens.renderPause(ctx, this);
      } else if (gs === Physics.GAME_STATES.LEVEL_COMPLETE) {
        if (Screens) Screens.renderLevelComplete(ctx, this, state);
      } else if (gs === Physics.GAME_STATES.GAME_OVER) {
        if (Screens) Screens.renderGameOver(ctx, this, state);
      } else if (gs === Physics.GAME_STATES.VICTORY) {
        if (Screens) Screens.renderVictory(ctx, this, state);
      } else if (gs === Physics.GAME_STATES.CREDITS) {
        if (Screens) Screens.renderCredits(ctx, this);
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
