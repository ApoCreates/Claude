/* Phone screen — joins a round, answers, shows the result. */
(function () {
  'use strict';

  var KEY = 'aigency-live-me';
  var qs = new URLSearchParams(location.search);
  if (qs.get('u')) KEY += '-' + qs.get('u'); // lets several test phones share one browser
  var view = $('#view');
  var me = { code: '', id: '', name: '' };
  var S = null, net = null, chosen = null, deadline = 0, lastSeen = 0, lastKey = '', soundedFor = '', joinTimer = null, ansTimer = null, startedAt = 0;

  try { var saved = JSON.parse(localStorage.getItem(KEY)); if (saved && saved.id) me = saved; } catch (e) {}
  var urlCode = (qs.get('g') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  var fmt = function (n) { return Math.round(n).toLocaleString('en-US'); };
  var mine = function () { return S && S.P && S.P[me.id]; };

  function connect() {
    startedAt = Date.now(); lastSeen = 0; S = null; lastKey = '';
    net = Net.connect(me.code, function (ev, p) {
      if (ev !== 'state' || !p || p.code !== me.code) return;
      S = p; lastSeen = Date.now();
      if (S.ph === 'question') deadline = performance.now() + S.left;
      if (chosen && (S.ph !== 'question' || S.qi !== chosen.qi)) { if (S.ph !== 'reveal') chosen = null; }
      draw();
    }, function (st) {
      $('#conn').textContent = st === 'live' ? 'Live' : 'Reconnecting';
      $('#conn').className = 'chip ' + (st === 'live' ? 'ok' : 'warn');
      if (st === 'live') hello();
    });
    clearInterval(joinTimer);
    joinTimer = setInterval(function () { if (!mine()) hello(); draw(); }, 2000);
    draw();
  }
  function hello() { if (net) net.send('join', { id: me.id, n: me.name }); }

  function submitJoin(code, name) {
    code = code.toUpperCase().replace(/[^A-Z]/g, '');
    name = name.trim().slice(0, 16);
    if (code.length !== 4 || !name) return false;
    if (me.code !== code || !me.id) me.id = 'p' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    me.code = code; me.name = name;
    try { localStorage.setItem(KEY, JSON.stringify(me)); } catch (e) {}
    Sfx.unlock(); Sfx.lock();
    connect();
    return true;
  }
  function leave() {
    try { localStorage.removeItem(KEY); } catch (e) {}
    location.href = location.pathname + (qs.has('local') ? '?local=1' + (qs.get('u') ? '&u=' + qs.get('u') : '') : '');
  }

  function pick(c) {
    if (!S || S.ph !== 'question' || chosen) return;
    chosen = { qi: S.qi, c: c };
    Sfx.lock(); if (navigator.vibrate) navigator.vibrate(30);
    var send = function () { if (net && chosen) net.send('answer', { id: me.id, qi: chosen.qi, c: chosen.c }); };
    send(); clearInterval(ansTimer);
    ansTimer = setInterval(function () {
      var p = mine();
      if (!chosen || !S || S.ph !== 'question' || (p && p[3])) { clearInterval(ansTimer); return; }
      send();
    }, 1200);
    draw();
  }

  /* ---------- views ---------- */
  function teamOf(p) { return TEAMS[p[1]]; }
  function scoreline() {
    var p = mine(), tot = S.T.a + S.T.b, pct = tot ? Math.max(8, Math.min(92, S.T.a / tot * 100)) : 50;
    return '<div class="mini"><div class="minirow"><span class="dot ta"></span>Sunrise <b>' + fmt(S.T.a) + '</b><span class="sp"></span><b>' + fmt(S.T.b) + '</b> Dusk<span class="dot tb"></span></div>' +
      '<div class="tbarwrap"><div class="tfill" style="width:' + pct + '%"></div></div>' +
      '<p class="mono muted">Your points: ' + fmt(p[2]) + '</p></div>';
  }
  function rank() {
    var arr = Object.keys(S.P).map(function (id) { return { id: id, s: S.P[id][2] }; }).sort(function (a, b) { return b.s - a.s; });
    for (var i = 0; i < arr.length; i++) if (arr[i].id === me.id) return { pos: i + 1, of: arr.length };
    return { pos: 0, of: arr.length };
  }

  var V = {
    form: function () {
      return '<section class="card formv"><p class="eyebrow">/ Live round</p><h1 class="display">Join the <em>room.</em></h1>' +
        '<form id="joinform" autocomplete="off"><label class="mono" for="code">Code on the screen</label>' +
        '<input id="code" class="in codein" inputmode="latin" autocapitalize="characters" maxlength="4" placeholder="ABCD" value="' + esc(urlCode || '') + '">' +
        '<label class="mono" for="name">Your first name</label>' +
        '<input id="name" class="in" maxlength="16" placeholder="Name" value="' + esc(me.name || '') + '">' +
        '<button class="btn primary big" type="submit">Join</button><p id="err" class="err" hidden>Enter the four-letter code and your name.</p></form></section>';
    },
    finding: function () {
      var late = Date.now() - startedAt > 9000;
      return '<section class="card center"><p class="eyebrow">/ Room ' + esc(me.code) + '</p><h1 class="display">' + (late ? 'No round <em>found.</em>' : 'Finding the <em>room.</em>') + '</h1>' +
        '<p class="lede">' + (late ? 'Check the code on the big screen, and your connection.' : 'One moment.') + '</p>' +
        (late ? '<button id="leave" class="btn">Change code</button>' : '<div class="pulse"></div>') + '</section>';
    },
    lobby: function () {
      var p = mine(), t = teamOf(p);
      return '<section class="teamcard ' + t.cls + '"><p class="eyebrow">/ You are in</p><p class="hello">' + esc(p[0]) + ', you play for</p><h1 class="display">Team <em>' + t.name + '</em></h1>' +
        '<p class="lede">Eyes on the big screen. The round starts when everyone is in.</p><p class="mono">' + (S.T.an + S.T.bn) + ' in the room · ' + esc(S.day) + ' · ' + esc(S.title) + '</p></section>';
    },
    ready: function () {
      return '<section class="card center"><p class="eyebrow">/ Question ' + (S.qi + 1) + ' of ' + S.n + '</p><h1 class="display">Get <em>ready.</em></h1><p class="lede">Fastest right answer scores highest.</p><div class="pulse"></div></section>';
    },
    question: function () {
      return '<section class="qv"><p class="eyebrow">/ Question ' + (S.qi + 1) + ' of ' + S.n + '</p><h2 class="pq">' + esc(S.q.t) + '</h2><div class="tline"><i id="ptbar"></i></div>' +
        '<div class="pbtns">' + S.q.o.map(function (o, i) {
          return '<button class="pbtn o' + i + '" data-c="' + i + '"><span class="shape">' + SHAPES[i] + '</span><span>' + esc(o) + '</span></button>';
        }).join('') + '</div></section>';
    },
    locked: function () {
      var c = chosen ? chosen.c : -1;
      return '<section class="card center"><p class="eyebrow">/ Question ' + (S.qi + 1) + ' of ' + S.n + '</p><h1 class="display">Locked <em>in.</em></h1>' +
        (c >= 0 && S.q ? '<div class="pbtn static o' + c + '"><span class="shape">' + SHAPES[c] + '</span><span>' + esc(S.q.o[c]) + '</span></div>' : '') +
        '<p class="lede">Eyes on the big screen.</p><div class="tline"><i id="ptbar"></i></div></section>';
    },
    reveal: function () {
      var p = mine(), ok = p[4] === 1, missed = p[6] === -1;
      return '<section class="res ' + (ok ? 'good' : 'bad') + '"><p class="eyebrow">/ Question ' + (S.qi + 1) + ' of ' + S.n + '</p>' +
        '<div class="mark">' + (ok ? '<svg viewBox="0 0 48 48"><path d="M8 25l11 11L40 13" fill="none" stroke="currentColor" stroke-width="5"/></svg>' : '<svg viewBox="0 0 48 48"><path d="M11 11l26 26M37 11L11 37" fill="none" stroke="currentColor" stroke-width="5"/></svg>') + '</div>' +
        '<h1 class="display">' + (ok ? 'Right. <em>+' + fmt(p[5]) + '</em>' : missed ? 'Out of <em>time.</em>' : 'Not this <em>one.</em>') + '</h1>' +
        (ok && p[7] >= 3 ? '<p class="streak mono">' + p[7] + ' in a row · streak bonus included</p>' : '') +
        '<div class="answer"><p class="eyebrow">/ The answer</p><p class="atext">' + esc(S.q.o[S.ans]) + '</p><p class="why">' + esc(S.fact) + '</p></div>' + scoreline() + '</section>';
    },
    final: function () {
      var p = mine(), w = S.win, won = w === p[1], r = rank();
      return '<section class="res fin ' + (w === 'tie' ? 'tie' : won ? 'good' : 'bad') + '"><p class="eyebrow">/ Final result</p><img class="sun" src="assets/sun.png" alt="">' +
        '<h1 class="display">' + (w === 'tie' ? 'A shared <em>horizon.</em>' : 'Team <em>' + TEAMS[w].name + '</em> takes it.') + '</h1>' +
        '<p class="lede">' + (w === 'tie' ? 'Level to the last point.' : won ? 'That is your team. Well played, ' + esc(p[0]) + '.' : 'Close one, ' + esc(p[0]) + '. Next round is yours.') + '</p>' +
        (S.tb ? '<p class="mono muted">' + esc(S.tb) + '</p>' : '') +
        '<p class="place"><b>' + fmt(p[2]) + '</b> points · place ' + r.pos + ' of ' + r.of + '</p>' + scoreline() +
        '<div class="trainer"><p class="eyebrow">/ Your trainer</p><p class="tn">Abdullah Abudiak</p><p>Founder &amp; CEO, The Aigency</p><p class="mono"><a href="https://ai-gency.ai">ai-gency.ai</a> · @theaigency.io</p></div></section>';
    }
  };

  function which() {
    if (!me.code || !net) return 'form';
    if (!S || !mine()) return 'finding';
    if (S.ph === 'question') return (chosen || mine()[3]) ? 'locked' : 'question';
    return S.ph;
  }
  function draw() {
    var v = which(), p = mine();
    var key = v + '|' + (S ? S.qi : '') + '|' + (p ? p[1] : '') + '|' + (v === 'finding' ? (Date.now() - startedAt > 9000) : '') + '|' + (v === 'lobby' ? S.T.an + S.T.bn : '');
    document.body.dataset.team = p ? p[1] : '';
    if (key === lastKey) return;
    lastKey = key;
    view.innerHTML = V[v]();
    if ((v === 'reveal' || v === 'final') && soundedFor !== key) {
      soundedFor = key;
      var good = v === 'reveal' ? p[4] === 1 : (S.win === p[1] || S.win === 'tie');
      if (good) { v === 'final' ? Sfx.win() : Sfx.correct(); confetti({ count: v === 'final' ? 180 : 90, center: true }); if (navigator.vibrate) navigator.vibrate([40, 40, 80]); }
      else { if (v === 'reveal') Sfx.wrong(); if (navigator.vibrate) navigator.vibrate(220); }
    }
    if (v === 'ready') Sfx.ready();
  }

  /* timer bar + stale-connection notice */
  (function loop() {
    var b = document.getElementById('ptbar');
    if (b && S && S.ph === 'question') b.style.width = Math.max(0, (deadline - performance.now()) / (S.dur * 10)) + '%';
    var stale = net && lastSeen && Date.now() - lastSeen > 6000;
    document.body.classList.toggle('stale', !!stale);
    requestAnimationFrame(loop);
  })();

  view.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!submitJoin($('#code').value, $('#name').value)) $('#err').hidden = false;
  });
  view.addEventListener('click', function (e) {
    var b = e.target.closest('[data-c]'); if (b) return pick(+b.dataset.c);
    if (e.target.closest('#leave')) leave();
  });
  view.addEventListener('input', function (e) { if (e.target.id === 'code') e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); });
  $('#leavebtn').addEventListener('click', leave);

  /* boot: rejoin automatically after a refresh */
  if (me.code && me.id && me.name && (!urlCode || urlCode === me.code)) connect(); else { me.code = ''; draw(); }
})();
