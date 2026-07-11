# Changelog

## 0.11.0 — Vertical-slice content

- Added the experimental Energy Rifle with hold-to-charge damage, variable capacitor use, heat accumulation, overheat lockout, cooling, dedicated HUD meter, audio, and procedural weapon rendering.
- Added the Security Sentry as a distinct armored enemy with a visible high-damage core and timed suppressive-fire bursts.
- Replaced the immediate final wave with a staged terminal-defense sequence: preparation, player-triggered override, three timed waves, hostile clearance, and completion.
- Added full-state checkpoints before terminal defense and extraction with pause/death restart actions.
- Added S–D mission ranking using completion time, accuracy, secrets, damage taken, and two optional objectives.
- Added dependency-free tests for mission-rank scoring and terminal-defense stage transitions.

## 0.10.2 — Roadmap status

- Added a clear roadmap status convention.
- Crossed out only the completed architecture foundation work.
- Kept partially implemented and future requirements uncrossed to avoid overstating progress.

## 0.10.1 — Development roadmap

- Added versioned plans for combat, tactical AI, campaign expansion, objectives, progression, atmosphere, replayability, and release hardening.
- Added milestone dependencies and acceptance criteria to keep future work testable and controlled.
- Documented the intended `1.0` scope and explicit non-goals.

## 0.10.0 — System architecture refactor

- Reorganized the flat source tree into clear runtime systems.
- Split the previous global configuration module into focused game, player, weapon, enemy, and world data modules.
- Established `core/Game.js` as the composition root for system construction and update order.
- Updated all module imports and developer documentation.
- Preserved the existing gameplay, controls, level content, and saved-setting keys.
