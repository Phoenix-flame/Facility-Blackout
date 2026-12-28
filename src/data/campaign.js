import { LEVEL_DEFINITION } from "./levelDefinition.js";

// Coordinates are grid cells, with north at the top. Rectangles include both endpoints.
function deck({ id, name, briefing, palette, ambience, textureStyle, lighting, blocks, ...content }) {
  const size = { width:21, height:17 };
  const walls = [];
  for (let z = 0; z < size.height; z++) {
    for (let x = 0; x < size.width; x++) {
      const border = x === 0 || z === 0 || x === size.width - 1 || z === size.height - 1;
      if (border || blocks.some(([x1,z1,x2,z2]) => x >= x1 && x <= x2 && z >= z1 && z <= z2)) walls.push([x,z]);
    }
  }
  const zone = {
    id, name, palette, ambience, textureStyle, lighting, connections:[],
    bounds:{ min:[0,0], max:[size.width - 1, size.height - 1] }
  };
  return { id, name, briefing, size, walls, zones:[zone], doors:[], ramps:[], barrels:[], ...content };
}

const flood = deck({
  id:"flood", name:"The Drowned Line",
  briefing:"The lift stalled below the river. Drain both pump halls to expose the north lift. Each valve lowers the water and makes travel faster.",
  palette:{ floor:0x295664, wall:0x426882, ceiling:0x274152, accent:0x61e7ff, fog:0x082538 },
  ambience:{ frequency:44, lfo:.42, gain:.024, wave:"triangle", noise:460 }, textureStyle:"industrial", lighting:"pulse",
  // Two long service islands frame a central channel with crossover bridges.
  blocks:[[5,3,7,6],[5,9,7,12],[13,3,15,6],[13,9,15,12],[9,5,11,5],[9,10,11,10],[1,8,2,8],[18,8,19,8]],
  player:[10,14], exit:{cell:[10,1]},
  mission:{ type:"drain", stations:[
    { id:"W", name:"West pump", cell:[2,4] }, { id:"E", name:"East pump", cell:[18,4] }
  ], bonus:"Fast drainage", bonusTime:45 },
  lights:[[10,13,"zone"],[3,11,"zone"],[17,11,"zone"],[3,4,"zone"],[17,4,"zone"],[10,7,"zone"],[10,2,"green"]],
  enemies:[[3,10,"crawler"],[17,9,"drone"],[4,5,"crawler"],[16,6,"heavy"],[10,8,"drone"],[12,2,"crawler"]],
  crates:[[4,13],[15,14],[8,7],[12,8],[3,2],[16,2]],
  pickups:[[9,13,"health-large"],[11,13,"shells"],[2,12,"armor-shard"],[17,12,"cells"],[4,7,"pulse"],[16,7,"health-small"],[10,4,"energy"]]
});

const ward = deck({
  id:"ward", name:"The Last Ward",
  briefing:"Twelve people are breathing through two failing scrubbers. Take one oxygen tank at a time from depot O to shelters A and B.",
  palette:{ floor:0x344c46, wall:0x467766, ceiling:0x264137, accent:0x72ffd0, fog:0x081d19 },
  ambience:{ frequency:53, lfo:.65, gain:.024, wave:"sine", noise:780 }, textureStyle:"clinical", lighting:"pulse",
  // Two isolation wards share an oxygen depot. Return through the central aisle.
  blocks:[[4,2,6,6],[14,2,16,6],[8,3,12,4],[2,8,5,9],[15,8,18,9],
    [8,7,8,10],[12,7,12,10],[4,12,7,13],[13,12,16,13]],
  player:[10,15], exit:{ cell:[10,1] },
  mission:{ type:"rescue", stations:[
    { id:"O", name:"oxygen tank", cell:[10,10], color:0x77deff },
    { id:"A", name:"west shelter", cell:[2,4] }, { id:"B", name:"east shelter", cell:[18,4] }
  ], bonus:"Golden minute", bonusTime:60 },
  lights:[[10,13,"zone"],[10,9,"zone"],[4,11,"zone"],[16,11,"zone"],[2,5,"zone"],[18,5,"zone"],[10,2,"green"]],
  enemies:[[6,10,"crawler"],[14,10,"crawler"],[3,7,"drone"],[17,6,"heavy"],[7,4,"crawler"],[13,3,"drone"],[10,5,"sentry"]],
  crates:[[3,12],[17,12],[7,8],[13,8],[1,6],[19,6],[11,2]],
  barrels:[[5,10],[15,10]],
  pickups:[[9,13,"health-large"],[11,13,"armor-shard"],[10,7,"pulse"],[3,5,"shells"],[17,5,"cells"],
    [2,10,"health-small"],[18,10,"health-small"],[9,2,"weapon-energy"]]
});

