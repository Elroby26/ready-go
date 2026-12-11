/* Ready Go — مولّد بيانات تجريبية (وهمية بالكامل، حتمي بنفس البذرة) */
window.RG = window.RG || { content: {} };
(function () {
  "use strict";

  var SEED = 20261211;
  var COUNT = 1000;
  var BASE_DAY = Date.UTC(2026, 11, 10); /* ١٠ ديسمبر ٢٠٢٦ — تاريخ ثابت عشان البيانات متتغيرش */

  function prng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var MALE = ["محمد", "أحمد", "محمود", "مصطفى", "إبراهيم", "عمرو", "كريم", "طارق", "حسام", "شريف", "وليد", "هشام", "سامح", "أيمن", "ياسر", "عبد الرحمن", "سيد", "أشرف", "مجدي", "رمضان", "خالد", "صلاح", "نادر", "عصام"];
  var FEMALE = ["هدى", "منى", "سعاد", "إيمان", "داليا", "نيفين", "شيماء", "أميرة", "رانيا", "هبة", "سارة", "مروة", "أمل", "نهى", "فاطمة", "عبير", "إنجي", "ياسمين", "لمياء", "سلمى", "هالة", "رضوى"];
  var FAMILY = ["عبد الله", "السيد", "الشربيني", "البدري", "الغزالي", "الفولي", "الجندي", "الشافعي", "منصور", "عطية", "الحلواني", "شلبي", "زهران", "قنديل", "الطوخي", "الديب", "النجار", "سليمان", "حجازي", "مرسي", "أبو زيد", "سعد", "خليل", "عوض", "الشامي", "بركات"];
  var BOY = ["يوسف", "عمر", "زياد", "مالك", "حمزة", "طه", "كريم", "مروان", "سيف", "آدم", "ياسين", "بلال", "أنس", "مؤمن", "عبد الرحمن", "حسن", "علي", "مازن"];
  var GIRL = ["مريم", "ملك", "جنى", "لينا", "نور", "حبيبة", "رقية", "ياسمين", "سلمى", "هنا", "دينا", "فريدة", "تالية", "جودي", "ريتاج", "شهد", "منة", "لمار"];

  var NOTES = [
    "بقى يحل الواجب لوحده من غير ما أقعد جنبه.",
    "لسه بيتوتر في الامتحان، بس أحسن من الأول.",
    "المدرس قال إن مستواه اتغير، بس الدرجات لسه زي ما هي.",
    "بقى يسأل عن الدرس قبل ما يذاكر، وده جديد.",
    "مش شايف فرق في الدرجات لحد دلوقتي.",
    "الحصة بقت أسهل عليه، وبيخلص الواجب أسرع.",
    "الدرجات اتحسنت في الاختبار اللي فات.",
    "محتاج وقت أطول، لسه مش لاحق التغيير.",
    "بيشتكي إن الأسئلة صعبة عليه.",
    "بقى يفتح الموقع لوحده ويحل، من غير ما أطلب منه."
  ];

  function pick(r, arr) { return arr[Math.floor(r() * arr.length) % arr.length]; }
  function pad4(n) { var s = String(n); while (s.length < 4) s = "0" + s; return s; }

  var GRADES = [
    { id: "g4", label: "الصف الرابع الابتدائي" },
    { id: "g5", label: "الصف الخامس الابتدائي" },
    { id: "g6", label: "الصف السادس الابتدائي" },
    { id: "g7", label: "الصف الأول الإعدادي" },
    { id: "g8", label: "الصف الثاني الإعدادي" },
    { id: "g9", label: "الصف الثالث الإعدادي" }
  ];
  var SUBJECTS = [
    { id: "math", label: "رياضيات" },
    { id: "ar", label: "عربي" }
  ];

  function skillsFor(r, gradeId, subjectId) {
    var c = RG.content[gradeId + "-" + subjectId];
    return (c && c.skills) || [];
  }

  function verdictFor(r, before, after) {
    var d = after - before;
    var x = r();
    if (d >= 2) {
      if (x < 0.72) return "up";
      if (x < 0.84) return "no";
      if (x < 0.92) return "unsure";
      return null;
    }
    if (d === 1) {
      if (x < 0.62) return "up";
      if (x < 0.86) return "no";
      if (x < 0.94) return "unsure";
      return null;
    }
    if (x < 0.3) return "up";
    if (x < 0.74) return "no";
    if (x < 0.9) return "unsure";
    return null;
  }

  function build() {
    var r = prng(SEED);
    var out = [];
    for (var i = 1; i <= COUNT; i++) {
      var grade = GRADES[Math.floor(r() * GRADES.length) % GRADES.length];
      var subject = SUBJECTS[Math.floor(r() * SUBJECTS.length) % SUBJECTS.length];
      var skills = skillsFor(r, grade.id, subject.id);
      if (!skills.length) { skills = [{ id: "s1", name: "مهارة ١" }, { id: "s2", name: "مهارة ٢" }, { id: "s3", name: "مهارة ٣" }, { id: "s4", name: "مهارة ٤" }]; }

      var isMother = r() < 0.52;
      var first = isMother ? pick(r, FEMALE) : pick(r, MALE);
      var parentName = first + " " + (isMother ? pick(r, FAMILY) : pick(r, FAMILY));
      var parentName2 = (isMother ? "الأم" : "الأب");
      var boy = r() < 0.51;
      var childName = (boy ? pick(r, BOY) : pick(r, GIRL)) + " " + pick(r, FAMILY);

      var bm = (function () { var x = r(); return x < 0.25 ? 0 : x < 0.6 ? 1 : x < 0.85 ? 2 : x < 0.95 ? 3 : 4; })();
      var am = (function () {
        var x = r();
        var bonus = x < 0.22 ? 0 : x < 0.62 ? 1 : x < 0.88 ? 2 : 3;
        return Math.min(4, bm + bonus);
      })();

      /* اختيار أي مهارات كانت متقنة وأيها اتحسنت */
      var idx = skills.map(function (_, k) { return k; });
      for (var k = idx.length - 1; k > 0; k--) { var j = Math.floor(r() * (k + 1)); var tmp = idx[k]; idx[k] = idx[j]; idx[j] = tmp; }
      var beforeSet = idx.slice(0, bm);
      var afterSet = idx.slice(0, am);

      var rows = skills.map(function (s, k) {
        var wasOk = beforeSet.indexOf(k) >= 0;
        var isOk = afterSet.indexOf(k) >= 0;
        var beforeCorrect = wasOk ? 2 : (r() < 0.5 ? 0 : 1);
        var afterCorrect = isOk ? 2 : Math.max(beforeCorrect, r() < 0.5 ? 0 : 1);
        return { id: s.id, name: s.name, before: beforeCorrect, after: afterCorrect, ok: isOk };
      });

      var verdict = verdictFor(r, bm, am);
      var note = null;
      if (verdict && r() < 0.3) note = pick(r, NOTES);
      var daysAgo = Math.floor(r() * 38);
      var assessedAt = new Date(BASE_DAY - daysAgo * 86400000).toISOString().slice(0, 10);

      out.push({
        id: i,
        code: "RG-" + pad4(i),
        parentName: parentName,
        relation: parentName2,
        phone: "0100000" + pad4(i),
        childName: childName,
        grade: grade.id,
        gradeLabel: grade.label,
        subject: subject.id,
        subjectLabel: subject.label,
        skills: rows,
        beforeMastered: bm,
        afterMastered: am,
        verdict: verdict,
        note: note,
        assessedAt: assessedAt
      });
    }
    return out;
  }

  RG.seed = { count: COUNT, build: build, grades: GRADES, subjects: SUBJECTS };
})();
