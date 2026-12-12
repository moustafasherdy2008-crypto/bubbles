/* ===== فقاعات — مؤثرات صوتية مولّدة بالكود (بدون أي ملفات صوت) ===== */
(function () {
  'use strict';

  var ctx = null;
  var master = null;
  var muted = false;
  var unlocked = false;

  function ensure() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : 0.9;
        master.connect(ctx.destination);
      } catch (e) { return null; }
    }
    if (ctx.state === 'suspended') { ctx.resume(); }
    return ctx;
  }

  function now() { return ctx ? ctx.currentTime : 0; }

  function tone(opts) {
    var c = ensure();
    if (!c || muted) return;
    var t0 = now() + (opts.delay || 0);
    var osc = c.createOscillator();
    var g = c.createGain();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(opts.freq, t0);
    if (opts.to) osc.frequency.exponentialRampToValueAtTime(Math.max(30, opts.to), t0 + opts.dur);
    var peak = opts.gain == null ? 0.12 : opts.gain;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + Math.min(0.02, opts.dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);
    var node = osc;
    if (opts.filter) {
      var f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(opts.filter, t0);
      osc.connect(f); node = f;
    }
    node.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + opts.dur + 0.02);
  }

  function noise(dur, gain, filterFreq) {
    var c = ensure();
    if (!c || muted) return;
    var len = Math.floor(c.sampleRate * dur);
    var buf = c.createBuffer(1, len, c.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    var src = c.createBufferSource();
    src.buffer = buf;
    var f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = filterFreq || 1200;
    f.Q.value = 0.8;
    var g = c.createGain();
    g.gain.value = gain || 0.05;
    src.connect(f); f.connect(g); g.connect(master);
    src.start();
  }

  var Sfx = {
    unlock: function () {
      if (unlocked) { ensure(); return; }
      unlocked = true;
      ensure();
    },
    setMuted: function (m) {
      muted = !!m;
      if (master && ctx) {
        master.gain.cancelScheduledValues(now());
        master.gain.setTargetAtTime(muted ? 0 : 0.9, now(), 0.01);
      }
    },
    isMuted: function () { return muted; },
    shoot: function () {
      tone({ freq: 420, to: 900, dur: 0.09, type: 'square', gain: 0.05 });
      noise(0.05, 0.02, 2200);
    },
    pop: function (n) {
      var step = Math.min(n || 0, 6);
      tone({ freq: 520 * Math.pow(1.12, step), to: 880 * Math.pow(1.12, step), dur: 0.11, type: 'triangle', gain: 0.1 });
      tone({ freq: 1040 * Math.pow(1.06, step), dur: 0.07, type: 'sine', gain: 0.05, delay: 0.02 });
    },
    drop: function (count) {
      tone({ freq: 340, to: 120, dur: 0.42, type: 'sawtooth', gain: 0.06, filter: 900 });
      noise(0.3, 0.03, 700);
      if (count > 4) tone({ freq: 180, to: 90, dur: 0.5, type: 'sine', gain: 0.07, delay: 0.05 });
    },
    bounce: function () { tone({ freq: 700, to: 500, dur: 0.05, type: 'sine', gain: 0.04 }); },
    win: function () {
      var notes = [523.25, 659.25, 783.99, 1046.5];
      for (var i = 0; i < notes.length; i++) {
        tone({ freq: notes[i], dur: 0.3, type: 'sine', gain: 0.11, delay: i * 0.11 });
        tone({ freq: notes[i] * 2, dur: 0.2, type: 'triangle', gain: 0.03, delay: i * 0.11 });
      }
    },
    lose: function () {
      tone({ freq: 400, to: 150, dur: 0.55, type: 'sawtooth', gain: 0.08, filter: 700 });
      tone({ freq: 200, to: 90, dur: 0.6, type: 'sine', gain: 0.06, delay: 0.05 });
    },
    ui: function () { tone({ freq: 660, to: 880, dur: 0.06, type: 'sine', gain: 0.05 }); },
    swap: function () { tone({ freq: 520, to: 780, dur: 0.08, type: 'triangle', gain: 0.06 }); }
  };

  window.Sfx = Sfx;
})();
