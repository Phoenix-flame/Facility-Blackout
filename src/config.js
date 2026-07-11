export const TILE = 4;
export const WALL_HEIGHT = 3.2;
export const PLAYER = { radius: .42, height: 1.68, walkSpeed: 5.2, sprintSpeed: 8.1, acceleration: 28, friction: 16, maxHealth: 100, armorAbsorption: .45 };
export const DIFFICULTIES = {
  Recruit: { health: .72, damage: .68, reaction: 1.3, accuracy: .65, rate: .78, count: .78 },
  Operative: { health: 1, damage: 1, reaction: 1, accuracy: 1, rate: 1, count: 1 },
  Nightmare: { health: 1.42, damage: 1.38, reaction: .62, accuracy: 1.35, rate: 1.28, count: 1.25 }
};
export const DEFAULT_SETTINGS = { sensitivity: 1.25, volume: .65, resolution: "426x240", fov: 78, bob: true, shake: true, crosshair: true, showFps: false };
export const WEAPONS = [
  { id:"arc", name:"ARC PISTOL", ammo:"cells", damage:18, magazine:12, reserveMax:180, fireDelay:.28, reload:1.05, spread:.012, pellets:1, recoil:.55, automatic:false, color:"#9bffde" },
  { id:"scatter", name:"SCATTER CANNON", ammo:"shells", damage:12, magazine:6, reserveMax:48, fireDelay:.82, reload:1.6, spread:.075, pellets:8, recoil:1.2, automatic:false, color:"#ffc45a" },
  { id:"pulse", name:"PULSE CARBINE", ammo:"pulse", damage:12, magazine:30, reserveMax:240, fireDelay:.105, reload:1.75, spread:.028, pellets:1, recoil:.35, automatic:true, color:"#80a8ff" }
];
export const ENEMY_TYPES = {
  crawler:{ name:"Crawling Specimen", health:45, speed:4.3, detect:14, attackRange:1.35, damage:12, cooldown:.8, color:0x9fc64b, score:150, radius:.44, ranged:false },
  drone:{ name:"Facility Guard Drone", health:75, speed:2.6, detect:18, attackRange:9, damage:10, cooldown:1.5, color:0x55c7d9, score:250, radius:.52, ranged:true },
  heavy:{ name:"Heavy Mutant", health:170, speed:1.75, detect:16, attackRange:1.7, damage:24, cooldown:1.35, color:0xb64338, score:500, radius:.7, ranged:false }
};
