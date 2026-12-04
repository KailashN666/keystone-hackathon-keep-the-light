// The upgrades of a run: the pool, the ranks taken, and the one place their effects are applied.
// The base numbers stay in the config (so ?debug still shows them); apply() writes the live
// values the systems read on top of them.
export const UPGRADES = [
  { id: 'brighter', name: 'Brighter', line: 'The light reaches further. It drinks more oil.', max: 4 },
  { id: 'hotter', name: 'Hotter', line: 'The flame burns a quarter hotter.', max: 4 },
  { id: 'vigour', name: 'Vigour', line: 'More health, and a little back now.', max: 4 },
  { id: 'swift', name: 'Swift', line: 'Lighter feet.', max: 3 },
  { id: 'draw', name: 'Draw', line: 'Embers come to you from further off.', max: 3 },
  { id: 'wisps', name: 'Wisps', line: 'A small flame circles you and burns what it touches.', max: 3 },
  { id: 'flare', name: 'Flare', line: 'Every few seconds the lantern bursts and throws them back.', max: 3 },
  { id: 'afterburn', name: 'Afterburn', line: 'The burnt leave a patch of fire behind.', max: 2 },
  { id: 'steady', name: 'Steady Hand', line: 'Blows land softer. Nothing shoves you.', max: 1 },
  { id: 'second', name: 'Second Wind', line: 'Once, when the light should die, it flares instead.', max: 1 },
];

const BY_ID = Object.create(null);
for (const u of UPGRADES) BY_ID[u.id] = u;

export class Upgrades {
  constructor(base) {
    this.base = base; // the config object, never written
    this.rank = Object.create(null);
    this.order = []; // the ids taken this run, in the order each was first taken
    this.scratch = [];
    this.reset();
  }

  reset() {
    for (const u of UPGRADES) this.rank[u.id] = 0;
    this.order.length = 0;
  }

  // The build of the run for the end card, in the order each was first taken:
  // "Brighter 2 · Wisps 1 · Hotter 3". Empty when no card was picked.
  summary() {
    return this.order.map((id) => (BY_ID[id].max > 1 ? `${BY_ID[id].name} ${this.rank[id]}` : BY_ID[id].name)).join(' · ');
  }

  // Up to n different upgrades from the ranks still open, written into out (ids).
  draw(n, out) {
    const pool = this.scratch;
    pool.length = 0;
    for (const u of UPGRADES) if (this.rank[u.id] < u.max) pool.push(u.id);
    out.length = 0;
    while (out.length < n && pool.length > 0) {
      const i = Math.floor(Math.random() * pool.length);
      out.push(pool[i]);
      pool[i] = pool[pool.length - 1];
      pool.pop();
    }
    return out;
  }

  // What a card shows for an upgrade about to be taken.
  card(id) {
    const u = BY_ID[id];
    return { name: u.name, line: u.line, rank: this.rank[id] + 1, max: u.max };
  }

  // Takes one rank and applies it. Returns the new rank.
  take(id, live, player) {
    const u = BY_ID[id];
    if (!u || this.rank[id] >= u.max) return 0;
    this.rank[id]++;
    if (this.rank[id] === 1) this.order.push(id);
    this.apply(live);
    if (id === 'vigour') player.heal(this.base.upVigour);
    return this.rank[id];
  }

  // Every effect of every rank, written onto the live values from the base numbers.
  apply(live) {
    const b = this.base;
    const r = this.rank;
    live.lanternSpread = 1 + b.upBrighter * r.brighter; // the pool's shape follows this
    live.lanternRadius = b.lanternRadius * live.lanternSpread;
    const hot = 1 + b.upHotter * r.hotter;
    live.lanternDamageCentre = b.lanternDamageCentre * hot;
    live.lanternDamageEdge = b.lanternDamageEdge * hot;
    live.playerHealth = b.playerHealth + b.upVigour * r.vigour;
    live.playerSpeed = b.playerSpeed * (1 + b.upSwift * r.swift);
    live.emberDraw = b.upDraw * r.draw; // added to the pull, whichever of its two measures is in force
    live.emberPullRadius = b.emberPullRadius + live.emberDraw;
    live.oilBurn = (b.oilTank / Math.max(1, b.oilSeconds)) * (1 + b.upBrighterOil * r.brighter); // per second
    live.wisps = r.wisps; // how many orbit the player
    live.flareGap = r.flare > 0 ? Math.max(1, b.flareEvery - b.flareStep * (r.flare - 1)) : 0; // 0 is no flare
    live.afterburn = r.afterburn;
    live.damageTaken = r.steady > 0 ? 1 - b.upSteady : 1;
    live.noShove = r.steady > 0;
    live.secondWind = r.second > 0;
  }
}
