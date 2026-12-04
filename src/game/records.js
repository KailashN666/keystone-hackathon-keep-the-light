const KEY = 'keepthelight.records';

const whole = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

// The best nights played in this browser: the longest survived, the most skelms burned, the
// highest level, how many dawns were reached and whether NightNight Ma was ever burned. Kept in local storage, which can be missing,
// full or forbidden (a private window, a sandboxed frame): the game runs the same without it and
// the records last for the visit.
export class Records {
  constructor() {
    this.time = 0; // seconds survived, at best
    this.burned = 0;
    this.level = 0;
    this.dawns = 0;
    this.ma = false; // NightNight Ma has been burned, once at least
    this.nights = 0; // nights played to their end; 0 until there is a record to show or to beat
    this.beat = { time: false, burned: false, level: false }; // what the last night beat
    this.load();
  }

  load() {
    try {
      const o = JSON.parse(window.localStorage.getItem(KEY));
      if (!o || typeof o !== 'object') return;
      this.time = Number.isFinite(o.time) && o.time > 0 ? o.time : 0;
      this.burned = whole(o.burned);
      this.level = whole(o.level);
      this.dawns = whole(o.dawns);
      this.ma = o.ma === true;
      this.nights = Math.max(whole(o.nights), this.time > 0 ? 1 : 0);
    } catch (err) {
      // nothing kept here: the records start from this visit
    }
  }

  save() {
    try {
      window.localStorage.setItem(KEY, JSON.stringify({ time: this.time, burned: this.burned, level: this.level, dawns: this.dawns, ma: this.ma, nights: this.nights }));
    } catch (err) {
      // they last for this visit only
    }
  }

  // A night has ended. Returns which records it beat; the first night ever sets them and beats
  // none, since there was nothing to beat.
  note(seconds, burned, level, dawn, ma) {
    const had = this.nights > 0;
    const beat = this.beat;
    beat.time = had && seconds > this.time + 0.5;
    beat.burned = had && burned > this.burned;
    beat.level = had && level > this.level;
    this.time = Math.max(this.time, seconds);
    this.burned = Math.max(this.burned, burned);
    this.level = Math.max(this.level, level);
    if (dawn) this.dawns++;
    if (ma) this.ma = true;
    this.nights++;
    this.save();
    return beat;
  }
}
