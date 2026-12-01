// SEEDKEEPER input: mouse clicks and keyboard, translated into game actions.
// Hit-testing reuses the renderer's layout so clicks land where things draw.
(function (global) {
  'use strict';

  var D = global.SEEDKEEPER_DATA;
  var S = global.SEEDKEEPER_STATE;
  var R = global.SEEDKEEPER_RENDER;
  var Sound = global.SEEDKEEPER_SOUND;

  function inside(rect, x, y) {
    return x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
  }

  function plotAt(x, y) {
    for (var bed = 0; bed < D.BEDS; bed++) {
      for (var slot = 0; slot < D.PLOTS_PER_BED; slot++) {
        if (inside(R.plotRect(bed, slot), x, y)) return bed * D.PLOTS_PER_BED + slot;
      }
    }
    return -1;
  }

  function seedRowAt(x, y) {
    for (var i = 0; i < D.CROPS.length; i++) {
      if (inside(R.seedRowRect(i), x, y)) return i;
    }
    return -1;
  }

  function toolAt(x, y) {
    var ids = ['can', 'harvest', 'clear'];
    for (var i = 0; i < ids.length; i++) {
      if (inside(R.toolButtonRect(ids[i]), x, y)) return ids[i];
    }
    return null;
  }

  // One click on the garden: the active tool decides what happens.
  // Clicking a ripe crop always harvests it, whatever the tool, so the most
  // common action never needs a tool switch first.
  function clickPlot(g, index, x, y) {
    var plot = g.plots[index];
    if (!plot) return;
    if (plot.weed || plot.pest) {
      S.clearPlot(g, index, x, y);
      return;
    }
    if (plot.crop && plot.stage >= D.STAGE_COUNT - 1) {
      S.harvestPlot(g, index, x, y);
      return;
    }
    if (g.tool === 'harvest') {
      if (plot.crop) S.harvestPlot(g, index, x, y);
      else { S.setMessage(g, 'Nothing to harvest here. Plant a seed first.'); Sound.denied(); }
      return;
    }
    if (g.tool === 'clear') {
      S.clearPlot(g, index, x, y);
      return;
    }
    // Watering can: water a planted bed, or plant the selected seed in an
    // empty one — one tool covers the whole plant/water loop.
    if (plot.crop) S.waterPlot(g, index, x, y);
    else S.plantSeed(g, index, x, y);
  }

  function click(g, x, y) {
    Sound.unlock();
    if (g.screen === 'title') {
      if (inside(R.startButtonRect(), x, y)) {
        g.screen = 'play';
        Sound.start();
        S.setMessage(g, 'Spring Day 1 — plant your seeds, then water them.');
      }
      return;
    }
    if (g.screen === 'end') {
      if (inside(R.restartButtonRect(), x, y)) {
        var fresh = S.restart(g);
        copyInto(g, fresh);
        Sound.start();
      }
      return;
    }
    // Play screen.
    var row = seedRowAt(x, y);
    if (row >= 0) {
      var crop = D.CROPS[row];
      if (g.selectedSeed === crop.id) {
        S.buySeed(g, crop.id);
      } else {
        g.selectedSeed = crop.id;
        Sound.select();
        S.setMessage(g, crop.name + ' selected — ' + crop.days + ' watered days to grow, sells for ' +
          crop.value + 'c in ' + D.SEASONS[D.seasonIndexOf(crop.id)].name + '. Click a bed to plant.');
      }
      return;
    }
    var tool = toolAt(x, y);
    if (tool) {
      g.tool = tool;
      S.setMessage(g, tool === 'can' ? 'Watering can in hand — tap a planted bed to water it.' :
        tool === 'harvest' ? 'Harvest basket ready — tap a ripe crop to pick it.' :
        'Trowel ready — tap a weed or pest to clear it.');
      return;
    }
    if (inside(R.endDayRect(), x, y)) {
      S.endDay(g);
      return;
    }
    if (inside(R.wellRect(), x, y)) {
      S.setMessage(g, 'The well is deep and cold. Your can refills itself at dawn.');
      Sound.denied();
      return;
    }
    var plot = plotAt(x, y);
    if (plot >= 0) clickPlot(g, plot, x, y);
  }

  // Replace the live game object's fields with a fresh game's (restart keeps
  // the same object identity so the loop never re-binds).
  function copyInto(g, fresh) {
    var keys = Object.keys(fresh);
    for (var i = 0; i < keys.length; i++) {
      g[keys[i]] = fresh[keys[i]];
    }
  }

  function key(g, code) {
    Sound.unlock();
    if (g.screen === 'title') {
      if (code === 'Enter' || code === 'Space') {
        g.screen = 'play';
        Sound.start();
        S.setMessage(g, 'Spring Day 1 — plant your seeds, then water them.');
      }
      return;
    }
    if (g.screen === 'end') {
      if (code === 'KeyR' || code === 'Enter' || code === 'Space') {
        var fresh = S.restart(g);
        copyInto(g, fresh);
        Sound.start();
      }
      return;
    }
    // Number keys 1-9 and 0 select seeds directly (10th, 11th, 12th).
    var seedKeys = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6',
      'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'];
    var ki = seedKeys.indexOf(code);
    if (ki >= 0 && ki < D.CROPS.length) {
      g.selectedSeed = D.CROPS[ki].id;
      S.setMessage(g, D.CROPS[ki].name + ' selected — click a bed to plant.');
      return;
    }
    if (code === 'KeyW') { g.tool = 'can'; S.setMessage(g, 'Watering can in hand.'); return; }
    if (code === 'KeyH') { g.tool = 'harvest'; S.setMessage(g, 'Harvest basket ready.'); return; }
    if (code === 'KeyC') { g.tool = 'clear'; S.setMessage(g, 'Trowel ready.'); return; }
    if (code === 'KeyM') {
      var on = Sound.toggle();
      S.setMessage(g, 'Sound ' + (on ? 'on.' : 'off.'));
      return;
    }
    if (code === 'Space') { S.endDay(g); return; }
    if (code === 'KeyR') {
      var fresh2 = S.restart(g);
      copyInto(g, fresh2);
      Sound.start();
    }
  }

  global.SEEDKEEPER_INPUT = {
    click: click,
    key: key,
    plotAt: plotAt,
    seedRowAt: seedRowAt,
    toolAt: toolAt
  };
})(typeof window !== 'undefined' ? window : globalThis);
