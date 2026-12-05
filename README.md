# MOB WAR — maze campaign + grid city endless war

One build, two fronts, one loadout. Lotty's design, Dec 4, 2026.

## Front 1 — THE MAZE (single-player campaign)

A dark maze, run on the new loadout and the gore system.

- **One-way maze**: a single forced serpentine path, no branches — with **hordes** on it.
- **One level at a time**: a floor must be run to descend. No skipping.
- **Find the elevator**: the elevator is in the **last room** of every floor — reaching it is the floor's objective.
- **Gates**: gates on the path stay locked until every enemy at that gate is dead.
- **Width rhythm**: the path widens into open gunfight rooms (shooters holding space, zombies flooding it), then tightens back to grab-range corridors built for wall-running.
- **Seamless elevator**: the ride down is a real animation that plays while the next level loads — doors close, descent, the bell, doors open. No loading screen, ever.
- **Immediate respawn**: same law as the mob war — death is a blink, back in at once on your press. No timer, no death screen.
- **Loadout**: start with an automatic — the **PP-41 "BURIA"** SMG. The **KS-23 "VOSTOK"** is an early find in the maze. Sword + pistol is the secondary stance; the gore system is the star: grab executions (head bash is the default finisher), the repeatable face stomp (20 cap), corpse throws, dismemberment, blood that follows velocity.
- **Enemies**: zombies everywhere; shadow walkers in the pitch-black zones.

## Front 2 — THE GRID CITY (endless mob war)

Same loadout as the maze — the new one: one primary long gun, sword + pistol stance, money-gated guns, cigarette heal. One kit across both games.

The round desert casino city — grid streets, the Tower at the center — as an endless war. The town is LIT: casino neon everywhere, a place that glows — gone to seed: ABANDONED WAREHOUSES all over the grid and TRASHED ALLEYS between the blocks, and the alleys are fight lanes, not decoration.

- **Enemy vehicles**: hostile cars patrol the grid (imported vehicle family, below) — black with red glow, staging ambushes at intersections.
- **In the vehicle**: gun chases through the grid — your car's side guns (LB/RB) against theirs, nerve-endurance driving.
- **Out of the vehicle**: park it and fight on foot — the war doesn't pause when you step out; enemy cars keep arriving and their crews pile out.
- **Teammates**: you don't fight alone — AI teammates war beside you, in the car and on foot.
- **Territory objectives**: the grid is divided into territories. The objective ladder: NEUTRALIZE a territory (clear its enemies and vehicles), then TAKE IT OVER — one by one, block by block, until the city is yours. Each fallen territory raises the pressure on the next.
- **Endless**: the mob war escalates until you fall. Score is survival.
- **Immediate respawn**: death is a blink — you are back in the fight at once, no timer, no death screen. The war never waits for you.
- **Enterable buildings**: the city's buildings are real interiors, not facades — you go inside them and the war follows you in.
- **Towers & warehouses**: the grid's territories anchor on landmarks — TOWERS (vertical strongholds, fought floor by floor) and WAREHOUSES (big indoor gunfight halls, the wide-room fight at city scale). Taking a territory means taking its landmark.
- **Cover**: the grid is dressed for fighting — ABANDONED CARS (the imported vehicle family, wrecked and dark — including BLOWN-UP hulks, burned and torn open by the war), DUMPSTERS, and street clutter everywhere, placed as real cover to hide and fight behind, on foot and as choke points for car fights.

## Controls note

On foot: **Y = enter vehicle** — your car, the team vehicle, any rideable car.

## The team vehicle

The mob war adds a TEAM VEHICLE to the family: a crew carrier you ride WITH your teammates instead of rolling solo — one drives, the team rides and fights from it. Solo car for lone runs; team vehicle when the mob rolls together.

## Imported vehicles

The enemy fleet and the player's car come from the vehicle-lab project (ПАРИТЕЛЬ-9): the Soviet hover sedan body + Soviet steel cockpit are the base family; enemy cars are variations of the player's own — black, with red enemy-only glow. Full spec: `vehicles/VEHICLE-SPEC-imported.md` (the compiled vehicle-sim prompt, Amendments 1–22, including the third-person option). Reference images: `vehicles/01-soviet-sedan-body.webp`, `vehicles/02-cockpit-soviet-steel.webp`.

## Sketches

- `sketches/maze-campaign-layout-1.png` — first maze (branching draft, superseded)
- `sketches/maze-campaign-layout-2-oneway-two-floors.png` — the one-way, two-floor maze topography
- `sketches/maze-scene-1-corridor.png` — tight corridor, BURIA up
- `sketches/maze-scene-2-wide-gunfight.png` — the wide room: shooters + horde
- `sketches/maze-scene-3-locked-gate.png` — a gate and its pack
- `sketches/maze-scene-4-elevator.png` — the last room's ride down
- `sketches/city-grid-mobwar-map.png` — grid city topography with enemy patrol routes
- `sketches/city-mobwar-incar-chase.png` — in-vehicle gun chase

## Build note

Mechanics are built as separate modules and combined February 2027 on the Lenovo LOQ (Pell #1), per the standing build method. The full design law lives in `~/workspace/time-travel-fps/weapon-loadout-law-2026-12-03.md`.
