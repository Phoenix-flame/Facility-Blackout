import { CALLS } from "../objectives/Distress.js";
import { CAMPAIGN } from "../data/campaign.js";
import { FINDS } from "../data/collectibles.js";

export function drawBriefing(data, solo, mission = data.mission) {
  const panel = document.querySelector("#route");
  const accent = "#" + data.zones[0].palette.accent.toString(16).padStart(6,"0");
  panel.style.setProperty("--sector", accent);
  const canvas = panel.querySelector("canvas");
  const unit = 24;
  canvas.width = data.size.width * unit;
  canvas.height = data.size.height * unit;
  canvas.setAttribute("aria-label", data.name + " floor plan");
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#07100e";
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle = "#15241f";
  for (let x=0;x<canvas.width;x+=unit) {
    for (let y=0;y<canvas.height;y+=unit) ctx.fillRect(x+1,y+1,unit-2,unit-2);
  }
  ctx.fillStyle = accent;
  ctx.globalAlpha = .55;
  for (const [x,z] of data.walls) ctx.fillRect(x*unit,z*unit,unit,unit);
  ctx.globalAlpha = 1;
  ctx.font = "bold 26px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  function mark([x,z], label, color) {
    const cx = (x+.5)*unit, cy = (z+.5)*unit;
    ctx.fillStyle = "#020a09";
    ctx.fillRect(cx-16,cy-16,32,32);
    ctx.fillStyle = color;
    ctx.fillText(label,cx,cy+1);
  }
  for (const item of FINDS) {
    if (item.chapter !== data.id) continue;
    const [x,z] = item.cell;
    ctx.fillStyle = item.module ? "#ffcb43" : "#ec8bff";
    ctx.fillRect(x*unit+5, z*unit+5, 14, 14);
  }
  if (mission) {
    for (const station of mission.stations) mark(station.cell,station.id,"#fff0c7");
  } else {
    mark(data.pickups.find(p=>p[2]==="red-key"), "K", "#ff6552");
    mark(data.switch.cell,"T","#fff0c7");
  }
  mark(CALLS[data.id].beacon,"!","#56faff");
  mark(data.player,"S","#b8ff65");
  mark(data.exit.cell,"↑","#b8ff65");

  const route = document.querySelector("#route-list");
  route.replaceChildren();
  for (const [index, chapter] of CAMPAIGN.entries()) {
    const row = document.createElement("li");
    const past = !solo && index < CAMPAIGN.indexOf(data);
    row.textContent = (past ? "✓ " : "0" + (index + 1) + " ") + chapter.name;
    if (chapter === data) row.setAttribute("aria-current","step");
    route.append(row);
  }
}
