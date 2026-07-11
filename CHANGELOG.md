# Changelog

## 0.11.0-alpha.1 — Combat feedback and tactical AI

- Added per-archetype weak points, critical hit markers, directional knockback, damage-based stagger, short pain states, and kill slow motion.
- Added material-aware impacts and audio for flesh, armor, metal, concrete, wood, and explosive props.
- Aggregated multi-pellet damage per enemy while preserving individual pellet impact feedback and accuracy statistics.
- Added weapon-specific recoil motion and clearer reload animation.
- Replaced perfect gunfire alerts with positional sound events affected by range, hearing, and occlusion.
- Added suspicious, investigate, flank, retreat, suppress, and search behavior with shared last-known positions.
- Added basic cover evaluation, preferred combat ranges, tactical destination reservations, and stronger separation.
- Extended difficulty settings with coordination, search persistence, and flanking frequency.
- Pausing now suspends generated audio along with the game simulation.
- Added active sound-event counts to debug mode.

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
