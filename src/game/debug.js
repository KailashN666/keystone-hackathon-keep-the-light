import { CONFIG } from './config.js';

// With ?debug in the URL: fps, skelms alive, draw calls, the adaptive quality steps taken, a spawn
// button, jumps to NightNight Ma and to the dawn, the sound board (every sound once, at the
// current mix, and a count of every event on the bus) and every tunable as a live input. The
// inputs edit the base config; the run's upgrades are applied on top of it, so the numbers here
// are always the base ones.
export class Debug {
  constructor(game, root) {
    this.game = game;
    this.el = document.createElement('div');
    this.el.className = 'debug';
    this.stats = document.createElement('pre');
    this.el.append(this.stats);
    const button = (text, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = text;
      b.addEventListener('click', fn);
      this.el.append(b);
      return b;
    };
    button('spawn 350', () => {
      game.hollow.mode = 'hunt';
      game.spawner.spawnMany(350, game.camera, game.player, game.hollow);
    });
    // jumps a run to three seconds before NightNight Ma arrives
    button('to ma', () => {
      if (game.state !== 'playing') return;
      game.elapsed = Math.max(game.elapsed, game.cfg.nightLength - game.cfg.maLead - 3);
    });
    // jumps a run to just before the sky begins to pale, to see the dawn without playing to it
    // (and past NightNight Ma, if she has not come yet)
    button('to dawn', () => {
      if (game.state !== 'playing') return;
      game.elapsed = Math.max(game.elapsed, game.cfg.nightLength - game.cfg.dawnPaleTime - 2);
    });

    // The sound board: one button a sound, played once at the current mix through the voices
    // the game itself uses; under it, how many times each event has fired on the bus.
    const sound = game.sound;
    const list = sound && Array.isArray(sound.board) ? sound.board : [];
    const head = document.createElement('p');
    head.className = 'debug-head';
    head.textContent = 'sound board';
    const board = document.createElement('div');
    board.className = 'board';
    for (const entry of list) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'board-btn';
      b.textContent = entry.label;
      b.addEventListener('click', () => {
        if (typeof sound.play === 'function') sound.play(entry.id);
      });
      board.append(b);
    }
    this.counts = document.createElement('pre');
    this.counts.className = 'board-counts';
    this.el.append(head, board, this.counts);

    const input = (name, value, set) => {
      const label = document.createElement('label');
      label.append(document.createTextNode(name));
      const field = document.createElement('input');
      const isNumber = typeof value === 'number';
      field.type = isNumber ? 'number' : 'text';
      if (isNumber) field.step = 'any';
      field.value = String(value);
      field.addEventListener('change', () => {
        if (isNumber) {
          const v = parseFloat(field.value);
          if (Number.isNaN(v)) return;
          set(v);
        } else {
          set(field.value);
        }
        game.applyTunables();
      });
      label.append(field);
      this.el.append(label);
    };
    for (const key of Object.keys(CONFIG)) {
      const value = CONFIG[key];
      if (value !== null && typeof value === 'object') {
        // an object of numbers (the sound's mix): one input each, named mix.wind and so on
        for (const sub of Object.keys(value)) input(`${key}.${sub}`, value[sub], (v) => { value[sub] = v; });
      } else {
        input(key, value, (v) => { CONFIG[key] = v; });
      }
    }
    root.append(this.el);
    this.frames = 0;
    this.elapsed = 0;
  }

  // Called after every rendered frame; the renderer's info is reset by the game once a frame.
  frame(dt, renderer, hollow, game) {
    this.frames++;
    this.elapsed += dt;
    if (this.elapsed < 0.5) return;
    const fps = this.frames / this.elapsed;
    this.frames = 0;
    this.elapsed = 0;
    const info = renderer.info.render;
    const quality = game.qualityLog.length ? game.qualityLog.join('\n') : 'quality full';
    const ma = game.ma && game.ma.alive ? `\nma ${game.ma.hp.toFixed(0)} of ${game.ma.hpMax.toFixed(0)}, ${game.ma.dist.toFixed(1)} m` : '';
    this.stats.textContent = `fps ${fps.toFixed(0)}\nskelms ${hollow.alive} alive, ${hollow.count} slots\ndraw calls ${info.calls}\ntriangles ${info.triangles}\nlevel ${game.level}, oil ${game.oil.toFixed(0)}, pixel ratio ${game.pixelRatio}${ma}\n${quality}`;
    const counts = game.sound && game.sound.counts;
    if (counts) {
      let text = '';
      for (const name in counts) text += `${name} ${counts[name]}   `;
      this.counts.textContent = text;
    }
  }
}
