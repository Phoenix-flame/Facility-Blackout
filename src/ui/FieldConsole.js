import { dailyBrief } from "../progression/Daily.js";
import { CALLS } from "../objectives/Distress.js";
import { TAPES } from "../data/collectibles.js";
import { CAMPAIGN } from "../data/campaign.js";
import { BRANCHES } from "../progression/FieldKit.js";
import { STORY } from "../data/story.js";

export function renderConsole(game) {
  const { level, kit } = game;
  document.querySelector("#kit-chapter").textContent = level.data.name;
  document.querySelector("#kit-objective").textContent = game.currentObjective;
  const roster = Object.entries(game.run.responders).map(([id,status])=>CALLS[id].name+" • "+status);
  if (level.rescue) roster.push(level.rescue.call.name+" • "+level.rescue.status);
  let dispatch = STORY[level.data.id].dispatch;
  if (game.run.mode==="survival") dispatch = "Resupply after each wave. Extract after three or keep fighting.";
  if (game.run.mode==="daily") dispatch = dailyBrief(game.run);
  if (level.rescue?.target) dispatch += " Find ! and press E. Reach + within 45 seconds. Pick up * first if marked. Leaving the deck ends the rescue.";
  document.querySelector("#kit-dispatch").textContent = dispatch;
  document.querySelector("#kit-roster").textContent = roster.length ? "Response team / "+roster.join("   ·   ") : "";
  document.querySelector("#kit-points").textContent = kit.points + (kit.points === 1 ? " POINT" : " POINTS");
  const available = game.solo ? TAPES.filter(tape => tape.chapter === level.data.id) : TAPES;
  document.querySelector("#kit-tapes").textContent = "SHIFT TAPES · " + kit.tapeCount + "/" + available.length;
  const branches = document.querySelector("#skill-tree");
  branches.replaceChildren();
  for (const { title, color, skills } of BRANCHES) {
    const branch = document.createElement("section");
    branch.style.setProperty("--branch", color);
    const heading = document.createElement("h3");
    heading.textContent = title;
    branch.append(heading);
    for (const skill of skills) {
      const button = document.createElement("button");
      button.dataset.skill = skill.id;
      button.disabled = !kit.canLearn(skill.id);
      button.classList.toggle("installed", kit.has(skill.id));
      for (const [tag, value] of [["strong", skill.name], ["span", skill.effect], ["small", kit.status(skill.id)]]) {
        const part = document.createElement(tag);
        part.textContent = value;
        button.append(part);
      }
      branch.append(button);
    }
    branches.append(branch);
  }
}

export function renderArchive(game, inRun) {
  const available = inRun ? game.kit.finds : game.archive;
  const list = document.querySelector("#tape-list");
  list.replaceChildren();
  const tapes = inRun && game.solo ? TAPES.filter(tape => tape.chapter === game.level.data.id) : TAPES;
  const recovered = tapes.filter(tape => available.has(tape.id));
  const recent = [...available].reverse().find(id => recovered.some(tape => tape.id === id));
  document.querySelector("#tape-count").textContent = (inRun ? "THIS RUN" : "ALL RUNS") + "  /  " + recovered.length + " OF " + tapes.length;
  for (const [index, tape] of tapes.entries()) {
    const found = available.has(tape.id);
    const chapter = CAMPAIGN.find(level => level.id === tape.chapter);
    const entry = document.createElement("details");
    const title = document.createElement("summary");
    title.textContent = String(index+1).padStart(2,"0") + "  /  " + chapter.name + "  •  " + (found ? tape.name : "Missing");
    entry.append(title);
    if (found) {
      const body = document.createElement("p");
      body.textContent = "“" + tape.text + "”";
      const heading = document.createElement("strong");
      heading.textContent = tape.title;
      entry.append(heading, body);
      entry.open = tape.id === recent;
    } else {
      title.addEventListener("click", event => event.preventDefault());
      title.classList.add("missing");
    }
    list.append(entry);
  }
  document.querySelector("#tapes-panel").scrollTop = 0;
  list.querySelector("details[open]")?.scrollIntoView({ block:"nearest" });
}
