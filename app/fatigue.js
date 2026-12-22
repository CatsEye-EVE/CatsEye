/* Jump fatigue along a jump route. EVE's rules for a jump of d light years (after the ship's own reduction):
   the fatigue timer becomes the larger of itself and 10 minutes, times 1 + d, at most 5 hours; the next jump has to wait
   for a tenth of the fatigue before the jump, at least 1 + d minutes and at most 30. Fatigue runs down in real time.
   window.WCFatigue in a page, module.exports in Node. */
(function (root) {
  'use strict';
  var FAT_MAX = 300, WAIT_MAX = 30, FAT_MIN = 10;   // minutes

  // legs: [light years]; o: {mult: the ship's share of the distance that counts, fat, wait: minutes left at the start}
  // -> {steps: [{wait: minutes before this jump, fat: fatigue after it, next: the wait it causes}], wait: all the waiting up
  //     to the last jump, next, fat: what is left on arrival}. Every jump is taken as soon as it is allowed.
  function plan(legs, o) {
    var mult = o && o.mult > 0 ? +o.mult : 1, fat = Math.min(FAT_MAX, Math.max(0, +(o && o.fat) || 0));
    var next = Math.min(WAIT_MAX, Math.max(0, +(o && o.wait) || 0)), all = 0;
    var steps = (legs || []).map(function (ly) {
      var wait = next, k = 1 + Math.max(0, +ly || 0) * mult;
      all += wait;
      fat = Math.max(0, fat - wait);
      next = Math.min(WAIT_MAX, Math.max(k, fat / 10));
      fat = Math.min(FAT_MAX, Math.max(FAT_MIN, fat) * k);
      return { wait: wait, fat: fat, next: next };
    });
    return { steps: steps, wait: all, next: next, fat: fat };
  }
  // the longest wait that can be left after a jump at `at` (ms) that ended with fatigue until `end` (ms): the game's answer
  // has no timer of its own, and the wait is never more than a tenth of the fatigue the jump left
  function waitLeft(at, end, now) {
    if (!(at > 0) || !(end > at)) return 0;
    return Math.max(0, at + Math.min(WAIT_MAX, (end - at) / 600000) * 60000 - now) / 60000;
  }
  function hm(min) { var m = Math.ceil(min - 1e-6); return Math.floor(m / 60) + ':' + ('0' + m % 60).slice(-2); }

  var api = { plan: plan, waitLeft: waitLeft, hm: hm, FAT_MAX: FAT_MAX, WAIT_MAX: WAIT_MAX };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WCFatigue = api;
})(typeof window !== 'undefined' ? window : this);
