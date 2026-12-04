// A tiny event bus. The game emits named events with a payload and never listens to them itself;
// sound (audio.js) and anything else that only reacts attaches here without touching gameplay.
//
// Events and their payloads:
//   burn     { kind }                 a skelm ignites (kind: 0 Shambler, 1 Runner, 2 Brute)
//   kill     { kind, x, z }           a skelm burns away
//   hit      { kind, damage }         the player is touched
//   levelup  { level }
//   upgrade  { id, rank }
//   pickup   { which }                'wildfire', 'frost', 'thunder' or 'wisp'
//   oil      { oil }                  a can is collected
//   beacon   { count }                a beacon is lit
//   phase    { which, index }         'shamblers', 'runners', 'brutes', 'swell'
//   lowoil   { oil }                  once each time the gauge falls under the mark
//   death    { cause, time }          cause is 'skelms' or 'oil'
//   dawn     { time }
//   streak   (nothing)                a kill streak: the lantern flares
//   lunge    { dist }                 a Runner begins a lunge, dist metres from the player
//   step     { dist }                 a Brute's footfall within earshot, dist metres from the player
//
// The payloads of burn, kill, hit, lunge and step are reused between calls: copy what you keep.
export class Emitter {
  constructor() {
    this.map = new Map();
  }

  on(name, fn) {
    let list = this.map.get(name);
    if (!list) this.map.set(name, (list = []));
    list.push(fn);
    return () => this.off(name, fn);
  }

  off(name, fn) {
    const list = this.map.get(name);
    if (!list) return;
    const i = list.indexOf(fn);
    if (i !== -1) list.splice(i, 1);
  }

  emit(name, payload) {
    const list = this.map.get(name);
    if (!list) return;
    for (let i = 0; i < list.length; i++) list[i](payload);
  }
}

// The one bus of the game.
export const events = new Emitter();
