import * as THREE from "three";
import { DEFAULT_SETTINGS, DIFFICULTIES } from "../data/gameConfig.js";
import { OPTIONAL_OBJECTIVES } from "../data/missionConfig.js";
import { BUILD_VERSION, BUILD_ID } from "../data/buildInfo.js";
import { formatTime } from "../shared/math.js";
import { LEVEL_DEFINITION } from "../data/levelDefinition.js";
import { AudioManager } from "../audio/AudioManager.js";
import { InputManager } from "./InputManager.js";
import { CheckpointManager } from "./CheckpointManager.js";
import { DeterministicRandom } from "./DeterministicRandom.js";
import { GameTime } from "./GameTime.js";
import { DamageSystem } from "../combat/DamageSystem.js";
import { Level } from "../level/Level.js";
import { Player } from "../player/Player.js";
import { WeaponSystem } from "../weapons/WeaponSystem.js";
import { EnemyManager } from "../enemies/EnemyManager.js";
import { ProjectileManager } from "../weapons/ProjectileManager.js";
import { ParticleSystem } from "../effects/ParticleSystem.js";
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
    this.settings = { ...DEFAULT_SETTINGS, ...this.loadJson("facility-blackout-settings") };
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
    this.menu = new Menu(this);
    this.checkpoints = new CheckpointManager(this);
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
    this.renderer.shadowMap.enabled = false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.style.imageRendering = "pixelated";
    this.container.appendChild(this.renderer.domElement);
  }

  applySettings() {
    const dimensions = this.settings.resolution === "native"
      ? [Math.max(640, innerWidth), Math.max(360, innerHeight)]
      : this.settings.resolution.split("x").map(Number);
    const [width, height] = dimensions;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
    this.camera.fov = this.settings.fov;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    document.querySelector("#crosshair").style.display = this.settings.crosshair ? "block" : "none";
    if (!this.debugMode && !this.settings.showFps) this.hud.debug.classList.add("hidden");
  }

  async start(options = {}) {
    const checkpoint = options.checkpoint || null;
    if (!checkpoint) {
      this.checkpoints.reset();
      this.random = new DeterministicRandom(Date.now());
      this.time = new GameTime();
    }
    this.state = "loading";
    this.menu.show("loading-screen");
    await this.audio.init();
    try { this.input.requestLock(); }
    catch (error) { this.showError(error); return; }
    this.disposeWorld();
    await new Promise(resolve => setTimeout(resolve, 250));
    this.lowCostLights = [];
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x030706);
    this.scene.fog = new THREE.FogExp2(0x07100d, .022);
    this.level = new Level(this.scene, LEVEL_DEFINITION, this);
    this.player = new Player(this, LEVEL_DEFINITION.player);
    this.audio.listener = this.player;
    this.weapons = new WeaponSystem(this, this.canvas);
    this.particles = new ParticleSystem(this.scene, this);
    this.impacts = new ImpactSystem(this);
    this.damage = new DamageSystem(this);
    this.projectiles = new ProjectileManager(this.scene, this);
    this.enemies = new EnemyManager(this, checkpoint ? [] : LEVEL_DEFINITION.enemies);
    this.perception = new SoundEventSystem(this);
    this.terminal = new TerminalDefense(this);
    this.scheduledGameplay = [];
    this.stats = this.createInitialStats();
    this.flashlight = new THREE.SpotLight(0xddeed9, 2.1, 18, Math.PI / 6, .35, 1.4);
    this.flashlight.target.position.set(0, 0, -1);
    this.camera.add(this.flashlight, this.flashlight.target);
    this.scene.add(this.camera);
    this.flashlightOn = true;
    this.setObjective("Find the red access key");
    this.hud.setObjectiveProgress(null);
    if (checkpoint) this.restoreSnapshot(checkpoint.snapshot);
    this.state = "playing";
    this.audio.resumeGameplay();
    this.menu.hideAll();
    this.hud.show(true);
    this.hud.notify(`BUILD ${BUILD_VERSION} ACTIVE // ${BUILD_ID}`);
    if (checkpoint) this.hud.notify(`CHECKPOINT RESTORED — ${checkpoint.label}`);
  }

  createInitialStats() {
    return {
      shotsFired:0, shotsHit:0, enemiesDefeated:0, totalEnemies:this.enemies.items.length,
      secretsFound:0, damageDealt:0, damageReceived:0, time:0, score:0,
      optionalCompleted:0, optionalTotal:Object.keys(OPTIONAL_OBJECTIVES).length,
      optionalObjectives:{}
    };
  }

  update(dt, time) {
    if (this.state !== "playing") return;
    this.stats.time += dt;
    this.updateScheduledGameplay(dt);
    this.perception.update(dt);
    this.player.update(dt, this.input);
    this.weapons.update(dt, this.input, time);
    this.enemies.update(dt, time);
    this.projectiles.update(dt);
    this.particles.update(dt);
    this.level.update(dt, time, this.player);
    this.terminal.update(dt);
    this.hud.update(dt);
    if (this.input.consume("KeyP") || this.input.consume("Escape")) this.pause();
    if (this.flashlight) {
      this.flashlight.position.set(0, 0, 0);
      this.flashlight.target.position.set(0, 0, -4);
    }
  }

  loop() {
    const realDt = Math.min(.05, this.clock.getDelta() || .016);
    const dt = this.time.step(realDt, this.state === "playing");
    const time = performance.now() / 1000;
    try {
      if (dt > 0) this.update(dt, time);
      if (this.scene && this.camera) this.renderer.render(this.scene, this.camera);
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
    this.menu.show("pause-menu");
    document.querySelector("#pointer-prompt").classList.remove("active");
  }

  resume() {
    if (this.state !== "paused") return;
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
    if (type === "red-key") this.setObjective("Unlock the red control-room door");
    else if (type === "weapon-pulse") this.setObjective("Reach the control room and restore terminal power");
    else if (type === "weapon-energy") this.completeOptionalObjective("energyRifle");
  }

  onPowerActivated() { this.terminal.prepare(); }

  startTerminalDefense() {
    if (this.terminal.start()) return;
    if (this.terminal.stage === "defense") this.hud.notify("SECURITY OVERRIDE ALREADY IN PROGRESS");
    else if (this.terminal.stage === "completed") this.hud.notify("SECURITY OVERRIDE COMPLETE");
  }

  completeOptionalObjective(id) {
    if (!OPTIONAL_OBJECTIVES[id] || this.stats.optionalObjectives[id]) return;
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
      player:this.player.serialize(), weapons:this.weapons.serialize(), level:this.level.serialize(),
      enemies:this.enemies.serialize(), terminal:this.terminal.serialize(), stats:this.stats,
      objective:this.currentObjective, flashlightOn:this.flashlightOn,
      randomState:this.random.serialize(), time:this.time.serialize(),
      perception:this.perception.serialize(), damage:this.damage.serialize()
    };
  }

  restoreSnapshot(snapshot) {
    this.stats = JSON.parse(JSON.stringify(snapshot.stats));
    this.level.restore(snapshot.level);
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
    this.audio.pauseGameplay();
    document.exitPointerLock?.();
    const accuracy = this.stats.shotsFired ? this.stats.shotsHit / this.stats.shotsFired : 0;
    this.stats.score += 2500 + Math.max(0, 2000 - Math.floor(this.stats.time * 5)) + Math.floor(this.player.health * 10) + Math.floor(accuracy * 1000);
    const bestScore = Math.max(Number(localStorage.getItem("facility-blackout-best") || 0), this.stats.score);
    localStorage.setItem("facility-blackout-best", bestScore);
    const rankReport = calculateMissionRank(this.stats);
    const rankKey = `facility-blackout-rank-${this.difficultyName}`;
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

  disposeWorld() {
    this.audio.pauseGameplay();
    this.audio.listener = null;
    if (this.flashlight) {
      this.camera.remove(this.flashlight, this.flashlight.target);
      this.flashlight.dispose();
      this.flashlight = null;
    }
    if (this.projectiles) this.projectiles.clear();
    if (this.enemies) this.enemies.clear();
    if (this.level) this.level.dispose();
    this.level = this.player = this.weapons = this.enemies = this.projectiles = this.particles = this.terminal = this.perception = this.damage = this.impacts = null;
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
