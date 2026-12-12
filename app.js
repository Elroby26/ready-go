/* Ready Go — demo app (no backend, no accounts, localStorage only) */
(function () {
  "use strict";

  var RG = window.RG || (window.RG = { content: {} });

  var GRADES = [
    { id: "g4", label: "الصف الرابع الابتدائي", short: "رابعة ابتدائي" },
    { id: "g5", label: "الصف الخامس الابتدائي", short: "خامسة ابتدائي" },
    { id: "g6", label: "الصف السادس الابتدائي", short: "سادسة ابتدائي" },
    { id: "g7", label: "الصف الأول الإعدادي", short: "أولى إعدادي" },
    { id: "g8", label: "الصف الثاني الإعدادي", short: "تانية إعدادي" },
    { id: "g9", label: "الصف الثالث الإعدادي", short: "تالتة إعدادي" }
  ];

  var SUBJECTS = [
    { id: "math", label: "رياضيات" },
    { id: "ar", label: "عربي" }
  ];

  var AR = "٠١٢٣٤٥٦٧٨٩";
  var OPT_KEYS = ["أ", "ب", "ج", "د"];
  var KEY = "readygo.v1";

  function ar(v) {
    return String(v == null ? "" : v).replace(/[0-9]/g, function (d) { return AR[+d]; });
  }

  function pluralSkills(n) {
    return n === 1 ? "مهارة" : n === 2 ? "مهارتين" : "مهارات";
  }

  function gradeById(id) {
    for (var i = 0; i < GRADES.length; i++) if (GRADES[i].id === id) return GRADES[i];
    return null;
  }
  function subjectById(id) {
    for (var i = 0; i < SUBJECTS.length; i++) if (SUBJECTS[i].id === id) return SUBJECTS[i];
    return null;
  }

  var state = {
    screen: "start",
    grade: null,
    subject: null,
    mode: "diag",
    queue: [],
    idx: 0,
    picked: null,
    answered: false,
    picks: {},
    practice: {},
    first: null,
    recheck: null,
    weak: [],
    extended: false,
    drill: null
  };

  function content() {
    return RG.content[state.grade + "-" + state.subject] || null;
  }

  /* ---------- storage ---------- */

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      var obj = raw ? JSON.parse(raw) : null;
      if (!obj || typeof obj !== "object") return { runs: {} };
      if (!obj.runs) obj.runs = {};
      return obj;
    } catch (e) {
      return { runs: {} };
    }
  }
  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {}
  }
  var store = load();

  function runKey() { return state.grade + "-" + state.subject; }
  function savedRun() { return store.runs[runKey()] || null; }
  function saveRun(run) { store.runs[runKey()] = run; persist(); }

  /* ---------- ids ---------- */

  Object.keys(RG.content).forEach(function (k) {
    var c = RG.content[k];
    (c.diagnostic || []).forEach(function (q, i) { if (!q.id) q.id = k + "-d" + i; });
    Object.keys(c.practice || {}).forEach(function (sk) {
      (c.practice[sk] || []).forEach(function (q, i) { if (!q.id) q.id = k + "-p-" + sk + "-" + i; });
    });
    Object.keys(c.recheck || {}).forEach(function (sk) {
      var q = c.recheck[sk];
      if (q && !q.id) q.id = k + "-r-" + sk;
    });
    /* بنك الأسئلة الإضافي من bank.js: نفس شكل السؤال، وزيادة عليه مستوى صعوبة */
    if (RG.bank && RG.bank[k]) {
      c.bank = RG.bank[k];
      Object.keys(c.bank).forEach(function (sk) {
        (c.bank[sk] || []).forEach(function (q, i) { if (!q.id) q.id = k + "-k-" + sk + "-" + i; });
      });
    }
  });

  /* ---------- evaluation ---------- */

  function evaluate(items, picks) {
    var bySkill = {};
    items.forEach(function (q) {
      if (!bySkill[q.skill]) bySkill[q.skill] = { id: q.skill, correct: 0, total: 0, wrong: [] };
      var rec = bySkill[q.skill];
      rec.total++;
      var pick = picks[q.id];
      if (pick === q.a) rec.correct++;
      else rec.wrong.push({ text: q.t, picked: q.o[pick], right: q.o[q.a] });
    });
    return bySkill;
  }

  function statuses() {
    var c = content();
    var out = [];
    if (!c) return out;
    c.skills.forEach(function (s) {
      var first = state.first && state.first[s.id];
      var re = state.recheck && state.recheck[s.id];
      var rec = re || first;
      if (!rec) return;
      out.push({
        id: s.id,
        name: s.name,
        note: s.note || "",
        advice: s.advice || null,
        correct: rec.correct,
        total: rec.total,
        wrong: rec.wrong || [],
        mastered: rec.total > 0 && rec.correct === rec.total,
        measured: re ? "recheck" : "first",
        before: re && first ? first : null
      });
    });
    return out;
  }

  function weakFromFirst() {
    var c = content();
    var weak = [];
    if (!c || !state.first) return weak;
    c.skills.forEach(function (s) {
      var rec = state.first[s.id];
      if (rec && rec.correct < rec.total) weak.push(s.id);
    });
    return weak;
  }

  /* ---------- shell ---------- */

  var view = document.getElementById("view");

  function setView(html) {
    view.innerHTML = html;
    view.scrollIntoView ? window.scrollTo(0, 0) : null;
  }

  /* ---------- start ---------- */

  function renderStart() {
    state.screen = "start";
    var g = state.grade, s = state.subject;
    var c = g && s ? content() : null;
    var html = "";

    html += '<section class="screen">';
    html += '<div class="hero">';
    html += '<p class="eyebrow">تقييم ومهارات وتدريب</p>';
    html += "<h1>اعرف الطالب واقف فين، وخطوته الجاية.</h1>";
    html += '<p class="lead">اختار الصف والمادة، جاوب أسئلة قصيرة، وبعدها تشوف خريطة مهارات: إيه اللي اتقنه، وإيه اللي محتاج تدريب، وخطة على اللي ناقص.</p>';
    html += "</div>";

    html += '<div class="field"><span class="field-label">الصف</span><div class="chips">';
    GRADES.forEach(function (gr) {
      var on = g === gr.id ? ' aria-pressed="true"' : ' aria-pressed="false"';
      html += '<button class="gchip" data-act="grade" data-id="' + gr.id + '"' + on + '>' + gr.short + "</button>";
    });
    html += "</div></div>";

    html += '<div class="field"><span class="field-label">المادة</span><div class="subjects">';
    SUBJECTS.forEach(function (su) {
      var on = s === su.id ? ' aria-pressed="true"' : ' aria-pressed="false"';
      var cnt = 0;
      Object.keys(RG.content).forEach(function (k) {
        if (k.split("-")[1] === su.id && RG.content[k].skills) cnt = RG.content[k].skills.length;
      });
      var meta = cnt ? ar(cnt) + " مهارات" : "تقييم قصير";
      html += '<button class="subj" data-act="subject" data-id="' + su.id + '"' + on + ">" + su.label + "<small>" + meta + "</small></button>";
    });
    html += "</div></div>";

    var ready = !!(g && s && c);
    html += '<button class="btn btn-primary" data-act="start"' + (ready ? "" : " disabled") + ">ابدأ التقييم</button>";

    if (ready) {
      html += '<p class="hint">' + ar(c.diagnostic.length) + " أسئلة على مستوى " + gradeById(g).label + " — " + subjectById(s).label + ". الأسئلة واحدة واحدة، وكل سؤال بيوريك الإجابة الصح على طول.</p>";
      var extraCount = extendedExtra(c);
      if (extraCount) {
        html += '<button class="btn btn-ghost" data-act="start-extended">تقييم موسّع: ' + ar(c.diagnostic.length + extraCount) + " سؤال</button>";
      }
    } else {
      html += '<p class="hint">اختار الصف والمادة الأول.</p>';
    }

    var run = ready ? savedRun() : null;
    if (run && run.first) {
      var mastered = 0, total = 0;
      c.skills.forEach(function (sk) {
        var rec = (run.recheck && run.recheck[sk.id]) || run.first[sk.id];
        if (!rec) return;
        total++;
        if (rec.correct === rec.total) mastered++;
      });
      html += '<div class="saved">';
      html += '<p class="saved-title">فيه محاولة محفوظة على الجهاز</p>';
      html += '<p class="saved-meta">' + (run.recheck ? "بعد إعادة التقييم" : "آخر تقييم") + ": " + ar(mastered) + " من " + ar(total) + " مهارات متقنة</p>";
      html += '<button class="btn btn-primary" data-act="resume">افتح خريطة المهارات</button>';
      html += '<button class="btn btn-ghost" data-act="restart">ابدأ تقييم جديد</button>';
      html += "</div>";
    }

    if (ready) {
      var gb = gameBest();
      html += '<div class="game-invite">';
      html += '<div class="ginvite-top"><span class="gbadge">تحدي</span><b>تحدي Ready Go</b></div>';
      html += "<p>لعبة على نفس الأسئلة: ٣ مستويات، وقت بيعد، قلوب، وسلسلة إجابات صح بتضاعف النقاط.</p>";
      if (gb) html += '<p class="ginvite-best">أحسن نتيجة: ' + ar(gb.best) + " نقطة" + (gb.bestStreak ? " · أطول سلسلة " + ar(gb.bestStreak) : "") + "</p>";
      html += '<button class="btn btn-gold" data-act="game">العب التحدي</button>';
      html += "</div>";
    }

    html += '<div class="demo-note">دي نسخة تجريبية: الطالب تجريبي والبيانات وهمية، مفيش حسابات ولا سيرفر، وكل حاجة بتتخزن على الجهاز ده بس.</div>';
    html += "</section>";

    setView(html);
  }

  /* ---------- quiz ---------- */

  function startDiagnostic(extended) {
    var c = content();
    if (!c) return;
    state.mode = "diag";
    var queue = [];
    var seen = {};
    function push(q, skill) {
      if (!q || seen[q.id]) return;
      seen[q.id] = 1;
      queue.push({ id: q.id, skill: skill || q.skill, t: q.t, o: q.o, a: q.a, e: q.e });
    }
    if (extended && c.bank) {
      c.skills.forEach(function (s) {
        c.diagnostic.forEach(function (q) { if (q.skill === s.id) push(q, s.id); });
        (c.bank[s.id] || []).filter(function (q) { return q.lvl === 1; }).slice(0, 2).forEach(function (q) { push(q, s.id); });
      });
    } else {
      c.diagnostic.forEach(function (q) { push(q, q.skill); });
    }
    state.queue = queue;
    state.extended = !!extended;
    state.idx = 0;
    state.picked = null;
    state.answered = false;
    state.picks = {};
    state.practice = {};
    state.first = null;
    state.recheck = null;
    renderQuiz();
  }

  function startRecheck(skillIds) {
    var c = content();
    if (!c) return;
    var ids = skillIds && skillIds.length ? skillIds : state.weak;
    if (!ids.length) return;
    state.mode = "recheck";
    state.queue = ids.map(function (id) {
      var q = c.recheck[id];
      return { id: q.id, skill: id, t: q.t, o: q.o, a: q.a, e: q.e };
    });
    state.idx = 0;
    state.picked = null;
    state.answered = false;
    state.picks = {};
    renderQuiz();
  }

  function renderQuiz() {
    state.screen = "quiz";
    var q = state.queue[state.idx];
    var total = state.queue.length;
    var num = state.idx + 1;
    var pct = Math.round((state.idx / total) * 100);
    var html = "";

    html += '<section class="screen">';
    html += '<div class="quiz-head"><div class="pills">';
    html += '<span class="pill pill-green">' + subjectById(state.subject).label + "</span>";
    html += '<span class="pill">' + gradeById(state.grade).short + "</span>";
    if (state.mode === "recheck") html += '<span class="pill">إعادة تقييم</span>';
    html += "</div>";
    html += '<span class="counter">سؤال ' + ar(num) + " من " + ar(total) + "</span></div>";

    html += '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="' + total + '" aria-valuenow="' + state.idx + '"><span style="width:' + pct + '%"></span></div>';

    html += '<div class="card qcard">';
    html += '<p class="qtext">' + ar(q.t) + "</p>";
    html += '<div class="opts" role="group" aria-label="الاختيارات">';
    q.o.forEach(function (opt, i) {
      var cls = "opt";
      var disabled = "";
      if (state.answered) {
        disabled = " disabled";
        if (i === q.a) cls += " opt-ok";
        else if (i === state.picked) cls += " opt-bad";
        else cls += " opt-dim";
      }
      html += '<button class="' + cls + '" data-act="opt" data-i="' + i + '"' + disabled + ">";
      html += '<span class="opt-key">' + OPT_KEYS[i] + "</span>";
      html += '<span class="opt-val">' + ar(opt) + "</span>";
      html += "</button>";
    });
    html += "</div>";

    if (state.answered) {
      var ok = state.picked === q.a;
      html += '<div class="feedback ' + (ok ? "fb-ok" : "fb-bad") + '">';
      html += '<span class="fb-title">' + (ok ? '<span class="ok">صح</span>' : '<span class="bad">الإجابة الصح: ' + ar(q.o[q.a]) + "</span>") + "</span>";
      html += ar(q.e || "");
      html += "</div>";
    }

    html += "</div>";

    if (state.answered) {
      var last = state.idx + 1 >= total;
      var label = last ? (state.mode === "recheck" ? "شوف اللي اتحسن" : "شوف خريطة المهارات") : "السؤال اللي بعده";
      html += '<div style="margin-top:16px"><button class="btn btn-primary" data-act="next">' + label + "</button></div>";
    }

    html += "</section>";
    setView(html);
  }

  function pickOption(i) {
    if (state.answered) return;
    var q = state.queue[state.idx];
    state.picked = i;
    state.answered = true;
    state.picks[q.id] = i;
    renderQuiz();
  }

  function nextQuestion() {
    if (!state.answered) return;
    if (state.idx + 1 < state.queue.length) {
      state.idx++;
      state.picked = null;
      state.answered = false;
      renderQuiz();
      return;
    }
    if (state.mode === "recheck") finishRecheck();
    else finishDiagnostic();
  }

  function finishDiagnostic() {
    state.first = evaluate(state.queue, state.picks);
    state.recheck = null;
    state.weak = weakFromFirst();
    var prev = savedRun() || {};
    saveRun({ first: state.first, recheck: null, at: Date.now(), grade: state.grade, subject: state.subject, prev: prev.at || null });
    renderMap();
  }

  function finishRecheck() {
    state.recheck = evaluate(state.queue, state.picks);
    var prev = savedRun() || {};
    saveRun({ first: state.first || prev.first, recheck: state.recheck, at: Date.now(), grade: state.grade, subject: state.subject });
    renderProgress();
  }

  /* ---------- map ---------- */

  function renderMap() {
    state.screen = "map";
    var rows = statuses();
    var mastered = rows.filter(function (r) { return r.mastered; }).length;
    var total = rows.length;
    var pct = total ? Math.round((mastered / total) * 100) : 0;
    var html = "";

    html += '<section class="screen">';
    html += '<div class="screen-head"><h2>خريطة المهارات</h2>';
    html += "<p>" + gradeById(state.grade).label + "، " + subjectById(state.subject).label + ". كل سؤال في التقييم بيقيس مهارة واحدة، والمهارة بتتقفل لما تجاوب على أسئلتها كلها صح.</p>";
    html += '<p class="map-hint">تحت كل مهارة ملاحظة قصيرة تقول المطلوب منها، أو اللي تكمّل عليه لو اتقنتها. الملاحظات دي مكتوبة مع المحتوى التجريبي، مش تقرير من مدرس حقيقي.</p></div>';

    html += '<div class="card summary">';
    html += '<div class="summary-num"><b>' + ar(mastered) + "</b><span>من " + ar(total) + " مهارات اتقنت</span></div>";
    html += '<div class="summary-bar"><span style="width:' + pct + '%"></span></div>';
    html += "<p>" + (mastered === total ? "كل مهارات التقييم ده اتقنت." : "المهارات اللي تحت محتاجة تدريب، وتحتها الأسئلة اللي غلطت فيها بالظبط.") + "</p>";
    html += "</div>";

    html += '<div class="legend"><span><i class="dot dot-ok"></i>اتقنت</span><span><i class="dot dot-warn"></i>محتاج تدريب</span></div>';

    html += '<ul class="skill-list">';
    rows.forEach(function (r) {
      html += '<li class="skill ' + (r.mastered ? "is-ok" : "is-weak") + '">';
      html += '<div class="skill-top"><span class="skill-name">' + r.name + "</span>";
      html += '<span class="chip ' + (r.mastered ? "chip-ok" : "chip-warn") + '">' + (r.mastered ? "اتقنت" : "محتاج تدريب") + "</span></div>";
      var wpct = r.total ? Math.round((r.correct / r.total) * 100) : 0;
      html += '<div class="meter"><span style="width:' + wpct + '%"></span></div>';
      html += '<p class="skill-meta">' + ar(r.correct) + " من " + ar(r.total) + " صح" + (r.measured === "recheck" ? "، بعد إعادة التقييم" : "") + "</p>";
      var advice = r.advice ? (r.mastered ? (r.advice.ok || r.advice.weak) : (r.advice.weak || r.advice.ok)) : "";
      if (advice) {
        html += '<p class="skill-advice">' + ar(advice) + "</p>";
      }
      if (bankCount(r.id)) {
        html += '<button class="btn btn-ghost btn-mini" data-act="drill" data-skill="' + r.id + '">تدرب أكتر على المهارة دي (' + ar(bankCount(r.id)) + " أسئلة)</button>";
      }
      if (r.wrong.length) {
        html += '<ul class="wrong">';
        r.wrong.forEach(function (w) {
          html += "<li><span class=\"wq\">" + ar(w.text) + "</span>";
          html += '<span class="wa">إجابتك: ' + ar(w.picked) + "، الصح: " + ar(w.right) + "</span></li>";
        });
        html += "</ul>";
      }
      html += "</li>";
    });
    html += "</ul>";

    html += '<div style="margin-top:18px">';
    if (mastered < total) {
      html += '<button class="btn btn-primary" data-act="plan">ابدأ خطة التدريب (' + ar(total - mastered) + " " + pluralSkills(total - mastered) + ")</button>";
    } else {
      html += '<button class="btn btn-primary" data-act="recheck">أعد التقييم على كل المهارات</button>';
    }
    if (state.recheck) html += '<button class="btn btn-ghost" data-act="improve">شوف اللي اتحسن</button>';
    html += '<button class="btn btn-ghost" data-act="home">ارجع للبداية</button>';
    html += "</div>";

    html += "</section>";
    setView(html);
  }

  /* ---------- plan ---------- */

  function planItems() {
    var c = content();
    var out = [];
    state.weak.forEach(function (id) {
      var skill = null;
      c.skills.forEach(function (s) { if (s.id === id) skill = s; });
      if (!skill) return;
      out.push({ skill: skill, items: (c.practice[id] || []).slice() });
    });
    return out;
  }

  function renderPlan() {
    state.screen = "plan";
    var c = content();
    var groups = planItems();
    var totalQ = groups.reduce(function (n, g) { return n + g.items.length; }, 0);
    var html = "";

    html += '<section class="screen">';
    html += '<div class="screen-head"><h2>خطة التدريب</h2>';
    if (groups.length) {
      html += "<p>" + ar(groups.length) + " " + pluralSkills(groups.length) + (groups.length === 1 ? " محتاجة تدريب" : " محتاجين تدريب") + ". كل مهارة فيها شرح سطرين وسؤالين قصيرين، وبعدهم إعادة تقييم على المهارات دي بس.</p>";
    } else {
      html += "<p>مفيش مهارة محتاجة تدريب في التقييم ده.</p>";
    }
    html += "</div>";

    groups.forEach(function (g) {
      html += '<div class="card plan-card">';
      html += '<div class="plan-head"><h3>' + g.skill.name + '</h3><span class="chip chip-warn">محتاج تدريب</span></div>';
      html += '<p class="plan-note">' + ar(g.skill.note || "") + "</p>";
      g.items.forEach(function (q) {
        var done = state.practice[q.id] != null;
        var ok = done && state.practice[q.id] === q.a;
        html += '<div class="pq" data-qid="' + q.id + '">';
        html += '<p class="pq-text">' + ar(q.t) + "</p>";
        html += '<div class="opts">';
        q.o.forEach(function (opt, i) {
          var cls = "opt";
          var attrs = done ? " disabled" : ' data-act="popt" data-qid="' + q.id + '"';
          if (done) {
            if (i === q.a) cls += " opt-ok";
            else if (i === state.practice[q.id]) cls += " opt-bad";
            else cls += " opt-dim";
          }
          html += '<button class="' + cls + '"' + attrs + ' data-i="' + i + '">';
          html += '<span class="opt-key">' + OPT_KEYS[i] + "</span>";
          html += '<span class="opt-val">' + ar(opt) + "</span>";
          html += "</button>";
        });
        html += "</div>";
        if (done) {
          html += '<div class="feedback ' + (ok ? "fb-ok" : "fb-bad") + '">';
          html += '<span class="fb-title">' + (ok ? '<span class="ok">صح</span>' : '<span class="bad">الإجابة الصح: ' + ar(q.o[q.a]) + "</span>") + "</span>" + ar(q.e || "");
          html += "</div>";
        } else {
          html += '<div class="feedback" hidden></div>';
        }
        html += "</div>";
      });
      html += "</div>";
    });

    html += '<div style="margin-top:6px">';
    html += '<button class="btn btn-primary" data-act="recheck" id="recheckBtn"' + (groups.length ? " disabled" : "") + ">أعد التقييم على المهارات دي</button>";
    html += '<p class="hint" id="practiceHint">' + (groups.length ? "جاوب على أسئلة التدريب كلها الأول (" + ar(totalQ) + " أسئلة)." : "تقدر تعيد التقييم على كل المهارات من غير تدريب.") + "</p>";
    html += '<button class="btn btn-ghost" data-act="map">ارجع لخريطة المهارات</button>';
    html += "</div>";

    html += "</section>";
    setView(html);
    updatePractice();
  }

  function findPractice(qid) {
    var c = content();
    var found = null;
    state.weak.forEach(function (sk) {
      (c.practice[sk] || []).forEach(function (q) { if (q.id === qid) found = q; });
    });
    return found;
  }

  function pickPractice(qid, i) {
    if (state.practice[qid] != null) return;
    var q = findPractice(qid);
    if (!q) return;
    state.practice[qid] = i;
    var box = view.querySelector('.pq[data-qid="' + qid + '"]');
    if (!box) return;
    var btns = box.querySelectorAll(".opt");
    for (var k = 0; k < btns.length; k++) {
      var b = btns[k];
      b.disabled = true;
      b.removeAttribute("data-act");
      if (k === q.a) b.classList.add("opt-ok");
      else if (k === i) b.classList.add("opt-bad");
      else b.classList.add("opt-dim");
    }
    var fb = box.querySelector(".feedback");
    if (fb) {
      var ok = i === q.a;
      fb.hidden = false;
      fb.className = "feedback " + (ok ? "fb-ok" : "fb-bad");
      fb.innerHTML = '<span class="fb-title">' + (ok ? '<span class="ok">صح</span>' : '<span class="bad">الإجابة الصح: ' + ar(q.o[q.a]) + "</span>") + "</span>" + ar(q.e || "");
    }
    updatePractice();
  }

  function updatePractice() {
    var groups = planItems();
    var totalQ = 0, done = 0;
    groups.forEach(function (g) {
      g.items.forEach(function (q) { totalQ++; if (state.practice[q.id] != null) done++; });
    });
    var btn = document.getElementById("recheckBtn");
    var hint = document.getElementById("practiceHint");
    if (btn) btn.disabled = done < totalQ;
    if (hint) {
      if (totalQ === 0) {
        hint.textContent = "تقدر تعيد التقييم على كل المهارات من غير تدريب.";
      } else {
        hint.textContent = done < totalQ
          ? "لسه فاضل " + ar(totalQ - done) + " من " + ar(totalQ) + " أسئلة تدريب."
          : "خلّصت أسئلة التدريب. اضغط «أعد التقييم على المهارات دي» عشان نشوف الفرق.";
      }
    }
  }

  /* ---------- progress ---------- */

  function renderProgress() {
    state.screen = "progress";
    var rows = statuses();
    var rechecked = rows.filter(function (r) { return r.measured === "recheck"; });
    var improved = rechecked.filter(function (r) { return r.mastered; });
    var html = "";

    html += '<section class="screen">';
    html += '<div class="screen-head"><h2>اللي اتحسن</h2>';
    html += "<p>قارنّا أول تقييم بإعادة التقييم على نفس المهارات اللي كانت محتاجة تدريب.</p></div>";

    html += '<div class="card summary">';
    html += '<div class="summary-num"><b>' + ar(improved.length) + "</b><span>من " + ar(rechecked.length) + " " + pluralSkills(rechecked.length) + " متقنة</span></div>";
    html += '<div class="summary-bar"><span style="width:' + (rechecked.length ? Math.round((improved.length / rechecked.length) * 100) : 0) + '%"></span></div>';
    html += "<p>" + (improved.length === rechecked.length ? "كل المهارات اللي كانت محتاجة تدريب بقت متقنة في إعادة التقييم." : "في مهارات لسه محتاجة تدريب، وده طبيعي: خطة تانية على المهارات دي هو الخطوة الجاية.") + "</p>";
    html += "</div>";

    html += '<ul class="cmp">';
    rechecked.forEach(function (r) {
      html += "<li>";
      html += '<div class="cmp-name">' + r.name + "</div>";
      html += '<div class="cmp-row">';
      if (r.before) {
        html += '<span class="chip ' + (r.before.correct === r.before.total ? "chip-ok" : "chip-warn") + '">' + (r.before.correct === r.before.total ? "اتقنت" : "محتاج تدريب") + "</span>";
        html += '<span class="arrow">←</span>';
      }
      html += '<span class="chip ' + (r.mastered ? "chip-ok" : "chip-warn") + '">' + (r.mastered ? "اتقنت" : "محتاج تدريب") + "</span>";
      html += "</div>";
      if (r.before) {
        html += '<p class="cmp-counts">قبل: ' + ar(r.before.correct) + " من " + ar(r.before.total) + "، بعد: " + ar(r.correct) + " من " + ar(r.total) + "</p>";
      }
      html += "</li>";
    });
    html += "</ul>";

    html += '<div style="margin-top:18px">';
    html += '<button class="btn btn-primary" data-act="map">افتح خريطة المهارات المحدّثة</button>';
    if (improved.length < rechecked.length) html += '<button class="btn btn-ghost" data-act="plan">خطة تانية على المهارات اللي فاضلة</button>';
    html += '<button class="btn btn-ghost" data-act="home">ابدأ صف أو مادة تانية</button>';
    html += "</div>";

    html += "</section>";
    setView(html);
  }

  /* ---------- بنك الأسئلة: عدّاد وتدريب إضافي ---------- */

  function bankCount(skillId) {
    var c = content();
    if (!c || !c.bank || !c.bank[skillId]) return 0;
    return c.bank[skillId].length;
  }

  function extendedExtra(c) {
    if (!c.bank) return 0;
    var n = 0;
    c.skills.forEach(function (s) {
      n += Math.min(2, (c.bank[s.id] || []).filter(function (q) { return q.lvl === 1; }).length);
    });
    return n;
  }

  function gameBest() {
    try {
      var raw = localStorage.getItem("readygo.game.v1");
      var obj = raw ? JSON.parse(raw) : null;
      var rec = obj && obj[runKey()];
      return rec && rec.best ? rec : null;
    } catch (e) { return null; }
  }

  function startDrill(skillId) {
    var c = content();
    if (!c || !c.bank || !c.bank[skillId]) return;
    var qs = c.bank[skillId].slice().sort(function (a, b) { return a.lvl - b.lvl; });
    state.drill = { skill: skillId, queue: qs, idx: 0, picks: {}, picked: null, answered: false, finished: false };
    renderDrill();
  }

  function renderDrill() {
    var d = state.drill;
    if (!d) { renderMap(); return; }
    var c = content();
    var skill = null;
    c.skills.forEach(function (s) { if (s.id === d.skill) skill = s; });
    var total = d.queue.length;
    var correct = 0;
    d.queue.forEach(function (q) { if (d.picks[q.id] === q.a) correct++; });
    var html = "";
    state.screen = "drill";

    html += '<section class="screen">';
    html += '<div class="quiz-head"><div class="pills"><span class="pill pill-green">تدريب إضافي</span><span class="pill">' + (skill ? skill.name : "") + "</span></div>";
    html += '<span class="counter">' + (d.finished ? "النتيجة" : "سؤال " + ar(d.idx + 1) + " من " + ar(total)) + "</span></div>";

    if (d.finished) {
      html += '<div class="card summary"><div class="summary-num"><b>' + ar(correct) + "</b><span>من " + ar(total) + " صح</span></div>";
      html += '<div class="summary-bar"><span style="width:' + (total ? Math.round((correct / total) * 100) : 0) + '%"></span></div>';
      html += "<p>" + (correct === total ? "كل أسئلة المهارة دي صح." : "الأسئلة دي للتمرين بس، ومش بتغيّر خريطة المهارات. التقييم وإعادة التقييم هما اللي بيقيسوا.") + "</p></div>";
      html += '<div style="margin-top:16px">';
      html += '<button class="btn btn-primary" data-act="drestart">أعد التدريب</button>';
      html += '<button class="btn btn-ghost" data-act="map">ارجع لخريطة المهارات</button>';
      html += "</div>";
      html += "</section>";
      setView(html);
      return;
    }

    var q = d.queue[d.idx];
    html += '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="' + total + '" aria-valuenow="' + d.idx + '"><span style="width:' + Math.round((d.idx / total) * 100) + '%"></span></div>';
    html += '<div class="card qcard">';
    html += '<p class="qtext">' + ar(q.t) + "</p>";
    html += '<div class="opts" role="group" aria-label="الاختيارات">';
    q.o.forEach(function (opt, i) {
      var cls = "opt";
      var attrs = ' data-act="dopt" data-i="' + i + '"';
      if (d.answered) {
        attrs = " disabled";
        if (i === q.a) cls += " opt-ok";
        else if (i === d.picked) cls += " opt-bad";
        else cls += " opt-dim";
      }
      html += '<button class="' + cls + '"' + attrs + ">";
      html += '<span class="opt-key">' + OPT_KEYS[i] + "</span>";
      html += '<span class="opt-val">' + ar(opt) + "</span>";
      html += "</button>";
    });
    html += "</div>";
    if (d.answered) {
      var ok = d.picked === q.a;
      html += '<div class="feedback ' + (ok ? "fb-ok" : "fb-bad") + '"><span class="fb-title">' + (ok ? '<span class="ok">صح</span>' : '<span class="bad">الإجابة الصح: ' + ar(q.o[q.a]) + "</span>") + "</span>" + ar(q.e || "") + "</div>";
    }
    html += "</div>";
    if (d.answered) {
      var last = d.idx + 1 >= total;
      html += '<div style="margin-top:16px"><button class="btn btn-primary" data-act="dnext">' + (last ? "شوف النتيجة" : "السؤال اللي بعده") + "</button></div>";
    }
    html += "</section>";
    setView(html);
  }

  function pickDrill(i) {
    var d = state.drill;
    if (!d || d.answered) return;
    var q = d.queue[d.idx];
    d.picked = i;
    d.answered = true;
    d.picks[q.id] = i;
    renderDrill();
  }

  function nextDrill() {
    var d = state.drill;
    if (!d || !d.answered) return;
    if (d.idx + 1 < d.queue.length) {
      d.idx++;
      d.picked = null;
      d.answered = false;
      renderDrill();
      return;
    }
    d.finished = true;
    renderDrill();
  }

  /* ---------- wiring ---------- */

  function onClick(e) {
    var t = e.target.closest ? e.target.closest("[data-act]") : null;
    if (!t) return;
    var act = t.getAttribute("data-act");
    if (act === "grade") { state.grade = t.getAttribute("data-id"); renderStart(); return; }
    if (act === "subject") { state.subject = t.getAttribute("data-id"); renderStart(); return; }
    if (act === "start") { startDiagnostic(false); return; }
    if (act === "start-extended") { startDiagnostic(true); return; }
    if (act === "drill") { startDrill(t.getAttribute("data-skill")); return; }
    if (act === "dopt") { pickDrill(+t.getAttribute("data-i")); return; }
    if (act === "dnext") { nextDrill(); return; }
    if (act === "drestart") { if (state.drill) startDrill(state.drill.skill); return; }
    if (act === "game") {
      var gc = content();
      if (!gc || !gc.bank || !RG.game) return;
      RG.game.start({
        content: gc,
        gradeKey: runKey(),
        gradeShort: gradeById(state.grade).short,
        subjectLabel: subjectById(state.subject).label,
        onExit: renderStart,
        onAssess: function () { startDiagnostic(false); },
        onPractice: function (skillId) { startDrill(skillId); }
      });
      return;
    }
    if (act === "opt") { pickOption(+t.getAttribute("data-i")); return; }
    if (act === "next") { nextQuestion(); return; }
    if (act === "popt") { pickPractice(t.getAttribute("data-qid"), +t.getAttribute("data-i")); return; }
    if (act === "plan") { renderPlan(); return; }
    if (act === "recheck") { startRecheck(state.weak.length ? state.weak : content().skills.map(function (s) { return s.id; })); return; }
    if (act === "map") { renderMap(); return; }
    if (act === "improve") { renderProgress(); return; }
    if (act === "home") { state.first = null; state.recheck = null; state.weak = []; state.drill = null; renderStart(); return; }
    if (act === "restart") { startDiagnostic(false); return; }
    if (act === "resume") {
      var run = savedRun();
      if (!run || !run.first) { renderStart(); return; }
      state.first = run.first;
      state.recheck = run.recheck || null;
      state.weak = weakFromFirst();
      renderMap();
      return;
    }
  }

  view.addEventListener("click", onClick);

  var brand = document.getElementById("brandHome");
  if (brand) {
    brand.addEventListener("click", function (ev) {
      ev.preventDefault();
      state.first = null;
      state.recheck = null;
      state.weak = [];
      renderStart();
    });
  }

  renderStart();
})();
