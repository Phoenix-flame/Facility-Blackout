import { CAMPAIGN } from "../data/campaign.js";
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

  showTransition(next) {
    document.querySelector("#cleared").textContent = this.game.level.data.name.toUpperCase() + "  /  CLEARED";
    document.querySelector("#next-name").textContent = next.name.toUpperCase();
    document.querySelector("#briefing").textContent = next.briefing;
    document.querySelector("#bonus").textContent = bonusText(next.mission);
    this.show("transition");
  }

  bind() {
    document.addEventListener("click", async event => {
      const button = event.target.closest("button");
      if (!button) return;
      await this.game.audio.init();
      this.game.audio.tone("ui");
      const { action, panel, chapter } = button.dataset;
      if (panel) {
        this.lastScreen = this.activeId();
        this.show(`${panel}-panel`);
        return;
      }
      if (chapter !== undefined) return this.game.start({ chapter:Number(chapter), solo:true });
      if (action === "start") this.game.start();
      if (action === "continue") this.game.nextChapter();
      if (action === "resume") this.game.resume();
      if (action === "restart-level") this.game.restartChapter();
      if (action === "restart") this.game.start({ chapter:this.game.solo ? this.game.chapter : 0, solo:this.game.solo });
      if (action === "restart-checkpoint") this.game.restartCheckpoint();
      if (action === "main-menu") this.game.returnToMenu();
      if (action === "difficulty") this.game.cycleDifficulty();
      if (action === "back") {
        this.applySettings();
        this.show(this.lastScreen || "main-menu");
      }
    });
    for (const id of ["sensitivity","volume","resolution","fov","bob","shake","shadows","crosshair-setting","fps-setting"]) {
      document.querySelector("#" + id)?.addEventListener("change", () => this.applySettings());
    }
  }

  activeId(){return this.screens.find(s=>s.classList.contains("active"))?.id||""}
  show(id){for(const s of this.screens)s.classList.toggle("active",s.id===id)}
  hideAll(){for(const s of this.screens)s.classList.remove("active")}
  syncSettings(){const s=this.game.settings;document.querySelector("#sensitivity").value=s.sensitivity;document.querySelector("#volume").value=s.volume;document.querySelector("#resolution").value=s.resolution;document.querySelector("#fov").value=s.fov;document.querySelector("#bob").checked=s.bob;document.querySelector("#shake").checked=s.shake;document.querySelector("#shadows").checked=s.shadows;document.querySelector("#crosshair-setting").checked=s.crosshair;document.querySelector("#fps-setting").checked=s.showFps}
  applySettings(){const s=this.game.settings;s.sensitivity=Number(document.querySelector("#sensitivity").value);s.volume=Number(document.querySelector("#volume").value);s.resolution=document.querySelector("#resolution").value;s.fov=Number(document.querySelector("#fov").value);s.bob=document.querySelector("#bob").checked;s.shake=document.querySelector("#shake").checked;s.shadows=document.querySelector("#shadows").checked;s.crosshair=document.querySelector("#crosshair-setting").checked;s.showFps=document.querySelector("#fps-setting").checked;localStorage.setItem("facility-blackout-settings",JSON.stringify(s));this.game.applySettings();this.game.audio.setVolume(s.volume)}
  showResult(victory, stats, rankReport = null) {
    const game = this.game;
    document.querySelector("#result-kicker").textContent = game.level.data.name.toUpperCase();
    document.querySelector("#result-title").textContent = victory ? (game.solo ? "CLEARED" : "EXTRACTED") : "FLATLINED";
    const rank = document.querySelector("#mission-rank");
    rank.classList.toggle("hidden", !victory || !rankReport);
    if (rankReport) {
      rank.querySelector("strong").textContent = rankReport.rank;
      rank.querySelector("span").textContent = rankReport.score + " / 100";
    }
    const total = document.querySelector("#campaign-total");
    total.classList.toggle("hidden", game.solo);
    total.textContent = `CAMPAIGN • ${game.previous.score + stats.score} PTS • ${game.formatTime(game.previous.time + stats.time)}`;
    document.querySelector("#checkpoint-result-button").classList.toggle("hidden", !game.checkpoints.latest || victory);
    const rows = [
      ["SCORE", stats.score], ["TIME", game.formatTime(stats.time)],
      ["HOSTILES", stats.enemiesDefeated + "/" + stats.totalEnemies],
      ["ACCURACY", (stats.shotsFired ? Math.round(stats.shotsHit / stats.shotsFired * 100) : 0) + "%"],
      ["DAMAGE", stats.damageReceived], ["OPTIONAL", stats.optionalCompleted + "/" + stats.optionalTotal]
    ];
    if (stats.hasSecret) rows.push(["SECRETS", stats.secretsFound + "/1"]);
    document.querySelector("#result-stats").innerHTML = rows.map(([name,value]) =>
      `<div class="result-stat"><span>${name}</span><b>${value}</b></div>`).join("");
    this.show("result-screen");
  }
}

function bonusText(spec) {
  if (spec.type === "chord") return "BONUS • Tune the vault without a wrong note";
  if (spec.type === "relay") return `BONUS • Deliver a core within ${spec.bonusTime}s of pickup`;
  return `BONUS • Drain both halls within ${spec.bonusTime}s`;
}
