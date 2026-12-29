# Facility Blackout

Facility Blackout is an original single-player retro browser FPS. As Operative 07, you signed an evacuation sheet that left twelve workers off the roll. When a blackout releases the specimens, you have to keep the crew alive and correct the order that stranded them. Read [Operation Roll Call](STORY.md) for the full story, including ending spoilers.

Everything visual and audible is generated with JavaScript, Canvas, CSS, Three.js primitives, and the Web Audio API. It does not contain assets or code from Doom, Wolfenstein, or another commercial game.

## Run locally

The game has no build step. From this directory, use the included no-cache server:

```bash
python server.py
```

You can also use the standard server, but clear the browser cache after updating builds:

```bash
python -m http.server 8080
```

Open `http://127.0.0.1:8131`. The included server deliberately uses a version-specific port so an older server cannot serve stale game files. An internet connection is needed for the Three.js ES module CDN import. Use a current desktop Chrome, Edge, Firefox, or Safari browser with WebGL and Pointer Lock enabled.

## Operation Roll Call • Six chapters

**Start Campaign** plays the chapters in order. **Chapter Select** launches any one as a standalone mission. Enter the green lift or helipad after completing each objective.

| Chapter | Objective | Optional challenge |
| --- | --- | --- |
| Sublevel R-07 | Recover the red key, restore power, defend the control room and reach the elevator. | Restore all three auxiliary circuits. |
| The Drowned Line | Drain both halls in either order or choose the east bypass. The bypass leaves half the water and sends two crawlers into the ward. | Open both valves within 45 seconds or the bypass within 25 seconds. |
| The Last Ward | Take oxygen from O to shelters A and B in either order. Return to O after the first delivery. | Supply both within 60 seconds. |
| Echo Vault | Activate the coloured resonators in the displayed order. Press T to hear the phrase again. A wrong note resets the sequence. | Finish without a wrong note. |
| Dead Air | Align L and R, then defend the ring at T for 16 seconds. The public route also requires relay P, a 24-second hold and a third security wave. Leaving pauses the transmission. | Send the whole broadcast without leaving the ring. |
| Stormbreak | Carry a live core from the south mast to the north helipad in 22 seconds. A discharged core respawns at the mast. | Deliver a core within 12 seconds of pickup. |

Use **M** for the chapter map. Lettered symbols mark interactable stations. The north arrow marks the exit and turns green when ready. Stand near a station and press **E** or **Space**.

### Routes and distress calls

Use **Mission Route** on the briefings for **The Drowned Line** and **Dead Air**. Review the map and consequences before deploying. Publishing the roll draws two extra drones to the rooftop. The broadcast choice and rescue tally determine which of four endings you see. Collecting all twelve tapes adds the inquiry scene to any ending.

Six responders are stranded separately from the twelve ward workers. Each chapter offers one optional call. Press **E** at the cyan **!** to start its 45-second clock. The timer pauses with the game. Check your roster under **J → Mission briefing**.

| Chapters | Side mission |
| --- | --- |
| Sublevel R-07 and Echo Vault | Go to **+** and press **E** to open the evacuation hatch. |
| The Drowned Line and Dead Air | Activate **+** and defend the responder within four metres for six seconds. Moving away pauses the defense while the rescue clock continues. |
| The Last Ward and Stormbreak | Collect the supply marked `*` with **E**, then reach **+** and press **E**. |

Each rescue earns 750 points, one shield charge and 10 armor on every later deck, up to 100 armor. Missing the deadline or leaving the deck without a rescue loses that responder. Checkpoints include the timer, supplies and defense progress.

Weapons, ammo, healing and armor shuffle between existing supply positions within each sector on a fresh run. Restarts and saved games keep the layout. Keys, skill modules and tapes have fixed locations.

### Special Operations

Open **Special Operations** from the main menu. Daily and Survival scores are local to this browser. Both modes leave the campaign slot alone.

- **New Game+** unlocks on campaign completion. The last completed campaign supplies weapons, ammo, armor, banked shield charges and installed skills. You start at full health with extra pistol cells. Inherited skills cost no new points. Finds, decisions and responder outcomes reset. Hostiles have 35% more health, deal 20% more damage and attack 15% more frequently. Deploying replaces the active campaign save.
- **Survival** starts in the Last Ward with all four weapons. Each wave increases health and damage. Groups grow to a maximum of twelve enemies. Each clear restores health and ammunition and gives nine seconds to regroup. Every third clear grants a shield charge. Leave by the north lift after wave three or stay for a higher score. Death ends the run. Records track score and cleared waves separately by difficulty.
- **Daily Challenge** rotates at midnight UTC. Everyone gets the same chapter, supply layout, Operative difficulty, enemy modifier and equipment rule for that date. Check the rules before deploying or in the Field Kit. The daily uses the standard mission route. Play Again retries the same challenge.

