/* Ready Go — شاشة ولي الأمر: يشوف ملف ابنه ويقول رأيه (بيانات وهمية) */
(function () {
  "use strict";

  var AR = "٠١٢٣٤٥٦٧٨٩";
  var KEY = "readygo.parents.v1";
  var MAX_NOTE = 200;

  function ar(v) {
    return String(v == null ? "" : v).replace(/[0-9]/g, function (d) { return AR[+d]; });
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  var VERDICT = {
    up: { label: "ابني اتحسن", short: "اتحسن", cls: "badge--up" },
    no: { label: "ابني ما اتحسنش", short: "ما اتحسنش", cls: "badge--no" },
    unsure: { label: "مش متأكد", short: "مش متأكد", cls: "badge--unsure" }
  };

  var families = null;
  function all() {
    if (!families) families = RG.seed.build();
    return families;
  }
  function byCode(code) {
    var list = all();
    for (var i = 0; i < list.length; i++) if (list[i].code === code) return list[i];
    return null;
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      var obj = raw ? JSON.parse(raw) : null;
      if (!obj || typeof obj !== "object") return {};
      return obj;
    } catch (e) { return {}; }
  }
  function save(code, verdict, note) {
    var obj = load();
    obj[code] = { verdict: verdict, note: note, at: Date.now() };
    try { localStorage.setItem(KEY, JSON.stringify(obj)); } catch (e) {}
  }

  function currentCode() {
    var m = /[?&]family=([^&]+)/.exec(location.search || "");
    return m ? decodeURIComponent(m[1]).toUpperCase() : "";
  }

  var view = document.getElementById("view");
  var picked = null; /* رأي مختار في الشاشة قبل الحفظ */

  function renderEntry() {
    var list = all();
    var suggestion = list[Math.floor(Math.random() * list.length)];
    var html = "";
    html += '<section class="screen entry">';
    html += '<div class="screen-head"><h2>ملف ولي الأمر</h2>';
    html += "<p>افتح ملف ابنك بالكود اللي جالك، وشوف نتيجة التقييم وخريطة المهارات، وبعدها قولنا رأيك في سؤال واحد.</p></div>";

    html += '<div class="card">';
    html += '<div class="field" style="margin-bottom:12px"><label class="field-label" for="famCode">كود العائلة</label>';
    html += '<div class="entry-row"><input id="famCode" type="text" inputmode="text" autocomplete="off" spellcheck="false" placeholder="RG-0042" value="' + esc(suggestion.code) + '"></div></div>';
    html += '<button class="btn btn-primary" data-act="open">افتح ملف ابني</button>';
    html += '<p class="hint">الكود شكله زي RG-0042. الأكواد هنا لأسر وهمية مولّدة للتجربة، مش أسر حقيقية.</p>';
    html += "</div>";

    html += '<div class="card" style="margin-top:14px">';
    html += '<p class="saved-title" style="margin-bottom:6px">مش عارف تبدأ منين؟</p>';
    html += '<p class="plan-note" style="margin-bottom:12px">افتح ملف عائلة تجريبية عشوائية وشوف الشكل.</p>';
    html += '<button class="btn btn-ghost" style="margin-top:0" data-act="random">افتح عائلة تجريبية</button>';
    html += "</div>";
    html += "</section>";
    view.innerHTML = html;
  }

  function skillsBlock(f) {
    var html = '<div class="legend"><span><i class="dot dot-ok"></i>اتقنت</span><span><i class="dot dot-warn"></i>محتاجة تدريب</span></div>';
    html += '<ul class="skill-list">';
    f.skills.forEach(function (s) {
      html += '<li class="skill ' + (s.ok ? "is-ok" : "is-weak") + '">';
      html += '<div class="skill-top"><span class="skill-name">' + esc(s.name) + "</span>";
      html += '<span class="chip ' + (s.ok ? "chip-ok" : "chip-warn") + '">' + (s.ok ? "اتقنت" : "محتاجة تدريب") + "</span></div>";
      var wpct = Math.round((s.after / 2) * 100);
      html += '<div class="meter"><span style="width:' + wpct + '%"></span></div>';
      html += '<p class="skill-meta">قبل التدريب: ' + ar(s.before) + " من ٢ صح — بعد التدريب: " + ar(s.after) + " من ٢ صح</p>";
      var advice = s.advice ? (s.ok ? (s.advice.ok || s.advice.weak) : (s.advice.weak || s.advice.ok)) : "";
      if (advice) html += '<p class="skill-advice">' + ar(advice) + "</p>";
      html += "</li>";
    });
    html += "</ul>";
    return html;
  }

  function renderFamily(f) {
    var saved = load()[f.code] || null;
    if (picked == null && saved) picked = saved.verdict;
    var total = f.skills.length;
    var html = "";

    html += '<section class="screen">';
    html += '<div class="card">';
    html += '<div class="child-head"><div>';
    html += '<h2 class="child-name">' + esc(f.childName) + "</h2>";
    html += '<p class="child-meta">' + esc(f.gradeLabel) + " — " + esc(f.subjectLabel) + "</p>";
    html += '<p class="child-meta">' + esc(f.relation) + ": " + esc(f.parentName) + "</p>";
    html += '</div><span class="code-chip">' + esc(f.code) + "</span></div>";

    html += '<div class="summary" style="margin:4px 0 0;padding:0;border:0;background:none;box-shadow:none">';
    html += '<div class="result-row"><b>' + ar(f.afterMastered) + "</b><span>من " + ar(total) + " مهارات متقنة بعد التدريب</span></div>";
    html += '<div class="summary-bar"><span style="width:' + Math.round((f.afterMastered / total) * 100) + '%"></span></div>';
    html += '<p class="result-note">قبل التدريب كان ' + ar(f.beforeMastered) + " من " + ar(total) + "، وبعد خطة التدريب وإعادة التقييم بقى " + ar(f.afterMastered) + " من " + ar(total) + ". آخر تحديث للنتيجة: " + ar(f.assessedAt.split("-")[2]) + " / " + ar(f.assessedAt.split("-")[1]) + " / " + ar(f.assessedAt.split("-")[0]) + ".</p>";
    html += "</div>";
    html += "</div>";

    html += '<div style="margin-top:16px">' + skillsBlock(f) + "</div>";

    var savedNote = saved && saved.note ? String(saved.note).trim() : "";
    var shownNote = savedNote || f.note || "";
    html += '<div class="card note-card">';
    html += "<h3>ملاحظة ولي الأمر</h3>";
    if (shownNote) {
      if (savedNote) {
        html += '<div class="note-current note-current--device"><span class="note-tag note-tag--device">من الجهاز</span>';
        html += '<p class="note-text">' + esc(shownNote) + "</p></div>";
        html += '<p class="note-why">الملاحظة دي كتبتها أنت على الجهاز ده، وهي اللي بتظهر في لوحة المتابعة بدل الملاحظة المولّدة.</p>';
      } else {
        html += '<div class="note-current"><span class="note-tag">ملاحظة مولّدة للتجربة</span>';
        html += '<p class="note-text">' + esc(shownNote) + "</p></div>";
        html += '<p class="note-why">الملاحظة دي مولّدة مع الداتا التجريبية زي باقي الملف، مش كلام ولي أمر حقيقي. لو كتبت ملاحظتك تحت وحفظت، هي اللي هتظهر في اللوحة بدلها.</p>';
      }
    } else {
      html += '<p class="note-why">مفيش ملاحظة على الملف ده.</p>';
    }
    html += "</div>";

    html += '<div class="card ask">';
    html += "<h3>ابني اتحسن؟</h3>";
    html += '<p>إجابتك بتتسجل على الجهاز ده بس، وبتظهر في لوحة المتابعة عند المسؤول. مفيش حد تاني بيشوفها.</p>';
    html += '<div class="verdicts" role="group" aria-label="ابني اتحسن؟">';
    ["up", "no", "unsure"].forEach(function (v) {
      var on = picked === v ? ' aria-pressed="true"' : ' aria-pressed="false"';
      html += '<button class="vbtn" data-act="pick" data-v="' + v + '"' + on + '><span class="vk"></span><span>' + VERDICT[v].label + "</span></button>";
    });
    html += "</div>";

    html += '<div class="note-box"><label for="note">ملاحظة قصيرة (اختياري)</label>';
    var ph = savedNote ? "مثال: بقى يحل الواجب لوحده." : "اكتب ملاحظتك هنا لو حابب تستبدل الملاحظة المولّدة.";
    html += '<textarea id="note" maxlength="' + MAX_NOTE + '" placeholder="' + esc(ph) + '">' + esc(savedNote) + "</textarea>";
    html += '<p class="counter-note" id="noteCount"></p></div>';

    html += '<div class="btn-row"><button class="btn btn-primary" data-act="save"' + (picked ? "" : " disabled") + ">احفظ رأيي</button></div>";
    html += '<p class="hint" id="saveHint">' + (picked ? "" : "اختار إجابة الأول.") + "</p>";

    if (saved) {
      html += '<div class="saved-box" id="savedBox"><b>رأيك محفوظ: ' + VERDICT[saved.verdict].label + "</b>";
      html += "تقدر تغيّره وتضغط «احفظ رأيي» تاني.";
      html += '<span class="when">آخر حفظ: ' + ar(new Date(saved.at).toLocaleString("ar-EG")) + "</span></div>";
    }

    html += "</div>";

    html += '<div style="margin-top:16px">';
    html += '<button class="btn btn-ghost" data-act="home">افتح ملف عائلة تانية</button>';
    html += "</div>";

    html += '<div class="demo-note">الملف ده لأسرة وهمية مولّدة للتجربة، ومفيش طفل حقيقي ورا الأرقام دي. الملاحظة المولّدة وملاحظات المهارات جزء من المحتوى التجريبي. رأيك أنت بس هو اللي بيتحفظ، وبيروح للوحة المتابعة على نفس الجهاز.</div>';
    html += "</section>";
    view.innerHTML = html;
    updateCounter();
  }

  function updateCounter() {
    var t = document.getElementById("note");
    var c = document.getElementById("noteCount");
    if (t && c) c.textContent = t.value.length + " / " + MAX_NOTE;
  }

  function openCode(code) {
    var f = byCode(String(code || "").trim().toUpperCase());
    if (!f) {
      var hint = document.getElementById("saveHint");
      alert("الكود ده مش موجود. الأكواد من RG-0001 لـ RG-1000.");
      return;
    }
    picked = null;
    location.hash = "";
    history.replaceState ? history.replaceState(null, "", "?family=" + encodeURIComponent(f.code)) : null;
    renderFamily(f);
  }

  view.addEventListener("click", function (e) {
    var t = e.target.closest ? e.target.closest("[data-act]") : null;
    if (!t) return;
    var act = t.getAttribute("data-act");
    if (act === "open") {
      var input = document.getElementById("famCode");
      openCode(input ? input.value : "");
      return;
    }
    if (act === "random") {
      var list = all();
      openCode(list[Math.floor(Math.random() * list.length)].code);
      return;
    }
    if (act === "pick") {
      picked = t.getAttribute("data-v");
      var f = byCode(currentCode());
      if (f) renderFamily(f);
      return;
    }
    if (act === "save") {
      var fam = byCode(currentCode());
      if (!fam || !picked) return;
      var noteEl = document.getElementById("note");
      save(fam.code, picked, noteEl ? noteEl.value.trim().slice(0, MAX_NOTE) : "");
      renderFamily(fam);
      var box = document.getElementById("savedBox");
      if (box && box.scrollIntoView) box.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    if (act === "home") {
      history.replaceState ? history.replaceState(null, "", "parent.html") : null;
      picked = null;
      renderEntry();
      return;
    }
  });

  view.addEventListener("input", function (e) {
    if (e.target && e.target.id === "note") updateCounter();
  });

  var code = currentCode();
  if (code && byCode(code)) renderFamily(byCode(code));
  else renderEntry();
})();
