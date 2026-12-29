import { CAMPAIGN } from "../data/campaign.js";
import { createRun } from "./Run.js";

const threats = [
  ["Armored hostiles", "+30% enemy health", {health:1.3}],
  ["Crossfire", "+35% attack rate", {rate:1.35}],
  ["Hard hits", "+25% incoming damage", {damage:1.25}],
  ["Quick draw", "40% faster reactions", {reaction:.6}]
];

const conditions = [
  ["Rationing","large health and armor packs replaced by small ones"],
  ["Battery bank","start with two extra shield charges"],
  ["Low reserves","start with half reserve ammo"],
  ["Armory","start with the Energy Rifle and 90 extra energy"]
];

export function dailyOperation(now = new Date()) {
  const date = now.toISOString().slice(0,10);
  const day = Math.floor(now.getTime()/86400000);
  const chapter = day % CAMPAIGN.length;
  const seed = Math.imul(day+1,0x9e3779b9) >>> 0;
  const threat = (day + Math.floor(day/6)) % threats.length;
  const condition = (Math.floor(day/3)+Math.floor(day/7)) % conditions.length;
  const run = {...createRun("daily",seed),date,threat,condition};
  return {chapter,run,solo:true,difficultyName:"Operative"};
}

export function dailyBrief(run) {
  const [a,b] = threats[run.threat];
  const [c,d] = conditions[run.condition];
  return `${a} • ${b}. ${c} • ${d}.`;
}

export function applyDailyRules(settings,run) {
  for (const [key,multiplier] of Object.entries(threats[run.threat][2])) settings[key] *= multiplier;
}

export function dailyKit(game) {
  const {run,player,weapons} = game;
  if (run.condition === 1) player.shield.charges += 2;
  if (run.condition === 2) {
    for (const type of Object.keys(weapons.reserve)) weapons.reserve[type] = Math.floor(weapons.reserve[type]/2);
  }
  if (run.condition === 3) weapons.unlock(3,90);
}