const echo = deck({
  id:"echo", name:"Echo Vault",
  briefing:"The archive answers in chords. Read the three letters in the objective or follow the tones. Tune the resonators in order. A wrong note restarts the phrase.",
  palette:{ floor:0x41335a, wall:0x765588, ceiling:0x392c55, accent:0xde87ff, fog:0x211032 },
  ambience:{ frequency:65.41, lfo:.1, gain:.033, wave:"sine" }, textureStyle:"clinical", lighting:"pulse",
  // Three listening chambers and a broken octagonal arcade around the atrium.
  blocks:[[6,1,6,5],[14,1,14,5],[1,7,4,7],[16,7,19,7],[8,6,9,6],[11,6,12,6],
    [6,9,7,10],[13,9,14,10],[3,11,4,13],[16,11,17,13],[8,12,8,14],[12,12,12,14]],
  player:[10,14], exit:{cell:[10,2]},
  mission:{ type:"chord", stations:[
    { id:"A", name:"Bass", cell:[3,3], note:220, color:0xff9f58 },
    { id:"B", name:"Alto", cell:[10,9], note:277.18, color:0x61ffe2 },
    { id:"C", name:"Soprano", cell:[17,3], note:329.63, color:0xff71ca }
  ], phrases:["BAC","CAB","ACB"], bonus:"Perfect pitch" },
  lights:[[10,12,"zone"],[3,4,"zone"],[17,4,"zone"],[10,8,"zone"],[5,9,"zone"],[15,9,"zone"],[10,3,"green"]],
  enemies:[[5,6,"drone"],[15,6,"drone"],[2,9,"crawler"],[18,9,"crawler"],[7,4,"heavy"],[12,3,"sentry"]],
  crates:[[4,5],[16,5],[9,4],[12,10],[7,13],[13,13]],
  pickups:[[10,13,"health-large"],[9,11,"pulse"],[11,11,"cells"],[1,10,"armor-full"],[18,12,"shells"],[8,2,"energy"],[15,7,"health-small"]]
});

const signal = deck({
  id:"signal", name:"Dead Air",
  briefing:"The rescue channel rejects calls from a closed facility. Align aerials L and R, then transmit the signed ward manifest from the circle at T.",
  palette:{ floor:0x493236, wall:0x72494e, ceiling:0x322433, accent:0xff6165, fog:0x210e1d },
  ambience:{ frequency:72, lfo:.28, gain:.024, wave:"triangle", noise:1600 }, textureStyle:"armored", lighting:"alert",
  blocks:[[3,3,7,4],[13,3,17,4],[9,1,9,3],[11,1,11,3],[5,6,6,9],[14,6,15,9],
    [3,11,6,12],[14,11,17,12],[8,11,9,13],[11,11,12,13]],
  player:[10,15], exit:{ cell:[10,1] },
  mission:{ type:"upload", stations:[
    { id:"L", name:"west aerial", cell:[2,8] }, { id:"R", name:"east aerial", cell:[18,8] },
    { id:"T", name:"transmitter", cell:[10,8], color:0x77deff }
  ], seconds:16, radius:6, bonus:"Unbroken signal",
  waves:[
    { at:0, enemies:[[7,5,"crawler"],[13,5,"crawler"],[10,14,"drone"]] },
    { at:8, earliest:6, latest:10, enemies:[[6,10,"drone"],[14,10,"heavy"]] }
  ] },
  lights:[[10,13,"zone"],[2,9,"zone"],[18,9,"zone"],[7,7,"zone"],[13,7,"zone"],[10,8,"zone"],[10,3,"green"]],
  enemies:[[7,11,"drone"],[13,11,"crawler"],[3,9,"heavy"],[17,8,"sentry"],[4,5,"crawler"],[16,6,"drone"],[10,4,"sentry"]],
  crates:[[2,13],[18,13],[8,9],[12,7],[8,6],[12,10],[4,7],[16,8]],
  barrels:[[3,6],[17,10],[12,5]],
  pickups:[[9,14,"armor-full"],[11,14,"pulse"],[5,10,"shells"],[15,10,"health-small"],
    [10,9,"health-large"],[9,7,"energy"],[11,9,"pulse"],[10,3,"cells"]]
});

const storm = deck({
  id:"storm", name:"Stormbreak",
  briefing:"Carry a live core from the south mast to the north helipad in 22 seconds. If it fades, collect another at the mast.",
  palette:{ floor:0x35425e, wall:0x485671, ceiling:0x393e58, accent:0xff8155, fog:0x303451 },
  ambience:{ frequency:34, lfo:.21, gain:.019, wave:"sawtooth", noise:2700 }, textureStyle:"armored", lighting:"sweep",
  blocks:[[4,3,5,7],[15,3,16,7],[8,5,12,6],[6,9,10,10],[13,9,14,13],[2,11,4,12],[17,10,18,11],[7,13,7,14]],
  player:[10,15], exit:{cell:[10,2]},
  mission:{ type:"relay", stations:[{ id:"K", name:"Live core", cell:[10,13] }], seconds:22, bonus:"Lightning courier", bonusTime:12 },
  lights:[[10,13,"zone"],[5,10,"zone"],[12,8,"zone"],[17,6,"zone"],[3,5,"zone"],[10,2,"green"]],
  enemies:[[11,8,"crawler"],[5,9,"heavy"],[17,8,"drone"],[3,3,"sentry"],[14,4,"drone"],[8,3,"crawler"]],
  crates:[[12,11],[6,12],[3,9],[9,8],[13,5],[7,3],[17,12]],
  pickups:[[9,14,"armor-full"],[11,14,"health-large"],[12,13,"pulse"],[6,11,"energy"],[18,7,"cells"],[13,3,"health-small"]]
});

export const CAMPAIGN = [
  { ...LEVEL_DEFINITION, id:"facility", briefing:"Find red key K in south lab storage. Power terminal T, start the override and hold the room. Take the extraction lift." },
  flood, ward, echo, signal, storm
];
