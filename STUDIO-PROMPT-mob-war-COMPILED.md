# MOB WAR — Comprehensive Build Prompt

Build me a first-person shooter game called MOB WAR. It is really two games living in one world, sharing one hero, one loadout, and one gore system.

## GAME ONE — THE MAZE (single-player campaign)

I am dropped into a dark maze with an automatic in my hands and no map. The maze is ONE WAY: a single forced path that snakes through each floor — no branches, no choices, no shortcuts. I can only go one level at a time. Somewhere on every floor is an elevator, and the elevator is always in the LAST ROOM of the floor — I have to fight the whole floor to reach it.

The path is cut by GATES. A gate stays locked until every enemy standing at that gate is dead. Kill the pack, the gate opens. Nobody walks through a live gate.

The maze breathes: tight corridors where the walls are close enough to run on, then it suddenly WIDENS into open rooms built for gunfights — enemy shooters holding the far side while zombies flood in around me — then tightens again. Hordes hit along the path, worst at the gates and the wide rooms. Some stretches are pitch black, and in the black live shadow walkers: pure black things with red glowing eyes that crawl wrong. Zombies everywhere else.

When I reach the last room and step into the elevator, the doors close and I RIDE: the car descends, light strips pass the door seams, the bell dings — and while I ride, the next floor is loading. The doors open on the new floor. There is never a loading screen.

My gun at the start is the PP-41 "BURIA", a Soviet automatic SMG. Deeper in the first floor, in its own chamber, waits the KS-23 "VOSTOK" — a huge Russian pump shotgun that launches what it hits. Picking it up is a moment.

## GAME TWO — THE MOB WAR (endless city war)

The second game is a round casino city in the desert: a strict GRID of streets inside a ring, one tower at the center, casino neon everywhere — a lit town gone to seed. Abandoned warehouses all over the grid. Trashed alleys between the blocks, and the alleys are fight lanes. Every building is ENTERABLE — real interiors, no facades. Towers are vertical strongholds fought floor by floor; warehouses are big indoor gun halls.

Enemy vehicles patrol the grid — black hover cars with red glowing trim — staging ambushes at intersections. The war runs IN the vehicle and OUT of it. In my car: gun chases through the grid, my side guns against theirs. On foot: the war doesn't pause — enemy cars keep arriving and their crews pile out.

I don't fight alone. My TEAMMATES war beside me, in the car and on foot. There's a TEAM VEHICLE — a crew carrier: one of us drives, the rest ride and fight from it. On foot I press Y to enter a vehicle.

The city is cut into TERRITORIES. The objective: NEUTRALIZE a territory — clear its enemies and its vehicles — then TAKE IT OVER. One by one, block by block, until the city is mine. Every territory I take makes the next one hotter. The war is endless and escalates until I fall.

The streets are dressed for fighting: ABANDONED CARS — some BLOWN UP, burned hulks torn open — DUMPSTERS, and trash everywhere, all of it real cover to hide and fight behind.

## SHARED LAWS (both games)

- **The loadout** (the new one, same in both games): ONE primary long gun. A secondary stance: SWORD + PISTOL — the sword is always out in that stance; hold LT to draw the pistol, RT fires, release re-holsters; a sword swing instantly exits pistol aim. The sword blocks bullets, but only when I swing with timing — the block is earned, never a passive shield. Later guns are bought with money earned in the run; pistols are the lower tier, automatics the top. A cigarette is the heal (RB).
- **The gore system**: I grab enemies (LB) and finish them — flick the stick to choose: the HEAD BASH is the default finisher, flurry, knife, choke. Pressing melee again during a hold THROWS the grabbed enemy. Corpses can be picked up and thrown. On a DOWNED enemy, RS click is the FACE STOMP: my boot rises and plants on his face, fully animated, boot in frame on the face at impact — one press, one stomp, my pace, up to 20 stomps. Bullets make zombies FLY and die. Blood follows the body's velocity. Limbs come off at the joints under heavy hits.
- **Movement**: wall running — my gun and hands tilt WITH the camera on the wall; chain runs corner to corner; drop off a wall onto an enemy for the air stomp. The seven modes are the game's spine: driving/flying, climbing, shooting, jumping, gore, wall running, sword play.
- **Death**: IMMEDIATE RESPAWN, and it only exists MANUALLY — I press, I'm back, instantly. No timer, no death screen, in both games.
- **The vehicles** are one Soviet hover family: boxy steel sedan, riveted Soviet-steel cockpit with analog gauges, Cyrillic LED readouts, gloved hands on the wheel. Enemy cars are variations of my own car — black, with red enemy-only glow. One gun on each side of the car: LB fires the left gun, RB fires the right. Driving is fun first: smooth float, gentle bob, forgiving — skill is nerve at speed. A third-person camera for the car exists as an OPTION (View button); first person is the default.
- **Performance**: density over sprawl. The reference machine is a Chromebook. If a feature costs the frame rate, the feature goes.

