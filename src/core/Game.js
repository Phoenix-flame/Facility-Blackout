import { applyDailyRules, dailyKit } from "../progression/Daily.js";
import { rescued } from "../objectives/Distress.js";
import { combatSettings, createRun, chapterSeed, prepareDeck } from "../progression/Run.js";
import { RenderTargets } from "../effects/RenderTargets.js";
import { AdaptiveQuality } from "../effects/AdaptiveQuality.js";
import { RenderStats } from "../effects/RenderStats.js";
import { SmokeAndDebris } from "../effects/SmokeAndDebris.js";
import { loadSettings } from "../data/graphicsPresets.js";
import { FieldKit } from "../progression/FieldKit.js";
import { STORY } from "../data/story.js";
import * as THREE from "three";
import { DEFAULT_SETTINGS, DIFFICULTIES } from "../data/gameConfig.js";
import { OPTIONAL_OBJECTIVES } from "../data/missionConfig.js";
import { formatTime } from "../shared/math.js";
import { CAMPAIGN } from "../data/campaign.js";
import { AudioManager } from "../audio/AudioManager.js";
import { InputManager } from "./InputManager.js";
import { CheckpointManager } from "./CheckpointManager.js";
import { DeterministicRandom } from "./DeterministicRandom.js";
import { GameTime } from "./GameTime.js";
import { CombatDirector } from "../combat/CombatDirector.js";
import { DamageSystem } from "../combat/DamageSystem.js";
import { Level } from "../level/Level.js";
import { Player } from "../player/Player.js";
import { WeaponSystem } from "../weapons/WeaponSystem.js";
import { EnemyManager } from "../enemies/EnemyManager.js";
import { ProjectileManager } from "../weapons/ProjectileManager.js";
import { ParticleSystem } from "../effects/ParticleSystem.js";
import { ExplosionSystem } from "../effects/ExplosionSystem.js";
import { ImpactSystem } from "../effects/ImpactSystem.js";
import { SoundEventSystem } from "../perception/SoundEventSystem.js";
import { TerminalDefense } from "../objectives/TerminalDefense.js";
import { calculateMissionRank, isBetterRank } from "../progression/MissionRank.js";
import { HUD } from "../ui/HUD.js";
import { Menu } from "../ui/Menu.js";

export class Game {
  constructor() {
    this.container = document.querySelector("#render-target");
    this.canvas = document.querySelector("#weapon-canvas");
    this.settings = loadSettings(DEFAULT_SETTINGS, this.loadJson("facility-blackout-settings"));
    const archived = this.loadJson("facility-blackout-tapes");
    this.archive = new Set(Array.isArray(archived) ? archived : []);
    this.difficultyName = localStorage.getItem("facility-blackout-difficulty") || "Operative";
    this.difficulty = DIFFICULTIES[this.difficultyName];
    this.debugMode = new URLSearchParams(location.search).get("debug") === "true";
    this.state = "menu";
    this.clock = new THREE.Clock();
    this.random = new DeterministicRandom();
    this.time = new GameTime();
    this.scheduledGameplay = [];
    this.lowCostLights = [];
    this.formatTime = formatTime;
    this.initRenderer();
    this.audio = new AudioManager(this.settings);
    this.input = new InputManager(this.renderer.domElement);
    this.input.onLockChange = locked => this.onPointerLock(locked);
    this.hud = new HUD(this);
    this.checkpoints = new CheckpointManager(this);
    this.menu = new Menu(this);
    this.menu.syncCampaign();
    this.applySettings();
    document.querySelector("#difficulty-label").textContent = this.difficultyName.toUpperCase();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  loadJson(key) {
    try { return JSON.parse(localStorage.getItem(key) || "{}") || {}; }
    catch { return {}; }
  }

  initRenderer() {
    if (!window.WebGLRenderingContext) throw new Error("WebGL is not supported. Enable hardware acceleration or use a modern browser.");
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x030706);
    this.scene.fog = new THREE.FogExp2(0x07100d, .022);
    this.camera = new THREE.PerspectiveCamera(this.settings.fov, 16 / 9, .05, 130);
    this.renderer = new THREE.WebGLRenderer({ antialias:false, powerPreference:"high-performance" });
    this.adaptive = new AdaptiveQuality();
    this.renderStats = new RenderStats(this.renderer);
    this.targets = new RenderTargets(this.renderer);
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMappingExposure = 1.65;
    this.renderer.domElement.style.imageRendering = "pixelated";
    this.container.appendChild(this.renderer.domElement);
  }

