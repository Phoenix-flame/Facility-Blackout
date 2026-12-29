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
  if (run.mode === "daily" && run.condition === 0) {
    for (const row of pickups) {
      if (row[2]==="health-large") row[2]="health-small";
      if (row[2]==="armor-full") row[2]="armor-shard";
    }
  }
  if (run.mode==="survival") {
    return {...data,pickups,enemies:[],mission:{type:"survival",stations:[]}};
  }
  // Story reinforcements occupy guaranteed spawn slots on Recruit too.
  let {mission,enemies} = data;
  if (run.choices.flood === "bypass") {
    if (data.id === "flood") mission = {...mission,stations:mission.stations.filter(s=>s.id==="E"),bonusTime:25};
    if (data.id === "ward") enemies = [[7,11,"crawler"],[13,11,"crawler"],...enemies];
  }
  if (run.choices.signal === "public") {
    if (data.id === "signal") mission = {
      ...mission, seconds:24,
      stations:[...mission.stations,{id:"P",name:"press relay",cell:[7,2]}],
      waves:[...mission.waves,{at:17,enemies:[[10,5,"sentry"],[3,8,"drone"],[17,8,"drone"]]}]
    };
    if (data.id === "storm") enemies = [[6,3,"drone"],[14,3,"drone"],...enemies];
  }
  return { ...data,pickups,mission,enemies };
}

export const routes = {
  flood:[
    ["drain","Drain both halls","Open W and E. Clear the ward approach."],
    ["bypass","Emergency bypass","Open E alone. Leave half the water and flush two crawlers into the ward."]
  ],
  signal:[
    ["dispatch","Rescue channel","Align L and R. Hold T for 16s to send the roll privately."],
    ["public","Public broadcast","Align L, R and P. Hold T for 24s to publish the evidence. Security will reinforce the roof."]
  ]
};

export function consequences(run,deck) {
  if (deck === "ward" && run?.choices.flood === "bypass") return "Backwash carried two crawlers into the ward.";
  if (deck === "storm" && run?.choices.signal === "public") return "The recording is public. Two more drones guard the pad.";
  return "";
}

export function combatSettings(base,run) {
  const result = {...base};
  if (run.mode === "plus") {
    result.health *= 1.35;
    result.damage *= 1.2;
    result.rate *= 1.15;
    result.reaction *= .8;
    result.count = 1;
  }
  return result;
}
