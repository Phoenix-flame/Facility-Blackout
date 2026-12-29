import { waveWarning } from "../combat/reinforcements.js";

export class ChapterMission {
  constructor(spec, random) {
    this.spec = spec;
    this.phrase = spec.phrases ? spec.phrases[Math.floor(random.next() * spec.phrases.length)] : "";
    this.completed = [];
    this.elapsed = 0;
    this.mistakes = 0;
    this.remaining = 0;
    this.carrying = false;
    this.upload = null;
  }

  get targetCount() { return this.spec.stations.length - (this.spec.type === "rescue" ? 1 : 0); }
  get aligned() { return this.spec.type === "upload" && this.completed.length >= this.targetCount-1; }
  get ready() { return this.completed.length === this.targetCount; }
  get water() { return this.spec.type === "drain" ? 1 - this.completed.length / 2 : 0; }

  get bonusEarned() {
    if (!this.ready) return false;
    if (this.spec.type === "upload") return !this.upload.interrupted;
    if (this.spec.type === "chord") return this.mistakes === 0;
    if (this.spec.type === "relay") return this.spec.seconds - this.remaining <= this.spec.bonusTime;
    return this.elapsed <= this.spec.bonusTime;
  }

  use(id) {
    if (this.ready || !this.spec.stations.some(item => item.id === id)) return "inactive";
    if (this.completed.includes(id)) return "inactive";
    if (this.spec.type === "upload" && id === "T") {
      if (!this.aligned) return "offline";
      if (this.upload) return "inactive";
      this.upload = { seconds:0, interrupted:false, paused:false, nextWave:0, dueAt:null };
      return "transmitting";
    }
    if (this.spec.type === "rescue") {
      if (id === "O") {
        if (this.carrying) return "inactive";
        this.carrying = true;
        return "loaded";
      }
      if (!this.carrying) return "empty";
      this.carrying = false;
    }
    if (this.phrase && this.phrase[this.completed.length] !== id) {
      this.mistakes++;
      this.completed = [];
      return "wrong";
    }
    this.completed.push(id);
    if (this.spec.type === "relay") this.remaining = this.spec.seconds;
    return this.ready ? "ready" : "progress";
  }

  // Leaving the circle pauses progress. Cross the halfway mark only once,
  // even when a checkpoint is restored during transmission.
  transmit(dt, inRange) {
    if (!this.upload || this.ready) return;
    const link = this.upload;
    link.paused = !inRange;
    if (!inRange) {
      link.interrupted = true;
      return;
    }
    const half = this.spec.seconds / 2;
    const previous = link.seconds;
    link.seconds = Math.min(this.spec.seconds, previous + dt);
    if (link.seconds >= this.spec.seconds) {
      this.completed.push("T");
      return "sent";
    }
    if (previous < half && link.seconds >= half) return "halfway";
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
    if (this.spec.type === "upload") {
      if (this.upload) return "Stay inside the transmitter ring at T";
      if (this.aligned) return "Start the broadcast at T";
      if (this.targetCount === 4) return "Align L, R and press relay P";
      return "Align both aerials • L and R";
    }
    if (this.spec.type === "rescue") {
      if (!this.carrying) return "Take an oxygen tank from depot O";
      const target = this.completed.length ? (this.completed.includes("A") ? "B" : "A") : "A or B";
      return "Deliver oxygen to shelter " + target;
    }
    if (this.phrase) return `Tune ${this.phrase.split("").join(" → ")}   [T] Replay tones`;
    return this.targetCount === 1 ? "Bypass • Open the east pump E" : "Open both pump valves in any order";
  }

  get progress() {
    if (this.remaining > 0) return [this.remaining / this.spec.seconds, `CORE • ${Math.ceil(this.remaining)}s`];
    if (this.upload && !this.ready) {
      const ratio = this.upload.seconds / this.spec.seconds;
      return [ratio, (this.upload.paused ? "RETURN TO T" : "SENDING") + " • " + Math.floor(ratio * 100) + "%" + waveWarning(this.upload,this.upload.seconds)];
    }
    const count = this.completed.length;
    if (this.spec.type === "rescue") {
      return [count / 2, `${count * 6} / 12 SAFE   •   ${this.carrying ? "O₂ LOADED" : this.ready ? "LIFT ONLINE" : "[M] MAP"}`];
    }
    return [count / this.targetCount, this.ready ? "LIFT ONLINE" : `${count} / ${this.targetCount}   •   [M] MAP`];
  }

  serialize() {
    return { phrase:this.phrase, completed:[...this.completed], elapsed:this.elapsed, mistakes:this.mistakes,
      remaining:this.remaining, carrying:this.carrying, upload:this.upload && { ...this.upload } };
  }

  restore(state) {
    this.phrase = state.phrase;
    this.completed = [...state.completed];
    this.elapsed = state.elapsed;
    this.mistakes = state.mistakes;
    this.remaining = state.remaining;
    this.carrying = !!state.carrying;
    this.upload = state.upload ? { ...state.upload } : null;
    // Before adaptive waves the second group always arrived at 50%.
    if (this.upload && this.upload.nextWave == null) {
      this.upload.nextWave = this.upload.seconds >= this.spec.seconds/2 ? 2 : 1;
      this.upload.dueAt = null;
    }
  }
}
