/* Touch / mouse / keyboard input. Press anywhere on the battlefield and drag to aim; the JUMP and arrow
   buttons are DOM elements on the thumb rail, so a second finger can use them while the first one aims. */
(function (G) {
  const Input = (G.Input = {});

  Input.init = function (game) {
    const cv = game.canvas;
    cv.style.touchAction = 'none';
    const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const cancelAim = () => { const a = game.player && game.player.aimState; if (a && a.active) { a.active = false; a.charge = 0; a.target = 0; } };

    cv.addEventListener('pointerdown', (e) => {
      G.Audio.init();
      if (game.panel) { G.UI.closeDrawer(); return; }      // tapping the battlefield closes the drawer
      if (game.modal || game.paused) return;
      if (game.state === 'over' || game.state === 'dying' || !game.player.alive) return;
      const a = game.player.aimState;
      if (a.active) return;
      const [x, y] = pos(e);
      game.beginAim(e.pointerId, x, y);
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
    });
    cv.addEventListener('pointermove', (e) => {
      const a = game.player.aimState;
      if (a.active && e.pointerId === a.pid) { const [x, y] = pos(e); game.moveAim(x, y); }
    });
    cv.addEventListener('pointerup', (e) => {
      const a = game.player.aimState;
      if (a.active && e.pointerId === a.pid) game.releaseAim();
    });
    cv.addEventListener('pointercancel', (e) => { const a = game.player.aimState; if (a.active && e.pointerId === a.pid) cancelAim(); });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const free = !game.modal && !game.paused;
      const onButton = e.target && e.target.tagName === 'BUTTON';
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        if (onButton && (game.modal || game.panel || game.state === 'menu')) return;  // let Space press the focused button
        if (onButton) e.target.blur();                                              // stale focus (e.g. pause) must not eat jumps
        e.preventDefault(); if (free && !game.panel) game.jump();
      } else if (/^Digit[1-6]$/.test(e.code)) { if (free) game.selectSlot(+e.code.slice(5) - 1); }
      else if (e.code === 'Enter' && game.state === 'menu' && free && !game.panel && !onButton) G.UI.play();
      else if (e.code === 'Escape' || e.code === 'KeyP') G.UI.togglePause();
    });
    window.addEventListener('blur', cancelAim);
    document.addEventListener('visibilitychange', () => { if (document.hidden && (game.state === 'run' || game.state === 'between')) G.UI.pause(); });
  };
})(window.G);
