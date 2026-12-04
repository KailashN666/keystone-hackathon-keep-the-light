// Every overlay is HTML over the canvas: the title with its lore, the best night and the
// version, the top bar (health, oil, the clock, the level, embers, beacons, skelms burned), the
// intro line and the lines that follow it, the timer of a power, the dots at the screen edge that
// point at oil and pickups, the upgrade cards under their header, NightNight Ma's health bar,
// pause with its help and the brightness and volume sliders, death and dawn with the records
// beaten, the line about her and the build taken. Everything here runs on real time.
function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

// The icons of the top bar, drawn by hand on a 16 unit grid and filled with the colour of the
// text around them: a figure in a hat for health, a lantern for oil, a flame for embers, a lamp
// post for beacons, two eyes for the skelms burned.
const ICONS = {
  figure: '<rect x="6.4" y="0.6" width="3.2" height="2.2" rx="0.6"/><rect x="4.4" y="2.3" width="7.2" height="1.1" rx="0.55"/><circle cx="8" cy="5" r="1.9"/><path d="M5.8 7.7h4.4l1.7 7.5H4.1z"/>',
  lantern: '<path d="M6.1 3.3a1.9 1.9 0 0 1 3.8 0" fill="none" stroke="currentColor" stroke-width="1.1"/><rect x="5" y="3.3" width="6" height="1.5" rx="0.5"/><path d="M5.5 5.5h5l0.6 6.6H4.9z" fill="none" stroke="currentColor" stroke-width="1.1"/><path d="M8 6.9c1.1 1.2 1.4 1.9 1.4 2.7a1.4 1.4 0 0 1-2.8 0c0-0.8 0.3-1.5 1.4-2.7z"/><rect x="4.2" y="12.6" width="7.6" height="1.9" rx="0.6"/>',
  flame: '<path d="M8 1.2c0.5 2.6 3.6 4.3 3.6 8.1a3.6 3.6 0 0 1-7.2 0c0-1.7 0.8-2.9 1.7-3.9 0.2 1.2 0.7 1.9 1.3 2.3C7.2 5.6 7.3 3.2 8 1.2z"/>',
  post: '<rect x="4.2" y="2" width="1.4" height="12.2"/><rect x="2.9" y="13.9" width="4" height="1.5" rx="0.4"/><rect x="4.2" y="2" width="7.2" height="1.3"/><path d="M9.4 4.1h3.2l0.8 3.3H8.6z"/><circle cx="11" cy="8.7" r="1.2"/>',
  eyes: '<path d="M1.4 6.9c1.7-1.5 3.8-1.3 5.3 0.9-1.8 1.3-3.9 1.1-5.3-0.9z"/><path d="M14.6 6.9c-1.7-1.5-3.8-1.3-5.3 0.9 1.8 1.3 3.9 1.1 5.3-0.9z"/>',
};

function icon(name) {
  const s = el('span', `icon icon-${name}`);
  s.innerHTML = `<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`;
  return s;
}

// One number of an end card; best marks a record beaten.
function stat(label, value, best) {
  const d = el('div', 'end-stat');
  d.append(el('span', 'end-value', String(value)), el('span', 'end-label', label));
  if (best) d.append(el('span', 'end-best', 'new best'));
  return d;
}

function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// Restarts a CSS animation that is tied to a class.
function replay(e, className) {
  e.classList.remove(className);
  void e.offsetWidth;
  e.classList.add(className);
}

const TITLE_FADE = 700; // ms, matches the transition in style.css
const MARKERS = 4; // dots at the screen edge: one can of oil and the pickups

