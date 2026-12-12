import { clamp, randomRange } from "../shared/math.js";

const TONES = {
  ui:[320,.045,"square",.045],
  pickup:[520,.12,"sine",.09],
  door:[90,.24,"sawtooth",.09],
  locked:[70,.1,"square",.08],
  pistol:[105,.09,"sawtooth",.16],
  scatter:[62,.16,"square",.23],
  pulse:[145,.055,"sawtooth",.1],
  energy:[430,.16,"sawtooth",.18],
  charge:[230,.24,"sine",.06],
  sentry:[190,.045,"square",.08],
  reload:[210,.07,"triangle",.07],
  enemy:[85,.17,"sawtooth",.09],
  hurt:[55,.12,"square",.12],
  explosion:[38,.4,"sawtooth",.3],
  switch:[440,.18,"square",.11],
  win:[660,.55,"triangle",.12],
  step:[75,.025,"sine",.025],
  projectile:[180,.09,"sine",.07],
  "impact-flesh":[72,.07,"sawtooth",.07],
  "impact-metal":[510,.055,"square",.055],
  "impact-concrete":[115,.06,"triangle",.04],
  "impact-explosive":[48,.13,"sawtooth",.12],
  "impact-energy":[720,.08,"sine",.08]
};

export class AudioManager {
  constructor(settings) {
    this.settings = settings;
    this.context = null;
    this.listener = null;
    this.gameplayPaused = true;
    this.zoneAmbience = {frequency:32, lfo:.14, gain:.018, wave:"sawtooth"};
    this.powered = false;
  }

  async init() {
    try {
      if (!this.context) {
        this.context = new (window.AudioContext || window.webkitAudioContext)();
        this.master = this.context.createGain();
        this.master.gain.value = this.settings.volume;
        this.master.connect(this.context.destination);
        this.worldBus = this.context.createGain();
        this.worldBus.gain.value = this.gameplayPaused ? 0 : 1;
        this.worldBus.connect(this.master);
        this.startAmbience();
      }
      if (this.context.state === "suspended") await this.context.resume();
    } catch (error) { console.warn("Audio unavailable", error); }
  }

  setVolume(volume) {
    this.settings.volume = clamp(volume, 0, 1);
    if (this.master) this.master.gain.setTargetAtTime(this.settings.volume, this.context.currentTime, .03);
  }

  tone(type = "ui", position = null) {
    if (!this.master) return;
    if (type === "breaker") {
      this.voice(80, 31, .23, "sawtooth", .095, position);
      this.voice(210, 420, .3, "triangle", .085, position, .07);
      this.voice(630, 630, .23, "sine", .055, position, .27);
    } else if (type === "shield" || type === "deflect") {
      const deploy = type === "shield";
      this.voice(deploy ? 95 : 720, deploy ? 390 : 230, deploy ? .4 : .12, "sine", .1);
      this.voice(deploy ? 196 : 430, deploy ? 780 : 180, .15, "triangle", .045);
    } else {
      const [base, duration, wave, gain] = TONES[type] || TONES.ui;
      const end = type === "explosion" ? 18 : (type === "charge" || type === "energy") ? base * 1.8 : Math.max(25, base * .72);
      this.voice(base * randomRange(.92, 1.08), end, duration, wave, gain, position, 0, type === "ui" || type === "win");
    }
  }

  voice(start, end, duration, wave, volume, position, delay = 0, menuSound = false) {
    const ctx = this.context;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), envelope = ctx.createGain();
    let output = envelope, panner;
    if (position && this.listener) {
      const dx = position.x - this.listener.position.x, dz = position.z - this.listener.position.z;
      const distance = Math.hypot(dx, dz);
      volume /= 1 + .11 * distance;
      if (ctx.createStereoPanner) {
        panner = ctx.createStereoPanner();
        const yaw = this.listener.yaw;
        panner.pan.value = clamp((Math.cos(yaw) * dx - Math.sin(yaw) * dz) / Math.max(2, distance), -.95, .95);
        envelope.connect(panner);
        output = panner;
      }
    }
    osc.type = wave;
    osc.frequency.setValueAtTime(start, now);
    osc.frequency.exponentialRampToValueAtTime(end, now + duration);
    envelope.gain.setValueAtTime(.0001, now);
    envelope.gain.exponentialRampToValueAtTime(Math.max(.0001, volume), now + .004);
    envelope.gain.exponentialRampToValueAtTime(.0001, now + duration);
    osc.connect(envelope);
    output.connect(menuSound ? this.master : this.worldBus);
    osc.onended = () => { osc.disconnect(); envelope.disconnect(); panner?.disconnect(); };
    osc.start(now);
    osc.stop(now + duration);
  }

  chime(frequency) {
    if (!this.master) return;
    this.voice(frequency, frequency, .85, "sine", .14);
    this.voice(frequency * 2, frequency * 2, .38, "triangle", .05);
  }

  startAmbience() {
    const ctx = this.context;
    const motor = ctx.createOscillator(), lfo = ctx.createOscillator(), depth = ctx.createGain();
    const overtone = ctx.createOscillator(), harmonic = ctx.createGain(), level = ctx.createGain();
    depth.gain.value = 5;
    harmonic.gain.value = 0;
    lfo.connect(depth).connect(motor.frequency);
    motor.connect(level);
    overtone.connect(harmonic).connect(level);
    level.connect(this.worldBus);
    // One looping noise bed for flowing water and rooftop rain.
    const noise = ctx.createBufferSource();
    noise.buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const samples = noise.buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    noise.loop = true;
    const filter = ctx.createBiquadFilter(), weather = ctx.createGain();
    filter.type = "lowpass";
    weather.gain.value = 0;
    noise.connect(filter).connect(weather).connect(this.worldBus);
    noise.start();
    this.ambience = { motor, lfo, overtone, harmonic, level, filter, weather };
    this.setZoneAmbience(this.zoneAmbience, this.powered);
    motor.start();
    overtone.start();
    lfo.start();
  }

  setZoneAmbience(profile, powered) {
    this.zoneAmbience = profile;
    this.powered = powered;
    if (!this.ambience) return;
    const now = this.context.currentTime;
    const { motor, lfo, overtone, harmonic, level } = this.ambience;
    this.ambience.filter.frequency.setTargetAtTime(profile.noise || 460, now, .2);
    this.ambience.weather.gain.setTargetAtTime(profile.noise ? .058 : 0, now, .3);
    motor.type = profile.wave;
    motor.frequency.setTargetAtTime(profile.frequency, now, .25);
    lfo.frequency.setTargetAtTime(powered ? .14 : profile.lfo, now, .25);
    overtone.frequency.setTargetAtTime(profile.frequency * 3, now, .3);
    harmonic.gain.setTargetAtTime(powered ? .45 : 0, now, .35);
    level.gain.setTargetAtTime(profile.gain, now, .25);
  }

  pauseGameplay() {
    this.gameplayPaused = true;
    if (this.worldBus) this.worldBus.gain.setTargetAtTime(0, this.context.currentTime, .015);
  }

  resumeGameplay() {
    this.gameplayPaused = false;
    if (this.worldBus) this.worldBus.gain.setTargetAtTime(1, this.context.currentTime, .04);
  }
}
