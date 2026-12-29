import { DeterministicRandom } from "../core/DeterministicRandom.js";
import { zoneAtCell } from "../data/zoneConfig.js";

export function createRun(mode = "campaign", seed = Date.now()) {
  return { mode, seed, choices:{}, responders:{} };
}

// Shuffle only authored supply slots in the same sector. Keys, objectives,
// equipment guaranteed by the lift and permanent collectibles stay put.
export function shuffleSupplies(data, seed) {
  const random = new DeterministicRandom(seed);
  const groups = new Map();
  const pickups = data.pickups.map(row=>[...row]);
  for (const row of pickups) {
    if (row[2] === "red-key") continue;
    const zone = zoneAtCell(row[0],row[1],data.zones).id;
    if (!groups.has(zone)) groups.set(zone,[]);
    groups.get(zone).push(row);
  }
  for (const slots of groups.values()) {
    for (let i=slots.length-1;i>0;i--) {
      const j = Math.floor(random.next()*(i+1));
      [slots[i][2], slots[j][2]] = [slots[j][2], slots[i][2]];
    }
  }
  return pickups;
}

export function chapterSeed(run,chapter) {
  return (run.seed + Math.imul(chapter,0x9e3779b9)) >>> 0;
}

export function prepareDeck(data,run,chapter) {
  const pickups = shuffleSupplies(data,chapterSeed(run,chapter));
  return { ...data,pickups };
}
