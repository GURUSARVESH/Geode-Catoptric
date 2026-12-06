/*
 * audio.js
 * Native Web Audio API synthesizer for G1263 – Geode Catoptric.
 * Phase 14: Generates original lightweight crystalline sound effects with
 * user-gesture context unlock, mute support, and anti-spam cooldown guards.
 */

(function (global) {
  "use strict";

  const NS = (global.GeodeCatoptric = global.GeodeCatoptric || {});

  let audioCtx = null;
  let soundEnabled = true;
  const lastPlayedAt = {};

  function getAudioContextClass() {
    return global.AudioContext || global.webkitAudioContext || null;
  }

  /**
   * Lazily creates or resumes the Web Audio context after a user interaction.
   */
  function unlock() {
    if (!soundEnabled) {
      return null;
    }
    const CtxClass = getAudioContextClass();
    if (!CtxClass) {
      return null;
    }

    try {
      if (!audioCtx) {
        audioCtx = new CtxClass();
      }
      if (audioCtx.state === "suspended" && typeof audioCtx.resume === "function") {
        audioCtx.resume().catch(function () {});
      }
      return audioCtx;
    } catch (err) {
      return null;
    }
  }

  function setEnabled(enabled) {
    soundEnabled = Boolean(enabled);
  }

  function isEnabled() {
    return soundEnabled;
  }

  function canPlay(cueName, cooldownMs) {
    if (!soundEnabled) {
      return false;
    }
    const now = Date.now();
    const prev = lastPlayedAt[cueName] || 0;
    if (now - prev < (cooldownMs || 65)) {
      return false;
    }
    lastPlayedAt[cueName] = now;
    return true;
  }

  /**
   * Plays a gentle synthesized tone envelope.
   * @param {number} freqStart
   * @param {number} freqEnd
   * @param {number} durationSec
   * @param {string} type
   * @param {number} peakGain
   * @param {number} [delaySec=0]
   */
  function playTone(freqStart, freqEnd, durationSec, type, peakGain, delaySec) {
    const ctx = unlock();
    if (!ctx || ctx.state !== "running") {
      return;
    }

    try {
      const startTime = ctx.currentTime + (delaySec || 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type || "sine";
      osc.frequency.setValueAtTime(freqStart, startTime);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startTime + durationSec);
      }

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peakGain || 0.08, startTime + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + durationSec + 0.02);
    } catch (err) {
      // Fail silently if audio graph scheduling is restricted
    }
  }

  function playMenuClick() {
    if (!canPlay("menu", 60)) return;
    playTone(540, 680, 0.07, "triangle", 0.05);
  }

  function playSelect() {
    if (!canPlay("select", 70)) return;
    playTone(660, 880, 0.085, "sine", 0.06);
  }

  function playTilt() {
    if (!canPlay("tilt", 55)) return;
    playTone(460, 520, 0.065, "triangle", 0.065);
  }

  function playReceiverActivate() {
    if (!canPlay("receiver", 140)) return;
    playTone(587.33, 587.33, 0.16, "sine", 0.075, 0);
    playTone(880, 880, 0.22, "sine", 0.07, 0.07);
  }

  function playRefund() {
    if (!canPlay("refund", 180)) return;
    playTone(659.25, 659.25, 0.14, "sine", 0.07, 0);
    playTone(987.77, 987.77, 0.16, "sine", 0.075, 0.07);
    playTone(1318.51, 1318.51, 0.24, "sine", 0.07, 0.14);
  }

  function playShardBlock() {
    if (!canPlay("shard", 260)) return;
    playTone(210, 125, 0.15, "sawtooth", 0.035);
  }

  function playVictory() {
    if (!canPlay("victory", 350)) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach(function (freq, idx) {
      playTone(freq, freq, 0.28, "sine", 0.08, idx * 0.085);
    });
  }

  function playDefeat() {
    if (!canPlay("defeat", 350)) return;
    playTone(349.23, 293.66, 0.22, "triangle", 0.065, 0);
    playTone(261.63, 196.0, 0.34, "triangle", 0.06, 0.16);
  }

  NS.Audio = {
    unlock: unlock,
    setEnabled: setEnabled,
    isEnabled: isEnabled,
    playMenuClick: playMenuClick,
    playSelect: playSelect,
    playTilt: playTilt,
    playReceiverActivate: playReceiverActivate,
    playRefund: playRefund,
    playShardBlock: playShardBlock,
    playVictory: playVictory,
    playDefeat: playDefeat
  };
})(window);
