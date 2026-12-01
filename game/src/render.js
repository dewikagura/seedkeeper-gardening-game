// SEEDKEEPER render: every pixel the game draws, on one 1280x720 canvas.
// Layout is fixed so screenshots are identical every run: top HUD bar, seed
// shelf on the left, four beds in the middle, season calendar + tools right,
// message bar along the bottom.
(function (global) {
  'use strict';

  var D = global.SEEDKEEPER_DATA;
  var S = global.SEEDKEEPER_STATE;
  var A = global.SEEDKEEPER_ASSETS;

  var W = 1280;
  var H = 720;

  // Illustrated assets (null until loaded, or when a file is missing —
  // every image branch below falls back to the code-drawn art).
  function img(key) { return A ? A.get(key) : null; }

  // Draw an image bottom-centred on (cx, bottomY) at height h, aspect kept.
  function drawImgBottom(ctx, im, cx, bottomY, h) {
    var w = h * im.naturalWidth / im.naturalHeight;
    ctx.drawImage(im, cx - w / 2, bottomY - h, w, h);
  }

  // Draw an image stretched into a rect.
  function drawImgRect(ctx, im, x, y, w, h) {
    ctx.drawImage(im, x, y, w, h);
  }

  // --- Layout -------------------------------------------------------------
  var L = {
    topBar: { x: 0, y: 0, w: 1280, h: 64 },
    seedPanel: { x: 0, y: 64, w: 200, h: 592 },
    garden: { x: 208, y: 72, w: 864, h: 576 },
    rightPanel: { x: 1080, y: 64, w: 200, h: 592 },
    bottomBar: { x: 0, y: 656, w: 1280, h: 64 }
  };

  function plotRect(bed, slot) {
    var bedH = 132;
    var bedGap = 14;
    var plotW = 122;
    var plotH = 112;
    var plotGap = 8;
    var x = L.garden.x + 76 + slot * (plotW + plotGap);
    var y = L.garden.y + 8 + bed * (bedH + bedGap) + (bedH - plotH) / 2;
    return { x: x, y: y, w: plotW, h: plotH };
  }

  function seedRowRect(i) {
    return { x: L.seedPanel.x + 8, y: L.seedPanel.y + 34 + i * 36, w: 184, h: 33 };
  }

  function harvestChipRect(i) {
    var cols = 4;
    var cw = 44;
    var ch = 26;
    var x = L.seedPanel.x + 8 + (i % cols) * (cw + 2);
    var y = L.seedPanel.y + 500 + Math.floor(i / cols) * (ch + 2);
    return { x: x, y: y, w: cw, h: ch };
  }

  function toolButtonRect(tool) {
    var order = ['can', 'harvest', 'clear'];
    var i = order.indexOf(tool);
    return { x: L.rightPanel.x + 10, y: L.rightPanel.y + 292 + i * 44, w: 180, h: 38 };
  }

  function endDayRect() {
    return { x: L.rightPanel.x + 10, y: L.rightPanel.y + 520, w: 180, h: 44 };
  }

  function wellRect() {
    return { x: L.rightPanel.x + 10, y: L.rightPanel.y + 252, w: 180, h: 36 };
  }

  function startButtonRect() {
    return { x: W / 2 - 150, y: 520, w: 300, h: 64 };
  }

  function restartButtonRect() {
    return { x: W / 2 - 150, y: 556, w: 300, h: 56 };
  }

  // --- Small drawing helpers ----------------------------------------------
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function circle(ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function ellipse(ctx, x, y, rx, ry) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function text(ctx, str, x, y, size, color, align, weight) {
    ctx.fillStyle = color;
    ctx.font = (weight || 'bold') + ' ' + size + 'px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  // A leaf: two quadratic curves meeting at a tip.
  function leaf(ctx, x, y, len, ang, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.5, -len * 0.28, len, 0);
    ctx.quadraticCurveTo(len * 0.5, len * 0.28, 0, 0);
    ctx.fill();
    ctx.restore();
  }

  // The watering can, drawn at (x, y) pointing right, scale s.
  // Illustrated can when loaded (cropped from the farmer art, so it is the
  // same can the gardener holds); code-drawn can as fallback.
  function drawCan(ctx, x, y, s, tilt) {
    var can = img('can');
    if (can) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tilt || 0);
      var w = 66 * s;
      var h = w * can.naturalHeight / can.naturalWidth;
      ctx.drawImage(can, -w * 0.35, -h * 0.62, w, h);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt || 0);
    ctx.scale(s, s);
    // Handle (behind the body).
    ctx.strokeStyle = '#2f5f94';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(-19, -2, 10, -Math.PI * 0.75, Math.PI * 0.75);
    ctx.stroke();
    // Body.
    ctx.fillStyle = '#3f7fc2';
    rr(ctx, -16, -12, 30, 26, 7);
    ctx.fill();
    ctx.fillStyle = '#5ea3dd';
    rr(ctx, -13, -9, 24, 8, 4);
    ctx.fill();
    ctx.fillStyle = '#2f5f94';
    rr(ctx, -16, -12, 30, 5, 3);
    ctx.fill();
    // Domed lid + knob.
    ctx.fillStyle = '#2f5f94';
    ctx.beginPath();
    ctx.arc(-1, -12, 7, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#ffd94d';
    circle(ctx, -1, -19, 3);
    // Spout, angled down to the rose head.
    ctx.fillStyle = '#3f7fc2';
    ctx.beginPath();
    ctx.moveTo(13, -8);
    ctx.lineTo(30, -18);
    ctx.lineTo(33, -10);
    ctx.lineTo(16, 2);
    ctx.closePath();
    ctx.fill();
    // Rose head with holes.
    ctx.fillStyle = '#2f5f94';
    circle(ctx, 33, -14, 5.5);
    ctx.fillStyle = '#9fd0f2';
    circle(ctx, 31, -16, 1.2);
    circle(ctx, 35, -15, 1.2);
    circle(ctx, 33, -11, 1.2);
    ctx.restore();
  }

  // A droplet, for watered soil and the can gauge.
  function droplet(ctx, x, y, s, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = color || '#6fc3ff';
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.quadraticCurveTo(6, 2, 0, 7);
    ctx.quadraticCurveTo(-6, 2, 0, -8);
    ctx.fill();
    ctx.restore();
  }

  // Soft ground shadow under a plant or the gardener.
  function shadow(ctx, x, y, rx, ry) {
    ctx.fillStyle = 'rgba(0,0,0,0.20)';
    ellipse(ctx, x, y, rx, ry || rx * 0.28);
  }

  // Deterministic speckles (soil texture, stones): same every run.
  function speckle(ctx, x, y, w, h, seed, n, colors) {
    var rng = D.mulberry32(seed);
    for (var i = 0; i < n; i++) {
      ctx.fillStyle = colors[Math.floor(rng() * colors.length)];
      circle(ctx, x + 4 + rng() * (w - 8), y + 4 + rng() * (h - 8), 1 + rng() * 2.2);
    }
  }

  // A little grass tuft: three blades.
  function tuft(ctx, x, y, color, s) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x - 3 * s, y - 7 * s, x - 5 * s, y - 11 * s);
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x, y - 8 * s, x, y - 13 * s);
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 3 * s, y - 7 * s, x + 5 * s, y - 11 * s);
    ctx.stroke();
  }

  // A tiny wildflower: stem + 5 petals.
  function flowerDot(ctx, x, y, petal, s) {
    ctx.strokeStyle = '#3e7d2a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 8 * s);
    ctx.stroke();
    ctx.fillStyle = petal;
    for (var i = 0; i < 5; i++) {
      var a = (i / 5) * Math.PI * 2;
      circle(ctx, x + Math.cos(a) * 3.4 * s, y - 8 * s + Math.sin(a) * 3.4 * s, 2.4 * s);
    }
    ctx.fillStyle = '#ffd94d';
    circle(ctx, x, y - 8 * s, 2 * s);
  }

  // Miniature of a mature crop (seed-shelf + harvest-chip icons): the real
  // illustrated mature sprite, shrunk — so the icon IS the plant, not a
  // coloured dot. Falls back to the code-drawn mature plant.
  function drawMiniCrop(ctx, crop, x, baseY, s) {
    var im = img('crop-' + crop.id + '-3');
    if (im) {
      drawImgBottom(ctx, im, x, baseY, 60 * s);
      return;
    }
    ctx.save();
    ctx.translate(x, baseY);
    ctx.scale(s, s);
    drawMature(ctx, crop, 0, 0);
    ctx.restore();
  }

  // --- Plants ---------------------------------------------------------------
  // Every crop is recognisable at every stage: seed dots, a sprout, a growing
  // plant, then the mature crop drawn by its shape. pop (0..1) squash-stretches
  // a plant that was just planted or just grew.
  function drawPlant(ctx, crop, stage, cx, baseY, pop, watered) {
    var squash = 1;
    var stretch = 1;
    if (pop > 0) {
      var k = Math.sin(pop * Math.PI);
      squash = 1 + 0.25 * k;
      stretch = 1 - 0.18 * k;
    }
    // Illustrated sprite when loaded: one image per crop per stage, drawn
    // bottom-anchored on the plot. Mature plants are BIG: they fill ~2/3 of
    // the plot, fruit first. The pop squash-stretch still applies.
    var sprite = img('crop-' + crop.id + '-' + stage);
    if (sprite) {
      var heights = [30, 46, 64, 78];
      ctx.save();
      ctx.translate(cx, baseY);
      ctx.scale(squash, stretch);
      var h = heights[stage];
      var w = h * sprite.naturalWidth / sprite.naturalHeight;
      ctx.drawImage(sprite, -w / 2, -h, w, h);
      ctx.restore();
      if (watered > 0) {
        droplet(ctx, cx + 34, baseY - 8, 0.9);
        droplet(ctx, cx + 44, baseY - 2, 0.7);
      }
      return;
    }
    // Mature plants are BIG: they fill ~2/3 of the plot, fruit first.
    if (stage === 3) { squash *= 1.28; stretch *= 1.28; }
    ctx.save();
    ctx.translate(cx, baseY);
    ctx.scale(squash, stretch);
    if (stage === 0) {
      // Seed: a little soil mound with three seeds on top.
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ellipse(ctx, 0, 0, 12, 3.5);
      ctx.fillStyle = crop.dark;
      circle(ctx, -6, -4, 4);
      circle(ctx, 5, -3, 4);
      circle(ctx, 0, -8, 3.5);
      ctx.fillStyle = '#d9c49a';
      circle(ctx, -6, -5, 1.4);
      circle(ctx, 5, -4, 1.4);
    } else if (stage === 1) {
      ctx.strokeStyle = '#3e7d2a';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(2, -12, 0, -20);
      ctx.stroke();
      leaf(ctx, 0, -15, 16, -2.4, '#58b368');
      leaf(ctx, 0, -15, 16, -0.7, '#6fc46f');
      leaf(ctx, 0, -10, 12, -1.5, '#4da337');
    } else if (stage === 2) {
      ctx.strokeStyle = '#2f7d2a';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(3, -22, 0, -38);
      ctx.stroke();
      leaf(ctx, 0, -20, 21, -2.5, '#4da337');
      leaf(ctx, 0, -26, 21, -0.6, '#5cb85c');
      leaf(ctx, 0, -32, 18, -1.9, '#6fc46f');
      leaf(ctx, 0, -12, 19, -1.2, '#3e8f3e');
      leaf(ctx, 0, -30, 16, -1.4, '#58b368');
    } else {
      drawMature(ctx, crop, 0, 0);
    }
    ctx.restore();
    if (watered > 0) {
      droplet(ctx, cx + 34, baseY - 8, 0.9);
      droplet(ctx, cx + 44, baseY - 2, 0.7);
    }
  }

  function drawMature(ctx, crop, cx, baseY) {
    var c = crop.color;
    var d = crop.dark;
    ctx.save();
    ctx.translate(cx, baseY);
    if (crop.shape === 'round' || crop.shape === 'gourd') {
      ctx.strokeStyle = '#2f7d2a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(4, -22, 0, -36);
      ctx.stroke();
      leaf(ctx, 0, -22, 18, -2.4, '#4da337');
      leaf(ctx, 0, -26, 18, -0.7, '#5cb85c');
      ctx.fillStyle = d;
      var r = crop.shape === 'gourd' ? 20 : 15;
      circle(ctx, -7, -34, r * 0.75);
      circle(ctx, 7, -34, r * 0.75);
      ctx.fillStyle = c;
      circle(ctx, 0, -36, r);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      circle(ctx, -6, -42, 4);
      if (crop.shape === 'gourd') {
        ctx.strokeStyle = d;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -52);
        ctx.quadraticCurveTo(6, -46, 4, -38);
        ctx.stroke();
      }
    } else if (crop.shape === 'pod') {
      ctx.strokeStyle = '#2f7d2a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -34);
      ctx.stroke();
      leaf(ctx, 0, -14, 16, -2.5, '#4da337');
      leaf(ctx, 0, -18, 16, -0.6, '#5cb85c');
      ctx.fillStyle = c;
      rr(ctx, -12, -46, 9, 26, 4);
      ctx.fill();
      rr(ctx, 3, -44, 9, 24, 4);
      ctx.fill();
      ctx.fillStyle = d;
      circle(ctx, -7, -40, 2.5);
      circle(ctx, -7, -32, 2.5);
      circle(ctx, 8, -38, 2.5);
      circle(ctx, 8, -30, 2.5);
    } else if (crop.shape === 'root') {
      leaf(ctx, 0, -14, 18, -2.6, '#4da337');
      leaf(ctx, 0, -14, 18, -1.9, '#5cb85c');
      leaf(ctx, 0, -14, 18, -0.5, '#6fc46f');
      leaf(ctx, 0, -14, 18, -1.2, '#3e8f3e');
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(-9, -14);
      ctx.quadraticCurveTo(-12, 2, 0, 8);
      ctx.quadraticCurveTo(12, 2, 9, -14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = d;
      ctx.beginPath();
      ctx.moveTo(-4, 4);
      ctx.lineTo(0, 12);
      ctx.lineTo(4, 4);
      ctx.closePath();
      ctx.fill();
    } else if (crop.shape === 'spike') {
      ctx.strokeStyle = '#2f7d2a';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -40);
      ctx.stroke();
      leaf(ctx, 0, -12, 20, -2.5, '#4da337');
      leaf(ctx, 0, -16, 20, -0.6, '#5cb85c');
      ctx.fillStyle = c;
      ellipse(ctx, 0, -46, 8, 16);
      ctx.fillStyle = d;
      for (var i = 0; i < 4; i++) {
        ctx.fillRect(-5, -56 + i * 6, 10, 1.5);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.fillRect(-5, -58, 3, 22);
    } else if (crop.shape === 'berry') {
      ctx.strokeStyle = '#2f7d2a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(6, -18, 0, -30);
      ctx.stroke();
      leaf(ctx, 0, -18, 16, -2.4, '#3e7d5a');
      leaf(ctx, 0, -22, 16, -0.7, '#4da337');
      ctx.fillStyle = c;
      circle(ctx, -9, -34, 7);
      circle(ctx, 8, -36, 7);
      circle(ctx, 0, -28, 7);
      ctx.fillStyle = '#ffffff';
      circle(ctx, -11, -36, 2);
      circle(ctx, 6, -38, 2);
      circle(ctx, -2, -30, 2);
    } else { // leaf
      ctx.strokeStyle = '#2f7d2a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -16);
      ctx.stroke();
      ctx.fillStyle = c;
      ellipse(ctx, -11, -26, 10, 15);
      ellipse(ctx, 11, -26, 10, 15);
      ellipse(ctx, 0, -34, 12, 17);
      ctx.fillStyle = d;
      ctx.beginPath();
      ctx.moveTo(0, -48);
      ctx.lineTo(0, -18);
      ctx.stroke();
    }
    ctx.restore();
  }

  // --- Panels ---------------------------------------------------------------

  function drawTopBar(ctx, g) {
    var s = S.seasonNow(g);
    ctx.fillStyle = '#223d1e';
    ctx.fillRect(L.topBar.x, L.topBar.y, L.topBar.w, L.topBar.h);
    ctx.fillStyle = s.season.accent;
    ctx.fillRect(0, 60, 1280, 4);
    text(ctx, 'SEEDKEEPER', 16, 32, 30, '#ffe08a', 'left', '900');
    text(ctx, '12 Crops. 4 Seasons. 1 Frost.', 272, 34, 13, '#cfe8b8');
    // Coins
    ctx.fillStyle = '#3a2c12';
    rr(ctx, 560, 12, 150, 40, 10);
    ctx.fill();
    circle(ctx, 584, 32, 11);
    ctx.fillStyle = '#ffd94d';
    circle(ctx, 584, 32, 11);
    text(ctx, 'c', 584, 33, 15, '#7a5230', 'center', '900');
    text(ctx, g.coins + ' coins', 602, 33, 19, '#ffe08a');
    // Day + season
    ctx.fillStyle = '#3a2c12';
    rr(ctx, 722, 12, 210, 40, 10);
    ctx.fill();
    text(ctx, s.season.name + '  Day ' + s.dayInSeason + ' / 6', 742, 26, 16, '#ffffff');
    text(ctx, 'Year day ' + g.day + ' of 24  •  Frost in ' + (D.TOTAL_DAYS - g.day) + ' days', 742, 43, 11, '#cfe8b8');
    // Water gauge
    ctx.fillStyle = '#3a2c12';
    rr(ctx, 944, 12, 180, 40, 10);
    ctx.fill();
    droplet(ctx, 966, 32, 1.1);
    var frac = g.water / D.CAN_CAPACITY;
    ctx.fillStyle = '#17324a';
    rr(ctx, 980, 22, 120, 20, 6);
    ctx.fill();
    ctx.fillStyle = frac > 0.25 ? '#4da3e8' : '#e85d4d';
    if (frac > 0) { rr(ctx, 980, 22, Math.max(12, 120 * frac), 20, 6); ctx.fill(); }
    text(ctx, g.water + '/' + D.CAN_CAPACITY, 1040, 33, 14, '#ffffff', 'center');
    // Score
    text(ctx, 'SCORE', 1140, 24, 11, '#9dc08a', 'center');
    text(ctx, String(g.coins + g.harvestedCount * 5), 1140, 44, 20, '#ffffff', 'center', '900');
  }

  function drawSeedPanel(ctx, g) {
    // Warm wood, like Pierre's seed shop (not flat dark green): the shelf is
    // the game's shop, so it reads as wooden shelves. Layout unchanged.
    ctx.fillStyle = '#4a3421';
    ctx.fillRect(L.seedPanel.x, L.seedPanel.y, L.seedPanel.w, L.seedPanel.h);
    ctx.fillStyle = '#332416';
    ctx.fillRect(L.seedPanel.x, L.seedPanel.y, L.seedPanel.w, 28);
    text(ctx, 'SEED SHELF — click to buy', L.seedPanel.x + 10, L.seedPanel.y + 15, 11, '#ffe08a');
    var currentSeason = S.seasonNow(g).index;
    D.CROPS.forEach(function (crop, i) {
      var r = seedRowRect(i);
      var inSeason = D.seasonIndexOf(crop.id) === currentSeason;
      var selected = g.selectedSeed === crop.id;
      ctx.fillStyle = selected ? '#8a6a2f' : (i % 2 ? '#5d452a' : '#54402a');
      rr(ctx, r.x, r.y, r.w, r.h, 6);
      ctx.fill();
      if (selected) {
        ctx.strokeStyle = '#ffe08a';
        ctx.lineWidth = 2;
        rr(ctx, r.x, r.y, r.w, r.h, 6);
        ctx.stroke();
      }
      ctx.fillStyle = crop.color;
      drawMiniCrop(ctx, crop, r.x + 15, r.y + 28, 0.42);
      text(ctx, crop.name, r.x + 30, r.y + 11, 13, '#ffffff');
      text(ctx, D.SEASONS[D.seasonIndexOf(crop.id)].short + (inSeason ? ' ★' : '') + '  ' + crop.days + 'd  ' + crop.value + 'c', r.x + 30, r.y + 25, 10, inSeason ? '#ffe08a' : '#d8c49a');
      text(ctx, 'x' + (g.seeds[crop.id] || 0), r.x + r.w - 8, r.y + 11, 13, '#ffffff', 'right', '900');
      text(ctx, crop.cost + 'c', r.x + r.w - 8, r.y + 25, 10, '#ffd94d', 'right');
    });
    // Harvest inventory
    ctx.fillStyle = '#332416';
    ctx.fillRect(L.seedPanel.x, L.seedPanel.y + 470, L.seedPanel.w, 24);
    text(ctx, 'HARVEST BASKET — ' + g.harvestedCount + ' picked', L.seedPanel.x + 10, L.seedPanel.y + 483, 11, '#ffe08a');
    D.CROPS.forEach(function (crop, i) {
      var r = harvestChipRect(i);
      ctx.fillStyle = '#5d452a';
      rr(ctx, r.x, r.y, r.w, r.h, 5);
      ctx.fill();
      drawMiniCrop(ctx, crop, r.x + 10, r.y + 23, 0.3);
      text(ctx, 'x' + (g.harvest[crop.id] || 0), r.x + 20, r.y + 14, 12, '#ffffff');
    });
  }

  function drawCalendar(ctx, g) {
    var x0 = L.rightPanel.x + 10;
    var y0 = L.rightPanel.y + 10;
    ctx.fillStyle = '#1d3319';
    rr(ctx, x0, y0, 180, 24, 6);
    ctx.fill();
    text(ctx, 'SEASON CALENDAR', x0 + 90, y0 + 13, 11, '#ffe08a', 'center');
    var cell = 22;
    D.SEASONS.forEach(function (season, si) {
      var y = y0 + 30 + si * (cell + 6);
      text(ctx, season.short, x0, y + cell / 2, 11, season.accent, 'left', '900');
      for (var d = 0; d < D.DAYS_PER_SEASON; d++) {
        var day = si * D.DAYS_PER_SEASON + d + 1;
        var cx = x0 + 34 + d * (cell + 1);
        var isCurrent = day === g.day;
        var isPast = day < g.day;
        ctx.fillStyle = isCurrent ? season.accent : (isPast ? '#3a4a2e' : '#2a4a24');
        rr(ctx, cx, y, cell, cell, 5);
        ctx.fill();
        if (isCurrent) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          rr(ctx, cx, y, cell, cell, 5);
          ctx.stroke();
        }
        text(ctx, String(d + 1), cx + cell / 2, y + cell / 2 + 1, 11, isPast ? '#7a8a6a' : '#ffffff', 'center', '900');
      }
    });
    var fy = y0 + 30 + 4 * (cell + 6) + 4;
    text(ctx, 'Frost falls after Winter Day 6.', x0, fy, 11, '#7fd4ff');
    text(ctx, 'Unripe crops wither at each', x0, fy + 15, 11, '#a9c69a');
    text(ctx, 'season change. Harvest in time!', x0, fy + 30, 11, '#a9c69a');
  }

  function drawRightPanel(ctx, g) {
    ctx.fillStyle = '#2a4a24';
    ctx.fillRect(L.rightPanel.x, L.rightPanel.y, L.rightPanel.w, L.rightPanel.h);
    drawCalendar(ctx, g);
    // Well
    var wr = wellRect();
    ctx.fillStyle = '#3a2c12';
    rr(ctx, wr.x, wr.y, wr.w, wr.h, 8);
    ctx.fill();
    text(ctx, 'WELL — can refills at dawn', wr.x + 90, wr.y + 18, 12, '#9fd4ff', 'center');
    // Tools
    var tools = [
      { id: 'can', label: 'Watering Can  [W]', sub: 'water a planted bed' },
      { id: 'harvest', label: 'Harvest Basket  [H]', sub: 'pick ripe crops' },
      { id: 'clear', label: 'Trowel  [C]', sub: 'pull weeds, shoo pests' }
    ];
    tools.forEach(function (t) {
      var r = toolButtonRect(t.id);
      var active = g.tool === t.id;
      ctx.fillStyle = active ? '#4a6b2a' : '#33582b';
      rr(ctx, r.x, r.y, r.w, r.h, 8);
      ctx.fill();
      if (active) {
        ctx.strokeStyle = '#ffe08a';
        ctx.lineWidth = 2;
        rr(ctx, r.x, r.y, r.w, r.h, 8);
        ctx.stroke();
      }
      if (t.id === 'can') drawCan(ctx, r.x + 22, r.y + 19, 0.8, -0.15);
      else if (t.id === 'harvest') {
        var basket = img('basket');
        if (basket) {
          var bw = 36;
          var bh = bw * basket.naturalHeight / basket.naturalWidth;
          ctx.drawImage(basket, r.x + 6, r.y + 19 - bh / 2, bw, bh);
        } else {
          ctx.fillStyle = '#c98a3a';
          ctx.beginPath();
          ctx.moveTo(r.x + 12, r.y + 21);
          ctx.lineTo(r.x + 32, r.y + 21);
          ctx.lineTo(r.x + 29, r.y + 33);
          ctx.lineTo(r.x + 15, r.y + 33);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#e23b2e';
          circle(ctx, r.x + 19, r.y + 15, 4);
          circle(ctx, r.x + 26, r.y + 14, 4);
        }
      } else {
        var trowel = img('trowel');
        if (trowel) {
          var tw = 34;
          var th = tw * trowel.naturalHeight / trowel.naturalWidth;
          ctx.drawImage(trowel, r.x + 6, r.y + 19 - th / 2, tw, th);
        } else {
          ctx.strokeStyle = '#c9c9c9';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(r.x + 14, r.y + 29);
          ctx.lineTo(r.x + 30, r.y + 11);
          ctx.stroke();
          ctx.fillStyle = '#8a8a8a';
          ctx.beginPath();
          ctx.moveTo(r.x + 26, r.y + 9);
          ctx.lineTo(r.x + 32, r.y + 15);
          ctx.lineTo(r.x + 28, r.y + 21);
          ctx.lineTo(r.x + 22, r.y + 15);
          ctx.closePath();
          ctx.fill();
        }
      }
      text(ctx, t.label, r.x + 42, r.y + 13, 13, '#ffffff');
      text(ctx, t.sub, r.x + 42, r.y + 28, 10, '#a9c69a');
    });
    // Combo meter
    var cy = L.rightPanel.y + 498;
    text(ctx, 'COMBO', L.rightPanel.x + 10, cy - 14, 11, '#ffe08a');
    text(ctx, g.combo > 0 ? 'x' + (g.combo + 1) + '  ' + (D.CROP_BY_ID[g.comboCrop] || {}).name : 'harvest the same crop in a row', L.rightPanel.x + 10, cy + 2, 11, '#ffffff');
    // End day
    var er = endDayRect();
    ctx.fillStyle = '#7a5230';
    rr(ctx, er.x, er.y, er.w, er.h, 8);
    ctx.fill();
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 2;
    rr(ctx, er.x, er.y, er.w, er.h, 8);
    ctx.stroke();
    text(ctx, 'END DAY  [Space]', er.x + 90, er.y + 22, 16, '#ffe08a', 'center', '900');
  }

  function drawGarden(ctx, g) {
    var s = S.seasonNow(g);
    var bgImg = img('bg-garden');
    if (bgImg) {
      // Illustrated grass, one image for all seasons: the season reads from
      // a tint wash over it (per-season variation from one base, like the
      // four-season plant generator reference).
      drawImgRect(ctx, bgImg, L.garden.x, L.garden.y, L.garden.w, L.garden.h);
      var tints = {
        spring: 'rgba(109,179,63,0.10)',
        summer: 'rgba(255,220,90,0.08)',
        autumn: 'rgba(200,110,30,0.22)',
        winter: 'rgba(190,210,235,0.32)'
      };
      ctx.fillStyle = tints[s.season.id] || 'rgba(0,0,0,0)';
      ctx.fillRect(L.garden.x, L.garden.y, L.garden.w, L.garden.h);
    } else {
      // Grass, with deterministic tufts, wildflowers and stones in the
      // margins — never flat green.
      ctx.fillStyle = s.season.grass;
      ctx.fillRect(L.garden.x, L.garden.y, L.garden.w, L.garden.h);
      var rng = D.mulberry32(42);
      var tuftCols = ['#4da337', '#5cb85c', '#3e8f3e'];
      for (var t = 0; t < 12; t++) {
        var tx = L.garden.x + 12 + rng() * 44;
        var ty = L.garden.y + 90 + rng() * (L.garden.h - 130);
        tuft(ctx, tx, ty, tuftCols[Math.floor(rng() * 3)], 0.9 + rng() * 0.5);
      }
      for (var fl = 0; fl < 6; fl++) {
        var fx = L.garden.x + 16 + rng() * 40;
        var fy = L.garden.y + 60 + rng() * (L.garden.h - 110);
        flowerDot(ctx, fx, fy, ['#ff8fb3', '#ffd94d', '#ffffff'][Math.floor(rng() * 3)], 0.8);
      }
      // Decorative dots along the bottom edge (flowers, or snow in winter).
      for (var d = 0; d < 14; d++) {
        var dx = L.garden.x + 20 + rng() * (L.garden.w - 40);
        var dy = L.garden.y + L.garden.h - 14 + rng() * 8;
        ctx.fillStyle = s.season.id === 'winter' ? '#ffffff' : s.season.accent;
        circle(ctx, dx, dy, 2.5);
      }
    }
    // Beds, each framed with wooden planks like a fenced garden bed.
    for (var bed = 0; bed < D.BEDS; bed++) {
      var bedY = L.garden.y + 8 + bed * (132 + 14);
      var bedX = L.garden.x + 68;
      var bedW = L.garden.w - 72;
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      rr(ctx, bedX, bedY + 4, bedW, 132, 10);
      ctx.fill();
      ctx.fillStyle = s.season.soil;
      rr(ctx, bedX, bedY, bedW, 132, 10);
      ctx.fill();
      speckle(ctx, bedX, bedY, bedW, 132, bed * 31 + 5, 22,
        ['rgba(0,0,0,0.20)', 'rgba(255,220,170,0.08)']);
      // Wooden frame: top and bottom planks + corner posts.
      ctx.fillStyle = '#8a6238';
      ctx.fillRect(bedX - 4, bedY - 5, bedW + 8, 6);
      ctx.fillRect(bedX - 4, bedY + 131, bedW + 8, 6);
      ctx.fillStyle = '#6e4a26';
      ctx.fillRect(bedX - 4, bedY - 5, bedW + 8, 2);
      ctx.fillRect(bedX - 4, bedY + 131, bedW + 8, 2);
      ctx.fillStyle = '#7a5230';
      ctx.fillRect(bedX - 6, bedY - 6, 8, 10);
      ctx.fillRect(bedX + bedW - 2, bedY - 6, 8, 10);
      ctx.fillRect(bedX - 6, bedY + 128, 8, 10);
      ctx.fillRect(bedX + bedW - 2, bedY + 128, 8, 10);
      for (var slot = 0; slot < D.PLOTS_PER_BED; slot++) {
        var i = bed * D.PLOTS_PER_BED + slot;
        drawPlot(ctx, g, g.plots[i], i);
      }
    }
    // The gardener stands in the strip left of the beds, can in hand,
    // drawn last so no bed ever covers him.
    drawGardener(ctx, L.garden.x + 34, L.garden.y + L.garden.h - 24, g);
  }

  function drawGardener(ctx, x, y, g) {
    var farmer = img('farmer');
    if (farmer) {
      // Illustrated farmer, can already in his hand. Feet on the ground,
      // soft shadow under him, water drops under the spout when watering.
      ctx.save();
      shadow(ctx, x, y + 1, 20, 5);
      var h = 88;
      var w = h * farmer.naturalWidth / farmer.naturalHeight;
      ctx.drawImage(farmer, x - w / 2, y - h, w, h);
      if (g.tool === 'can') {
        droplet(ctx, x + 34, y - 18, 0.8);
        droplet(ctx, x + 38, y - 8, 0.6);
        droplet(ctx, x + 30, y + 0, 0.5);
      }
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1.2, 1.2);
    shadow(ctx, 0, 1, 20, 5);
    // Boots, overalls, shirt, head, straw hat
    ctx.fillStyle = '#5d4030';
    ctx.fillRect(-9, -8, 8, 8);
    ctx.fillRect(2, -8, 8, 8);
    ctx.fillStyle = '#3f6fb2';
    rr(ctx, -11, -34, 22, 28, 5);
    ctx.fill();
    ctx.fillStyle = '#2f5f94';
    ctx.fillRect(-11, -12, 22, 6);
    ctx.fillStyle = '#e8b04b';
    ctx.fillRect(-11, -34, 22, 7);
    ctx.fillStyle = '#f2c9a0';
    circle(ctx, 0, -44, 10);
    ctx.fillStyle = '#e8b04b';
    ellipse(ctx, 0, -50, 16, 5);
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(-10, -56, 20, 5);
    ctx.fillStyle = '#222222';
    circle(ctx, -4, -45, 1.6);
    circle(ctx, 4, -45, 1.6);
    // Smile.
    ctx.strokeStyle = '#8a5a3a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, -41, 4, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    // Right arm holds the watering can out toward the beds.
    ctx.strokeStyle = '#f2c9a0';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(8, -30);
    ctx.lineTo(20, -20);
    ctx.stroke();
    drawCan(ctx, 30, -18, 0.95, -0.3);
    // A few water drops falling from the spout when the can is the tool.
    if (g.tool === 'can') {
      droplet(ctx, 54, -4, 0.8);
      droplet(ctx, 58, 6, 0.6);
      droplet(ctx, 50, 12, 0.5);
    }
    ctx.restore();
  }

  function drawPlot(ctx, g, plot, index) {
    var bed = Math.floor(index / D.PLOTS_PER_BED);
    var slot = index % D.PLOTS_PER_BED;
    var r = plotRect(bed, slot);
    var soil = img('soil');
    if (soil) {
      // Illustrated soil tile, clipped to the plot's rounded corners; dark
      // wash when watered. The tile already carries texture + furrows.
      ctx.save();
      rr(ctx, r.x, r.y, r.w, r.h, 9);
      ctx.clip();
      drawImgRect(ctx, soil, r.x, r.y, r.w, r.h);
      if (plot.crop && plot.watered > 0) {
        ctx.fillStyle = 'rgba(20,10,0,0.35)';
        ctx.fillRect(r.x, r.y, r.w, r.h);
      }
      ctx.restore();
    } else {
      // Soil patch: dark when watered, speckled always, with a soft rim.
      ctx.fillStyle = plot.crop && plot.watered > 0 ? '#3d2712' : (plot.crop ? '#4e3319' : '#5d3f22');
      rr(ctx, r.x, r.y, r.w, r.h, 9);
      ctx.fill();
      speckle(ctx, r.x, r.y, r.w, r.h, index * 7 + 3, 14,
        ['rgba(0,0,0,0.25)', 'rgba(255,220,170,0.10)', 'rgba(0,0,0,0.18)']);
      // Furrows
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 2;
      for (var f = 1; f < 4; f++) {
        ctx.beginPath();
        ctx.moveTo(r.x + 10, r.y + f * (r.h / 4));
        ctx.lineTo(r.x + r.w - 10, r.y + f * (r.h / 4));
        ctx.stroke();
      }
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.30)';
    ctx.lineWidth = 2;
    rr(ctx, r.x, r.y, r.w, r.h, 9);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 1;
    rr(ctx, r.x + 2, r.y + 2, r.w - 4, r.h - 4, 7);
    ctx.stroke();
    var cx = r.x + r.w / 2;
    var baseY = r.y + r.h - 14;
    if (plot.crop) {
      shadow(ctx, cx, baseY + 2, 30, 7);
      var crop = D.CROP_BY_ID[plot.crop];
      var pop = plot.justPlanted > 0 ? 1 - plot.justPlanted : 0;
      drawPlant(ctx, crop, plot.stage, cx, baseY, pop, plot.watered);
      if (!plot.weed && !plot.pest) {
        if (plot.stage >= D.STAGE_COUNT - 1) {
          // Ripe glow + "RIPE" tag
          ctx.fillStyle = 'rgba(255, 217, 77, 0.16)';
          rr(ctx, r.x + 2, r.y + 2, r.w - 4, r.h - 4, 8);
          ctx.fill();
          ctx.fillStyle = '#ffd94d';
          rr(ctx, cx - 24, r.y + 6, 48, 16, 8);
          ctx.fill();
          text(ctx, 'RIPE', cx, r.y + 14, 10, '#7a5230', 'center', '900');
        } else {
          text(ctx, D.STAGE_NAMES[plot.stage], cx, r.y + 14, 10, 'rgba(255,255,255,0.75)', 'center');
        }
      }
      // Water progress pips
      for (var w = 0; w < 2; w++) {
        ctx.fillStyle = w < plot.watered ? '#6fc3ff' : 'rgba(255,255,255,0.25)';
        circle(ctx, cx - 8 + w * 16, r.y + r.h - 8, 4);
      }
    } else {
      text(ctx, '+ plant', cx, r.y + r.h / 2 - 4, 12, 'rgba(255,255,255,0.45)', 'center');
      text(ctx, D.CROP_BY_ID[g.selectedSeed].name, cx, r.y + r.h / 2 + 12, 10, 'rgba(255,255,255,0.35)', 'center');
    }
    if (plot.weed) {
      var weedIm = img('weed');
      if (weedIm) {
        drawImgBottom(ctx, weedIm, cx, r.y + r.h - 8, 44);
      } else {
        // Weeds: spiky jagged blades, not flat triangles.
        var weedBase = r.y + r.h - 10;
        [[r.x + 16, 34], [r.x + 26, 40], [r.x + r.w - 26, 36], [r.x + r.w - 16, 30]].forEach(function (b, bi) {
          ctx.strokeStyle = bi % 2 ? '#4da337' : '#2f7d2a';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(b[0], weedBase);
          ctx.lineTo(b[0] - 4, weedBase - b[1] * 0.6);
          ctx.lineTo(b[0] + 2, weedBase - b[1]);
          ctx.stroke();
        });
      }
      text(ctx, 'WEED', cx, r.y + 14, 10, '#8fd14f', 'center', '900');
    }
    if (plot.pest) {
      // Pest: a little bug with legs and antennae, not a purple blob.
      var px = r.x + r.w - 18;
      var py = r.y + 18;
      var pestIm = img('pest');
      if (pestIm) {
        var pw = 34;
        var ph = pw * pestIm.naturalHeight / pestIm.naturalWidth;
        ctx.drawImage(pestIm, px - pw / 2, py - ph / 2, pw, ph);
      } else {
        ctx.strokeStyle = '#3a153c';
        ctx.lineWidth = 2;
        for (var leg = 0; leg < 3; leg++) {
          ctx.beginPath();
          ctx.moveTo(px - 6, py - 4 + leg * 4);
          ctx.lineTo(px - 12, py - 6 + leg * 5);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(px + 6, py - 4 + leg * 4);
          ctx.lineTo(px + 12, py - 6 + leg * 5);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(px - 3, py - 7);
        ctx.lineTo(px - 6, py - 13);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(px + 3, py - 7);
        ctx.lineTo(px + 6, py - 13);
        ctx.stroke();
        ctx.fillStyle = '#5c235d';
        circle(ctx, px, py, 8);
        ctx.fillStyle = '#7a3a7d';
        circle(ctx, px, py - 2, 4);
        ctx.fillStyle = '#e84a6f';
        circle(ctx, px - 3, py - 2, 2);
        circle(ctx, px + 3, py - 2, 2);
      }
      text(ctx, 'PEST', cx, r.y + 14, 10, '#ff8fb3', 'center', '900');
    }
  }

  function drawBottomBar(ctx, g) {
    ctx.fillStyle = '#223d1e';
    ctx.fillRect(L.bottomBar.x, L.bottomBar.y, L.bottomBar.w, L.bottomBar.h);
    text(ctx, g.message, 16, L.bottomBar.y + 22, 15, '#ffffff');
    text(ctx, 'Click a seed, then a bed to plant  •  W water  •  H harvest  •  C trowel  •  Space end day  •  1–9 quick seed',
      16, L.bottomBar.y + 46, 12, '#9dc08a');
  }

  // --- Screens --------------------------------------------------------------

  function drawTitle(ctx, g) {
    var titleBg = img('bg-title');
    if (titleBg) {
      // Illustrated morning: hills, sun, fence, garden and farmer are all
      // in the painting now — the code only adds title text + button.
      drawImgRect(ctx, titleBg, 0, 0, W, H);
    } else {
    var s = S.seasonNow(g);
    // Sky: warm morning gradient, not flat green.
    var sky = ctx.createLinearGradient(0, 0, 0, 520);
    sky.addColorStop(0, '#7ec8e8');
    sky.addColorStop(0.55, '#bfe8f2');
    sky.addColorStop(1, '#ffe9a8');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    // Sun with glow and rays.
    var glow = ctx.createRadialGradient(1060, 130, 10, 1060, 130, 130);
    glow.addColorStop(0, 'rgba(255,224,138,0.85)');
    glow.addColorStop(1, 'rgba(255,224,138,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(930, 0, 260, 260);
    ctx.strokeStyle = 'rgba(255,224,138,0.9)';
    ctx.lineWidth = 5;
    for (var ray = 0; ray < 12; ray++) {
      var a = (ray / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(1060 + Math.cos(a) * 62, 130 + Math.sin(a) * 62);
      ctx.lineTo(1060 + Math.cos(a) * 76, 130 + Math.sin(a) * 76);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffe08a';
    circle(ctx, 1060, 130, 52);
    ctx.fillStyle = '#fff3c4';
    circle(ctx, 1060, 130, 40);
    // Clouds.
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    [[220, 90], [520, 60], [830, 100]].forEach(function (c) {
      ellipse(ctx, c[0], c[1], 52, 18);
      ellipse(ctx, c[0] + 34, c[1] + 6, 38, 14);
      ellipse(ctx, c[0] - 36, c[1] + 8, 30, 12);
    });
    // Rolling hills, three layers for depth.
    ctx.fillStyle = '#8fce5a';
    ctx.beginPath();
    ctx.moveTo(0, 470);
    ctx.quadraticCurveTo(320, 400, 640, 460);
    ctx.quadraticCurveTo(960, 520, 1280, 440);
    ctx.lineTo(1280, 720);
    ctx.lineTo(0, 720);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7cc24a';
    ctx.beginPath();
    ctx.moveTo(0, 520);
    ctx.quadraticCurveTo(320, 420, 640, 500);
    ctx.quadraticCurveTo(960, 580, 1280, 480);
    ctx.lineTo(1280, 720);
    ctx.lineTo(0, 720);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5da83a';
    ctx.beginPath();
    ctx.moveTo(0, 600);
    ctx.quadraticCurveTo(400, 520, 800, 590);
    ctx.quadraticCurveTo(1100, 640, 1280, 580);
    ctx.lineTo(1280, 720);
    ctx.lineTo(0, 720);
    ctx.closePath();
    ctx.fill();
    // Wooden fence along the front hill + wildflowers.
    ctx.fillStyle = '#8a6238';
    for (var fx = 60; fx <= 1240; fx += 118) {
      ctx.fillRect(fx, 592, 10, 34);
    }
    ctx.fillRect(40, 600, 1200, 6);
    ctx.fillRect(40, 614, 1200, 6);
    var frng = D.mulberry32(11);
    for (var ff = 0; ff < 16; ff++) {
      flowerDot(ctx, 40 + frng() * 1200, 640 + frng() * 60,
        ['#ff8fb3', '#ffd94d', '#ffffff', '#c9a0ff'][Math.floor(frng() * 4)], 0.9);
    }
    // Sample crops decorating the title hill, on soil mounds.
    var demo = ['pea', 'tomato', 'pumpkin', 'carrot', 'iceberry', 'corn'];
    demo.forEach(function (id, i) {
      var crop = D.CROP_BY_ID[id];
      var dx = 180 + i * 180;
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ellipse(ctx, dx, 674, 46, 8);
      drawPlant(ctx, crop, 3, dx, 672, 0, 0);
    });
    drawGardener(ctx, 90, 692, g);
    }
    // Title with a soft shadow so it lifts off the sky.
    text(ctx, 'SEEDKEEPER', W / 2 + 3, 153, 84, 'rgba(90,60,10,0.45)', 'center', '900');
    text(ctx, 'SEEDKEEPER', W / 2, 150, 84, '#ffe08a', 'center', '900');
    text(ctx, '12 Crops.  4 Seasons.  1 Frost.', W / 2 + 2, 218, 30, 'rgba(90,60,10,0.35)', 'center');
    text(ctx, '12 Crops.  4 Seasons.  1 Frost.', W / 2, 216, 30, '#ffffff', 'center');
    // Dark pill behind the instructions: pale text on a pale sky was
    // unreadable before — contrast first, decoration second.
    ctx.fillStyle = 'rgba(24,44,18,0.55)';
    rr(ctx, W / 2 - 370, 280, 740, 102, 16);
    ctx.fill();
    text(ctx, 'Plant seeds in the beds. Water them with the can.', W / 2, 300, 20, '#e8f5d8', 'center');
    text(ctx, 'Harvest before the season ends — the Frost comes on Winter Day 6.', W / 2, 330, 20, '#e8f5d8', 'center');
    text(ctx, 'Same-crop harvests in a row build a combo worth up to double.', W / 2, 360, 20, '#e8f5d8', 'center');
    var b = startButtonRect();
    ctx.fillStyle = '#7a5230';
    rr(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.fill();
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3;
    rr(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.stroke();
    text(ctx, 'START PLANTING', W / 2, b.y + 33, 26, '#ffe08a', 'center', '900');
    // Small line on its own dark pill: pale text on the painted hills was
    // unreadable before — contrast first, decoration second.
    ctx.fillStyle = 'rgba(24,44,18,0.45)';
    rr(ctx, W / 2 - 280, 458, 560, 28, 14);
    ctx.fill();
    text(ctx, 'Click or press Enter  •  Mouse + keyboard  •  No account, no network', W / 2, 472, 13, '#e8f5d8', 'center');
  }

  function drawEnd(ctx, g) {
    var st = g.finalStats || { coins: 0, earned: 0, harvested: 0, bestCombo: 0, withered: 0, score: 0 };
    var frostBg = img('bg-frost');
    if (frostBg) {
      // Illustrated snowy night: cottage, greenhouse, moonlit hills and
      // falling snow are all in the painting — the code only adds the panel.
      drawImgRect(ctx, frostBg, 0, 0, W, H);
    } else {
      ctx.fillStyle = '#1d2b3a';
      ctx.fillRect(0, 0, W, H);
      // Snowfall dots
      var rng = D.mulberry32(7);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (var i = 0; i < 60; i++) {
        circle(ctx, rng() * W, rng() * H, 1 + rng() * 2.5);
      }
    }
    text(ctx, 'THE FROST HAS COME', W / 2, 110, 52, '#7fd4ff', 'center', '900');
    text(ctx, 'Winter Day 6 — the garden sleeps under snow.', W / 2, 160, 20, '#dfe9f5', 'center');
    var panel = { x: W / 2 - 260, y: 200, w: 520, h: 300 };
    ctx.fillStyle = '#24384a';
    rr(ctx, panel.x, panel.y, panel.w, panel.h, 14);
    ctx.fill();
    ctx.strokeStyle = '#7fd4ff';
    ctx.lineWidth = 2;
    rr(ctx, panel.x, panel.y, panel.w, panel.h, 14);
    ctx.stroke();
    var rows = [
      ['Final score', String(st.score)],
      ['Coins in the purse', st.coins + 'c'],
      ['Coins earned from harvests', st.earned + 'c'],
      ['Crops harvested', String(st.harvested)],
      ['Best combo', st.bestCombo > 0 ? 'x' + (st.bestCombo + 1) : '—'],
      ['Crops lost to the frost', String(st.withered)]
    ];
    rows.forEach(function (row, i) {
      var y = panel.y + 34 + i * 42;
      text(ctx, row[0], panel.x + 24, y, 18, '#cfe0f0');
      text(ctx, row[1], panel.x + panel.w - 24, y, 18, '#ffe08a', 'right', '900');
      if (i < rows.length - 1) {
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.beginPath();
        ctx.moveTo(panel.x + 24, y + 20);
        ctx.lineTo(panel.x + panel.w - 24, y + 20);
        ctx.stroke();
      }
    });
    // Verdict on a dark pill: the painted garden behind it (bench, hay,
    // snow) is too busy for bare white text.
    ctx.fillStyle = 'rgba(16,28,44,0.55)';
    rr(ctx, W / 2 - 290, 512, 580, 32, 16);
    ctx.fill();
    text(ctx, st.score >= 250 ? 'A legendary harvest — the village eats well all winter!' :
      st.score >= 150 ? 'A fine harvest — the pantry is full.' :
      'A modest harvest — next year, plant earlier and water daily.', W / 2, 528, 17, '#ffffff', 'center');
    // Snow-covered garden asleep at the bottom: a white hill, a fence,
    // and a few snow-capped plants (only when the painting is missing —
    // the frost background already has its own snowy garden).
    if (!frostBg) {
      ctx.fillStyle = '#dfe9f5';
      ctx.beginPath();
      ctx.moveTo(0, 690);
      ctx.quadraticCurveTo(400, 640, 800, 680);
      ctx.quadraticCurveTo(1100, 705, 1280, 670);
      ctx.lineTo(1280, 720);
      ctx.lineTo(0, 720);
      ctx.closePath();
      ctx.fill();
      var srng = D.mulberry32(23);
      for (var sp = 0; sp < 7; sp++) {
        var sx = 200 + srng() * 880;
        ctx.fillStyle = '#9db8a4';
        tuft(ctx, sx, 702, '#9db8a4', 1.35);
        ctx.fillStyle = '#ffffff';
        circle(ctx, sx - 5, 693, 3.5);
        circle(ctx, sx + 4, 691, 3.5);
      }
    }
    var b = restartButtonRect();
    ctx.fillStyle = '#7a5230';
    rr(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.fill();
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3;
    rr(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.stroke();
    text(ctx, 'PLANT AGAIN  [R]', W / 2, b.y + 29, 22, '#ffe08a', 'center', '900');
  }

  // --- Particles, floats, cursor --------------------------------------------

  function drawParticles(ctx, g, dt) {
    g.particles = g.particles.filter(function (p) { return p.age < p.life; });
    g.particles.forEach(function (p) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 160 * dt;
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
      ctx.fillStyle = p.color;
      circle(ctx, p.x, p.y, p.size);
    });
    ctx.globalAlpha = 1;
    g.floats = g.floats.filter(function (f) { return f.age < f.life; });
    g.floats.forEach(function (f) {
      f.age += dt;
      f.y -= 34 * dt;
      ctx.globalAlpha = Math.max(0, 1 - f.age / f.life);
      text(ctx, f.text, f.x, f.y, 17, f.color, 'center', '900');
    });
    ctx.globalAlpha = 1;
  }

  function drawCursor(ctx, g, mouse) {
    if (!mouse.inside) return;
    if (g.screen !== 'play') return;
    // Which plot (if any) the mouse is over, so the cursor reads as an
    // action on that bed — never a floating object.
    var hover = -1;
    for (var bed = 0; bed < D.BEDS; bed++) {
      for (var slot = 0; slot < D.PLOTS_PER_BED; slot++) {
        var pr = plotRect(bed, slot);
        if (mouse.x >= pr.x && mouse.x < pr.x + pr.w && mouse.y >= pr.y && mouse.y < pr.y + pr.h) {
          hover = bed * D.PLOTS_PER_BED + slot;
        }
      }
    }
    if (hover >= 0) {
      var hb = Math.floor(hover / D.PLOTS_PER_BED);
      var hs = hover % D.PLOTS_PER_BED;
      var hr = plotRect(hb, hs);
      ctx.strokeStyle = g.tool === 'can' ? 'rgba(127,195,255,0.9)' : 'rgba(255,217,77,0.9)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 5]);
      rr(ctx, hr.x - 3, hr.y - 3, hr.w + 6, hr.h + 6, 11);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (g.tool === 'can') {
      // The can is gripped at the cursor, spout tilted down; a stream of
      // droplets arcs from the rose onto the plot below.
      drawCan(ctx, mouse.x + 8, mouse.y - 14, 1.05, -0.5);
      droplet(ctx, mouse.x + 40, mouse.y + 2, 0.85);
      droplet(ctx, mouse.x + 46, mouse.y + 14, 0.7);
      droplet(ctx, mouse.x + 50, mouse.y + 26, 0.55);
      droplet(ctx, mouse.x + 43, mouse.y + 8, 0.5);
    } else if (g.tool === 'harvest') {
      var curBasket = img('basket');
      if (curBasket) {
        var cbw = 40;
        var cbh = cbw * curBasket.naturalHeight / curBasket.naturalWidth;
        ctx.drawImage(curBasket, mouse.x - cbw / 2, mouse.y - cbh / 2, cbw, cbh);
      } else {
        ctx.fillStyle = '#c98a3a';
        ctx.beginPath();
        ctx.moveTo(mouse.x - 8, mouse.y + 4);
        ctx.lineTo(mouse.x + 14, mouse.y + 4);
        ctx.lineTo(mouse.x + 11, mouse.y + 18);
        ctx.lineTo(mouse.x - 5, mouse.y + 18);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#e23b2e';
        circle(ctx, mouse.x + 1, mouse.y - 2, 4);
        circle(ctx, mouse.x + 8, mouse.y - 3, 4);
      }
    } else {
      var curTrowel = img('trowel');
      if (curTrowel) {
        var ctw = 36;
        var cth = ctw * curTrowel.naturalHeight / curTrowel.naturalWidth;
        ctx.drawImage(curTrowel, mouse.x - ctw / 2, mouse.y - cth / 2, ctw, cth);
      } else {
        ctx.strokeStyle = '#e8e8e8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(mouse.x - 6, mouse.y + 12);
        ctx.lineTo(mouse.x + 10, mouse.y - 6);
        ctx.stroke();
      }
    }
  }

  // --- Main draw --------------------------------------------------------------

  function draw(ctx, g, mouse, dt) {
    ctx.clearRect(0, 0, W, H);
    if (g.screen === 'title') {
      drawTitle(ctx, g);
      return;
    }
    if (g.screen === 'end') {
      drawEnd(ctx, g);
      return;
    }
    drawTopBar(ctx, g);
    drawSeedPanel(ctx, g);
    drawGarden(ctx, g);
    drawRightPanel(ctx, g);
    drawBottomBar(ctx, g);
    drawParticles(ctx, g, dt);
    drawCursor(ctx, g, mouse);
  }

  global.SEEDKEEPER_RENDER = {
    W: W, H: H,
    layout: L,
    plotRect: plotRect,
    seedRowRect: seedRowRect,
    harvestChipRect: harvestChipRect,
    toolButtonRect: toolButtonRect,
    endDayRect: endDayRect,
    wellRect: wellRect,
    startButtonRect: startButtonRect,
    restartButtonRect: restartButtonRect,
    draw: draw,
    drawCan: drawCan
  };
})(typeof window !== 'undefined' ? window : globalThis);