### Field Kit and collectibles

Press **J** to pause and open your Field Kit. Each chapter grants one skill point, including the first. Each gold suit module adds another point. Spend one point to open a branch, then two per advanced skill. You can earn 12 points in one run. All nine skills together would cost 15, so plan which upgrades matter most.

| Branch | First skill | Advanced skills |
| --- | --- | --- |
| Trauma care | Triage increases healing by 25%. | Cardiac Reserve adds 25 current and maximum health. Ceramic Plates raises armor absorption from 45% to 65%. |
| Weapons | Fast Hands cuts reload times by 20%. | Steady Aim reduces spread by 30%. Overdrive increases damage by 15%. |
| Fieldcraft | Servomotors increases sprint speed by 12%. | Capacitor gives a charge on installation and on sentry core kills, with seven-second shields. Reclamation adds 35% reserve ammo from supplies, rounded to whole rounds. |

The briefing and minimap mark **one gold module and two violet shift tapes** per chapter. Walk over an item to collect it. Each tape earns 250 points and a crew member’s written testimony. Read current finds under **Field Kit → Shift Tapes**. The **Mission File → Shift Tape Archive** retains discoveries across runs. Recover all twelve in one campaign to unlock the extended inquiry ending.

### Saving and resuming

Campaign equipment, skills, finds, armor, banked charges, score, bonuses and time carry forward. The lift supplies ammunition, restores health to at least 60 and issues the Scatter Cannon and Pulse Carbine if missed. The Energy Rifle is guaranteed by Echo Vault. Chapter Select supplies a standalone loadout and one starting point per chapter number.

One campaign slot is stored in this browser on this site. Starting a new campaign replaces it when you deploy. Chapter entry, major objectives and travel between chapters save automatically. To keep changes since your last checkpoint, pause and select **Save & Main Menu**. Choose **Continue** to resume. **Restart Level** restores your chapter entry state. **Restart Checkpoint** rolls back to the latest checkpoint. Standalone play leaves campaign saves untouched. Finishing the campaign clears the slot and keeps the tape archive and best scores.

## Controls

- `W A S D`: move
- Mouse: look
- Click to fire, hold for automatic Pulse Carbine fire, or hold and release to discharge the Energy Rifle. The rifle fires automatically at full charge.
- Hold right mouse to zoom, steady recoil and tighten spread.
- `Shift`: sprint
- `Space` or `E`: interact with doors, switches, and secret panels
- Press `R` to reload. The Scatter Cannon loads one shell at a time. Click to fire as soon as a shell is loaded.
- `1`, `2`, `3`, `4` or mouse wheel: switch weapons
- `Q`: spend one stored shield charge for five seconds of protection
- `F`: flashlight
- `M` toggles the minimap
- `B` toggles enemy debug visuals
- `J` opens the Field Kit, skills and shift tapes
- `T`: replay the Echo Vault phrase
- `P` or `Esc`: pause

The crosshair widens as you move or sustain carbine fire. Short bursts restore accuracy. A white hit marker confirms a hit, gold marks a weak point and red marks a kill. The Energy Rifle cools even while you use another weapon.

On the desktop HUD, Operative 07's visor cracks at 50 health and turns red at 25. An active shield lights it blue.

The weapon rises and falls with your breathing, lowers when you sprint, and steadies when you aim. Switch off **Camera Bob** in Settings to disable these movements. Footstep sounds and water ripples still follow your steps.

### Minimap and enemy debug

The minimap starts open. The green arrow marks you. Red arrows show enemy facing and dim arrows mark enemies in neighboring inactive zones. North is up.

**Enemy Sight on Map** shades the area each active enemy can see. Amber turns red when that enemy spots you. The **Spotted** count comes directly from the AI. Enemies detect in all directions, so moving behind one still leaves you exposed. Walls, closed doors and intact crates cut off sight. The map approximates the edges of cover and refreshes up to 30 times per second.

**Enemy Debug** starts off and works with the map closed. Press `B` to see active enemies through cover, including their health, distance, state, role and attack timing. Rings show collision radii, short lines indicate facing, and red sectors show committed melee swings. Dashed cyan lines trace navigation paths. Dashed amber lines point to the last known target.

