/* Game core: scene, platforms, waves, player controller, enemy AI, main loop */
(function (G) {
  const pl = planck, V = pl.Vec2;
  const { C, clamp, lerp, rand, randi, pick } = G;

  // short vibration on supporting devices (respects the HAPTICS setting)
  G.buzz = (pattern) => { try { if (G.Save.d.settings.haptics && navigator.vibrate) navigator.vibrate(pattern); } catch (e) { /* unsupported */ } };

  const Game = (G.Game = {
    state: 'menu',        // menu | run | between | dying | over
    paused: false,
    modal: false,
    timeScale: 1,
    shake: 0,
    hitFlash: 0,
    time: 0,
  });

  /* ------------------------------------------------------------ setup */
  Game.init = function (canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.probe = document.getElementById('safe-probe');
    G.Save.load();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 200));
    this.bgInit();
    this.newScene();
    G.Input.init(this);
    let last = performance.now(), acc = 0;
    const frame = (now) => {
      let dt = Math.min(0.05, (now - last) / 1000); last = now;
      try {
        if (!this.paused) {
          dt *= this.timeScale;
          acc += dt;
          let n = 0;
          while (acc >= C.DT && n < 6) { this.step(C.DT); acc -= C.DT; n++; }
          if (n === 6) acc = 0;
          this.frame(dt);
        }
        this.render();
      } catch (err) {
        // never let one bad frame kill the loop
        if (!this._errLogged) { this._errLogged = true; console.error('frame error', err); }
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  };

  Game.resize = function () {
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const W = window.innerWidth, H = window.innerHeight;
    this.canvas.width = Math.round(W * dpr); this.canvas.height = Math.round(H * dpr);
    this.canvas.style.width = W + 'px'; this.canvas.style.height = H + 'px';
    this.dpr = dpr; this.W = W; this.H = H;
    let pad = 0;
    if (this.probe) pad = parseFloat(getComputedStyle(this.probe).paddingLeft) || 0;
    this.padL = pad;
    // the battlefield needs ~17 m of width: in narrow / tall windows the world shrinks and sits at the bottom
    // (sky above) instead of pushing the enemies off the right edge
    this.S = Math.min(H / C.VIEW_H, (W - pad) / C.MIN_VIEW_W);
    this.GH = this.S * C.VIEW_H;           // battlefield height in px (== H unless letterboxed)
    document.documentElement.style.setProperty('--gh', (this.GH / 100).toFixed(2) + 'px');
    this.viewW = (W - pad) / this.S;       // visible width in metres
    if (this.world && this.state === 'menu') this.layoutMenuScene();
  };
  Game.sx = function (x) { return this.padL + x * this.S; };
  Game.sy = function (y) { return this.H - (y - C.Y_MIN) * this.S; };
  Game.wx = function (px) { return (px - this.padL) / this.S; };
  Game.wy = function (py) { return (this.H - py) / this.S + C.Y_MIN; };

  /* ------------------------------------------------------------ scene */
  Game.newScene = function () {
    // dispose old world completely
    this.world = new pl.World({ gravity: V(0, C.GRAV) });
    this.enemies = []; this.platforms = []; this.arrows = []; this.apples = [];
    this.debris = []; this.stuckT = []; this.auras = []; this.parts = []; this.popups = [];
    this.corpses = []; this.balloonsFx = [];
    this.player = null;
    this.state = 'menu'; this.timeScale = 1; this.shake = 0;
    this.run = { kills: 0, wave: 1, skulls: 0, headshots: 0, startSkulls: G.Save.d.skulls };
    this.tutorial = null; this.threat = 0; this.staFlash = 0;
    this.wave = 1; this.waveTimer = 0; this.spawnDelay = 0;
    this.appleTimer = rand(4, 8);
    this.msgs = [];
    // the stone tower (static terrain)
    const tw = this.world.createBody({ type: 'static' });
    const w = C.TOWER_X1 - C.TOWER_X0, h = C.TOWER_TOP + 14;
    tw.createFixture({
      shape: new pl.Box(w / 2, h / 2, V((C.TOWER_X0 + C.TOWER_X1) / 2, C.TOWER_TOP - h / 2), 0),
      friction: 0.9, filterCategoryBits: G.CAT.TERRAIN, filterMaskBits: 0xffff,
      userData: { kind: 'terrain', tower: true },
    });
    this.tower = tw;
    this.buildPlayer();
    this.layoutMenuScene();
    G.UI && G.UI.onScene && G.UI.onScene();
  };

  Game.applyStats = function () {
    const S = G.Save;
    this.stats = {
      maxHp: S.value('health'), maxSta: S.value('stamina'), regen: S.value('refresh'),
      pullRate: S.value('pull') * 0.45, dmg: S.value('damage'),
      lives: S.value('lives'), armor: S.value('armor'),
    };
  };

  Game.buildPlayer = function () {
    this.applyStats();
    const st = this.stats, lvl = st.armor;
    const armor = [{ part: 'head', kind: 'helmetHeavy', dur: 30 + 25 * lvl, absorb: Math.min(0.85, 0.3 + 0.07 * lvl), deflect: Math.min(0.5, 0.05 * lvl) }];
    if (lvl >= 2) armor.push({ part: 'uTorso', kind: 'chest', dur: 40 + 30 * (lvl - 2), absorb: Math.min(0.75, 0.25 + 0.06 * lvl), deflect: Math.min(0.4, 0.04 * lvl) });
    const skin = G.SKINS.find((s) => s.id === G.Save.d.skin) || G.SKINS[0];
    if (this.player) this.player.destroy();
    this.player = new G.Rig(this, { team: 'p', isPlayer: true, dir: 1, pose: 'stand', x: C.PLAYER_X, surfaceY: C.TOWER_TOP, hp: st.maxHp, armor, bowColor: skin.color });
    const p = this.player;
    p.sta = st.maxSta; p.lives = st.lives; p.regenDelay = 0; p.hpLag = p.hp;
    p.aimState = { active: false, pid: null, ax: 0, ay: 0, x: 0, y: 0, phi: 0.35, charge: 0, drawing: false };
    p.jumpCd = 0;
    this.slot = 0;
    this.syncSlots();
  };

  Game.rebuildPlayer = function () { this.buildPlayer(); };

  Game.syncSlots = function () {
    this.slots = G.Save.activeSlots();
    if (this.slot >= this.slots.length) this.slot = 0;
    this.player.arrowType = this.slots[this.slot];
    if (G.UI && G.UI.ready) G.UI.buildSlots();
  };
  Game.selectSlot = function (i) {
    if (i < 0 || i >= this.slots.length || i === this.slot) return;
    this.slot = i; this.player.arrowType = this.slots[i]; G.Audio.click(); G.buzz(8);
    const h = this.player.head.getPosition();
    this.popups = this.popups.filter((q) => !q.slot);
    this.popups.push({ x: h.x, y: h.y + 0.9, text: G.ARROW_BY_ID[this.slots[i]].name, t: 0.9, max: 0.9, size: 0.8, slot: true });
    if (G.UI && G.UI.ready) G.UI.syncSlotActive();
  };

  // menu: one target dummy enemy next to the menu column
  Game.layoutMenuScene = function () {
    // remove existing menu enemies and recreate at the right place
    for (const e of this.enemies) this.removeEnemy(e);
    this.enemies.length = 0;
    const L = G.LAYOUTS[0];
    this.spawnEnemy('plain', L, this.viewW * 0.7, 2.9, { frozen: true, grace: 0 });
  };

  /* ------------------------------------------------------------ platforms & enemies */
  Game.makePlatform = function (layout, ax, ay) {
    const blocks = [];
    for (const [gx, gy] of layout.blocks) {
      const B = C.BLOCK;
      const b = this.world.createBody({ type: 'static', position: V(ax + gx * B, ay - B / 2 + gy * B) });
      b.createFixture({
        shape: new pl.Box(B / 2, B / 2), density: 2, friction: 0.9, restitution: 0.1,
        filterCategoryBits: G.CAT.TERRAIN, filterMaskBits: 0xffff,
        userData: { kind: 'terrain', block: true },
      });
      blocks.push(b);
    }
    const p = { blocks, collapsed: false, alpha: 0, layout };
    this.platforms.push(p);
    return p;
  };

  Game.collapsePlatform = function (p) {
    if (p.collapsed) return;
    p.collapsed = true;
    for (const b of p.blocks) {
      b.setType('dynamic'); b.setAwake(true);
      b.setLinearVelocity(V(rand(-2, 2), rand(0.5, 3)));
      b.setAngularVelocity(rand(-3, 3));
      b.setLinearDamping(0.02);
    }
    G.Audio.rumble();
    this.shake = Math.max(this.shake, 0.25);
    for (const b of p.blocks) { const q = b.getPosition(); for (let i = 0; i < 6; i++) this.addPart(q.x + rand(-.5, .5), q.y + rand(-.4, .4), rand(-1.5, 1.5), rand(0, 2), rand(0.5, 1.1), rand(0.05, 0.12), '#8a8a8a', 'dust', 2); }
  };

  Game.removeEnemy = function (e) {
    if (e.platform) {
      const set = new Set(e.platform.blocks);
      this.stuckT = this.stuckT.filter((s) => !set.has(s.body));
      for (const b of e.platform.blocks) this.world.destroyBody(b);
      e.platform.blocks.length = 0; this.platforms = this.platforms.filter((p) => p !== e.platform);
    }
    e.rig.destroy();
  };

  Game.spawnEnemy = function (type, layout, ax, ay, o) {
    o = o || {};
    const T = G.ENEMY_TYPES[type], ws = this.waveSpec(this.wave);
    const platform = this.makePlatform(layout, ax, ay);
    platform.alpha = 0;
    const hp = Math.round(T.hp * (o.frozen ? 1 : ws.hpScale));
    const rig = new G.Rig(this, {
      team: 'e', dir: -1, pose: layout.pose, x: ax + (layout.standOffset || 0), surfaceY: ay, hp,
      armor: T.armor.map((a) => Object.assign({}, a, { dur: Math.round(a.dur * (o.frozen ? 1 : ws.hpScale)) })),
      alpha: 0,
    });
    const e = {
      rig, platform, type, state: 'idle', timer: o.grace !== undefined ? o.grace : rand(1.2, 3), frozen: !!o.frozen,
      drawT: 0, drawDur: 1, speed: 30, phi: Math.PI, dead: false, spawnT: 0,
      aimTarget: 'torso',
    };
    rig.enemy = e; this.enemies.push(e);
    return e;
  };

  Game.waveSpec = function (n) {
    return {
      count: n >= 25 ? 2 : 1,
      lightP: clamp((n - 1) * 0.12, 0, 0.5), heavyP: clamp((n - 3) * 0.07, 0, 0.45),
      err: Math.max(0.8, 7 - 0.45 * n) * Math.PI / 180,
      reload: [Math.max(2.0, 4.4 - 0.18 * n), Math.max(3.0, 6.2 - 0.25 * n)],
      speed: [Math.min(13, 10.5 + 0.08 * n), Math.min(15, 12.5 + 0.1 * n)],
      hpScale: 1 + 0.05 * (n - 1),
      dmg: 10 + 1.1 * n,
      drawDur: Math.max(0.9, 1.45 - 0.035 * n),
    };
  };

  Game.spawnWave = function (n) {
    const ws = this.waveSpec(n);
    const spots = [];
    const x0 = Math.max(C.TOWER_X1 + 3.2, this.viewW * 0.45), x1 = Math.max(x0 + 2, this.viewW * 0.86 - 1.2);
    for (let i = 0; i < ws.count; i++) {
      let best = null;
      for (let tries = 0; tries < 40; tries++) {
        const ax = rand(x0, x1), ay = rand(0.8, 5.6);
        if (spots.every((s) => Math.abs(s.ax - ax) > 4.2 || Math.abs(s.ay - ay) > 3.0)) { best = { ax, ay }; break; }
      }
      if (!best) best = { ax: rand(x0, x1), ay: rand(0.8, 5.6) };
      spots.push(best);
    }
    spots.forEach((s, i) => {
      const r = Math.random();
      const type = r < ws.heavyP ? 'heavy' : r < ws.heavyP + ws.lightP ? 'light' : 'plain';
      let layout = pick(G.LAYOUTS);
      if (layout.id === 'stairs' && s.ay < 1.8) layout = G.LAYOUTS[0];
      this.spawnEnemy(type, layout, s.ax, s.ay, { grace: rand(0.9, 1.7) + i * 0.8 });
      if (type !== 'plain') this.tip('armor', 'Helmets block arrows — the <em>grey bar</em> above the health bar is their armor. <em>SHOT</em> arrows shatter it fast');
    });
    this.banner('WAVE ' + n, n % 5 === 0 ? 1.15 : 0.8);
    if (n % 5 === 0) G.Audio.wave();
  };

  Game.banner = function (text, size) { this.msgs = this.msgs.filter((m) => m.t < m.max * 0.5); this.msgs.push({ text, t: 2, max: 2, size: size || 1 }); };

  // one-time contextual tip (remembered in the save)
  Game.tip = function (id, html) {
    const S = G.Save.d;
    if (S.tips[id] || this.tutorial) return;
    S.tips[id] = 1; G.Save.save();
    G.UI.toast(html, { dur: 4, queue: true });
  };

  /* ------------------------------------------------------------ run flow */
  // how: 'play' (PLAY button) or 'shot' (fired at the target from the home screen)
  Game.startRun = function (how) {
    if (this.state !== 'menu') return;
    this.state = 'run';
    this.run.startSkulls = G.Save.d.skulls;
    G.UI.closeDrawer();
    if (!G.Save.d.tutorialDone) {
      // first run: wave 1 is a target dummy that never shoots back, with coaching on screen
      this.tutorial = { step: how === 'shot' ? 'hit' : 'draw', misses: 0, msg: null, bodyHits: 0 };
    } else {
      for (const e of this.enemies) { e.frozen = false; e.timer = rand(1.8, 3); }
      this.banner('WAVE 1', 0.8);
      if (this.slots.length > 1) this.tip('slots', 'Tap the arrow buttons by JUMP (or keys <em>1–' + this.slots.length + '</em>) to switch arrows');
    }
    G.UI.onRunStart();
  };

  Game.finishTutorial = function (skipped) {
    if (!this.tutorial) return;
    this.tutorial = null;
    G.Save.d.tutorialDone = true; G.Save.save();
    for (const e of this.enemies) { e.frozen = false; e.timer = rand(1.8, 3); }
    if (skipped) G.UI.toast('Tutorial skipped — enemies shoot back now!');
    else { this.banner('NICE SHOT!', 1); G.UI.toast('Now they shoot back. Survive the waves!', { dur: 3 }); }
  };
  Game.skipTutorial = function () { this.finishTutorial(true); };

  Game.quitRun = function () {
    if (this.state === 'over') return;
    if (this.player.alive) this.state = 'over';
    this.timeScale = 1;
    this.endRun();
  };

  Game.endRun = function () {
    const S = G.Save.d;
    const newBest = this.run.wave > S.bestWave && S.bestWave > 0;
    S.bestWave = Math.max(S.bestWave, this.run.wave);
    if (this.run.kills > 0) {
      S.lastRunT = Date.now();
      S.leaders.push({ kills: this.run.kills, wave: this.run.wave, t: S.lastRunT });
      S.leaders.sort((a, b) => b.kills - a.kills || b.wave - a.wave);
      S.leaders.length = Math.min(S.leaders.length, 10);
    }
    G.Save.save();
    G.UI.onGameOver(this.run, { newBest });
  };

  Game.toMenu = function () {
    this.newScene();
    G.UI.onMenu();
  };

  Game.addSkulls = function (n, x, y) {
    G.Save.d.skulls += n; this.run.skulls += n;
    if (x !== undefined) this.popups.push({ x, y, text: '+' + n, t: 1.1, max: 1.1, skull: true });
    G.UI.updateHud();
  };

  Game.killRig = function (rig, byFall) {
    if (!rig.alive) return;
    if (rig.isPlayer) return this.playerDied();
    const e = rig.enemy;
    rig.die(); e.dead = true;
    e.platform.collapseT = 1.0;          // the stones hold a beat, then crumble
    const p = rig.pos();
    G.Audio.kill();
    this.run.kills++;
    const S = G.Save.d;
    S.score++;
    if (S.score >= C.SEASON_GOAL) {
      S.season++; S.score = 0; S.skulls += 100;
      this.banner('SEASON ' + (S.season - 1) + ' COMPLETE +100');
    }
    this.addSkulls(C.KILL_SKULLS, p.x, p.y + 1.2);
    G.UI.updateHud();
    this.timeScale = 0.35; this.slowT = 0.12;
    G.buzz([18, 40, 18]);
    if (this.tutorial) this.finishTutorial(false);
    for (const b of rig.balloons) this.popBalloon(rig, b);
    rig.balloons.length = 0;
    this.corpses.push({ rig, t: 9, e });
    this.enemies = this.enemies.filter((x) => x !== e);
    if (this.state === 'menu') this.startRun('shot');
  };

  Game.playerDied = function () {
    const p = this.player;
    if (p.lives > 0 && this.state !== 'dying') {
      p.lives--; p.hp = this.stats.maxHp; p.sta = this.stats.maxSta; p.invuln = 2;
      this.arrows = this.arrows.filter((a) => a.team !== 'e');
      this.aura(0, 'both'); this.banner('REVIVED');
      G.Audio.revive();
      return;
    }
    if (this.state === 'dying' || this.state === 'over') return;
    this.state = 'dying'; this.dyingT = 0.9; this.timeScale = 0.4;   // ~2.2 s of real-time slow motion
    p.die(); p.aimState.active = false;
    G.Audio.die(); G.buzz(120);
    this.shake = 0.6;
  };

  /* ------------------------------------------------------------ player controller */
  Game.jump = function () {
    const p = this.player;
    if (!p.alive || p.jumpCd > 0 || p.sta < 5) { if (p.alive && p.sta < 5) { G.Audio.deny(); this.noStamina(); } return; }
    p.sta -= 5; p.jumpCd = 0.55; p.regenDelay = 0.4;
    for (const n of G.RIG.PARTS) { const b = p.b[n], v = b.getLinearVelocity(); b.setLinearVelocity(V(v.x, Math.max(v.y, 8.5))); }
    G.Audio.jump();
    const q = p.pos();
    for (let i = 0; i < 6; i++) this.addPart(q.x + rand(-.4, .4), C.TOWER_TOP + 0.05, rand(-1.5, 1.5), rand(0.2, 1.4), rand(0.3, 0.6), rand(0.04, 0.09), '#9a9a9a', 'dust', 1);
  };

  // Drawing the bow: drag back from where you touched. Drag direction = angle, drag length = how far the
  // string is pulled (power). No charge timer: the string follows the finger (capped by PULL SPEED).
  Game.updatePlayer = function (dt) {
    const p = this.player, a = p.aimState, st = this.stats;
    if (!p.alive) return;
    p.jumpCd = Math.max(0, p.jumpCd - dt);
    const type = G.ARROW_BY_ID[p.arrowType] || G.ARROWS[0];
    if (a.active) {
      const target = a.target || 0;
      a.starved = false;
      if (target > a.charge) {
        const room = p.sta / (10 * type.sta);                 // stamina limits how far you can pull
        const inc = Math.min(target - a.charge, st.pullRate * dt, Math.max(0, room));
        a.charge += inc; p.sta -= inc * 10 * type.sta;
        if (inc > 0 && !a.drawing) { a.drawing = true; G.Audio.draw(); }
        if (room <= 0.001 && target - a.charge > 0.05) a.starved = true;
      } else a.charge = target;
      if (a.charge >= 0.995 && !a.full) { a.full = true; G.buzz(10); }
      else if (a.charge < 0.95) a.full = false;
      p.regenDelay = 0.5;
      const tut = this.tutorial;
      if (tut && tut.step === 'draw' && a.charge > 0.3) tut.step = 'release';
    } else a.charge = 0;
    // the "recent damage" chunk of the HP bar drains after the hit
    if (p.hp < p.hpLag) p.hpLag = Math.max(p.hp, p.hpLag - dt * Math.max(25, (p.hpLag - p.hp) * 2.5)); else p.hpLag = p.hp;
    if (p.sta < 12 && this.state === 'run') this.tip('stamina', 'Out of stamina? It refills when you stop drawing — or shoot a <em>green apple</em>');
    p.sta = clamp(p.sta, 0, st.maxSta);
    if (!a.active) {
      p.regenDelay -= dt;
      if (p.regenDelay <= 0) p.sta = Math.min(st.maxSta, p.sta + st.regen * dt);
    }
    if (a.active) p.setAim(a.phi, a.charge);
    else p.setAim(a.phi * 0.5 + 0.1, 0);
    p.aim.phi += p.aimErr;
  };

  // player launch speed for a given draw (0..1)
  Game.arrowSpeed = function (charge) { return lerp(5, 14.5, Math.pow(Math.max(0, charge), 0.8)); };

  Game.noStamina = function () {
    this.staFlash = 1;
    const h = this.player.head.getPosition();
    if (!this.popups.some((q) => q.nosta)) this.popups.push({ x: h.x, y: h.y + 0.8, text: 'NO STAMINA', t: 0.9, max: 0.9, size: 0.7, color: '#5DADE2', nosta: true });
  };

  Game.fullDraw = function () { return Math.max(70, this.H * 0.24); };  // drag this far (px) for a full draw

  Game.beginAim = function (pid, x, y) {
    const a = this.player.aimState;
    if (!this.player.alive || this.modal) return;
    if (this.player.sta < 4) { G.Audio.deny(); this.noStamina(); }
    a.active = true; a.pid = pid; a.ax = x; a.ay = y; a.x = x; a.y = y; a.charge = 0; a.target = 0; a.drawing = false; a.full = false; a.starved = false;
  };
  Game.moveAim = function (x, y) {
    const a = this.player.aimState; a.x = x; a.y = y;
    const full = this.fullDraw();
    const sgn = G.Save.d.settings.aimMode === 'push' ? -1 : 1;   // pull back (slingshot) or push towards the target
    let dx = sgn * (a.ax - x), dy = sgn * (y - a.ay);
    const len = Math.hypot(dx, dy);
    if (len > full) {                      // past full draw the touch point trails the finger
      const k = (len - full) / len;
      a.ax -= sgn * dx * k; a.ay += sgn * dy * k; dx = sgn * (a.ax - x); dy = sgn * (y - a.ay);
    }
    a.target = clamp(Math.hypot(dx, dy) / full, 0, 1);
    if (Math.hypot(dx, dy) > 8) {
      const sens = G.Save.d.settings.sens;
      a.phi = clamp(Math.atan2(dy * sens, dx), -0.7, 1.5);
    }
  };
  Game.releaseAim = function () {
    const p = this.player, a = p.aimState;
    if (!a.active) return;
    a.active = false;
    const fired = a.charge >= 0.08 && p.alive;
    if (fired) this.playerFire(a.charge);
    const tut = this.tutorial;
    if (tut) { if (fired) { if (tut.step !== 'hit') tut.step = 'hit'; } else if (tut.step === 'release') tut.step = 'draw'; }
    a.charge = 0; a.target = 0; a.drawing = false; a.full = false;
  };

  /* ------------------------------------------------------------ enemy AI */
  // ballistic solver: launch angle (world, enemy faces left) to hit target from nock point at speed v
  Game.solveAngle = function (sx, sy, tx, ty, v) {
    const g = C.ARROW_G, dx = Math.abs(tx - sx), dy = ty - sy;
    const disc = v * v * v * v - g * (g * dx * dx + 2 * dy * v * v);
    let th;
    if (disc < 0) th = Math.PI / 4;
    else th = Math.atan((v * v - Math.sqrt(disc)) / (g * dx));
    return tx < sx ? Math.PI - th : th;
  };

  Game.updateEnemy = function (e, dt) {
    const rig = e.rig, ws = this.waveSpec(this.state === 'menu' ? 1 : this.wave);
    if (e.spawnT < 0.5) { e.spawnT += dt; rig.alpha = platformAlpha(e.spawnT / 0.5); e.platform.alpha = rig.alpha; }
    if (!rig.alive) return;
    // fell into the abyss (balloon popped, knocked off...) counts as a kill
    if (rig.pos().y < -3) { this.killRig(rig, true); return; }
    const player = this.player;
    const target = player.alive ? player.pos() : { x: C.PLAYER_X, y: C.TOWER_TOP + 1.2 };
    const disabled = rig.stun > 0 || rig.lostFooting || !rig.alive;
    const nock = rig.hand('bow');
    if (e.frozen || disabled || !player.alive || this.state === 'between') {
      if (e.state === 'draw') { e.state = 'idle'; e.timer = 0.8; }
      if (!disabled) { rig.setAim(this.solveAngle(nock.x, nock.y, target.x, target.y, 30) - 0.0, 0); } else rig.clearAim();
      return;
    }
    if (e.state === 'idle') {
      rig.setAim(this.solveAngle(nock.x, nock.y, target.x, target.y, 30), 0);
      e.timer -= dt;
      if (e.timer <= 0 && e.spawnT >= 0.5) {
        e.state = 'draw'; e.drawT = 0; e.drawDur = ws.drawDur * rand(0.9, 1.2);
        this.tip('jump', '<em>!</em> means an enemy is drawing — tap <em>JUMP</em> to dodge (costs 5 stamina)');
        e.speed = rand(ws.speed[0], ws.speed[1]);
        e.aimTarget = Math.random() < 0.3 ? 'head' : 'torso';
      }
    } else if (e.state === 'draw') {
      e.drawT += dt;
      const tpos = e.aimTarget === 'head' ? player.head.getPosition() : player.torso.getPosition();
      e.phi = this.solveAngle(nock.x, nock.y, tpos.x, tpos.y, e.speed);
      rig.setAim(e.phi, clamp(e.drawT / e.drawDur, 0, 1));
      rig.aim.phi += rig.aimErr;
      if (e.drawT >= e.drawDur) {
        const phi = e.phi + G.gauss() * ws.err + rig.aimErr;
        const h = rig.hand('bow');
        this.fireArrow({ team: 'e', type: 'default', x: h.x + Math.cos(phi) * 0.2, y: h.y + Math.sin(phi) * 0.2, phi, speed: e.speed, dmg: ws.dmg, owner: rig });
        G.Audio.enemyRelease();
        e.state = 'idle'; e.timer = rand(ws.reload[0], ws.reload[1]);
      }
    }
  };
  function platformAlpha(t) { return clamp(t, 0, 1); }

  /* ------------------------------------------------------------ waves / flow update */
  Game.updateFlow = function (dt) {
    if (this.state === 'run') {
      if (this.enemies.length === 0 && this.spawnDelay <= 0) {
        this.spawnDelay = 2.6; this.state = 'between';
        if (!this.msgs.length) this.banner('WAVE ' + this.wave + ' CLEARED', 0.6);
      }
    } else if (this.state === 'between') {
      this.spawnDelay -= dt;
      if (this.spawnDelay <= 0) {
        this.wave++; this.run.wave = this.wave; G.UI.updateHud();
        this.state = 'run'; this.spawnWave(this.wave); this.spawnDelay = 0;
      }
    } else if (this.state === 'dying') {
      this.dyingT -= dt;
      if (this.dyingT <= 0) { this.state = 'over'; this.timeScale = 1; this.endRun(); }
    }
    // apples drift through the central airspace
    if (this.state === 'run' || this.state === 'between' || this.state === 'menu') {
      this.appleTimer -= dt;
      if (this.appleTimer <= 0 && this.apples.length < 2) {
        this.appleTimer = rand(6, 11);
        const r = Math.random();
        const type = r < 0.45 ? 'red' : r < 0.85 ? 'green' : 'gold';
        const x = rand(C.TOWER_X1 + 2, this.viewW * 0.6);
        this.apples.push({ x, y: rand(3.6, 7.6), y0: 0, type, t: 0, ph: rand(0, 6.28), vx: rand(-0.5, 0.3), life: 16 });
        if (this.state !== 'menu') this.tip('apple', 'Shoot apples: <em style="color:#E74C3C">red</em> heals, <em style="color:#58D68D">green</em> restores stamina, <em>gold</em> does both');
      }
    }
  };

  /* ------------------------------------------------------------ fixed step + per-frame */
  Game.step = function (dt) {
    this.time += dt;
    this.player.update(dt);
    for (const e of this.enemies) e.rig.update(dt);
    for (const c of this.corpses) c.rig.update(dt);
    this.updateArrows(dt);
    this.world.step(dt, 10, 8);
    if (this.slowT > 0) { this.slowT -= dt; if (this.slowT <= 0 && this.state !== 'dying') this.timeScale = 1; }
  };

  // variable-rate update (logic that doesn't need the fixed step)
  Game.frame = function (dt) {
    const rdt = Math.min(dt, 0.05);
    this.updatePlayer(rdt);
    for (const e of this.enemies.slice()) this.updateEnemy(e, rdt);
    this.updateFlow(rdt);
    this.updateStatus(rdt);
    this.updateApples(rdt);
    this.updateFx(rdt);
    this.shake = Math.max(0, this.shake - rdt * 1.5);
    this.hitFlash = Math.max(0, this.hitFlash - rdt * 2.2);
    this.staFlash = Math.max(0, this.staFlash - rdt * 2.5);
    if (this.tutorial && this.tutorial.msg) { this.tutorial.msg.t -= rdt; if (this.tutorial.msg.t <= 0) this.tutorial.msg = null; }
    this.updateThreat();
    G.UI.tick();
    this.player.update2 && this.player.update2(rdt);
    // housekeeping: corpses, falling blocks, debris
    for (let i = this.corpses.length - 1; i >= 0; i--) {
      const c = this.corpses[i]; c.t -= rdt;
      if (c.t <= 0 || c.rig.pos().y < -9) { this.removeEnemy(c.e); this.corpses.splice(i, 1); }
    }
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i]; d.life -= rdt;
      if (d.life <= 0 || d.body.getPosition().y < -9) { this.world.destroyBody(d.body); this.debris.splice(i, 1); }
    }
    for (const pf of this.platforms) if (pf.collapseT > 0) { pf.collapseT -= rdt; if (pf.collapseT <= 0) this.collapsePlatform(pf); }
    for (const m of this.msgs) m.t -= rdt;
    this.msgs = this.msgs.filter((m) => m.t > 0);
    this.saveT = (this.saveT || 0) + rdt;
    if (this.saveT > 4) { this.saveT = 0; G.Save.save(); }
  };

  // DoT / status ticks
  Game.updateStatus = function (dt) {
    const rigs = [this.player, ...this.enemies.map((e) => e.rig)];
    for (const r of rigs) {
      if (!r.alive) continue;
      if (r.poison) {
        r.poison.t -= dt; this.damage(r, r.poison.dps * dt, { dot: true }); this.dotNumber(r, r.poison.dps * dt, dt, '#58D68D');
        if (Math.random() < dt * 14) { const p = r.torso.getPosition(); this.addPart(p.x + rand(-.2, .2), p.y + rand(-.3, .5), rand(-.3, .3), rand(.5, 1.4), rand(.4, .8), rand(.04, .08), '#58D68D', 'dot', -1); }
        if (r.poison.t <= 0) r.poison = null;
      }
      if (r.burn) {
        r.burn.t -= dt; this.damage(r, r.burn.dps * dt, { dot: true }); this.dotNumber(r, r.burn.dps * dt, dt, '#F5B041');
        for (let i = 0; i < 2; i++) if (Math.random() < dt * 40) { const n = pick(G.RIG.PARTS), p = r.b[n].getPosition(); this.addPart(p.x + rand(-.1, .1), p.y + rand(-.1, .1), rand(-.4, .4), rand(1, 2.4), rand(.3, .6), rand(.05, .1), pick(['#E67E22', '#F5B041', '#E74C3C']), 'ember', -1); }
        if (r.burn.t <= 0) r.burn = null;
      }
      if (r.isPlayer && r.alive && !r.invuln && r.hp <= 0) this.killRig(r);
    }
  };

  // damage-over-time ticks are summed and shown as one number every ~0.6 s
  Game.dotNumber = function (r, amt, dt, color) {
    r.dotAcc = (r.dotAcc || 0) + amt;
    r.dotClock = (r.dotClock || 0) + dt;
    if (r.dotClock < 0.6 || r.dotAcc < 1 || !r.b.head) return;
    const h = r.head.getPosition();
    this.popups.push({ x: h.x + rand(-0.3, 0.3), y: h.y + 0.6, text: '-' + Math.round(r.dotAcc), t: 0.7, max: 0.7, size: 0.6, color });
    r.dotAcc = 0; r.dotClock = 0;
  };

  Game.popBalloon = function (rig, bl) {
    const b = rig.b[bl.part]; if (!b) return;
    const p = b.getWorldPoint(V(0, 0.9));
    G.Audio.pop();
    for (let i = 0; i < 14; i++) this.addPart(p.x, p.y, rand(-4, 4), rand(-3, 4), rand(.3, .7), rand(.05, .11), '#E67E22', 'dot', 4);
  };

  Game.aura = function (t, kind) { this.auras.push({ t: 0, max: 1.3, kind }); };

  // is an enemy arrow on course to hit the player? drives the pulsing JUMP button (0 = no, ->1 = imminent)
  Game.updateThreat = function () {
    let threat = 0;
    const p = this.player;
    if (p.alive && this.state !== 'menu') {
      const hd = p.head.getPosition(), tp = p.torso.getPosition(), pv = p.pos(), step = 0.03;
      for (const a of this.arrows) {
        if (a.team !== 'e' || !a.alive) continue;
        let x = a.x, y = a.y, vx = a.vx, vy = a.vy;
        for (let t = 0; t < 1.4; t += step) {
          vy -= C.ARROW_G * step; x += vx * step; y += vy * step;
          if (x < tp.x - 0.7 || y < C.Y_MIN) break;
          if (Math.abs(x - tp.x) < 0.45 && y > pv.y - 0.95 && y < hd.y + 0.4) { threat = Math.max(threat, 1 - t / 1.4); break; }
        }
      }
    }
    this.threat = threat;
  };
})(window.G);
