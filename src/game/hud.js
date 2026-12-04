// Every overlay is HTML over the canvas: the title, the top bar (health, oil, the clock, the
// level, embers, beacons, burned), the intro line and the announcements, the timer of a power,
// the upgrade cards, pause, death and dawn. Everything here runs on real time.
function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

function stat(label, value) {
  const d = el('div', 'end-stat');
  d.append(el('span', 'end-value', String(value)), el('span', 'end-label', label));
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

export class Hud {
  constructor(root, title, cfg) {
    this.cfg = cfg;
    this.root = el('div', 'hud');
    root.append(this.root);

    this.top = el('div', 'hud-top off');
    const gauges = el('div', 'gauges');
    const health = el('div', 'health');
    this.healthFill = el('div', 'health-fill');
    health.append(this.healthFill);
    this.oilEl = el('div', 'oil');
    this.oilFill = el('div', 'oil-fill');
    this.oilEl.append(this.oilFill);
    gauges.append(health, this.oilEl);
    const mid = el('div', 'mid');
    this.clock = el('div', 'clock', '5:00');
    const level = el('div', 'level');
    this.levelNum = el('span', 'level-num', '1');
    const levelBar = el('div', 'level-bar');
    this.levelFill = el('div', 'level-fill');
    levelBar.append(this.levelFill);
    level.append(this.levelNum, levelBar);
    mid.append(this.clock, level);
    const stats = el('div', 'stats');
    this.embersEl = el('span', 'stat', '0 embers');
    this.beaconsEl = el('span', 'stat', 'beacons 0');
    this.killsEl = el('span', 'stat', '0 burned');
    stats.append(this.embersEl, this.beaconsEl, this.killsEl);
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

    // The one line that tells a new player what to do, in the lower third for a few seconds, and
    // in the same place and style the lines that announce each kind of skelm.
    this.intro = el('p', 'intro', cfg.textIntro);
    this.announceEl = el('p', 'intro announce', '');
    this.root.append(this.intro, this.announceEl);

    // The three upgrade cards of a level up.
    this.cards = el('div', 'cards hidden');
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
      this.cards.append(card);
      this.cardEls.push({ card, name, line, rank });
    }
    this.root.append(this.cards);

    this.titleEl = this.overlay('title');
    const head = el('div', 'title-head');
    head.append(el('h1', 'game-title', title), el('p', 'tagline', cfg.textTagline));
    const foot = el('div', 'title-foot');
    foot.append(el('p', 'cue', 'click or tap to begin'), el('p', 'cue-sub', 'arrows or hold the mouse to walk'));
    this.titleEl.append(head, foot);
    this.titleTimer = 0;

    this.pausedEl = this.overlay('paused');
    this.pausedEl.append(el('h2', 'heading', 'Paused'), el('p', 'cue', 'space or tap to continue'));

    this.deadEl = this.overlay('dead');
    this.deadStats = el('div', 'end-stats');
    this.deadLine = el('p', 'tagline', cfg.textDeathSkelms);
    this.deadAgain = el('button', 'again', 'again');
    this.deadAgain.type = 'button';
    this.deadEl.append(el('h2', 'heading', 'The light went out'), this.deadLine, this.deadStats, this.deadAgain);

    this.dawnEl = this.overlay('dawn');
    this.dawnStats = el('div', 'end-stats');
    this.dawnAgain = el('button', 'again', 'again');
    this.dawnAgain.type = 'button';
    this.dawnEl.append(el('h2', 'heading', 'You kept the light'), el('p', 'tagline', 'The sun is up over the veld.'), this.dawnStats, this.dawnAgain);

    this.onBegin = null;
    this.onResume = null;
    this.onAgain = null;
    this.onPause = null;
    this.onPick = null; // (index) a card was chosen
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
    this.show('title');
  }

  overlay(name) {
    const o = el('div', `overlay overlay-${name} hidden`);
    this.root.append(o);
    return o;
  }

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
    this.top.classList.toggle('off', !playing);
    if (!playing) {
      this.power.classList.add('off');
      this.lastPower = -1;
      this.announceEl.classList.remove('show');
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
      this.oilEl.classList.toggle('low', low);
    }
  }

  showOil(on) {
    this.oilEl.classList.toggle('hidden', !on);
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
      this.levelNum.textContent = String(level);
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
      this.embersEl.textContent = `${embers} embers`;
    }
    if (kills !== this.lastKills) {
      this.lastKills = kills;
      this.killsEl.textContent = `${kills} burned`;
    }
    if (beacons !== this.lastBeacons) {
      this.lastBeacons = beacons;
      this.beaconsEl.textContent = `beacons ${beacons}`;
    }
  }

  // The ember count pulses once when an ember arrives.
  pulseEmbers() {
    replay(this.embersEl, 'pulse');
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

  // Up to three cards: { name, line, rank, max } each.
  showCards(list) {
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

  setEnd(which, seconds, kills, embers, level, beacons) {
    const target = which === 'dead' ? this.deadStats : this.dawnStats;
    target.replaceChildren(
      stat('survived', formatTime(seconds)), stat('burned', kills), stat('embers', embers),
      stat('level', level), stat('beacons', beacons)
    );
  }
}
