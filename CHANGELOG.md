# Changelog

## 0.11.4 — Reliable item collection

- Replaced full 3D pickup distance with horizontal distance, eliminating the player-height penalty that made direct collection unreliable.
- Increased the automatic collection radius from an effectively unreachable 1 meter to 1.8 meters horizontally.
- Added proximity animation so nearby collectible items rotate faster and become slightly larger.
- Added a regression test proving vertical separation does not affect pickup collection.
- Added the `0.11.4 EASY-PICKUPS` build marker and version-specific no-cache port `8114`.

## 0.11.3 — Forced arena relocation and cache-proof package

- Moved the final defense wave farther inside the control-room region.
- When the override timer ends, every surviving tagged hostile is relocated once into reachable, unoccupied control-room cells before the clearance phase.
- Added an explicit `0.11.3 RELOCATE-LOCKED-WAVE` build marker to the debug panel, startup notification, and main menu.
- Added a no-cache Python server and versioned root-module URL to prevent stale browser modules.
- Packaged the game under a new versioned root directory so it cannot be confused with an older extracted `game` folder.

## 0.11.2 — Reachable defense encounters

- Moved the final terminal-defense wave out of the locked extraction area and into the active control-room region.
- Added runtime reachability validation for encounter spawns, including locked-door topology and occupied-cell avoidance.
- Added a regression test requiring every configured defense enemy to be reachable from the control terminal even when all doors are treated as blocked.

## 0.11.1 — Acceptance criteria

- Centralized damaging hits through deduplicated event IDs and material-aware flesh, armor, metal, concrete, explosive, and energy feedback.
- Added temporary sound events with position, radius, intensity, and lifetime; unseen enemies now investigate an uncertain historical sound position instead of receiving the player's live position.
- Added sentry-led squad coordination, lateral flanker assignment, and per-cell navigation reservations.
- Added gameplay-time scheduling and pause-aware ambience so combat updates, projectiles, particles, slow motion, reloads, hit flashes, barrel chains, and looping gameplay audio stop while paused.
- Added deterministic gameplay RNG with checkpoint serialization and restoration.
- Extended checkpoint state coverage and automated tests for RNG continuity, time freezing, damage deduplication, material routing, and checkpoint cloning.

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
