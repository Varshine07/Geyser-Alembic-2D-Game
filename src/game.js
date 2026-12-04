(function (global) {
  'use strict';

  const ns = (global.G1031 = global.G1031 || {});
  const Levels = ns.Levels || (typeof require === 'function' ? require('./levels.js') : null);
  const Physics = ns.Physics || (typeof require === 'function' ? require('./physics.js') : null);
  const ParticleSystem = ns.ParticleSystem || (typeof require === 'function' ? require('./particles.js') : null);
  const AudioEngine = ns.AudioEngine || (typeof require === 'function' ? require('./audio.js') : null);
  const Controls = ns.Controls || (typeof require === 'function' ? require('./controls.js') : null);

  const STORAGE_KEY = 'g1031_geyser_alembic_progress_v1';

  /**
   * High-level Game Controller managing progression, instant restart,
   * screen transitions, and persistent level unlocks.
   */
  class GameController {
    constructor(canvas) {
      this.canvas = canvas;
      this.particles = new ParticleSystem();
      this.audio = new AudioEngine();
      const saved = this.loadProgress();

      this.stateRef = {
        unlockedLevel: saved.unlockedLevel,
        completedUpTo: saved.completedUpTo,
        storyIntroSeen: Boolean(saved.storyIntroSeen),
        introLevelId: 1,
        settingsReturnState: Physics.GAME_STATES.MENU,
        settingsTab: 0,
        animIntensity: saved.settings ? saved.settings.animIntensity : 0.85,
        state: Physics.createLevelState(1, {
          gameState: Physics.GAME_STATES.MENU,
          score: 0,
          unlockedLevel: saved.unlockedLevel,
        }),
      };

      if (saved.settings) {
        if (typeof saved.settings.musicVolume === 'number' && typeof this.audio.setMusicVolume === 'function') {
          this.audio.setMusicVolume(saved.settings.musicVolume);
        }
        if (typeof saved.settings.musicEnabled === 'boolean' && typeof this.audio.setMusicEnabled === 'function') {
          this.audio.setMusicEnabled(saved.settings.musicEnabled);
        }
        if (typeof saved.settings.sfxVolume === 'number') this.audio.setSfxVolume(saved.settings.sfxVolume);
        if (typeof saved.settings.muted === 'boolean') this.audio.muted = saved.settings.muted;
        if (typeof this.audio._syncSfxGain === 'function') this.audio._syncSfxGain();
        if (typeof this.audio._syncMusicGain === 'function') this.audio._syncMusicGain();
      }

      this.engine = new ns.GameEngine(canvas, this.stateRef, this.particles, this.audio);
      if (saved.storyIntroSeen) {
        this.engine.introTimer = this.engine.introDuration;
      }
      this.engine.onStoryComplete = () => {
        this.stateRef.storyIntroSeen = true;
        this.saveProgress();
      };
      if (saved.settings && typeof saved.settings.shakeEnabled === 'boolean') {
        this.engine.shakeEnabled = saved.settings.shakeEnabled;
      }
      this.detachControls = Controls.attachControls(canvas, this, this.engine);
    }

    loadProgress() {
      try {
        if (typeof localStorage !== 'undefined') {
          const raw = localStorage.getItem(STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed.unlockedLevel === 'number') {
              const unlockedLevel = Math.max(1, Math.min(Levels.TOTAL_LEVELS, parsed.unlockedLevel));
              const completedUpTo =
                typeof parsed.completedUpTo === 'number'
                  ? Math.max(0, Math.min(Levels.TOTAL_LEVELS, parsed.completedUpTo))
                  : Math.max(0, unlockedLevel - 1);
              const storyIntroSeen = Boolean(parsed.storyIntroSeen);
              return { unlockedLevel, completedUpTo, storyIntroSeen, settings: parsed.settings || null };
            }
          }
        }
      } catch (_) {}
      return { unlockedLevel: 1, completedUpTo: 0, storyIntroSeen: false, settings: null };
    }

    saveProgress() {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
              unlockedLevel: this.stateRef.unlockedLevel,
              completedUpTo: this.stateRef.completedUpTo || 0,
              storyIntroSeen: Boolean(this.stateRef.storyIntroSeen),
              settings: {
                musicVolume: typeof this.audio.musicVolume === 'number' ? this.audio.musicVolume : 0.65,
                musicEnabled: typeof this.audio.musicEnabled === 'boolean' ? this.audio.musicEnabled : true,
                sfxVolume: this.audio.sfxVolume,
                muted: this.audio.muted,
                animIntensity: this.stateRef.animIntensity,
                shakeEnabled: this.engine ? this.engine.shakeEnabled : true,
              },
            })
          );
        }
      } catch (_) {}
    }

    start() {
      this.engine.start();
    }

    startLevel(levelId, resetScore = false) {
      const targetLevel = Math.max(1, Math.min(Levels.TOTAL_LEVELS, levelId));
      const carryScore = resetScore ? 0 : this.stateRef.state.score;
      this.particles.clear();
      this.engine.heldFlowDir = 0;
      this.engine.shakeTime = 0;
      if (this.engine.triggerTransition) this.engine.triggerTransition();
      this.stateRef.state = Physics.createLevelState(targetLevel, {
        gameState: Physics.GAME_STATES.PLAYING,
        score: carryScore,
        unlockedLevel: this.stateRef.unlockedLevel,
      });
      if (this.engine.aerin) this.engine.aerin.resetForLevel(this.stateRef.state);
      this.audio.playTransition();
    }

    restartLevel() {
      const cur = this.stateRef.state;
      const baseScore = Math.max(0, cur.score - cur.levelScoreEarned);
      this.particles.clear();
      this.engine.heldFlowDir = 0;
      this.engine.shakeTime = 0;
      this.stateRef.state = Physics.createLevelState(cur.currentLevel, {
        gameState: Physics.GAME_STATES.PLAYING,
        score: baseScore,
        unlockedLevel: this.stateRef.unlockedLevel,
      });
      if (this.engine.aerin) this.engine.aerin.resetForLevel(this.stateRef.state);
      this.audio.playValve();
    }

    nextLevel() {
      const cur = this.stateRef.state;
      const next = Math.min(Levels.TOTAL_LEVELS, cur.currentLevel + 1);
      this.stateRef.unlockedLevel = Math.max(this.stateRef.unlockedLevel, next);
      this.stateRef.completedUpTo = Math.max(this.stateRef.completedUpTo || 0, cur.currentLevel);
      this.saveProgress();
      this.startLevel(next, false);
    }

    togglePause() {
      const state = this.stateRef.state;
      if (state.gameState === Physics.GAME_STATES.PLAYING) {
        state.gameState = Physics.GAME_STATES.PAUSED;
        this.engine.heldFlowDir = 0;
      } else if (state.gameState === Physics.GAME_STATES.PAUSED) {
        state.gameState = Physics.GAME_STATES.PLAYING;
      }
    }

    openMenu() {
      this.engine.heldFlowDir = 0;
      this.engine.introTimer = this.engine.introDuration;
      this.stateRef.state.gameState = Physics.GAME_STATES.MENU;
    }

    openLevelSelect() {
      const cur = this.stateRef.state;
      this.stateRef.unlockedLevel = Math.max(this.stateRef.unlockedLevel, cur.unlockedLevel || 1);
      this.saveProgress();
      this.engine.heldFlowDir = 0;
      cur.gameState = Physics.GAME_STATES.LEVEL_SELECT;
      if (this.engine.worldMap) {
        this.engine.worldMap.onOpen(this.stateRef.unlockedLevel);
      }
    }

    handleAction(action, payload) {
      const state = this.stateRef.state;
      // Sync unlocked level whenever physics unlocks next level
      if (state.unlockedLevel > this.stateRef.unlockedLevel) {
        this.stateRef.unlockedLevel = state.unlockedLevel;
        this.saveProgress();
      }

      switch (action) {
        case 'START_CAMPAIGN':
          this.startLevel(1, true);
          break;
        case 'OPEN_LEVEL_INTRO': {
          const lvl = Math.max(1, Math.min(Levels.TOTAL_LEVELS, Number(payload) || 1));
          this.engine.heldFlowDir = 0;
          if (this.engine.triggerTransition) this.engine.triggerTransition();
          this.stateRef.introLevelId = lvl;
          this.audio.playClick();
          state.gameState = Physics.GAME_STATES.LEVEL_INTRO;
          break;
        }
        case 'START_LEVEL':
          this.startLevel(payload, state.gameState === Physics.GAME_STATES.VICTORY);
          break;
        case 'NEXT_LEVEL':
          this.nextLevel();
          break;
        case 'RESTART':
          this.restartLevel();
          break;
        case 'RESUME':
        case 'PAUSE':
          this.togglePause();
          break;
        case 'OPEN_MENU':
        case 'MENU':
          if (this.engine.triggerTransition) this.engine.triggerTransition();
          this.audio.playClick();
          this.openMenu();
          break;
        case 'SKIP_STORY_INTRO':
          if (this.audio && typeof this.audio.stopCinematicAudio === 'function') {
            this.audio.stopCinematicAudio();
          }
          this.stateRef.storyIntroSeen = true;
          this.saveProgress();
          this.engine.introTimer = this.engine.introDuration;
          if (this.engine.triggerTransition) this.engine.triggerTransition();
          this.audio.playClick();
          state.gameState = Physics.GAME_STATES.MENU;
          break;
        case 'ADVANCE_STORY_SCENE':
          if (this.engine && this.engine.storyIntro) {
            const done = this.engine.storyIntro.advanceScene(this.audio);
            if (done) {
              this.handleAction('SKIP_STORY_INTRO');
            }
          }
          break;
        case 'REPLAY_STORY_INTRO':
          this.engine.heldFlowDir = 0;
          if (this.engine.triggerTransition) this.engine.triggerTransition();
          if (this.engine.storyIntro) this.engine.storyIntro.reset(this.audio);
          this.audio.playClick();
          state.gameState = Physics.GAME_STATES.STORY_INTRO;
          break;
        case 'OPEN_INSTRUCTIONS':
          this.engine.heldFlowDir = 0;
          if (this.engine.triggerTransition) this.engine.triggerTransition();
          this.audio.playClick();
          state.gameState = Physics.GAME_STATES.INSTRUCTIONS;
          break;
        case 'OPEN_SETTINGS':
          this.engine.heldFlowDir = 0;
          if (this.engine.triggerTransition) this.engine.triggerTransition();
          this.stateRef.settingsReturnState =
            state.gameState === Physics.GAME_STATES.PAUSED ? Physics.GAME_STATES.PAUSED : Physics.GAME_STATES.MENU;
          this.audio.playClick();
          state.gameState = Physics.GAME_STATES.SETTINGS;
          break;
        case 'CLOSE_SETTINGS':
        case 'APPLY_SETTINGS':
          this.saveProgress();
          if (this.engine.triggerTransition) this.engine.triggerTransition();
          this.audio.playClick();
          state.gameState = this.stateRef.settingsReturnState || Physics.GAME_STATES.MENU;
          break;
        case 'DEFAULT_SETTINGS':
          this.audio.resetDefaults();
          this.stateRef.animIntensity = 0.85;
          this.engine.shakeEnabled = true;
          this.saveProgress();
          this.audio.playClick();
          break;
        case 'SET_SETTINGS_TAB':
          this.stateRef.settingsTab = Math.max(0, Math.min(2, Number(payload) || 0));
          this.audio.playClick();
          break;
        case 'SET_MUSIC_VOLUME':
          if (typeof this.audio.setMusicVolume === 'function') {
            this.audio.setMusicVolume(payload);
          }
          this.saveProgress();
          break;
        case 'SET_SFX_VOLUME':
          this.audio.setSfxVolume(payload);
          this.saveProgress();
          break;
        case 'SET_ANIM_INTENSITY': {
          const val = Math.max(0, Math.min(1, Number(payload)));
          this.stateRef.animIntensity = val;
          this.engine.shakeEnabled = val > 0.2;
          this.saveProgress();
          break;
        }
        case 'OPEN_CREDITS':
          this.engine.heldFlowDir = 0;
          if (this.engine.triggerTransition) this.engine.triggerTransition();
          this.audio.playClick();
          state.gameState = Physics.GAME_STATES.CREDITS;
          break;
        case 'SKIP_INTRO':
          this.engine.skipIntro();
          this.audio.playClick();
          break;
        case 'OPEN_LEVEL_SELECT':
          if (this.engine.triggerTransition) this.engine.triggerTransition();
          this.audio.playClick();
          this.openLevelSelect();
          break;
        case 'TOGGLE_MUSIC':
          if (typeof this.audio.toggleMusic === 'function') {
            this.audio.toggleMusic();
          }
          this.saveProgress();
          this.audio.playClick();
          break;
        case 'TOGGLE_MUTE':
          this.audio.toggleMute();
          this.saveProgress();
          this.audio.playClick();
          break;
        case 'TOGGLE_SHAKE':
          this.engine.shakeEnabled = !this.engine.shakeEnabled;
          this.stateRef.animIntensity = this.engine.shakeEnabled ? 0.85 : 0;
          this.saveProgress();
          this.audio.playClick();
          break;
        case 'RESET_PROGRESS':
          this.stateRef.unlockedLevel = 1;
          this.stateRef.completedUpTo = 0;
          this.stateRef.state.unlockedLevel = 1;
          this.stateRef.state.score = 0;
          this.saveProgress();
          if (this.engine.worldMap) this.engine.worldMap.onOpen(1);
          this.audio.playClick();
          break;
        case 'SELECT_MACHINE':
          Physics.selectMachine(state, payload);
          this.audio.playValve();
          break;
        case 'FLOW_UP':
          Physics.adjustSteamFlow(state, 5);
          this.engine.handleSimulationEvents(state);
          break;
        case 'FLOW_DOWN':
          Physics.adjustSteamFlow(state, -5);
          this.engine.handleSimulationEvents(state);
          break;
        case 'VENT':
          Physics.activateVent(state);
          this.engine.handleSimulationEvents(state);
          break;
        case 'COOL':
          Physics.activateCooling(state);
          this.engine.handleSimulationEvents(state);
          break;
        default:
          break;
      }
    }
  }

  ns.GameController = GameController;

  // Auto-bootstrap in browser
  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
      const canvas = document.getElementById('gameCanvas');
      if (canvas) {
        const controller = new GameController(canvas);
        controller.start();
        ns.controller = controller;
      }
    });
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { GameController, STORAGE_KEY };
  }
})(typeof window !== 'undefined' ? window : globalThis);
