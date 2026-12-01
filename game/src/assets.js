// SEEDKEEPER assets: illustrated images, loaded once at boot.
// Every image is local (game/assets/) — the game plays fully offline.
// If an image fails to load, render.js falls back to the code-drawn art.
(function (global) {
  'use strict';

  var CROPS = ['pea', 'radish', 'lettuce', 'tomato', 'corn', 'pepper',
    'pumpkin', 'carrot', 'beet', 'kale', 'turnip', 'iceberry'];

  var FILES = {};
  CROPS.forEach(function (id) {
    for (var s = 0; s < 4; s++) {
      FILES['crop-' + id + '-' + s] = 'assets/crops/' + id + '-' + s + '.png';
    }
  });
  FILES.farmer = 'assets/farmer.png';
  FILES.can = 'assets/can.png';
  FILES.weed = 'assets/weed.png';
  FILES.pest = 'assets/pest.png';
  FILES.basket = 'assets/basket.png';
  FILES.trowel = 'assets/trowel.png';
  FILES.soil = 'assets/soil.jpg';
  FILES['bg-title'] = 'assets/bg-title.jpg';
  FILES['bg-garden'] = 'assets/bg-garden.jpg';
  FILES['bg-frost'] = 'assets/bg-frost.jpg';

  var images = {};
  var readyPromise = null;

  function load() {
    if (readyPromise) return readyPromise;
    var keys = Object.keys(FILES);
    var pending = keys.length;
    readyPromise = new Promise(function (resolve) {
      if (pending === 0) { resolve(); return; }
      keys.forEach(function (key) {
        var im = new Image();
        var done = function () {
          images[key] = (im.complete && im.naturalWidth > 0) ? im : null;
          if (--pending === 0) resolve();
        };
        im.onload = done;
        im.onerror = done;
        im.src = FILES[key];
      });
    });
    return readyPromise;
  }

  function get(key) { return images[key] || null; }

  global.SEEDKEEPER_ASSETS = { load: load, get: get, files: FILES };
})(typeof window !== 'undefined' ? window : globalThis);
