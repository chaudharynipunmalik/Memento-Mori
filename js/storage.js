/* ==========================================================================
   storage.js — persists DOB, target lifespan and view unit in localStorage.
   Falls back to in-memory if storage is unavailable (private mode, file://).
   ========================================================================== */
(function () {
  "use strict";
  var MM = (window.MM = window.MM || {});

  var KEY = "memento-mori:v1";
  var DEFAULTS = { dob: null, lifespan: 70, unit: "week" };
  var memory = null;

  function load() {
    try {
      var raw = window.localStorage.getItem(KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        return Object.assign({}, DEFAULTS, parsed);
      }
    } catch (e) {
      if (memory) return Object.assign({}, DEFAULTS, memory);
    }
    return Object.assign({}, DEFAULTS, memory || {});
  }

  function save(state) {
    memory = Object.assign({}, state);
    try {
      window.localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      /* storage unavailable: memory copy keeps the session working */
    }
  }

  function clear() {
    memory = null;
    try {
      window.localStorage.removeItem(KEY);
    } catch (e) {
      /* ignore */
    }
  }

  MM.storage = { load: load, save: save, clear: clear, DEFAULTS: DEFAULTS };
})();
