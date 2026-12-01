// SEEDKEEPER main: boot, fixed-timestep loop, mouse tracking, and the
// ?shot= states the screenshots are taken from. No game rules live here.
(function () {
  'use strict';

  var canvas = document.getElementById('game');
  if (!canvas || !canvas.getContext) {
    var fb = document.getElementById('fallback');
    if (fb) fb.style.display = 'block';
    return;
  }
  var ctx = canvas.getContext('2d');

  var D = window.SEEDKEEPER_DATA;
  var S = window.SEEDKEEPER_STATE;
  var R = window.SEEDKEEPER_RENDER;
  var Input = window.SEEDKEEPER_INPUT;

  var game = S.freshGame();

  // Scripted states for screenshots: ?shot=start|spring|autumn|end.
  // A plain load with no query starts on the title screen.
  var params = new URLSearchParams(window.location.search);
  var shot = params.get('shot');
  if (shot) S.applyShot(game, shot);

  // Mouse position in canvas pixels, tracking the CSS-scaled canvas.
  var mouse = { x: -100, y: -100, inside: false };

  function canvasPos(evt) {
    var rect = canvas.getBoundingClientRect();
    return {
      x: (evt.clientX - rect.left) * (canvas.width / rect.width),
      y: (evt.clientY - rect.top) * (canvas.height / rect.height)
    };
  }

  canvas.addEventListener('mousemove', function (evt) {
    var p = canvasPos(evt);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.inside = true;
  });
  canvas.addEventListener('mouseleave', function () { mouse.inside = false; });
  canvas.addEventListener('mousedown', function (evt) {
    var p = canvasPos(evt);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.inside = true;
    Input.click(game, p.x, p.y);
  });
  // A right-click menu would break the garden's immersion; there is nothing
  // to inspect on the canvas itself.
  canvas.addEventListener('contextmenu', function (evt) { evt.preventDefault(); });
  window.addEventListener('keydown', function (evt) {
    if (evt.code === 'Space') evt.preventDefault();
    Input.key(game, evt.code);
  });

  // Fit the 1280x720 canvas into the window while keeping its aspect ratio.
  function fit() {
    var scale = Math.min(window.innerWidth / R.W, window.innerHeight / R.H);
    canvas.style.width = Math.floor(R.W * scale) + 'px';
    canvas.style.height = Math.floor(R.H * scale) + 'px';
  }
  window.addEventListener('resize', fit);
  fit();

  // Fixed 1/60 s updates with render interpolation skipped: the game is
  // turn-based, so updates only animate particles and pop effects.
  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    game.time += dt;
    game.messageAge += dt;
    for (var i = 0; i < game.plots.length; i++) {
      if (game.plots[i].justPlanted > 0) {
        game.plots[i].justPlanted = Math.max(0, game.plots[i].justPlanted - dt * 2);
      }
    }
    R.draw(ctx, game, mouse, dt);
    requestAnimationFrame(frame);
  }
  // Start rendering only once the illustrated assets are in (local files,
  // so this is fast); never block the game if an asset fails — the loader
  // resolves on error too, and render.js falls back to code-drawn art.
  var started = false;
  function boot() {
    if (started) return;
    started = true;
    requestAnimationFrame(frame);
  }
  var A = window.SEEDKEEPER_ASSETS;
  if (A) {
    A.load().then(boot);
    setTimeout(boot, 4000);
  } else {
    boot();
  }

  // Expose the live game for play-tests and debugging in the console.
  window.SEEDKEEPER = game;
})();