The game saves all three switches independently in Settings. Changing graphics quality preserves all three.

## Included systems

- Rendering at 320×180, 426×240, 640×360 (default), or native resolution
- **ACES Filmic Tone Mapping** is on by default and can be toggled in Settings. It compresses bright highlights after fog and bloom. The renderer uses half-float buffers where supported and falls back to 8-bit buffers elsewhere.
- Dynamic flashlight shadows and soft directional shadows in all six chapters. Soft shading under actors and props remains visible when dynamic shadows are disabled. **Contact Shadows** traces short rays toward the directional light to darken small gaps along visible surfaces.
- **Emissive Bloom** adds a soft glow to lamps, pickup indicators, enemy eyes and projectiles. Toggle it independently of fog in Settings.
- Fresnel rim lighting picks out the silhouettes of enemies and pickups.
- Volumetric fog drifts through all six chapters and catches light from active lamps, the flashlight and the directional light. On slower GPUs, turn off **Volumetric Fog** or **Dynamic Shadows** in Settings.
- Planar reflections on moving floodwater and the wet rooftop render at half resolution, capped at 640×360. The extra pass stops when the halls drain.
- **Screen Space Reflections** picks up visible signs, lights and scenery on metal floors. The normal and roughness textures control distortion and gloss. Reflections fade near the screen edge. Planar reflections take precedence on floodwater and the wet roof.
- **Temporal AA** combines subpixel samples across frames and rejects stale history after camera cuts, zoom changes, resizing and checkpoint loads. The crosshair, weapon and HUD stay sharp.
- Animated water caustics follow the flood level and fade as the pumps drain the halls. Footsteps and shots send ripples across the water. Wind bends rooftop rain, and occasional lightning illuminates the skyline.
- Nearby lamps, muzzle flashes and explosions light the first-person weapon. Chapter-specific grading separates the warm generator hall, blue floodwater, violet vault and rooftop sunset.
- Bullet holes travel with moving doors. Each chapter keeps up to 64 bullet holes and 12 scorch marks, recycling the oldest when full. Cosmetic marks reset on checkpoint reload.
- Mutants and crawlers leave blood. Drones and sentries leak oil. Shots can spray nearby walls and doors. Lethal hits leave growing pools on dry floors. Up to 32 blood marks and 24 oil marks remain until the chapter reloads.
- Look for the orange stripe on breakable grilles. Gunfire and blasts tear out individual slats, exposing pipes. Crates splinter into boards and still shield you from the blast that breaks them. Structural walls and locked doors stay intact.
- Smoke rises from impacts and explosions and drifts with the wind on the roof. Up to 48 smoke particles and 192 debris pieces share two instanced draws. Fragments bounce and settle without obstructing movement. Checkpoints preserve debris, grille damage, broken lamps and crate health.
- Arc Pistol, Scatter Cannon, automatic Pulse Carbine, and charge/heat-driven Energy Rifle
- Crawling Specimens, Facility Guard Drones, Heavy Mutants, and suppressive Security Sentries with exposed weak points
- Crawlers open their jaws before lunging. Mutants pull back the arm that will strike next. Drones bank into turns, and sentries track targets while their twin guns alternate fire. Each enemy reacts to the direction of a hit and has a distinct collapse.
- Enemy finite-state behavior, gunfire alerts, line-of-sight checks, cached grid A* paths, separation steering, melee combat, and projectile combat
- Health, armor absorption, red access key, ammunition, weapons, and medical pickups
- Reliable automatic pickup collection using a 1.8-meter horizontal radius, independent of player/item height
- Procedural wall, floor, ceiling, and door textures with industrial, clinical, armored, and extraction-specific patterns
- Procedural normal maps make panel seams, grilles, bolts, and crate braces react to the flashlight and room lights
- Seeded, tileable noise adds concrete grain, wood streaks, and fine metal texture to both color and surface relief
- Procedural roughness maps give worn edges sharper highlights and keep recessed seams matte
- Baked occlusion shades panel recesses and wall edges. Crate shadows disappear when the crate breaks. Screen-space ambient occlusion adds shading at visible contacts.
- Weathered panels use seeded rust, seam dirt and chipped paint. Parallax occlusion mapping gives close surfaces depth using the height stored in the finish texture.
- Warning signs, pipes, cables, equipment cases and scattered papers vary by area.
- Real-time subsurface scattering approximates light passing through crawler and mutant tissue, especially along thin limbs and backlit edges
- Sliding normal, locked, and power-dependent doors
- Hazard-striped barrels explode within a six-metre damage radius. Walls, closed doors and crates block damage and chain reactions. Try the pair in the generator hall from a safe distance.
- Barrel blasts push nearby actors back and alert enemies. Destroyed drones and sentries release smaller blue electrical bursts without splash damage.
- Procedural retro textures, generated sound, fog, emergency lights, flashlight, particles, HUD, minimap, objectives, settings, score, game-over, and victory screens
- Six connected levels with distinct layouts, soundscapes, objectives, and standalone play
- A staged control-room terminal defense with preparation, timed waves, completion, and readable HUD progress
- Restartable checkpoints before terminal defense and extraction
- S–D mission ranking based on time, accuracy, secrets, damage taken, and optional objectives

