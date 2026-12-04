// Every overlay is HTML over the canvas: the title, the top bar, the intro line, pause, death and dawn.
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

const TITLE_FADE = 700; // ms, matches the transition in style.css

export class Hud {
  constructor(root, title) {
    this.root = el('div', 'hud');
    root.append(this.root);

    this.top = el('div', 'hud-top off');
    const health = el('div', 'health');
    this.healthFill = el('div', 'health-fill');
    health.append(this.healthFill);
    this.clock = el('div', 'clock', '5:00');
    const stats = el('div', 'stats');
    this.embersEl = el('span', 'stat', '0 embers');
    this.killsEl = el('span', 'stat', '0 burned');
    stats.append(this.embersEl, this.killsEl);
    this.pauseBtn = el('button', 'pause-btn', 'II');
    this.pauseBtn.type = 'button';
    this.pauseBtn.setAttribute('aria-label', 'Pause');
    this.top.append(health, this.clock, stats, this.pauseBtn);
    this.root.append(this.top);

    // The one line that tells a new player what to do, in the lower third for a few seconds.
    this.intro = el('p', 'intro', 'Hold to walk. Keep the lantern lit until dawn.');
    this.root.append(this.intro);

    this.titleEl = this.overlay('title');
    const head = el('div', 'title-head');
    head.append(el('h1', 'game-title', title), el('p', 'tagline', 'Keep the last lantern lit through one night on the veld.'));
    const foot = el('div', 'title-foot');
    foot.append(el('p', 'cue', 'click or tap to begin'), el('p', 'cue-sub', 'arrows or hold the mouse to walk'));
    this.titleEl.append(head, foot);
    this.titleTimer = 0;

    this.pausedEl = this.overlay('paused');
    this.pausedEl.append(el('h2', 'heading', 'Paused'), el('p', 'cue', 'space or tap to continue'));

    this.deadEl = this.overlay('dead');
    this.deadStats = el('div', 'end-stats');
    this.deadAgain = el('button', 'again', 'again');
    this.deadAgain.type = 'button';
    this.deadEl.append(el('h2', 'heading', 'The light went out'), el('p', 'tagline', 'The night took you.'), this.deadStats, this.deadAgain);

    this.dawnEl = this.overlay('dawn');
    this.dawnStats = el('div', 'end-stats');
    this.dawnAgain = el('button', 'again', 'again');
    this.dawnAgain.type = 'button';
    this.dawnEl.append(el('h2', 'heading', 'You kept the light'), el('p', 'tagline', 'The sun is up over the veld.'), this.dawnStats, this.dawnAgain);

    this.onBegin = null;
    this.onResume = null;
    this.onAgain = null;
    this.onPause = null;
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
    this.pausedEl.classList.toggle('hidden', state !== 'paused');
    this.deadEl.classList.toggle('hidden', state !== 'dead');
    this.dawnEl.classList.toggle('hidden', state !== 'dawn');
    this.top.classList.toggle('off', !(state === 'playing' || state === 'paused'));
  }

  showIntro() {
    this.intro.classList.remove('show');
    void this.intro.offsetWidth; // restart the animation if it ran before
    this.intro.classList.add('show');
  }

  setHealth(frac) {
    if (frac === this.lastHealth) return;
    this.lastHealth = frac;
    this.healthFill.style.transform = `scaleX(${Math.max(0, frac)})`;
    this.healthFill.classList.toggle('low', frac < 0.3);
  }

  setClock(secondsLeft) {
    const s = Math.max(0, Math.ceil(secondsLeft));
    if (s === this.lastSeconds) return;
    this.lastSeconds = s;
    this.clock.textContent = formatTime(s);
  }

  setStats(embers, kills) {
    if (embers !== this.lastEmbers) {
      this.lastEmbers = embers;
      this.embersEl.textContent = `${embers} embers`;
    }
    if (kills !== this.lastKills) {
      this.lastKills = kills;
      this.killsEl.textContent = `${kills} burned`;
    }
  }

  setEnd(which, seconds, kills, embers) {
    const target = which === 'dead' ? this.deadStats : this.dawnStats;
    target.replaceChildren(stat('survived', formatTime(seconds)), stat('burned', kills), stat('embers', embers));
  }
}
