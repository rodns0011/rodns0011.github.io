/* 일당계산소 — 주휴수당·실업급여 계산기 (자체 작성, 외부 라이브러리 없음) */
(function () {
  "use strict";

  /* ── 기준값 ───────────────────────────────────────────
     최저임금: 고용노동부 고시 제2025-47호(2026), 제2026-60호(2027)
     기초일액 상한 113,500원: 고용보험법 시행령 제68조(2025.12.23 개정)
     1일 상한 68,100원: 2026.1.1 이후 이직자
     하한액: 최저임금 × 1일 소정근로시간 × 80% (고용보험법 제45조④·제46조)
  ─────────────────────────────────────────────────────── */
  var MW = {
    "2026": { hour: 10320, month: 2156880, day: 82560 },
    "2027": { hour: 10700, month: 2236300, day: 85600 }
  };
  var BASE_CAP = 113500;
  var CEIL = 68100;
  var WEEKS_PER_MONTH = 365 / 12 / 7; // 4.3452주

  var jyYear = 2026;
  var sbYear = 2026;

  function $(id) { return document.getElementById(id); }
  function n(v) { var x = parseFloat(v); return isFinite(x) ? x : 0; }
  function won(v) { return Math.round(v).toLocaleString("ko-KR") + "원"; }
  function hrs(v) {
    var r = Math.round(v * 100) / 100;
    return (r % 1 === 0 ? r.toLocaleString("ko-KR") : r.toFixed(r * 10 % 1 === 0 ? 1 : 2)) + "시간";
  }
  function radio(name) {
    var el = document.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : null;
  }

  /* ══ 주휴수당 ═══════════════════════════════════════ */
  function jyState() {
    return {
      wage: Math.max(0, n($("jy-wage").value)),
      hours: Math.max(0, n($("jy-hours").value)),
      full: radio("jy-full") === "yes"
    };
  }

  function jyRender() {
    var s = jyState();
    var mw = MW[String(jyYear)];

    $("jy-mw-hint").innerHTML = "최저시급 " + mw.hour.toLocaleString("ko-KR") + "원 · 월 " +
      mw.month.toLocaleString("ko-KR") + "원";

    var over15 = s.hours >= 15;
    var paidHours = s.hours >= 40 ? 8 : (s.hours * 8 / 40);
    var eligible = over15 && s.full && s.wage > 0;
    var juhyu = eligible ? paidHours * s.wage : 0;
    var baseWeek = s.hours * s.wage;
    var week = baseWeek + juhyu;
    var month = week * WEEKS_PER_MONTH;
    var monthJuhyu = juhyu * WEEKS_PER_MONTH;

    $("jy-top-pay").textContent = won(juhyu);
    $("jy-top-week").textContent = won(week);
    $("jy-top-month").textContent = won(month);
    $("jy-paid-hours").textContent = hrs(paidHours);
    $("jy-pay").textContent = won(juhyu);
    $("jy-base-week").textContent = won(baseWeek);
    $("jy-week").textContent = won(week);
    $("jy-month").textContent = won(month);
    $("jy-month-juhyu").textContent = won(monthJuhyu);

    /* 판정 */
    var badge = $("jy-verdict");
    var text = $("jy-verdict-text");
    badge.classList.remove("no");
    if (s.wage <= 0 || s.hours <= 0) {
      badge.classList.add("no");
      badge.textContent = "입력 대기";
      text.textContent = "시급과 주 소정근로시간을 넣으면 주휴수당과 예상 급여가 바로 계산됩니다.";
    } else if (!over15) {
      badge.classList.add("no");
      badge.textContent = "주휴수당 없음";
      text.textContent = "주 소정근로시간이 15시간 미만이라 주휴수당이 발생하지 않습니다. 4주 평균이 15시간 이상이면 다시 계산해 보세요.";
    } else if (!s.full) {
      badge.classList.add("no");
      badge.textContent = "이번 주 없음";
      text.textContent = "그 주에 결근이 있어 주휴수당이 발생하지 않습니다. 개근한 주라면 " +
        won(paidHours * s.wage) + "입니다. 지각·조퇴·휴가는 결근이 아닙니다.";
    } else {
      badge.textContent = "주휴수당 발생";
      text.textContent = "주 15시간 이상 + 소정근로일 개근 → 1주 " + won(juhyu) +
        "(" + hrs(paidHours) + "분)이 발생합니다.";
    }

    /* 안내 문구 */
    var notes = [];
    if (s.wage > 0 && s.wage < mw.hour) {
      notes.push({ warn: true, text: "입력한 시급이 " + jyYear + "년 최저임금 " +
        mw.hour.toLocaleString("ko-KR") + "원보다 낮습니다. 기본 시급은 최저임금 이상이어야 하고, 주휴수당은 그 위에 따로 더해집니다." });
    }
    if (s.hours > 40) {
      notes.push({ warn: false, text: "주 40시간을 넘겨도 주휴시간은 하루 8시간까지만 인정됩니다. 연장근로시간은 주휴수당 산정에 들어가지 않습니다." });
    } else if (s.hours > 0 && s.hours < 15) {
      notes.push({ warn: false, text: "15시간 경계는 실제 근무시간이 아니라 계약서에 적힌 소정근로시간으로 따집니다. 주마다 시간이 다르면 4주 평균으로 확인하세요." });
    }
    if (eligible) {
      notes.push({ warn: false, text: "받지 못한 주휴수당은 임금채권이라 퇴사 후에도 3년 안에 청구할 수 있습니다. 근무표·급여명세서를 모아 두세요." });
    }
    notes.push({ warn: false, text: "월 환산은 1년 365일 ÷ 12개월 ÷ 7일 = 4.345주를 곱한 값입니다. 실제 지급일수에 따라 몇만 원 차이가 날 수 있습니다." });

    var ul = $("jy-notes");
    ul.innerHTML = "";
    notes.forEach(function (x) {
      var li = document.createElement("li");
      if (x.warn) li.className = "warn";
      li.textContent = x.text;
      ul.appendChild(li);
    });

    /* 계산 과정 */
    var ol = $("jy-steps");
    ol.innerHTML = "";
    var steps = [
      "소정근로 임금 = 시급 " + s.wage.toLocaleString("ko-KR") + "원 × " + hrs(s.hours) + " = " + won(baseWeek),
      s.hours >= 40
        ? "주휴시간 = 8시간 (주 40시간 이상)"
        : "주휴시간 = " + s.hours + " ÷ 40 × 8 = " + hrs(paidHours),
      "주휴수당 = " + hrs(paidHours) + " × " + s.wage.toLocaleString("ko-KR") + "원 = " + won(paidHours * s.wage) +
        (eligible ? "" : " → 이번 주는 개근·15시간 요건 미충족으로 0원"),
      "주급 = " + won(baseWeek) + " + " + won(juhyu) + " = " + won(week),
      "월 환산 = " + won(week) + " × 4.345주 = " + won(month)
    ];
    steps.forEach(function (t) {
      var li = document.createElement("li");
      li.textContent = t;
      ol.appendChild(li);
    });
  }

  function jyCopy() {
    var s = jyState();
    var paidHours = s.hours >= 40 ? 8 : (s.hours * 8 / 40);
    var juhyu = (s.hours >= 15 && s.full && s.wage > 0) ? paidHours * s.wage : 0;
    var week = s.hours * s.wage + juhyu;
    var txt = "[" + jyYear + "년 기준] 시급 " + s.wage.toLocaleString("ko-KR") + "원 · 주 " + s.hours +
      "시간 · " + (s.full ? "개근" : "결근 있음") + "\n" +
      "주휴수당 " + won(juhyu) + " (주휴 " + hrs(paidHours) + ")\n" +
      "주급 " + won(week) + " · 월 환산 " + won(week * WEEKS_PER_MONTH) + "\n" +
      "일당계산소 주휴수당 계산기 https://rodns0011.github.io/juhyu-calc/";
    copyText(txt, "jy-copy-status");
  }

  /* ══ 실업급여 ═══════════════════════════════════════ */
  function sbBenefitDays(age, period) {
    var old = age >= 50;
    var table = old
      ? { lt1: 120, "1to3": 180, "3to5": 210, "5to10": 240, ge10: 270 }
      : { lt1: 120, "1to3": 150, "3to5": 180, "5to10": 210, ge10: 240 };
    return table[period] || 120;
  }

  function sbRender() {
    var mw = MW[String(sbYear)];
    var mode = radio("sb-mode") || "month";
    var monthPay = Math.max(0, n($("sb-month").value));
    var totalIn = Math.max(0, n($("sb-total").value));
    var days = Math.max(28, Math.min(93, Math.round(n($("sb-days").value) || 91)));
    var dailyHours = n($("sb-dailyhours").value) || 8;
    var period = $("sb-period").value;
    var age = n($("sb-age").value);

    var total = mode === "month" ? monthPay * 3 : totalIn;
    var base = total / days;
    var capped = Math.min(base, BASE_CAP);
    var pct = capped * 0.6;
    var floor = mw.hour * dailyHours * 0.8;
    var ceil = CEIL;

    var daily = pct;
    var applied = "pct";
    if (total <= 0) {
      daily = 0;
      applied = "empty";
    } else {
      if (base > BASE_CAP) applied = "ceil";
      if (daily < floor) { daily = floor; applied = "floor"; }
    }

    var bDays = sbBenefitDays(age, period);
    var sum = daily * bDays;

    $("sb-total-pay").textContent = won(total);
    $("sb-base").textContent = won(base);
    $("sb-capped").textContent = won(capped);
    $("sb-pct").textContent = won(pct);
    $("sb-floor").textContent = won(floor);
    $("sb-ceil").textContent = won(ceil);
    $("sb-daily").textContent = won(daily);
    $("sb-days-count").textContent = bDays + "일";
    $("sb-total-sum").textContent = won(sum);
    $("sb-month-sum").textContent = won(daily * 30);

    $("sb-top-daily").textContent = won(daily);
    $("sb-top-days").textContent = bDays + "일";
    $("sb-top-total").textContent = won(sum);

    var appliedText = "";
    if (applied === "empty") {
      appliedText = "퇴직 전 급여를 입력하면 1일 구직급여와 총 예상 수령액이 계산됩니다.";
    } else if (applied === "floor") {
      appliedText = "평균임금의 60%(" + won(pct) + ")가 하한액 " + won(floor) +
        "보다 낮아 하한액이 적용됐습니다. 임금이 낮았던 경우 대부분 이 구간입니다.";
    } else if (applied === "ceil") {
      appliedText = "기초일액 " + won(base) + "이 상한 " + BASE_CAP.toLocaleString("ko-KR") +
        "원을 넘어 60%(" + won(ceil) + ")가 상한액으로 잘렸습니다.";
    } else {
      appliedText = "평균임금의 60%가 상·하한 사이에 있어 그대로 적용됐습니다.";
    }
    $("sb-applied").textContent = appliedText;

    /* 안내 */
    var notes = [];
    notes.push({ warn: false, text: "실업 신고일부터 7일은 대기기간이라 지급되지 않습니다. 위 총액은 대기기간 다음 날부터 소정급여일수만큼 받는 금액입니다(최종 이직이 건설일용근로자면 대기기간 없음)." });
    notes.push({ warn: false, text: "이직일 다음 날부터 12개월 안에 소정급여일수를 다 받아야 합니다. 270일 대상자가 늦게 신청하면 남은 기간 안에 다 받지 못할 수 있습니다." });
    if (sbYear === 2027) {
      notes.push({ warn: true, text: "2027년 상한액은 2026년 12월 11일 기준 확정 전입니다. 현행 시행령대로 68,100원으로 계산했고, 상한액을 하한액의 103%로 연동하는 개정 시행령이 시행되면 8시간 기준 하루 약 70,534원까지 받을 수 있습니다." });
    } else {
      notes.push({ warn: false, text: "2025년 12월 31일 이전에 이직했다면 2026년에 신청해도 종전 기준(8시간 기준 하한 64,192원·상한 66,000원)이 적용됩니다." });
    }
    notes.push({ warn: false, text: "통상임금이 평균임금보다 높으면 통상임금이 기초일액이 되어 금액이 달라질 수 있습니다. 최종 금액은 고용센터의 수급자격 결정을 따릅니다." });

    var ul = $("sb-notes");
    ul.innerHTML = "";
    notes.forEach(function (x) {
      var li = document.createElement("li");
      if (x.warn) li.className = "warn";
      li.textContent = x.text;
      ul.appendChild(li);
    });

    /* 계산 과정 */
    var ol = $("sb-steps");
    ol.innerHTML = "";
    var steps = [
      "3개월 임금 총액 = " + (mode === "month"
        ? "월급 " + won(monthPay) + " × 3 = " + won(total)
        : won(total)),
      "1일 평균임금 = " + won(total) + " ÷ " + days + "일 = " + won(base),
      "기초일액 = 상한 113,500원 적용 → " + won(capped),
      "60% = " + won(pct),
      "하한액 = " + mw.hour.toLocaleString("ko-KR") + "원 × " + dailyHours + "시간 × 80% = " + won(floor) +
        " / 상한액 = " + won(ceil),
      "적용 결과 = " + won(daily),
      "소정급여일수 = " + age + "세 · " + $("sb-period").selectedOptions[0].textContent + " → " + bDays + "일",
      "총 예상 수령액 = " + won(daily) + " × " + bDays + "일 = " + won(sum)
    ];
    steps.forEach(function (t) {
      var li = document.createElement("li");
      li.textContent = t;
      ol.appendChild(li);
    });
  }

  function sbCopy() {
    var mw = MW[String(sbYear)];
    var mode = radio("sb-mode") || "month";
    var total = mode === "month" ? Math.max(0, n($("sb-month").value)) * 3 : Math.max(0, n($("sb-total").value));
    var days = Math.max(28, Math.min(93, Math.round(n($("sb-days").value) || 91)));
    var dailyHours = n($("sb-dailyhours").value) || 8;
    var base = total / days;
    var pct = Math.min(base, BASE_CAP) * 0.6;
    var floor = mw.hour * dailyHours * 0.8;
    var daily = Math.max(pct, floor);
    var bDays = sbBenefitDays(n($("sb-age").value), $("sb-period").value);
    var txt = "[" + sbYear + "년 이직 기준] 3개월 임금 " + won(total) + " ÷ " + days + "일\n" +
      "1일 구직급여 " + won(daily) + " · 소정급여일수 " + bDays + "일\n" +
      "총 예상 수령액 " + won(daily * bDays) + "\n" +
      "일당계산소 실업급여 계산기 https://rodns0011.github.io/juhyu-calc/";
    copyText(txt, "sb-copy-status");
  }

  /* ── 복사 ───────────────────────────────────────────── */
  function copyText(txt, statusId) {
    var status = $(statusId);
    function done(ok) {
      status.textContent = ok ? "복사했습니다." : "복사가 안 되면 길게 눌러 직접 복사해 주세요.";
      setTimeout(function () { status.textContent = ""; }, 2600);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { done(true); }, function () { fallback(); });
    } else {
      fallback();
    }
    function fallback() {
      try {
        var ta = document.createElement("textarea");
        ta.value = txt;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.left = "-9999px";
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand("copy");
        document.body.removeChild(ta);
        done(ok);
      } catch (e) {
        done(false);
      }
    }
  }

  /* ── 이벤트 ─────────────────────────────────────────── */
  function bindJuhyu() {
    Array.prototype.forEach.call(document.querySelectorAll('input[name="jy-year"]'), function (r) {
      r.addEventListener("change", function () {
        var prev = MW[String(jyYear)];
        jyYear = parseInt(r.value, 10);
        var wageEl = $("jy-wage");
        if (n(wageEl.value) === prev.hour) wageEl.value = MW[String(jyYear)].hour;
        jyRender();
      });
    });
    ["jy-wage", "jy-hours"].forEach(function (id) {
      $(id).addEventListener("input", jyRender);
    });
    Array.prototype.forEach.call(document.querySelectorAll('input[name="jy-full"]'), function (r) {
      r.addEventListener("change", jyRender);
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-hours]"), function (b) {
      b.addEventListener("click", function () {
        $("jy-hours").value = b.getAttribute("data-hours");
        jyRender();
      });
    });
    $("jy-copy").addEventListener("click", jyCopy);
  }

  function bindSilup() {
    Array.prototype.forEach.call(document.querySelectorAll('input[name="sb-year"]'), function (r) {
      r.addEventListener("change", function () {
        sbYear = parseInt(r.value, 10);
        sbRender();
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('input[name="sb-mode"]'), function (r) {
      r.addEventListener("change", function () {
        var month = r.value === "month";
        $("sb-month-field").classList.toggle("hidden", !month);
        $("sb-total-field").classList.toggle("hidden", month);
        $("sb-presets").classList.toggle("hidden", !month);
        sbRender();
      });
    });
    ["sb-month", "sb-total", "sb-days", "sb-age"].forEach(function (id) {
      $(id).addEventListener("input", sbRender);
    });
    ["sb-dailyhours", "sb-period"].forEach(function (id) {
      $(id).addEventListener("change", sbRender);
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-month]"), function (b) {
      b.addEventListener("click", function () {
        $("sb-month").value = b.getAttribute("data-month");
        sbRender();
      });
    });
    $("sb-copy").addEventListener("click", sbCopy);
  }

  function init() {
    bindJuhyu();
    bindSilup();
    jyRender();
    sbRender();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
