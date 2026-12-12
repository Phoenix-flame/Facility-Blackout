export const FACILITY_ZONES = [
  {
    id:"generator", name:"GENERATOR & MAINTENANCE", bounds:{ min:[0,0], max:[7,21] },
    connections:["labs"],
    palette:{ floor:0x473b2f, wall:0x715b45, ceiling:0x483e30, accent:0xffa33a, fog:0x130b05 },
    textureStyle:"industrial", lighting:"flicker", ambience:{ frequency:38, lfo:1.8, gain:.026, wave:"sawtooth" },
    landmark:{ type:"turbine", cell:[4,4] }, enemyMix:["crawler","heavy"], rhythm:"close-quarters pressure"
  },
  {
    id:"labs", name:"RESEARCH LABORATORIES", bounds:{ min:[8,0], max:[17,21] },
    connections:["generator","security"],
    palette:{ floor:0x304640, wall:0x315a57, ceiling:0x263c3b, accent:0x5ffff1, fog:0x071716 },
    textureStyle:"clinical", lighting:"pulse", ambience:{ frequency:56, lfo:.32, gain:.017, wave:"sine" },
    landmark:{ type:"containment", cell:[9,4] }, enemyMix:["crawler","drone"], rhythm:"room-to-room investigation"
  },
  {
    id:"security", name:"SECURITY & CONTROL", bounds:{ min:[18,8], max:[29,21] },
    connections:["labs","extraction"],
    palette:{ floor:0x303b4d, wall:0x344152, ceiling:0x202b39, accent:0xff4c42, fog:0x080d15 },
    textureStyle:"armored", lighting:"alert", ambience:{ frequency:46, lfo:.7, gain:.021, wave:"square" },
    landmark:{ type:"command", cell:[22,16] }, enemyMix:["drone","sentry"], rhythm:"ranged defense and flanking"
  },
  {
    id:"extraction", name:"UNDERGROUND EXTRACTION", bounds:{ min:[18,0], max:[29,7] },
    connections:["security"],
    palette:{ floor:0x2d4439, wall:0x29483a, ceiling:0x172a22, accent:0x67ff8f, fog:0x04120b },
    textureStyle:"runway", lighting:"sweep", ambience:{ frequency:29, lfo:.12, gain:.03, wave:"triangle" },
    landmark:{ type:"elevator", cell:[27,3] }, enemyMix:["heavy","sentry"], rhythm:"open final confrontation"
  }
];

export function zoneAtCell(x, z, zones = FACILITY_ZONES) {
  return zones.find(zone => x >= zone.bounds.min[0] && x <= zone.bounds.max[0] && z >= zone.bounds.min[1] && z <= zone.bounds.max[1]) || zones[0];
}
