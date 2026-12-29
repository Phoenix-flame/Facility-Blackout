import { GRAPHICS_PRESETS } from "./graphicsPresets.js";

export const DIFFICULTIES = {
  Recruit: { health: .72, damage: .68, reaction: 1.3, accuracy: .65, rate: .78, count: .78, searchTime:1.8, reportInterval:.7, reportRange:9 },
  Operative: { health: 1, damage: 1, reaction: 1, accuracy: 1, rate: 1, count: 1, searchTime:2.6, reportInterval:.45, reportRange:12 },
  Nightmare: { health: 1.42, damage: 1.38, reaction: .62, accuracy: 1.35, rate: 1.28, count: 1.25, searchTime:3.8, reportInterval:.32, reportRange:15 }
};

export const DEFAULT_SETTINGS = {
  sensitivity: 1.25,
  volume: .65,
  resolution: "640x360",
  ...GRAPHICS_PRESETS.ultra,
  lightning: true,
  fov: 78,
  bob: true,
  shake: true,
  crosshair: true,
  minimap: true,
  enemySight: true,
  enemyDebug: false,
  adaptiveQuality: false,
  showFps: false
};
