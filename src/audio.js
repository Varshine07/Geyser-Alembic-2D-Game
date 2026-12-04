(function (global) {
  'use strict';

  const ns = (global.G1031 = global.G1031 || {});

  const MUSIC_TRACKS = {
    level_1: 'assets/sounds/music/emerald-springs.mp3',
    level_2: 'assets/sounds/music/crystal-caverns.mp3',
    level_3: 'assets/sounds/music/inferno-basin.mp3',
    level_4: 'assets/sounds/music/forgotten-alchemy-works.mp3',
    level_5: 'assets/sounds/music/eternal-geyser.mp3',
  };

  const MUSIC_META = {
    level_1: { loop: true, gain: 0.72, title: 'Emerald Springs' },
    level_2: { loop: true, gain: 0.72, title: 'Crystal Caverns' },
    level_3: { loop: true, gain: 0.72, title: 'Inferno Basin' },
    level_4: { loop: true, gain: 0.72, title: 'Forgotten Alchemy Works' },
    level_5: { loop: true, gain: 0.72, title: 'The Eternal Geyser' },
  };

  const EFFECT_TRACKS = {
    click: 'assets/sounds/effects/button-click.mp3',
    condense: 'assets/sounds/effects/condensation.mp3',
    cool: 'assets/sounds/effects/cooling.mp3',
    elixir: 'assets/sounds/effects/elixir-collection.mp3',
    eruption: 'assets/sounds/effects/geyser-eruption.mp3',
    levelComplete: 'assets/sounds/effects/level-complete.mp3',
    vent: 'assets/sounds/effects/pressure-vent.mp3',
    steam: 'assets/sounds/effects/steam-release.mp3',
  };

  const EFFECT_META = {
    click: { gain: 0.75 },
    condense: { gain: 0.85 },
    cool: { gain: 0.85 },
    elixir: { gain: 0.90 },
    eruption: { gain: 0.95 },
    levelComplete: { gain: 0.92 },
    vent: { gain: 0.85 },
    steam: { gain: 0.80 },
  };

  function clamp01(value, fallback) {
    if (typeof value !== 'number' || Number.isNaN(value)) return fallback;
    return Math.max(0, Math.min(1, value));
  }

  class AudioEngine {
    constructor(options = {}) {
      this.onError = options && typeof options.onError === 'function' ? options.onError : null;
      this.ctx = null;
      this.masterGain = null;
      this.musicMasterGain = null;
      this.sfxVolume = 0.78;
      this.musicVolume = 0.65;
      this.musicEnabled = true;
      this.muted = false;
      this.unlocked = false;

      this.currentTrackKey = null;
      this.activeSlotKey = null;
      this.desiredTrackKey = null;
      this.paused = false;

      this.buffers = {};
      this.loadingPromises = {};
      this.loadErrors = [];
      this.musicSlots = {};
      this._fadingOutNodes = [];
      this._cinematicNodes = [];
      this._effectCooldowns = {};
      this._effectsPreloaded = false;
      this._lastWarningTime = 0;
    }

    ensureContext() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
          this.ctx.resume().catch(() => {});
        }
        this._syncSfxGain();
        this._syncMusicGain();
        return this.ctx;
      }

      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;

      try {
        this.ctx = new AudioCtx();

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : this.sfxVolume;
        this.masterGain.connect(this.ctx.destination);

        this.musicMasterGain = this.ctx.createGain();
        this.musicMasterGain.gain.value = this.musicEnabled && !this.paused ? this.musicVolume : 0;
        this.musicMasterGain.connect(this.ctx.destination);
      } catch (err) {
        this._recordError('AudioContext:init', err && err.message ? err.message : String(err));
        this.ctx = null;
        return null;
      }

      return this.ctx;
    }

    _syncSfxGain() {
      if (!this.ctx || !this.masterGain) return;
      const target = this.muted ? 0 : this.sfxVolume;
      try {
        this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
      } catch (_) {
        this.masterGain.gain.value = target;
      }
    }

    _syncMusicGain() {
      const target = this.musicEnabled && !this.paused ? this.musicVolume : 0;
      if (this.ctx && this.musicMasterGain) {
        try {
          this.musicMasterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
        } catch (_) {
          this.musicMasterGain.gain.value = target;
        }
      }
      if (this.activeSlotKey && this.musicSlots[this.activeSlotKey]) {
        const slot = this.musicSlots[this.activeSlotKey];
        if (slot.usingElement && slot.audio) {
          const meta = MUSIC_META[this.activeSlotKey];
          slot.audio.volume = this.musicEnabled && !this.paused ? this.musicVolume * (meta ? meta.gain : 0.72) : 0;
        }
      }
    }

    unlock() {
      const ctx = this.ensureContext();
      this.unlocked = true;

      if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        ctx.resume()
          .then(() => {
            this._preloadEffects();
            this._resumeDesiredMusic();
          })
          .catch((err) => {
            this._recordError('AudioContext:resume', err && err.message ? err.message : String(err));
          });
      } else if (ctx) {
        this._preloadEffects();
        this._resumeDesiredMusic();
      }

      if (ctx && ctx.state !== 'closed') {
        try {
          const poke = ctx.createBuffer(1, 1, ctx.sampleRate || 44100);
          const src = ctx.createBufferSource();
          src.buffer = poke;
          src.connect(this.masterGain || ctx.destination);
          src.start(0);
        } catch (_) {
          // Ignore if context is stubbed in headless tests
        }
      }
    }

    _resumeDesiredMusic() {
      if (this.desiredTrackKey && this.musicEnabled && !this.paused) {
        this.playMusic(this.desiredTrackKey);
      }
    }

    _preloadEffects() {
      if (this._effectsPreloaded) return;
      this._effectsPreloaded = true;
      Object.keys(EFFECT_TRACKS).forEach((key) => {
        this.loadAudioBuffer(`sfx:${key}`, EFFECT_TRACKS[key]);
      });
    }

    _recordError(key, reason) {
      const entry = `${key}: ${reason}`;
      if (!this.loadErrors.includes(entry)) {
        this.loadErrors.push(entry);
        if (this.onError) {
          try {
            this.onError(entry);
          } catch (_) {}
        }
        if (typeof console !== 'undefined' && console.warn) {
          console.warn(`[AudioEngine] Audio load issue for ${entry}`);
        }
      }
    }

    _measureBufferPeak(buf) {
      if (!buf || typeof buf.getChannelData !== 'function') return 1;
      try {
        const data = buf.getChannelData(0);
        const step = Math.max(1, Math.floor(data.length / 2048));
        let peak = 0;
        for (let i = 0; i < data.length; i += step) {
          const a = Math.abs(data[i]);
          if (a > peak) peak = a;
        }
        return peak;
      } catch (_) {
        return 1;
      }
    }

    loadAudioBuffer(cacheKey, url) {
      if (this.buffers[cacheKey]) {
        return Promise.resolve(this.buffers[cacheKey]);
      }
      if (this.loadingPromises[cacheKey]) {
        return this.loadingPromises[cacheKey];
      }
      const ctx = this.ensureContext();
      if (!ctx || typeof global.fetch !== 'function') {
        this._recordError(url, !ctx ? 'AudioContext unavailable' : 'fetch unavailable');
        return Promise.resolve(null);
      }
      if (global.location && global.location.protocol === 'file:') {
        return Promise.resolve(null);
      }

      const promise = global
        .fetch(url)
        .then((res) => {
          if (!res.ok) {
            throw new Error(`HTTP ${res.status} (${url})`);
          }
          return res.arrayBuffer();
        })
        .then(
          (arrayBuf) =>
            new Promise((resolve, reject) => {
              const resPromise = ctx.decodeAudioData(
                arrayBuf,
                (decoded) => resolve(decoded),
                (decodeErr) => reject(decodeErr || new Error(`Failed to decode ${url}`))
              );
              if (resPromise && typeof resPromise.then === 'function') {
                resPromise.then(resolve).catch(reject);
              }
            })
        )
        .then((decoded) => {
          if (!decoded || decoded.duration <= 0.02 || this._measureBufferPeak(decoded) < 1e-4) {
            throw new Error(`Decoded audio buffer is silent or empty (${url})`);
          }
          this.buffers[cacheKey] = decoded;
          return decoded;
        })
        .catch((err) => {
          this._recordError(url, err && err.message ? err.message : String(err));
          return null;
        });

      this.loadingPromises[cacheKey] = promise;
      return promise;
    }

    setSfxVolume(vol) {
      this.sfxVolume = clamp01(vol, 0.78);
      this._syncSfxGain();
    }

    setMusicVolume(vol) {
      this.musicVolume = clamp01(vol, 0.65);
      this._syncMusicGain();
    }

    setMusicEnabled(enabled) {
      this.musicEnabled = Boolean(enabled);
      if (!this.musicEnabled) {
        this._muteAllMusicSlots();
      } else {
        this._syncMusicGain();
        if (this.desiredTrackKey && !this.paused) {
          this.playMusic(this.desiredTrackKey);
        }
      }
    }

    toggleMusic() {
      this.setMusicEnabled(!this.musicEnabled);
      return this.musicEnabled;
    }

    resetDefaults() {
      this.sfxVolume = 0.78;
      this.musicVolume = 0.65;
      this.musicEnabled = true;
      this.muted = false;
      this._syncSfxGain();
      this._syncMusicGain();
      if (this.desiredTrackKey && !this.paused) {
        this.playMusic(this.desiredTrackKey);
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      this._syncSfxGain();
      return this.muted;
    }

    _muteAllMusicSlots() {
      this._syncMusicGain();
      Object.keys(this.musicSlots).forEach((key) => {
        const slot = this.musicSlots[key];
        if (slot && slot.gainNode && this.ctx) {
          try {
            slot.gainNode.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
          } catch (_) {
            slot.gainNode.gain.value = 0;
          }
        }
        if (slot && slot.usingElement && slot.audio) {
          slot.audio.volume = 0;
        }
      });
    }

    _stopSlotNode(slot, fadeSeconds) {
      if (!slot) return;
      const ctx = this.ctx;
      if (slot.webSource && ctx) {
        const src = slot.webSource;
        const gNode = slot.gainNode;
        const fade = Math.max(0.02, fadeSeconds || 0.25);
        try {
          if (gNode) {
            const cur = gNode.gain.value;
            gNode.gain.cancelScheduledValues(ctx.currentTime);
            gNode.gain.setValueAtTime(cur, ctx.currentTime);
            gNode.gain.linearRampToValueAtTime(0, ctx.currentTime + fade);
          }
          src.stop(ctx.currentTime + fade + 0.03);
        } catch (_) {
          try {
            src.stop();
          } catch (__) {}
        }
        this._fadingOutNodes.push({ src, gNode, expiresAt: (ctx.currentTime || 0) + fade + 0.1 });
        slot.webSource = null;
        slot.gainNode = null;
      }
      if (slot.audio) {
        try {
          slot.audio.pause();
        } catch (_) {}
      }
      slot.started = false;
    }

    _cleanupOldFades() {
      if (!this._fadingOutNodes.length) return;
      const now = this.ctx ? this.ctx.currentTime : 0;
      const keep = [];
      for (let i = 0; i < this._fadingOutNodes.length; i++) {
        const item = this._fadingOutNodes[i];
        if (!this.ctx || now >= item.expiresAt) {
          try {
            if (item.src && typeof item.src.disconnect === 'function') item.src.disconnect();
            if (item.gNode && typeof item.gNode.disconnect === 'function') item.gNode.disconnect();
          } catch (_) {}
        } else {
          keep.push(item);
        }
      }
      this._fadingOutNodes = keep;
    }

    _startElementFallback(trackKey, srcUrl, meta, slot) {
      if (typeof global.Audio !== 'function') return;
      try {
        if (!slot.audio) {
          const el = new global.Audio(srcUrl);
          el.loop = Boolean(meta.loop);
          el.preload = 'auto';
          el.addEventListener('error', () => {
            this._recordError(srcUrl, 'HTMLAudioElement error loading music');
          });
          slot.audio = el;
        }
        slot.usingElement = true;
        slot.audio.loop = Boolean(meta.loop);
        slot.audio.volume = this.musicEnabled && !this.paused ? this.musicVolume * meta.gain : 0;
        if (slot.pausedAt > 0 && Number.isFinite(slot.audio.duration) && slot.audio.duration > 0) {
          slot.audio.currentTime = slot.pausedAt % slot.audio.duration;
        }
        const p = slot.audio.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {});
        }
        slot.started = true;
      } catch (err) {
        this._recordError(srcUrl, err && err.message ? err.message : String(err));
      }
    }

    _startMusicBufferSlot(trackKey, srcUrl, meta, buffer) {
      if (this.currentTrackKey !== trackKey || this.paused || !this.musicEnabled) return;
      const ctx = this.ensureContext();
      if (!ctx || !buffer) return;

      const slot = this.musicSlots[trackKey] || {
        key: trackKey,
        audio: null,
        webSource: null,
        gainNode: null,
        started: false,
        pausedAt: 0,
        startCtxTime: 0,
        duration: buffer.duration,
        usingElement: false,
      };
      this.musicSlots[trackKey] = slot;
      slot.duration = buffer.duration || slot.duration || 140;
      slot.usingElement = false;

      if (slot.webSource && slot.started) {
        return;
      }

      try {
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.loop = Boolean(meta.loop);
        const gNode = ctx.createGain();
        const now = ctx.currentTime;
        const offset = slot.pausedAt > 0 ? slot.pausedAt % Math.max(0.1, buffer.duration) : 0;
        gNode.gain.setValueAtTime(0.0001, now);
        gNode.gain.linearRampToValueAtTime(meta.gain, now + 0.45);
        src.connect(gNode);
        gNode.connect(this.musicMasterGain || ctx.destination);
        src.start(now, offset);

        src.onended = () => {
          if (slot.webSource === src) {
            slot.started = false;
            slot.webSource = null;
          }
        };

        slot.webSource = src;
        slot.gainNode = gNode;
        slot.startCtxTime = now - offset;
        slot.started = true;
        this.activeSlotKey = trackKey;
        this._syncMusicGain();
      } catch (err) {
        this._recordError(srcUrl, err && err.message ? err.message : String(err));
      }
    }

    playMusic(trackKey) {
      const srcUrl = MUSIC_TRACKS[trackKey];
      const meta = MUSIC_META[trackKey] || { loop: true, gain: 0.72, title: trackKey };
      if (!srcUrl) {
        this.stopMusic();
        return;
      }

      this.desiredTrackKey = trackKey;
      const wasSameTrack = this.currentTrackKey === trackKey;

      if (this.activeSlotKey && this.activeSlotKey !== trackKey && this.musicSlots[this.activeSlotKey]) {
        const prevSlot = this.musicSlots[this.activeSlotKey];
        prevSlot.pausedAt = 0;
        this._stopSlotNode(prevSlot, 0.35);
      }

      this.currentTrackKey = trackKey;
      this.paused = false;
      this._syncMusicGain();

      if (!this.musicEnabled) {
        return;
      }

      const ctx = this.ensureContext();
      if (!ctx || !this.unlocked || ctx.state === 'suspended') {
        if (ctx && typeof global.fetch === 'function' && (!global.location || global.location.protocol !== 'file:')) {
          this.loadAudioBuffer(`music:${trackKey}`, srcUrl);
        }
        return;
      }

      const existing = this.musicSlots[trackKey];
      if (wasSameTrack && existing && existing.started) {
        this.activeSlotKey = trackKey;
        return;
      }

      const cacheKey = `music:${trackKey}`;
      if (this.buffers[cacheKey]) {
        this._startMusicBufferSlot(trackKey, srcUrl, meta, this.buffers[cacheKey]);
        return;
      }

      const slot = existing || {
        key: trackKey,
        audio: null,
        webSource: null,
        gainNode: null,
        started: false,
        pausedAt: 0,
        startCtxTime: 0,
        duration: 140,
        usingElement: false,
      };
      this.musicSlots[trackKey] = slot;

      if (global.location && global.location.protocol === 'file:') {
        this.activeSlotKey = trackKey;
        this._startElementFallback(trackKey, srcUrl, meta, slot);
        return;
      }

      this.loadAudioBuffer(cacheKey, srcUrl).then((decoded) => {
        if (this.currentTrackKey !== trackKey || this.paused || !this.musicEnabled) return;
        if (decoded) {
          this._startMusicBufferSlot(trackKey, srcUrl, meta, decoded);
        } else {
          this.activeSlotKey = trackKey;
          this._startElementFallback(trackKey, srcUrl, meta, slot);
        }
      });
    }

    pauseMusic() {
      if (!this.currentTrackKey || this.paused) return;
      this.paused = true;
      const slot = this.musicSlots[this.currentTrackKey];
      if (slot) {
        if (slot.usingElement && slot.audio) {
          slot.pausedAt = slot.audio.currentTime || slot.pausedAt || 0;
          try {
            slot.audio.pause();
          } catch (_) {}
          slot.started = false;
        } else if (slot.started && this.ctx) {
          const elapsed = Math.max(0, this.ctx.currentTime - slot.startCtxTime);
          const dur = Math.max(1, slot.duration || 140);
          slot.pausedAt = elapsed % dur;
          this._stopSlotNode(slot, 0.14);
        }
      }
      this._syncMusicGain();
    }

    resumeMusic() {
      if (!this.currentTrackKey) return;
      this.paused = false;
      this.playMusic(this.currentTrackKey);
    }

    stopMusic() {
      if (this.activeSlotKey && this.musicSlots[this.activeSlotKey]) {
        const slot = this.musicSlots[this.activeSlotKey];
        slot.pausedAt = 0;
        this._stopSlotNode(slot, 0.25);
      }
      if (this.currentTrackKey && this.musicSlots[this.currentTrackKey]) {
        const curSlot = this.musicSlots[this.currentTrackKey];
        curSlot.pausedAt = 0;
        this._stopSlotNode(curSlot, 0.25);
      }
      this.currentTrackKey = null;
      this.activeSlotKey = null;
      this.desiredTrackKey = null;
      this.paused = false;
      this._syncMusicGain();
    }

    syncMusicForScreen(gameState, levelId) {
      if (gameState === 'PLAYING') {
        const clampedLevel = Math.max(1, Math.min(5, Number(levelId) || 1));
        const targetKey = `level_${clampedLevel}`;
        if (this.paused && this.currentTrackKey === targetKey) {
          this.resumeMusic();
        } else if (this.currentTrackKey !== targetKey || this.desiredTrackKey !== targetKey) {
          this.playMusic(targetKey);
        } else if (this.musicEnabled && this.unlocked && this.musicSlots[targetKey] && !this.musicSlots[targetKey].started) {
          this.playMusic(targetKey);
        }
        return;
      }

      if (gameState === 'PAUSED') {
        this.pauseMusic();
        return;
      }

      if (gameState === 'SETTINGS' && this.paused && this.currentTrackKey) {
        return;
      }

      if (this.currentTrackKey || this.activeSlotKey || this.desiredTrackKey || this.paused) {
        this.stopMusic();
      }
    }

    updateAmbientMusic() {
      this._cleanupOldFades();
    }

    playEffect(effectKey, fallbackFn, minIntervalMs = 45) {
      if (this.muted || this.sfxVolume <= 0.001) return;
      const nowMs = Date.now();
      const prevMs = this._effectCooldowns[effectKey] || 0;
      if (nowMs - prevMs < minIntervalMs) return;
      this._effectCooldowns[effectKey] = nowMs;

      const srcUrl = EFFECT_TRACKS[effectKey];
      const meta = EFFECT_META[effectKey] || { gain: 0.85 };
      const ctx = this.ensureContext();
      if (!ctx || !this.unlocked || ctx.state === 'suspended') {
        return;
      }

      const buf = this.buffers[`sfx:${effectKey}`];
      if (buf) {
        try {
          const src = ctx.createBufferSource();
          src.buffer = buf;
          const g = ctx.createGain();
          g.gain.value = meta.gain;
          src.connect(g);
          g.connect(this.masterGain || ctx.destination);
          src.start(0);
          return;
        } catch (_) {
          // Fall through to synthesis if buffer node errors
        }
      }

      if (srcUrl && !this.loadingPromises[`sfx:${effectKey}`]) {
        this.loadAudioBuffer(`sfx:${effectKey}`, srcUrl);
      }

      if (typeof fallbackFn === 'function') {
        fallbackFn();
      }
    }

    playTone({ freq = 440, endFreq = null, type = 'sine', duration = 0.14, gain = 0.18, delay = 0 } = {}) {
      if (this.muted || this.sfxVolume <= 0.001) return;
      const ctx = this.ensureContext();
      if (!ctx || !this.unlocked || ctx.state === 'suspended') return;

      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(30, freq), t0);
      if (endFreq && endFreq > 0) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + duration);
      }
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(Math.max(0.001, gain), t0 + Math.min(0.02, duration * 0.2));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

      osc.connect(g);
      g.connect(this.masterGain || ctx.destination);
      osc.start(t0);
      osc.stop(t0 + duration + 0.02);
    }

    playNoise({ duration = 0.22, filterFreq = 1200, filterType = 'bandpass', gain = 0.12 } = {}) {
      if (this.muted || this.sfxVolume <= 0.001) return;
      const ctx = this.ensureContext();
      if (!ctx || !this.unlocked || ctx.state === 'suspended') return;

      const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.value = filterFreq;
      filter.Q.value = 1.4;

      const g = ctx.createGain();
      const now = ctx.currentTime;
      g.gain.setValueAtTime(Math.max(0.001, gain), now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain || ctx.destination);
      src.start(now);
    }

    playClick() {
      this.playEffect(
        'click',
        () => {
          this.playTone({ freq: 620, endFreq: 780, type: 'triangle', duration: 0.055, gain: 0.12 });
        },
        30
      );
    }

    playTransition() {
      this.playEffect(
        'steam',
        () => {
          this.playTone({ freq: 392, endFreq: 523.25, type: 'sine', duration: 0.14, gain: 0.09 });
          this.playNoise({ duration: 0.14, filterFreq: 1600, filterType: 'bandpass', gain: 0.04 });
        },
        120
      );
    }

    playCondense() {
      this.playEffect(
        'condense',
        () => {
          this.playTone({ freq: 520, endFreq: 790, type: 'sine', duration: 0.1, gain: 0.12 });
          this.playTone({ freq: 780, endFreq: 1080, type: 'triangle', duration: 0.09, gain: 0.09, delay: 0.03 });
        },
        90
      );
    }

    playValve() {
      this.playEffect(
        'steam',
        () => {
          this.playTone({ freq: 240, endFreq: 420, type: 'triangle', duration: 0.09, gain: 0.12 });
          this.playNoise({ duration: 0.12, filterFreq: 1850, filterType: 'bandpass', gain: 0.07 });
        },
        80
      );
    }

    playVent() {
      this.playEffect(
        'vent',
        () => {
          this.playNoise({ duration: 0.24, filterFreq: 1900, filterType: 'highpass', gain: 0.14 });
          this.playTone({ freq: 320, endFreq: 140, type: 'sine', duration: 0.2, gain: 0.1 });
        },
        110
      );
    }

    playCool() {
      this.playEffect(
        'cool',
        () => {
          this.playNoise({ duration: 0.2, filterFreq: 1450, filterType: 'bandpass', gain: 0.11 });
          this.playTone({ freq: 680, endFreq: 480, type: 'sine', duration: 0.14, gain: 0.09 });
        },
        110
      );
    }

    playElixirPure() {
      this.playEffect(
        'elixir',
        () => {
          [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
            this.playTone({ freq, type: 'sine', duration: 0.2, gain: 0.12, delay: i * 0.065 });
          });
        },
        160
      );
    }

    playImpure() {
      this.playTone({ freq: 210, endFreq: 120, type: 'sawtooth', duration: 0.2, gain: 0.1 });
    }

    playOverheatWarning() {
      const now = Date.now();
      if (now - this._lastWarningTime < 950) return;
      this._lastWarningTime = now;
      this.playTone({ freq: 720, endFreq: 560, type: 'triangle', duration: 0.11, gain: 0.08 });
    }

    playEruption() {
      this.playEffect(
        'eruption',
        () => {
          this.playNoise({ duration: 0.45, filterFreq: 420, filterType: 'lowpass', gain: 0.24 });
          this.playTone({ freq: 130, endFreq: 48, type: 'sawtooth', duration: 0.42, gain: 0.18 });
        },
        300
      );
    }

    playLevelComplete() {
      this.playEffect(
        'levelComplete',
        () => {
          [392, 493.88, 587.33, 783.99].forEach((freq, i) => {
            this.playTone({ freq, type: 'triangle', duration: 0.24, gain: 0.13, delay: i * 0.085 });
          });
        },
        400
      );
    }

    playGameOver() {
      this.playEffect(
        'eruption',
        () => {
          [330, 277.18, 220, 164.81].forEach((freq, i) => {
            this.playTone({ freq, type: 'sine', duration: 0.26, gain: 0.11, delay: i * 0.1 });
          });
        },
        400
      );
    }

    _trackCinematicNode(src, gainNode, expiresAtSec) {
      this._cinematicNodes.push({ src, gainNode, expiresAt: expiresAtSec });
      const now = this.ctx ? this.ctx.currentTime : 0;
      this._cinematicNodes = this._cinematicNodes.filter((item) => item.expiresAt > now);
    }

    stopCinematicAudio() {
      const now = this.ctx ? this.ctx.currentTime : 0;
      for (let i = 0; i < this._cinematicNodes.length; i++) {
        const item = this._cinematicNodes[i];
        try {
          if (item.gainNode && this.ctx) {
            item.gainNode.gain.cancelScheduledValues(now);
            item.gainNode.gain.setValueAtTime(0, now);
            item.gainNode.disconnect();
          }
          if (item.src) {
            if (typeof item.src.stop === 'function') item.src.stop(now);
            if (typeof item.src.disconnect === 'function') item.src.disconnect();
          }
        } catch (_) {}
      }
      this._cinematicNodes = [];
    }

    _spawnCinematicNoise({ duration = 2.4, filterFreq = 500, endFilterFreq = null, filterType = 'bandpass', q = 1.2, gain = 0.08 } = {}) {
      if (this.muted || this.sfxVolume <= 0.001) return;
      const ctx = this.ensureContext();
      if (!ctx || !this.unlocked || ctx.state === 'suspended') return;

      const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.06 * white) / 1.06;
        data[i] = last * 3.2;
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      const now = ctx.currentTime;
      filter.frequency.setValueAtTime(Math.max(40, filterFreq), now);
      if (endFilterFreq && endFilterFreq > 40) {
        filter.frequency.exponentialRampToValueAtTime(endFilterFreq, now + duration);
      }
      filter.Q.value = q;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(Math.max(0.001, gain), now + Math.min(0.45, duration * 0.22));
      g.gain.setValueAtTime(Math.max(0.001, gain), now + Math.max(0.45, duration * 0.7));
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain || ctx.destination);
      src.start(now);
      src.stop(now + duration + 0.04);
      this._trackCinematicNode(src, g, now + duration + 0.08);
    }

    playCinematicWind(duration = 3.2, freq = 420) {
      this._spawnCinematicNoise({
        duration,
        filterFreq: freq,
        endFilterFreq: freq * 0.72,
        filterType: 'bandpass',
        q: 1.8,
        gain: 0.085,
      });
    }

    playCinematicWater(duration = 3.6) {
      this._spawnCinematicNoise({
        duration,
        filterFreq: 1350,
        endFilterFreq: 1050,
        filterType: 'bandpass',
        q: 0.75,
        gain: 0.065,
      });
    }

    playCinematicMachinery(intense = false) {
      const rate = intense ? 0.14 : 0.24;
      const base = intense ? 190 : 125;
      for (let i = 0; i < 4; i++) {
        this.playTone({ freq: base + i * (intense ? 26 : 12), endFreq: base * 0.75, type: 'triangle', duration: 0.09, gain: 0.09, delay: i * rate });
      }
      if (intense) {
        this._spawnCinematicNoise({ duration: 1.4, filterFreq: 1650, endFilterFreq: 2400, filterType: 'highpass', q: 1.4, gain: 0.07 });
      }
    }

    playCinematicFootstep() {
      this.playTone({ freq: 115, endFreq: 58, type: 'sine', duration: 0.08, gain: 0.1 });
      this.playNoise({ duration: 0.06, filterFreq: 680, filterType: 'lowpass', gain: 0.045 });
    }

    playCinematicJournalOpen() {
      this.playNoise({ duration: 0.24, filterFreq: 1900, filterType: 'bandpass', gain: 0.08 });
      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        this.playTone({ freq, type: 'sine', duration: 0.42, gain: 0.085, delay: 0.08 + idx * 0.09 });
      });
    }

    playCinematicMagicSpark() {
      [587.33, 739.99, 880, 1174.66].forEach((freq, idx) => {
        this.playTone({ freq, type: 'sine', duration: 0.55, gain: 0.08, delay: idx * 0.11 });
      });
    }

    getDiagnostics() {
      const ctxState = this.ctx ? this.ctx.state : 'uninitialized';
      const cachedCount = Object.keys(this.buffers).length;
      const meta = this.currentTrackKey ? MUSIC_META[this.currentTrackKey] : null;
      return {
        ctxState,
        unlocked: this.unlocked,
        paused: this.paused,
        currentTrackKey: this.currentTrackKey,
        currentTrackTitle: meta ? meta.title : null,
        activeSlotKey: this.activeSlotKey,
        musicEnabled: this.musicEnabled,
        musicVolume: this.musicVolume,
        muted: this.muted,
        sfxVolume: this.sfxVolume,
        cachedCount,
        loadErrors: this.loadErrors.slice(),
      };
    }
  }

  AudioEngine.AudioEngine = AudioEngine;
  AudioEngine.AudioManager = AudioEngine;
  AudioEngine.MUSIC_TRACKS = MUSIC_TRACKS;
  AudioEngine.EFFECT_TRACKS = EFFECT_TRACKS;
  AudioEngine.MUSIC_META = MUSIC_META;

  ns.AudioEngine = AudioEngine;
  ns.AudioManager = AudioEngine;
  ns.MUSIC_TRACKS = MUSIC_TRACKS;
  ns.EFFECT_TRACKS = EFFECT_TRACKS;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AudioEngine;
  }
})(typeof window !== 'undefined' ? window : globalThis);