  applySettings() {
    this.targets.trim(this.settings);
    this.adaptive.reset();
    this.renderSize = this.settings.resolution === "native"
      ? [Math.max(640, innerWidth), Math.max(360, innerHeight)]
      : this.settings.resolution.split("x").map(Number);
    this.renderer.toneMapping = this.settings.aces ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = this.settings.shadows;
    if (this.flashlight) this.flashlight.castShadow = this.settings.shadows;
    if (this.level) this.level.lighting.directional.castShadow = this.settings.shadows;
    this.camera.fov = this.settings.fov;
    this.resizeScene();
    document.querySelector("#crosshair").style.display = this.settings.crosshair ? "block" : "none";
    this.hud.syncSettings();
    if (!this.debugMode && !this.settings.showFps) this.hud.debug.classList.add("hidden");
  }

  resizeScene() {
    this.lastRenderedState = null;
    const [width,height] = this.adaptive.dimensions(...this.renderSize);
    const canvas = this.renderer.domElement;
    if (canvas.width !== width || canvas.height !== height) this.renderer.setSize(width,height,false);
    this.camera.aspect = this.renderSize[0]/this.renderSize[1];
    this.camera.updateProjectionMatrix();
    this.level?.effects.invalidate();
  }

  continueCampaign() {
    const save = this.checkpoints.read();
    if (!save) return this.menu.syncCampaign();
    if (save.travel) {
      this.menu.showTransition(CAMPAIGN[save.travel.chapter], { ...save.travel, difficultyName:save.difficultyName });
      return;
    }
    this.entry = save.entry;
    this.checkpoints.latest = save.latest;
    return this.start({ checkpoint:save.latest, difficultyName:save.difficultyName });
  }

