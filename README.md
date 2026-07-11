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

The source is organized by game system rather than kept in one flat module directory:

- `core/` owns application startup, the game state machine, the frame loop, and input.
- `data/` contains balancing values, settings, world constants, and level definitions. It has no runtime behavior.
- `player/`, `weapons/`, and `enemies/` own actor-specific gameplay.
- `level/` builds and updates the world, doors, pickups, and procedural materials.
- `physics/` owns collision queries and resolution.
- `audio/`, `effects/`, and `ui/` own presentation systems.
- `shared/` contains small dependency-free helpers used by multiple systems.

`core/Game.js` is the composition root: it creates systems and coordinates their update order, but system implementation stays in the relevant folder. `data/levelDefinition.js` contains the map and placements, while `level/Level.js` turns them into rendering and collision geometry.

The game loop clamps delta time, then updates input/player movement, weapons, enemy AI, swept projectiles, pooled particles, animated level objects, HUD, and rendering. Collision uses circle-versus-AABB resolution for mobile actors and grid occupancy for navigation and line-of-sight.

## Enemy AI

Enemies use explicit `idle`, `patrol/search`, `alert`, `chase`, `attack`, `hurt`, and `dead` states. Vision requires range and clear grid line-of-sight. Gunfire alerts nearby enemies. Alert enemies periodically run A* over the collision grid and follow a cached short path, with local separation to reduce overlap. Drones maintain ranged combat through physical projectiles; other archetypes use melee ranges.

## Editing content

### Add an enemy

Add or tune an archetype in `src/data/enemyConfig.js`, create its procedural geometry branch in `src/enemies/Enemy.js`, then add `[x, z, "type"]` entries to `src/data/levelDefinition.js`.

### Add a weapon

Add a definition to `src/data/weaponConfig.js`, extend the first-person Canvas drawing branch in `src/weapons/WeaponSystem.js`, and add a matching pickup type in `src/level/Pickup.js` if it should be found in the level.

### Create another level

Copy the shape of `LEVEL_DEFINITION` in `src/data/levelDefinition.js`. Define the grid size, solid wall cells, door metadata, player/enemy/item placements, props, switch, secret, exit, lighting, and raised floor regions. The level validator requires `size` and `walls`. Keep doors out of the wall-cell list because doors provide their own dynamic collision.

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
    ├── core/
    │   ├── Game.js
    │   └── InputManager.js
    ├── data/
    │   ├── enemyConfig.js
    │   ├── gameConfig.js
    │   ├── levelDefinition.js
    │   ├── playerConfig.js
    │   ├── weaponConfig.js
    │   └── worldConfig.js
    ├── player/
    │   └── Player.js
    ├── weapons/
    │   ├── ProjectileManager.js
    │   └── WeaponSystem.js
    ├── enemies/
    │   ├── Enemy.js
    │   └── EnemyManager.js
    ├── level/
    │   ├── Door.js
    │   ├── Level.js
    │   ├── Pickup.js
    │   └── TextureFactory.js
    ├── physics/
    │   └── CollisionSystem.js
    ├── audio/
    │   └── AudioManager.js
    ├── effects/
    │   └── ParticleSystem.js
    ├── ui/
    │   ├── HUD.js
    │   └── Menu.js
    └── shared/
        └── math.js
```

## Known limitations

- Desktop mouse and keyboard are the primary input method; touch controls are not included.
- Procedural low-poly actors use state-driven mesh animation instead of authored sprite sheets or skeletal animation.
- Navigation is deliberately grid-based and compact for a single prototype level.
- Audio is synthesized rather than sampled, keeping the project self-contained.
