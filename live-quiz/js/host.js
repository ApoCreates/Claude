/* Trainer screen — the single source of truth for a round. */
(function () {
  'use strict';

  var KEY = 'aigency-live-host';
  var qs = new URLSearchParams(location.search);
  var stage = $('#stage');
  var BOT_NAMES = ['Mariam', 'Omar', 'Layla', 'Yousef', 'Noura', 'Khalid', 'Sara', 'Hamad', 'Reem', 'Zayed', 'Hind', 'Faisal', 'Dana', 'Tariq', 'Maha', 'Saif'];

  function genCode() {
    var A = 'ABCDEFGHJKLMNPQRSTUVWXYZ', s = '';
    for (var i = 0; i < 4; i++) s += A[Math.floor(Math.random() * A.length)];
    return s;
  }
  function fresh() {
    return { code: genCode(), pack: 0, dur: 20, ph: 'lobby', qi: -1, P: {}, ans: {}, endsAt: 0, readyAt: 0, cnt: null, win: null, tb: '', ts: Date.now() };
  }
  function load() {
    if (qs.has('new')) return null;
    try {
      var h = JSON.parse(localStorage.getItem(KEY));
      if (h && h.code && Date.now() - h.ts < 8 * 3600 * 1000) return h;
    } catch (e) {}
    return null;
  }
  function save() { H.ts = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(H)); } catch (e) {} }

  var H = load() || fresh();
  if (qs.has('new')) { // drop the flag so a refresh resumes this game instead of starting another
    qs.delete('new'); history.replaceState(null, '', location.pathname + (qs.toString() ? '?' + qs : ''));
  }
  var pack = function () { return window.PACKS[H.pack]; };
  var cur = function () { return pack().qs[H.qi]; };
  var ids = function () { return Object.keys(H.P); };
  var fmt = function (n) { return Math.round(n).toLocaleString('en-US'); };

  /* ---------- teams ---------- */
  function stats() {
    var out = { a: { n: 0, sum: 0, k: 0, ms: 0, round: 0 }, b: { n: 0, sum: 0, k: 0, ms: 0, round: 0 } };
    ids().forEach(function (id) {
      var p = H.P[id], t = out[p.t];
      t.n++; t.sum += p.s; t.k += p.k; t.ms += p.ms; if (p.r) t.round += p.r.p;
    });
    ['a', 'b'].forEach(function (k) {
      var t = out[k];
      t.avg = t.n ? Math.round(t.sum / t.n) : 0;
      t.gain = t.n ? Math.round(t.round / t.n) : 0;
    });
    return out;
  }
  function smallerTeam() {
    var s = stats();
    if (s.a.n === s.b.n) return ids().length % 2 === 0 ? 'a' : 'b';
    return s.a.n < s.b.n ? 'a' : 'b';
  }
  function addPlayer(id, name, bot) {
    if (H.P[id]) return false;
    H.P[id] = { n: String(name).trim().slice(0, 16) || 'Guest', t: smallerTeam(), s: 0, k: 0, ms: 0, st: 0, r: null, bot: !!bot };
    return true;
  }

  /* ---------- network ---------- */
  function snapshot() {
    var s = stats(), P = {};
    var showRes = H.ph === 'reveal' || H.ph === 'final';
    ids().forEach(function (id) {
      var p = H.P[id];
      P[id] = [p.n, p.t, p.s, H.ans[id] ? 1 : 0, showRes && p.r ? (p.r.ok ? 1 : 0) : -1, showRes && p.r ? p.r.p : 0, showRes && p.r ? p.r.c : -1, p.st];
    });
    var S = {
      code: H.code, ph: H.ph, day: pack().day, title: pack().title, qi: H.qi, n: pack().qs.length,
      dur: H.dur, left: H.ph === 'question' ? Math.max(0, H.endsAt - Date.now()) : 0,
      P: P, T: { a: s.a.avg, b: s.b.avg, an: s.a.n, bn: s.b.n }
    };
    if (H.ph === 'question' || H.ph === 'reveal') S.q = { t: cur().q, o: cur().o };
    if (H.ph === 'reveal') { S.ans = cur().a; S.fact = cur().f; }
    if (H.ph === 'final') { S.win = H.win; S.tb = H.tb; }
    return S;
  }
  var net = Net.connect(H.code, onMsg, function (st) {
    var el = $('#conn'); el.textContent = st === 'live' ? 'Live' : 'Reconnecting';
    el.className = 'chip ' + (st === 'live' ? 'ok' : 'warn');
    if (st === 'live') pub();
  });
  var pubTimer = null;
  function pub() { save(); net.send('state', snapshot()); }
  function pubSoon() { clearTimeout(pubTimer); pubTimer = setTimeout(pub, 120); }
  setInterval(pub, 1000);

  function onMsg(ev, p) {
    if (!p || !p.id) return;
    if (ev === 'join') {
      if (addPlayer(p.id, p.n)) {
        Sfx.join();
        if (H.ph === 'lobby') drawTeams(); else drawTug();
      }
      pubSoon();
    } else if (ev === 'answer') {
      takeAnswer(p.id, p.qi, p.c);
    }
  }
  function takeAnswer(id, qi, c) {
    if (H.ph !== 'question' || qi !== H.qi || !H.P[id] || H.ans[id]) return;
    if (!(c >= 0 && c <= 3)) return;
    H.ans[id] = { c: c, at: Math.max(0, H.dur * 1000 - (H.endsAt - Date.now())) };
    drawCount(); pubSoon();
    if (Object.keys(H.ans).length >= ids().length) setTimeout(function () { if (H.ph === 'question') closeQuestion(); }, 700);
  }

  /* ---------- flow ---------- */
  function startNext() {
    if (!ids().length) return;
    Sfx.unlock();
    H.qi++; H.ph = 'ready'; H.ans = {}; H.cnt = null; H.readyAt = Date.now() + 3600;
    ids().forEach(function (id) { H.P[id].r = null; });
    render(); pub();
  }
  function openQuestion() {
    H.ph = 'question'; H.endsAt = Date.now() + H.dur * 1000; lastTick = 99;
    Sfx.go(); render(); pub(); runBots();
  }
  function closeQuestion() {
    var q = cur(), durMs = H.dur * 1000, cnt = [0, 0, 0, 0];
    ids().forEach(function (id) {
      var p = H.P[id], a = H.ans[id];
      if (!a) { p.r = { ok: false, p: 0, c: -1, at: durMs }; p.st = 0; return; }
      cnt[a.c]++;
      var ok = a.c === q.a, pts = 0;
      if (ok) {
        p.st++; p.k++; p.ms += a.at;
        pts = Math.round(500 + 500 * (1 - Math.min(1, a.at / durMs))) + (p.st >= 3 ? 100 : 0);
      } else p.st = 0;
      p.s += pts; p.r = { ok: ok, p: pts, c: a.c, at: a.at };
    });
    H.cnt = cnt; H.ph = 'reveal';
    Sfx.reveal(); render(); pub();
  }
  function finish() {
    var s = stats(), win = 'tie', tb = '';
    if (s.a.avg !== s.b.avg) win = s.a.avg > s.b.avg ? 'a' : 'b';
    else {
      var acA = s.a.n ? s.a.k / s.a.n : 0, acB = s.b.n ? s.b.k / s.b.n : 0;
      if (acA !== acB) { win = acA > acB ? 'a' : 'b'; tb = 'Level on points. Decided on accuracy.'; }
      else {
        var spA = s.a.k ? s.a.ms / s.a.k : 1e9, spB = s.b.k ? s.b.ms / s.b.k : 1e9;
        if (spA !== spB) { win = spA < spB ? 'a' : 'b'; tb = 'Level on points and accuracy. Decided on speed.'; }
      }
    }
    H.win = win; H.tb = tb; H.ph = 'final';
    render(); pub(); Sfx.win();
    confetti({ count: 260, life: 5200, colors: win === 'b' ? ['#8B2E1F', '#C4612A', '#F4EFE5'] : win === 'a' ? ['#D9A24A', '#FFCB58', '#F4EFE5'] : undefined });
    setTimeout(function () { confetti({ count: 160, center: true }); }, 900);
  }
  function advance() {
    if (H.ph === 'lobby') startNext();
    else if (H.ph === 'question') closeQuestion();
    else if (H.ph === 'reveal') { if (H.qi + 1 < pack().qs.length) startNext(); else finish(); }
  }
  function backToLobby(keepPlayers) {
    var old = H;
    H = fresh(); H.code = old.code; H.dur = old.dur;
    H.pack = Math.min(old.pack + (old.ph === 'final' ? 1 : 0), window.PACKS.length - 1);
    if (keepPlayers) Object.keys(old.P).forEach(function (id) {
      var p = old.P[id]; H.P[id] = { n: p.n, t: p.t, s: 0, k: 0, ms: 0, st: 0, r: null, bot: p.bot };
    });
    render(); pub();
  }
  function newGame() {
    if (!confirm('Start a fresh game with a new code? Everyone will need to join again.')) return;
    localStorage.removeItem(KEY);
    location.href = location.pathname + (qs.has('local') ? '?local=1&new=1' : '?new=1');
  }

  /* ---------- rehearsal bots ---------- */
  function runBots() {
    var qi = H.qi;
    ids().forEach(function (id) {
      if (!H.P[id].bot) return;
      var correct = Math.random() < (H.P[id].t === 'a' ? 0.66 : 0.6);
      var c = correct ? cur().a : Math.floor(Math.random() * 4);
      setTimeout(function () { takeAnswer(id, qi, c); }, 1200 + Math.random() * (H.dur * 1000 - 4000));
    });
  }

  /* ---------- clock ---------- */
  var lastTick = 99, lastReady = 9;
  setInterval(function () {
    if (H.ph === 'ready') {
      var r = Math.ceil((H.readyAt - Date.now()) / 1000);
      var el = $('#count'); if (el && r > 0 && el.textContent !== String(r)) { el.textContent = r; }
      if (r !== lastReady && r > 0) { lastReady = r; Sfx.ready(); }
      if (Date.now() >= H.readyAt) { lastReady = 9; openQuestion(); }
    } else if (H.ph === 'question') {
      var left = H.endsAt - Date.now(), sec = Math.max(0, Math.ceil(left / 1000));
      var n = $('#tnum'), b = $('#tbar');
      if (n) { n.textContent = sec; n.classList.toggle('hot', sec <= 5); }
      if (b) b.style.width = Math.max(0, left / (H.dur * 10)) + '%';
      if (sec !== lastTick) { lastTick = sec; if (sec <= 5 && sec > 0) Sfx.tock(); else if (sec > 0) Sfx.tick(); }
      if (left <= 0) closeQuestion();
    }
  }, 100);

  /* ---------- drawing ---------- */
  function joinUrl() {
    var u = new URL('./', location.href);
    return { full: u.href + '?g=' + H.code + (qs.has('local') ? '&local=1' : ''), show: (u.host + u.pathname).replace(/\/$/, '') };
  }
  function qrSvg(text) {
    var q = window.qrcode(0, 'M'); q.addData(text); q.make();
    return q.createSvgTag({ cellSize: 8, margin: 0, scalable: true })
      .replace(/fill="white"/g, 'fill="#F4EFE5"').replace(/fill="black"/g, 'fill="#15140F"');
  }
  function chip(id) {
    var p = H.P[id];
    return '<button class="pchip ' + TEAMS[p.t].cls + '" data-id="' + esc(id) + '" title="Move to the other team">' + esc(p.n) + '</button>';
  }
  function drawTeams() {
    var el = $('#teams'); if (!el) return;
    var s = stats(), html = '';
    ['a', 'b'].forEach(function (t) {
      var list = ids().filter(function (id) { return H.P[id].t === t; });
      html += '<div class="tcol ' + TEAMS[t].cls + '"><div class="thead"><span class="tname">Team ' + TEAMS[t].name + '</span><span class="mono">' + s[t].n + '</span></div><div class="chips">' +
        (list.length ? list.map(chip).join('') : '<span class="empty">Waiting for the first name</span>') + '</div></div>';
    });
    el.innerHTML = html;
    var b = $('#primary'); if (b) b.disabled = !ids().length;
    var c = $('#pcount'); if (c) c.textContent = ids().length + (ids().length === 1 ? ' player in the room' : ' players in the room');
  }
  function tugHtml() {
    var s = stats(), tot = s.a.avg + s.b.avg, pct = tot ? Math.max(8, Math.min(92, s.a.avg / tot * 100)) : 50;
    return '<div class="tug" id="tug"><div class="tside ta"><span class="tname">Sunrise</span><span class="tscore">' + fmt(s.a.avg) + '</span></div>' +
      '<div class="tbarwrap"><div class="tfill" style="width:' + pct + '%"></div><span class="tmid"></span></div>' +
      '<div class="tside tb"><span class="tscore">' + fmt(s.b.avg) + '</span><span class="tname">Dusk</span></div></div>';
  }
  function drawTug() { var el = $('#tug'); if (el) el.outerHTML = tugHtml(); }
  function drawCount() {
    var el = $('#acount'); if (el) el.textContent = Object.keys(H.ans).length + ' / ' + ids().length + ' answered';
  }
  function opts(reveal) {
    var q = cur(), max = reveal ? Math.max.apply(null, H.cnt.concat([1])) : 1;
    return '<div class="opts' + (reveal ? ' revealed' : '') + '">' + q.o.map(function (o, i) {
      var cls = 'opt o' + i + (reveal ? (i === q.a ? ' right' : ' dim') : '');
      return '<div class="' + cls + '"><span class="shape">' + SHAPES[i] + '</span><span class="otext">' + esc(o) + '</span>' +
        (reveal ? '<span class="ocount"><i style="height:' + Math.round(H.cnt[i] / max * 100) + '%"></i><b>' + H.cnt[i] + '</b></span>' : '') + '</div>';
    }).join('') + '</div>';
  }
  function head() {
    return '<span class="eyebrow">/ ' + esc(pack().day) + ' · ' + esc(pack().title) + ' · Question ' + (H.qi + 1) + ' of ' + pack().qs.length + '</span>';
  }

  var views = {
    lobby: function () {
      var j = joinUrl();
      return '<section class="lobby">' +
        '<div class="lleft"><p class="eyebrow">/ Join the round</p>' +
        '<h1 class="display">Phones out.<br><em>Minds on.</em></h1>' +
        '<div class="joinrow"><div class="qr">' + qrSvg(j.full) + '</div>' +
        '<div class="joininfo"><p class="eyebrow">Scan, or open</p><p class="url">' + esc(j.show) + '</p>' +
        '<p class="eyebrow">Then enter the code</p><p class="code">' + H.code + '</p></div></div></div>' +
        '<div class="lright"><div class="packs">' + window.PACKS.map(function (p, i) {
          return '<button class="pack' + (i === H.pack ? ' on' : '') + '" data-pack="' + i + '"><span class="mono">' + esc(p.day) + '</span><b>' + esc(p.title) + '</b><small>' + esc(p.sub) + '</small></button>';
        }).join('') + '</div>' +
        '<div id="teams" class="teams"></div>' +
        '<div class="actions"><button id="primary" class="btn primary">Start the round</button>' +
        '<button id="shuffle" class="btn">Shuffle teams</button>' +
        '<label class="mono sel">Timer <select id="dur">' + [10, 15, 20, 30, 45].map(function (d) { return '<option' + (d === H.dur ? ' selected' : '') + '>' + d + '</option>'; }).join('') + '</select> s</label>' +
        '<span id="pcount" class="mono muted"></span></div>' +
        '<p class="hint">Trainees answer on their phones. This screen only shows the question and the result. <a id="testphone" href="' + esc(j.full) + '" target="_blank" rel="noopener">Open a test phone in a new tab</a> to try it yourself.</p></div></section>';
    },
    ready: function () {
      return '<section class="ready">' + head() + '<h1 class="display">Question <em>' + (H.qi + 1) + '</em></h1><div id="count" class="count">3</div><p class="lede">Fastest right answer scores highest.</p></section>';
    },
    question: function () {
      return '<section class="qview"><div class="qtop">' + head() + '<span id="acount" class="mono chip"></span></div>' +
        '<div class="qrow"><h2 class="qtext">' + esc(cur().q) + '</h2><div class="timer"><span id="tnum">' + H.dur + '</span></div></div>' +
        '<div class="tline"><i id="tbar"></i></div>' + opts(false) + tugHtml() +
        '<div class="actions end"><span class="mono muted">Answer on your phone</span><span class="grow"></span><button id="primary" class="btn">Close answers</button></div></section>';
    },
    reveal: function () {
      var s = stats(), best = null;
      ids().forEach(function (id) { var p = H.P[id]; if (p.r && p.r.ok && (!best || p.r.at < best.r.at)) best = p; });
      var right = ids().filter(function (id) { return H.P[id].r && H.P[id].r.ok; }).length;
      var last = H.qi + 1 >= pack().qs.length;
      return '<section class="qview reveal"><div class="qtop">' + head() + '<span class="mono chip">' + right + ' of ' + ids().length + ' got it</span></div>' +
        '<div class="qrow"><h2 class="qtext small">' + esc(cur().q) + '</h2></div>' + opts(true) +
        '<div class="after"><div class="fact"><p class="eyebrow">/ Why it matters</p><p>' + esc(cur().f) + '</p></div>' +
        '<div class="round"><p class="eyebrow">/ This question</p>' +
        '<p class="gain"><span class="dot ta"></span>Sunrise <b>+' + fmt(s.a.gain) + '</b></p>' +
        '<p class="gain"><span class="dot tb"></span>Dusk <b>+' + fmt(s.b.gain) + '</b></p>' +
        (best ? '<p class="fastest mono">Fastest: ' + esc(best.n) + ' · ' + (best.r.at / 1000).toFixed(1) + 's</p>' : '<p class="fastest mono">Nobody got this one</p>') + '</div></div>' +
        tugHtml() + '<div class="actions end"><button id="primary" class="btn primary">' + (last ? 'Reveal the winner' : 'Next question') + '</button></div></section>';
    },
    final: function () {
      var s = stats(), w = H.win;
      var top = ids().map(function (id) { return H.P[id]; }).sort(function (x, y) { return y.s - x.s; }).slice(0, 5);
      var more = H.pack + 1 < window.PACKS.length;
      return '<section class="final ' + (w === 'tie' ? 'tie' : TEAMS[w].cls) + '">' +
        '<img class="rise" src="assets/sun.png" alt="">' +
        '<div class="fmain"><p class="eyebrow">/ ' + esc(pack().day) + ' · ' + esc(pack().title) + ' · Final result</p>' +
        '<h1 class="display">' + (w === 'tie' ? 'A shared <em>horizon.</em>' : 'Team <em>' + TEAMS[w].name + '</em> takes it.') + '</h1>' +
        (H.tb ? '<p class="lede">' + esc(H.tb) + '</p>' : '') +
        '<div class="fscores"><div class="fs ta' + (w === 'a' ? ' won' : '') + '"><span class="tname">Sunrise</span><b>' + fmt(s.a.avg) + '</b><small class="mono">avg points · ' + s.a.n + ' players</small></div>' +
        '<div class="fs tb' + (w === 'b' ? ' won' : '') + '"><span class="tname">Dusk</span><b>' + fmt(s.b.avg) + '</b><small class="mono">avg points · ' + s.b.n + ' players</small></div></div></div>' +
        '<div class="fside"><p class="eyebrow">/ Sharpest in the room</p><ol class="board">' + top.map(function (p, i) {
          return '<li><span class="mono rank">0' + (i + 1) + '</span><span class="dot ' + TEAMS[p.t].cls + '"></span><span class="bn">' + esc(p.n) + '</span><b>' + fmt(p.s) + '</b></li>';
        }).join('') + '</ol>' +
        '<div class="trainer"><p class="eyebrow">/ Your trainer</p><p class="tn">Abdullah Abudiak</p><p>Founder &amp; CEO, The Aigency · UAE-certified accredited trainer</p><p class="mono">ai-gency.ai · lab@ai-gency.ai · @theaigency.io</p></div>' +
        '<div class="actions"><button id="again" class="btn primary">' + (more ? 'Set up ' + esc(window.PACKS[H.pack + 1].day) : 'Play again') + '</button></div></div></section>';
    }
  };

  function render() {
    document.body.dataset.ph = H.ph;
    stage.innerHTML = views[H.ph]();
    $('#codechip').textContent = H.code;
    $('#packchip').textContent = pack().day + ' · ' + pack().title;
    if (H.ph === 'lobby') drawTeams();
    if (H.ph === 'question') drawCount();
  }

  /* ---------- controls ---------- */
  stage.addEventListener('click', function (e) {
    var t = e.target.closest('button'); if (!t) return;
    Sfx.unlock();
    if (t.id === 'primary') advance();
    else if (t.id === 'again') backToLobby(true);
    else if (t.id === 'shuffle') {
      var list = ids().sort(function () { return Math.random() - 0.5; });
      list.forEach(function (id, i) { H.P[id].t = i % 2 ? 'b' : 'a'; });
      drawTeams(); pub();
    } else if (t.dataset.pack) { H.pack = +t.dataset.pack; render(); pub(); }
    else if (t.dataset.id && H.ph === 'lobby') {
      var p = H.P[t.dataset.id]; p.t = p.t === 'a' ? 'b' : 'a'; drawTeams(); pub();
    }
  });
  stage.addEventListener('click', function (e) { // each test phone gets its own identity
    var a = e.target.closest('#testphone'); if (a) a.href = joinUrl().full + '&u=t' + Date.now().toString(36);
  });
  stage.addEventListener('change', function (e) { if (e.target.id === 'dur') { H.dur = +e.target.value; pub(); } });
  document.addEventListener('keydown', function (e) {
    if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
      e.preventDefault();
      var b = $('#primary') || $('#again'); if (b && !b.disabled) b.click();
    }
  });
  $('#sound').addEventListener('click', function () {
    Sfx.mute(!Sfx.isMuted()); this.textContent = Sfx.isMuted() ? 'Sound off' : 'Sound on'; Sfx.unlock();
  });
  $('#full').addEventListener('click', function () {
    if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(function () {});
  });
  $('#newgame').addEventListener('click', newGame);

  /* ---------- boot ---------- */
  var demo = parseInt(qs.get('demo'), 10);
  if (demo && !ids().length) for (var i = 0; i < Math.min(demo, 16); i++) addPlayer('bot' + i, BOT_NAMES[i], true);
  if (H.ph === 'ready') H.readyAt = Date.now() + 2000;
  render();
})();
