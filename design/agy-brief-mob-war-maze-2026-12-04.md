# AGY BRIEF — MOB WAR: Maze Campaign Module (Build 1)

Repo: github.com/lottydarko/mob-war (founding pack on main: README + sketches + imported vehicle spec).
This brief builds ONE module: the maze campaign. The grid city mob war is a later build in the same repo — do not build it here.

## What this is

A first-person single-player campaign level: a dark, one-way maze run on the new loadout and the gore system. Standalone module; it combines with the other modules in February 2027.

## The maze — hard rules

1. **One-way**: a single forced serpentine path per floor. No branches, no alternate routes, no backtracking shortcuts.
2. **One level at a time**: floors are run in order; the only way down is the elevator.
3. **Find the elevator**: the elevator sits in the LAST ROOM of each floor. Reaching it is the floor's objective.
4. **Gates**: gates cut the path and stay LOCKED until every enemy at that gate is dead. Clearing the pack opens the gate. No enemy may be skippable past a gate.
5. **Width rhythm**: the path alternates — tight corridors (wall-run width, grab range) opening into wide gunfight rooms, then tightening again. Wide rooms: enemy SHOOTERS hold positions while ZOMBIES flood in.
6. **Hordes**: zombie waves trigger along the forced path, densest at gates and wide rooms.
7. **Darkness**: the maze is dark. The player's weapon light and muzzle flashes are the primary light. Designated pitch-black zones hold SHADOW WALKERS (pure black, red glowing eyes, red blood — a separate class from zombies; do not merge the two).
8. **Seamless elevator**: entering the elevator plays a real ride animation (doors close, descent feel, passing light strips, the elevator bell) WHILE the next floor loads behind it. No loading screen, no fade to black, ever. The ride lasts exactly as long as the load needs, minimum 4 seconds.

## The loadout (exact)

- **Start**: PP-41 "BURIA" automatic SMG (primary).
- **Find**: the KS-23 "VOSTOK" heavy pump shotgun waits in a chamber on the first floor's path — picking it up is a scripted beat, not a shop.
- **Secondary stance**: sword + pistol. Sword is always out in this stance; hold LT = pistol drawn, RT fires, release re-holsters; a sword swing instantly exits pistol aim.
- **Money gates later guns** — not in this module beyond the VOSTOK find. No upgrade system in this module.

## The gore system (must be visible in play)

- Grab executions: LB grabs; hold = grip. Flick RS during the window picks the finisher — down/none = HEAD BASH (the default), left = punch flurry, right = knife, up = choke. Pressing melee again during a hold = full-power THROW of the grabbed enemy.
- **Face stomp**: RS click on a DOWNED enemy = one hard stomp, shoe visibly rising and planting on the face, animated — the boot must be in frame on the face at impact. One press = one stomp, player-paced, repeatable, hard cap 20 stomps per victim. Legs stay VISIBLE during stomps.
- Corpse throw: tap melee near a fresh corpse to pick it up and throw it.
- Bullets make zombies FLY and die; blood follows the body's velocity; dismemberment at joints under high-velocity/lethal hits.

## Movement

- Wall running on the corridor walls: the gun and hands tilt WITH the camera during a wall run; chain runs corner to corner; dropping off a wall above an enemy flows into the air stomp (head stomp at ≤0.78m drop, else into a grab bash).
- The seven modes are canon: driving/flying, climbing, shooting, jumping, gore, wall running, sword play. This module uses: shooting, jumping, gore, wall running, sword play.

## Performance law

The reference machine is a Chromebook. Density over sprawl. If a feature costs the frame rate, the feature goes.

## Deliverables

1. The playable maze module in this repo: floor 1 complete (path, gates, hordes, wide rooms, VOSTOK chamber, last-room elevator), floor 2 loading seamlessly behind the elevator ride (a second, darker floor may reuse the generator with a new seed).
2. `tsc` clean; production build passes.
3. Proof: scripted stills at (a) a gate fight, (b) the face stomp impact frame — boot on face, (c) inside the elevator mid-ride, (d) a wide-room gunfight.

## Do not touch

- Sword combat code feel: swing timing and the earned bullet-block stay exactly as designed — plumbing around it only.
- No standing punch combo. Punches exist only inside the grab flurry and after takedowns.
- No MakeHuman bodies anywhere. Enemies are the project's own generated characters.
- No loading screens. No HUD markers or hints guiding the player — the maze teaches by punishment.
