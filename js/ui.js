/* DOM UI: top bar, home menu bar, upgrades / arrows / shop drawer, in-run thumb rail, toasts, modals */
(function (G) {
  const UI = (G.UI = {});
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const SKULL = '<svg class="sk" viewBox="-1 -1 2 2"><circle cx="0" cy="-.15" r=".72" fill="currentColor"/><rect x="-.4" y=".3" width=".8" height=".58" rx=".14" fill="currentColor"/><circle cx="-.28" cy="-.1" r=".2" fill="#222"/><circle cx=".28" cy="-.1" r=".2" fill="#222"/><path d="M0 .1 L-.1 .32 L.1 .32Z" fill="#222"/></svg>';
  const svg = (d, vb) => '<svg class="i" viewBox="' + (vb || '0 0 24 24') + '"><path fill="currentColor" d="' + d + '"/></svg>';
  const ICON = {
    film: svg('M3 5h18a1 1 0 011 1v12a1 1 0 01-1 1H3a1 1 0 01-1-1V6a1 1 0 011-1zm7 4v6l5-3z'),
    pause: svg('M6 4h4v16H6zm8 0h4v16h-4z'),
    play: svg('M6 3.5v17a1 1 0 001.5.86l14-8.5a1 1 0 000-1.72l-14-8.5A1 1 0 006 3.5z'),
    gear: svg('M19.4 13a7.5 7.5 0 000-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 00-1.7-1L15 3h-4l-.3 2.6a7.4 7.4 0 00-1.7 1l-2.5-1-2 3.5L6.6 11a7.5 7.5 0 000 2l-2.1 1.6 2 3.5 2.5-1c.5.4 1.1.7 1.7 1L11 21h4l.3-2.6c.6-.3 1.2-.6 1.7-1l2.5 1 2-3.5zM13 15.5a3.5 3.5 0 110-7 3.5 3.5 0 010 7z'),
    trophy: svg('M7 3h10v2h4v3a5 5 0 01-4.6 5A5 5 0 0113 16v2h3v3H8v-3h3v-2a5 5 0 01-3.4-3A5 5 0 013 8V5h4zm10 4v4a3 3 0 002-3V7zM5 7v1a3 3 0 002 3V7z'),
    up: svg('M12 3l8 8h-5v10H9V11H4z'),
    arrow: svg('M3 21l1.4-1.4L15.6 8.4 14 6.8 19.5 4.5 17.2 10l-1.6-1.6L4.4 19.6 3 21zM5 13l-2 2 6 6 2-2z'),
    bag: svg('M6 7V6a6 6 0 0112 0v1h3l-1.5 14h-15L3 7zm2 0h8V6a4 4 0 00-8 0z'),
    lock: svg('M7 10V7a5 5 0 0110 0v3h1a1 1 0 011 1v10a1 1 0 01-1 1H6a1 1 0 01-1-1V11a1 1 0 011-1zm2 0h6V7a3 3 0 00-6 0z'),
  };
  const click = () => { G.Audio.init(); G.Audio.click(); };
  let lastSkulls = null;

  UI.init = function () {
    this.drawerEl = $('#drawer'); this.body = $('#drawer-body'); this.modalEl = $('#modal'); this.toastEl = $('#toast');
    this.tab = 'upgrades'; this.toastQ = [];
    // top bar
    $('#skulls .ico').innerHTML = SKULL;
    $('#ad-btn').innerHTML = ICON.film + '<span>FREE</span><b>+' + G.C.AD_REWARD + '</b>' + SKULL;
    $('#ad-btn').addEventListener('click', () => { click(); this.openAd(); });
    $('#pause-btn').innerHTML = ICON.pause;
    $('#pause-btn').addEventListener('click', () => { G.Audio.init(); this.pause(); });
    $('#tut-skip').addEventListener('click', () => { click(); G.Game.skipTutorial(); });
    // home menu bar
    $('#mb-leaders').innerHTML = ICON.trophy;
    $('#mb-settings').innerHTML = ICON.gear;
    $('#mb-shop .mi').innerHTML = ICON.bag;
    $('#mb-arrows .mi').innerHTML = ICON.arrow;
    $('#mb-upgrades .mi').innerHTML = ICON.up;
    $('#play-btn .mi').innerHTML = ICON.play;
    $('#mb-leaders').addEventListener('click', () => { click(); this.openLeaders(); });
    $('#mb-settings').addEventListener('click', () => { click(); this.openSettings(); });
    $$('#menubar [data-tab]').forEach((b) => b.addEventListener('click', () => { click(); this.openDrawer(b.dataset.tab); }));
    $('#play-btn').addEventListener('click', () => this.play());
    // drawer
    $$('#drawer .tabs [data-tab]').forEach((b) => b.addEventListener('click', () => { click(); this.openDrawer(b.dataset.tab); }));
    $('#drawer-x').addEventListener('click', () => { click(); this.closeDrawer(); });
    this.body.addEventListener('click', (e) => this.drawerClick(e));
    // in-run rail: pointerdown (not click) so jumping and switching never lag behind the finger
    const jb = $('#jump-btn');
    jb.addEventListener('pointerdown', (e) => {
      e.preventDefault(); G.Audio.init();
      const g = G.Game; if (g.modal || g.paused) return;
      g.jump(); jb.classList.add('down');
    });
    const up = () => jb.classList.remove('down');
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => jb.addEventListener(ev, up));
    $('#slots').addEventListener('pointerdown', (e) => {
      const b = e.target.closest('.slot'); if (!b) return;
      e.preventDefault(); G.Audio.init();
      if (!G.Game.modal && !G.Game.paused) G.Game.selectSlot(+b.dataset.i);
    });
    window.addEventListener('resize', () => this.layoutRail());
    this.ready = true;
    this.applySettings();
    this.buildSlots();
    this.refresh();
  };

  /* ---------------------------------------------------------- game state callbacks */
  UI.onMenu = function () {
    document.body.dataset.state = 'menu';
    this.closeModal();
    G.Game.paused = false;
    this.buildSlots();
    this.refresh();
  };
  UI.onScene = function () {};
  UI.onRunStart = function () {
    document.body.dataset.state = 'run';
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    this.closeDrawer();
    this.buildSlots();
    this.refresh();
  };

  UI.play = function () {
    const g = G.Game;
    click();
    if (g.state !== 'menu' || g.modal) return;
    this.closeDrawer();
    this.maybeFullscreen();
    g.startRun('play');
  };

  UI.onGameOver = function (run, info) {
    const S = G.Save.d, upN = this.affordable().up;
    this.openModal(`
      <h2>YOU FELL</h2>
      <div class="over-w">WAVE <b>${run.wave}</b>${info && info.newBest ? '<span class="nb">NEW BEST!</span>' : ''}</div>
      <div class="stats">
        <div><span>KILLS</span><b>${run.kills}</b></div>
        <div><span>HEADSHOTS</span><b>${run.headshots || 0}</b></div>
        <div><span>SKULLS</span><b>+${run.skulls}${SKULL}</b></div>
        <div><span>BEST WAVE</span><b>${S.bestWave}</b></div>
      </div>
      ${this.seasonLine()}
      ${upN ? `<p class="hint">You can afford ${upN} upgrade${upN > 1 ? 's' : ''} right now</p>` : ''}
      <div class="row">
        <button class="big red" id="go-again">${ICON.play} PLAY AGAIN</button>
        <button class="big${upN ? ' gold' : ''}" id="go-up">UPGRADES${upN ? '<i class="badge on">' + upN + '</i>' : ''}</button>
        <button class="big ghost" id="go-menu">MENU</button>
      </div>`, 'over');
    $('#go-again').addEventListener('click', () => { click(); G.Game.toMenu(); G.Game.startRun('play'); });
    $('#go-up').addEventListener('click', () => { click(); G.Game.toMenu(); this.openDrawer('upgrades'); });
    $('#go-menu').addEventListener('click', () => { click(); G.Game.toMenu(); });
    setTimeout(() => { const b = $('#go-again'); b && b.focus({ preventScroll: true }); }, 50);
  };

  UI.seasonLine = function () {
    const S = G.Save.d, pct = Math.min(100, (S.score / G.C.SEASON_GOAL) * 100);
    return `<div class="sline"><span style="color:var(--gold)">SEASON ${S.season}</span><span class="sbar"><i style="width:${pct}%"></i></span><span>${S.score}/${G.C.SEASON_GOAL} KILLS</span></div>`;
  };

  /* ---------------------------------------------------------- HUD */
  UI.affordable = function () {
    const S = G.Save.d;
    return {
      up: G.UPGRADES.filter((u) => G.Save.level(u.id) < u.max && S.skulls >= G.Save.cost(u.id)).length,
      arrows: G.ARROWS.filter((a) => !S.owned.includes(a.id) && S.skulls >= a.cost).length,
    };
  };
  const badge = (sel, n) => $$(sel).forEach((b) => { b.textContent = n || ''; b.classList.toggle('on', n > 0); });

  UI.updateHud = function () {
    const S = G.Save.d, g = G.Game;
    $('#skull-n').textContent = S.skulls;
    if (lastSkulls !== null && S.skulls > lastSkulls) { const r = $('#skulls'); r.classList.remove('bump'); void r.offsetWidth; r.classList.add('bump'); }
    lastSkulls = S.skulls;
    $('#wave').textContent = 'WAVE ' + g.wave;
    $('#season-t').textContent = 'SEASON ' + S.season;
    $('#season-n').textContent = S.score + '/' + G.C.SEASON_GOAL;
    $('#season-fill').style.width = Math.min(100, (S.score / G.C.SEASON_GOAL) * 100) + '%';
    $('#best').textContent = S.bestWave > 0 ? 'BEST: WAVE ' + S.bestWave : '';
    const af = this.affordable();
    badge('[data-tab="upgrades"] .badge', af.up);
    badge('[data-tab="arrows"] .badge', af.arrows);
    $('#play-btn').classList.toggle('pulse', !S.tutorialDone);
    const ds = $('#drawer .dskulls'); if (ds) ds.innerHTML = SKULL + '<b>' + S.skulls + '</b>';
  };

  UI.refresh = function () {
    if (!this.ready) return;
    this.updateHud();
    if (G.Game.player) G.Game.syncSlots();
    this.renderDrawer();
  };

  // called every frame by the game loop: cheap DOM diffing only
  UI.tick = function () {
    if (!this.ready) return;
    const g = G.Game, p = g.player; if (!p) return;
    const can = p.alive && p.sta >= 5 && p.jumpCd <= 0;
    const thr = can && g.threat > 0;
    const jb = this._jb || (this._jb = $('#jump-btn'));
    if (can !== this._can) { jb.classList.toggle('off', !can); this._can = can; }
    if (thr !== this._thr) { jb.classList.toggle('threat', thr); this._thr = thr; }
    const cd = p.jumpCd > 0 ? Math.round((p.jumpCd / 0.55) * 40) / 40 : 0;
    if (cd !== this._cd) { jb.style.setProperty('--cd', cd); this._cd = cd; }
    const tut = !!g.tutorial && g.state === 'run';
    if (tut !== this._tut) { document.body.classList.toggle('tut', tut); this._tut = tut; }
  };

  /* ---------------------------------------------------------- in-run arrow slots */
  UI.buildSlots = function () {
    const g = G.Game, wrap = $('#slots'); if (!wrap || !g.slots) return;
    const key = g.slots.join(',');
    if (key !== this._slotKey) {
      this._slotKey = key;
      // a single slot is not a choice: hide the selector until there is something to switch to
      wrap.innerHTML = g.slots.length < 2 ? '' : g.slots.map((id, i) =>
        `<button class="slot" data-i="${i}" aria-label="${G.ARROW_BY_ID[id].name} arrow"><canvas width="96" height="96" data-icon="${id}"></canvas><small>${i + 1}</small></button>`).join('');
      $$('canvas[data-icon]', wrap).forEach((c) => G.arrowIcon(c, c.dataset.icon));
      this.layoutRail();
    }
    this.syncSlotActive();
  };
  UI.syncSlotActive = function () { $$('#slots .slot').forEach((b, i) => b.classList.toggle('on', i === G.Game.slot)); };
  UI.layoutRail = function () {
    const n = (G.Game.slots || []).length, h = window.innerHeight;
    $('#slots').style.setProperty('--cols', (n > 3 && h < 520) || n > 5 ? 2 : 1);
  };

  /* ---------------------------------------------------------- drawer */
  UI.openDrawer = function (tab) {
    if (tab) this.tab = tab;
    G.Game.panel = true;
    this.drawerEl.classList.add('open'); this.drawerEl.setAttribute('aria-hidden', 'false');
    this.renderDrawer();
  };
  UI.closeDrawer = function () {
    if (!this.drawerEl) return;
    G.Game.panel = false;
    this.drawerEl.classList.remove('open'); this.drawerEl.setAttribute('aria-hidden', 'true');
  };
  UI.drawerOpen = function () { return this.drawerEl && this.drawerEl.classList.contains('open'); };

  UI.renderDrawer = function () {
    if (!this.drawerOpen()) return;
    $$('#drawer .tabs [data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === this.tab));
    const top = this.body.scrollTop;
    this.body.innerHTML = this.tab === 'upgrades' ? this.htmlUpgrades() : this.tab === 'arrows' ? this.htmlArrows() : this.htmlShop();
    $$('canvas[data-arrow]', this.body).forEach((c) => G.arrowPreview(c, c.dataset.arrow));
    $$('canvas[data-icon]', this.body).forEach((c) => G.arrowIcon(c, c.dataset.icon));
    this.body.scrollTop = top;
    this.updateHud();
  };

  const buyBtn = (cost, cls) => {
    const S = G.Save.d, poor = S.skulls < cost;
    return `<span class="${cls}${poor ? ' poor' : ''}">${cost}${SKULL}${poor ? '<small>NEED ' + (cost - S.skulls) + '</small>' : ''}</span>`;
  };

  UI.htmlUpgrades = function () {
    const S = G.Save.d;
    return `<div class="sec"><span>PERMANENT UPGRADES</span><span>KILL = +${G.C.KILL_SKULLS}${SKULL}</span></div><div class="ugrid">` + G.UPGRADES.map((u) => {
      const lvl = G.Save.level(u.id), cur = G.upValue(u, lvl), maxed = lvl >= u.max, cost = G.Save.cost(u.id);
      const val = maxed ? '<b>' + u.fmt(cur) + '</b>' : u.fmt(cur) + ' <span class="to">→</span> <b class="nx">' + u.fmt(G.upValue(u, lvl + 1)) + '</b>';
      return `<button class="ucard ${u.color}" data-up="${u.id}">
        <span class="ut"><b>${u.name}</b><i>LV ${lvl}</i></span>
        <span class="ud">${u.desc}</span>
        <span class="uv">${val}</span>
        ${maxed ? '<span class="buy max">MAX</span>' : buyBtn(cost, 'buy')}</button>`;
    }).join('') + '</div>' + (S.skulls < 50 ? '<p class="note">Earn skulls by killing enemies, or tap FREE +200 at the top of the home screen.</p>' : '');
  };

  UI.htmlArrows = function () {
    const S = G.Save.d, n = G.Save.slotCount();
    let lo = '';
    for (let i = 0; i < n; i++) {
      const id = i === 0 ? 'default' : S.equipped[i];
      lo += id && S.owned.includes(id)
        ? `<button class="lslot filled" data-unequip="${i}" aria-label="Slot ${i + 1}: ${G.ARROW_BY_ID[id].name}"><small>${i + 1}</small><canvas data-icon="${id}" width="80" height="80"></canvas><b>${G.ARROW_BY_ID[id].name}</b></button>`
        : `<div class="lslot empty"><small>${i + 1}</small>+<span>EMPTY</span></div>`;
    }
    if (n < 6) lo += `<button class="lslot lock" data-goto="upgrades">${ICON.lock}<span>MORE SLOTS</span></button>`;
    const cards = G.ARROWS.map((a) => {
      const owned = S.owned.includes(a.id), idx = a.id === 'default' ? 0 : S.equipped.indexOf(a.id), on = owned && idx >= 0 && idx < n;
      const act = !owned ? buyBtn(a.cost, 'act buy')
        : a.id === 'default' ? '<span class="act fixed">ALWAYS<br>SLOT 1</span>'
        : on ? `<span class="act on">SLOT ${idx + 1} ✓</span>` : '<span class="act eq">EQUIP</span>';
      return `<button class="acard${owned ? '' : ' locked'}${on ? ' on' : ''}" data-arrow-id="${a.id}">
        <canvas data-arrow="${a.id}" width="216" height="60"></canvas>
        <span class="an"><b>${a.name}</b><small>${a.desc}</small><em>STAMINA ×${a.sta} · DAMAGE ×${a.dmg}</em></span>${act}</button>`;
    }).join('');
    return `<div class="sec"><span>LOADOUT — TAP A SLOT TO EMPTY IT</span><span>${G.Save.activeSlots().length}/${n}</span></div>
      <div class="loadout">${lo}</div><div class="sec"><span>ARROWS</span></div><div class="agrid">${cards}</div>`;
  };

  UI.htmlShop = function () {
    const S = G.Save.d;
    const skins = G.SKINS.map((s) => {
      const owned = S.skins.includes(s.id), eq = S.skin === s.id;
      const act = eq ? '<span class="act on">EQUIPPED</span>' : owned ? '<span class="act eq">EQUIP</span>' : buyBtn(s.cost, 'act buy');
      return `<button class="kcard${eq ? ' on' : ''}" data-skin="${s.id}"><i class="swatch" style="background:${s.color}"></i><b>${s.name}</b>${act}</button>`;
    }).join('');
    return `<div class="sec"><span>BOW SKINS</span></div><div class="kgrid">${skins}</div>
      <div class="sec" style="margin-top:1em"><span>SKULL BUNDLE</span></div>
      <div class="kgrid"><button class="kcard" data-iap="1"><i class="swatch" style="background:#fff">${SKULL}</i><b>+500 SKULLS</b><span class="act eq">DEMO · FREE</span></button></div>
      <p class="note">Bundles are a mock purchase in this prototype — no real payment is made. Arrow types are unlocked in the ARROWS tab.</p>`;
  };

  UI.drawerClick = function (e) {
    const t = e.target.closest('[data-up],[data-arrow-id],[data-unequip],[data-goto],[data-skin],[data-iap]');
    if (!t) return;
    G.Audio.init();
    const S = G.Save.d, d = t.dataset;
    if (d.up) this.buy(d.up, t);
    else if (d.arrowId) this.arrowClick(d.arrowId, t);
    else if (d.unequip !== undefined) {
      const i = +d.unequip;
      if (i === 0) { G.Audio.deny(); this.toast('DEFAULT always stays in slot 1'); return; }
      const id = S.equipped[i]; S.equipped[i] = null; G.Save.save(); G.Audio.click();
      this.toast(G.ARROW_BY_ID[id].name + ' removed from slot ' + (i + 1)); this.refresh();
    } else if (d.goto) { G.Audio.click(); this.openDrawer(d.goto); }
    else if (d.skin) this.skinClick(d.skin, t);
    else if (d.iap) { S.skulls += 500; G.Audio.pickup(); G.Save.save(); this.toast('+500 ' + SKULL + ' (demo)'); this.refresh(); }
  };

  UI.deny = function (el, cost) {
    G.Audio.deny(); this.shake(el);
    this.toast('Not enough skulls — you need <em>' + (cost - G.Save.d.skulls) + ' more</em> ' + SKULL);
  };

  UI.buy = function (id, el) {
    const u = G.UP_BY_ID[id], S = G.Save.d, lvl = G.Save.level(id), cost = G.Save.cost(id);
    if (lvl >= u.max) { G.Audio.deny(); this.toast(u.name + ' is maxed out'); return; }
    if (S.skulls < cost) return this.deny(el, cost);
    S.skulls -= cost; S.levels[id] = lvl + 1; G.Save.save();
    G.Audio.buy();
    if (G.Game.state === 'menu') G.Game.rebuildPlayer();
    this.refresh();
    const c = $('[data-up="' + id + '"]', this.body); if (c) c.classList.add('flash');
  };

  UI.arrowClick = function (id, el) {
    const a = G.ARROW_BY_ID[id], S = G.Save.d;
    if (!S.owned.includes(id)) {
      if (S.skulls < a.cost) return this.deny(el, a.cost);
      S.skulls -= a.cost; S.owned.push(id); G.Audio.buy();
      const slot = this.equip(id);
      this.toast('<em>' + a.name + '</em> unlocked → slot ' + (slot + 1));
    } else if (id === 'default') { G.Audio.click(); this.toast('DEFAULT always stays in slot 1'); return; }
    else {
      const idx = S.equipped.indexOf(id);
      if (idx > 0 && idx < G.Save.slotCount()) { S.equipped[idx] = null; G.Audio.click(); this.toast(a.name + ' removed from slot ' + (idx + 1)); }
      else {
        const prev = S.equipped.slice(), slot = this.equip(id), was = prev[slot];
        G.Audio.click();
        this.toast('<em>' + a.name + '</em> → slot ' + (slot + 1) + (was && was !== id ? ' (replaced ' + G.ARROW_BY_ID[was].name + ')' : ''));
      }
    }
    G.Save.save(); this.refresh();
    const c = $('[data-arrow-id="' + id + '"]', this.body); if (c) c.classList.add('flash');
  };
  UI.equip = function (id) {
    const S = G.Save.d, n = G.Save.slotCount();
    S.equipped = S.equipped.map((x, i) => (x === id ? null : x));
    let slot = -1;
    for (let i = 1; i < n; i++) if (!S.equipped[i] || !S.owned.includes(S.equipped[i])) { slot = i; break; }
    if (slot < 0) slot = n - 1;
    S.equipped[slot] = id;
    return slot;
  };

  UI.skinClick = function (id, el) {
    const S = G.Save.d, s = G.SKINS.find((x) => x.id === id);
    if (!S.skins.includes(id)) {
      if (S.skulls < s.cost) return this.deny(el, s.cost);
      S.skulls -= s.cost; S.skins.push(id); G.Audio.buy();
    } else G.Audio.click();
    S.skin = id; G.Save.save(); G.Game.rebuildPlayer(); this.refresh();
  };
  UI.shake = function (e) { if (!e) return; e.classList.remove('nope'); void e.offsetWidth; e.classList.add('nope'); };

  /* ---------------------------------------------------------- toasts */
  // tips queue behind each other; feedback toasts replace whatever is showing
  UI.toast = function (html, o) {
    o = o || {};
    const item = { html, dur: o.dur || 2.2 };
    if (o.queue) { this.toastQ.push(item); if (!this.toastBusy) this.nextToast(); return; }
    this.toastQ.unshift(item); this.nextToast();
  };
  UI.nextToast = function () {
    const el = this.toastEl, t = this.toastQ.shift();
    clearTimeout(this.toastTm);
    if (!t) { this.toastBusy = false; el.classList.remove('show'); return; }
    this.toastBusy = true; el.innerHTML = t.html; el.classList.add('show');
    this.toastTm = setTimeout(() => {
      el.classList.remove('show');
      this.toastTm = setTimeout(() => this.nextToast(), 220);
    }, t.dur * 1000);
  };

  /* ---------------------------------------------------------- modals */
  UI.openModal = function (html, kind) {
    this.modalEl.innerHTML = '<div class="card ' + (kind || '') + '">' + html + '</div>';
    this.modalEl.classList.add('show'); G.Game.modal = true; this.modalKind = kind;
    const a = G.Game.player && G.Game.player.aimState; if (a && a.active) { a.active = false; a.charge = 0; }
  };
  UI.closeModal = function () { this.modalEl.classList.remove('show'); this.modalEl.innerHTML = ''; G.Game.modal = false; this.modalKind = null; this._back = null; };
  const closeBtn = () => '<button class="x" id="m-x" aria-label="Close">×</button>';
  UI.closeTop = function () {
    if (this._back) { const b = this._back; this._back = null; b(); return; }
    this.closeModal(); this.refresh();
  };
  const wireClose = () => $('#m-x').addEventListener('click', () => { click(); UI.closeTop(); });

  UI.applySettings = function () { document.body.dataset.rail = G.Save.d.settings.rail === 'left' ? 'left' : 'right'; };

  UI.openSettings = function (back) {
    const st = G.Save.d.settings;
    const seg = (key, opts) => {
      const cur = typeof st[key] === 'boolean' ? (st[key] ? '1' : '0') : String(st[key]);
      return `<div class="seg" data-key="${key}">` + opts.map(([v, l]) => `<button data-v="${v}" class="${cur === v ? 'on' : ''}">${l}</button>`).join('') + '</div>';
    };
    const fs = !!document.documentElement.requestFullscreen && matchMedia('(pointer: coarse)').matches;
    this.openModal(`${closeBtn()}<h2>SETTINGS</h2>
      <div class="set"><span>SOUND</span><input id="s-sfx" type="range" min="0" max="1" step="0.05" value="${st.sfx}" aria-label="Sound volume"></div>
      <div class="set"><span>AIM GUIDE</span>${seg('guide', [['off', 'OFF'], ['short', 'SHORT'], ['full', 'FULL']])}</div>
      <div class="set"><span>DRAG TO AIM</span>${seg('aimMode', [['pull', 'PULL BACK'], ['push', 'PUSH']])}</div>
      <div class="set"><span>BUTTONS SIDE</span>${seg('rail', [['left', 'LEFT'], ['right', 'RIGHT']])}</div>
      <div class="set"><span>AIM SENSITIVITY</span><input id="s-sens" type="range" min="0.5" max="2" step="0.1" value="${st.sens}" aria-label="Aim sensitivity"></div>
      <div class="set"><span>HAPTICS</span>${seg('haptics', [['0', 'OFF'], ['1', 'ON']])}</div>
      ${fs ? `<div class="set"><span>FULLSCREEN ON PLAY</span>${seg('fullscreen', [['0', 'OFF'], ['1', 'ON']])}</div>` : ''}
      <div class="row"><button class="small" id="s-tut">REPLAY TUTORIAL</button><button class="small danger" id="s-reset">RESET PROGRESS</button></div>`, 'settings');
    this._back = back || null;
    wireClose();
    $('#s-sfx').addEventListener('input', (e) => { st.sfx = +e.target.value; G.Save.save(); });
    $('#s-sfx').addEventListener('change', () => G.Audio.pickup());
    $('#s-sens').addEventListener('input', (e) => { st.sens = +e.target.value; G.Save.save(); });
    $$('.seg', this.modalEl).forEach((sg) => sg.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const key = sg.dataset.key, v = b.dataset.v;
      st[key] = typeof st[key] === 'boolean' ? v === '1' : v;
      $$('button', sg).forEach((x) => x.classList.toggle('on', x === b));
      G.Save.save(); click(); this.applySettings();
      if (key === 'haptics' && st.haptics) G.buzz(30);
    }));
    $('#s-tut').addEventListener('click', () => {
      G.Save.d.tutorialDone = false; G.Save.save(); click();
      this.toast('The tutorial will play on your next run');
    });
    $('#s-reset').addEventListener('click', (e) => {
      if (e.target.dataset.sure) { G.Save.reset(); this.applySettings(); G.Game.toMenu(); this.toast('Progress reset'); return; }
      e.target.dataset.sure = 1; e.target.textContent = 'TAP AGAIN TO CONFIRM';
    });
  };

  UI.openLeaders = function () {
    const S = G.Save.d;
    const rows = S.leaders.length ? S.leaders.map((l, i) => `<tr class="${l.t === S.lastRunT ? 'me' : ''}"><td>${i + 1}</td><td>${l.kills} KILLS</td><td>WAVE ${l.wave}</td><td>${l.t === S.lastRunT ? '<span class="nb">LAST RUN</span>' : new Date(l.t).toLocaleDateString()}</td></tr>`).join('')
      : '<tr class="empty"><td colspan="4">NO RUNS YET — GO SHOOT SOMETHING</td></tr>';
    this.openModal(`${closeBtn()}<h2>LEADERS</h2>
      ${this.seasonLine()}
      <p class="sub">Every kill adds 1 to the season. Finish the season for a +100 skull bonus.</p>
      <table>${rows}</table>
      <p class="sub">Local leaderboard. A global board plugs in here via the platform SDK.</p>`, 'leaders');
    wireClose();
  };

  UI.openAd = function () {
    let t = 3;
    this.openModal(`<h2>REWARDED AD</h2><p class="sub">Simulated rewarded video. Watch to the end to earn <b>+${G.C.AD_REWARD}</b> skulls.</p>
      <div class="adbox"><div class="adbar"><i id="ad-fill"></i></div><span id="ad-t">${t}</span></div>`, 'ad');
    const iv = setInterval(() => {
      t--; const f = $('#ad-fill'); if (!f) { clearInterval(iv); return; }
      f.style.width = ((3 - t) / 3) * 100 + '%'; $('#ad-t').textContent = Math.max(t, 0);
      if (t <= 0) {
        clearInterval(iv); G.Save.d.skulls += G.C.AD_REWARD; G.Save.save(); G.Audio.pickup();
        this.openModal(`<h2>+${G.C.AD_REWARD} ${SKULL}</h2><p class="sub">Spend them on UPGRADES or new ARROWS.</p>
          <div class="row"><button class="big red" id="ad-ok">COLLECT</button><button class="big gold" id="ad-up">UPGRADES</button></div>`, 'ad');
        $('#ad-ok').addEventListener('click', () => { click(); this.closeModal(); this.refresh(); });
        $('#ad-up').addEventListener('click', () => { click(); this.closeModal(); this.openDrawer('upgrades'); });
      }
    }, 1000);
    requestAnimationFrame(() => { const f = $('#ad-fill'); if (f) f.style.width = '0%'; });
  };

  /* ---------------------------------------------------------- pause */
  UI.pause = function () {
    const g = G.Game;
    if (g.state === 'menu' || g.state === 'over' || g.state === 'dying' || g.paused) return;
    g.paused = true;
    this.openModal(`<h2>PAUSED</h2><p class="sub">WAVE ${g.wave} · ${g.run.kills} KILLS · +${g.run.skulls} SKULLS</p><div class="row col">
      <button class="big red" id="p-res">${ICON.play} RESUME</button>
      <button class="big" id="p-restart">RESTART</button>
      <button class="big" id="p-set">SETTINGS</button>
      <button class="big ghost" id="p-quit">QUIT RUN</button></div>`, 'pause');
    $('#p-res').addEventListener('click', () => { click(); UI.resume(); });
    $('#p-restart').addEventListener('click', () => { click(); g.paused = false; UI.closeModal(); g.toMenu(); g.startRun('play'); });
    $('#p-set').addEventListener('click', () => { click(); UI.openSettings(() => { g.paused = false; UI.pause(); }); });
    $('#p-quit').addEventListener('click', () => { click(); g.paused = false; UI.closeModal(); g.quitRun(); });
  };
  UI.resume = function () { G.Game.paused = false; this.closeModal(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); };
  UI.togglePause = function () {
    if (this.drawerOpen()) { this.closeDrawer(); return; }
    if (G.Game.paused && this.modalKind === 'pause') this.resume();
    else if (!G.Game.modal) this.pause();
    else if (this.modalKind && this.modalKind !== 'over' && this.modalKind !== 'ad') this.closeTop();
  };

  UI.maybeFullscreen = function () {
    try {
      const st = G.Save.d.settings, el = document.documentElement;
      if (!st.fullscreen || !matchMedia('(pointer: coarse)').matches || document.fullscreenElement || !el.requestFullscreen) return;
      el.requestFullscreen({ navigationUI: 'hide' })
        .then(() => { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); })
        .catch(() => {});
    } catch (e) { /* not supported */ }
  };
})(window.G);