### Auxiliary grid

Press `M` to locate the three breaker cabinets. An open amber diamond marks a standby circuit. Approach it and press `E` or `Space` to throw the lever. The lamps in that sector settle into a steady mint light, the machinery picks up a harmonic, and the suit stores one shield charge. A filled diamond marks a restored circuit. The first cabinet is on the wall ahead of the starting position, on the generator hall wall.

Use `Q` to block incoming damage for five seconds of gameplay time. Charges stack, so you can spend one crossing a dangerous room or keep several for the control-room defense. Restoring all three circuits counts toward the optional mission rank. Checkpoints retain breaker states, banked charges, and any remaining shield time.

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

Enemies turn toward gunfire and investigate an estimated sound source. A confirmed sighting lets nearby allies share the last position they saw. Break sight behind a wall, a closed door or an intact crate to interrupt a burst and make the squad search. Incoming shots can break crates.

- **Crawlers** can take a side route while a sentry covers them. Wait for the jaws to open, then sidestep or back away.
- **Heavy mutants** commit to the direction of their punch during the windup. They resist repeated staggers from automatic fire.
- **Guard drones** strafe while shooting and back away when crowded. A damaged drone tries to keep a wider gap. Change direction after it fires to dodge a leading shot.
- **Security sentries** fire six shots per burst. Their exposed core turns yellow during the burst. A core hit can interrupt them.

Higher difficulties shorten reaction time and improve aim. They also affect how quickly enemies share sightings, how far the report travels and how long they scan after investigating.

| Difficulty | Report interval | Report range | Search time |
| --- | ---: | ---: | ---: |
| Recruit | 0.70 s | 9 m | 1.8 s |
| Operative | 0.45 s | 12 m | 2.6 s |
| Nightmare | 0.32 s | 15 m | 3.8 s |

### Combat director

The director staggers enemies entering attack across all six chapters. It tracks health, recent damage, kills and threats in the active zone. Add `?debug=true` to see the current mode and pressure.

- **Steady** spaces simultaneous attacks by 0.15 seconds.
- **Push** narrows that gap to 0.08 seconds after a quick kill when health is high and pressure is low.
- **Recover** widens the gap to 0.30 seconds and lengthens the cooldown between attacks or bursts by 35% after heavy damage, at low health or under sustained pressure.

The first group arrives when you start the objective. Later waves can arrive early in Push if the previous group is clear. Recover or two or more surviving wave enemies delay reinforcements. The HUD gives a two-second warning that locks in the arrival time. Checkpoints preserve the countdown. In Dead Air, leaving the ring pauses both the upload and the countdown.

| Encounter | Wave | Earliest | Normal | Latest |
| --- | ---: | ---: | ---: | ---: |
| Control room · 34 s override | 2 | 8 s | 11 s | 15 s |
| Control room · 34 s override | 3 | 20 s | 23 s | 27 s |
| Dead Air · both routes | 2 | 6 s | 8 s | 10 s |
| Dead Air · 24 s public upload | 3 | 17 s | 17 s | 17 s |

Times are measured from the start of the objective. Enemy counts, damage, accuracy and mission timers stay fixed.

## Editing content

### Add an enemy

Add or tune an archetype in `src/data/enemyConfig.js`, register its model and pose function in `src/enemies/characters.js`, then add `[x, z, "type"]` entries to `src/data/levelDefinition.js`. Models face local +Z. Use `modelParts.js` to combine rigid details on each joint into a single mesh.

### Add a weapon

Add a definition to `src/data/weaponConfig.js`, extend the first-person Canvas drawing branch in `src/weapons/drawViewWeapon.js`, and add a matching pickup type in `src/level/Pickup.js` if it should be found in the level.

