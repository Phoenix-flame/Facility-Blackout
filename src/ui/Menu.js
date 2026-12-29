import { dailyBrief, dailyOperation } from "../progression/Daily.js";
import { consequences, createRun, prepareDeck, routes } from "../progression/Run.js";
import { CALLS, rescued } from "../objectives/Distress.js";
import { ending } from "../progression/Ending.js";
import { drawBriefing } from "./Briefing.js";
import { renderArchive, renderConsole } from "./FieldConsole.js";
import { STORY } from "../data/story.js";
import { GRAPHICS_PRESETS, graphicsPreset } from "../data/graphicsPresets.js";
import { CAMPAIGN } from "../data/campaign.js";

const toggles = {
  bob:"bob", shake:"shake", shadows:"shadows", volumetricFog:"volumetric-fog",
  lightShafts:"light-shafts", lightning:"lightning", colorGrading:"color-grading",
  ssao:"ssao", parallax:"parallax", reflections:"reflections",
  adaptiveQuality:"adaptive-quality", taa:"taa",
  contactShadows:"contact-shadows",
  ssr:"ssr",
  minimap:"minimap-setting", enemySight:"enemy-sight", enemyDebug:"enemy-debug-setting",
  bloom:"bloom", aces:"aces", crosshair:"crosshair-setting", showFps:"fps-setting"
};

export class Menu{
  constructor(game){this.game=game;this.screens=[...document.querySelectorAll(".screen")];this.lastScreen="main-menu";this.bind();this.syncSettings();this.buildChapters()}
  buildChapters() {
    const list = document.querySelector("#chapters");
    CAMPAIGN.forEach((data, index) => {
      const button = document.createElement("button");
      button.dataset.chapter = index;
      const preview = document.createElement("canvas");
      preview.width = data.size.width * 4;
      preview.height = data.size.height * 4;
      const ctx = preview.getContext("2d");
      const accent = "#" + data.zones[0].palette.accent.toString(16).padStart(6,"0");
      button.style.setProperty("--sector", accent);
      ctx.fillStyle = accent;
      for (const [x,z] of data.walls) ctx.fillRect(x*4, z*4, 4, 4);
      ctx.fillStyle = "#fff";
      for (const { cell:[x,z] } of data.mission?.stations || data.breakers) ctx.fillRect(x*4, z*4, 4, 4);
      const title = document.createElement("strong");
      title.textContent = data.name.toUpperCase();
      const description = document.createElement("span");
      description.textContent = data.briefing;
      const bonus = document.createElement("small");
      bonus.textContent = data.mission ? bonusText(data.mission) : "BONUS • Restore the auxiliary grid";
      button.append(preview, title, description, bonus);
      list.append(button);
    });
  }

  operations() {
    const difficulty = this.game.difficultyName;
    const record = this.game.loadJson("facility-blackout-survival-"+difficulty);
    document.querySelector("#survival-status").textContent = `${difficulty.toUpperCase()} / BEST ${record.waves ?? 0} WAVES / ${record.score ?? 0} PTS`;
    const {chapter,run} = dailyOperation();
    const best = localStorage.getItem("facility-blackout-best-daily-"+run.date+"-Operative");
    document.querySelector("#daily-rules").textContent = CAMPAIGN[chapter].name+" / "+dailyBrief(run);
    document.querySelector("#daily-status").textContent = run.date+" UTC  /  OPERATIVE  /  BEST "+(best ?? "—");
    const loadout = this.game.checkpoints.loadout();
    const skills = loadout?.kit.inherited.length;
    document.querySelector("[data-action=plus]").disabled = !loadout;
    document.querySelector("#plus-status").textContent = loadout
      ? `${loadout.weapons.owned.filter(Boolean).length} WEAPONS / ${skills} SKILL${skills===1 ? "" : "S"} • DEPLOY REPLACES CAMPAIGN SAVE`
      : "COMPLETE THE CAMPAIGN TO UNLOCK";
    this.show("operations-panel");
  }

  startPlus() {
    const inventory = this.game.checkpoints.loadout();
    if (!inventory) return this.operations();
    this.showTransition(CAMPAIGN[0],{chapter:0,run:createRun("plus"),inventory});
  }

  syncCampaign() {
    const save = this.game.checkpoints.read();
    const button = document.querySelector("#continue-save");
    button.hidden = !save;
    if (!save) return;
    const chapter = save.travel?.chapter ?? save.latest.snapshot.chapter;
    const run = save.travel?.run ?? save.latest?.snapshot.run;
    button.textContent = (run?.mode==="plus" ? "CONTINUE NG+ • " : "CONTINUE • ") + CAMPAIGN[chapter].name.toUpperCase();
  }

