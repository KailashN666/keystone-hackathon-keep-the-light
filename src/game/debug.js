import { CONFIG } from './config.js';

// With ?debug in the URL: fps, skelms alive, draw calls, the adaptive quality steps taken, a spawn
// button and every tunable as a live input. The inputs edit the base config; the run's upgrades
// are applied on top of it, so the numbers here are always the base ones.
export class Debug {
  constructor(game, root) {
    this.game = game;
    this.el = document.createElement('div');
    this.el.className = 'debug';
    this.stats = document.createElement('pre');
    this.el.append(this.stats);
    const spawn = document.createElement('button');
    spawn.type = 'button';
    spawn.textContent = 'spawn 350';
    spawn.addEventListener('click', () => {
      game.hollow.mode = 'hunt';
      game.spawner.spawnMany(350, game.camera, game.player, game.hollow);
    });
    this.el.append(spawn);
    // jumps a run to just before the sky begins to pale, to see the dawn without playing to it
    const dawn = document.createElement('button');
    dawn.type = 'button';
    dawn.textContent = 'to dawn';
    dawn.addEventListener('click', () => {
      if (game.state !== 'playing') return;
      game.elapsed = Math.max(game.elapsed, game.cfg.nightLength - game.cfg.dawnPaleTime - 2);
    });
    this.el.append(dawn);
    for (const key of Object.keys(CONFIG)) {
      const value = CONFIG[key];
      const label = document.createElement('label');
      label.append(document.createTextNode(key));
      const input = document.createElement('input');
      const isNumber = typeof value === 'number';
      input.type = isNumber ? 'number' : 'text';
      if (isNumber) input.step = 'any';
      input.value = String(value);
      input.addEventListener('change', () => {
        if (isNumber) {
          const v = parseFloat(input.value);
          if (Number.isNaN(v)) return;
          CONFIG[key] = v;
        } else {
          CONFIG[key] = input.value;
        }
        game.applyTunables();
      });
      label.append(input);
      this.el.append(label);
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
    this.stats.textContent = `fps ${fps.toFixed(0)}\nskelms ${hollow.alive} alive, ${hollow.count} slots\ndraw calls ${info.calls}\ntriangles ${info.triangles}\nlevel ${game.level}, oil ${game.oil.toFixed(0)}, pixel ratio ${game.pixelRatio}\n${quality}`;
  }
}
