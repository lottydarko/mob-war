# Amendment — Imports & Assets (paste after the comprehensive prompt)

```
AMENDMENT — IMPORTS AND ASSETS. This project does not invent its parts. Use these exact imports and these exact assets:

STACK (the same seven already proven in the island engine — install, do not substitute):
- three 0.187 + vite
- @dimforge/rapier3d-compat (physics)
- postprocessing (bloom / effects pass)
- meshoptimizer (model optimization)
- Playwright is for proof stills only, never shipped in the game.

CODE TO REUSE, NOT REINVENT (attached / in the mob-war repo):
- The gore and execution system follows the island engine's existing implementation: the grab, the finisher selection, the air stomp, the corpse throw — same structure, same numbers (grab reach 2.2m, pick window 0.9s, head bash as the default finisher). If a file from that engine is attached to this project, it outranks your own rewrite.
- The sword is the КЛИНОК sword import — swing timing and the earned bullet block are frozen. Import it; do not rebalance it.
- The vehicles follow vehicles/VEHICLE-SPEC-imported.md in the mob-war repo (the compiled vehicle spec, Amendments 1–22) and the two attached reference images: the first is the car's body, the second is its cockpit interior. Match them. Enemy cars are material variants of the same model — black, red emissive trim — never a different car.

ASSETS:
- Characters are this project's own generated models. No MakeHuman, no stock bodies, no placeholder boxes for enemies — real models, shaded, lit.
- The elevator bell is a 988 Hz sine, the same one the warehouse elevator uses.
- Music and audio come from the project's own pools only — no stock libraries.

If an asset named here is not attached to this project yet, build the system to its interface and flag the missing asset in your reply — do not silently substitute an approximation.
```