## Builder's Notes (machine precision — follow exactly)

- Project: MOB WAR. Two modules in one project: `maze` (campaign) and `city` (endless mob war). Shared systems live in `shared/` (loadout, gore, movement, respawn) and are imported by both modules — never duplicated.
- Maze generation: each floor is a one-way serpentine path on a grid; gates are hard locks bound to an enemy group ID — a gate opens only when its group is at zero living members. Wide rooms are path nodes with expanded width; shooter and zombie spawns are separate pools mixed per room type.
- Elevator: an animated ride sequence (doors, descent, light strips, bell at 988 Hz sine) that gates floor streaming — the next floor must finish loading during the ride; minimum ride time 4s; the doors open only when the load completes. No loading UI anywhere in the game.
- Respawn: on death, wait for the player's respawn input; on input, respawn instantly at the current floor's last gate (maze) or nearest held territory (city). No timers.
- Gore: implement the grab/finisher/stomp system as specced; the face stomp requires the boot mesh in camera frame at the impact frame, legs visible during all stomps (never hide legs in stomps); stomp counter per victim, hard cap 20.
- City: grid streets inside a circular boundary; territories are block groups with a landmark anchor (tower or warehouse); a territory flips only when its enemy + vehicle count reaches zero; escalation scales spawn pressure per territory held. Buildings need simple real interiors (rooms, stairs) — enterable through doors with no loading seam.
- Vehicles: one base hover-car model family with per-faction material variants (player: Soviet steel; enemy: black + red emissive trim). Team vehicle = stretched variant with crew positions and firing arcs for riders. Y on foot = enter nearest rideable vehicle.
- Enemies: zombies (skinny, misshapen), shooters (gun-armed humans), shadow walkers (pitch-black material, red emissive eyes, spider-crawl locomotion in motion only, red blood, death reverts to human form then splatters). Characters are this project's own generated models — no MakeHuman anywhere.
- No standing punch combo: hand-to-hand is grab, throw, kick, takedown only; punches exist only inside the grab flurry and after a takedown.
- Sword code feel is frozen: swing-timed bullet block, earned, never passive. Do not rebalance it.
- Verify with a production build and scripted stills: a gate fight, the face stomp impact frame, the elevator mid-ride, a wide-room gunfight, a city territory takeover, the team vehicle loaded with crew.

---

# IMPORTS AND ASSETS (part of this prompt — not optional)

This project does not invent its parts. Use these exact imports and these exact assets:

STACK (the same seven already proven in the island engine — install, do not substitute):
- three 0.187 + vite
- @dimforge/rapier3d-compat (physics)
- postprocessing (bloom / effects pass)
- meshoptimizer (model optimization)
- Playwright is for proof stills only, never shipped in the game.

CODE TO REUSE, NOT REINVENT:
- The gore and execution system follows the island engine's existing implementation: the grab, the finisher selection, the air stomp, the corpse throw — same structure, same numbers (grab reach 2.2m, pick window 0.9s, head bash as the default finisher). If a file from that engine is attached to this project, it outranks your own rewrite.
- The sword is the КЛИНОК sword import — swing timing and the earned bullet block are frozen. Import it; do not rebalance it.
- The vehicles follow vehicles/VEHICLE-SPEC-imported.md in the mob-war repo (the compiled vehicle spec, Amendments 1–22) and the two attached reference images: the first is the car's body, the second is its cockpit interior. Match them. Enemy cars are material variants of the same model — black, red emissive trim — never a different car.

ASSETS:
- Characters are this project's own generated models. No MakeHuman, no stock bodies, no placeholder boxes for enemies — real models, shaded, lit.
- The elevator bell is a 988 Hz sine, the same one the warehouse elevator uses.
- Music and audio come from the project's own pools only — no stock libraries.

If an asset named here is not attached to this project yet, build the system to its interface and flag the missing asset in your reply — do not silently substitute an approximation.
