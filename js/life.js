/* ==========================================================================
   life.js — pure date maths for Memento Mori (no DOM, runs in Node too).

   A "timeline" is a list of consecutive cells for a chosen granularity. Cell i
   spans [bounds[i], bounds[i+1]) in local time, so every cell boundary is a
   local midnight and the grid always ends exactly on the target birthday.

     year  : birthday to birthday
     month : the DOB's day-of-month, clamped to short months (31st -> 30th/28th)
     week  : 52 per age-year, 7 days each; the 52nd stretches to the next
             birthday (8-9 days) so weeks never drift from the calendar
     day   : one cell per calendar day, one row per age-year
   ========================================================================== */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.MM = root.MM || {};
    root.MM.life = api;
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var DAY_MS = 86400000;
  var MIN_YEAR = 1900;
  var MAX_LIFESPAN = 120;

  var UNITS = {
    year: { label: "Year", plural: "Years", perRow: 10 },
    month: { label: "Month", plural: "Months", perRow: 12 },
    week: { label: "Week", plural: "Weeks", perRow: 52 },
    day: { label: "Day", plural: "Days", perRow: 366 }
  };

  /* ---- Calendar helpers ------------------------------------------------- */

  function pad(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function startOfDay(d) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }

  function addDays(d, k) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + k);
  }

  /** dob + k months, always measured from the DOB so clamping never accumulates. */
  function addMonths(dob, k) {
    var total = dob.getMonth() + k;
    var y = dob.getFullYear() + Math.floor(total / 12);
    var m = ((total % 12) + 12) % 12;
    var daysInMonth = new Date(y, m + 1, 0).getDate();
    return new Date(y, m, Math.min(dob.getDate(), daysInMonth));
  }

  function parseISODate(str) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str || "").trim());
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3];
    var date = new Date(y, mo - 1, d);
    if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
    return date;
  }

  function toISODate(d) {
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  /* ---- Timeline --------------------------------------------------------- */

  function buildTimeline(dob, lifespan, unit) {
    if (!UNITS[unit]) throw new Error("Unknown unit: " + unit);
    dob = startOfDay(dob);

    var bounds = [];
    var rows = []; // { first, length, label }
    var i, n, r;

    if (unit === "year") {
      for (i = 0; i <= lifespan; i++) bounds.push(addMonths(dob, 12 * i).getTime());
      for (r = 0; r * 10 < lifespan; r++) {
        rows.push({ first: r * 10, length: Math.min(10, lifespan - r * 10), label: String(r * 10) });
      }
    } else if (unit === "month") {
      for (i = 0; i <= lifespan * 12; i++) bounds.push(addMonths(dob, i).getTime());
      for (n = 0; n < lifespan; n++) rows.push({ first: n * 12, length: 12, label: String(n) });
    } else {
      var step = unit === "week" ? 7 : 1;
      for (n = 0; n < lifespan; n++) {
        var ys = addMonths(dob, 12 * n);
        var ye = addMonths(dob, 12 * (n + 1));
        var len = unit === "week" ? 52 : Math.round((ye - ys) / DAY_MS);
        rows.push({ first: bounds.length, length: len, label: String(n) });
        for (var k = 0; k < len; k++) {
          bounds.push(new Date(ys.getFullYear(), ys.getMonth(), ys.getDate() + k * step).getTime());
        }
      }
      bounds.push(addMonths(dob, 12 * lifespan).getTime()); // exact end of the grid
    }

    return {
      unit: unit,
      dob: dob,
      lifespan: lifespan,
      count: bounds.length - 1,
      bounds: Float64Array.from(bounds),
      rows: rows,
      perRow: UNITS[unit].perRow
    };
  }

  /** Index of the cell containing time t. -1 before birth, count after the end. */
  function indexAt(tl, t) {
    var b = tl.bounds;
    var n = tl.count;
    if (t < b[0]) return -1;
    if (t >= b[n]) return n;
    var lo = 0, hi = n - 1;
    while (lo < hi) {
      var mid = (lo + hi + 1) >> 1;
      if (b[mid] <= t) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }

  function stateOf(i, cur) {
    if (i < cur) return "lived";
    if (i === cur) return "current";
    return "remaining";
  }

  function computeStats(tl, t) {
    var b = tl.bounds;
    var n = tl.count;
    var cur = indexAt(tl, t);
    var inCell = cur >= 0 && cur < n;
    var lived = cur < 0 ? 0 : Math.min(cur, n);
    var current = inCell ? 1 : 0;
    var span = b[n] - b[0];
    return {
      cur: cur,
      total: n,
      lived: lived,
      current: current,
      remaining: n - lived - current,
      pct: Math.min(100, Math.max(0, ((t - b[0]) / span) * 100)),
      msLeft: inCell ? b[cur + 1] - t : 0,
      cellProgress: inCell ? (t - b[cur]) / (b[cur + 1] - b[cur]) : cur >= n ? 1 : 0,
      finished: cur >= n
    };
  }

  /* ---- Describing a cell (for the tooltip) ------------------------------ */

  function rowIndexOf(tl, i) {
    var rows = tl.rows;
    var lo = 0, hi = rows.length - 1;
    while (lo < hi) {
      var mid = (lo + hi + 1) >> 1;
      if (rows[mid].first <= i) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }

  function formatDate(d, withWeekday) {
    var opts = { day: "numeric", month: "short", year: "numeric" };
    if (withWeekday) opts.weekday = "short";
    return d.toLocaleDateString(undefined, opts);
  }

  function formatRange(unit, start, last) {
    if (unit === "day") return formatDate(start, true);
    return formatDate(start) + " – " + formatDate(last);
  }

  function describeCell(tl, i) {
    var u = UNITS[tl.unit];
    var r = rowIndexOf(tl, i);
    var ordinal = i - tl.rows[r].first + 1;
    var start = new Date(tl.bounds[i]);
    var last = addDays(new Date(tl.bounds[i + 1]), -1); // inclusive last day
    var age = tl.unit === "year" ? i : r;
    return {
      index: i,
      age: age,
      ordinal: ordinal,
      title: tl.unit === "year" ? "Age " + age : "Age " + age + ", " + u.label + " " + ordinal,
      start: start,
      last: last,
      rangeText: formatRange(tl.unit, start, last)
    };
  }

  /* ---- Formatting & validation ------------------------------------------ */

  function formatCountdown(ms) {
    var s = Math.max(0, Math.floor(ms / 1000));
    var d = Math.floor(s / 86400);
    var h = Math.floor((s % 86400) / 3600);
    var m = Math.floor((s % 3600) / 60);
    var sec = s % 60;
    return (d > 0 ? d + "d " : "") + pad(h) + ":" + pad(m) + ":" + pad(sec);
  }

  function validate(dobStr, lifespanRaw, now) {
    var dob = parseISODate(dobStr);
    if (!dob) return { ok: false, error: "Enter a valid date of birth." };
    if (dob.getFullYear() < MIN_YEAR) return { ok: false, error: "Date of birth must be " + MIN_YEAR + " or later." };
    if (dob.getTime() > startOfDay(now).getTime()) return { ok: false, error: "Date of birth can’t be in the future." };
    var n = Number(lifespanRaw);
    if (lifespanRaw === "" || lifespanRaw === null || !Number.isInteger(n) || n < 1 || n > MAX_LIFESPAN) {
      return { ok: false, error: "Target lifespan must be a whole number from 1 to " + MAX_LIFESPAN + "." };
    }
    return { ok: true, dob: dob, dobStr: toISODate(dob), lifespan: n };
  }

  return {
    UNITS: UNITS,
    MAX_LIFESPAN: MAX_LIFESPAN,
    startOfDay: startOfDay,
    addDays: addDays,
    addMonths: addMonths,
    parseISODate: parseISODate,
    toISODate: toISODate,
    buildTimeline: buildTimeline,
    indexAt: indexAt,
    stateOf: stateOf,
    computeStats: computeStats,
    describeCell: describeCell,
    formatCountdown: formatCountdown,
    validate: validate
  };
});
