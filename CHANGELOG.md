# Changelog

## 0.10.0 — System architecture refactor

- Reorganized the flat source tree into clear runtime systems.
- Split the previous global configuration module into focused game, player, weapon, enemy, and world data modules.
- Established `core/Game.js` as the composition root for system construction and update order.
- Updated all module imports and developer documentation.
- Preserved the existing gameplay, controls, level content, and saved-setting keys.