  showTransition(next, launch = null) {
    this.launch = launch;
    const story = STORY[next.id];
    const index = CAMPAIGN.indexOf(next);
    const run = launch?.run ?? (launch ? createRun() : this.game.run);
    const daily = run.mode === "daily";
    const choices = daily ? [] : routes[next.id] ?? [];
    const select = document.querySelector("#branch");
    select.replaceChildren(...choices.map(([id,label])=>new Option(label,id)));
    document.querySelector("#route-choice").hidden = !choices.length;
    select.onchange = () => {
      const route = select.value;
      const preview = {...run,choices:{...run.choices,[next.id]:route}};
      const {mission} = prepareDeck(next,preview,index);
      drawBriefing(next,launch?.solo,mission);
      document.querySelector("#briefing").textContent = choices.find(c=>c[0]===route)?.[2] ?? next.briefing;
      document.querySelector("#bonus").textContent = mission ? bonusText(mission) : "BONUS • Restore the auxiliary grid";
    };
    select.onchange();
    const last = CAMPAIGN[index-1]?.id;
    const support = run.responders[last] ? `${CALLS[last].name} • ${run.responders[last].toUpperCase()} / +${10*rescued(run)} entry armor` : "";
    document.querySelector("#carryover").textContent = [support,consequences(run,next.id)].filter(Boolean).join(" • ");
    const previous = launch ? launch.previous : this.game.travelOptions().previous;
    const reward = document.querySelector("#reward");
    reward.textContent = previous
      ? `+1 SKILL POINT  /  ${previous.score} PTS  /  ${previous.bonuses} BONUS OBJECTIVES`
      : `[J] FIELD KIT  /  ${index + 1} STARTING PT  /  [M] MAP`;
    const heading = launch ? (daily ? "DAILY CHALLENGE" : launch.solo ? "STANDALONE" : "ROLL CALL") : CAMPAIGN[index-1].name + " CLEARED";
    document.querySelector("#cleared").textContent = (run.mode==="plus" ? "NEW GAME+ / " : "") + heading.toUpperCase() + "  /  " + (index + 1) + " OF " + CAMPAIGN.length;
    document.querySelector("#next-name").textContent = next.name.toUpperCase();
    document.querySelector("#source").textContent = daily ? "DAILY / "+run.date+" UTC • OPERATIVE" : story.source.toUpperCase();
    document.querySelector("#transmission").textContent = daily ? dailyBrief(run) : story.dispatch;
    document.querySelector("#leave-briefing").textContent = launch ? "BACK" : "MAIN MENU";
    const replace = launch?.chapter === 0 && !launch.solo && this.game.checkpoints.read();
    document.querySelector("#transition [data-action=continue]").textContent = replace ? "START NEW RUN • REPLACE SAVE" : "DEPLOY";
    this.show("transition");
    document.querySelector("#transition").scrollTop = 0;
  }

  openConsole() {
    renderConsole(this.game);
    this.show("kit-panel");
  }

