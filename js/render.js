/* All canvas drawing: background, stone, ragdolls, arrows, particles, diegetic tower HUD */
(function (G) {
  const Game = G.Game;
  const { C, clamp, mix } = G;
  const V = planck.Vec2;
  const RED = '#E74C3C', WHITE = '#FFFFFF', STONE = '#6B6B6B';

  /* ------------------------------------------------------------ arrow sprite (shared with menu previews) */
  // tip at (0,0), pointing +x, tail at (-len,0). Drawn in whatever coordinate system the caller set up.
  G.drawArrowShape = function (ctx, type, len) {
    len = len || 1;
    const col = {
      default: { head: '#FFFFFF', fl: '#FFFFFF' }, enemy: { head: '#FFFFFF', fl: '#E74C3C' }, poison: { head: '#2ECC71', fl: '#2ECC71' },
      electro: { head: '#FFF3B0', fl: '#F4D03F' }, fire: { head: '#E67E22', fl: '#E67E22' },
      balloon: { head: '#9A9A9A', fl: '#BDBDBD' }, shot: { head: '#F1C40F', fl: '#E74C3C' },
      minigun: { head: '#FFFFFF', fl: '#E67E22' },
    }[type] || { head: '#fff', fl: '#fff' };
    const s = type === 'minigun' ? 0.7 : 1;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 0.045 * s;
    ctx.beginPath(); ctx.moveTo(-len, 0); ctx.lineTo(-0.05, 0); ctx.stroke();
    // fletching
    ctx.fillStyle = col.fl; ctx.strokeStyle = col.fl; ctx.lineWidth = 0.03 * s;
    if (type === 'fire') {
      for (const k of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(-len + 0.02, 0);
        ctx.quadraticCurveTo(-len - 0.12 * s, 0.05 * k, -len - 0.2 * s, 0.14 * k * s);
        ctx.quadraticCurveTo(-len - 0.05 * s, 0.1 * k * s, -len + 0.2 * s, 0.01 * k);
        ctx.closePath(); ctx.fillStyle = k > 0 ? '#E67E22' : '#F5B041'; ctx.fill();
      }
    } else {
      for (const k of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-len + 0.0, 0); ctx.lineTo(-len - 0.1 * s, 0.1 * k * s); ctx.lineTo(-len + 0.12 * s, 0.1 * k * s); ctx.lineTo(-len + 0.24 * s, 0);
        ctx.closePath(); ctx.fill();
      }
    }
    // head
    ctx.fillStyle = col.head; ctx.strokeStyle = col.head;
    if (type === 'electro') {
      ctx.lineWidth = 0.05; ctx.beginPath();
      ctx.moveTo(-0.22, 0); ctx.lineTo(-0.12, 0.07); ctx.lineTo(-0.1, 0.01); ctx.lineTo(0.0, 0.08);
      ctx.moveTo(-0.22, 0); ctx.lineTo(-0.12, -0.07); ctx.lineTo(-0.1, -0.01); ctx.lineTo(0.0, -0.08);
      ctx.moveTo(-0.22, 0); ctx.lineTo(0.06, 0); ctx.stroke();
    } else if (type === 'balloon') {
      G.rrect(ctx, -0.32, -0.065, 0.32, 0.13, 0.065); ctx.fill();
      ctx.fillStyle = '#E67E22'; G.rrect(ctx, -0.12, -0.065, 0.12, 0.13, 0.065); ctx.fill();
    } else if (type === 'shot') {
      ctx.beginPath(); ctx.moveTo(0.06, 0); ctx.lineTo(-0.28, 0.13); ctx.lineTo(-0.2, 0); ctx.lineTo(-0.28, -0.13); ctx.closePath(); ctx.fill();
    } else {
      ctx.beginPath(); ctx.moveTo(0.02, 0); ctx.lineTo(-0.17 * s, 0.065 * s); ctx.lineTo(-0.17 * s, -0.065 * s); ctx.closePath(); ctx.fill();
    }
  };

  G.drawSkull = function (ctx, x, y, s, color) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = color || '#fff';
    ctx.beginPath(); ctx.arc(0, -0.1, 0.5, 0, Math.PI * 2); ctx.fill();
    G.rrect(ctx, -0.28, 0.2, 0.56, 0.4, 0.1); ctx.fill();
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.arc(-0.2, -0.08, 0.14, 0, 6.3); ctx.arc(0.2, -0.08, 0.14, 0, 6.3); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, 0.08); ctx.lineTo(-0.07, 0.22); ctx.lineTo(0.07, 0.22); ctx.fill();
    ctx.restore();
  };

  G.arrowPreview = function (canvas, type) {
    const c = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
    c.clearRect(0, 0, w, h);
    const len = type === 'minigun' ? 0.55 : 1;
    c.save(); c.translate(w * 0.5 + (len * w * 0.17), h / 2);
    const sc = w * 0.34; c.scale(sc, sc);
    if (type === 'minigun') {
      for (const o of [-0.17, 0, 0.17]) { c.save(); c.translate(0, o); c.rotate(o * 0.3); G.drawArrowShape(c, 'minigun', 0.8); c.restore(); }
    } else G.drawArrowShape(c, type, len);
    c.restore();
  };

  // square diagonal icon (thumb rail, loadout)
  G.arrowIcon = function (canvas, type) {
    const c = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
    c.clearRect(0, 0, w, h);
    const len = type === 'minigun' ? 0.8 : 1.15, sc = (w * 1.2) / (len + 0.45);
    c.save(); c.translate(w / 2, h / 2); c.rotate(-Math.PI / 4); c.scale(sc, sc); c.translate(len / 2 - 0.02, 0);
    if (type === 'minigun') {
      for (const o of [-0.16, 0, 0.16]) { c.save(); c.translate(-Math.abs(o) * 0.4, o); G.drawArrowShape(c, 'minigun', len); c.restore(); }
    } else G.drawArrowShape(c, type, len);
    c.restore();
  };

  /* ------------------------------------------------------------ background */
  Game.bgInit = function () {
    this.bgSquares = []; this.snow = [];
    for (let i = 0; i < 12; i++) this.bgSquares.push({ x: Math.random(), y: Math.random(), s: 60 + Math.random() * 160, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.12, d: 0.2 + Math.random() * 0.6 });
    for (let i = 0; i < 80; i++) this.snow.push({ x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 1.6, vy: 6 + Math.random() * 14, vx: -4 - Math.random() * 6, a: 0.2 + Math.random() * 0.5 });
  };

  Game.drawBackground = function (ctx) {
    const W = this.W, H = this.H, t = this.time;
    ctx.fillStyle = '#333333'; ctx.fillRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(58,58,58,0)'); g.addColorStop(1, 'rgba(20,20,20,0.5)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    for (const q of this.bgSquares) {
      const x = ((q.x * W * 1.4 - t * 6 * q.d) % (W * 1.4) + W * 1.4) % (W * 1.4) - W * 0.2, y = q.y * H;
      ctx.save(); ctx.translate(x, y); ctx.rotate(q.r + t * q.vr);
      ctx.fillStyle = 'rgba(66,66,66,' + (0.35 + q.d * 0.3) + ')';
      ctx.fillRect(-q.s / 2, -q.s / 2, q.s, q.s);
      ctx.restore();
    }
    for (const s of this.snow) {
      const x = ((s.x * W + s.vx * t) % W + W) % W, y = ((s.y * H + s.vy * t) % H + H) % H;
      ctx.fillStyle = 'rgba(255,255,255,' + s.a * 0.6 + ')';
      ctx.beginPath(); ctx.arc(x, y, s.r, 0, 6.3); ctx.fill();
    }
  };

  /* ------------------------------------------------------------ stone */
  function block(ctx, w, h, alpha, tone) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = tone || STONE; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fillRect(-w / 2, h / 2 - 0.06, w, 0.06);
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(-w / 2, -h / 2, w, 0.05); ctx.fillRect(w / 2 - 0.04, -h / 2, 0.04, h);
    ctx.globalAlpha = 1;
  }
  G.HUD_FONT = 'Rye, "Rockwell Extra Bold", Rockwell, Georgia, serif';

  // the tower: three columns of square stones with merlons on the outer corners
  Game.drawTower = function (ctx) {
    const x0 = C.TOWER_X0, x1 = C.TOWER_X1, top = C.TOWER_TOP, w = (x1 - x0) / 3;
    for (let y = top; y > C.Y_MIN - w; y -= w) {
      for (let i = 0; i < 3; i++) {
        ctx.save(); ctx.translate(x0 + w * (i + 0.5), y - w / 2);
        block(ctx, w - 0.03, w - 0.03, 1, '#6E6E6E'); ctx.restore();
      }
    }
    ctx.fillStyle = '#6E6E6E';
    ctx.fillRect(x0, top - 0.02, 0.42, 0.36); ctx.fillRect(x1 - 0.42, top - 0.02, 0.42, 0.36);
    ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fillRect(x0, top + 0.28, 0.42, 0.06); ctx.fillRect(x1 - 0.42, top + 0.28, 0.42, 0.06);
  };

  Game.drawPlatforms = function (ctx) {
    const B = C.BLOCK;
    for (const p of this.platforms) {
      for (const b of p.blocks) {
        const q = b.getPosition();
        ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(b.getAngle());
        block(ctx, B - 0.02, B - 0.02, p.alpha, '#666666');
        ctx.restore();
      }
    }
  };

  /* ------------------------------------------------------------ ragdolls */
  function bodyFrame(ctx, b, fn) {
    const p = b.getPosition();
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(b.getAngle()); fn(); ctx.restore();
  }

  Game.drawRig = function (ctx, rig) {
    if (!rig.b.head) return;
    const D = G.RIG.DIM, b = rig.b;
    ctx.globalAlpha = rig.alpha;
    const col = (n, back) => mix(back ? '#C9C9C9' : '#F2F2F2', RED, rig.tint[n]);
    const capsule = (n, back) => bodyFrame(ctx, b[n], () => {
      const d = D[n]; ctx.fillStyle = col(n, back); G.rrect(ctx, -d.hw, -d.hh - d.hw * 0.4, d.hw * 2, d.hh * 2 + d.hw * 0.8, d.hw); ctx.fill();
    });
    // back limbs, core, front limbs (painter's order)
    capsule('uArmR', true); capsule('lArmR', true); capsule('uLegR', true); capsule('lLegR', true);
    capsule('uLegL'); capsule('lLegL');
    capsule('pelvis'); capsule('uTorso');
    bodyFrame(ctx, b.head, () => { ctx.fillStyle = col('head'); ctx.beginPath(); ctx.arc(0, 0, D.head.r, 0, 6.3); ctx.fill(); });
    for (const a of rig.armor) if (a.worn) this.drawArmor(ctx, rig, a);
    this.drawBow(ctx, rig);
    capsule('uArmL'); capsule('lArmL');
    for (const s of rig.stuck) this.drawStuck(ctx, s);
    for (const bl of rig.balloons) this.drawBalloon(ctx, rig, bl);
    ctx.globalAlpha = 1;
    // floating health bar tracks the head's position and tilt
    if (rig.alive && !rig.isPlayer) {
      bodyFrame(ctx, b.head, () => {
        const w = 0.9, h = 0.16, y = D.head.r + 0.42;
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(-w / 2 - 0.035, y - 0.035, w + 0.07, h + 0.07);
        ctx.fillStyle = '#5a1a1e'; ctx.fillRect(-w / 2, y, w, h);
        ctx.fillStyle = '#E2323C'; ctx.fillRect(-w / 2, y, w * clamp(rig.hp / rig.maxHp, 0, 1), h);
        // armor durability: grey strip above the health bar, shrinks as the helmet / chest plate takes hits
        let dur = 0, max = 0;
        for (const a of rig.armor) { max += a.maxDur; if (a.worn) dur += Math.max(0, a.dur); }
        if (dur > 0) {
          ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(-w / 2 - 0.035, y + h + 0.035, w + 0.07, 0.1);
          ctx.fillStyle = '#B8B8B8'; ctx.fillRect(-w / 2, y + h + 0.06, w * clamp(dur / max, 0, 1), 0.05);
        }
        if (rig.poison) { ctx.fillStyle = '#58D68D'; ctx.fillRect(-w / 2, y - 0.07, w * clamp(rig.poison.t / 5, 0, 1), 0.04); }
        if (rig.burn) { ctx.fillStyle = '#E67E22'; ctx.fillRect(-w / 2, y - 0.07, w * clamp(rig.burn.t / 3.2, 0, 1), 0.04); }
      });
    }
    if (rig.stun > 0 && rig.alive) {
      const p = rig.head.getPosition();
      ctx.strokeStyle = '#F4D03F'; ctx.lineWidth = 0.06; ctx.beginPath();
      for (let i = 0; i < 3; i++) { const a = this.time * 8 + i * 2.1; ctx.moveTo(p.x + Math.cos(a) * 0.4, p.y + 0.45 + Math.sin(a) * 0.15); ctx.lineTo(p.x + Math.cos(a + 0.5) * 0.52, p.y + 0.45 + Math.sin(a + 0.5) * 0.22); }
      ctx.stroke();
    }
  };

  // great helm (player: eye slits + breathing holes, heavy enemy: crusader cross), kettle hat, plated chest
  Game.drawArmor = function (ctx, rig, a) {
    const flash = a.flash > 0, body = rig.b[a.part];
    const steel = flash ? '#FFFFFF' : '#8C8C8C', light = flash ? '#FFFFFF' : '#A6A6A6', dark = '#3A3A3A';
    bodyFrame(ctx, body, () => {
      ctx.scale(rig.dir, 1);
      if (a.kind === 'helmetHeavy') {
        ctx.fillStyle = steel; G.rrect(ctx, -0.3, -0.27, 0.6, 0.6, 0.2); ctx.fill();
        ctx.fillStyle = light; G.rrect(ctx, -0.3, 0.08, 0.6, 0.25, 0.16); ctx.fill();     // domed top
        ctx.fillStyle = dark; G.rrect(ctx, -0.04, -0.02, 0.33, 0.1, 0.04); ctx.fill();    // visor band
        if (rig.isPlayer) {
          ctx.fillStyle = '#EDEDED'; ctx.fillRect(0.03, 0.02, 0.1, 0.025); ctx.fillRect(0.17, 0.02, 0.1, 0.025);
          ctx.fillStyle = dark; for (const [hx, hy] of [[0.06, -0.12], [0.13, -0.12], [0.2, -0.12], [0.09, -0.19], [0.16, -0.19]]) { ctx.beginPath(); ctx.arc(hx, hy, 0.025, 0, 6.3); ctx.fill(); }
        } else {
          ctx.fillStyle = flash ? '#fff' : '#F39C12';
          ctx.fillRect(0.1, -0.26, 0.08, 0.5); ctx.fillRect(-0.08, -0.01, 0.38, 0.08);   // crusader cross
        }
      } else if (a.kind === 'helmetLight') {
        ctx.fillStyle = steel;
        ctx.beginPath(); ctx.moveTo(-0.33, 0.03); ctx.quadraticCurveTo(-0.24, 0.42, 0.02, 0.5); ctx.quadraticCurveTo(0.26, 0.42, 0.33, 0.03); ctx.closePath(); ctx.fill();
        ctx.fillStyle = light; ctx.fillRect(-0.36, 0.0, 0.72, 0.07);
        ctx.fillStyle = dark; ctx.fillRect(-0.36, -0.02, 0.72, 0.025);
      } else if (a.kind === 'chest') {
        // segmented plates (abs) like the reference armor upgrade
        ctx.fillStyle = flash ? '#fff' : '#D2D2D2';
        G.rrect(ctx, -0.27, 0.06, 0.54, 0.26, 0.12); ctx.fill();
        for (let r = 0; r < 3; r++) for (const sx of [-0.12, 0.12]) { G.rrect(ctx, sx - 0.11, -0.04 - r * 0.12, 0.22, 0.1, 0.05); ctx.fill(); }
        ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 0.015;
        for (let r = 0; r < 3; r++) for (const sx of [-0.12, 0.12]) { G.rrect(ctx, sx - 0.11, -0.04 - r * 0.12, 0.22, 0.1, 0.05); ctx.stroke(); }
      }
    });
  };

  // thick orange recurve; string pulled to the draw hand
  Game.drawBow = function (ctx, rig) {
    if (!rig.alive || !rig.b.lArmL) return;
    const s = rig.shoulder(), h = rig.hand('bow'), dh = rig.hand('draw');
    const ang = Math.atan2(h.y - s.y, h.x - s.x);
    const pull = rig.aim ? rig.aim.pull : 0;
    ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(ang);
    const dx = dh.x - h.x, dy = dh.y - h.y, c = Math.cos(-ang), sn = Math.sin(-ang);
    let nx = dx * c - dy * sn, ny = dx * sn + dy * c;
    nx = clamp(nx, -0.9, 0); ny = clamp(ny, -0.35, 0.35);
    const L = 0.95, bend = 0.16 * pull, tip = -0.02 - bend;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(255,214,150,0.95)'; ctx.lineWidth = 0.03;
    const sx = rig.aim && pull > 0.02 ? nx : tip - 0.02, sy = rig.aim && pull > 0.02 ? ny : 0;
    ctx.beginPath(); ctx.moveTo(tip, L); ctx.lineTo(sx, sy); ctx.lineTo(tip, -L); ctx.stroke();
    ctx.strokeStyle = rig.bowColor; ctx.lineWidth = 0.11;
    ctx.beginPath(); ctx.moveTo(tip, L); ctx.bezierCurveTo(0.12, L * 0.85, 0.42 - bend, 0.45, 0.18, 0);
    ctx.bezierCurveTo(0.42 - bend, -0.45, 0.12, -L * 0.85, tip, -L); ctx.stroke();
    ctx.lineWidth = 0.17; ctx.beginPath(); ctx.moveTo(0.15, 0.2); ctx.lineTo(0.15, -0.2); ctx.stroke();   // grip
    ctx.fillStyle = rig.bowColor; for (const k of [1, -1]) { ctx.beginPath(); ctx.arc(tip, L * k, 0.07, 0, 6.3); ctx.fill(); }
    if (rig.aim && pull > 0.02) {
      const tipx = 0.32, ex = tipx - nx, ey = -ny, len = Math.hypot(ex, ey);
      ctx.save(); ctx.translate(tipx, 0); ctx.rotate(Math.atan2(ey, ex));
      G.drawArrowShape(ctx, rig.isPlayer ? rig.arrowType : 'enemy', Math.max(0.3, len));
      ctx.restore();
    }
    ctx.restore();
  };

  Game.drawStuck = function (ctx, s) {
    const w = s.body.getWorldPoint(planck.Vec2(s.lx, s.ly));
    ctx.save(); ctx.translate(w.x, w.y); ctx.rotate(s.body.getAngle() + s.la);
    G.drawArrowShape(ctx, s.type, s.len);
    ctx.restore();
  };

  Game.drawBalloon = function (ctx, rig, bl) {
    const b = rig.b[bl.part]; if (!b) return;
    const p = b.getPosition(), t = this.time;
    const r = 0.34 * bl.infl, cx = p.x + Math.sin(t * 2 + p.x) * 0.15, cy = p.y + 0.9 + 0.4 * bl.infl;
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 0.02;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.quadraticCurveTo(p.x + 0.1, (p.y + cy) / 2, cx, cy - r); ctx.stroke();
    ctx.fillStyle = bl.t < 1.2 && Math.floor(t * 12) % 2 ? '#fff' : '#E67E22';
    ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.88, r, 0, 0, 6.3); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(cx - r * 0.3, cy + r * 0.3, r * 0.2, r * 0.3, 0.4, 0, 6.3); ctx.fill();
  };

  Game.drawDebris = function (ctx) {
    for (const d of this.debris) {
      const p = d.body.getPosition();
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(d.body.getAngle());
      if (d.kind === 'bow') {
        ctx.strokeStyle = d.color; ctx.lineWidth = 0.11; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, 0.95); ctx.bezierCurveTo(0.14, 0.8, 0.42, 0.45, 0.18, 0); ctx.bezierCurveTo(0.42, -0.45, 0.14, -0.8, 0, -0.95); ctx.stroke();
      } else {
        ctx.scale(d.dir, 1);
        const flash = false; ctx.fillStyle = '#9A9A9A';
        ctx.fillStyle = '#8C8C8C';
        if (d.piece === 'helmetHeavy') { G.rrect(ctx, -0.3, -0.3, 0.6, 0.6, 0.2); ctx.fill(); ctx.fillStyle = '#3A3A3A'; ctx.fillRect(-0.04, -0.03, 0.33, 0.1); }
        else if (d.piece === 'helmetLight') { ctx.beginPath(); ctx.moveTo(-0.33, -0.2); ctx.quadraticCurveTo(-0.24, 0.2, 0.02, 0.27); ctx.quadraticCurveTo(0.26, 0.2, 0.33, -0.2); ctx.closePath(); ctx.fill(); }
        else { ctx.fillStyle = '#D2D2D2'; G.rrect(ctx, -0.27, -0.3, 0.54, 0.6, 0.12); ctx.fill(); }
      }
      ctx.restore();
    }
  };

  /* ------------------------------------------------------------ projectiles, particles, apples, auras */
  Game.drawArrows = function (ctx) {
    for (const a of this.arrows) {
      if (a.trail.length > 3) {
        ctx.lineCap = 'round';
        for (let i = 2; i < a.trail.length; i += 2) {
          const k = i / a.trail.length;
          ctx.strokeStyle = (a.look === 'enemy' ? 'rgba(255,110,95,' + 0.38 * k : 'rgba(255,255,255,' + 0.22 * k) + ')'; ctx.lineWidth = 0.06 * k + 0.01;
          ctx.beginPath(); ctx.moveTo(a.trail[i - 2], a.trail[i - 1]); ctx.lineTo(a.trail[i], a.trail[i + 1]); ctx.stroke();
        }
      }
      ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(Math.atan2(a.vy, a.vx));
      if (a.team === 'e') { ctx.globalAlpha = 1; }
      G.drawArrowShape(ctx, a.look || a.type, a.len);
      ctx.restore();
    }
    for (const s of this.stuckT) this.drawStuck(ctx, s);
  };

  function star(ctx, x, y, r, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.lineTo(Math.cos(a + Math.PI / 4) * r * 0.25, Math.sin(a + Math.PI / 4) * r * 0.25);
    }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }

  Game.drawParts = function (ctx) {
    for (const p of this.parts) {
      const k = clamp(p.life / p.max, 0, 1);
      switch (p.kind) {
        case 'blood':
          ctx.globalAlpha = clamp(p.life * 1.5, 0, 1); ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 6.3); ctx.fill(); break;
        case 'spark':
          ctx.globalAlpha = k; ctx.strokeStyle = p.color; ctx.lineWidth = p.size * 0.7; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); ctx.stroke(); break;
        case 'star':
          ctx.globalAlpha = k; ctx.fillStyle = p.color; star(ctx, p.x, p.y, p.size * (0.6 + k * 0.6), p.rot + p.life * 6); break;
        case 'ember': case 'dot': case 'dust':
          ctx.globalAlpha = k * (p.kind === 'dust' ? 0.5 : 0.95); ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (p.kind === 'dust' ? 2 - k : 0.4 + k * 0.6), 0, 6.3); ctx.fill(); break;
      }
    }
    ctx.globalAlpha = 1;
  };

  Game.drawApples = function (ctx) {
    for (const a of this.apples) {
      const fade = clamp(a.life, 0, 1) * clamp(a.t * 2, 0, 1);
      const body = { red: '#E74C3C', green: '#58D68D', gold: '#F4D03F' }[a.type];
      ctx.globalAlpha = fade;
      const g = ctx.createRadialGradient(a.x, a.y, 0.2, a.x, a.y, 0.95);
      g.addColorStop(0, body + '55'); g.addColorStop(1, body + '00');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(a.x, a.y, 0.95, 0, 6.3); ctx.fill();
      ctx.fillStyle = body; ctx.beginPath(); ctx.arc(a.x - 0.12, a.y, 0.33, 0, 6.3); ctx.arc(a.x + 0.12, a.y, 0.33, 0, 6.3); ctx.fill();
      ctx.beginPath(); ctx.arc(a.x, a.y - 0.05, 0.38, 0, 6.3); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.ellipse(a.x - 0.2, a.y + 0.14, 0.07, 0.12, 0.5, 0, 6.3); ctx.fill();
      ctx.strokeStyle = '#7b5a3a'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(a.x, a.y + 0.33); ctx.lineTo(a.x + 0.05, a.y + 0.5); ctx.stroke();
      ctx.fillStyle = '#58b368'; ctx.beginPath(); ctx.ellipse(a.x + 0.17, a.y + 0.47, 0.13, 0.06, 0.4, 0, 6.3); ctx.fill();
      ctx.globalAlpha = 1;
    }
  };

  Game.drawAuras = function (ctx) {
    const px = this.player.pos().x;
    for (const au of this.auras) {
      const k = au.t / au.max, a = Math.sin(Math.PI * clamp(k, 0, 1));
      const cols = au.kind === 'red' ? ['#E74C3C'] : au.kind === 'blue' ? ['#3498DB'] : ['#E74C3C', '#3498DB'];
      for (let i = 0; i < 7; i++) {
        const c = cols[i % cols.length];
        const x = px - 0.7 + i * 0.23, h = 3.2 + (i % 3) * 0.8, y0 = C.TOWER_TOP + (k * 5 + i * 0.15) % 6 - 0.5;
        const g = ctx.createLinearGradient(0, y0, 0, y0 + h);
        g.addColorStop(0, c + '00'); g.addColorStop(0.5, c + 'cc'); g.addColorStop(1, c + '00');
        ctx.globalAlpha = a * 0.75; ctx.fillStyle = g; ctx.fillRect(x - 0.07, y0, 0.14, h);
      }
    }
    ctx.globalAlpha = 1;
  };

  /* ------------------------------------------------------------ diegetic tower HUD (screen space) */
  // HP + stamina bars sit on the face of the tower; lives are hearts above them. Returns screen-px rects.
  Game.towerUI = function () {
    const S = this.S, T = C.TOWER_TOP, cx = (C.TOWER_X0 + C.TOWER_X1) / 2, bw = 3.3;
    const R = (x, yTop, w, h) => ({ x: this.sx(x), y: this.sy(yTop), w: w * S, h: h * S });
    return { lives: R(cx - bw / 2, T - 0.14, bw, 0.36), hp: R(cx - bw / 2, T - 0.6, bw, 0.5), sta: R(cx - bw / 2, T - 1.22, bw, 0.5) };
  };

  function heart(ctx, x, y, s, col) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.beginPath();
    ctx.moveTo(0, 0.85); ctx.bezierCurveTo(-1.15, 0.05, -0.85, -1, 0, -0.38); ctx.bezierCurveTo(0.85, -1, 1.15, 0.05, 0, 0.85);
    ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.restore();
  }
  function bolt(ctx, x, y, s, col) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.beginPath();
    ctx.moveTo(0.25, -1); ctx.lineTo(-0.6, 0.15); ctx.lineTo(-0.05, 0.15); ctx.lineTo(-0.25, 1); ctx.lineTo(0.6, -0.15); ctx.lineTo(0.05, -0.15);
    ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.restore();
  }
  G.UI_FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

  Game.drawTowerHud = function (ctx) {
    const u = this.towerUI(), p = this.player, st = this.stats;
    const bar = (r, frac, lag, col, back, icon, text, flash, preview) => {
      const rad = r.h * 0.3;
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; G.rrect(ctx, r.x - 2, r.y - 2, r.w + 4, r.h + 4, rad + 2); ctx.fill();
      ctx.save(); G.rrect(ctx, r.x, r.y, r.w, r.h, rad); ctx.clip();
      ctx.fillStyle = back; ctx.fillRect(r.x, r.y, r.w, r.h);
      if (lag > frac) { ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(r.x, r.y, r.w * clamp(lag, 0, 1), r.h); }
      ctx.fillStyle = col; ctx.fillRect(r.x, r.y, r.w * clamp(frac, 0, 1), r.h);
      if (preview > 0) {   // the part of the bar this shot will use when released
        const x1 = r.x + r.w * clamp(frac, 0, 1), x0 = r.x + r.w * clamp(frac - preview, 0, 1);
        ctx.fillStyle = 'rgba(255,255,255,' + (0.35 + 0.15 * Math.sin(this.time * 12)) + ')'; ctx.fillRect(x0, r.y, x1 - x0, r.h);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(r.x, r.y, r.w, r.h * 0.4);
      ctx.restore();
      if (flash > 0) { ctx.strokeStyle = 'rgba(255,255,255,' + clamp(flash, 0, 1) + ')'; ctx.lineWidth = 3; G.rrect(ctx, r.x - 1, r.y - 1, r.w + 2, r.h + 2, rad + 1); ctx.stroke(); }
      const iy = r.y + r.h / 2;
      icon(ctx, r.x + r.h * 0.58, iy, r.h * 0.33, '#fff');
      const f = Math.max(12, Math.round(r.h * 0.68));
      ctx.font = '900 ' + f + 'px ' + G.UI_FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.strokeText(text, r.x + r.w / 2 + r.h * 0.25, iy + 1); ctx.fillStyle = '#fff'; ctx.fillText(text, r.x + r.w / 2 + r.h * 0.25, iy + 1);
    };
    bar(u.hp, p.hp / p.maxHp, (p.hpLag || p.hp) / p.maxHp, '#E2323C', '#561a1e', heart, String(Math.ceil(p.hp)), 0);
    const low = p.alive && p.sta < 6 && this.state !== 'menu';
    const flash = Math.max(this.staFlash, low ? 0.35 + 0.35 * Math.sin(this.time * 10) : 0);
    const aim = p.aimState, ty = G.ARROW_BY_ID[p.arrowType] || G.ARROWS[0];
    const cost = p.alive && aim.active && aim.charge >= 0.08 ? Math.min(p.sta, 4 * ty.sta) / st.maxSta : 0;
    bar(u.sta, p.sta / st.maxSta, 0, '#3C8CF0', '#1b3157', bolt, String(Math.ceil(p.sta)), flash, cost);
    if (p.lives > 0) {
      const r = u.lives, hs = r.h * 0.42, gap = hs * 2.6, n = p.lives, x0 = r.x + r.w / 2 - ((n - 1) * gap) / 2;
      for (let i = 0; i < n; i++) { heart(ctx, x0 + i * gap, r.y + r.h / 2 + 1.5, hs * 1.12, 'rgba(0,0,0,0.45)'); heart(ctx, x0 + i * gap, r.y + r.h / 2, hs, '#FF6B6B'); }
    }
  };

  /* ------------------------------------------------------------ aim guide (world space) */
  // dotted flight path of the arrow that would be fired right now. SHORT = first part only, FULL = until it hits.
  Game.drawGuide = function (ctx) {
    const p = this.player, a = p.aimState;
    if (!a.active || !p.alive || !p.aim || a.charge < 0.04) return;
    const mode = this.tutorial ? 'full' : G.Save.d.settings.guide;
    if (mode === 'off') return;
    const T = mode === 'full' ? 3 : 0.42, step = 1 / 60;
    const h = p.hand('bow'), phi = p.aim.phi, sp = this.arrowSpeed(a.charge);
    let x = h.x + Math.cos(phi) * 0.25, y = h.y + Math.sin(phi) * 0.25, vx = Math.cos(phi) * sp, vy = Math.sin(phi) * sp;
    let lx = x, ly = y, hit = null, n = 0;
    const ok = a.charge >= 0.08;
    for (let t = 0; t < T && !hit; t += step, n++) {
      vy -= C.ARROW_G * step; x += vx * step; y += vy * step;
      if (y < C.Y_MIN - 1 || x > this.viewW + 1 || x < -1) break;
      if (n % 3 === 2) {
        if (mode === 'full') {
          this.world.rayCast(V(lx, ly), V(x, y), (fx, pt, nm, fr) => {
            const ud = fx.getUserData();
            if (!ud || (ud.kind === 'part' && ud.rig.team === 'p') || (ud.kind !== 'part' && ud.kind !== 'terrain')) return -1;
            hit = { x: pt.x, y: pt.y, enemy: ud.kind === 'part', head: ud.part === 'head' }; return fr;
          });
          lx = x; ly = y;
        }
        if (!hit) {
          const k = t / T, r = 0.07 + 0.025 * (1 - k);
          ctx.globalAlpha = (mode === 'full' ? 0.9 - 0.5 * k : 0.95 * (1 - k * 0.8)) * (ok ? 1 : 0.5);
          ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(x, y, r + 0.025, 0, 6.3); ctx.fill();
          ctx.fillStyle = ok ? '#FFFFFF' : '#888888'; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill();
        }
      }
    }
    ctx.globalAlpha = 1;
    if (hit) {
      // impact marker: red ring on an enemy (bigger on the head), white cross on stone
      ctx.lineWidth = 0.06;
      if (hit.enemy) {
        ctx.strokeStyle = hit.head ? '#FF4A3D' : '#FF8A7D';
        ctx.beginPath(); ctx.arc(hit.x, hit.y, hit.head ? 0.24 : 0.17, 0, 6.3); ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath();
        ctx.moveTo(hit.x - 0.13, hit.y - 0.13); ctx.lineTo(hit.x + 0.13, hit.y + 0.13); ctx.moveTo(hit.x - 0.13, hit.y + 0.13); ctx.lineTo(hit.x + 0.13, hit.y - 0.13); ctx.stroke();
      }
    }
  };

  // enemy draw telegraph ("!" that turns red as the shot gets close) + tutorial target reticle
  Game.drawWorldMarkers = function (ctx) {
    for (const e of this.enemies) {
      const rig = e.rig;
      if (!rig.alive || !rig.b.head) continue;
      const hp = rig.head.getPosition();
      if (e.state === 'draw' && !e.frozen) {
        const k = clamp(e.drawT / e.drawDur, 0, 1), pulse = 1 + 0.14 * Math.sin(this.time * 20) * k;
        ctx.save(); ctx.translate(hp.x, hp.y + 1.4); ctx.scale(pulse * 1.1, pulse * 1.1);
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.moveTo(0, 0.38); ctx.lineTo(0.36, -0.25); ctx.lineTo(-0.36, -0.25); ctx.closePath(); ctx.fill();
        ctx.fillStyle = mix('#F4D03F', '#E74C3C', k); ctx.beginPath(); ctx.moveTo(0, 0.33); ctx.lineTo(0.31, -0.21); ctx.lineTo(-0.31, -0.21); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#222'; ctx.fillRect(-0.035, -0.04, 0.07, 0.22); ctx.beginPath(); ctx.arc(0, -0.12, 0.04, 0, 6.3); ctx.fill();
        ctx.restore();
      }
      const coach = (this.tutorial || (this.state === 'menu' && !G.Save.d.tutorialDone)) && e.frozen;
      if (coach) {
        const r = 0.5 + 0.05 * Math.sin(this.time * 5);
        ctx.save(); ctx.translate(hp.x, hp.y); ctx.rotate(this.time * 0.8);
        ctx.strokeStyle = 'rgba(245,176,65,0.9)'; ctx.lineWidth = 0.05; ctx.setLineDash([0.16, 0.12]);
        ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.3); ctx.stroke(); ctx.setLineDash([]);
        for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(r + 0.06, 0); ctx.lineTo(r + 0.24, 0); ctx.stroke(); }
        ctx.restore();
      }
    }
  };

  /* ------------------------------------------------------------ screen-space overlays */
  Game.label = function (ctx, text, x, y, size, color, weight) {
    ctx.font = (weight || 900) + ' ' + Math.round(size) + 'px ' + G.UI_FONT;
    const w = ctx.measureText(text).width, room = Math.min(x, this.W - x) * 2 - 16;
    if (w > room && room > 40) { size *= room / w; ctx.font = (weight || 900) + ' ' + Math.round(size) + 'px ' + G.UI_FONT; }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(3, size * 0.22); ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.strokeText(text, x, y);
    ctx.fillStyle = color || '#fff'; ctx.fillText(text, x, y);
  };

  // animated "press, drag back, release" demo at screen point (ax, ay)
  Game.drawHandDemo = function (ctx, ax, ay, f) {
    const t = (this.time % 2.6) / 2.6, ease = (k) => k * k * (3 - 2 * k);
    const push = G.Save.d.settings.aimMode === 'push', sgn = push ? 1 : -1;
    const drag = t < 0.16 ? 0 : t < 0.6 ? ease((t - 0.16) / 0.44) : 1, released = t >= 0.8;
    const fx = ax + sgn * f * 3 * drag, fy = ay - sgn * f * 1.5 * drag;
    ctx.globalAlpha = t > 0.92 ? (1 - t) / 0.08 : 1;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.arc(ax, ay, f * 0.7, 0, 6.3); ctx.stroke(); ctx.setLineDash([]);
    if (!released && drag > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(fx, fy); ctx.stroke();
      // the shot goes the opposite way of the pull: dotted arrow pointing at the target
      const dx = (ax - fx) * (push ? -1 : 1), dy = (ay - fy) * (push ? -1 : 1), L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
      const ox = push ? fx : ax, oy = push ? fy : ay;
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 1; i <= 5; i++) { ctx.beginPath(); ctx.arc(ox + ux * f * (0.9 + i * 0.55) * drag, oy + uy * f * (0.9 + i * 0.55) * drag, 2.2, 0, 6.3); ctx.fill(); }
      const hx = ox + ux * f * 4.2 * drag, hy = oy + uy * f * 4.2 * drag;
      ctx.beginPath(); ctx.moveTo(hx + ux * f * 0.5, hy + uy * f * 0.5); ctx.lineTo(hx - uy * f * 0.32, hy + ux * f * 0.32); ctx.lineTo(hx + uy * f * 0.32, hy - ux * f * 0.32); ctx.closePath(); ctx.fill();
    }
    if (!released) {
      const press = t < 0.16 ? 1 - t / 0.16 : 0;
      if (press > 0) { ctx.strokeStyle = 'rgba(255,255,255,' + press + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(fx, fy, f * (0.6 + 0.6 * press), 0, 6.3); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.beginPath(); ctx.arc(fx, fy, f * 0.48, 0, 6.3); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2; ctx.stroke();
    } else {
      const k = (t - 0.8) / 0.2;
      ctx.strokeStyle = 'rgba(255,255,255,' + (1 - k) + ')'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(fx, fy, f * (0.5 + k * 1.4), 0, 6.3); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };

  // anchor + rubber band + power ring while the player is drawing
  Game.drawAimUi = function (ctx) {
    const p = this.player, a = p.aimState;
    if (!a.active || !p.alive) return;
    const R = Math.max(18, this.GH * 0.05), c = a.charge;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(a.ax, a.ay); ctx.lineTo(a.x, a.y); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(a.x, a.y, 4, 0, 6.3); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(a.ax, a.ay, R, 0, 6.3); ctx.stroke();
    if ((a.target || 0) > c + 0.01) { ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(a.ax, a.ay, R, -Math.PI / 2, -Math.PI / 2 + a.target * 6.283); ctx.stroke(); }
    const full = c >= 0.995, starved = a.starved && Math.floor(this.time * 8) % 2 === 0;
    ctx.strokeStyle = starved ? '#5DADE2' : full ? (Math.floor(this.time * 10) % 2 ? '#FF6B5E' : '#E74C3C') : mix('#FFFFFF', '#F5B041', c);
    ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(a.ax, a.ay, R, -Math.PI / 2, -Math.PI / 2 + Math.max(0.02, c) * 6.283); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(a.ax, a.ay, 3.5, 0, 6.3); ctx.fill();
    const f = Math.max(11, R * 0.55);
    if (a.starved) this.label(ctx, 'NO STAMINA', a.ax, a.ay - R - f, f, '#5DADE2');
    else if (full) this.label(ctx, 'MAX', a.ax, a.ay - R - f, f, '#FF6B5E');
    else if (c < 0.08 && Math.hypot(a.x - a.ax, a.y - a.ay) > 6) this.label(ctx, 'PULL MORE', a.ax, a.ay - R - f, f * 0.85, '#ccc', 800);
  };

  Game.drawCoaching = function (ctx) {
    const W = this.W, H = this.H, a = this.player.aimState, tut = this.tutorial;
    const menuDemo = this.state === 'menu' && !G.Save.d.tutorialDone && !this.panel && !this.modal;
    if (!tut && !menuDemo) return;
    // fit the demo into the gap between the archer and the target, whatever the aspect ratio
    const e0 = this.enemies[0], tx = e0 && e0.rig.b.head ? e0.rig.head.getPosition().x : this.viewW * 0.7;
    const gl = this.sx(C.PLAYER_X + 1.1), gr = this.sx(tx - 0.9);
    const GH = this.GH, f = Math.max(10, Math.min(GH * 0.045, (gr - gl) / 8.2)), big = Math.max(17, GH * 0.058);
    const ax = Math.max(gl + 3.3 * f, (gl + gr) / 2 - 0.85 * f), ay = this.sy(C.TOWER_TOP + 2.3), ty = Math.max(H - GH * 0.8, this.sy(C.TOWER_TOP + 4.4));
    const cx = (this.sx(C.PLAYER_X) + this.sx(tx)) / 2;
    if (menuDemo) {
      if (!a.active) { this.drawHandDemo(ctx, ax, ay, f); this.label(ctx, 'DRAG BACK & RELEASE TO SHOOT', ax, ty, big * 0.8); }
      return;
    }
    if (tut.step === 'draw' && !a.active) {
      this.drawHandDemo(ctx, ax, ay, f);
      this.label(ctx, 'PRESS ANYWHERE & DRAG BACK', cx, ty, big);
      this.label(ctx, 'THE FURTHER YOU PULL, THE FURTHER IT FLIES', cx, ty + big * 1.1, f * 0.75, '#ddd', 800);
    } else if (tut.step === 'draw' || tut.step === 'release') {
      this.label(ctx, a.active && a.charge > 0.3 ? 'AIM AT THE TARGET — LET GO TO SHOOT' : 'KEEP PULLING…', cx, ty, big);
      this.label(ctx, 'THE DOTS SHOW WHERE THE ARROW WILL GO', cx, ty + big * 1.1, f * 0.75, '#ddd', 800);
    } else {
      const m = tut.msg;
      this.label(ctx, m ? m.text : 'HIT THE TARGET!', cx, ty, big, m ? '#F5B041' : '#fff');
      if (!m) this.label(ctx, 'HEADSHOTS KILL INSTANTLY', cx, ty + big * 1.1, f * 0.75, '#ddd', 800);
    }
  };

  Game.drawOverlay = function (ctx) {
    const W = this.W, H = this.H;
    this.drawCoaching(ctx);
    this.drawAimUi(ctx);
    // floating text (damage numbers, skulls, pickups)
    for (const q of this.popups) {
      const k = clamp(q.t / q.max, 0, 1), sx = this.sx(q.x), sy = this.sy(q.y);
      const f = Math.max(12, this.S * 0.55 * (q.size || (q.skull ? 1.3 : 1))) * (k > 0.85 ? 1 + (k - 0.85) * 2 : 1);
      ctx.globalAlpha = Math.min(1, k * 2.5);
      this.label(ctx, q.text, sx, sy, f, q.color || (q.skull ? '#F5B041' : '#fff'));
      if (q.skull) G.drawSkull(ctx, sx + ctx.measureText(q.text).width / 2 + f * 0.55, sy, f * 0.85, '#F5B041');
    }
    ctx.globalAlpha = 1;
    // banners
    for (const m of this.msgs) {
      const k = m.t / m.max, e = k > 0.85 ? (1 - k) / 0.15 : k < 0.25 ? k / 0.25 : 1;
      ctx.globalAlpha = clamp(e, 0, 1);
      const f = Math.max(20, this.GH * 0.1 * (m.size || 1)) * (1.1 - 0.1 * clamp(e, 0, 1));
      this.label(ctx, m.text, W / 2, H - this.GH * 0.68, f);
    }
    ctx.globalAlpha = 1;
    // damage vignette
    if (this.hitFlash > 0) {
      const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.95);
      g.addColorStop(0, 'rgba(231,76,60,0)'); g.addColorStop(1, 'rgba(231,76,60,' + this.hitFlash * 0.55 + ')');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    const p = this.player;
    if (p.alive && p.hp / p.maxHp < 0.3 && this.state !== 'menu') {
      const pulse = 0.12 + 0.08 * Math.sin(this.time * 6);
      const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H);
      g.addColorStop(0, 'rgba(231,76,60,0)'); g.addColorStop(1, 'rgba(231,76,60,' + pulse + ')');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
  };

  /* ------------------------------------------------------------ frame */
  Game.render = function () {
    const ctx = this.ctx, dpr = this.dpr, S = this.S;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawBackground(ctx);
    const shx = (Math.random() - 0.5) * this.shake * 14, shy = (Math.random() - 0.5) * this.shake * 14;
    ctx.setTransform(dpr * S, 0, 0, -dpr * S, dpr * (this.padL + shx), dpr * (this.H + C.Y_MIN * S + shy));
    this.drawTower(ctx);
    this.drawPlatforms(ctx);
    this.drawDebris(ctx);
    for (const c of this.corpses) this.drawRig(ctx, c.rig);
    for (const e of this.enemies) this.drawRig(ctx, e.rig);
    this.drawRig(ctx, this.player);
    this.drawApples(ctx);
    this.drawArrows(ctx);
    this.drawGuide(ctx);
    this.drawWorldMarkers(ctx);
    this.drawAuras(ctx);
    this.drawParts(ctx);
    // screen-space overlays
    ctx.setTransform(dpr, 0, 0, dpr, dpr * shx, dpr * shy);
    this.drawTowerHud(ctx);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawOverlay(ctx);
  };
})(window.G);
