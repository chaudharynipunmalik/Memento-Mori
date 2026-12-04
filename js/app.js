/* ==========================================================================
   app.js — wires state, dashboard, grid, tooltip and the settings dialog.
   Everything is derived from `new Date()` on every tick, so no manual
   refresh or re-colouring is ever needed.
   ========================================================================== */
(function () {
  "use strict";
  var MM = window.MM;
  var life = MM.life;

  var $ = function (id) { return document.getElementById(id); };

  var els = {
    lived: $("stat-lived"),
    livedSub: $("stat-lived-sub"),
    remaining: $("stat-remaining"),
    remainingSub: $("stat-remaining-sub"),
    pct: $("stat-pct"),
    pctBar: $("stat-pct-bar"),
    countdown: $("stat-countdown"),
    countdownSub: $("stat-countdown-sub"),
    livedLabel: $("label-lived"),
    remainingLabel: $("label-remaining"),
    countdownLabel: $("label-countdown"),
    units: $("unit-switch"),
    gear: $("settings-btn"),
    dialog: $("settings-dialog"),
    form: $("settings-form"),
    dob: $("dob-input"),
    lifespan: $("lifespan-input"),
    error: $("form-error"),
    cancel: $("cancel-btn"),
    reset: $("reset-btn"),
    dialogTitle: $("dialog-title"),
    dialogEyebrow: $("dialog-eyebrow"),
    dialogLead: $("dialog-lead"),
    save: $("save-btn"),
    footLifespan: $("foot-lifespan")
  };

  var state = MM.storage.load();
  var tl = null;
  var grid = new MM.LifeGrid($("grid-area"));
  var tooltip = new MM.Tooltip($("tooltip"));
  var hoveredIndex = -1;
  var hoveredEl = null;
  var lastDayKey = "";

  var nf = new Intl.NumberFormat();

  /* ---- Build / rebuild --------------------------------------------------- */

  function hasValidState() {
    var v = life.validate(state.dob, String(state.lifespan), new Date());
    return v.ok;
  }

  function rebuild() {
    var dob = life.parseISODate(state.dob);
    tl = life.buildTimeline(dob, state.lifespan, state.unit);
    var now = Date.now();
    grid.render(tl, life.indexAt(tl, now));
    lastDayKey = dayKey(now);
    syncUnitButtons();
    updateLabels();
    els.footLifespan.textContent = state.lifespan;
    tick();
  }

  function dayKey(t) {
    var d = new Date(t);
    return d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate();
  }

  /* ---- Live tick --------------------------------------------------------- */

  function tick() {
    if (!tl) return;
    var now = Date.now();
    var s = life.computeStats(tl, now);
    var unit = life.UNITS[tl.unit];

    // A calendar boundary may have passed (or the PC woke from sleep)
    grid.update(s.cur);
    if (hoveredIndex >= 0 && hoveredEl) showTooltip(hoveredEl, hoveredIndex);

    els.lived.textContent = nf.format(s.lived);
    els.livedSub.textContent = "of " + nf.format(s.total) + " " + unit.plural.toLowerCase();
    els.remaining.textContent = nf.format(s.remaining);
    els.remainingSub.textContent = s.current ? "and this one, slipping away" : "to age " + state.lifespan;
    els.pct.textContent = s.pct.toFixed(2) + "%";
    els.pctBar.style.width = s.pct.toFixed(3) + "%";

    if (s.finished) {
      els.countdown.textContent = "00:00:00";
      els.countdownSub.textContent = "target age reached";
    } else if (s.cur < 0) {
      els.countdown.textContent = "—";
      els.countdownSub.textContent = "before birth";
    } else {
      els.countdown.textContent = life.formatCountdown(s.msLeft);
      els.countdownSub.textContent = Math.floor(s.cellProgress * 100) + "% already gone";
    }
  }

  function updateLabels() {
    var u = life.UNITS[state.unit];
    els.livedLabel.textContent = u.plural + " gone";
    els.remainingLabel.textContent = u.plural + " left";
    els.countdownLabel.textContent = u.label + " gone in";
    $("brand-unit").textContent = u.plural.toLowerCase();
  }

  function syncUnitButtons() {
    var btns = els.units.querySelectorAll("button");
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute("aria-pressed", btns[i].dataset.unit === state.unit ? "true" : "false");
    }
  }

  /* ---- Tooltip wiring ---------------------------------------------------- */

  function showTooltip(cellEl, i) {
    var info = life.describeCell(tl, i);
    var st = life.stateOf(i, grid.cur);
    tooltip.show(cellEl, info, st, life.UNITS[tl.unit].label, tl.count);
  }

  var gridRoot = grid.root;

  gridRoot.addEventListener("pointerover", function (e) {
    var c = e.target.closest(".cell");
    if (!c || !tl) return;
    hoveredEl = c;
    hoveredIndex = +c.dataset.i;
    showTooltip(c, hoveredIndex);
  });

  gridRoot.addEventListener("pointerleave", function (e) {
    if (e.pointerType === "touch") return;
    hoveredEl = null;
    hoveredIndex = -1;
    tooltip.hide();
  });

  gridRoot.addEventListener("pointerout", function (e) {
    if (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest(".cell")) {
      if (e.pointerType !== "touch") {
        hoveredEl = null;
        hoveredIndex = -1;
        tooltip.hide();
      }
    }
  });

  document.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "touch" && !e.target.closest(".cell")) {
      hoveredEl = null;
      hoveredIndex = -1;
      tooltip.hide();
    }
  });

  window.addEventListener("scroll", function () {
    hoveredEl = null;
    hoveredIndex = -1;
    tooltip.hide();
  }, { passive: true });

  /* ---- Granularity switch ------------------------------------------------ */

  els.units.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-unit]");
    if (!b || b.dataset.unit === state.unit) return;
    state.unit = b.dataset.unit;
    MM.storage.save(state);
    hoveredEl = null;
    hoveredIndex = -1;
    tooltip.hide();
    rebuild();
  });

  /* ---- Settings dialog --------------------------------------------------- */

  var onboarding = false;

  function todayISO() {
    return life.toISODate(new Date());
  }

  function openDialog(isOnboarding) {
    onboarding = isOnboarding;
    els.dob.max = todayISO();
    els.dob.value = state.dob || "";
    els.lifespan.value = state.lifespan;
    els.error.textContent = "";

    if (isOnboarding) {
      els.dialogEyebrow.textContent = "Memento mori";
      els.dialogTitle.textContent = "How many weeks do you have?";
      els.dialogLead.textContent =
        "Each square is one week of your life. Some are already gone. Enter your date of birth to see how many are left. Stored only in this browser.";
      els.save.textContent = "Show my life";
      els.cancel.hidden = true;
      els.reset.hidden = true;
    } else {
      els.dialogEyebrow.textContent = "Settings";
      els.dialogTitle.textContent = "Your timeline";
      els.dialogLead.textContent = "Change your date of birth or the lifespan the grid counts toward.";
      els.save.textContent = "Save";
      els.cancel.hidden = false;
      els.reset.hidden = false;
    }
    if (!els.dialog.open) els.dialog.showModal();
    setTimeout(function () { els.dob.focus(); }, 30);
  }

  els.gear.addEventListener("click", function () { openDialog(false); });

  els.cancel.addEventListener("click", function () { els.dialog.close(); });

  // Esc must not dismiss the first-run prompt
  els.dialog.addEventListener("cancel", function (e) {
    if (onboarding) e.preventDefault();
  });

  els.reset.addEventListener("click", function () {
    // Inline two-step confirm (window.confirm is blocked in sandboxed previews)
    if (els.reset.dataset.armed !== "1") {
      els.reset.dataset.armed = "1";
      els.reset.textContent = "Click again to erase";
      return;
    }
    els.reset.dataset.armed = "0";
    els.reset.textContent = "Reset";
    MM.storage.clear();
    state = Object.assign({}, MM.storage.DEFAULTS);
    tl = null;
    els.dialog.close();
    grid.root.textContent = "";
    openDialog(true);
  });

  // Not tied to the form's "submit" event: sandboxed previews (iframes without
  // allow-forms) never fire it, which would leave the button dead.
  els.form.addEventListener("submit", function (e) { e.preventDefault(); });
  els.save.addEventListener("click", saveSettings);
  els.form.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && e.target.tagName === "INPUT") {
      e.preventDefault();
      saveSettings();
    }
  });

  function saveSettings() {
    var v = life.validate(els.dob.value, els.lifespan.value, new Date());
    if (!v.ok) {
      els.error.textContent = v.error;
      return;
    }
    state.dob = v.dobStr;
    state.lifespan = v.lifespan;
    MM.storage.save(state);
    onboarding = false;
    els.dialog.close();
    rebuild();
  }

  /* ---- Resize, timers, visibility ---------------------------------------- */

  var resizeRaf = 0;
  function scheduleLayout() {
    cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(function () {
      grid.layout();
      tooltip.hide();
    });
  }
  window.addEventListener("resize", scheduleLayout);
  if (window.ResizeObserver) new ResizeObserver(scheduleLayout).observe($("grid-area"));

  // Align ticks to wall-clock seconds so the countdown never skips
  function scheduleTick() {
    var delay = 1000 - (Date.now() % 1000) + 5;
    setTimeout(function () {
      tick();
      scheduleTick();
    }, delay);
  }

  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) tick();
  });

  /* ---- Daily reminder ---------------------------------------------------- */

  var QUOTES = [
    ["Remember you must die.", "Memento mori"],
    ["While we are postponing, life speeds by.", "Seneca"],
    ["You may depart from life this very moment. Regulate accordingly what you do and say and think.", "Marcus Aurelius"],
    ["It is not that we have a short time to live, but that we waste a great deal of it.", "Seneca"],
    ["Do not act as if you were going to live ten thousand years. Death hangs over you.", "Marcus Aurelius"],
    ["Let us balance life’s books each day.", "Seneca"]
  ];

  function showQuote() {
    var now = new Date();
    var dayOfYear = Math.floor((life.startOfDay(now) - new Date(now.getFullYear(), 0, 0)) / 86400000);
    var q = QUOTES[dayOfYear % QUOTES.length];
    var el = $("quote");
    el.textContent = "“" + q[0] + "”";
    var cite = document.createElement("cite");
    cite.textContent = q[1];
    el.appendChild(cite);
  }

  /* ---- Boot -------------------------------------------------------------- */

  showQuote();

  if (hasValidState()) {
    rebuild();
  } else {
    openDialog(true);
  }
  scheduleTick();
})();
