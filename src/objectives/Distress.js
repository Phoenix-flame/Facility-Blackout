// The response team took a separate evacuation route from the ward crew.
export const CALLS = {
  facility:{ name:"Kit Rao", beacon:[3,7], shelter:[5,19],
    message:"The south hatch jammed. Can you reach the outside release?" },
  flood:{ name:"June Moss", beacon:[12,13], shelter:[2,6], guard:[[3,3,"crawler"],[4,7,"drone"]],
    message:"My air line caught in the grate. Cover me while I cut it free." },
  ward:{ name:"Noor Bell", beacon:[8,14], shelter:[18,2], supply:[7,5], item:"trauma bag",
    message:"I used the last dressing on a patient. Bring the bag from isolation." },
  echo:{ name:"Leo Chen", beacon:[11,13], shelter:[2,2],
    message:"The archive sealed itself. Release the west fire door from your side." },
  signal:{ name:"Rosa West", beacon:[7,14], shelter:[18,2], guard:[[16,5,"crawler"],[18,6,"drone"]],
    message:"Security heard my radio. Cover the hatch while I key in the code." },
  storm:{ name:"Sam Holt", beacon:[12,14], shelter:[2,3], supply:[8,8], item:"safety line",
    message:"My harness snapped. Get the spare line from the center deck." }
};

export class Distress {
  constructor(id) {
    this.call = CALLS[id];
    this.status = "waiting";
    this.remaining = 45;
    this.hold = 0;
  }

  get target() {
    if (this.status === "waiting") return this.call.beacon;
    if (this.status === "supply") return this.call.supply;
    if (this.status === "active" || this.status === "guard") return this.call.shelter;
    return null;
  }

  get symbol() {
    return this.status === "waiting" ? "!" : this.status === "supply" ? "*" : "+";
  }

  use() {
    if (this.status === "waiting") this.status = this.call.supply ? "supply" : "active";
    else if (this.status === "supply") this.status = "active";
    else if (this.status === "active") this.status = this.call.guard ? "guard" : "saved";
    else return false;
    return true;
  }

  tick(dt,near = false) {
    if (!this.target || this.status === "waiting") return false;
    if (this.status === "guard" && near) {
      this.hold += Math.min(dt,this.remaining);
      if (this.hold>=6) {
        this.status = "saved";
        return true;
      }
    }
    this.remaining = Math.max(0,this.remaining-dt);
    if (this.remaining > 0) return false;
    this.status = "lost";
    return true;
  }

  get label() {
    const name = this.call.name.toUpperCase();
    const clock = Math.ceil(this.remaining)+"s";
    if (this.status === "waiting") return "! OPTIONAL SOS • 45s ON ACCEPT";
    if (this.status === "supply") return `* FIND ${this.call.item.toUpperCase()} • ${clock}`;
    if (this.status === "guard") return `+ GUARD ${name} • ${Math.floor(this.hold)}/6s • ${clock}`;
    if (this.status === "active") return `+ REACH ${name} • ${clock}`;
    return name + (this.status === "saved" ? " • EVACUATED" : " • SIGNAL LOST");
  }

  serialize() { return {status:this.status,remaining:this.remaining,hold:this.hold}; }

  restore(state) {
    if (!state) return;
    this.status = state.status;
    this.remaining = state.remaining;
    this.hold = state.hold ?? 0;
  }
}

export function rescued(run) {
  return Object.values(run.responders).filter(status=>status==="saved").length;
}
