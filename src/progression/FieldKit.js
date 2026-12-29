import { findByType, TAPES } from "../data/collectibles.js";

export const BRANCHES = [
  { title:"Trauma care", color:"#7df1c3", skills:[
    { id:"medic", name:"Triage", effect:"Med kits restore 25% more health." },
    { id:"vitals", name:"Cardiac reserve", effect:"Gain 25 health and raise your limit to 125." },
    { id:"plates", name:"Ceramic plates", effect:"Armor absorbs 65% of damage, up from 45%." }
  ] },
  { title:"Weapons", color:"#ffc16c", skills:[
    { id:"loader", name:"Fast hands", effect:"Reload every weapon in 20% less time." },
    { id:"steady", name:"Steady aim", effect:"Reduce shot spread by 30%." },
    { id:"power", name:"Overdrive", effect:"Deal 15% more damage with all weapons." }
  ] },
  { title:"Fieldcraft", color:"#87cfff", skills:[
    { id:"stride", name:"Servomotors", effect:"Sprint 12% faster, including in water." },
    { id:"shield", name:"Capacitor", effect:"7s shields. Gain a charge now and on sentry core kills." },
    { id:"salvage", name:"Reclamation", effect:"Gain 35% more reserve ammo from supplies." }
  ] }
];

const nodes = BRANCHES.flatMap(({ skills }) => skills.map((skill, i) => ({
  ...skill, cost:i ? 2 : 1, requires:i ? skills[0].id : null
})));
const find = id => nodes.find(skill => skill.id === id);

export class FieldKit {
  constructor(chapter, state = {}) {
    this.chapter = chapter;
    this.finds = new Set((state.finds ?? []).filter(id => findByType.has(id)));
    this.inherited = new Set((state.inherited ?? []).filter(find));
    this.learned = new Set(this.inherited);
    for (const id of state.learned ?? []) this.learn(id);
  }

  get points() {
    return this.chapter + 1 + this.modules - [...this.learned].reduce((sum,id) => sum + (this.inherited.has(id) ? 0 : find(id).cost), 0);
  }

  get modules() { return [...this.finds].filter(id => findByType.get(id).module).length; }
  get tapeCount() { return this.finds.size - this.modules; }
  get complete() { return this.tapeCount === TAPES.length; }

  collect(id) {
    if (!findByType.has(id) || this.finds.has(id)) return false;
    this.finds.add(id);
    return true;
  }

  has(id) { return this.learned.has(id); }

  status(id) {
    const node = find(id);
    if (!node) return "Unknown";
    if (this.has(id)) return "Installed";
    if (node.requires && !this.has(node.requires)) return "Needs " + find(node.requires).name;
    return (this.points < node.cost ? "Need " : "Install · ") + node.cost + (node.cost === 1 ? " pt" : " pts");
  }

  canLearn(id) {
    const node = find(id);
    return !!node && !this.has(id) && this.points >= node.cost && (!node.requires || this.has(node.requires));
  }

  learn(id) {
    if (!this.canLearn(id)) return false;
    this.learned.add(id);
    return true;
  }

  serialize() { return { learned:[...this.learned], finds:[...this.finds], inherited:[...this.inherited] }; }
}
