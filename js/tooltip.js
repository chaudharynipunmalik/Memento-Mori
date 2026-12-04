/* ==========================================================================
   tooltip.js — a single reusable tooltip positioned next to a cell.
   ========================================================================== */
(function () {
  "use strict";
  var MM = (window.MM = window.MM || {});

  var STATUS_TEXT = { lived: "Lived", current: "Now", remaining: "Yet to come" };

  function Tooltip(el) {
    this.el = el;
    this.titleEl = el.querySelector("[data-tt='title']");
    this.rangeEl = el.querySelector("[data-tt='range']");
    this.statusEl = el.querySelector("[data-tt='status']");
    this.indexEl = el.querySelector("[data-tt='index']");
  }

  /**
   * @param {HTMLElement} cellEl   the hovered cell
   * @param {object} info          result of life.describeCell()
   * @param {string} state         "lived" | "current" | "remaining"
   * @param {string} unitLabel     e.g. "Week"
   * @param {number} total         total number of cells
   */
  Tooltip.prototype.show = function (cellEl, info, state, unitLabel, total) {
    var el = this.el;
    this.titleEl.textContent = info.title;
    this.rangeEl.textContent = info.rangeText;
    this.statusEl.textContent = state === "current" ? "Now · this " + unitLabel.toLowerCase() : STATUS_TEXT[state];
    this.indexEl.textContent = unitLabel + " " + (info.index + 1).toLocaleString() + " of " + total.toLocaleString();
    el.dataset.state = state;

    var r = cellEl.getBoundingClientRect();
    var w = el.offsetWidth;
    var h = el.offsetHeight;
    var margin = 10;
    var x = r.left + r.width / 2 - w / 2;
    x = Math.max(8, Math.min(x, window.innerWidth - w - 8));
    var y = r.top - h - margin;
    if (y < 8) y = r.bottom + margin;
    el.style.transform = "translate(" + Math.round(x) + "px," + Math.round(y) + "px)";
    el.classList.add("is-visible");
  };

  Tooltip.prototype.hide = function () {
    this.el.classList.remove("is-visible");
  };

  MM.Tooltip = Tooltip;
})();
