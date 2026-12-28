import { BRANCHES } from "../progression/FieldKit.js";
import { STORY } from "../data/story.js";

export function renderConsole(game) {
  const { level, kit } = game;
  document.querySelector("#kit-chapter").textContent = level.data.name;
  document.querySelector("#kit-objective").textContent = game.currentObjective;
  document.querySelector("#kit-dispatch").textContent = STORY[level.data.id].dispatch;
  document.querySelector("#kit-points").textContent = kit.points + (kit.points === 1 ? " POINT" : " POINTS");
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
