(function (global) {
  'use strict';

  const ns = (global.G1031 = global.G1031 || {});

  /**
   * Procedural Web Audio API sound & ambient fantasy music engine for Geyser Alembic.
   * Unlocks cleanly on first user gesture and never throws in headless environments.
   */
  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.musicEnabled = true;
      this.sfxVolume = 0.78;
      this.musicVolume = 0.72;
      this.lastAlarmAt = 0;
      this.musicTimer = 0;
      this.musicStep = 0;
    }

    setSfxVolume(val) {
      this.sfxVolume = Math.max(0, Math.min(1, Number(val)));
      this.muted = this.sfxVolume <= 0.01;
      return this.sfxVolume;
    }

    setMusicVolume(val) {
      this.musicVolume = Math.max(0, Math.min(1, Number(val)));
      this.musicEnabled = this.musicVolume > 0.01;
      return this.musicVolume;
    }

    resetDefaults() {
      this.sfxVolume = 0.78;
      this.musicVolume = 0.72;
      this.muted = false;
      this.musicEnabled = true;
    }

    unlock() {
      if (typeof window === 'undefined') return;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      if (!this.muted && this.sfxVolume <= 0.01) this.sfxVolume = 0.78;
      return this.muted;
    }

    toggleMusic() {
      this.musicEnabled = !this.musicEnabled;
      if (this.musicEnabled && this.musicVolume <= 0.01) this.musicVolume = 0.72;
      return this.musicEnabled;
    }

    updateAmbientMusic(dt, gameState) {
      if (!this.musicEnabled || this.musicVolume <= 0.01 || !this.ctx || this.ctx.state !== 'running') return;
      this.musicTimer += dt;
      const interval = gameState === 'PLAYING' ? 1.85 : 2.3;
      if (this.musicTimer < interval) return;
      this.musicTimer = 0;

      // Gentle fantasy pentatonic arpeggio notes
      const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33];
      const note = scale[(this.musicStep * 2 + (this.musicStep % 3)) % scale.length];
      this.musicStep += 1;
      this.playTone(note, 1.35, 'sine', 0.03 * this.musicVolume, note * 0.996, true);
    }

    playTone(freq, duration, type = 'sine', volume = 0.08, endFreq = null, isMusic = false) {
      if (isMusic) {
        if (!this.musicEnabled || this.musicVolume <= 0.01 || !this.ctx) return;
      } else {
        if (this.muted || this.sfxVolume <= 0.01 || !this.ctx) return;
      }
      const scaledVol = isMusic ? volume : volume * this.sfxVolume;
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
      this.playTone(580, 0.06, 'triangle', 0.045, 760);
    }

    playTransition() {
      this.playTone(392, 0.16, 'sine', 0.04, 523.25);
    }

    playValve() {
      this.playTone(340, 0.07, 'triangle', 0.06, 210);
    }

    playVent() {
      this.playNoise(0.28, 1400, 0.09);
    }

    playCool() {
      this.playTone(740, 0.24, 'sine', 0.07, 290);
    }

    playElixirPure() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        setTimeout(() => this.playTone(n, 0.22, 'triangle', 0.07), idx * 55);
      });
    }

    playImpure() {
      this.playTone(230, 0.24, 'sawtooth', 0.06, 135);
    }

    playOverheatWarning() {
      const now = Date.now();
      if (now - this.lastAlarmAt < 900) return;
      this.lastAlarmAt = now;
      this.playTone(540, 0.14, 'sawtooth', 0.06, 480);
    }

    playEruption() {
      this.playNoise(0.42, 420, 0.11);
      this.playTone(130, 0.35, 'sawtooth', 0.06, 75);
    }

    playLevelComplete() {
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((n, idx) => {
        setTimeout(() => this.playTone(n, 0.26, 'triangle', 0.08), idx * 80);
      });
    }

    playGameOver() {
      this.playNoise(0.32, 2200, 0.1);
      this.playTone(260, 0.45, 'sawtooth', 0.08, 90);
    }
  }

  ns.AudioEngine = AudioEngine;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AudioEngine;
  }
})(typeof window !== 'undefined' ? window : globalThis);