### Create another level

The first chapter uses `src/data/levelDefinition.js`. The later chapters use the deck definitions in `src/data/campaign.js`, which also defines the campaign order. The enclosed maps use inclusive wall rectangles. Add objective rules in `src/objectives/ChapterMission.js` and their visuals in `src/level/ChapterScenery.js`. The level validator requires `size` and `walls`. Keep doors out of the wall-cell list because doors provide their own dynamic collision.

## Settings and debug mode

Choose **Graphics Quality** in Settings. Presets leave resolution, field of view, camera motion and lightning flashes unchanged. Individual effect overrides appear as **Custom** when they differ from every preset.

| Preset | Rendering features |
| --- | --- |
| Low | Baked shading and interactive water, with dynamic shadows, planar captures and screen effects disabled |
| Medium | Adds dynamic shadows, bloom, ACES and chapter color grading |
| High | Adds planar reflections, contact shadows, temporal AA, volumetric fog and light shafts |
| Ultra (default) | Adds screen-space reflections, screen-space ambient occlusion and parallax mapping |

Light shafts need volumetric fog. Turn off **Lightning Flashes** to keep Stormbreak’s rain and wind without the sky flashes.

**Adaptive Quality · 60 FPS** is off by default. When enabled, the game uses the selected resolution as a ceiling. Sustained slow frames lower each dimension in 10% steps, down to 60% of the selected size or 320×180, whichever is larger. Fog can drop from 12 to 8 samples and planar reflections can refresh at 20 Hz instead of 30 Hz. A longer run of smooth frames restores quality. The target depends on hardware and scene complexity. Turning the option off restores full quality immediately.

**Performance Stats** shows FPS, frame time, current render size, draw calls and triangles for the entire frame, including shadows and reflections. **Submit** measures CPU time spent submitting the render work. **GPU** uses asynchronous WebGL timing when available and shows a dash otherwise. Compare the same camera angle and preset when testing changes. A frame that reuses a shadow map or reflection normally has fewer draws than a refresh frame.

Settings, difficulty, and the best score persist in `localStorage`. Add `?debug=true` to display the performance panel and gameplay diagnostics, including position, enemy states, active projectiles and visible impact particles.

### Rendering and visibility

The renderer checks the camera frustum and skips objects fully covered by solid wall rows. It keeps a margin for shadow casters, tests the mirrored view on wet surfaces and keeps partial views through doorways. The minimap, collision, enemy simulation and bullet hits work independently of camera visibility. Wall and scenery batches submit visible instances together. Distant enemies use simpler geometry until the player moves closer or zooms in.

Fog, screen-space reflections and ambient occlusion share a half-resolution pass. The composite uses depth to keep lighting from bleeding across edges. Contact shadows and temporal AA use the current render size. Render targets are reused across chapter loads and freed on return to the menu. A static pause screen redraws when settings change.

## Development roadmap

The roadmap develops depth before adding breadth. Each milestone must remain playable on its own, preserve the retro visual identity, and keep gameplay data outside runtime classes where practical.

Status convention: completed work is marked `✅` and written as ~~struck through~~. Uncrossed items are not fully implemented. A feature is not marked complete when only part of its required behavior exists.

### Milestone order

| Version | Focus | Playable outcome |
| --- | --- | --- |
| ~~`0.10`~~ | ~~Architecture~~ | ✅ ~~Clear system folders and focused data modules. Completed.~~ |
| `0.11` | Vertical slice | Vertical-slice content is complete; broader combat-feedback and tactical-AI work remains. |
| `0.12` | Facility campaign | Four connected zones, varied objectives, shortcuts, encounter scripting, and a complete extraction route. |
| `0.13` | Progression and atmosphere | Meaningful upgrades, stronger reactive lighting and sound, environmental storytelling, and dynamic music. |
| `0.14` | Replayability | Behavioral difficulty modes, encounter variation, challenges, New Game+, seeded runs, and speedrun support. |
| `1.0` | Release hardening | Balance, accessibility, performance budgets, regression tests, save migration, and full browser verification. |

Milestones are ordered by dependency: combat feedback comes before larger encounters; AI perception comes before flanking and defense missions; campaign zones come before seeded campaign variation.

### 0.10 — Architecture foundation ✅

