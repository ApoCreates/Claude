/* Shared: live transport, sound, confetti, small helpers. */
(function () {
  'use strict';

  var RT_URL = 'https://oolvmkbtyebbtsxpwrum.supabase.co';
  var RT_KEY = 'sb_publishable_73RSLdEQ21CfeznBPjLj6g_hf78cUi6'; // publishable key, safe in the browser
  var EVENTS = ['state', 'join', 'answer'];
  var qs = new URLSearchParams(location.search);

  /* ---------- helpers ---------- */
  window.$ = function (s, el) { return (el || document).querySelector(s); };
  window.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  window.TEAMS = { a: { name: 'Sunrise', cls: 'ta' }, b: { name: 'Dusk', cls: 'tb' } };
  window.SHAPES = [
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/></svg>',
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17"/></svg>',
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 22 21H2z"/></svg>',
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 22 12 12 22 2 12z"/></svg>'
  ];
  window.LETTERS = ['A', 'B', 'C', 'D'];

  /* ---------- live transport ----------
     Net.connect(code, onMessage, onStatus) -> { send(event, payload) }
     ?local=1 swaps in a same-browser channel, used for rehearsal and tests. */
  window.Net = {
    connect: function (code, onMsg, onStatus) {
      var topic = 'aigency-live-' + code;
      if (qs.has('local')) {
        var bc = new BroadcastChannel(topic);
        bc.onmessage = function (e) { onMsg(e.data.e, e.data.p); };
        setTimeout(function () { onStatus('live'); }, 0);
        return { send: function (e, p) { bc.postMessage({ e: e, p: p }); } };
      }
      var client = window.supabase.createClient(RT_URL, RT_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
        realtime: { params: { eventsPerSecond: 30 } }
      });
      var ch = null, live = false, retry = null;
      function open() {
        if (ch) { try { client.removeChannel(ch); } catch (e) {} }
        ch = client.channel(topic, { config: { broadcast: { self: false, ack: false } } });
        EVENTS.forEach(function (ev) {
          ch.on('broadcast', { event: ev }, function (m) { onMsg(m.event, m.payload); });
        });
        ch.subscribe(function (st) {
          if (st === 'SUBSCRIBED') { live = true; onStatus('live'); }
          else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' || st === 'CLOSED') {
            live = false; onStatus('down');
            clearTimeout(retry); retry = setTimeout(open, 2500);
          }
        });
      }
      open();
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden && !live) { clearTimeout(retry); open(); }
      });
      window.addEventListener('online', function () { if (!live) { clearTimeout(retry); open(); } });
      return {
        send: function (e, p) {
          if (!ch || !live) return;
          try { ch.send({ type: 'broadcast', event: e, payload: p }); } catch (err) {}
        }
      };
    }
  };

  /* ---------- sound (synthesised, no files) ---------- */
  var ctx = null, muted = false;
  function ac() {
    if (!ctx) {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ctx = new C();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, start, dur, type, vol, slideTo) {
    var c = ac(); if (!c || muted) return;
    var t = c.currentTime + start;
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + dur + 0.05);
  }
  window.Sfx = {
    unlock: function () { ac(); },
    mute: function (m) { muted = m; },
    isMuted: function () { return muted; },
    join: function () { tone(660, 0, 0.09, 'triangle', 0.16); tone(990, 0.07, 0.12, 'triangle', 0.14); },
    tick: function () { tone(880, 0, 0.05, 'square', 0.06); },
    tock: function () { tone(1320, 0, 0.07, 'square', 0.09); },
    lock: function () { tone(520, 0, 0.07, 'triangle', 0.18); tone(780, 0.06, 0.1, 'triangle', 0.16); },
    ready: function () { tone(392, 0, 0.14, 'triangle', 0.2); },
    go: function () { tone(196, 0, 0.5, 'sawtooth', 0.1, 784); tone(784, 0.42, 0.3, 'triangle', 0.2); },
    reveal: function () { tone(523, 0, 0.12, 'triangle', 0.2); tone(659, 0.1, 0.12, 'triangle', 0.2); tone(784, 0.2, 0.3, 'triangle', 0.22); },
    correct: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * 0.085, 0.22, 'triangle', 0.22); }); },
    wrong: function () { tone(220, 0, 0.22, 'sawtooth', 0.14, 150); tone(160, 0.18, 0.34, 'sawtooth', 0.14, 90); },
    win: function () {
      [523, 523, 523, 659, 784, 659, 784, 1047].forEach(function (f, i) {
        tone(f, [0, 0.16, 0.32, 0.48, 0.72, 0.96, 1.12, 1.3][i], i === 7 ? 0.9 : 0.2, 'triangle', 0.24);
        tone(f / 2, [0, 0.16, 0.32, 0.48, 0.72, 0.96, 1.12, 1.3][i], i === 7 ? 0.9 : 0.2, 'sine', 0.14);
      });
    }
  };

  /* ---------- confetti (one burst, brand colours) ---------- */
  var COLORS = ['#D9A24A', '#C4612A', '#8B2E1F', '#F4EFE5', '#FFCB58'];
  window.confetti = function (opts) {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    opts = opts || {};
    var cv = document.getElementById('fx'); if (!cv) return;
    var W = cv.width = innerWidth, Hh = cv.height = innerHeight, g = cv.getContext('2d');
    var n = opts.count || 140, colors = opts.colors || COLORS, parts = [];
    for (var i = 0; i < n; i++) {
      var fromLeft = i % 2 === 0;
      parts.push({
        x: opts.center ? W / 2 : (fromLeft ? 0 : W), y: opts.center ? Hh * 0.45 : Hh * 0.75,
        vx: (opts.center ? (Math.random() - 0.5) * 22 : (fromLeft ? 1 : -1) * (6 + Math.random() * 14)),
        vy: -(8 + Math.random() * 16), w: 6 + Math.random() * 9, h: 8 + Math.random() * 12,
        r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.4, c: colors[i % colors.length]
      });
    }
    var t0 = performance.now(), life = opts.life || 3200;
    (function frame(now) {
      var k = (now - t0) / life;
      g.clearRect(0, 0, W, Hh);
      if (k >= 1) return;
      parts.forEach(function (p) {
        p.vy += 0.42; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        g.save(); g.translate(p.x, p.y); g.rotate(p.r);
        g.globalAlpha = Math.max(0, 1 - Math.max(0, k - 0.6) / 0.4);
        g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore();
      });
      requestAnimationFrame(frame);
    })(t0);
  };
})();
