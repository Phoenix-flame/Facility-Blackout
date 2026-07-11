# Facility Blackout

Facility Blackout is an original, single-player retro browser FPS. You wake in research sublevel R-07 during a containment failure. Find the red access key, unlock the control wing, restore elevator power, survive the final response wave, and reach extraction.

Everything visual and audible is generated with JavaScript, Canvas, CSS, Three.js primitives, and the Web Audio API. It does not contain assets or code from Doom, Wolfenstein, or another commercial game.

## Run locally

The game has no build step. From this directory run:

```bash
python -m http.server 8080
```

Open `http://localhost:8080`. An internet connection is needed for the Three.js ES module CDN import. Use a current desktop Chrome, Edge, Firefox, or Safari browser with WebGL and Pointer Lock enabled.

## Controls

- `W A S D`: move
- Mouse: look
- Left mouse: fire
- Right mouse: focus and reduce spread
- `Shift`: sprint
- `Space` or `E`: interact with doors, switches, and secret panels
- `R`: reload
- `1`, `2`, `3` or mouse wheel: switch weapons
- `F`: flashlight
- `M`: minimap
- `P` or `Esc`: pause

## Included systems

- Low-resolution rendering at 320×180, 426×240, 640×360, or native resolution
- Arc Pistol, Scatter Cannon, and automatic Pulse Carbine with magazines, reserve ammunition, reloads, recoil, spread, muzzle flashes, and procedural weapon animation
- Crawling Specimens, Facility Guard Drones, and Heavy Mutants
- Enemy finite-state behavior, gunfire alerts, line-of-sight checks, cached grid A* paths, separation steering, melee combat, and projectile combat
- Health, armor absorption, red access key, ammunition, weapons, and medical pickups
- Sliding normal, locked, and power-dependent doors
- Explosive barrels with splash damage and chain reactions
- Procedural retro textures, generated sound, fog, emergency lights, flashlight, particles, HUD, minimap, objectives, settings, score, game-over, and victory screens
- One complete data-defined facility level with ramps/raised extraction floor, a control room, storage, combat spaces, cover, a secret panel, and a final wave

## Architecture

`Game.js` owns the state machine and frame loop. `LevelData.js` contains the map and all placements. `Level.js` turns that data into rendering and collision geometry. Player, weapon, enemy, projectile, pickup, door, audio, particle, HUD, menu, and collision behavior are separate modules.

The game loop clamps delta time, then updates input/player movement, weapons, enemy AI, swept projectiles, pooled particles, animated level objects, HUD, and rendering. Collision uses circle-versus-AABB resolution for mobile actors and grid occupancy for navigation and line-of-sight.

## Enemy AI

Enemies use explicit `idle`, `patrol/search`, `alert`, `chase`, `attack`, `hurt`, and `dead` states. Vision requires range and clear grid line-of-sight. Gunfire alerts nearby enemies. Alert enemies periodically run A* over the collision grid and follow a cached short path, with local separation to reduce overlap. Drones maintain ranged combat through physical projectiles; other archetypes use melee ranges.

## Editing content

### Add an enemy

Add or tune an archetype in `src/config.js` under `ENEMY_TYPES`, create its procedural geometry branch in `Enemy.makeMesh()`, then add `[x, z, "type"]` entries to `LevelData.js`.

### Add a weapon

Add a definition to `WEAPONS` in `src/config.js`, extend the first-person Canvas drawing branch in `WeaponSystem.draw()`, and add a matching pickup type in `Pickup.js` if it should be found in the level.

### Create another level

Copy the shape of `LEVEL_DEFINITION` in `LevelData.js`. Define the grid size, solid wall cells, door metadata, player/enemy/item placements, props, switch, secret, exit, lighting, and raised floor regions. The level validator requires `size` and `walls`. Keep doors out of the wall-cell list because doors provide their own dynamic collision.

## Settings and debug mode

Settings, difficulty, and the best score persist in `localStorage`. Add `?debug=true` to the URL to display coordinates, map cell, FPS, enemy-state totals, active projectiles, and active particles.

## Project structure

```text
facility-blackout/
├── index.html
├── styles.css
├── README.md
└── src/
    ├── main.js
    ├── Game.js
    ├── LevelData.js
    ├── Level.js
    ├── Player.js
    ├── WeaponSystem.js
    ├── Enemy.js
    ├── EnemyManager.js
    ├── Projectile.js
    ├── Pickup.js
    ├── Door.js
    ├── CollisionSystem.js
    ├── ParticleSystem.js
    ├── TextureFactory.js
    ├── AudioManager.js
    ├── InputManager.js
    ├── HUD.js
    ├── Menu.js
    ├── config.js
    └── utils.js
```

## Known limitations

- Desktop mouse and keyboard are the primary input method; touch controls are not included.
- Procedural low-poly actors use state-driven mesh animation instead of authored sprite sheets or skeletal animation.
- Navigation is deliberately grid-based and compact for a single prototype level.
- Audio is synthesized rather than sampled, keeping the project self-contained.
