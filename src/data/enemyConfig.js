export const ENEMY_TYPES = {
  crawler:{ name:"Crawling Specimen", health:45, speed:4.3, detect:14, hearing:1.15, attackRange:1.35, preferredRange:1.1, damage:12, cooldown:.8, stagger:16, mass:1, color:0x9fc64b, score:150, radius:.44, ranged:false },
  drone:{ name:"Facility Guard Drone", health:75, speed:2.6, detect:18, hearing:1.35, attackRange:9, preferredRange:7, damage:10, cooldown:1.5, stagger:24, mass:1.8, color:0x55c7d9, score:250, radius:.52, ranged:true },
  heavy:{ name:"Heavy Mutant", health:170, speed:1.75, detect:16, hearing:.85, attackRange:1.7, preferredRange:1.4, damage:24, cooldown:1.35, stagger:42, mass:4.5, color:0xb64338, score:500, radius:.7, ranged:false }
};
