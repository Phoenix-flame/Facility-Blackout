export class DeterministicRandom {
  constructor(seed = Date.now()) {
    this.state = (Number(seed) >>> 0) || 0x6d2b79f5;
  }

  next() {
    let value = this.state;
    value ^= value << 13;
    value ^= value >>> 17;
    value ^= value << 5;
    this.state = value >>> 0;
    return this.state / 0x100000000;
  }

  range(min, max) { return min + this.next() * (max - min); }

  serialize() { return this.state >>> 0; }

  restore(state) { this.state = (Number(state) >>> 0) || 0x6d2b79f5; }
}
