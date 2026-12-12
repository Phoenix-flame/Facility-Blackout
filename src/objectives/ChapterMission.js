export class ChapterMission {
  constructor(spec, random) {
    this.spec = spec;
    this.phrase = spec.phrases ? spec.phrases[Math.floor(random.next() * spec.phrases.length)] : "";
    this.completed = [];
    this.elapsed = 0;
    this.mistakes = 0;
    this.remaining = 0;
  }

  get ready() { return this.completed.length === this.spec.stations.length; }
  get water() { return this.spec.type === "drain" ? 1 - this.completed.length / this.spec.stations.length : 0; }

  get bonusEarned() {
    if (!this.ready) return false;
    if (this.spec.type === "drain") return this.elapsed <= this.spec.bonusTime;
    if (this.spec.type === "chord") return this.mistakes === 0;
    return this.spec.seconds - this.remaining <= this.spec.bonusTime;
  }

  use(id) {
    if (this.ready || !this.spec.stations.some(item => item.id === id)) return "inactive";
    if (this.completed.includes(id)) return "inactive";
    if (this.phrase && this.phrase[this.completed.length] !== id) {
      this.mistakes++;
      this.completed = [];
      return "wrong";
    }
    this.completed.push(id);
    if (this.spec.type === "relay") this.remaining = this.spec.seconds;
    return this.ready ? "ready" : "progress";
  }

  tick(dt) {
    if (!this.ready) this.elapsed += dt;
    if (this.remaining <= 0) return false;
    this.remaining = Math.max(0, this.remaining - dt);
    if (this.remaining > 0) return false;
    this.completed = [];
    return true;
  }

  get objective() {
    if (this.spec.type === "relay") return this.ready ? "Sprint to the north helipad" : "Collect the live core at the south mast";
    if (this.ready) return "Enter the north lift";
    if (this.phrase) return `Tune ${this.phrase.split("").join(" → ")}   [T] Replay tones`;
    return "Open both pump valves in any order";
  }

  get progress() {
    if (this.remaining > 0) return [this.remaining / this.spec.seconds, `CORE • ${Math.ceil(this.remaining)}s`];
    const count = this.completed.length;
    return [count / this.spec.stations.length, this.ready ? "LIFT ONLINE" : `${count} / ${this.spec.stations.length}   •   [M] MAP`];
  }

  serialize() {
    return { phrase:this.phrase, completed:[...this.completed], elapsed:this.elapsed, mistakes:this.mistakes, remaining:this.remaining };
  }

  restore(state) {
    this.phrase = state.phrase;
    this.completed = [...state.completed];
    this.elapsed = state.elapsed;
    this.mistakes = state.mistakes;
    this.remaining = state.remaining;
  }
}
