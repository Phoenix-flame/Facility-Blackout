export const ENEMY_TYPES = {
  crawler:{ name:"Crawling Specimen", health:45, speed:4.3, detect:14, attackRange:1.35, damage:12, cooldown:.8, color:0x9fc64b, score:150, radius:.44, ranged:false },
  drone:{ name:"Facility Guard Drone", health:75, speed:2.6, detect:18, attackRange:9, damage:10, cooldown:1.5, color:0x55c7d9, score:250, radius:.52, ranged:true },
  heavy:{ name:"Heavy Mutant", health:170, speed:1.75, detect:16, attackRange:1.7, damage:24, cooldown:1.35, color:0xb64338, score:500, radius:.7, ranged:false },
  sentry:{ name:"Security Sentry", health:135, speed:1.35, detect:22, attackRange:12, damage:7, cooldown:2.35, color:0x69747c, score:650, radius:.68, ranged:true, weakPointMultiplier:2.6, suppressive:true }
};
