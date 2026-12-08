# AGY BRIEF — Amendment to the Transplant Integration Round: the Gunman

This amends `design/agy-brief-transplant-integration.md`. That brief excluded the mob gunman because he did not exist yet. He exists now. Everything else in the original brief stands unchanged.

## Supply — exact paths

`transplant/studio-gunman/foundry/` (extracted Dec 7, 2026 from the Studio project "Street Enforcer — Character Foundry"):

- `character.ts` — `createMobGunman()` returns the rig (root, smg, update, dispose); includes the sculpted hard-male head geometry.
- `smg.ts` — `createCompactSMG()` with grip/forend/stock/muzzle anchors.
- `sculpt.ts`, `materials.ts`, `textures.ts` — the helpers and material set the character is built from.
- `FoundryViewport.tsx` — the original inspection scene (reference only; do not install into the game).

## Install

- Destination: the Grid City shooter enemy. The gunman replaces the current placeholder city shooter figure.
- Install the character AS SUPPLIED — same rule as the rest of the round: install, don't invent. Do not remodel him, do not re-proportion him, do not swap his SMG.
- Wire his idle/update into the enemy's existing behavior (patrol, engage, fire) without changing that behavior's tuning.

## Proof

- Build green (tsc + vite), pushed.
- Stills from the real build: gunman in the city at patrol distance and at combat distance, SMG in the two-handed grip.
- Report: installed as supplied / blocked with the exact reason.