  async start(options = {}) {
    if (this.state === "loading") return;
    const checkpoint = options.checkpoint || null;
    if (options.difficultyName) {
      this.difficultyName = options.difficultyName;
    }
    this.chapter = checkpoint?.snapshot.chapter ?? options.chapter ?? 0;
    this.solo = checkpoint?.snapshot.solo ?? options.solo ?? false;
    this.previous = checkpoint?.snapshot.previous ?? options.previous ?? { score:0, time:0 };
    this.run = structuredClone(checkpoint?.snapshot.run ?? options.run ?? createRun(this.solo ? "solo" : "campaign"));
    if (!checkpoint && options.route) this.run.choices[CAMPAIGN[this.chapter].id] = options.route;
    this.difficulty = combatSettings(DIFFICULTIES[this.difficultyName],this.run);
    if (this.run.mode === "daily") applyDailyRules(this.difficulty,this.run);
    const data = prepareDeck(CAMPAIGN[this.chapter],this.run,this.chapter);
    this.kit = new FieldKit(this.chapter, checkpoint?.snapshot.kit ?? options.inventory?.kit);
    if (!checkpoint) {
      this.checkpoints.reset();
      this.random = new DeterministicRandom(chapterSeed(this.run,this.chapter));
      this.time = new GameTime();
    }
    this.state = "loading";
    this.menu.show("loading-screen");
    this.hud.show(false);
    this.hud.notices.replaceChildren();
    this.hud.flashAmount = this.hud.directionAmount = 0;
    await this.audio.init();
    try { this.input.requestLock(); }
    catch (error) { this.showError(error); return; }
    this.disposeWorld(true);
    await new Promise(resolve => setTimeout(resolve, 250));
    this.lowCostLights = [];
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x030706);
    this.scene.fog = new THREE.FogExp2(0x07100d, .022);
    this.level = new Level(this.scene, data, this);
    this.player = new Player(this, data.player);
    if (this.kit.has("vitals")) this.player.maxHealth += 25;
    this.audio.listener = this.player;
    this.weapons = new WeaponSystem(this, this.canvas);
    this.particles = new ParticleSystem(this.scene, this);
    this.impacts = new ImpactSystem(this);
    this.explosions = new ExplosionSystem(this);
    this.smokeAndDebris = new SmokeAndDebris(this);
    this.director = new CombatDirector();
    this.damage = new DamageSystem(this);
    this.projectiles = new ProjectileManager(this.scene, this);
    this.level.effects.bloom.registerMaterial(this.projectiles.material);
    this.enemies = new EnemyManager(this, checkpoint ? [] : data.enemies);
    this.perception = new SoundEventSystem(this);
    this.terminal = new TerminalDefense(this);
    this.scheduledGameplay = [];
    this.stats = this.createInitialStats();
    this.flashlight = new THREE.SpotLight(0xfff4da, 15, 23, Math.PI / 6, .64, 1.45);
    this.flashlight.castShadow = this.settings.shadows;
    this.flashlight.position.set(.22, -.16, 0);
    this.flashlight.shadow.mapSize.set(512, 512);
    this.flashlight.shadow.camera.near = .18;
    this.flashlight.shadow.normalBias = .025;
    this.flashlight.shadow.bias = -.00035;
    this.flashlight.target.position.set(0, 0, -4);
    this.camera.add(this.flashlight, this.flashlight.target);
    this.scene.add(this.camera);
    this.flashlightOn = true;
    if (!data.mission) this.setObjective("Find the red key in south lab storage");
    this.hud.setObjectiveProgress(null);
    if (checkpoint) this.restoreSnapshot(checkpoint.snapshot);
    else if (data.mission) this.equipChapter(options.inventory);
    else if (this.run.mode === "plus") {
      const {weapons,armor,charges} = options.inventory;
      this.weapons.restore(weapons);
      this.weapons.addAmmo("cells",36);
      this.player.health = this.player.maxHealth;
      this.player.armor = armor;
      this.player.shield.charges = charges;
    }
    if (data.mission) this.level.syncMission();
    if (!checkpoint && this.run.mode==="survival") this.weapons.unlock(3,90);
    if (!checkpoint && this.chapter >= 3 && !this.weapons.owned[3]) this.weapons.unlock(3, 70);
    if (!checkpoint && this.run.mode === "daily") dailyKit(this);
    if (!checkpoint) {
      this.entry = this.checkpoints.clone({ id:"entry", label:data.name, snapshot:this.createSnapshot() });
      this.checkpoints.latest = this.entry;
      this.checkpoints.persist();
    }
    // Discard pointer-lock motion and menu clicks accumulated while loading.
    this.input.endFrame();
    this.adaptive.warmup();
    this.state = "playing";
    this.audio.resumeGameplay();
    this.menu.hideAll();
    this.hud.show(true);
    this.hud.setChapter(this.chapter, data);
    this.hud.updateKit();
    if (!checkpoint && this.level.mission?.phrase) this.level.playPhrase();
    if (!checkpoint && this.run.mode==="survival") this.hud.notify("WARD SURVIVAL • ALL WEAPONS ONLINE");
    else if (!checkpoint) this.hud.notify(`CHAPTER ${this.chapter + 1} — ${data.name.toUpperCase()}`);
    if (checkpoint) this.hud.notify(`CHECKPOINT RESTORED — ${checkpoint.label}`);
  }

  learnSkill(id) {
    if (this.state !== "paused" || !this.kit.learn(id)) return false;
    if (id === "vitals") {
      this.player.maxHealth += 25;
      this.player.health += 25;
    }
    if (id === "shield") this.player.shield.charges++;
    this.hud.updateKit();
    return true;
  }

  equipChapter(inventory) {
    if (inventory) {
      this.weapons.restore(inventory.weapons);
      this.player.health = Math.max(60, inventory.health);
      this.player.armor = inventory.armor;
      this.player.addArmor(10*rescued(this.run));
      this.player.shield.charges = inventory.charges;
      // Guarantee a usable primary even when the previous deck was rushed.
      if (!this.weapons.owned[1]) this.weapons.unlock(1, 8);
      if (!this.weapons.owned[2]) this.weapons.unlock(2, 30);
      this.weapons.addAmmo("cells", 36);
      this.weapons.addAmmo("shells", 8);
      this.weapons.addAmmo("pulse", 45);
    } else {
      this.weapons.unlock(1, 16);
      this.weapons.unlock(2, 75);
      this.player.shield.charges = 1;
    }
  }

  finishChapter() {
    if (this.state !== "playing" || this.player.dead) return;
    const mission = this.level.mission;
    if (this.level.rescue) this.run.responders[this.level.data.id] = this.level.rescue.status === "saved" ? "saved" : "lost";
    if (mission?.bonusEarned) {
      this.stats.optionalCompleted++;
      this.stats.score += 500;
    }
    if (this.solo || this.chapter === CAMPAIGN.length - 1) return this.victory();
    this.state = "intermission";
    this.audio.pauseGameplay();
    this.audio.tone("win");
    document.exitPointerLock?.();
    this.hud.show(false);
    this.checkpoints.persist(this.travelOptions());
    this.menu.showTransition(CAMPAIGN[this.chapter + 1]);
  }

  nextChapter(route) {
    if (this.state !== "intermission") return;
    return this.start({...this.travelOptions(),route});
  }

  travelOptions() {
    return {
      chapter:this.chapter + 1, run:this.run,
      previous:{
        score:this.previous.score + this.stats.score, time:this.previous.time + this.stats.time,
        bonuses:(this.previous.bonuses ?? 0) + this.stats.optionalCompleted
      },
      inventory:{
        kit:this.kit.serialize(),
        health:this.player.health, armor:this.player.armor, charges:this.player.shield.charges,
        weapons:this.weapons.serialize()
      }
    };
  }

  restartChapter() {
    this.checkpoints.latest = this.entry;
    this.checkpoints.persist();
    return this.start({ checkpoint:this.entry });
  }

  createInitialStats() {
    return {
      shotsFired:0, shotsHit:0, enemiesDefeated:0, totalEnemies:this.enemies.items.length,
      secretsFound:0, damageDealt:0, damageReceived:0, time:0, score:0,
      optionalCompleted:0, optionalTotal:this.level.mission ? 1 : Object.keys(OPTIONAL_OBJECTIVES).length,
      hasSecret:!!this.level.data.secret,
      optionalObjectives:{}
    };
  }

  update(dt, time) {
    if (this.state !== "playing") return;
    if (this.input.consume("KeyJ")) {
      this.pause();
      this.menu.openConsole();
      return;
    }
    if (this.input.consume("KeyB")) {
      this.menu.toggleHud("enemyDebug");
      this.hud.notify(this.settings.enemyDebug ? "ENEMY DEBUG ON" : "ENEMY DEBUG OFF");
    }
    if (this.input.consume("KeyM")) this.menu.toggleHud("minimap");
    this.stats.time += dt;
    this.updateScheduledGameplay(dt);
    this.level.updateFuses(dt);
    if (this.state !== "playing") return;
    this.perception.update(dt);
    this.player.update(dt, this.input);
    this.weapons.update(dt, this.input, time);
    this.director.update(dt, this);
    this.enemies.update(dt, time);
    this.projectiles.update(dt);
    this.particles.update(dt);
    this.impacts.decals.update(dt);
    this.explosions.update(dt);
    this.smokeAndDebris.update(dt);
    if (this.state !== "playing") return;
    this.level.update(dt, time, this.player);
    if (this.state !== "playing") return;
    this.terminal.update(dt);
    this.hud.update(dt);
    if (this.input.consume("KeyP") || this.input.consume("Escape")) this.pause();
  }

  loop() {
    const seconds = this.clock.getDelta() || .016;
    const realDt = Math.min(.05, seconds);
    const dt = this.time.step(realDt, this.state === "playing");
    const time = (this.stats?.time || 0) + dt;
    try {
      if (dt > 0) this.update(dt, time);
      if (this.settings.adaptiveQuality && this.state === "playing" && !document.hidden &&
          this.adaptive.sample(seconds)) this.resizeScene();
      // Menus and pause overlays use the DOM. Keep their background until
      // the world, camera or settings change, without submitting more frames.
      if (this.state === "playing" || this.lastRenderedState !== this.state) {
        this.renderStats.begin(seconds, this.state === "playing" && (this.debugMode || this.settings.showFps));
        try {
          if (this.level) this.level.effects.render();
          else this.renderer.render(this.scene, this.camera);
          this.lastRenderedState = this.state;
        } finally {
          this.renderStats.end();
        }
      }
    } catch (error) { this.showError(error); }
    this.input.endFrame();
    requestAnimationFrame(this.loop);
  }

  onPointerLock(locked) {
    if (!locked && this.state === "playing") this.pause();
    document.querySelector("#pointer-prompt").classList.toggle("active", !locked && this.state === "playing");
  }

  pause() {
    if (this.state !== "playing") return;
    this.state = "paused";
    this.audio.pauseGameplay();
    document.exitPointerLock?.();
    document.querySelector("#save-quit").hidden = this.solo;
    document.querySelector("#pause-menu [data-action=restart-checkpoint]").hidden = this.run.mode==="survival";
    document.querySelector("#pause-menu [data-action=main-menu]").textContent = this.solo ? "END MISSION" : "QUIT TO LAST SAVE";
    this.menu.show("pause-menu");
    document.querySelector("#pointer-prompt").classList.remove("active");
  }

  resume() {
    if (this.state !== "paused") return;
    this.input.endFrame();
    this.adaptive.warmup();
    this.state = "playing";
    this.audio.resumeGameplay();
    this.menu.hideAll();
    this.input.requestLock();
  }

  restartCheckpoint() { return this.checkpoints.restart(); }

  returnToMenu() {
    this.state = "menu";
    document.exitPointerLock?.();
    this.hud.show(false);
    this.canvas.getContext("2d").clearRect(0, 0, 320, 180);
    this.difficultyName = localStorage.getItem("facility-blackout-difficulty") || "Operative";
    this.difficulty = DIFFICULTIES[this.difficultyName];
    document.querySelector("#difficulty-label").textContent = this.difficultyName.toUpperCase();
    this.menu.syncCampaign();
    this.menu.show("main-menu");
    this.disposeWorld();
  }

  cycleDifficulty() {
    const names = Object.keys(DIFFICULTIES);
    this.difficultyName = names[(names.indexOf(this.difficultyName) + 1) % names.length];
    this.difficulty = DIFFICULTIES[this.difficultyName];
    localStorage.setItem("facility-blackout-difficulty", this.difficultyName);
    document.querySelector("#difficulty-label").textContent = this.difficultyName.toUpperCase();
  }

  onPickup(type) {
    if (type === "red-key") this.setObjective("Unlock the red door in the northeast lab");
    else if (!this.level.mission && !this.level.powerOn && type === "weapon-pulse") this.setObjective("Reach the control room and restore terminal power");
    else if (type === "weapon-energy") this.completeOptionalObjective("energyRifle");
  }

  radio() {
    const bypass = this.level.data.id === "flood" && this.run.choices.flood === "bypass";
    this.hud.notify(bypass ? "MARA / East lift online. Movement in the ward drains, Seven." : STORY[this.level.data.id].radio,6500);
  }

  onPowerActivated() { this.terminal.prepare(); }

  startTerminalDefense() {
    if (this.terminal.start()) return;
    if (this.terminal.stage === "defense") this.hud.notify("SECURITY OVERRIDE ALREADY IN PROGRESS");
    else if (this.terminal.stage === "completed") this.hud.notify("SECURITY OVERRIDE COMPLETE");
  }

  completeOptionalObjective(id) {
    if (this.level.mission || !OPTIONAL_OBJECTIVES[id] || this.stats.optionalObjectives[id]) return;
    this.stats.optionalObjectives[id] = true;
    this.stats.optionalCompleted++;
    this.stats.score += 500;
    this.hud.notify(`OPTIONAL COMPLETE — ${OPTIONAL_OBJECTIVES[id]}`);
  }

  setObjective(text) {
    this.currentObjective = text;
    this.hud.setObjective(text);
  }

  alertEnemies(position, radius) { this.enemies.alertNearby(position, radius); }

  emitSound(position, options) { return this.perception.emit(position, options); }

  scheduleGameplay(delay, callback) { this.scheduledGameplay.push({ remaining:delay, callback }); }

  updateScheduledGameplay(dt) {
    for (let index = this.scheduledGameplay.length - 1; index >= 0; index--) {
      const event = this.scheduledGameplay[index];
      event.remaining -= dt;
      if (event.remaining <= 0) {
        this.scheduledGameplay.splice(index, 1);
        event.callback();
      }
    }
  }

  toggleFlashlight() {
    this.flashlightOn = !this.flashlightOn;
    if (this.flashlight) this.flashlight.visible = this.flashlightOn;
    this.hud.notify(this.flashlightOn ? "FLASHLIGHT ON" : "FLASHLIGHT OFF");
  }

  createSnapshot() {
    return {
      chapter:this.chapter, run:this.run, solo:this.solo, previous:this.previous, kit:this.kit.serialize(),
      player:this.player.serialize(), weapons:this.weapons.serialize(), level:this.level.serialize(),
      enemies:this.enemies.serialize(), terminal:this.terminal.serialize(), stats:this.stats,
      objective:this.currentObjective, flashlightOn:this.flashlightOn,
      randomState:this.random.serialize(), time:this.time.serialize(),
      debris:this.smokeAndDebris.serialize(),
      director:this.director.serialize(), perception:this.perception.serialize(), damage:this.damage.serialize()
    };
  }

  restoreSnapshot(snapshot) {
    this.lastRenderedState = null;
    this.level.effects.invalidate();
    this.stats = JSON.parse(JSON.stringify(snapshot.stats));
    this.director.restore(snapshot.director, this.stats);
    this.level.restore(snapshot.level);
    this.smokeAndDebris.restore(snapshot.debris);
    this.enemies.restore(snapshot.enemies);
    this.player.restore(snapshot.player);
    this.weapons.restore(snapshot.weapons);
    this.terminal.restore(snapshot.terminal);
    this.perception.restore(snapshot.perception);
    this.damage.restore(snapshot.damage);
    this.time.restore(snapshot.time);
    this.random.restore(snapshot.randomState);
    this.flashlightOn = snapshot.flashlightOn !== false;
    this.flashlight.visible = this.flashlightOn;
    this.setObjective(snapshot.objective || "Continue the mission");
    if (this.terminal.stage === "preparation") this.hud.setObjectiveProgress(0, "READY WHEN YOU ARE");
    else if (this.terminal.stage === "defense") this.terminal.update(0);
    else if (this.terminal.stage === "completed") this.hud.setObjectiveProgress(1, "CONTROL ROOM SECURE");
    else this.hud.setObjectiveProgress(null);
  }

  victory() {
    if (this.state !== "playing") return;
    this.state = "victory";
    if (this.run.mode === "survival") {
      this.audio.pauseGameplay();
      document.exitPointerLock?.();
      this.audio.tone("win");
      this.hud.show(false);
      return this.menu.showResult(true,this.stats);
    }
    this.loadoutSaved = this.checkpoints.saveLoadout();
    this.checkpoints.clearCampaign();
    this.audio.pauseGameplay();
    document.exitPointerLock?.();
    const accuracy = this.stats.shotsFired ? this.stats.shotsHit / this.stats.shotsFired : 0;
    this.stats.score += 2500 + Math.max(0, 2000 - Math.floor(this.stats.time * 5)) + Math.floor(this.player.health * 10) + Math.floor(accuracy * 1000);
    const mode = this.run.mode === "daily" ? "daily-"+this.run.date : this.solo ? this.level.data.id : this.run.mode;
    const scoreKey = `facility-blackout-best-${mode}-${this.difficultyName}`;
    const bestScore = Math.max(Number(localStorage.getItem(scoreKey) || 0), this.previous.score + this.stats.score);
    localStorage.setItem(scoreKey, bestScore);
    const rankReport = calculateMissionRank(this.stats);
    const category = this.run.mode==="daily" || mode==="plus" ? mode+"-" : "";
    const rankKey = `facility-blackout-rank-${category}${this.level.data.id}-${this.difficultyName}`;
    const previousRank = localStorage.getItem(rankKey);
    if (!previousRank || isBetterRank(rankReport.rank, previousRank)) localStorage.setItem(rankKey, rankReport.rank);
    this.audio.tone("win");
    this.hud.show(false);
    this.menu.showResult(true, this.stats, rankReport);
  }

  gameOver() {
    if (this.state !== "playing") return;
    this.state = "gameover";
    this.audio.pauseGameplay();
    document.exitPointerLock?.();
    this.hud.show(false);
    setTimeout(() => this.menu.showResult(false, this.stats), 450);
  }

  disposeWorld(reuseTargets = false) {
    if (!reuseTargets) this.targets.dispose();
    this.audio.pauseGameplay();
    this.audio.listener = null;
    this.camera.zoom = 1;
    this.camera.updateProjectionMatrix();
    if (this.flashlight) {
      this.camera.remove(this.flashlight, this.flashlight.target);
      this.flashlight.dispose();
      this.flashlight = null;
    }
    // Chapter meshes share geometry and materials. Release each resource once,
    // before removing actors from the scene graph.
    const resources = new Set();
    if (this.enemies) {
      for (const parts of Object.values(this.enemies.geometryCache)) {
        for (const pair of parts) for (const geometry of pair) resources.add(geometry);
      }
    }
    this.explosions?.dispose();
    this.smokeAndDebris = this.explosions = null;
    this.scene.traverse(object => {
      if (object.isInstancedMesh || object.isLight && object.shadow) resources.add(object);
      if (!object.isSprite && object.geometry) resources.add(object.geometry);
      if (object.material) {
        resources.add(object.material);
        if (object.material.map) resources.add(object.material.map);
        if (object.material.normalMap) resources.add(object.material.normalMap);
        if (object.material.roughnessMap) resources.add(object.material.roughnessMap);
        if (object.material.aoMap) resources.add(object.material.aoMap);
      }
    });
    if (this.projectiles) {
      resources.add(this.projectiles.geometry);
      resources.add(this.projectiles.material);
      this.projectiles.clear();
    }
    for (const resource of resources) resource.dispose();
    if (this.enemies) this.enemies.clear();
    if (this.level) this.level.dispose();
    this.level = this.player = this.weapons = this.enemies = this.projectiles = this.particles = this.terminal = this.perception = this.director = this.damage = this.impacts = null;
    this.scene.clear();
    this.scheduledGameplay = [];
    this.lowCostLights = [];
  }

  showError(error) {
    console.error(error);
    this.state = "error";
    document.querySelector("#error-message").textContent = error?.message || "An unknown rendering error occurred.";
    this.menu.show("error-screen");
  }
}
