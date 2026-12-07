# AGY FIX BRIEF — MOB WAR, Fix Round 2

Owner verdict on Fix Round 1 (a9a2fbe): cockpit layout and the stomp itself landed. One defect, named by the owner from proof_02: during the face stomp, the player's hands and sleeves disappear completely. Everything not listed here stays as built.

## Fix 1 — HANDS AND SLEEVES NEVER DESPAWN (priority one, the whole round)

The mechanism is in `src/shared/firstPersonRig.ts`: `hideGunForExec` goes true whenever `stompProgress01 > 0.01`, and every gun rig root is set `visible = false`. The hands and sleeves ride on those rigs, so the stomp hides the player's arms along with the gun. The legs rig survives because it is a separate root — that is why proof_02 shows a boot and no arms.

The law, absolute: **the first-person rig — hands, sleeves, and the held weapon — stays visible in every frame of the stomp, start to finish.** The stomp is a leg move. The upper body does not unload.

Concretely:
- During stomp progress, do NOT hide any gun/sword/pistol rig. The weapon stays in the player's hands for the whole move.
- The weapon and arms may dip and lean naturally with the body's weight shift into the stomp (a small downward/forward settle is right) — but they never leave the frame and never toggle visibility.
- Audit the same visibility logic across every other mode that touches rig visibility (executions, air stomp dive, vehicle enter/exit): the rule everywhere is that sleeves and hands are never invisible while the player is on foot. Execution hand poses already pose the arms — those stay; what is banned is any frame where the arms simply do not exist.

Proof required: proof_02 re-shot at TWO frames — mid-swing (boot raised) and impact (boot on face) — with hands, sleeves, and the held gun visibly in frame in both. The round is not proven without both frames.

## Fix 2 — NOT THIS ROUND

Cockpit finish (materials/texture richness vs the evolution target) and character models stay parked exactly as Fix Round 1 left them. Do not spend this round on them.

## Verification

tsc clean, production build green, new proof_02 frames committed with the push. Report states plainly whether both stomp frames show the full rig.