- [x] ~~Reorganize the flat source tree into clear runtime-system folders.~~
- [x] ~~Separate core, player, weapon, enemy, level, physics, audio, effects, UI, shared, and data responsibilities.~~
- [x] ~~Split the global configuration into focused game, player, weapon, enemy, and world data modules.~~
- [x] ~~Establish `core/Game.js` as the composition root and frame-loop coordinator.~~
- [x] ~~Update all module imports and developer documentation for the new structure.~~
- [x] ~~Preserve the existing gameplay, controls, level content, and saved-setting keys during the refactor.~~

### 0.11 — Combat and AI vertical slice

#### Combat feedback

- Add enemy hit reactions, directional knockback, stagger thresholds, and short pain states.
- Distinguish flesh, armor, metal, concrete, and explosive impacts with different particles, colors, sounds, and decals where affordable.
- [x] Add weapon-specific recoil, recovery, reload motion, muzzle flash and movement sway.
- Add headshots and explicit weak points to enemies that visually communicate them.
- [x] Give Scatter Cannon pellets individual impacts and one hit marker per shot.
- Add a brief, optional slow-motion accent for heavy kills and multi-kills.
- Reserve strong camera shake for explosions, heavy attacks, and powerful weapons; do not shake menus or ordinary movement.

#### AI perception and tactics

- [x] ~~Investigate gunfire and share confirmed sightings with nearby allies.~~
- [x] ~~Search the last known position after losing sight.~~
- [x] ~~Coordinate flanks, suppressive fire and drone retreat.~~
- [x] ~~Route around props and spread attackers out in close quarters.~~
- [x] ~~Scale reaction time, coordination, search duration and aim with difficulty.~~
- Evaluate defensive cover positions for wounded enemies.

#### Vertical-slice content

- [x] ~~Add an Energy Rifle with a distinct charge/heat mechanic instead of duplicating the Pulse Carbine.~~
- [x] ~~Add a Security Sentry variant distinct from the existing Facility Guard Drone, with a visible weak point and suppressive-fire role.~~
- [x] ~~Add a control-room terminal-defense objective with readable preparation, defense, and completion stages.~~
- [x] ~~Add restartable checkpoints before the defense encounter and extraction sequence.~~
- [x] ~~Add an end-of-mission rank based on completion time, accuracy, secrets, damage taken, and optional objectives.~~

#### Acceptance criteria

- [x] ~~Every damaging hit produces correct material feedback and only one registered damage event.~~
- [x] ~~Enemies can investigate a missed gunshot without knowing the player's exact current position.~~
- [x] ~~At least one enemy can flank while another suppresses without blocking navigation.~~
- [x] ~~Pausing freezes combat, projectiles, particles, slow motion, and looping combat audio.~~
- [x] ~~Restarting a checkpoint restores objectives, enemies, pickups, doors, player inventory, and random state consistently.~~

### 0.12 — Facility campaign and objectives

#### Connected zones

- [x] ~~Expand the facility into Generator and Maintenance, Research Laboratories, Security and Control, and Underground Extraction zones.~~
- [x] ~~Give each zone a unique material palette, lighting behavior, ambient sound, landmark, enemy mix, and combat rhythm.~~
- [x] ~~Add doors, elevators, vents, ramps, and one-way unlocks that form shortcuts back through previously visited areas.~~
- [x] ~~Stream or activate zones in groups so inactive areas do not update enemies, effects, or expensive lights.~~

#### Objective framework

- Generalize objectives into data-defined stages with start, progress, completion, failure, HUD text, and checkpoint hooks.
- Restore three circuit breakers in an order chosen by the player.
- Carry a large fuse that temporarily occupies one weapon slot.
- Defend a terminal while a visible override timer progresses.
- Destroy infected machinery with weak points and escalating enemy responses.
- Escort a maintenance drone whose route can pause, reroute, and recover from combat.
- Offer a safer extraction route and a faster high-risk route with different encounters and ranking effects.

#### Encounter direction

- Define encounters as data: trigger area, spawn groups, pacing rules, reinforcements, completion rule, and rewards.
- Introduce enemies gradually and avoid spawning them directly in the player's view.
- Give every arena cover, retreat space, at least two movement routes, and a recognizable exit.

#### Acceptance criteria

- The campaign can be completed from a new game through extraction without debug commands.
- Every main objective and shortcut survives save/checkpoint restoration.
- Each zone is recognizable from a screenshot without relying on HUD text.
- No required key, fuse, switch, escort target, or enemy can become permanently unreachable.

### 0.13 — Progression and atmosphere

#### Run progression