  bind() {
    window.addEventListener("keydown", event => {
      if (event.repeat || this.game.state !== "paused") return;
      if (this.activeId() === "tapes-panel" && ["KeyJ","Escape"].includes(event.code)) {
        this.show(this.archiveReturn);
      } else if (this.activeId() === "kit-panel" && ["KeyJ", "Escape"].includes(event.code)) {
        if (event.code === "KeyJ") this.game.resume();
        else this.show("pause-menu");
      } else if (event.code === "KeyJ" && this.activeId() === "pause-menu") this.openConsole();
    });
    document.addEventListener("click", async event => {
      const button = event.target.closest("button");
      if (!button) return;
      await this.game.audio.init();
      this.game.audio.tone("ui");
      const { action, panel, chapter } = button.dataset;
      if (action === "tapes") {
        this.archiveReturn = this.activeId();
        this.show("tapes-panel");
        return renderArchive(this.game, this.archiveReturn !== "about-panel");
      }
      if (action === "close-tapes") return this.show(this.archiveReturn);
      if (action === "kit") return this.openConsole();
      if (action === "close-kit") return this.game.resume();
      if (button.dataset.skill) {
        if (this.game.learnSkill(button.dataset.skill)) renderConsole(this.game);
        return;
      }
      if (panel) {
        this.lastScreen = this.activeId();
        this.show(`${panel}-panel`);
        return;
      }
      if (chapter !== undefined) return this.showTransition(CAMPAIGN[chapter], { chapter:Number(chapter), solo:true });
      if (action === "survival") return this.game.start({chapter:2,solo:true,run:createRun("survival")});
      if (action === "daily") {
        const daily = dailyOperation();
        return this.showTransition(CAMPAIGN[daily.chapter],daily);
      }
      if (action === "operations") return this.operations();
      if (action === "plus") return this.startPlus();
      if (action === "load-save") return this.game.continueCampaign();
      if (action === "save-quit") {
        if (this.game.checkpoints.capture("field", "FIELD SAVE")) this.game.returnToMenu();
        else button.textContent = "SAVE FAILED • RETRY";
        return;
      }
      if (action === "start") this.showTransition(CAMPAIGN[0], { chapter:0 });
      if (action === "continue") {
        const route = document.querySelector("#branch").value;
        if (this.launch) return this.game.start({...this.launch,route});
        return this.game.nextChapter(route);
      }
      if (action === "resume") this.game.resume();
      if (action === "restart-level") this.game.restartChapter();
      if (action === "restart") {
        const { chapter, solo } = this.game;
        if (["daily","survival"].includes(this.game.run.mode)) return this.game.restartChapter();
        this.game.returnToMenu();
        if (this.game.run.mode === "plus") return this.startPlus();
        return this.showTransition(CAMPAIGN[solo ? chapter : 0], { chapter:solo ? chapter : 0, solo });
      }
      if (action === "restart-checkpoint") this.game.restartCheckpoint();
      if (action === "main-menu") {
        if (button.id === "leave-briefing" && ["plus","daily"].includes(this.launch?.run?.mode) && !this.launch.previous) return this.operations();
        if (button.id === "leave-briefing" && this.launch) return this.show(this.launch.solo ? "chapters-panel" : "main-menu");
        this.game.returnToMenu();
      }
      if (action === "difficulty") this.game.cycleDifficulty();
      if (action === "back") {
        this.applySettings();
        this.show(this.lastScreen || "main-menu");
      }
    });
    document.querySelector("#graphics-preset").addEventListener("change", event => {
      Object.assign(this.game.settings, GRAPHICS_PRESETS[event.target.value]);
      this.syncSettings();
      this.applySettings();
    });
    for (const id of ["sensitivity","volume","resolution","fov",...Object.values(toggles)]) {
      document.querySelector("#" + id)?.addEventListener("change", () => this.applySettings());
    }
  }

  activeId(){return this.screens.find(s=>s.classList.contains("active"))?.id||""}
  show(id){for(const s of this.screens)s.classList.toggle("active",s.id===id)}
  hideAll(){for(const s of this.screens)s.classList.remove("active")}
  syncSettings() {
    const settings = this.game.settings;
    this.syncQuality();
    for (const id of ["sensitivity", "volume", "resolution", "fov"]) {
      document.querySelector("#" + id).value = settings[id];
    }
    for (const [key, id] of Object.entries(toggles)) {
      document.querySelector("#" + id).checked = settings[key];
    }
  }

  syncQuality() {
    const settings = this.game.settings;
    document.querySelector("#graphics-preset").value = graphicsPreset(settings);
    document.querySelector("#light-shafts").disabled = !settings.volumetricFog;
  }

  toggleHud(key) {
    const checkbox = document.querySelector("#" + toggles[key]);
    checkbox.checked = !this.game.settings[key];
    this.game.settings[key] = checkbox.checked;
    localStorage.setItem("facility-blackout-settings", JSON.stringify(this.game.settings));
    this.game.hud.syncSettings();
  }

  applySettings() {
    const settings = this.game.settings;
    for (const id of ["sensitivity", "volume", "fov"]) {
      settings[id] = Number(document.querySelector("#" + id).value);
    }
    settings.resolution = document.querySelector("#resolution").value;
    for (const [key, id] of Object.entries(toggles)) {
      settings[key] = document.querySelector("#" + id).checked;
    }
    this.syncQuality();
    localStorage.setItem("facility-blackout-settings", JSON.stringify(settings));
    this.game.applySettings();
    this.game.audio.setVolume(settings.volume);
  }

