// SEEDKEEPER sound: tiny synthesized WebAudio blips. No audio files, no
// network. Created lazily on the first user gesture so browsers allow it.
(function (global) {
  'use strict';

  var ctx = null;
  var enabled = true;
  var master = null;

  function ensureContext() {
    if (ctx) return ctx;
    var AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.16;
    master.connect(ctx.destination);
    return ctx;
  }

  function unlock() {
    var c = ensureContext();
    if (c && c.state === 'suspended') c.resume();
  }

  // One short oscillator note with a pitch slide and a quick decay.
  function blip(freqStart, freqEnd, dur, type, vol, delay) {
    if (!enabled) return;
    var c = ensureContext();
    if (!c || !master) return;
    var t0 = c.currentTime + (delay || 0);
    var osc = c.createOscillator();
    var gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freqStart, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
    gain.gain.setValueAtTime(vol || 0.5, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  // A soft filtered noise burst for water splashes.
  function splash(dur) {
    if (!enabled) return;
    var c = ensureContext();
    if (!c || !master) return;
    var len = Math.floor(c.sampleRate * (dur || 0.18));
    var buf = c.createBuffer(1, len, c.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    var src = c.createBufferSource();
    src.buffer = buf;
    var filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1800;
    var gain = c.createGain();
    gain.gain.value = 0.5;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start();
  }

  var SoundFX = {
    unlock: unlock,
    toggle: function () {
      enabled = !enabled;
      return enabled;
    },
    isEnabled: function () { return enabled; },
    // Soft pop when a seed goes into the soil.
    plant: function () { blip(520, 260, 0.12, 'triangle', 0.5); },
    // Bright tick when a seed is picked from the shelf.
    select: function () { blip(760, 620, 0.06, 'triangle', 0.3); },
    // Water hitting soil.
    water: function () { splash(0.2); blip(300, 140, 0.15, 'sine', 0.25); },
    // Two-note chime on harvest, higher when the combo climbs.
    harvest: function (combo) {
      var lift = Math.min(combo || 0, 10) * 18;
      blip(660 + lift, 660 + lift, 0.1, 'sine', 0.5);
      blip(880 + lift, 880 + lift, 0.16, 'sine', 0.45, 0.07);
    },
    // Dry click when an action cannot happen.
    denied: function () { blip(160, 110, 0.09, 'square', 0.22); },
    // Rustle when a weed or pest is cleared.
    clear: function () { blip(420, 180, 0.1, 'sawtooth', 0.2); splash(0.08); },
    // Low wooden thud when the day ends.
    endDay: function () { blip(220, 90, 0.22, 'triangle', 0.5); },
    // Bright little arpeggio for the title screen start.
    start: function () {
      blip(523, 523, 0.1, 'triangle', 0.4);
      blip(659, 659, 0.1, 'triangle', 0.4, 0.09);
      blip(784, 784, 0.18, 'triangle', 0.45, 0.18);
    },
    // Cold descending notes when the Frost arrives.
    frost: function () {
      blip(392, 392, 0.2, 'sine', 0.4);
      blip(311, 311, 0.25, 'sine', 0.4, 0.16);
      blip(233, 180, 0.4, 'sine', 0.4, 0.34);
    }
  };

  global.SEEDKEEPER_SOUND = SoundFX;
})(typeof window !== 'undefined' ? window : globalThis);
