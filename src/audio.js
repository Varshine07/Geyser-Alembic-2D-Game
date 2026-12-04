(function (global) {
  'use strict';

  const ns = (global.G1031 = global.G1031 || {});

  const MUSIC_TRACKS = {
    opening: { url: 'assets/sounds/music/opening-theme.mp3', loop: false },
    main_menu: { url: 'assets/sounds/music/main-menu-theme.mp3', loop: true },
    level_1: { url: 'assets/sounds/music/emerald-springs.mp3', loop: true },
    level_2: { url: 'assets/sounds/music/crystal-caverns.mp3', loop: true },
    level_3: { url: 'assets/sounds/music/inferno-basin.mp3', loop: true },
    level_4: { url: 'assets/sounds/music/forgotten-alchemy-works.mp3', loop: true },
    level_5: { url: 'assets/sounds/music/eternal-geyser.mp3', loop: true },
    victory: { url: 'assets/sounds/music/victory-theme.mp3', loop: false },
    game_over: { url: 'assets/sounds/music/game-over-theme.mp3', loop: false },
    final_ending: { url: 'assets/sounds/music/final-ending-theme.mp3', loop: false },
    credits: { url: 'assets/sounds/music/credits-theme.mp3', loop: true },
  };

  const EFFECT_TRACKS = {
    button_click: 'assets/sounds/effects/button-click.mp3',
    steam_release: 'assets/sounds/effects/steam-release.mp3',
    pressure_vent: 'assets/sounds/effects/pressure-vent.mp3',
    cooling: 'assets/sounds/effects/cooling.mp3',
    condensation: 'assets/sounds/effects/condensation.mp3',
    elixir_collection: 'assets/sounds/effects/elixir-collection.mp3',
    geyser_eruption: 'assets/sounds/effects/geyser-eruption.mp3',
    level_complete: 'assets/sounds/effects/level-complete.mp3',
  };

  /**
   * Central AudioManager handling MP3 soundtrack caching, seamless looping,
   * crossfades, pause/resume, volume/mute controls, autoplay unlock, and
   * clear error reporting for missing audio assets.
   */
  class AudioManager {
    constructor(options = {}) {
      this.ctx = null;
      this.musicMasterGain = null;
      this.sfxMasterGain = null;

      this.muted = false;
      this.musicEnabled = true;
      this.sfxVolume = 0.78;
      this.musicVolume = 0.72;

      this.unlocked = false;
      this.paused = false;
      this.currentTrackKey = null;
      this.pendingTrack = null;

      this.activeSlot = null;
      this.fadingSlots = [];
      this._transitionToken = 0;

      this.bufferCache = new Map();
      this.pendingLoads = new Map();
      this.loadErrors = [];
      this.onError = typeof options.onError === 'function' ? options.onError : null;
      this.preloadStarted = false;

      this.lastAlarmAt = 0;
      this.lastValveAt = 0;
      this.musicTimer = 0;
    }

    ensureContext() {
      if (typeof window === 'undefined') return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.musicMasterGain = this.ctx.createGain();
        this.sfxMasterGain = this.ctx.createGain();
        this.musicMasterGain.connect(this.ctx.destination);
        this.sfxMasterGain.connect(this.ctx.destination);
        this._syncMasterGains();
      }
      return this.ctx;
    }

    _syncMasterGains() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const targetMusic = this.musicEnabled && !this.paused ? this.musicVolume * 0.52 : 0;
      const targetSfx = !this.muted ? this.sfxVolume : 0;
      if (this.musicMasterGain) {
        this.musicMasterGain.gain.cancelScheduledValues(now);
        this.musicMasterGain.gain.setTargetAtTime(targetMusic, now, 0.04);
      }
      if (this.sfxMasterGain) {
        this.sfxMasterGain.gain.cancelScheduledValues(now);
        this.sfxMasterGain.gain.setTargetAtTime(targetSfx, now, 0.02);
      }
    }

    unlock() {
      if (typeof window === 'undefined') return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        ctx.resume()
          .then(() => {
            this.unlocked = true;
            this.preloadCoreAssets();
            if (this.pendingTrack) {
              const pending = this.pendingTrack;
              this.pendingTrack = null;
              this.playMusic(pending.trackKey, pending.options);
            }
          })
          .catch(() => {});
      } else {
        this.unlocked = true;
        this.preloadCoreAssets();
        if (this.pendingTrack) {
          const pending = this.pendingTrack;
          this.pendingTrack = null;
          this.playMusic(pending.trackKey, pending.options);
        }
      }
    }

    preloadCoreAssets() {
      if (this.preloadStarted || typeof fetch !== 'function') return;
      this.preloadStarted = true;
      Object.keys(EFFECT_TRACKS).forEach((key) => {
        this.loadAudioBuffer(`sfx:${key}`, EFFECT_TRACKS[key]).catch(() => {});
      });
      ['opening', 'main_menu', 'level_1'].forEach((key) => {
        if (MUSIC_TRACKS[key]) {
          this.loadAudioBuffer(`music:${key}`, MUSIC_TRACKS[key].url).catch(() => {});
        }
      });
    }

    _recordError(key, url, message) {
      const err = { key, url, message, timestamp: Date.now() };
      this.loadErrors.push(err);
      if (typeof console !== 'undefined' && typeof console.error === 'function') {
        console.error(`[AudioManager] Audio error for "${key}" (${url}): ${message}`);
      }
      if (this.onError) {
        try {
          this.onError(err);
        } catch (_) {}
      }
      return err;
    }

    async loadAudioBuffer(cacheKey, url) {
      if (this.bufferCache.has(cacheKey)) {
        return this.bufferCache.get(cacheKey);
      }
      if (this.pendingLoads.has(cacheKey)) {
        return this.pendingLoads.get(cacheKey);
      }

      const promise = (async () => {
        try {
          if (typeof fetch !== 'function') {
            throw new Error('Fetch API unavailable');
          }
          const res = await fetch(url);
          if (!res || !res.ok) {
            throw new Error(`HTTP ${res ? res.status : 'ERR'} fetching ${url}`);
          }
          const arr = await res.arrayBuffer();
          const ctx = this.ensureContext();
          if (!ctx || typeof ctx.decodeAudioData !== 'function') {
            throw new Error('AudioContext decodeAudioData unavailable');
          }
          const decoded = await ctx.decodeAudioData(arr);
          this.bufferCache.set(cacheKey, decoded);
          return decoded;
        } catch (err) {
          this._recordError(cacheKey, url, err && err.message ? err.message : String(err));
          return null;
        } finally {
          this.pendingLoads.delete(cacheKey);
        }
      })();

      this.pendingLoads.set(cacheKey, promise);
      return promise;
    }

    setSfxVolume(val) {
      this.sfxVolume = Math.max(0, Math.min(1, Number(val)));
      this.muted = this.sfxVolume <= 0.01;
      this._syncMasterGains();
      return this.sfxVolume;
    }

    setMusicVolume(val) {
      this.musicVolume = Math.max(0, Math.min(1, Number(val)));
      this.musicEnabled = this.musicVolume > 0.01;
      this._syncMasterGains();
      return this.musicVolume;
    }

    resetDefaults() {
      this.sfxVolume = 0.78;
      this.musicVolume = 0.72;
      this.muted = false;
      this.musicEnabled = true;
      this._syncMasterGains();
    }

    toggleMute() {
      this.muted = !this.muted;
      if (!this.muted && this.sfxVolume <= 0.01) this.sfxVolume = 0.78;
      this._syncMasterGains();
      return this.muted;
    }

    toggleMusic() {
      this.musicEnabled = !this.musicEnabled;
      if (this.musicEnabled && this.musicVolume <= 0.01) this.musicVolume = 0.72;
      this._syncMasterGains();
      if (this.musicEnabled && this.currentTrackKey && !this.activeSlot && !this.paused) {
        const key = this.currentTrackKey;
        this.currentTrackKey = null;
        this.playMusic(key);
      }
      return this.musicEnabled;
    }

    _cleanupOldFades(forceImmediate = false) {
      const now = this.ctx ? this.ctx.currentTime : 0;
      const keep = [];
      for (let i = 0; i < this.fadingSlots.length; i++) {
        const slot = this.fadingSlots[i];
        if (forceImmediate || now >= slot.stopAt) {
          try {
            slot.source.stop();
            slot.source.disconnect();
            slot.gain.disconnect();
          } catch (_) {}
        } else {
          keep.push(slot);
        }
      }
      this.fadingSlots = keep;
    }

    _fadeOutActiveSlot(fadeOutSec = 0.6) {
      if (!this.activeSlot || !this.ctx) return;
      const slot = this.activeSlot;
      this.activeSlot = null;
      const now = this.ctx.currentTime;
      const safeDur = Math.max(0.05, fadeOutSec);
      try {
        slot.gain.gain.cancelScheduledValues(now);
        slot.gain.gain.setValueAtTime(Math.max(0.0001, slot.gain.gain.value), now);
        slot.gain.gain.linearRampToValueAtTime(0.0001, now + safeDur);
        slot.source.stop(now + safeDur + 0.04);
      } catch (_) {}
      slot.stopAt = now + safeDur + 0.06;
      this.fadingSlots.push(slot);
      this._cleanupOldFades(false);
    }

    async playMusic(trackKey, options = {}) {
      const entry = MUSIC_TRACKS[trackKey];
      if (!entry) {
        this._recordError(trackKey, '', 'Unknown music track key');
        return false;
      }

      const forceRestart = Boolean(options.forceRestart);
      if (this.currentTrackKey === trackKey && !forceRestart && (this.activeSlot || this.pendingTrack)) {
        if (this.paused) {
          this.resumeMusic();
        }
        return true;
      }

      this.currentTrackKey = trackKey;
      this.paused = false;

      if (typeof window === 'undefined') {
        return true;
      }

      const ctx = this.ensureContext();
      if (!ctx || ctx.state === 'suspended') {
        this.pendingTrack = { trackKey, options };
        return true;
      }

      const fadeOutSec = typeof options.fadeOutSec === 'number' ? options.fadeOutSec : 0.65;
      const fadeInSec = typeof options.fadeInSec === 'number' ? options.fadeInSec : 0.85;
      const offsetSec = typeof options.offsetSec === 'number' ? options.offsetSec : 0;

      // Crossfade: fade out any active track while queuing exactly one replacement
      this._cleanupOldFades(this.fadingSlots.length > 0);
      this._fadeOutActiveSlot(fadeOutSec);

      const token = ++this._transitionToken;
      const buffer = await this.loadAudioBuffer(`music:${trackKey}`, entry.url);
      if (!buffer || token !== this._transitionToken || this.currentTrackKey !== trackKey || this.paused) {
        return Boolean(buffer);
      }

      // Ensure no duplicate active track starts simultaneously
      this._fadeOutActiveSlot(0.15);

      const now = ctx.currentTime;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = entry.loop;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(1.0, now + Math.max(0.05, fadeInSec));

      source.connect(gain);
      gain.connect(this.musicMasterGain);

      const safeOffset = buffer.duration > 0 ? Math.max(0, offsetSec % buffer.duration) : 0;
      source.start(now, safeOffset);

      const slot = {
        key: trackKey,
        source,
        gain,
        startedAt: now - safeOffset,
        pauseOffset: safeOffset,
        duration: buffer.duration || 1,
        loop: entry.loop,
      };
      this.activeSlot = slot;

      source.onended = () => {
        if (this.activeSlot === slot) {
          this.activeSlot = null;
        }
      };
      this._syncMasterGains();
      return true;
    }

    stopMusic(fadeOutSec = 0.45) {
      this._transitionToken += 1;
      this.currentTrackKey = null;
      this.pendingTrack = null;
      this.paused = false;
      this._fadeOutActiveSlot(fadeOutSec);
    }

    pauseMusic() {
      if (this.paused) return;
      this.paused = true;
      if (this.activeSlot && this.ctx) {
        const now = this.ctx.currentTime;
        const elapsed = now - this.activeSlot.startedAt;
        this.activeSlot.pauseOffset =
          this.activeSlot.duration > 0 ? elapsed % this.activeSlot.duration : 0;
        const resumeOffset = this.activeSlot.pauseOffset;
        const key = this.activeSlot.key;
        this._fadeOutActiveSlot(0.22);
        this._pausedInfo = { key, offsetSec: resumeOffset };
      }
      this._syncMasterGains();
    }

    resumeMusic() {
      if (!this.paused) return;
      this.paused = false;
      const resume = this._pausedInfo;
      this._pausedInfo = null;
      this._syncMasterGains();
      if (resume && resume.key && resume.key === this.currentTrackKey) {
        this.playMusic(resume.key, {
          forceRestart: true,
          offsetSec: resume.offsetSec,
          fadeInSec: 0.45,
          fadeOutSec: 0.15,
        });
      } else if (this.currentTrackKey) {
        this.playMusic(this.currentTrackKey, { forceRestart: true, fadeInSec: 0.45 });
      }
    }

    /**
     * Automatically selects and transitions music when moving between game states & levels.
     */
    syncMusicForScreen(gameState, levelId, isIntroPlaying = false) {
      let desired = 'main_menu';
      if (gameState === 'MENU') {
        desired = isIntroPlaying ? 'opening' : 'main_menu';
      } else if (
        gameState === 'LEVEL_SELECT' ||
        gameState === 'LEVEL_INTRO' ||
        gameState === 'INSTRUCTIONS'
      ) {
        desired = 'main_menu';
      } else if (gameState === 'SETTINGS') {
        if (this.paused && this.currentTrackKey && this.currentTrackKey.startsWith('level_')) {
          return;
        }
        desired = 'main_menu';
      } else if (gameState === 'PLAYING') {
        desired = `level_${Math.max(1, Math.min(5, Number(levelId) || 1))}`;
      } else if (gameState === 'PAUSED') {
        this.pauseMusic();
        return;
      } else if (gameState === 'LEVEL_COMPLETE') {
        desired = 'victory';
      } else if (gameState === 'GAME_OVER') {
        desired = 'game_over';
      } else if (gameState === 'VICTORY') {
        desired = 'final_ending';
      } else if (gameState === 'CREDITS') {
        desired = 'credits';
      }

      if (this.paused && gameState === 'PLAYING' && this.currentTrackKey === desired) {
        this.resumeMusic();
        return;
      }

      if (this.currentTrackKey !== desired || (this.paused && gameState !== 'PAUSED')) {
        this.playMusic(desired);
      }
    }

    updateAmbientMusic(dt, gameState) {
      void dt;
      void gameState;
      this._cleanupOldFades(false);
    }

    playEffect(effectKey, fallbackSynth = null, gainScale = 1.0) {
      if (this.muted || this.sfxVolume <= 0.01) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const cacheKey = `sfx:${effectKey}`;
      const cached = this.bufferCache.get(cacheKey);
      if (cached) {
        try {
          const src = ctx.createBufferSource();
          src.buffer = cached;
          const g = ctx.createGain();
          g.gain.setValueAtTime(Math.max(0.05, gainScale), ctx.currentTime);
          src.connect(g);
          g.connect(this.sfxMasterGain);
          src.start(ctx.currentTime);
          return;
        } catch (_) {}
      }

      const url = EFFECT_TRACKS[effectKey];
      if (url && !this.pendingLoads.has(cacheKey)) {
        this.loadAudioBuffer(cacheKey, url).catch(() => {});
      }
      if (typeof fallbackSynth === 'function') {
        fallbackSynth();
      }
    }

    playTone(freq, duration, type = 'sine', volume = 0.08, endFreq = null) {
      if (this.muted || this.sfxVolume <= 0.01 || !this.ctx) return;
      const scaledVol = volume * this.sfxVolume;
      if (scaledVol <= 0.0005) return;
      try {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (endFreq !== null) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
        }
        gain.gain.setValueAtTime(scaledVol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + duration);
      } catch (_) {}
    }

    playNoise(duration, cutoffHz = 1200, volume = 0.07) {
      if (this.muted || this.sfxVolume <= 0.01 || !this.ctx) return;
      const scaledVol = volume * this.sfxVolume;
      if (scaledVol <= 0.0005) return;
      try {
        const sampleRate = this.ctx.sampleRate;
        const length = Math.floor(sampleRate * duration);
        const buffer = this.ctx.createBuffer(1, length, sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        const source = this.ctx.createBufferSource();
        source.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = cutoffHz;
        filter.Q.value = 1.1;

        const gain = this.ctx.createGain();
        const now = this.ctx.currentTime;
        gain.gain.setValueAtTime(scaledVol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

        source.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        source.start(now);
      } catch (_) {}
    }

    playClick() {
      this.playEffect('button_click', () => this.playTone(580, 0.06, 'triangle', 0.045, 760), 0.85);
    }

    playTransition() {
      this.playEffect('condensation', () => this.playTone(392, 0.16, 'sine', 0.04, 523.25), 0.75);
    }

    playValve() {
      const now = Date.now();
      if (now - this.lastValveAt < 75) return;
      this.lastValveAt = now;
      this.playEffect('steam_release', () => this.playTone(340, 0.07, 'triangle', 0.06, 210), 0.85);
    }

    playVent() {
      this.playEffect('pressure_vent', () => this.playNoise(0.28, 1400, 0.09), 0.95);
    }

    playCool() {
      this.playEffect('cooling', () => this.playTone(740, 0.24, 'sine', 0.07, 290), 0.92);
    }

    playElixirPure() {
      this.playEffect(
        'elixir_collection',
        () => {
          [523.25, 659.25, 783.99, 1046.5].forEach((n, idx) => {
            setTimeout(() => this.playTone(n, 0.22, 'triangle', 0.07), idx * 55);
          });
        },
        1.0
      );
    }

    playImpure() {
      this.playTone(230, 0.24, 'sawtooth', 0.06, 135);
    }

    playOverheatWarning() {
      const now = Date.now();
      if (now - this.lastAlarmAt < 1100) return;
      this.lastAlarmAt = now;
      this.playTone(540, 0.14, 'sawtooth', 0.055, 480);
    }

    playEruption() {
      this.playEffect(
        'geyser_eruption',
        () => {
          this.playNoise(0.42, 420, 0.11);
          this.playTone(130, 0.35, 'sawtooth', 0.06, 75);
        },
        1.0
      );
    }

    playLevelComplete() {
      this.playEffect(
        'level_complete',
        () => {
          [440, 554.37, 659.25, 880].forEach((n, idx) => {
            setTimeout(() => this.playTone(n, 0.26, 'triangle', 0.08), idx * 80);
          });
        },
        1.0
      );
    }

    playGameOver() {
      this.playNoise(0.32, 2200, 0.09);
      this.playTone(260, 0.45, 'sawtooth', 0.08, 90);
    }
  }

  AudioManager.MUSIC_TRACKS = MUSIC_TRACKS;
  AudioManager.EFFECT_TRACKS = EFFECT_TRACKS;

  ns.AudioManager = AudioManager;
  ns.AudioEngine = AudioManager;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AudioManager;
  }
})(typeof window !== 'undefined' ? window : globalThis);