  showResult(victory, stats, rankReport = null) {
    const game = this.game;
    document.querySelector("#result-kicker").textContent = game.level.data.name.toUpperCase();
    document.querySelector("#result-title").textContent = victory ? (game.solo ? "CLEARED" : "EXTRACTED") : "FLATLINED";
    const outcome = document.querySelector("#outcome");
    outcome.hidden = !victory;
    outcome.textContent = victory ? STORY[game.level.data.id].report : "";
    if (victory && game.run.choices.flood==="bypass" && game.level.data.id==="flood") {
      outcome.textContent = "The east pump clears the lift. Backwash from the west hall carries two crawlers into the ward.";
    }
    if (victory && game.run.choices.signal==="public" && game.level.data.id==="signal") {
      outcome.textContent = "Rescue Six is airborne. The press relay is broadcasting the original roll across the river.";
    }
    if (victory && !game.solo) {
      const {title,report} = ending(game.run,game.kit.complete);
      document.querySelector("#result-kicker").textContent = "ROLL CALL / " + title;
      const missing = Object.entries(game.run.responders).filter(([,status])=>status==="lost").map(([id])=>CALLS[id].name);
      const names = missing.length ? " Missing • "+missing.join(", ")+". " : "";
      outcome.textContent = report + names + (game.loadoutSaved ? "   •   New Game+ ready in Special Operations." : "   •   Could not save the loadout. Check browser storage.");
    }
    if (game.run.mode==="daily") {
      const best = localStorage.getItem("facility-blackout-best-daily-"+game.run.date+"-Operative");
      document.querySelector("#result-kicker").textContent = "DAILY / "+game.run.date+" UTC • BEST "+(best ?? "—");
    }
    const survival = game.run.mode==="survival";
    if (survival) {
      const key = "facility-blackout-survival-"+game.difficultyName;
      const best = game.loadJson(key);
      const waves = game.level.mission.cleared;
      const record = {waves:Math.max(waves,best.waves ?? 0),score:Math.max(stats.score,best.score ?? 0)};
      localStorage.setItem(key,JSON.stringify(record));
      outcome.hidden = false;
      outcome.textContent = `${waves} waves cleared. Personal best on ${game.difficultyName} • ${record.waves} waves / ${record.score} points.`;
      document.querySelector("#result-kicker").textContent = "SURVIVAL • LAST WARD";
    }
    const rank = document.querySelector("#mission-rank");
    rank.classList.toggle("hidden", !victory || !rankReport);
    if (rankReport) {
      rank.querySelector("strong").textContent = rankReport.rank;
      rank.querySelector("span").textContent = rankReport.score + " / 100";
    }
    const total = document.querySelector("#campaign-total");
    total.classList.toggle("hidden", game.solo);
    const bonuses = (game.previous.bonuses ?? 0) + stats.optionalCompleted;
    total.textContent = `CAMPAIGN • ${game.previous.score + stats.score} PTS • ${game.formatTime(game.previous.time + stats.time)} • ${bonuses} BONUSES`;
    document.querySelector("#checkpoint-result-button").classList.toggle("hidden", !game.checkpoints.latest || victory || survival);
    const rows = [
      ["SCORE", stats.score], ["TIME", game.formatTime(stats.time)],
      ["HOSTILES", stats.enemiesDefeated + "/" + stats.totalEnemies],
      ["ACCURACY", (stats.shotsFired ? Math.round(stats.shotsHit / stats.shotsFired * 100) : 0) + "%"],
      ["DAMAGE", stats.damageReceived], survival ? ["WAVES",game.level.mission.cleared] : ["OPTIONAL", stats.optionalCompleted + "/" + stats.optionalTotal]
    ];
    rows.push(["SHIFT TAPES", game.kit.tapeCount + (game.solo ? "/2" : "/12")], ["MODULES", game.kit.modules + (game.solo ? "/1" : "/6")]);
    if (game.level.rescue) {
      const current = !victory && game.level.rescue.status==="saved" ? 1 : 0;
      rows.push(["RESPONDERS",(rescued(game.run)+current)+(game.solo ? "/1" : "/6")]);
    }
    if (stats.hasSecret) rows.push(["SECRETS", stats.secretsFound + "/1"]);
    document.querySelector("#result-stats").innerHTML = rows.map(([name,value]) =>
      `<div class="result-stat"><span>${name}</span><b>${value}</b></div>`).join("");
    this.show("result-screen");
  }
}

function bonusText(spec) {
  if (spec.type === "upload") return "BONUS • Stay in the ring for the entire transmission";
  if (spec.type === "rescue") return `BONUS • Supply both shelters within ${spec.bonusTime}s`;
  if (spec.type === "chord") return "BONUS • Tune the vault without a wrong note";
  if (spec.type === "relay") return `BONUS • Deliver a core within ${spec.bonusTime}s of pickup`;
  if (spec.type === "drain" && spec.stations.length === 1) return "BONUS • Open E within 25s";
  return `BONUS • Drain both halls within ${spec.bonusTime}s`;
}
