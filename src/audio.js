(function (global) {
  'use strict';

  const ns = (global.G1031 = global.G1031 || {});

  /**
   * Procedural Web Audio API sound engine for G1031: Geyser Alembic.
   * Zero external audio file loading required; unlocks cleanly on user gesture.
   */
  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.lastAlarmAt = 0;
    }

    unlock() {
      if (this.muted || typeof window === 'undefined') return;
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
      return this.muted;
    }

    playTone(freq, duration, type = 'sine', volume = 0.08, endFreq = null) {
      if (this.muted || !this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (endFreq !== null) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
        }
        gain.gain.setValueAtTime(volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + duration);
      } catch (_) {
        // Ignore audio context errors in restricted environments
      }
    }

    playNoise(duration, cutoffHz = 1200, volume = 0.07) {
      if (this.muted || !this.ctx) return;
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
        gain.gain.setValueAtTime(volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

        source.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        source.start(now);
      } catch (_) {}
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
