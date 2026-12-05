# AGY FIX BRIEF — MOB WAR, Fix Round 1

Owner verdict on build 1 (d42330b): the cockpit looks nothing like the final product of the vehicle simulator. Fix round, in priority order. Everything not listed here stays as built.

## Fix 1 — THE VEHICLE IS THE ПАРИТЕЛЬ-9 CAR (priority one)

The mob-war car was approximated from scratch. That is the failure. The vehicle in this game is the vehicle simulator's finished car — same body, same cockpit — imported, not imitated.

Binding references, now in `vehicles/`:
- `10-cockpit-evolution-target.webp` — THE cockpit target frame: a wraparound machine, controls top, bottom, and sides, no empty surfaces, solid steel floor with the glowing antigravity seam, gloved hand mid-fiddle. The in-car view must read as this image.
- `15-evo-closeup-dials.webp` — the gauge band: all gauge rings in ONE tight continuous band at the very top of the dash.
- `16-evo-closeup-hand-knob.webp` / `17-evo-closeup-gear-pull.webp` — the Hands Engine standard: dark leather gloves, grain and stitching, hands that work the controls; the pull handle works the gear.
- `18-evo-closeup-floor-seam.webp` — the floor: solid steel, the soft glowing seam pulsing down its center.
- `01-soviet-sedan-body.webp` / `02-cockpit-soviet-steel.webp` — body and base cockpit identity.
- `vehicles/VEHICLE-SPEC-imported.md` — the full compiled vehicle spec (Amendments 1–22): cabin atmosphere, glass law, pad law, sound law. It governs every vehicle detail the images don't settle.

Non-negotiables carried from that spec: gloved hands ON the wheel at nine and three whenever driving; hands leave the wheel to work the control an event calls for; the dash IS the HUD; windshield reads as glass (reflections, glare band, breath fog at idle); steam vents outside; third-person option on View/C; side guns LB/RB.

Proof required: a cockpit still, same angle as `10-cockpit-evolution-target.webp`, close enough that the two can be compared side by side — plus the hover-chase still re-shot with the rebuilt car.

## Fix 2 — FACE STOMP: BOOT ON FACE

Build 1's stomp still shows no boot and no face. The law is unchanged and absolute: at the impact frame, the player's boot is visibly planted on the downed victim's face, legs in frame, blood at the boot. One press = one stomp, player-paced, 20 cap. Re-shoot proof_02 until the frame proves it.

## Fix 3 — CHARACTERS (noted, not blocking this round)

Build 1's enemies are smooth mannequins. They stay as placeholders ONLY until the project's generated character models land — do not present them as final in any report. No work this round beyond keeping the rigs swappable (same bones, same hitboxes) so the real models drop in without re-rigging.

## Verification

tsc clean, production build green, and the new stills committed with the push. Report must state plainly which fixes are proven by a still and which are not.
