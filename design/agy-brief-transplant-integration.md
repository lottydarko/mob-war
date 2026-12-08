# AGY BRIEF — Transplant Integration Round

## Law of this round

INSTALL, DO NOT INVENT. Every asset for this round is already in this repo under `transplant/`, compiled from the lab repos of record. Where a supplied piece exists, it replaces the placeholder. Do not redesign, remodel, or approximate any supplied piece. If a supplied file cannot be wired as-is, STOP that item, report the exact blocker, and continue with the rest.

## Supply — exact paths and destinations

1. **Maze zombie** — `transplant/character-lab/models/zombie.glb` with animations in `transplant/character-lab/animations/` (idle, walk, run, attack, biting, crawl, death; see `animations_manifest.json`).
   - Destination: the Maze campaign zombie enemy. Replaces the current placeholder mannequin entirely.
   - Wire the supplied animations to the existing zombie states (idle/patrol, chase, attack, death, crawl where the maze uses it).

2. **Player hands / weapon view standard** — `transplant/island-hands-weapons/fpsWeaponView.ts`, `sharedWeapon.ts`, `kitWeapons.ts`, `enemyWeapons.ts` (from full-island-engine @ 960e062).
   - Destination: the first-person rig in both game modes. The dark-leather gloved hands standard of the source replaces the current smooth gray tube arms/sleeves.
   - Preserve all existing Mob War behavior fixed in Fix Rounds 1–2 (notably: hands, sleeves, and held weapon NEVER despawn during the stomp; weapon hiding only for true hand executions).

3. **Weapon-lab systems (reference implementations)** — `transplant/weapon-lab/sim/` (`humanCharacter.ts`, `sharedWeapon.ts`, `fpsWeaponView.ts`, `zombieSystem.ts`, `pedestrianSystem.ts`, `crimeDirector.ts`, `worldEventBus.ts`).
   - Use as the reference where Mob War's own systems duplicate the same job with weaker results. Do not bulk-replace working Mob War systems; where the reference is clearly the same system in better form, adopt it and say which files changed.

4. **Cockpit finish** — references in `vehicles/` (10 = evolution target, 15–18 = closeups: dials, hand knob, gear pull, floor seam).
   - Destination: the ПАРИТЕЛЬ-9 cockpit built in Fix Round 1. Layout does not change. This is a materials/finish pass toward the reference closeups only.

## NOT in this round

- **The mob gunman (Grid City shooter enemy).** The character does not exist yet; it is being built in Google AI Studio and will arrive as a separate commit under `transplant/`. Do NOT model, approximate, or placeholder-substitute a gunman in this round. Leave the current city shooter enemies exactly as they are.
- **Shadow walker.** Arrives later via the same Studio → character-lab route.
- No gameplay, balance, level, or loadout changes. The Dec 3 loadout law and all standing game law are untouched.

## Proof required

- Build green (tsc + vite) and pushed.
- Stills from the real build: (a) maze zombie in idle and in attack, (b) first-person hands holding the BURIA and the VOSTOK showing the gloved standard, (c) cockpit close frame against the dial reference.
- A per-item report: installed as supplied / adopted / blocked with the exact reason.
