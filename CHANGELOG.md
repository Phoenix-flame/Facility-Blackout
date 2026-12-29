# Changelog

## Unreleased

- Added campaign routes in The Drowned Line and Dead Air, six optional responder rescues, persistent consequences and four endings.
- Weapon and supply locations now shuffle within each sector and persist across retries.
- Added Special Operations with New Game+, escalating Survival waves and a daily UTC mission with two rotating modifiers.

- Added optional adaptive quality targeting 60 FPS and a performance panel with frame timing, resolution, draw calls and triangles.
- Batched wall and scenery geometry and culled hidden models, debris, particles and effects. Distant enemies use simpler geometry. Off-screen simulation and hit detection remain active.
- Cached shadow maps and planar reflections, limited active lamps, shared a half-resolution pass for fog, reflections and ambient occlusion, and reduced temporal AA samples.
- Reused render targets across chapters and stopped redrawing unchanged pause screens.

- Added independently switchable screen-space floor reflections, directional contact shadows and temporal anti-aliasing. Existing graphics presets keep their quality tier.
- Enemy hits leave directional blood or oil spray. Smoke drifts after explosions, and fragments bounce and settle.
- Shots and explosions tear apart grilles and splinter crates. Checkpoints preserve broken grille segments and debris.

- Added a combat director that staggers attacks across the campaign and adjusts reinforcement timing in the control room and Dead Air. The HUD warns you two seconds before reinforcements arrive.
- Added live director mode and pressure to the debug panel.

- Expanded the minimap with enemy facing, sight areas and a live spotted count. Press `M` to toggle the map or disable sight shading in Settings.
- Added optional enemy debug visuals on `B`, including AI state, health, routes, last known targets and melee attack arcs.

- Added dodgeable melee attacks, coordinated crawler flanks, drone strafing and retreat, and sentry bursts that stop when sight is lost.
- Enemies now share sightings and search the last known position. Difficulty affects squad communication and search time.
- Crates block enemy sight and absorb projectiles until they break. Groups steer around props and spread out in close combat.

- Animated crawler and mutant legs with bending joints and distance-based strides. Added melee windups, banking drones, rolling sentry treads, independent gun tracking and recoil, directional hit reactions and individual defeat animations.
- Synchronized first-person movement, footstep sounds and water ripples with ground travel. Added idle breathing and a lowered sprint stance under Camera Bob.

- Added Operation Roll Call with six linked briefings, route maps, radio text and a rescue epilogue. The Last Ward and Dead Air add oxygen deliveries and a defendable transmitter.
- Added three skill branches, six suit modules, twelve readable crew tapes, a persistent archive and an extended ending.
- Added a browser campaign save, checkpoint continuation and a manual save option in the pause menu.

- Added weathered materials, environmental props, reactive weapon lighting, surface marks, volumetric light shafts, screen-space ambient occlusion, parallax and chapter color grading.
- Added moving wakes, shot splashes, gusts and optional rooftop lightning.
- Made room lights and crates breakable. Checkpoints track fixture state and crate damage.
- Added four graphics presets and individual effect controls. Resolution and lightning flashes remain independent of quality.

## 0.13.1 — Light and motion

- Redrew the industrial panels, vents, crates and pickups. Added floor shading, lamp beams, airborne dust and soft shadows beneath moving objects.
- Added an optional shadow pass for the flashlight and rooftop sun. Fresh settings default to 640×360. The preview server now uses port 8131.
- Animated the generator blades and breaker levers, rippling pump water, note-responsive chimes and rain splashes. Fixed gaps in the rooftop skyline.
- Gave crawlers alternating leg movement, drones spinning rotors and heavy enemies a walking cycle. Visual motion follows game time.

## 0.13.0 — After the Blackout

- Connected R-07 to three new chapters and added standalone Chapter Select with map previews.
- Added The Drowned Line, with flowing water and two valves that change traversal speed.
- Added Echo Vault, with a variable three-note sequence, replayable tones, visible letters, and coloured resonators.
- Added Stormbreak, with rooftop rain, a procedural skyline, and a timed core delivery with retries.
- Added entry and lift checkpoints, equipment carryover, chapter bonuses, campaign totals, and chapter-specific maps.
- Added campaign regression tests and updated the development server to port 8130.

## 0.12.2 — Auxiliary grid

- Added three optional breaker cabinets, sector lighting restoration, and bankable five-second suit shields. Circuit and suit state travel with checkpoints.
- Redrew all four first-person weapons with faceted housings, sights, grips, and individual recoil.
- Added illuminated cabinet status displays, light pools, a shield visor effect, and breaker markers on the minimap.
- Added stereo positioning and distance falloff for nearby world sounds, layered switching and shield cues, and powered-sector harmonics.

## 0.12.1 — Restored procedural wall textures

- Restored generated texture maps that were accidentally replaced by flat materials during the connected-zone refactor.
- Added industrial hazard-panel textures to Generator and Maintenance.
- Added clean clinical panel textures to Research Laboratories.
- Added horizontal armored plating and warning indicators to Security and Control.
- Added guide-line and runway panel textures to Underground Extraction.
- Restored repeated floor, ceiling, and door detail while preserving each zone's palette, lighting, landmarks, and streaming behavior.
- Added the `0.12.1 WALL-TEXTURES` build marker and no-cache port `8121`.

## 0.12.0 — Connected facility zones

- Formalized Generator and Maintenance, Research Laboratories, Security and Control, and Underground Extraction as four connected runtime zones.
- Added a unique palette, fog color, light behavior, synthesized ambience, landmark, enemy mix, and encounter rhythm for every zone.
- Added a low maintenance vent from the laboratories back to the generator sector and a one-way security return hatch to the laboratories.
- Preserved the powered extraction elevator and raised extraction ramps as the final traversal sequence.
- Added zone-colored minimap regions, an active-zone HUD label, and transition notifications.
- Added grouped static geometry: the current and adjacent zones remain visible, while distant zones are hidden.
- Limited enemy AI, pickups, particles, projectiles, point lights, landmark animation, and sound perception to the active zone.
- Added topology tests for complete non-overlapping zone coverage, bidirectional connections, zone metadata, shortcuts, elevator, and ramps.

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
