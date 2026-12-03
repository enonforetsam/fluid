/* Local UI adapter for the bundled Fluid v3.3 studio. MIT.
   Opens a start mode from ?mode= once the page has fully loaded, so the studio's own
   boot (look, storage, sizing) has finished and cannot undo it. */
(function () {
  'use strict';
  var mode = new URLSearchParams(window.location.search).get('mode');
  if (!/^(text|logo|photo|camera|dither)$/.test(mode || '')) return;
  var tries = 0;
  function open() {
    if (!window.FluidStudio) { if (++tries < 100) { setTimeout(open, 50); } return; }
    /* a timer, not animation frames: a tab opened in the background has no frames until shown */
    setTimeout(function () { window.FluidStudio.openMode(mode); }, 60);
  }
  if (document.readyState === 'complete') { open(); } else { window.addEventListener('load', open); }
})();
