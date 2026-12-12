/* Ready Go — تحدي Ready Go: وضع لعب على نفس بنك الأسئلة، من غير سيرفر ومع localStorage بس */
(function () {
  "use strict";

  var RG = window.RG || (window.RG = { content: {} });
  var AR = "٠١٢٣٤٥٦٧٨٩";
  var OPT_KEYS = ["أ", "ب", "ج", "د"];
  var KEY = "readygo.game.v1";
  var SKEY = "readygo.sound.v1";

  var LEVELS = 3;
  var PER_LEVEL = 5;
  var START_LIVES = 4;
  var MAX_LIVES = 5;
  var LEVEL_TIME = [20, 16, 13];
  var LEVEL_LABEL = ["سهل", "متوسط", "صعب"];

  function ar(v) {
    return String(v == null ? "" : v).replace(/[0-9]/g, function (d) { return AR[+d]; });
  }

  /* ---------- storage ---------- */

  function loadAll() {
    try {
      var raw = localStorage.getItem(KEY);
      var obj = raw ? JSON.parse(raw) : null;
      return obj && typeof obj === "object" ? obj : {};
    } catch (e) { return {}; }
  }
  function saveAll(o) {
    try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {}
  }
  function bestFor(gradeKey) {
    var rec = loadAll()[gradeKey];
    return rec && rec.best ? rec : null;
  }

  /* ---------- sound (WebAudio, no files, offline) ---------- */

  var soundOn = (function () {
    try { return localStorage.getItem(SKEY) !== "0"; } catch (e) { return true; }
  })();
  var actx = null;

  function beep(freq, dur, type, when, vol) {
    if (!soundOn) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!actx) actx = new AC();
      if (actx.state === "suspended" && actx.resume) actx.resume();
      var t0 = actx.currentTime + (when || 0);
      var o = actx.createOscillator();
      var gn = actx.createGain();
      o.type = type || "sine";
      o.frequency.value = freq;
      gn.gain.setValueAtTime(0.0001, t0);
      gn.gain.exponentialRampToValueAtTime(vol || 0.07, t0 + 0.012);
      gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(gn);
      gn.connect(actx.destination);
      o.start(t0);
      o.stop(t0 + dur + 0.03);
    } catch (e) {}
  }
  function sndOk() { beep(640, 0.09, "triangle", 0, 0.07); beep(900, 0.12, "triangle", 0.08, 0.06); }
  function sndBad() { beep(200, 0.15, "sawtooth", 0, 0.045); beep(150, 0.2, "sawtooth", 0.11, 0.045); }
  function sndLevel() {
    [523, 659, 784, 1047].forEach(function (f, i) { beep(f, 0.13, "triangle", i * 0.1, 0.06); });
  }
  function sndTick() { beep(1200, 0.04, "square", 0, 0.025); }

  /* ---------- state ---------- */

  var G = null;
  var view = null;
  var opts = null;
  var lastTickSecond = -1;

  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function levelQueue(content, level) {
    var pool = [];
    var fallback = [];
    Object.keys(content.bank || {}).forEach(function (sk) {
      (content.bank[sk] || []).forEach(function (q) {
        var item = { skill: sk, q: q };
        if (q.lvl === level) pool.push(item);
        else fallback.push(item);
      });
    });
    if (pool.length < PER_LEVEL) pool = pool.concat(fallback);
    return shuffle(pool).slice(0, PER_LEVEL);
  }

  function skillName(id) {
    var out = id;
    ((G.content && G.content.skills) || []).forEach(function (s) { if (s.id === id) out = s.name; });
    return out;
  }

  function setView(html) {
    if (!view) return;
    view.innerHTML = html;
    window.scrollTo(0, 0);
  }

  function start(o) {
    opts = o || {};
    view = document.getElementById("view");
    if (!view || !opts.content || !opts.content.bank) return;

    G = {
      content: opts.content,
      gradeKey: opts.gradeKey,
      gradeShort: opts.gradeShort,
      subjectLabel: opts.subjectLabel,
      level: 1,
      idx: 0,
      queue: [],
      score: 0,
      streak: 0,
      bestStreak: 0,
      lives: START_LIVES,
      gainedHeart: false,
      correct: 0,
      asked: 0,
      levelCorrect: 0,
      missed: [],
      answered: false,
      last: null,
      remaining: LEVEL_TIME[0],
      timerId: null,
      deadline: 0,
      pausedLeft: null
    };

    view.addEventListener("click", onClick);
    document.addEventListener("visibilitychange", onVis);
    renderIntro();
  }

  function cleanup() {
    stopTimer();
    if (view) view.removeEventListener("click", onClick);
    document.removeEventListener("visibilitychange", onVis);
    G = null;
  }

  function leave() {
    cleanup();
    if (opts && opts.onExit) opts.onExit();
  }

  /* ---------- timer ---------- */

  function total() { return LEVEL_TIME[Math.min(G.level, LEVELS) - 1]; }

  function stopTimer() {
    if (G && G.timerId) { clearInterval(G.timerId); G.timerId = null; }
  }
  function runTimer() {
    stopTimer();
    lastTickSecond = -1;
    G.timerId = setInterval(tick, 100);
  }
  function tick() {
    if (!G) return;
    var left = Math.max(0, G.deadline - Date.now());
    G.remaining = left / 1000;
    paintTimer();
    var sec = Math.ceil(G.remaining);
    if (sec <= 3 && sec !== lastTickSecond && sec > 0) { lastTickSecond = sec; sndTick(); }
    if (left <= 0) { stopTimer(); timeUp(); }
  }
  function beginTimer() {
    G.remaining = total();
    G.deadline = Date.now() + G.remaining * 1000;
    lastTickSecond = -1;
    runTimer();
  }
  function paintTimer() {
    var bar = document.getElementById("gBar");
    var num = document.getElementById("gTime");
    var wrap = document.getElementById("gTimer");
    if (!G) return;
    var pct = Math.max(0, Math.min(100, (G.remaining / total()) * 100));
    if (bar) bar.style.width = pct + "%";
    if (num) num.textContent = ar(Math.ceil(G.remaining));
    if (wrap) wrap.className = "gtimer" + (G.remaining <= 5 ? " gtimer-low" : "");
  }

  function onVis() {
    if (!G) return;
    if (document.hidden) {
      if (G.timerId) {
        G.pausedLeft = Math.max(0, G.deadline - Date.now());
        stopTimer();
      }
    } else if (G.pausedLeft != null && !G.answered) {
      G.deadline = Date.now() + G.pausedLeft;
      G.pausedLeft = null;
      runTimer();
    }
  }

  /* ---------- screens ---------- */

  function hud() {
    var hearts = "";
    for (var i = 0; i < MAX_LIVES; i++) {
      if (i < G.lives) hearts += '<span class="heart">♥</span>';
      else if (i < Math.max(G.lives, 0) + 1 && i === G.lives) hearts += '<span class="heart heart-empty">♡</span>';
    }
    var html = '<div class="ghud">';
    html += '<span class="gpill gpill-lvl">المستوى ' + ar(G.level) + " · " + LEVEL_LABEL[G.level - 1] + "</span>";
    html += '<span class="gpill gpill-hearts" aria-label="قلوب">' + hearts + "</span>";
    html += '<span class="gpill gpill-score" id="gScore">' + ar(G.score) + "</span>";
    html += '<button class="gsound" data-gact="sound" aria-label="' + (soundOn ? "اقفل الصوت" : "شغّل الصوت") + '">' + (soundOn ? "🔊" : "🔇") + "</button>";
    html += "</div>";
    if (G.streak >= 2) {
      html += '<div class="gstreak"><span class="flame">🔥</span> سلسلة ×' + ar(G.streak) + (G.streak >= 3 ? " · النقاط مضروبة" : "") + "</div>";
    }
    return html;
  }

  function timerBar() {
    var pct = Math.max(0, Math.min(100, (G.remaining / total()) * 100));
    return '<div class="gtimer" id="gTimer"><span id="gBar" style="width:' + pct + '%"></span><b id="gTime">' + ar(Math.ceil(G.remaining)) + "</b></div>";
  }

  function renderIntro() {
    var best = bestFor(G.gradeKey);
    var html = '<section class="screen game">';
    html += '<div class="game-hero">';
    html += '<p class="eyebrow">وضع اللعب</p>';
    html += "<h1>تحدي Ready Go</h1>";
    html += '<p class="lead">' + G.gradeShort + "، " + G.subjectLabel + ". تلات مستويات، ٥ أسئلة في كل مستوى، ووقت بيعد. كل إجابة صح بتحوّش نقاط، والإجابات الصح ورا بعض بتضاعفها.</p>";
    html += "</div>";

    html += '<div class="game-rules">';
    html += '<div class="grule"><b>' + ar(LEVELS * PER_LEVEL) + "</b><span>سؤال</span></div>";
    html += '<div class="grule"><b>' + ar(LEVELS) + "</b><span>مستويات</span></div>";
    html += '<div class="grule"><b>♥ ' + ar(START_LIVES) + "</b><span>قلوب</span></div>";
    html += "</div>";

    html += '<ul class="glist">';
    html += "<li>الإجابة الصح بتاخد نقاط، وأكتر نقاط لو جاوبت بسرعة.</li>";
    html += "<li>٣ إجابات صح ورا بعض = النقاط ×١٫٥، و٥ ورا بعض = ×٢.</li>";
    html += "<li>الغلط أو الوقت اللي يخلص بياخد قلب. خلصت القلوب، التحدي بيقف.</li>";
    html += "<li>كل مستوى بيعدّي بيديك قلب زيادة.</li>";
    html += "</ul>";

    if (best) {
      html += '<div class="gcard-best"><span>أحسن نتيجة</span><b>' + ar(best.best) + " نقطة</b>";
      if (best.bestStreak) html += "<small>أطول سلسلة " + ar(best.bestStreak) + "</small>";
      html += "</div>";
    }

    html += '<button class="btn btn-gold" data-gact="start">يلا نلعب</button>';
    html += '<button class="btn btn-ghost" data-gact="exit">رجوع</button>';
    html += '<p class="hint">التحدي للتمرين والحماس بس، مش بديل عن التقييم. خريطة المهارات وخطة التدريب بتيجي من التقييم العادي.</p>';
    html += "</section>";
    setView(html);
  }

  function renderPlay() {
    var item = G.queue[G.idx];
    if (!item) return;
    var q = item.q;
    var answered = G.answered;
    var html = '<section class="screen game">';
    html += hud();
    html += timerBar();

    html += '<div class="card qcard gcard">';
    html += '<div class="gqhead"><span class="gskill">' + skillName(item.skill) + "</span><span class=\"gqnum\">سؤال " + ar(G.idx + 1) + " من " + ar(PER_LEVEL) + "</span></div>";
    html += '<p class="qtext">' + ar(q.t) + "</p>";
    html += '<div class="opts">';
    q.o.forEach(function (opt, i) {
      var cls = "opt gopt";
      var attrs = answered ? " disabled" : ' data-gact="opt" data-i="' + i + '"';
      if (answered) {
        if (i === q.a) cls += " opt-ok";
        else if (G.last && G.last.picked === i) cls += " opt-bad";
        else cls += " opt-dim";
      }
      html += '<button class="' + cls + '"' + attrs + ">";
      html += '<span class="opt-key">' + OPT_KEYS[i] + "</span>";
      html += '<span class="opt-val">' + ar(opt) + "</span>";
      html += "</button>";
    });
    html += "</div>";

    if (answered && G.last) {
      if (G.last.ok) {
        html += '<div class="gflash gflash-ok" aria-live="polite">صّح <b>+' + ar(G.last.gained) + "</b> نقطة</div>";
      } else {
        var head = G.last.timeout ? "الوقت خلص" : "غلط";
        html += '<div class="gflash gflash-bad" aria-live="polite"><b>' + head + "</b> · الإجابة الصح: " + ar(q.o[q.a]) + "</div>";
        html += '<div class="feedback fb-bad gexpl">' + ar(q.e || "") + "</div>";
      }
    } else {
      html += '<div class="gflash" aria-live="polite">&nbsp;</div>';
    }

    html += "</div>";
    html += "</section>";
    setView(html);
  }

  function renderLevelDone() {
    var html = '<section class="screen game">';
    html += '<div class="game-hero"><p class="eyebrow">خلصت مستوى</p><h1>المستوى ' + ar(G.level) + " عدّى</h1></div>";
    html += '<div class="card gsummary">';
    html += '<div class="gsum-row"><span>نقاطك</span><b>' + ar(G.score) + "</b></div>";
    html += '<div class="gsum-row"><span>صح في المستوى ده</span><b>' + ar(G.levelCorrect) + " من " + ar(PER_LEVEL) + "</b></div>";
    html += '<div class="gsum-row"><span>أطول سلسلة</span><b>' + ar(G.bestStreak) + "</b></div>";
    html += '<div class="gsum-row"><span>القلوب</span><b>' + ar(G.lives) + "</b></div>";
    if (G.gainedHeart) html += '<div class="gsum-row"><span>مكافأة المستوى</span><b>+١ قلب</b></div>';
    html += "</div>";
    html += '<button class="btn btn-gold" data-gact="next-level">المستوى ' + ar(G.level + 1) + " · " + LEVEL_LABEL[G.level] + "</button>";
    html += '<button class="btn btn-ghost" data-gact="stop">أوقف هنا وشوف نتيجتي</button>';
    html += "</section>";
    setView(html);
    sndLevel();
  }

  function stars() {
    var acc = G.asked ? G.correct / G.asked : 0;
    if (acc >= 0.9) return 3;
    if (acc >= 0.7) return 2;
    if (acc >= 0.5) return 1;
    return 0;
  }

  function missedBlock() {
    if (!G.missed.length) return "";
    var html = '<div class="gmissed"><p class="gmissed-title">مهارات وقّعت فيها</p><ul>';
    G.missed.forEach(function (id) {
      html += '<li><span>' + skillName(id) + '</span><button class="gmini" data-gact="practice" data-skill="' + id + '">تدرب عليها</button></li>';
    });
    html += "</ul></div>";
    return html;
  }

  function renderEnd(finished) {
    var rec = record();
    var st = stars();
    var acc = G.asked ? Math.round((G.correct / G.asked) * 100) : 0;
    var html = '<section class="screen game">';
    html += '<div class="game-hero">';
    html += '<p class="eyebrow">' + (finished ? "خلصت التحدي" : "خلصت القلوب") + "</p>";
    html += "<h1>" + (finished ? "تمام، كملت التلات مستويات" : "وقفت عند المستوى " + ar(G.level)) + "</h1>";
    html += "</div>";

    html += '<div class="card gfinal">';
    html += '<div class="gstars" aria-hidden="true">';
    for (var i = 0; i < 3; i++) html += '<span class="gstar' + (i < st ? " on" : "") + '">★</span>';
    html += "</div>";
    html += '<div class="gfinal-score"><b>' + ar(G.score) + '</b><span>نقطة</span></div>';
    html += '<div class="gsum-row"><span>إجابات صح</span><b>' + ar(G.correct) + " من " + ar(G.asked) + " (" + ar(acc) + "٪)</b></div>";
    html += '<div class="gsum-row"><span>أطول سلسلة</span><b>' + ar(G.bestStreak) + "</b></div>";
    html += '<div class="gsum-row"><span>أحسن نتيجة ليك</span><b>' + ar(rec.best) + "</b></div>";
    html += "</div>";

    html += missedBlock();

    html += '<button class="btn btn-gold" data-gact="again">العب تاني</button>';
    html += '<button class="btn btn-ghost" data-gact="assess">ابدأ التقييم العادي</button>';
    html += '<button class="btn btn-ghost" data-gact="exit">رجوع للبداية</button>';
    html += '<p class="hint">نتيجة التحدي مش بتتحسب في خريطة المهارات. التقييم العادي هو اللي بيقيس ويطلع الخطة.</p>';
    html += "</section>";
    setView(html);
    if (finished) sndLevel(); else sndBad();
  }

  function record() {
    var all = loadAll();
    var cur = all[G.gradeKey] || {};
    if (!cur.best || G.score > cur.best) cur.best = G.score;
    if (!cur.bestStreak || G.bestStreak > cur.bestStreak) cur.bestStreak = G.bestStreak;
    cur.runs = (cur.runs || 0) + 1;
    cur.at = Date.now();
    all[G.gradeKey] = cur;
    saveAll(all);
    return cur;
  }

  /* ---------- flow ---------- */

  function beginLevel(level) {
    G.level = level;
    G.idx = 0;
    G.levelCorrect = 0;
    G.queue = levelQueue(G.content, level);
    G.answered = false;
    G.last = null;
    G.remaining = total();
    renderPlay();
    beginTimer();
  }

  function answer(i) {
    if (!G || G.answered) return;
    var item = G.queue[G.idx];
    var q = item.q;
    G.answered = true;
    stopTimer();
    G.asked++;
    var ok = i === q.a;
    var gained = 0;
    if (ok) {
      G.correct++;
      G.levelCorrect++;
      G.streak++;
      if (G.streak > G.bestStreak) G.bestStreak = G.streak;
      var lvlMult = G.level === 1 ? 1 : G.level === 2 ? 1.5 : 2;
      var streakMult = G.streak >= 5 ? 2 : G.streak >= 3 ? 1.5 : 1;
      gained = Math.round(((100 + Math.max(0, G.remaining) * 5) * lvlMult * streakMult) / 5) * 5;
      G.score += gained;
      sndOk();
    } else {
      G.streak = 0;
      G.lives--;
      if (G.missed.indexOf(item.skill) < 0) G.missed.push(item.skill);
      sndBad();
    }
    G.last = { ok: ok, picked: i, gained: gained, timeout: false };
    renderPlay();
    setTimeout(afterAnswer, ok ? 950 : 1900);
  }

  function timeUp() {
    if (!G || G.answered) return;
    var item = G.queue[G.idx];
    G.answered = true;
    G.asked++;
    G.streak = 0;
    G.lives--;
    if (G.missed.indexOf(item.skill) < 0) G.missed.push(item.skill);
    G.last = { ok: false, picked: -1, gained: 0, timeout: true };
    sndBad();
    renderPlay();
    setTimeout(afterAnswer, 1900);
  }

  function afterAnswer() {
    if (!G) return;
    if (G.lives <= 0) { renderEnd(false); return; }
    G.idx++;
    if (G.idx >= PER_LEVEL) {
      if (G.level >= LEVELS) { renderEnd(true); return; }
      G.gainedHeart = G.lives < MAX_LIVES;
      if (G.gainedHeart) G.lives++;
      renderLevelDone();
      return;
    }
    G.answered = false;
    G.last = null;
    renderPlay();
    beginTimer();
  }

  function onClick(e) {
    var t = e.target.closest ? e.target.closest("[data-gact]") : null;
    if (!t || !G) return;
    var act = t.getAttribute("data-gact");
    if (act === "start") { beginLevel(1); return; }
    if (act === "opt") { answer(+t.getAttribute("data-i")); return; }
    if (act === "next-level") { beginLevel(G.level + 1); return; }
    if (act === "stop") { renderEnd(false); return; }
    if (act === "again") { cleanup(); start(opts); return; }
    if (act === "exit") { leave(); return; }
    if (act === "assess") { cleanup(); if (opts && opts.onAssess) opts.onAssess(); return; }
    if (act === "practice") {
      var skill = t.getAttribute("data-skill");
      cleanup();
      if (opts && opts.onPractice) opts.onPractice(skill);
      return;
    }
    if (act === "sound") {
      soundOn = !soundOn;
      try { localStorage.setItem(SKEY, soundOn ? "1" : "0"); } catch (err) {}
      var btn = view.querySelector('[data-gact="sound"]');
      if (btn) { btn.textContent = soundOn ? "🔊" : "🔇"; btn.setAttribute("aria-label", soundOn ? "اقفل الصوت" : "شغّل الصوت"); }
      if (soundOn) sndOk();
      return;
    }
  }

  RG.game = { start: start, bestFor: bestFor };
})();
