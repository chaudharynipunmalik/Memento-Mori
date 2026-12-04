/* ==========================================================================
   grid.js — renders the life grid, auto-fits it to the available space, and
   applies state changes incrementally (only the cells that actually change).
   ========================================================================== */
(function () {
  "use strict";
  var MM = (window.MM = window.MM || {});
  var life = MM.life;

  var LABEL_GAP = 6;
  var MAX_CELL = 44;
  var MIN_CELL = 2.5;

  function LifeGrid(areaEl) {
    this.area = areaEl;
    this.root = document.createElement("div");
    this.root.className = "grid";
    this.root.setAttribute("role", "img");
    this.area.appendChild(this.root);
    this.tl = null;
    this.cells = [];
    this.cur = null;
    this.t = false; // transposed: years run left-to-right (wide screens)
  }

  /** Wide screens get years on the x-axis (weeks/months only; day & year fit better as-is). */
  LifeGrid.prototype.wantTransposed = function (tl) {
    if (tl.unit !== "week" && tl.unit !== "month") return false;
    var cs = getComputedStyle(this.area);
    var W = this.area.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var H = this.area.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    return window.matchMedia("(min-width: 720px)").matches && W >= H * 1.1;
  };

  /** Build all rows/cells for a timeline. cur = current cell index (or -1 / count). */
  LifeGrid.prototype.render = function (tl, cur) {
    this.tl = tl;
    this.cells = new Array(tl.count);
    this.cur = cur;
    this.t = this.wantTransposed(tl);

    var root = this.root;
    root.classList.toggle("grid--t", this.t);
    root.textContent = "";
    root.setAttribute(
      "aria-label",
      "Life in " + life.UNITS[tl.unit].plural.toLowerCase() + ": " + tl.count + " cells over " + tl.lifespan + " years"
    );

    var frag = document.createDocumentFragment();
    var rowCount = tl.rows.length;
    var labelStep = tl.unit === "year" ? 1 : tl.unit === "day" ? 10 : 5;
    if (this.t) rowCount = tl.rows.length; // one column per year of life

    for (var r = 0; r < rowCount; r++) {
      var row = tl.rows[r];
      var rowEl = document.createElement("div");
      rowEl.className = "row";
      var t = rowCount > 1 ? r / (rowCount - 1) : 0;
      // Older years are dimmer (32%), later years brighter (74%): memory fades
      rowEl.style.setProperty("--l", Math.round(32 + 42 * t) + "%");
      if (tl.unit !== "year" && (r + 1) % 10 === 0 && r < rowCount - 1) rowEl.classList.add("row--decade-end");

      var label = document.createElement("div");
      label.className = "row-label";
      var showLabel = tl.unit === "year" ? true : r % labelStep === 0;
      label.textContent = showLabel ? row.label : "";
      rowEl.appendChild(label);

      var cellsEl = document.createElement("div");
      cellsEl.className = "cells";
      for (var k = 0; k < row.length; k++) {
        var i = row.first + k;
        var c = document.createElement("div");
        c.className = "cell " + life.stateOf(i, cur);
        c.dataset.i = i;
        this.cells[i] = c;
        cellsEl.appendChild(c);
      }
      rowEl.appendChild(cellsEl);
      frag.appendChild(rowEl);
    }
    root.appendChild(frag);
    this.layout();
  };

  /** Move the "current" marker; only touches cells between old and new index. */
  LifeGrid.prototype.update = function (cur) {
    var old = this.cur;
    if (old === cur) return;
    var n = this.tl.count;
    var from = Math.max(0, Math.min(old, cur));
    var to = Math.min(n - 1, Math.max(old, cur));
    for (var i = from; i <= to; i++) {
      var el = this.cells[i];
      if (!el) continue;
      var s = life.stateOf(i, cur);
      if (!el.classList.contains(s)) el.className = "cell " + s;
    }
    this.cur = cur;
  };

  /** Pick cell size / gaps so the whole grid fits without horizontal scroll. */
  LifeGrid.prototype.layout = function () {
    var tl = this.tl;
    if (!tl) return;
    // Window shape changed (e.g. resized / rotated): switch orientation
    if (this.wantTransposed(tl) !== this.t) {
      this.render(tl, this.cur);
      return;
    }
    var cs = getComputedStyle(this.area);
    var W = this.area.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var H = this.area.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    var fitHeight = window.matchMedia("(min-width: 720px)").matches;

    var cols = tl.unit === "day" ? 366 : tl.perRow;
    var rows = tl.rows.length;
    var decades = tl.unit === "year" ? 0 : Math.floor((rows - 1) / 10);

    if (this.t) {
      // Years across (rows.length columns), weeks/months down (perRow cells + a label line)
      var LABEL_H = 16;
      var best = null;
      var opts = [{ gap: 3, min: 16 }, { gap: 2, min: 8 }, { gap: 1.5, min: 5 }, { gap: 1, min: 0 }];
      for (var q = 0; q < opts.length; q++) {
        var gg = opts[q].gap;
        var wC = (W - (rows - 1) * gg - decades * gg * 3) / rows;
        var hC = (H - LABEL_H - (cols - 1) * gg) / cols;
        var cc = Math.min(wC, hC, MAX_CELL);
        if (cc >= opts[q].min || q === opts.length - 1) { best = { gap: gg, cell: cc }; break; }
      }
      var sz = Math.max(MIN_CELL, Math.floor(best.cell * 10) / 10);
      var st = this.root.style;
      st.setProperty("--cell", sz + "px");
      st.setProperty("--gap", best.gap + "px");
      st.setProperty("--decade", best.gap * 3 + "px");
      st.setProperty("--cols", "1");
      st.setProperty("--label-h", LABEL_H + "px");
      this.root.dataset.density = sz < 7 ? "dense" : "normal";
      return;
    }

    var options = [
      { gap: 3, min: 16 },
      { gap: 2, min: 8 },
      { gap: 1.5, min: 5 },
      { gap: 1, min: 0 }
    ];
    var chosen = null;
    for (var o = 0; o < options.length; o++) {
      var g = options[o].gap;
      var labelW = 26;
      var wCell = (W - labelW - LABEL_GAP - (cols - 1) * g) / cols;
      var hCell = (H - (rows - 1) * g - decades * g * 3) / rows;
      var cell = fitHeight ? Math.min(wCell, hCell) : wCell;
      cell = Math.min(cell, MAX_CELL);
      if (cell >= options[o].min || o === options.length - 1) {
        chosen = { gap: g, cell: cell, wCell: wCell };
        break;
      }
    }
    var size = Math.max(MIN_CELL, Math.floor(chosen.cell * 10) / 10);
    var labelWidth = size < 8 ? 20 : 26;

    var s = this.root.style;
    s.setProperty("--cell", size + "px");
    s.setProperty("--gap", chosen.gap + "px");
    s.setProperty("--decade", chosen.gap * 3 + "px");
    s.setProperty("--cols", String(cols));
    s.setProperty("--label-w", labelWidth + "px");
    this.root.dataset.density = size < 7 ? "dense" : "normal";
  };

  MM.LifeGrid = LifeGrid;
})();
