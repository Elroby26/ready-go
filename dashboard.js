/* Ready Go — لوحة متابعة الأسر (بيانات وهمية مولّدة + آراء محفوظة على الجهاز) */
(function () {
  "use strict";

  var AR = "٠١٢٣٤٥٦٧٨٩";
  var KEY = "readygo.parents.v1";
  var PAGE = 1000;

  function ar(v) {
    return String(v == null ? "" : v).replace(/[0-9]/g, function (d) { return AR[+d]; });
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function pct(n, d) { return d ? Math.round((n / d) * 100) : 0; }

  var V = {
    up: { label: "اتحسن", full: "قال اتحسن", cls: "badge--up" },
    no: { label: "ما اتحسنش", full: "قال ما اتحسنش", cls: "badge--no" },
    unsure: { label: "مش متأكد", full: "مش متأكد", cls: "badge--unsure" },
    none: { label: "ما ردّوش", full: "لسه ما ردّوش", cls: "badge--none" }
  };

  function loadLocal() {
    try {
      var raw = localStorage.getItem(KEY);
      var obj = raw ? JSON.parse(raw) : null;
      return obj && typeof obj === "object" ? obj : {};
    } catch (e) { return {}; }
  }

  var families = RG.seed.build();
  var local = loadLocal();
  var localCount = 0;

  families.forEach(function (f) {
    var l = local[f.code];
    var typed = l && typeof l.note === "string" ? l.note.trim() : "";
    f.local = !!l;
    if (l) { localCount++; f.effVerdict = l.verdict || null; f.effAt = l.at; }
    else { f.effVerdict = f.verdict; f.effAt = null; }
    /* الملاحظة اللي ولي الأمر كتبها على الجهاز بتحل مكان الملاحظة المولّدة */
    f.effNote = typed || f.note || "";
    f.noteFromDevice = !!typed;
  });

  var filters = { grade: "", subject: "", verdict: "", q: "", note: "", noteKind: "" };

  /* توحيد الحروف العربي عشان البحث يلاقي «الواجب» و«واجب» و«إمتحان» و«امتحان» */
  function norm(v) {
    return String(v == null ? "" : v)
      .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/ؤ/g, "و")
      .replace(/ئ/g, "ي")
      .replace(/[٠-٩]/g, function (d) { return String("٠١٢٣٤٥٦٧٨٩".indexOf(d)); })
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }
  function normNoAl(v) {
    return norm(v).replace(/(^| )ال/g, "$1");
  }
  var wide = window.matchMedia ? window.matchMedia("(min-width:760px)") : null;

  function matches(f) {
    if (filters.grade && f.grade !== filters.grade) return false;
    if (filters.subject && f.subject !== filters.subject) return false;
    var v = f.effVerdict || "none";
    if (filters.verdict && v !== filters.verdict) return false;
    if (filters.q) {
      var q = filters.q.trim().toLowerCase();
      if (q) {
        var hay = (f.code + " " + f.childName + " " + f.parentName + " " + f.phone + " " + f.effNote).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
    }
    if (filters.note) {
      var nq = norm(filters.note);
      if (nq) {
        var note = norm(f.effNote);
        var loose = normNoAl(f.effNote);
        var hit = note.indexOf(nq) >= 0 || loose.indexOf(normNoAl(nq)) >= 0;
        if (!hit) {
          var toks = nq.split(" ").filter(Boolean);
          for (var t = 0; t < toks.length; t++) {
            if (loose.indexOf(normNoAl(toks[t])) < 0) { hit = false; break; }
            hit = true;
          }
        }
        if (!hit) return false;
      }
    }
    if (filters.noteKind === "device" && !f.noteFromDevice) return false;
    if (filters.noteKind === "seed" && f.noteFromDevice) return false;
    return true;
  }

  var view = document.getElementById("view");

  function counts(list) {
    var c = { total: list.length, up: 0, no: 0, unsure: 0, none: 0 };
    list.forEach(function (f) {
      var v = f.effVerdict || "none";
      c[v]++;
    });
    return c;
  }

  function statsHtml() {
    var c = counts(families);
    var t = c.total;
    var html = "";
    html += '<div class="stats">';
    html += '<div class="stat"><b>' + ar(t) + '</b><small>أسرة في الداتا التجريبية</small><span class="pc">كلها مولّدة</span></div>';
    html += '<div class="stat"><b>' + ar(c.up) + '</b><small>قالوا اتحسن</small><span class="pc">' + ar(pct(c.up, t)) + '٪ من الـ' + ar(t) + '</span></div>';
    html += '<div class="stat stat--warn"><b>' + ar(c.no) + '</b><small>قالوا ما اتحسنش</small><span class="pc">' + ar(pct(c.no, t)) + '٪ من الـ' + ar(t) + '</span></div>';
    html += '<div class="stat stat--mute"><b>' + ar(c.unsure) + '</b><small>مش متأكدين</small><span class="pc">' + ar(pct(c.unsure, t)) + '٪ من الـ' + ar(t) + '</span></div>';
    html += '<div class="stat stat--mute"><b>' + ar(c.none) + '</b><small>لسه ما ردّوش</small><span class="pc">' + ar(pct(c.none, t)) + '٪ من الـ' + ar(t) + '</span></div>';
    html += "</div>";
    return html;
  }

  function splitHtml() {
    var rows = "";
    RG.seed.grades.forEach(function (g) {
      var list = families.filter(function (f) { return f.grade === g.id; });
      var c = counts(list);
      if (!c.total) return;
      rows += '<div class="split-row"><span class="split-name">' + esc(g.label.replace("الصف ", "")) + "</span>";
      rows += '<span class="split-bar">';
      ["up", "no", "unsure", "none"].forEach(function (k) {
        var w = (c[k] / c.total) * 100;
        if (w > 0) rows += '<span class="s-' + k + '" style="width:' + w.toFixed(2) + '%" title="' + V[k].label + ": " + c[k] + '"></span>';
      });
      rows += "</span>";
      rows += '<span class="split-count">' + ar(c.total) + " أسرة — اتحسن " + ar(c.up) + "، ما اتحسنش " + ar(c.no) + "، مش متأكد " + ar(c.unsure) + "، ما ردّوش " + ar(c.none) + "</span></div>";
    });

    var html = '<div class="panel"><h3>التقسيم حسب الصف</h3>';
    html += '<p class="panel-sub">عدد الأسر في كل صف وجوّاها رأي ولي الأمر. دي أعداد السجلات الوهمية، مش نتيجة قياس.</p>';
    html += '<div class="split">' + rows + "</div>";
    html += '<div class="legend-inline">';
    html += '<span><i style="background:#2C7259"></i>اتحسن</span>';
    html += '<span><i style="background:#C98A2E"></i>ما اتحسنش</span>';
    html += '<span><i style="background:#B9A98C"></i>مش متأكد</span>';
    html += '<span><i style="background:#E4D8C2"></i>ما ردّوش</span>';
    html += "</div></div>";
    return html;
  }

  function filtersHtml() {
    var html = '<div class="panel"><h3>فلترة</h3><p class="panel-sub">الفلترة بتشتغل على السجلات المولّدة والآراء المحفوظة على الجهاز ده.</p>';
    html += '<div class="filters">';
    html += '<div class="filter"><label for="fGrade">الصف</label><select id="fGrade"><option value="">كل الصفوف</option>';
    RG.seed.grades.forEach(function (g) { html += '<option value="' + g.id + '">' + esc(g.label) + "</option>"; });
    html += "</select></div>";
    html += '<div class="filter"><label for="fSubject">المادة</label><select id="fSubject"><option value="">كل المواد</option>';
    RG.seed.subjects.forEach(function (s) { html += '<option value="' + s.id + '">' + esc(s.label) + "</option>"; });
    html += "</select></div>";
    html += '<div class="filter"><label for="fVerdict">رأي ولي الأمر</label><select id="fVerdict"><option value="">كل الآراء</option>';
    ["up", "no", "unsure", "none"].forEach(function (k) { html += '<option value="' + k + '">' + V[k].full + "</option>"; });
    html += "</select></div>";
    html += '<div class="filter"><label for="fQ">بحث</label><input id="fQ" type="search" placeholder="كود، اسم طفل، ولي أمر، موبايل" autocomplete="off"></div>';
    html += '<div class="filter"><label for="fNote">بحث في الملاحظات</label><input id="fNote" type="search" placeholder="كلمة من كلام ولي الأمر، مثال: الواجب" autocomplete="off"></div>';
    html += '<div class="filter"><label for="fNoteKind">نوع الملاحظة</label><select id="fNoteKind"><option value="">كل الملاحظات</option><option value="device">مكتوبة من الجهاز</option><option value="seed">مولّدة</option></select></div>';
    html += "</div>";
    html += '<div class="filters-foot"><span class="showing" id="showing"></span><button class="linkbtn" data-act="clear">مسح الفلاتر</button></div>';
    html += "</div>";
    return html;
  }

  function resultCell(f) {
    var total = f.skills.length;
    var bars = '<span class="mini-skills">';
    f.skills.forEach(function (s) { bars += '<i class="' + (s.ok ? "ok" : "") + '"></i>'; });
    bars += "</span>";
    return '<span class="res-now">' + ar(f.afterMastered) + " من " + ar(total) + "</span> " + bars +
      '<span class="res-was">قبل التدريب: ' + ar(f.beforeMastered) + " من " + ar(total) + "</span>";
  }

  function noteCell(f) {
    if (!f.effNote) return "";
    var html = '<span class="fam-note">' + esc(f.effNote) + "</span>";
    /* الملاحظة اللي من الجهاز عليها «من الجهاز» فوق عند الرأي، فمش بنكررها هنا */
    if (!f.noteFromDevice) html += '<span class="note-tag note-tag--seed">مولّدة</span>';
    return html;
  }

  function verdictCell(f) {
    var v = V[f.effVerdict || "none"];
    var html = '<span class="badge ' + v.cls + '">' + v.label + "</span>";
    if (f.local) html += '<span class="badge badge--local">من الجهاز</span>';
    return html;
  }

  function tableHtml(list) {
    var html = '<div class="tablewrap"><table class="fam"><thead><tr>';
    ["الكود", "ولي الأمر", "الموبايل", "الطفل", "الصف والمادة", "نتيجة التقييم", "رأي ولي الأمر", ""].forEach(function (h) {
      html += "<th>" + h + "</th>";
    });
    html += "</tr></thead><tbody>";
    list.forEach(function (f) {
      html += "<tr>";
      html += '<td class="fam-code">' + esc(f.code) + "</td>";
      html += '<td><span class="fam-name">' + esc(f.parentName) + '</span><span class="fam-sub">' + esc(f.relation) + "</span></td>";
      html += '<td class="fam-phone">' + esc(f.phone) + "</td>";
      html += '<td><span class="fam-name">' + esc(f.childName) + "</span></td>";
      html += '<td><span class="fam-name">' + esc(f.gradeLabel.replace("الصف ", "")) + '</span><span class="fam-sub">' + esc(f.subjectLabel) + "</span></td>";
      html += "<td>" + resultCell(f) + "</td>";
      html += '<td class="fam-verdict">' + verdictCell(f) + noteCell(f) + "</td>";
      html += '<td><a class="linkbtn" href="parent.html?family=' + encodeURIComponent(f.code) + '">افتح</a></td>';
      html += "</tr>";
    });
    html += "</tbody></table></div>";
    return html;
  }

  function cardsHtml(list) {
    var html = '<div class="cards">';
    list.forEach(function (f) {
      html += '<div class="fcard">';
      html += '<div class="fcard-top"><div><div class="fcard-name">' + esc(f.childName) + "</div>";
      html += '<div class="fcard-sub">' + esc(f.parentName) + " — " + esc(f.relation) + "</div></div>";
      html += '<span class="fam-code">' + esc(f.code) + "</span></div>";
      html += '<div class="fcard-rows">';
      html += "<div><span>الموبايل</span><span class=\"fam-phone\">" + esc(f.phone) + "</span></div>";
      html += "<div><span>الصف والمادة</span><span>" + esc(f.gradeLabel.replace("الصف ", "")) + " — " + esc(f.subjectLabel) + "</span></div>";
      html += "<div><span>نتيجة التقييم</span><span>" + ar(f.afterMastered) + " من " + ar(f.skills.length) + " مهارات (قبل: " + ar(f.beforeMastered) + ")</span></div>";
      html += "<div><span>رأي ولي الأمر</span><span>" + verdictCell(f) + "</span></div>";
      html += "</div>";
      if (f.effNote) {
        html += '<p class="fcard-note">' + (f.noteFromDevice ? "" : '<span class="note-tag note-tag--seed">مولّدة</span> ') + esc(f.effNote) + "</p>";
      }
      html += '<div class="fcard-foot"><span class="fcard-sub">' + esc(f.assessedAt) + '</span><a href="parent.html?family=' + encodeURIComponent(f.code) + '">افتح ملف الأسرة</a></div>';
      html += "</div>";
    });
    html += "</div>";
    return html;
  }

  function renderList() {
    var list = families.filter(matches);
    var el = document.getElementById("list");
    var showing = document.getElementById("showing");
    if (showing) {
      var devCount = 0;
      list.forEach(function (f) { if (f.noteFromDevice) devCount++; });
      showing.textContent = "عرض " + ar(list.length) + " من " + ar(families.length) + " أسرة" +
        (devCount ? " · منها " + ar(devCount) + " ملاحظة من الجهاز" : "");
    }
    if (!el) return;
    if (!list.length) {
      el.innerHTML = '<div class="panel"><p class="plan-note">مفيش أسرة مطابقة للفلاتر دي. جرّب تمسح الفلاتر.</p></div>';
      return;
    }
    el.innerHTML = wide && wide.matches ? tableHtml(list) : cardsHtml(list);
  }

  function renderShell() {
    var html = "";
    html += '<div class="demo-banner"><span class="tag">داتا وهمية</span><div><b>الصفحة دي بتشتغل على ١٠٠٠ أسرة مولّدة تلقائيًا للتجربة</b>';
    html += "الأسماء والتليفونات والنتائج والآراء والملاحظات كلها وهمية، وبتتولد بنفس الشكل في كل مرة. الملاحظات اللي تحت مولّدة تلقائيًا مع الداتا، مش كلام أولياء أمور حقيقيين، إلا اللي مكتوب عليها «من الجهاز» فدي اللي كتبتها أنت على الجهاز ده. الأرقام تحت بتوصف السجلات دي بس: مش نتائج أطفال حقيقيين، ومش عيّنة إحصائية، ومينفعش تتبني عليها أي استنتاج عن تحسّن الطلاب.</div></div>";

    html += '<div class="screen-head"><h2>لوحة المتابعة</h2>';
    html += "<p>كل أسر الداتا التجريبية في مكان واحد: نتيجة تقييم الطفل، خريطة مهاراته، ورأي ولي الأمر.</p></div>";

    html += statsHtml();
    html += '<p class="hint" style="margin:-4px 0 14px">الأرقام دي محسوبة من الـ' + ar(families.length) + ' سجل الوهمي. منهم ' + ar(localCount) + " رأي متسجل من الجهاز ده بنفسك.</p>";
    html += splitHtml();
    html += filtersHtml();
    html += '<div id="list"></div>';
    html += '<div class="demo-note" style="margin-top:16px">مفيش سيرفر ولا حسابات: الآراء والملاحظات اللي بتتسجل من «ملف ولي الأمر» بتتحفظ في المتصفح ده بس، وبتظهر هنا على نفس الجهاز. كل الملاحظات التانية مولّدة مع الداتا التجريبية، والأرقام كلها من بيانات مولّدة، مش من أطفال حقيقيين.</div>';
    view.innerHTML = html;
    renderList();
  }

  view.addEventListener("click", function (e) {
    var t = e.target.closest ? e.target.closest("[data-act]") : null;
    if (!t) return;
    if (t.getAttribute("data-act") === "clear") {
      filters = { grade: "", subject: "", verdict: "", q: "", note: "", noteKind: "" };
      var g = document.getElementById("fGrade"), s = document.getElementById("fSubject"),
        v = document.getElementById("fVerdict"), q = document.getElementById("fQ"),
        n = document.getElementById("fNote"), k = document.getElementById("fNoteKind");
      if (g) g.value = ""; if (s) s.value = ""; if (v) v.value = ""; if (q) q.value = "";
      if (n) n.value = ""; if (k) k.value = "";
      renderList();
    }
  });

  view.addEventListener("change", function (e) {
    var id = e.target && e.target.id;
    if (id === "fGrade") { filters.grade = e.target.value; renderList(); }
    if (id === "fSubject") { filters.subject = e.target.value; renderList(); }
    if (id === "fVerdict") { filters.verdict = e.target.value; renderList(); }
    if (id === "fNoteKind") { filters.noteKind = e.target.value; renderList(); }
  });

  var qTimer = null;
  view.addEventListener("input", function (e) {
    if (!e.target) return;
    var id = e.target.id;
    if (id !== "fQ" && id !== "fNote") return;
    var val = e.target.value;
    if (qTimer) clearTimeout(qTimer);
    qTimer = setTimeout(function () {
      if (id === "fQ") filters.q = val; else filters.note = val;
      renderList();
    }, 120);
  });

  if (wide && wide.addEventListener) {
    wide.addEventListener("change", function () { renderList(); });
  }

  renderShell();
})();
