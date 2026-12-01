// SEEDKEEPER render: every pixel the game draws, on one 1280x720 canvas.
// Layout is fixed so screenshots are identical every run: top HUD bar, seed
// shelf on the left, four beds in the middle, season calendar + tools right,
// message bar along the bottom.
(function (global) {
  'use strict';

  var D = global.SEEDKEEPER_DATA;
  var S = global.SEEDKEEPER_STATE;

  var W = 1280;
  var H = 720;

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
  function drawCan(ctx, x, y, s, tilt) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt || 0);
    ctx.scale(s, s);
    ctx.fillStyle = '#3f7fc2';
    rr(ctx, -16, -12, 30, 24, 6);
    ctx.fill();
    ctx.fillStyle = '#2f5f94';
    ctx.fillRect(-16, -12, 30, 5);
    ctx.fillStyle = '#3f7fc2';
    ctx.beginPath();
    ctx.moveTo(14, -6);
    ctx.lineTo(30, -14);
    ctx.lineTo(30, -2);
    ctx.lineTo(14, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7fb8e8';
    circle(ctx, 31, -16, 4);
    ctx.strokeStyle = '#2f5f94';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(-20, 0, 9, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd94d';
    circle(ctx, -4, -15, 3);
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
    ctx.save();
    ctx.translate(cx, baseY);
    ctx.scale(squash, stretch);
    if (stage === 0) {
      ctx.fillStyle = crop.dark;
      circle(ctx, -5, -4, 3.5);
      circle(ctx, 4, -3, 3.5);
      circle(ctx, 0, -7, 3);
      ctx.fillStyle = '#d9c49a';
      circle(ctx, -5, -5, 1.2);
      circle(ctx, 4, -4, 1.2);
    } else if (stage === 1) {
      ctx.strokeStyle = '#3e7d2a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(2, -10, 0, -16);
      ctx.stroke();
      leaf(ctx, 0, -12, 13, -2.4, '#58b368');
      leaf(ctx, 0, -12, 13, -0.7, '#6fc46f');
    } else if (stage === 2) {
      ctx.strokeStyle = '#2f7d2a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(3, -18, 0, -30);
      ctx.stroke();
      leaf(ctx, 0, -16, 17, -2.5, '#4da337');
      leaf(ctx, 0, -20, 17, -0.6, '#5cb85c');
      leaf(ctx, 0, -26, 14, -1.9, '#6fc46f');
      leaf(ctx, 0, -10, 15, -1.2, '#3e8f3e');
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
    ctx.fillStyle = '#2a4a24';
    ctx.fillRect(L.seedPanel.x, L.seedPanel.y, L.seedPanel.w, L.seedPanel.h);
    ctx.fillStyle = '#1d3319';
    ctx.fillRect(L.seedPanel.x, L.seedPanel.y, L.seedPanel.w, 28);
    text(ctx, 'SEED SHELF — click to buy', L.seedPanel.x + 10, L.seedPanel.y + 15, 11, '#ffe08a');
    var currentSeason = S.seasonNow(g).index;
    D.CROPS.forEach(function (crop, i) {
      var r = seedRowRect(i);
      var inSeason = D.seasonIndexOf(crop.id) === currentSeason;
      var selected = g.selectedSeed === crop.id;
      ctx.fillStyle = selected ? '#4a6b2a' : (i % 2 ? '#33582b' : '#2e5026');
      rr(ctx, r.x, r.y, r.w, r.h, 6);
      ctx.fill();
      if (selected) {
        ctx.strokeStyle = '#ffe08a';
        ctx.lineWidth = 2;
        rr(ctx, r.x, r.y, r.w, r.h, 6);
        ctx.stroke();
      }
      ctx.fillStyle = crop.color;
      circle(ctx, r.x + 14, r.y + 16, 9);
      ctx.fillStyle = crop.dark;
      circle(ctx, r.x + 14, r.y + 16, 4);
      text(ctx, crop.name, r.x + 30, r.y + 11, 13, '#ffffff');
      text(ctx, D.SEASONS[D.seasonIndexOf(crop.id)].short + (inSeason ? ' ★' : '') + '  ' + crop.days + 'd  ' + crop.value + 'c', r.x + 30, r.y + 25, 10, inSeason ? '#ffe08a' : '#a9c69a');
      text(ctx, 'x' + (g.seeds[crop.id] || 0), r.x + r.w - 8, r.y + 11, 13, '#ffffff', 'right', '900');
      text(ctx, crop.cost + 'c', r.x + r.w - 8, r.y + 25, 10, '#ffd94d', 'right');
    });
    // Harvest inventory
    ctx.fillStyle = '#1d3319';
    ctx.fillRect(L.seedPanel.x, L.seedPanel.y + 470, L.seedPanel.w, 24);
    text(ctx, 'HARVEST BASKET — ' + g.harvestedCount + ' picked', L.seedPanel.x + 10, L.seedPanel.y + 483, 11, '#ffe08a');
    D.CROPS.forEach(function (crop, i) {
      var r = harvestChipRect(i);
      ctx.fillStyle = '#33582b';
      rr(ctx, r.x, r.y, r.w, r.h, 5);
      ctx.fill();
      ctx.fillStyle = crop.color;
      circle(ctx, r.x + 10, r.y + 13, 6);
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
    // Sky strip above the beds
    ctx.fillStyle = s.season.sky;
    ctx.fillRect(L.garden.x, L.garden.y, L.garden.w, 0);
    // Grass
    ctx.fillStyle = s.season.grass;
    ctx.fillRect(L.garden.x, L.garden.y, L.garden.w, L.garden.h);
    // Decorative flowers / snow dots by season
    var rng = D.mulberry32(42);
    for (var d = 0; d < 14; d++) {
      var dx = L.garden.x + 20 + rng() * (L.garden.w - 40);
      var dy = L.garden.y + L.garden.h - 14 + rng() * 8;
      ctx.fillStyle = s.season.id === 'winter' ? '#ffffff' : s.season.accent;
      circle(ctx, dx, dy, 2.5);
    }
    // Beds
    for (var bed = 0; bed < D.BEDS; bed++) {
      var bedY = L.garden.y + 8 + bed * (132 + 14);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      rr(ctx, L.garden.x + 68, bedY + 4, L.garden.w - 72, 132, 10);
      ctx.fill();
      ctx.fillStyle = s.season.soil;
      rr(ctx, L.garden.x + 68, bedY, L.garden.w - 72, 132, 10);
      ctx.fill();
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
    ctx.save();
    ctx.translate(x, y);
    // Boots, overalls, shirt, head, straw hat
    ctx.fillStyle = '#5d4030';
    ctx.fillRect(-9, -8, 8, 8);
    ctx.fillRect(2, -8, 8, 8);
    ctx.fillStyle = '#3f6fb2';
    rr(ctx, -11, -34, 22, 28, 5);
    ctx.fill();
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
    // Right arm holds the watering can out toward the beds.
    ctx.strokeStyle = '#f2c9a0';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(8, -30);
    ctx.lineTo(20, -20);
    ctx.stroke();
    drawCan(ctx, 30, -18, 0.85, -0.25);
    // A few water drops falling from the spout when the can is the tool.
    if (g.tool === 'can') {
      droplet(ctx, 52, -6, 0.8);
      droplet(ctx, 56, 4, 0.6);
    }
    ctx.restore();
  }

  function drawPlot(ctx, g, plot, index) {
    var bed = Math.floor(index / D.PLOTS_PER_BED);
    var slot = index % D.PLOTS_PER_BED;
    var r = plotRect(bed, slot);
    // Soil patch
    ctx.fillStyle = plot.crop ? '#4e3319' : '#5d3f22';
    rr(ctx, r.x, r.y, r.w, r.h, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    rr(ctx, r.x, r.y, r.w, r.h, 9);
    ctx.stroke();
    // Furrows
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 2;
    for (var f = 1; f < 4; f++) {
      ctx.beginPath();
      ctx.moveTo(r.x + 10, r.y + f * (r.h / 4));
      ctx.lineTo(r.x + r.w - 10, r.y + f * (r.h / 4));
      ctx.stroke();
    }
    var cx = r.x + r.w / 2;
    var baseY = r.y + r.h - 14;
    if (plot.crop) {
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
      ctx.fillStyle = '#2f7d2a';
      ctx.beginPath();
      ctx.moveTo(r.x + 12, r.y + r.h - 10);
      ctx.lineTo(r.x + 22, r.y + r.h - 44);
      ctx.lineTo(r.x + 30, r.y + r.h - 10);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r.x + r.w - 30, r.y + r.h - 10);
      ctx.lineTo(r.x + r.w - 20, r.y + r.h - 38);
      ctx.lineTo(r.x + r.w - 12, r.y + r.h - 10);
      ctx.closePath();
      ctx.fill();
      text(ctx, 'WEED', cx, r.y + 14, 10, '#8fd14f', 'center', '900');
    }
    if (plot.pest) {
      ctx.fillStyle = '#5c235d';
      circle(ctx, r.x + r.w - 18, r.y + 18, 8);
      ctx.fillStyle = '#e84a6f';
      circle(ctx, r.x + r.w - 21, r.y + 16, 2);
      circle(ctx, r.x + r.w - 15, r.y + 16, 2);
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
    var s = S.seasonNow(g);
    ctx.fillStyle = '#2c4a26';
    ctx.fillRect(0, 0, W, H);
    // Rolling hills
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
    // Sun
    ctx.fillStyle = '#ffe08a';
    circle(ctx, 1060, 130, 52);
    ctx.fillStyle = '#fff3c4';
    circle(ctx, 1060, 130, 40);
    // Sample crops decorating the title hill
    var demo = ['pea', 'tomato', 'pumpkin', 'carrot', 'iceberry', 'corn'];
    demo.forEach(function (id, i) {
      var crop = D.CROP_BY_ID[id];
      drawPlant(ctx, crop, 3, 180 + i * 180, 640, 0, 0);
    });
    drawGardener(ctx, 90, 692, g);
    text(ctx, 'SEEDKEEPER', W / 2, 150, 84, '#ffe08a', 'center', '900');
    text(ctx, '12 Crops.  4 Seasons.  1 Frost.', W / 2, 216, 30, '#ffffff', 'center');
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
    text(ctx, 'Click or press Enter  •  Mouse + keyboard  •  No account, no network', W / 2, 626, 13, '#cfe8b8', 'center');
  }

  function drawEnd(ctx, g) {
    var st = g.finalStats || { coins: 0, earned: 0, harvested: 0, bestCombo: 0, withered: 0, score: 0 };
    ctx.fillStyle = '#1d2b3a';
    ctx.fillRect(0, 0, W, H);
    // Snowfall dots
    var rng = D.mulberry32(7);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (var i = 0; i < 60; i++) {
      circle(ctx, rng() * W, rng() * H, 1 + rng() * 2.5);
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
    text(ctx, st.score >= 250 ? 'A legendary harvest — the village eats well all winter!' :
      st.score >= 150 ? 'A fine harvest — the pantry is full.' :
      'A modest harvest — next year, plant earlier and water daily.', W / 2, 528, 17, '#ffffff', 'center');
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
    if (g.tool === 'can') {
      drawCan(ctx, mouse.x + 14, mouse.y - 6, 1.0, -0.2);
      droplet(ctx, mouse.x + 44, mouse.y + 12, 0.8);
    } else if (g.tool === 'harvest') {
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
    } else {
      ctx.strokeStyle = '#e8e8e8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(mouse.x - 6, mouse.y + 12);
      ctx.lineTo(mouse.x + 10, mouse.y - 6);
      ctx.stroke();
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
