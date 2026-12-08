# Mob War — Transplant Manifest

Lotty's ruling (Dec 7, 2026): Mob War is an ASSEMBLY job, not a rebuild. Every mechanic and engine already exists in the lab system, built and tuned separately. Agy's original Mob War build reinvented them as placeholders. The integration round transplants the proven pieces in.

## Staged now (in this folder)

- `character-lab/models/zombie.glb` — the character-lab zombie model (4.3 MB), from `~/workspace/character-lab-repo/public/models/`
- `character-lab/animations/` — full zombie animation set from the same lab: idle, walk, run, attack, biting, crawl, death (FBX) + `animations_manifest.json`

## Source map — what moves into Mob War, from where

| Piece | Source of record | Form | Notes |
|---|---|---|---|
| Zombie model + animations | character-lab repo (`public/models`, `public/animations`) | GLB + FBX | STAGED above |
| Mob shooter character | Studio build (running Dec 7) → character lab | Studio output | Lotty's priority #1 enemy — the maze zombie is "barely important" (his words); the Grid City gunman is the real cast need |
| Player hands / gloves | Island engine `src/sim/fpsWeaponView.ts` + Hands Engine work (КЛИНОК Amdt 3 lineage) | Code + rig | Dark-leather gloved standard; replaces the gray tube arms |
| Weapons | weapon-lab pack `src/sim/` (`sharedWeapon.ts`, `fpsWeaponView.ts`, `humanCharacter.ts`) + island `kitWeapons.ts` / `enemyWeapons.ts` | Code | One shared weapon system across the family |
| The car (ПАРИТЕЛЬ-9) | vehicle-lab pack — compiled Studio prompt + `mob-war-pack/vehicles/` reference frames (01, 02, 10 target, 15–18 closeups) | Refs + spec | Cockpit layout already rebuilt to refs in Fix Round 1; finish/materials pass still owed |
| City dressing | island `cityBuilder.ts` lineage + signage work | Code + assets | Grid City is bare geometry today |

## Rules

- Transplant, don't imitate: where a proven piece exists, it moves; Agy integrates, he does not redesign.
- Priority order (Lotty, Dec 7): mob shooter → hands → shadow walker → zombie.
- Proofs judged on stills from the real build, as always.
