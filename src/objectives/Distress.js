// The response team took a separate evacuation route from the ward crew.
export const CALLS = {
  facility:{ name:"Kit Rao", role:"fitter", beacon:[3,7], shelter:[5,19] },
  flood:{ name:"June Moss", role:"diver", beacon:[12,13], shelter:[2,6] },
  ward:{ name:"Noor Bell", role:"medic", beacon:[8,14], shelter:[18,2] },
  echo:{ name:"Leo Chen", role:"archivist", beacon:[11,13], shelter:[2,2] },
  signal:{ name:"Rosa West", role:"operator", beacon:[7,14], shelter:[18,2] },
  storm:{ name:"Sam Holt", role:"rigger", beacon:[12,14], shelter:[2,3] }
};

export class Distress {
  constructor(id) {
    this.call = CALLS[id];
    this.status = "waiting";
    this.remaining = 45;
  }

  get target() {
    if (this.status === "waiting") return this.call.beacon;
    if (this.status === "active") return this.call.shelter;
    return null;
  }

  use() {
    if (this.status === "waiting") this.status = "active";
    else if (this.status === "active") this.status = "saved";
    else return false;
    return true;
  }

  tick(dt) {
    if (this.status !== "active") return false;
    this.remaining = Math.max(0,this.remaining-dt);
    if (this.remaining > 0) return false;
    this.status = "lost";
    return true;
  }

  get label() {
    const name = this.call.name.toUpperCase();
    if (this.status === "waiting") return "◇ OPTIONAL   ! ANSWER SOS • 45s TO RESCUE";
    if (this.status === "active") return `+ REACH ${name} • ${Math.ceil(this.remaining)}s`;
    return name + (this.status === "saved" ? " • EVACUATED" : " • SIGNAL LOST");
  }

  serialize() { return {status:this.status,remaining:this.remaining}; }

  restore(state) {
    if (!state) return;
    this.status = state.status;
    this.remaining = state.remaining;
  }
}

export function rescued(run) {
  return Object.values(run.responders).filter(status=>status==="saved").length;
}