export class Hud {
  constructor(root, title, cfg) {
    this.cfg = cfg;
    this.root = el('div', 'hud');
    root.append(this.root);

    // The top bar. Left: health over oil, each an icon, a bar and a small caps label, in two
    // colours that cannot be mistaken for each other.
    this.top = el('div', 'hud-top off');
    const gauges = el('div', 'gauges');
    const healthRow = el('div', 'gauge gauge-health');
    const health = el('div', 'bar health');
    this.healthFill = el('div', 'health-fill');
    health.append(this.healthFill);
    healthRow.append(icon('figure'), health, el('span', 'gauge-label', 'health'));
    this.oilRow = el('div', 'gauge gauge-oil');
    this.oilEl = el('div', 'bar oil');
    this.oilFill = el('div', 'oil-fill');
    this.oilEl.append(this.oilFill);
    this.oilRow.append(icon('lantern'), this.oilEl, el('span', 'gauge-label', 'oil'));
    gauges.append(healthRow, this.oilRow);
    // Middle: the clock to dawn and the level.
    const mid = el('div', 'mid');
    this.clock = el('div', 'clock', '5:00');
    const level = el('div', 'level');
    this.levelNum = el('span', 'level-num', 'level 1');
    const levelBar = el('div', 'level-bar');
    this.levelFill = el('div', 'level-fill');
    levelBar.append(this.levelFill);
    level.append(this.levelNum, levelBar);
    // NightNight Ma's health, dark red, under the clock and the level while she lives
    this.boss = el('div', 'boss off');
    const bossBar = el('div', 'boss-bar');
    this.bossFill = el('div', 'boss-fill');
    bossBar.append(this.bossFill);
    this.boss.append(el('span', 'boss-name', 'NightNight Ma'), bossBar);
    mid.append(this.clock, level, this.boss);
    // Right: embers, beacons, skelms burned, each an icon, a label and a number.
    const stats = el('div', 'stats');
    const counter = (name, label) => {
      const s = el('span', `stat stat-${name}`);
      const num = el('span', 'stat-num', '0');
      s.append(icon(name), el('span', 'stat-label', label), num);
      stats.append(s);
      return { el: s, num };
    };
    this.embersStat = counter('flame', 'embers');
    this.beaconsStat = counter('post', 'beacons');
    this.killsStat = counter('eyes', 'skelms burned');
    this.pauseBtn = el('button', 'pause-btn', 'II');
    this.pauseBtn.type = 'button';
    this.pauseBtn.setAttribute('aria-label', 'Pause');
    this.top.append(gauges, mid, stats, this.pauseBtn);
    this.root.append(this.top);

    // The timer of the power in use, under the top bar.
    this.power = el('div', 'power off');
    this.powerName = el('span', 'power-name', '');
    const powerBar = el('div', 'power-bar');
    this.powerFill = el('div', 'power-fill');
    powerBar.append(this.powerFill);
    this.power.append(this.powerName, powerBar);
    this.root.append(this.power);

    // The dots at the screen edge. Each is placed by a transform on the outer element; the dot
    // inside carries the colour and the pulse.
    this.markers = [];
    for (let i = 0; i < MARKERS; i++) {
      const m = el('div', 'marker off');
      m.append(el('span', 'marker-dot'));
      this.root.append(m);
      this.markers.push({ el: m, on: false, x: -1, y: -1, a: -1, color: '', urgent: false });
    }
    this.markerCount = MARKERS;

    // The one line that tells a new player what to do, in the lower third for a few seconds, and
    // in the same place and style the lines that follow: each kind of skelm as it first appears
    // and the quiet hints.
    this.intro = el('p', 'intro', cfg.textIntro);
    this.announceEl = el('p', 'intro announce', '');
    this.root.append(this.intro, this.announceEl);

    // The three upgrade cards of a level up, under a header that names the level; the first
    // cards of a run carry one more line, which says what a level is.
    this.cards = el('div', 'cards hidden');
    this.cardsTitle = el('p', 'cards-title', '');
    this.cardsSub = el('p', 'cards-sub hidden', '');
    const cardsHead = el('div', 'cards-head');
    cardsHead.append(this.cardsTitle, this.cardsSub);
    const cardsRow = el('div', 'cards-row');
    this.cards.append(cardsHead, cardsRow);
    this.cardEls = [];
    for (let i = 0; i < 3; i++) {
      const card = el('button', 'card');
      card.type = 'button';
      const key = el('span', 'card-key', String(i + 1));
      const name = el('span', 'card-name', '');
      const line = el('span', 'card-line', '');
      const rank = el('span', 'card-rank', '');
      card.append(key, name, line, rank);
      card.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (this.onPick) this.onPick(i);
      });
      cardsRow.append(card);
      this.cardEls.push({ card, name, line, rank });
    }
    this.root.append(this.cards);

    this.sliders = [];
    this.brightness = 1;
    this.volumeSliders = [];
    this.volumeLabels = [];
    this.volume = cfg.soundVolume;

    // The title: the name and the tagline, three small lines of lore under them, the cue, the
    // best night played here once there is one, the settings and the version in the corners.
    this.titleEl = this.overlay('title');
    const head = el('div', 'title-head');
    const lore = el('div', 'lore');
    lore.append(el('p', 'lore-line', cfg.textLore1), el('p', 'lore-line', cfg.textLore2), el('p', 'lore-line', cfg.textLore3));
    head.append(el('h1', 'game-title', title), el('p', 'tagline', cfg.textTagline), lore);
    const foot = el('div', 'title-foot');
    this.recordEl = el('p', 'record hidden', '');
    // three small lines of how it works, under the controls
    const how = el('div', 'how');
    how.append(el('p', 'how-line', cfg.textHow1), el('p', 'how-line', cfg.textHow2), el('p', 'how-line', cfg.textHow3));
    foot.append(el('p', 'cue', 'click or tap to begin'), el('p', 'cue-sub', 'arrows or hold the mouse to walk'), how, this.recordEl);
    const corner = this.settings();
    corner.classList.add('settings-corner');
    this.titleEl.append(head, foot, corner, el('p', 'version', cfg.textVersion));
    this.titleTimer = 0;

    this.pausedEl = this.overlay('paused');
    const help = el('div', 'help');
    help.append(el('p', 'help-line', cfg.textHelp1), el('p', 'help-line', cfg.textHelp2), el('p', 'help-line', cfg.textHelp3));
    this.pausedEl.append(el('h2', 'heading', 'Paused'), el('p', 'cue', 'space or tap to continue'), help, this.settings());

    this.deadEl = this.overlay('dead');
    this.deadStats = el('div', 'end-stats');
    this.deadBuild = el('p', 'build hidden', '');
    this.deadMa = el('p', 'end-ma hidden', '');
    this.deadLine = el('p', 'tagline', cfg.textDeathSkelms);
    this.deadAgain = el('button', 'again', 'again');
    this.deadAgain.type = 'button';
    this.deadEl.append(el('h2', 'heading', 'The light went out'), this.deadLine, this.deadStats, this.deadMa, this.deadBuild, this.deadAgain);

    this.dawnEl = this.overlay('dawn');
    this.dawnStats = el('div', 'end-stats');
    this.dawnBuild = el('p', 'build hidden', '');
    this.dawnMa = el('p', 'end-ma hidden', '');
    this.dawnAgain = el('button', 'again', 'again');
    this.dawnAgain.type = 'button';
    this.dawnEl.append(el('h2', 'heading', 'You kept the light'), el('p', 'tagline', cfg.textDawn), this.dawnStats, this.dawnMa, this.dawnBuild, this.dawnAgain);
    // an element whose four paddings are the safe area insets, so the game can read them (safeArea)
    this.probe = el('div', 'safe-probe');
    this.root.append(this.probe);

    this.onBegin = null;
    this.onResume = null;
    this.onAgain = null;
    this.onPause = null;
    this.onPick = null; // (index) a card was chosen
    this.onBrightness = null; // (value) a slider moved
    this.onVolume = null; // (value) and the other one
    this.titleEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.onBegin) this.onBegin();
    });
    this.pausedEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.onResume) this.onResume();
    });
    this.pauseBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (this.onPause) this.onPause();
    });
    for (const b of [this.deadAgain, this.dawnAgain]) {
      b.addEventListener('click', () => {
        if (this.onAgain) this.onAgain();
      });
    }

    this.lastHealth = -1;
    this.lastSeconds = -1;
    this.lastEmbers = -1;
    this.lastKills = -1;
    this.lastBeacons = -1;
    this.lastOil = -1;
    this.lastOilLow = false;
    this.lastLevel = -1;
    this.lastLevelFrac = -1;
    this.lastPower = -1;
    this.powerLabel = '';
    this.lastBoss = -1;
    this.bossOn = false;
    this.show('title');
  }

  overlay(name) {
    const o = el('div', `overlay overlay-${name} hidden`);
    this.root.append(o);
    return o;
  }

  // The two settings there are, side by side: brightness and volume. They sit on the pause
  // screen and, small, in a corner of the title. A touch on them never reaches the overlay under
  // them, so moving one neither begins nor resumes the game.
  settings() {
    const wrap = el('div', 'settings');
    for (const name of ['pointerdown', 'pointerup', 'mousedown', 'touchstart', 'click']) {
      wrap.addEventListener(name, (e) => e.stopPropagation());
    }
    wrap.append(this.slider('brightness', 0.6, 1.8), this.slider('volume', 0, 1));
    return wrap;
  }

  slider(kind, min, max) {
    const loud = kind === 'volume';
    const wrap = el('label', 'bright');
    const input = el('input', 'bright-range');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = '0.05';
    input.value = String(loud ? this.volume : this.brightness);
    input.setAttribute('aria-label', loud ? 'Volume' : 'Brightness');
    input.addEventListener('input', () => {
      const v = parseFloat(input.value);
      if (!Number.isFinite(v)) return;
      if (loud) {
        this.setVolume(v);
        if (this.onVolume) this.onVolume(v);
      } else {
        this.setBrightness(v);
        if (this.onBrightness) this.onBrightness(v);
      }
    });
    const label = el('span', 'bright-label', kind);
    wrap.append(label, input);
    if (loud) {
      this.volumeSliders.push(input);
      this.volumeLabels.push(label);
    } else {
      this.sliders.push(input);
    }
    return wrap;
  }

  // Both sliders of a kind show the same value.
  setBrightness(v) {
    this.brightness = v;
    for (const s of this.sliders) if (parseFloat(s.value) !== v) s.value = String(v);
  }

  setVolume(v) {
    this.volume = v;
    for (const s of this.volumeSliders) if (parseFloat(s.value) !== v) s.value = String(v);
  }

  // M mutes: the volume's label says so.
  setMuted(on) {
    for (const l of this.volumeLabels) {
      l.textContent = on ? 'muted' : 'volume';
      l.classList.toggle('muted', !!on);
    }
  }

  // The best night played in this browser, one small line on the title; nothing until there is one.
  setRecord(text) {
    this.recordEl.textContent = text || '';
    this.recordEl.classList.toggle('hidden', !text);
  }

  // state is title, playing, paused, dawning (the sunrise, with the bar fading out), dead or dawn.
  show(state) {
    if (state === 'title') {
      clearTimeout(this.titleTimer);
      this.titleEl.classList.remove('hidden', 'fading');
    } else if (!this.titleEl.classList.contains('hidden') && !this.titleEl.classList.contains('fading')) {
      // the title fades rather than vanishing; the camera sweep happens under it
      this.titleEl.classList.add('fading');
      this.titleTimer = setTimeout(() => {
        this.titleEl.classList.add('hidden');
        this.titleEl.classList.remove('fading');
      }, TITLE_FADE);
    }
    const playing = state === 'playing' || state === 'paused';
    this.pausedEl.classList.toggle('hidden', state !== 'paused');
    this.deadEl.classList.toggle('hidden', state !== 'dead');
    this.dawnEl.classList.toggle('hidden', state !== 'dawn');
    this.top.classList.toggle('slow', state === 'dawning'); // the bar fades out slowly as the sun comes up
    this.top.classList.toggle('off', !playing);
    if (!playing) {
      this.power.classList.add('off');
      this.lastPower = -1;
      this.announceEl.classList.remove('show');
      this.intro.classList.remove('show');
      for (let i = 0; i < MARKERS; i++) this.setMarker(i, false);
    }
  }

  showIntro() {
    this.intro.textContent = this.cfg.textIntro;
    replay(this.intro, 'show');
  }

  // A line in the intro's place and style, held for hold seconds.
  announce(text, hold) {
    this.announceEl.textContent = text;
    this.announceEl.style.animationDuration = `${(hold / 0.75).toFixed(2)}s`; // visible for 75 percent of it
    replay(this.announceEl, 'show');
  }

  setHealth(frac) {
    if (frac === this.lastHealth) return;
    this.lastHealth = frac;
    this.healthFill.style.transform = `scaleX(${Math.max(0, Math.min(1, frac))})`;
    this.healthFill.classList.toggle('low', frac < 0.3);
  }

  // The oil gauge; it pulses while low.
  setOil(frac, low) {
    const f = Math.round(Math.max(0, Math.min(1, frac)) * 200) / 200;
    if (f !== this.lastOil) {
      this.lastOil = f;
      this.oilFill.style.transform = `scaleX(${f})`;
    }
    if (low !== this.lastOilLow) {
      this.lastOilLow = low;
      this.oilRow.classList.toggle('low', low);
    }
  }

  showOil(on) {
    this.oilRow.classList.toggle('hidden', !on);
  }

  setClock(secondsLeft) {
    const s = Math.max(0, Math.ceil(secondsLeft));
    if (s === this.lastSeconds) return;
    this.lastSeconds = s;
    this.clock.textContent = formatTime(s);
  }

  setLevel(level, frac) {
    if (level !== this.lastLevel) {
      this.lastLevel = level;
      this.levelNum.textContent = `level ${level}`;
    }
    const f = Math.round(Math.max(0, Math.min(1, frac)) * 100) / 100;
    if (f !== this.lastLevelFrac) {
      this.lastLevelFrac = f;
      this.levelFill.style.transform = `scaleX(${f})`;
    }
  }

  setStats(embers, kills, beacons) {
    if (embers !== this.lastEmbers) {
      this.lastEmbers = embers;
      this.embersStat.num.textContent = String(embers);
    }
    if (kills !== this.lastKills) {
      this.lastKills = kills;
      this.killsStat.num.textContent = String(kills);
    }
    if (beacons !== this.lastBeacons) {
      this.lastBeacons = beacons;
      this.beaconsStat.num.textContent = String(beacons);
    }
  }

  // The ember count pulses once when an ember arrives.
  pulseEmbers() {
    replay(this.embersStat.el, 'pulse');
  }

  // NightNight Ma's health bar: what is left of her (0 to 1), shown while she lives.
  setBoss(frac, on) {
    const show = !!on;
    if (show !== this.bossOn) {
      this.bossOn = show;
      this.boss.classList.toggle('off', !show);
    }
    if (!show) return;
    const f = Math.ceil(Math.max(0, Math.min(1, frac)) * 200) / 200;
    if (f === this.lastBoss) return;
    this.lastBoss = f;
    this.bossFill.style.transform = `scaleX(${f})`;
  }

  // The safe area of the screen in pixels, written into out as t, r, b, l: on a phone the notch
  // and the home bar. Zero where the browser has none or will not say.
  safeArea(out) {
    let t = 0, r = 0, b = 0, l = 0;
    try {
      const cs = window.getComputedStyle(this.probe);
      t = parseFloat(cs.paddingTop) || 0;
      r = parseFloat(cs.paddingRight) || 0;
      b = parseFloat(cs.paddingBottom) || 0;
      l = parseFloat(cs.paddingLeft) || 0;
    } catch (err) {
      // no insets to be had
    }
    out.t = t;
    out.r = r;
    out.b = b;
    out.l = l;
    return out;
  }

  // The timer bar of the power in use: its name, what is left of it (0 to 1) and its colour.
  setPower(name, frac, color) {
    const f = frac <= 0 ? 0 : Math.ceil(frac * 100) / 100;
    if (f === this.lastPower) return;
    if (f <= 0) {
      this.power.classList.add('off');
    } else {
      if (this.lastPower <= 0 || name !== this.powerLabel) {
        this.powerLabel = name;
        this.powerName.textContent = name;
        this.powerFill.style.background = color;
        this.powerName.style.color = color;
        this.power.classList.remove('off');
      }
      this.powerFill.style.transform = `scaleX(${f})`;
    }
    this.lastPower = f;
  }

  // One dot at the screen edge: where in pixels, how strong (it fades with distance), its
  // colour, and whether it pulses. Nothing is written to the page unless something changed.
  setMarker(i, on, x, y, alpha, color, urgent) {
    const m = this.markers[i];
    if (!m) return;
    if (!on) {
      if (m.on) {
        m.on = false;
        m.el.classList.add('off');
      }
      return;
    }
    if (!m.on) {
      m.on = true;
      m.el.classList.remove('off');
    }
    const rx = Math.round(x), ry = Math.round(y);
    if (rx !== m.x || ry !== m.y) {
      m.x = rx;
      m.y = ry;
      m.el.style.transform = `translate(${rx}px, ${ry}px)`;
    }
    const a = Math.round(alpha * 20) / 20;
    if (a !== m.a) {
      m.a = a;
      m.el.style.opacity = String(a);
    }
    if (color !== m.color) {
      m.color = color;
      m.el.style.color = color;
    }
    const u = !!urgent;
    if (u !== m.urgent) {
      m.urgent = u;
      m.el.classList.toggle('urgent', u);
    }
  }

  // Up to three cards: { name, line, rank, max } each, under a header ("Level 2. Choose one.")
  // and, when there is one, a line under it.
  showCards(list, head, sub) {
    this.cardsTitle.textContent = head || '';
    this.cardsSub.textContent = sub || '';
    this.cardsSub.classList.toggle('hidden', !sub);
    for (let i = 0; i < 3; i++) {
      const c = this.cardEls[i];
      const d = list[i];
      c.card.classList.toggle('hidden', !d);
      if (!d) continue;
      c.name.textContent = d.name;
      c.line.textContent = d.line;
      c.rank.textContent = d.max > 1 ? `rank ${d.rank} of ${d.max}` : 'once';
    }
    this.cards.classList.remove('hidden');
    replay(this.cards, 'show');
  }

  hideCards() {
    this.cards.classList.add('hidden');
    this.cards.classList.remove('show');
  }

  setDeathLine(text) {
    this.deadLine.textContent = text;
  }

  // The numbers of an end card ('dead' or 'dawn'). beat says which records the night beat
  // (time, burned, level), each marked "new best"; build is the upgrades taken, as one line; ma
  // is the line about NightNight Ma, empty when there is none.
  setEnd(which, seconds, kills, embers, level, beacons, beat, build, ma) {
    const dead = which === 'dead';
    const b = beat || {};
    (dead ? this.deadStats : this.dawnStats).replaceChildren(
      stat('survived', formatTime(seconds), b.time), stat('skelms burned', kills, b.burned), stat('embers', embers),
      stat('level', level, b.level), stat('beacons', beacons)
    );
    const line = dead ? this.deadBuild : this.dawnBuild;
    line.textContent = build || '';
    line.classList.toggle('hidden', !build);
    const maLine = dead ? this.deadMa : this.dawnMa;
    maLine.textContent = ma || '';
    maLine.classList.toggle('hidden', !ma);
  }
}