- Add weapon upgrades that change behavior: alternate fire, charge behavior, pellet pattern, reload style, or heat handling.
- Add limited health, armor, flashlight battery, reload, and movement upgrades.
- Add increasing access-card clearance for optional rooms and shortcuts.
- Present upgrade choices at controlled points and prevent mutually exclusive upgrades from stacking incorrectly.
- Prefer upgrades with visible mechanical consequences over repeated small percentage bonuses.

#### Optional persistent progression

- Unlock weapons, challenge modifiers, lore entries, and starting choices without permanently increasing base damage.
- Version the save format and provide migration or safe reset behavior when data changes.

#### Atmosphere

- Make emergency, room, and machinery lights react to local and global power state.
- Add layered ventilation, electrical, structural, alarm, machinery, and distant-creature ambience.
- Use terminals, room damage, equipment placement, and short logs for environmental storytelling.
- Use darkness as a directed encounter tool while keeping navigation and interactive objects readable.
- Add controlled flicker events that can briefly reveal threats without becoming constant visual noise.
- Build exploration, suspicion, combat, critical-health, and objective-complete music layers with smooth transitions.

#### Acceptance criteria

- Upgrades can be serialized, restored, and reflected correctly in HUD and weapon behavior.
- Power changes have synchronized visual, audio, door, objective, and navigation consequences.
- Music does not restart abruptly when enemies repeatedly enter and leave alert range.
- Critical paths remain readable with the flashlight disabled and minimum supported render resolution.

### 0.14 — Replayability and challenge

- Expand end-of-mission ranking with clear score breakdowns and stored personal bests per difficulty.
- Extend supply randomization to patrol routes and encounter compositions while keeping mandatory progression items fixed.
- Add optional challenge objectives such as no healing, all secrets, accuracy target, or time target.
- Expand New Game+ with remixed encounters and new upgrade combinations.
- Allow user-entered seeds alongside the UTC daily rotation.
- Add a speedrun mode with an in-game timer, split times, deterministic seeds, and pause/loading rules.
- Keep Recruit, Operative, and Nightmare distinct through AI behavior, resources, encounter composition, and checkpoint rules.

#### Acceptance criteria

- Entering the same seed and mode produces the same randomized gameplay content.
- Randomization never blocks keys, switches, doors, objectives, or extraction.
- Scores from incompatible rule sets are stored separately.
- A completed run can immediately restart without stale enemies, audio nodes, lights, timers, or event listeners.

### 1.0 — Architecture and release hardening

- Introduce a small event interface for damage, sound, objective, checkpoint, and score events so systems do not gain direct circular dependencies.
- Add explicit lifecycle methods for each runtime system: create, start, update, pause/resume where needed, and dispose.
- Move encounter, objective, upgrade, and zone content into validated data definitions.
- Add deterministic random-number generation for seeded modes and checkpoint restoration.
- Add automated tests for math, collision, damage, inventory, objective transitions, save migration, and deterministic generation.
- Add a browser smoke test for menu start, pointer lock, pause/resume, checkpoint restart, game over, and victory.
- Define budgets for active enemies, particles, projectiles, dynamic lights, audio voices, draw calls, and frame time.
- Verify desktop Chrome, Firefox, Edge, and Safari at every supported internal resolution.
- Bundle or provide a documented local Three.js option so the final release can run without depending on a live CDN.

### Scope control

The `1.0` plan remains a focused single-player desktop FPS. Multiplayer, a general-purpose level editor, mobile touch controls, user accounts, and backend services are outside this roadmap. New features should enter a milestone only when they strengthen its playable outcome and include acceptance criteria.

## Project structure

