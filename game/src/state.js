// SEEDKEEPER state: one game object, the rules that change it, and the
// scripted garden layouts used for the ?shot= screenshots. No drawing here.
(function (global) {
  'use strict';

  var D = global.SEEDKEEPER_DATA;
  var Sound = global.SEEDKEEPER_SOUND;

  function emptyPlot() {
    return { crop: null, stage: 0, progress: 0, watered: 0, weed: false, pest: false, justPlanted: 0 };
  }

  function freshGame() {
    var plots = [];
    for (var i = 0; i < D.PLOT_COUNT; i++) plots.push(emptyPlot());
    var seeds = {};
    var harvest = {};
    D.CROPS.forEach(function (c) {
      seeds[c.id] = c.season === 'spring' ? D.START_SEEDS : 0;
      harvest[c.id] = 0;
    });
    return {
      screen: 'title', // title | play | end
      day: 1,
      coins: D.START_COINS,
      water: D.CAN_CAPACITY,
      plots: plots,
      seeds: seeds,
      harvest: harvest,
      selectedSeed: 'pea',
      tool: 'can', // can | harvest | clear
      comboCrop: null,
      combo: 0,
      bestCombo: 0,
      harvestedCount: 0,
      earned: 0,
      spent: 0,
      withered: 0,
      message: 'Welcome, Seedkeeper. Plant your first seeds.',
      messageAge: 0,
      dayLog: [],
      score: 0,
      finalStats: null,
      particles: [],
      floats: [],
      shake: 0,
      time: 0
    };
  }

  function seasonNow(g) {
    return D.seasonOfDay(g.day);
  }

  function setMessage(g, text) {
    g.message = text;
    g.messageAge = 0;
  }

  function burst(g, x, y, color, n) {
    for (var i = 0; i < (n || 10); i++) {
      var a = Math.random() * Math.PI * 2;
      var sp = 40 + Math.random() * 90;
      g.particles.push({
        x: x, y: y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
        life: 0.5 + Math.random() * 0.4, age: 0,
        color: color, size: 2 + Math.random() * 3
      });
    }
  }

  function floatText(g, x, y, text, color) {
    g.floats.push({ x: x, y: y, text: text, color: color || '#fff3c4', age: 0, life: 1.1 });
  }

  // --- Actions ------------------------------------------------------------

  function plantSeed(g, plotIndex, px, py) {
    var plot = g.plots[plotIndex];
    if (!plot) return false;
    if (plot.crop) { setMessage(g, 'That bed is already planted. Water it or harvest it.'); Sound.denied(); return false; }
    if (plot.weed || plot.pest) { setMessage(g, 'Clear the weed first — tap it with the trowel.'); Sound.denied(); return false; }
    var crop = D.CROP_BY_ID[g.selectedSeed];
    if (!crop) return false;
    if ((g.seeds[crop.id] || 0) <= 0) { setMessage(g, 'Out of ' + crop.name + ' seeds. Buy more from the seed shelf.'); Sound.denied(); return false; }
    g.seeds[crop.id]--;
    plot.crop = crop.id;
    plot.stage = 0;
    plot.progress = 0;
    plot.watered = 0;
    plot.justPlanted = 1;
    var fit = D.seasonFit(crop.id, g.day);
    setMessage(g, fit.fit === 'in'
      ? crop.name + ' planted — in season, it will grow fast.'
      : crop.name + ' planted out of season — it grows slowly and pays half.');
    if (px !== undefined) burst(g, px, py, '#8fd14f', 8);
    Sound.plant();
    return true;
  }

  function buySeed(g, cropId) {
    var crop = D.CROP_BY_ID[cropId];
    if (!crop) return false;
    if (g.coins < crop.cost) { setMessage(g, 'Not enough coins for ' + crop.name + ' seeds (' + crop.cost + 'c).'); Sound.denied(); return false; }
    g.coins -= crop.cost;
    g.spent += crop.cost;
    g.seeds[cropId] = (g.seeds[cropId] || 0) + 1;
    g.selectedSeed = cropId;
    setMessage(g, 'Bought 1 ' + crop.name + ' seed for ' + crop.cost + ' coins.');
    Sound.plant();
    return true;
  }

  function waterPlot(g, plotIndex, px, py) {
    var plot = g.plots[plotIndex];
    if (!plot) return false;
    if (!plot.crop) { setMessage(g, 'Nothing planted here yet. Pick a seed, then tap a bed.'); Sound.denied(); return false; }
    if (plot.stage >= D.STAGE_COUNT - 1) { setMessage(g, 'Fully grown — harvest it instead of watering it.'); Sound.denied(); return false; }
    if (g.water <= 0) { setMessage(g, 'The can is empty. It refills at dawn — plan your water.'); Sound.denied(); return false; }
    g.water--;
    plot.watered = Math.min(2, plot.watered + 1);
    if (px !== undefined) burst(g, px, py, '#6fc3ff', 12);
    Sound.water();
    return true;
  }

  function harvestPlot(g, plotIndex, px, py) {
    var plot = g.plots[plotIndex];
    if (!plot || !plot.crop) return false;
    if (plot.stage < D.STAGE_COUNT - 1) {
      setMessage(g, 'Not ripe yet — ' + D.STAGE_NAMES[plot.stage] + '. Water it and wait a day.');
      Sound.denied();
      return false;
    }
    var crop = D.CROP_BY_ID[plot.crop];
    var fit = D.seasonFit(crop.id, g.day);
    if (g.comboCrop === crop.id) {
      g.combo++;
    } else {
      g.comboCrop = crop.id;
      g.combo = 0;
    }
    if (g.combo > g.bestCombo) g.bestCombo = g.combo;
    var pay = Math.max(1, Math.round(crop.value * fit.pay * D.comboBonus(g.combo)));
    g.coins += pay;
    g.earned += pay;
    g.harvest[crop.id] = (g.harvest[crop.id] || 0) + 1;
    g.harvestedCount++;
    var label = '+' + pay + 'c' + (g.combo > 0 ? '  combo x' + (g.combo + 1) : '');
    if (px !== undefined) {
      burst(g, px, py, crop.color, 14);
      floatText(g, px, py - 10, label, '#ffe08a');
    }
    g.plots[plotIndex] = emptyPlot();
    setMessage(g, 'Harvested ' + crop.name + ' for ' + pay + ' coins' +
      (g.combo > 0 ? ' — combo x' + (g.combo + 1) + '!' : '.') +
      (fit.fit !== 'in' ? ' (out of season, half price)' : ''));
    Sound.harvest(g.combo);
    return true;
  }

  function clearPlot(g, plotIndex, px, py) {
    var plot = g.plots[plotIndex];
    if (!plot) return false;
    if (plot.weed) {
      plot.weed = false;
      setMessage(g, 'Weed pulled. The bed can breathe again.');
      if (px !== undefined) burst(g, px, py, '#7cc24a', 8);
      Sound.clear();
      return true;
    }
    if (plot.pest) {
      plot.pest = false;
      setMessage(g, 'Pest shooed away. The crop is safe.');
      if (px !== undefined) burst(g, px, py, '#ff8fb3', 8);
      Sound.clear();
      return true;
    }
    setMessage(g, 'Nothing to clear here.');
    Sound.denied();
    return false;
  }

  // --- Day cycle ----------------------------------------------------------

  function growStep(g) {
    var s = seasonNow(g);
    var log = [];
    g.plots.forEach(function (plot, i) {
      if (!plot.crop) return;
      if (plot.weed) { log.push('Bed ' + (i + 1) + ': weed choked the crop.'); return; }
      if (plot.pest) { plot.progress = Math.max(0, plot.progress - 0.5); log.push('Bed ' + (i + 1) + ': a pest nibbled the crop.'); return; }
      if (plot.watered <= 0) { log.push('Bed ' + (i + 1) + ': thirsty — no water, no growth.'); return; }
      if (plot.stage >= D.STAGE_COUNT - 1) return;
      var crop = D.CROP_BY_ID[plot.crop];
      var fit = D.seasonFit(crop.id, g.day);
      plot.progress += fit.growth;
      plot.watered = 0;
      if (plot.progress >= 1) {
        plot.progress = 0;
        plot.stage++;
        if (plot.stage >= D.STAGE_COUNT - 1) {
          plot.stage = D.STAGE_COUNT - 1;
          log.push(crop.name + ' is ripe in bed ' + (i + 1) + '!');
        }
      }
    });
    return log;
  }

  function spawnTrouble(g, rng) {
    var empties = [];
    g.plots.forEach(function (plot, i) {
      if (plot.crop && !plot.weed && !plot.pest) empties.push(i);
    });
    if (empties.length === 0) return;
    var count = g.day >= 8 ? 2 : 1;
    for (var k = 0; k < count; k++) {
      var pick = empties.splice(Math.floor(rng() * empties.length), 1)[0];
      if (pick === undefined) break;
      if (rng() < 0.55) g.plots[pick].weed = true;
      else g.plots[pick].pest = true;
    }
  }

  function witherOutOfSeason(g) {
    var s = seasonNow(g);
    var lost = 0;
    g.plots.forEach(function (plot) {
      if (!plot.crop) return;
      var crop = D.CROP_BY_ID[plot.crop];
      if (D.seasonIndexOf(crop.id) !== s.index && plot.stage < D.STAGE_COUNT - 1) {
        plot.crop = null; plot.stage = 0; plot.progress = 0; plot.watered = 0;
        lost++;
      }
    });
    return lost;
  }

  function endDay(g) {
    if (g.screen !== 'play') return;
    var log = growStep(g);
    var rng = D.mulberry32(g.day * 7919 + 13);
    var isFrost = g.day >= D.TOTAL_DAYS;
    if (!isFrost) {
      g.day++;
      g.water = D.CAN_CAPACITY;
      var s = seasonNow(g);
      if (s.dayInSeason === 1) {
        var lost = witherOutOfSeason(g);
        if (lost > 0) {
          g.withered += lost;
          log.push(lost + ' unripe crop' + (lost > 1 ? 's' : '') + ' withered in the new season.');
        }
        log.push(s.season.name + ' has arrived — new seeds are in season.');
      }
      spawnTrouble(g, rng);
      g.comboCrop = null;
      g.combo = 0;
      setMessage(g, log.length ? log[log.length - 1] : 'A quiet night. The garden rests.');
      g.dayLog = log;
      Sound.endDay();
    } else {
      finishGame(g);
    }
  }

  function finishGame(g) {
    g.screen = 'end';
    var seedValue = 0;
    D.CROPS.forEach(function (c) { seedValue += (g.seeds[c.id] || 0) * c.cost; });
    g.score = g.coins + g.harvestedCount * 5 + g.bestCombo * 10 + Math.floor(seedValue / 2);
    g.finalStats = {
      coins: g.coins,
      earned: g.earned,
      harvested: g.harvestedCount,
      bestCombo: g.bestCombo,
      withered: g.withered,
      seedValue: seedValue,
      score: g.score
    };
    Sound.frost();
  }

  function restart(g) {
    var fresh = freshGame();
    fresh.screen = 'play';
    return fresh;
  }

  // --- Scripted states for screenshots ------------------------------------
  // Deterministic gardens so each screenshot shows the required elements:
  // beds at several growth stages, the watering can in hand, seed + harvest
  // inventories, and the season calendar.

  function setPlot(g, bed, slot, cropId, stage, watered, weed, pest) {
    var i = bed * D.PLOTS_PER_BED + slot;
    var p = g.plots[i];
    p.crop = cropId;
    p.stage = stage;
    p.progress = stage === 2 ? 0.5 : 0;
    p.watered = watered || 0;
    p.weed = !!weed;
    p.pest = !!pest;
  }

  function shotSpring(g) {
    g.screen = 'play';
    g.day = 3; // Spring day 3
    g.coins = 47;
    g.water = 7;
    g.selectedSeed = 'radish';
    g.tool = 'can';
    g.seeds.pea = 3; g.seeds.radish = 5; g.seeds.lettuce = 2;
    g.harvest.radish = 2; g.harvest.lettuce = 1;
    g.harvestedCount = 3; g.earned = 24;
    setPlot(g, 0, 0, 'pea', 1, 1);
    setPlot(g, 0, 1, 'pea', 2, 1);
    setPlot(g, 0, 2, 'radish', 3, 1);
    setPlot(g, 0, 4, 'lettuce', 0, 0);
    setPlot(g, 1, 0, 'lettuce', 2, 1);
    setPlot(g, 1, 1, 'lettuce', 1, 0);
    setPlot(g, 1, 3, 'radish', 2, 1);
    setPlot(g, 1, 4, 'pea', 0, 0, true, false);
    setPlot(g, 2, 2, 'radish', 3, 1);
    setPlot(g, 2, 5, 'pea', 1, 0);
    setPlot(g, 3, 1, 'lettuce', 2, 1);
    setMessage(g, 'Spring Day 3 — water the sprouts, harvest the ripe radishes.');
  }

  function shotAutumn(g) {
    g.screen = 'play';
    g.day = 15; // Autumn day 3
    g.coins = 132;
    g.water = 5;
    g.selectedSeed = 'pumpkin';
    g.tool = 'can';
    g.comboCrop = 'carrot';
    g.combo = 2;
    g.bestCombo = 3;
    g.seeds.pumpkin = 2; g.seeds.carrot = 4; g.seeds.beet = 3; g.seeds.tomato = 1;
    g.harvest.pumpkin = 3; g.harvest.carrot = 6; g.harvest.beet = 2; g.harvest.tomato = 4;
    g.harvestedCount = 15; g.earned = 168;
    setPlot(g, 0, 0, 'pumpkin', 3, 1);
    setPlot(g, 0, 1, 'pumpkin', 2, 1);
    setPlot(g, 0, 2, 'carrot', 3, 1);
    setPlot(g, 0, 3, 'carrot', 2, 0);
    setPlot(g, 0, 4, 'beet', 1, 1);
    setPlot(g, 0, 5, 'beet', 3, 1);
    setPlot(g, 1, 0, 'carrot', 3, 1);
    setPlot(g, 1, 1, 'carrot', 0, 0);
    setPlot(g, 1, 2, 'pumpkin', 1, 1);
    setPlot(g, 1, 3, 'beet', 2, 1);
    setPlot(g, 1, 4, 'carrot', 3, 1, false, true);
    setPlot(g, 1, 5, 'pumpkin', 3, 1);
    setPlot(g, 2, 0, 'beet', 3, 1);
    setPlot(g, 2, 1, 'carrot', 2, 1);
    setPlot(g, 2, 2, 'pumpkin', 2, 0);
    setPlot(g, 2, 3, 'carrot', 1, 1);
    setPlot(g, 2, 4, 'beet', 0, 0, true, false);
    setPlot(g, 2, 5, 'pumpkin', 3, 1);
    setPlot(g, 3, 0, 'carrot', 3, 1);
    setPlot(g, 3, 1, 'beet', 2, 1);
    setPlot(g, 3, 2, 'pumpkin', 1, 0);
    setPlot(g, 3, 3, 'carrot', 3, 1);
    setPlot(g, 3, 4, 'beet', 3, 1);
    setPlot(g, 3, 5, 'pumpkin', 2, 1);
    setMessage(g, 'Autumn Day 3 — the beds are full. Harvest before the Frost!');
  }

  function shotEnd(g) {
    shotAutumn(g);
    g.day = D.TOTAL_DAYS;
    g.coins = 214;
    g.harvestedCount = 27;
    g.earned = 286;
    g.bestCombo = 4;
    g.withered = 2;
    finishGame(g);
  }

  function applyShot(g, name) {
    if (name === 'spring') shotSpring(g);
    else if (name === 'autumn') shotAutumn(g);
    else if (name === 'end') shotEnd(g);
    else g.screen = 'title';
  }

  global.SEEDKEEPER_STATE = {
    freshGame: freshGame,
    seasonNow: seasonNow,
    setMessage: setMessage,
    burst: burst,
    floatText: floatText,
    plantSeed: plantSeed,
    buySeed: buySeed,
    waterPlot: waterPlot,
    harvestPlot: harvestPlot,
    clearPlot: clearPlot,
    endDay: endDay,
    finishGame: finishGame,
    restart: restart,
    applyShot: applyShot,
    emptyPlot: emptyPlot
  };
})(typeof window !== 'undefined' ? window : globalThis);
