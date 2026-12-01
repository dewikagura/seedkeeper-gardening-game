// SEEDKEEPER data: the twelve crops, the four seasons, and the tuning
// numbers the rest of the game reads. Nothing here touches the DOM.
(function (global) {
  'use strict';

  // One garden year: four seasons, six days each. Winter day 6 ends in Frost.
  var SEASONS = [
    { id: 'spring', name: 'Spring', short: 'SPR', days: 6, sky: '#aee3f5', grass: '#7cc24a', soil: '#6b4a2b', accent: '#ff8fb3', leaf: '#4da337' },
    { id: 'summer', name: 'Summer', short: 'SUM', days: 6, sky: '#ffe08a', grass: '#5da83a', soil: '#7a5230', accent: '#ffcf3f', leaf: '#2f7d2a' },
    { id: 'autumn', name: 'Autumn', short: 'AUT', days: 6, sky: '#f7b267', grass: '#a8a03c', soil: '#6e4526', accent: '#ff7a3c', leaf: '#c96a1e' },
    { id: 'winter', name: 'Winter', short: 'WIN', days: 6, sky: '#cfd8ea', grass: '#8fae8b', soil: '#5d4030', accent: '#7fd4ff', leaf: '#3e7d5a' }
  ];

  var DAYS_PER_SEASON = 6;
  var TOTAL_DAYS = SEASONS.length * DAYS_PER_SEASON; // 24
  var BEDS = 4;
  var PLOTS_PER_BED = 6;
  var PLOT_COUNT = BEDS * PLOTS_PER_BED; // 24
  var CAN_CAPACITY = 12; // waterings a full can holds each day
  var START_COINS = 30;
  var START_SEEDS = 4; // free seeds of each spring crop to open with

  // Growth stages every crop walks through: 0 seed, 1 sprout, 2 growing, 3 mature.
  var STAGE_NAMES = ['Seed', 'Sprout', 'Growing', 'Mature'];
  var STAGE_COUNT = 4;

  // Twelve crops. days = watered days to reach maturity. cost = seed price,
  // value = harvest price in-season (out-of-season harvests pay half).
  // shape picks the mature drawing: round, pod, root, spike, berry, gourd.
  var CROPS = [
    { id: 'pea',     name: 'Pea Sprout',  season: 'spring', days: 3, cost: 4, value: 9,  color: '#58b368', dark: '#2f7d3a', shape: 'pod' },
    { id: 'radish',  name: 'Radish',      season: 'spring', days: 2, cost: 3, value: 7,  color: '#e84a6f', dark: '#a92c4b', shape: 'root' },
    { id: 'lettuce', name: 'Lettuce',     season: 'spring', days: 3, cost: 3, value: 8,  color: '#8fd14f', dark: '#5a9e2e', shape: 'leaf' },
    { id: 'tomato',  name: 'Tomato',      season: 'summer', days: 4, cost: 6, value: 15, color: '#e23b2e', dark: '#9e1f14', shape: 'round' },
    { id: 'corn',    name: 'Corn',        season: 'summer', days: 5, cost: 7, value: 18, color: '#f2c230', dark: '#b8860b', shape: 'spike' },
    { id: 'pepper',  name: 'Pepper',      season: 'summer', days: 4, cost: 5, value: 14, color: '#f28c1e', dark: '#b35c00', shape: 'pod' },
    { id: 'pumpkin', name: 'Pumpkin',     season: 'autumn', days: 5, cost: 8, value: 22, color: '#ef7d1a', dark: '#b35400', shape: 'gourd' },
    { id: 'carrot',  name: 'Carrot',      season: 'autumn', days: 3, cost: 4, value: 10, color: '#f08a1d', dark: '#b25a00', shape: 'root' },
    { id: 'beet',    name: 'Beet',        season: 'autumn', days: 4, cost: 5, value: 13, color: '#8e3b8f', dark: '#5c235d', shape: 'round' },
    { id: 'kale',    name: 'Frost Kale',  season: 'winter', days: 4, cost: 6, value: 16, color: '#3f9e6b', dark: '#256b45', shape: 'leaf' },
    { id: 'turnip',  name: 'Snow Turnip', season: 'winter', days: 3, cost: 4, value: 11, color: '#e8e4da', dark: '#9a948a', shape: 'root' },
    { id: 'iceberry',name: 'Ice Berry',   season: 'winter', days: 5, cost: 9, value: 26, color: '#6fc3ff', dark: '#2f7fc2', shape: 'berry' }
  ];

  var CROP_BY_ID = {};
  CROPS.forEach(function (c) { CROP_BY_ID[c.id] = c; });

  // Season index (0..3) and day-in-season (1..6) for an absolute day (1..24).
  function seasonOfDay(day) {
    var idx = Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
    return { season: SEASONS[idx], index: idx, dayInSeason: day - idx * DAYS_PER_SEASON };
  }

  function seasonIndexOf(cropId) {
    var crop = CROP_BY_ID[cropId];
    if (!crop) return -1;
    for (var i = 0; i < SEASONS.length; i++) {
      if (SEASONS[i].id === crop.season) return i;
    }
    return -1;
  }

  // A crop planted in its own season grows at full speed and pays full price.
  // Planted one season early or late it grows half as fast and pays half.
  function seasonFit(cropId, day) {
    var s = seasonOfDay(day);
    var diff = Math.abs(seasonIndexOf(cropId) - s.index);
    if (diff === 0) return { fit: 'in', growth: 1, pay: 1 };
    if (diff === 1) return { fit: 'near', growth: 0.5, pay: 0.5 };
    return { fit: 'off', growth: 0.25, pay: 0.5 };
  }

  // Combo: each same-crop harvest in a row adds 10%, capped at +100%.
  var MAX_COMBO = 10;
  function comboBonus(combo) {
    return 1 + Math.min(combo, MAX_COMBO) * 0.1;
  }

  // Deterministic tiny RNG so scripted screenshot states are stable.
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  global.SEEDKEEPER_DATA = {
    SEASONS: SEASONS,
    DAYS_PER_SEASON: DAYS_PER_SEASON,
    TOTAL_DAYS: TOTAL_DAYS,
    BEDS: BEDS,
    PLOTS_PER_BED: PLOTS_PER_BED,
    PLOT_COUNT: PLOT_COUNT,
    CAN_CAPACITY: CAN_CAPACITY,
    START_COINS: START_COINS,
    START_SEEDS: START_SEEDS,
    STAGE_NAMES: STAGE_NAMES,
    STAGE_COUNT: STAGE_COUNT,
    CROPS: CROPS,
    CROP_BY_ID: CROP_BY_ID,
    seasonOfDay: seasonOfDay,
    seasonIndexOf: seasonIndexOf,
    seasonFit: seasonFit,
    comboBonus: comboBonus,
    mulberry32: mulberry32
  };
})(typeof window !== 'undefined' ? window : globalThis);
