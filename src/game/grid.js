// A uniform grid over the ground for neighbour queries. Cells wrap around (hashed), so a fixed
// amount of memory covers the whole veld; a false neighbour from a far cell is rejected by the
// distance check of whoever queries. Rebuilt every step, no allocation.
export class Grid {
  constructor(capacity, cellSize, cells = 64) {
    this.cellSize = cellSize;
    this.cells = cells; // a power of two
    this.mask = cells - 1;
    this.heads = new Int32Array(cells * cells);
    this.next = new Int32Array(capacity);
    this.clear();
  }

  clear() {
    this.heads.fill(-1);
  }

  cellX(x) {
    return Math.floor(x / this.cellSize);
  }

  cellZ(z) {
    return Math.floor(z / this.cellSize);
  }

  key(cx, cz) {
    return (cz & this.mask) * this.cells + (cx & this.mask);
  }

  insert(i, x, z) {
    const key = this.key(this.cellX(x), this.cellZ(z));
    this.next[i] = this.heads[key];
    this.heads[key] = i;
  }
}