```text
facility-blackout/
├── index.html
├── server.py
├── styles.css
├── README.md
├── STORY.md
├── tests/
│   ├── adaptiveQuality.test.mjs
│   ├── ambientOcclusion.test.mjs
│   ├── campaign.test.mjs
│   ├── campaignSave.test.mjs
│   ├── combatDirector.test.mjs
│   ├── daily.test.mjs
│   ├── distress.test.mjs
│   ├── debris.test.mjs
│   ├── fracture.test.mjs
│   ├── enemyCombat.test.mjs
│   ├── enemySimulation.js
│   ├── fieldKit.test.mjs
│   ├── graphicsPresets.test.mjs
│   ├── explosions.test.mjs
│   ├── navigation.test.mjs
│   ├── normalMap.test.mjs
│   ├── occlusion.test.mjs
│   ├── renderStats.test.mjs
│   ├── renderVisibility.js
│   ├── run.test.mjs
│   ├── survival.test.mjs
│   ├── sight.test.mjs
│   ├── textureNoise.test.mjs
│   ├── verticalSlice.test.mjs
│   └── weapons.test.mjs
└── src/
    ├── main.js
    ├── core/
    │   ├── CheckpointManager.js
    │   ├── DeterministicRandom.js
    │   ├── Game.js
    │   ├── GameTime.js
    │   └── InputManager.js
    ├── combat/
    │   ├── blast.js
    │   ├── CombatDirector.js
    │   ├── DamageSystem.js
    │   └── reinforcements.js
    ├── data/
    │   ├── buildInfo.js
    │   ├── campaign.js
    │   ├── collectibles.js
    │   ├── story.js
    │   ├── enemyConfig.js
    │   ├── gameConfig.js
    │   ├── levelDefinition.js
    │   ├── missionConfig.js
    │   ├── playerConfig.js
    │   ├── weaponConfig.js
    │   ├── worldConfig.js
    │   └── zoneConfig.js
    ├── player/
    │   ├── Gait.js
    │   ├── ReserveShield.js
    │   └── Player.js
    ├── weapons/
    │   ├── drawViewWeapon.js
    │   ├── ProjectileManager.js
    │   └── WeaponSystem.js
    ├── enemies/
    │   ├── characters.js
    │   ├── combat.js
    │   ├── Enemy.js
    │   ├── EnemyManager.js
    │   ├── modelParts.js
    │   ├── motion.js
    │   └── navigation.js
    ├── level/
    │   ├── ambientOcclusion.js
    │   ├── BreakerStation.js
    │   ├── ChapterScenery.js
    │   ├── Destruction.js
    │   ├── DetailBatch.js
    │   ├── Door.js
    │   ├── fracture.js
    │   ├── Level.js
    │   ├── normalMap.js
    │   ├── occlusion.js
    │   ├── Pickup.js
    │   ├── RescueSite.js
    │   ├── TextureFactory.js
    │   ├── textureNoise.js
    │   ├── Visibility.js
    │   ├── WallBatches.js
    │   └── ZoneManager.js
    ├── physics/
    │   └── CollisionSystem.js
    ├── audio/
    │   └── AudioManager.js
    ├── effects/
    │   ├── AdaptiveQuality.js
    │   ├── debrisMotion.js
    │   ├── Decals.js
    │   ├── EmissiveBloom.js
    │   ├── ExplosionSystem.js
    │   ├── FresnelRim.js
    │   ├── HalfResolution.js
    │   ├── ImpactSystem.js
    │   ├── Lighting.js
    │   ├── ParticleSystem.js
    │   ├── PostProcessing.js
    │   ├── RenderStats.js
    │   ├── RenderTargets.js
    │   ├── ScreenRays.js
    │   ├── ScreenSpaceAO.js
    │   ├── SmokeAndDebris.js
    │   ├── SubsurfaceScattering.js
    │   ├── TemporalAA.js
    │   ├── VolumetricFog.js
    │   └── Water.js
    ├── objectives/
    │   ├── ChapterMission.js
    │   ├── Distress.js
    │   ├── Survival.js
    │   └── TerminalDefense.js
    ├── progression/
    │   ├── Daily.js
    │   ├── Ending.js
    │   ├── Run.js
    │   ├── FieldKit.js
    │   └── MissionRank.js
    ├── perception/
    │   └── SoundEventSystem.js
    ├── ui/
    │   ├── Briefing.js
    │   ├── FieldConsole.js
    │   ├── EnemyDebug.js
    │   ├── HUD.js
    │   ├── Minimap.js
    │   ├── sight.js
    │   └── Menu.js
    └── shared/
        ├── math.js
        └── spatial.js
```

Run all dependency-free logic tests with Node.js.

```bash
node --test tests/*.test.mjs
```

To run combat scenarios with the game's Three.js modules, open the browser console from the title screen and run the following command. The simulation creates its own actors and checks combat at 20, 30, 60 and 120 FPS.

```js
(await import("./tests/enemySimulation.js")).runEnemySimulation()
```

From the same console, check camera turns, occlusion, reflection visibility, wall hits and crate removal without starting a campaign.

```js
(await import("./tests/renderVisibility.js")).runRenderVisibility()
```

## Known limitations

- Desktop mouse and keyboard are the primary input method; touch controls are not included.
- Procedural low-poly actors use state-driven mesh animation instead of authored sprite sheets or skeletal animation.
- Navigation uses a grid for each chapter.
- Audio is synthesized rather than sampled, keeping the project self-contained.
