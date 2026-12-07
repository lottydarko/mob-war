import * as THREE from 'three';
import { mobAudio } from './shared/audio';
import { CharacterManager } from './shared/characters';
import { createPlayerViewmodel } from './shared/firstPersonRig';
import { GoreExecutionController, GoreFxSystem, type ExecutionCallbacks } from './shared/gore';
import { FirstPersonMovementController } from './shared/movement';
import { CollisionWorld } from './shared/physics';
import { ensureMeshoptReady, MobWarPostProcessor } from './shared/postProcess';
import { ImmediateRespawnSystem } from './shared/respawn';
import type { ExecutionVictimView, GameMode, PlayerInputState, PrimaryGunId } from './shared/types';
import { WEAPON_SPECS } from './shared/weapons';
import { MazeLevelManager } from './maze/mazeLevel';
import { CityDirector } from './city/cityDirector';
import { VehicleManager } from './city/vehiclePhysics';

declare global {
  interface Window {
    __MOB_WAR_PROOF__?: {
      setupScene: (name:
        | 'maze_gate_fight'
        | 'maze_face_stomp'
        | 'maze_face_stomp_midswing'
        | 'maze_elevator_ride'
        | 'maze_wide_gunfight'
        | 'city_territory_takeover'
        | 'city_team_vehicle'
        | 'city_cockpit_chase'
        | 'city_cockpit_evolution'
      ) => Promise<void>;
      stepFrames: (n: number, dt?: number) => void;
    };
  }
}

async function boot(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = false; // Performance law: Chromebook 60fps

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x030305);
  scene.fog = new THREE.FogExp2(0x050508, 0.036);

  const camera = new THREE.PerspectiveCamera(78, window.innerWidth / window.innerHeight, 0.08, 420);
  scene.add(camera);

  const post = new MobWarPostProcessor(renderer, scene, camera);

  // Lighting
  const ambientLight = new THREE.AmbientLight(0x161820, 0.35);
  scene.add(ambientLight);
  const citySunLight = new THREE.DirectionalLight(0xffa068, 1.2);
  citySunLight.position.set(60, 90, 40);
  citySunLight.visible = false;
  scene.add(citySunLight);

  await ensureMeshoptReady();
  const col = new CollisionWorld();
  await col.initRapier();

  const gore = new GoreFxSystem(scene);
  const chars = new CharacterManager(scene, gore);
  const movement = new FirstPersonMovementController();
  const viewmodel = createPlayerViewmodel(camera);
  scene.add(viewmodel.legs.root);
  const exec = new GoreExecutionController();
  const respawn = new ImmediateRespawnSystem();

  const maze = new MazeLevelManager(scene);
  const vehicles = new VehicleManager(scene);
  const cityDirector = new CityDirector(scene);

  // Player state
  let mode: GameMode = new URLSearchParams(window.location.search).get('mode') === 'city' ? 'city' : 'maze';
  let floorNumber = 1;
  let hp = 100;
  const maxHp = 100;
  let cigarettes = 3;
  let money = 0;
  let unlockedGuns = new Set<PrimaryGunId>(['pistol_only', 'buria']);
  const magAmmo: Record<PrimaryGunId, number> = {
    pistol_only: 15,
    buria: 71,
    vostok: 6,
    carbine: 30,
  };
  let pistolSideAmmo = 15;
  let fireCd = 0;
  let reloadTimer = 0;
  let camBlood01 = 0;
  let damageFlash01 = 0;
  let elevatorLoadTriggered = false;
  let carLookYawOffset = 0;
  let carLookPitchOffset = 0;

  // DOM refs
  const modeBadgeEl = document.getElementById('mode-badge')!;
  const territoryEl = document.getElementById('city-territory-bar')!;
  const hpFillEl = document.getElementById('hp-bar-fill')!;
  const hpTextEl = document.getElementById('hp-text')!;
  const cigEl = document.getElementById('cig-count')!;
  const weaponNameEl = document.getElementById('weapon-name')!;
  const ammoTextEl = document.getElementById('ammo-text')!;
  const moneyTextEl = document.getElementById('money-text')!;
  const bloodOverlayEl = document.getElementById('blood-overlay')!;
  const damageFlashEl = document.getElementById('damage-flash')!;
  const respawnPromptEl = document.getElementById('respawn-prompt')!;
  const btnMaze = document.getElementById('btn-maze')!;
  const btnCity = document.getElementById('btn-city')!;
  const lockPromptEl = document.getElementById('lock-prompt')!;

  const syncModeLook = () => {
    if (mode === 'maze') {
      scene.background = new THREE.Color(0x030305);
      (scene.fog as THREE.FogExp2).color.setHex(0x050508);
      (scene.fog as THREE.FogExp2).density = 0.042;
      ambientLight.intensity = 0.14;
      citySunLight.visible = false;
      territoryEl.classList.add('hidden');
      moneyTextEl.classList.add('hidden');
      btnMaze.classList.add('active');
      btnCity.classList.remove('active');
    } else {
      scene.background = new THREE.Color(0x1f141c);
      (scene.fog as THREE.FogExp2).color.setHex(0x281822);
      (scene.fog as THREE.FogExp2).density = 0.0065;
      ambientLight.intensity = 0.72;
      citySunLight.visible = true;
      territoryEl.classList.remove('hidden');
      moneyTextEl.classList.remove('hidden');
      btnCity.classList.add('active');
      btnMaze.classList.remove('active');
    }
  };

  const startMaze = (floor = 1) => {
    mode = 'maze';
    floorNumber = floor;
    cityDirector.clear(col, chars, vehicles);
    gore.clear();
    const layout = maze.buildFloor(floor, 20261204, col, chars);
    movement.teleport(layout.spawnX, layout.spawnY, layout.spawnZ, layout.spawnYaw);
    respawn.setAnchor(layout.spawnX, layout.spawnY, layout.spawnZ, layout.spawnYaw);
    hp = maxHp;
    respawn.dead = false;
    camBlood01 = 0;
    damageFlash01 = 0;
    bloodOverlayEl.style.opacity = '0';
    damageFlashEl.style.opacity = '0';
    viewmodel.setPrimaryGun(floor === 1 ? 'buria' : viewmodel.hasVostok ? 'vostok' : 'buria');
    magAmmo.buria = WEAPON_SPECS.buria.magSize;
    magAmmo.vostok = WEAPON_SPECS.vostok.magSize;
    elevatorLoadTriggered = false;
    camera.fov = 78;
    camera.updateProjectionMatrix();
    syncModeLook();
  };

  const startCity = () => {
    mode = 'city';
    maze.clearLevel();
    gore.clear();
    const sp = cityDirector.startCity(col, chars, vehicles);
    movement.teleport(sp.spawnX, sp.spawnY, sp.spawnZ, sp.spawnYaw);
    respawn.setAnchor(sp.spawnX, sp.spawnY, sp.spawnZ, sp.spawnYaw);
    hp = maxHp;
    respawn.dead = false;
    camBlood01 = 0;
    damageFlash01 = 0;
    bloodOverlayEl.style.opacity = '0';
    damageFlashEl.style.opacity = '0';
    money = 300;
    unlockedGuns = new Set<PrimaryGunId>(['pistol_only', 'buria']);
    viewmodel.setPrimaryGun('buria');
    camera.fov = 78;
    camera.updateProjectionMatrix();
    syncModeLook();
  };

  btnMaze.addEventListener('click', () => startMaze(1));
  btnCity.addEventListener('click', () => startCity());

  if (mode === 'city') startCity();
  else startMaze(1);

  // Input listeners
  const heldKeys = new Set<string>();
  const pressedKeys = new Set<string>();
  let mouseButtons = 0;
  let prevMouseButtons = 0;
  let lastMouseMoveX = 0;
  let lastMouseMoveY = 0;

  window.addEventListener('keydown', (e) => {
    if (!heldKeys.has(e.code)) pressedKeys.add(e.code);
    heldKeys.add(e.code);
    mobAudio.unlock();
  });
  window.addEventListener('keyup', (e) => {
    heldKeys.delete(e.code);
  });
  canvas.addEventListener('click', () => {
    mobAudio.unlock();
    if (document.pointerLockElement !== canvas) {
      void canvas.requestPointerLock?.();
    }
  });
  document.addEventListener('pointerlockchange', () => {
    lockPromptEl.style.display = document.pointerLockElement === canvas ? 'none' : 'inline-block';
  });
  window.addEventListener('mousedown', (e) => {
    mobAudio.unlock();
    mouseButtons |= 1 << e.button;
  });
  window.addEventListener('mouseup', (e) => {
    mouseButtons &= ~(1 << e.button);
  });
  window.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('mousemove', (e) => {
    if (document.pointerLockElement === canvas) {
      if (vehicles.activeVehicle) {
        carLookYawOffset = THREE.MathUtils.clamp(carLookYawOffset - e.movementX * 0.0022, -1.6, 1.6);
        carLookPitchOffset = THREE.MathUtils.clamp(carLookPitchOffset - e.movementY * 0.002, -0.7, 0.7);
      } else if (!exec.locksMovement) {
        movement.yaw -= e.movementX * 0.0022;
        movement.pitch = THREE.MathUtils.clamp(movement.pitch - e.movementY * 0.0022, -1.45, 1.45);
      }
      lastMouseMoveX = e.movementX;
      lastMouseMoveY = e.movementY;
    }
  });
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    post.setSize(window.innerWidth, window.innerHeight);
  });

  let prevPadButtons: boolean[] = [];
  const sampleInput = (): PlayerInputState => {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads[0] ?? null;

    const btnDown = (i: number) => Boolean(pad?.buttons[i]?.pressed);
    const btnPressed = (i: number) => btnDown(i) && !prevPadButtons[i];

    const keyPressed = (code: string) => pressedKeys.has(code);
    const lmbDown = (mouseButtons & 1) !== 0;
    const rmbDown = (mouseButtons & 4) !== 0; // bit 2 = right click (button 2 -> 1<<2)
    const lmbPressed = lmbDown && (prevMouseButtons & 1) === 0;

    let forward = (heldKeys.has('KeyW') ? 1 : 0) - (heldKeys.has('KeyS') ? 1 : 0);
    let right = (heldKeys.has('KeyD') ? 1 : 0) - (heldKeys.has('KeyA') ? 1 : 0);
    if (pad) {
      if (Math.abs(pad.axes[1]) > 0.15) forward -= pad.axes[1];
      if (Math.abs(pad.axes[0]) > 0.15) right += pad.axes[0];
      if (Math.abs(pad.axes[2]) > 0.15 && !exec.locksMovement) {
        movement.yaw -= pad.axes[2] * 0.045;
      }
      if (Math.abs(pad.axes[3]) > 0.15 && !exec.locksMovement) {
        movement.pitch = THREE.MathUtils.clamp(movement.pitch - pad.axes[3] * 0.038, -1.45, 1.45);
      }
    }
    forward = THREE.MathUtils.clamp(forward, -1, 1);
    right = THREE.MathUtils.clamp(right, -1, 1);

    // Finisher direction flick during grab_hold
    let flickDir: PlayerInputState['flickDir'] = 'none';
    if (exec.phase === 'grab_hold') {
      if (pad && Math.hypot(pad.axes[2], pad.axes[3]) > 0.55) {
        if (Math.abs(pad.axes[3]) > Math.abs(pad.axes[2])) {
          flickDir = pad.axes[3] < 0 ? 'up' : 'down';
        } else {
          flickDir = pad.axes[2] < 0 ? 'left' : 'right';
        }
      } else if (keyPressed('ArrowUp') || keyPressed('KeyW')) flickDir = 'up';
      else if (keyPressed('ArrowDown') || keyPressed('KeyS')) flickDir = 'down';
      else if (keyPressed('ArrowLeft') || keyPressed('KeyA')) flickDir = 'left';
      else if (keyPressed('ArrowRight') || keyPressed('KeyD')) flickDir = 'right';
      else if (Math.abs(lastMouseMoveY) > 18) flickDir = lastMouseMoveY < 0 ? 'up' : 'down';
      else if (Math.abs(lastMouseMoveX) > 18) flickDir = lastMouseMoveX < 0 ? 'left' : 'right';
    }

    const rtDown = Boolean(pad && (pad.buttons[7]?.value ?? 0) > 0.35);
    const ltDown = Boolean(pad && (pad.buttons[6]?.value ?? 0) > 0.35);

    const state: PlayerInputState = {
      forward: vehicles.activeVehicle && pad ? (pad.buttons[7]?.value ?? 0) - (pad.buttons[6]?.value ?? 0) : forward,
      right,
      jumpPressed: keyPressed('Space') || btnPressed(0),
      crouchHeld: heldKeys.has('ControlLeft') || btnDown(1),
      sprintHeld: heldKeys.has('ShiftLeft') || btnDown(10),
      fireHeld: lmbDown || rtDown,
      firePressed: lmbPressed || (rtDown && !prevPadButtons[7]),
      aimHeld: rmbDown || ltDown,
      reloadPressed: keyPressed('KeyR') || btnPressed(2),
      switchPressed: keyPressed('Tab') || keyPressed('Digit2') || keyPressed('Digit1') || keyPressed('Digit3'),
      grabHeld: heldKeys.has('KeyQ') || heldKeys.has('KeyE') || btnDown(4),
      grabPressed: keyPressed('KeyQ') || keyPressed('KeyE') || btnPressed(4),
      meleePressed: keyPressed('KeyV') || btnPressed(11),
      meleeHeld: heldKeys.has('KeyV') || btnDown(11),
      flickDir,
      interactPressed: keyPressed('KeyY') || keyPressed('KeyF') || btnPressed(3),
      smokePressed: keyPressed('KeyH') || btnPressed(5),
      cameraTogglePressed: keyPressed('KeyC') || btnPressed(8),
      liftDelta:
        (heldKeys.has('KeyE') || btnDown(5) ? 1 : 0) -
        (heldKeys.has('KeyQ') || btnDown(4) ? 1 : 0) -
        (pad && Math.abs(pad.axes[3]) > 0.2 ? pad.axes[3] : 0),
      driftHeld: heldKeys.has('Space') || btnDown(1),
      leftGunHeld: lmbDown || btnDown(4),
      rightGunHeld: rmbDown || btnDown(5),
      gearPullPressed: keyPressed('KeyF') || btnPressed(0),
      respawnPressed: keyPressed('Space') || keyPressed('Enter') || lmbPressed || btnPressed(0),
    };

    if (pad) {
      prevPadButtons = pad.buttons.map((b) => b.pressed);
    }
    prevMouseButtons = mouseButtons;
    lastMouseMoveX = 0;
    lastMouseMoveY = 0;
    pressedKeys.clear();
    return state;
  };

  const applyPlayerDamage = (dmg: number) => {
    if (respawn.dead) return;
    hp = Math.max(0, hp - dmg);
    damageFlash01 = 0.85;
    movement.addJolt(-0.04, (Math.random() - 0.5) * 0.05);
    if (hp <= 0) {
      respawn.triggerDeath();
      if (mode === 'city') {
        const anchor = cityDirector.getNearestControlledRespawn(movement.pos.x, movement.pos.z);
        respawn.setAnchor(anchor.x, anchor.y, anchor.z, anchor.yaw);
      }
    }
  };

  const execCallbacks: ExecutionCallbacks = {
    findNearestVictim: (maxDist, includeDowned, includeFreshCorpse) =>
      chars.findNearestVictim(
        movement.pos.x,
        movement.pos.y,
        movement.pos.z,
        maxDist,
        includeDowned,
        includeFreshCorpse,
      ),
    setVictimExecPose: (key, _kind, modeStr, p01) => {
      chars.setExecPose(key, modeStr, p01);
    },
    damageVictim: (key, _kind, dmg, headShot, killMethod) => {
      const fwdX = -Math.sin(movement.yaw);
      const fwdZ = -Math.cos(movement.yaw);
      const res = chars.applyDamage(
        key,
        dmg,
        fwdX,
        fwdZ,
        killMethod === 'stomp' ? 2 : 7,
        0,
        headShot ? 0.55 : 0.25,
        headShot ? 'head' : 'chest',
      );
      if (res.killed && mode === 'city') money += 50;
    },
    incrementVictimStomp: (key) => chars.incrementStomp(key),
    throwVictimBody: (key, _kind, dirX, dirZ, spd, upSpd) => {
      chars.throwBody(key, dirX, dirZ, spd, upSpd);
    },
    onCameraJolt: (p, r) => movement.addJolt(p, r),
    onBloodSplatter: (amt) => {
      camBlood01 = Math.min(1, camBlood01 + amt);
      viewmodel.addHandBlood(amt * 0.6);
    },
    onAudio: (k) => mobAudio.playGoreImpact(k),
    onMovePlayerToward: (tx, tz, stopDist) => {
      const dx = tx - movement.pos.x;
      const dz = tz - movement.pos.z;
      const d = Math.hypot(dx, dz) || 1;
      if (d > stopDist) {
        movement.pos.x = tx - (dx / d) * stopDist;
        movement.pos.z = tz - (dz / d) * stopDist;
      }
      movement.yaw = Math.atan2(-dx, -dz);
    },
  };

  const rayDirScratch = new THREE.Vector3();
  const rayOriginScratch = new THREE.Vector3();
  const swordBaseScratch = new THREE.Vector3();
  const swordTipScratch = new THREE.Vector3();

  const fireShot = (gunId: PrimaryGunId | 'pistol_side') => {
    const spec = gunId === 'pistol_side' ? WEAPON_SPECS.pistol_only : WEAPON_SPECS[gunId];
    if (gunId === 'pistol_side') {
      if (pistolSideAmmo <= 0) return;
      pistolSideAmmo--;
    } else {
      if (magAmmo[gunId] <= 0) {
        reloadTimer = 0.85;
        return;
      }
      magAmmo[gunId]--;
    }

    fireCd = spec.fireIntervalSec;
    viewmodel.triggerRecoil(gunId === 'vostok' ? 1.2 : 0.35, gunId === 'vostok');
    mobAudio.playGunshot(
      gunId === 'vostok' ? 'vostok' : gunId === 'pistol_side' ? 'pistol' : 'buria',
    );
    movement.addJolt(gunId === 'vostok' ? 0.075 : 0.014, (Math.random() - 0.5) * 0.012);

    camera.getWorldPosition(rayOriginScratch);
    camera.getWorldDirection(rayDirScratch);

    for (let p = 0; p < spec.pellets; p++) {
      const dx = rayDirScratch.x + (Math.random() - 0.5) * spec.spreadRad;
      const dy = rayDirScratch.y + (Math.random() - 0.5) * spec.spreadRad;
      const dz = rayDirScratch.z + (Math.random() - 0.5) * spec.spreadRad;
      const len = Math.hypot(dx, dy, dz) || 1;
      const ndx = dx / len;
      const ndy = dy / len;
      const ndz = dz / len;

      const wallHit = col.raycast(rayOriginScratch.x, rayOriginScratch.y, rayOriginScratch.z, ndx, ndy, ndz, 120);
      const enemyHit = chars.raycastEnemies(
        rayOriginScratch.x,
        rayOriginScratch.y,
        rayOriginScratch.z,
        ndx,
        ndy,
        ndz,
        wallHit.hit ? wallHit.dist : 120,
      );

      if (enemyHit) {
        const res = chars.applyDamage(
          enemyHit.key,
          enemyHit.zone === 'head' ? spec.damage * 1.85 : spec.damage,
          ndx,
          ndz,
          spec.knockbackSpeed,
          spec.upwardLaunch,
          spec.dismemberForce,
          enemyHit.zone,
          enemyHit.limbName,
        );
        if (res.dismembered) mobAudio.playGoreImpact('dismember');
        if (res.killed && mode === 'city') money += 45;
      }
    }
  };

  let elapsed = 0;

  const stepSimulation = (dt: number) => {
    elapsed += dt;
    const input = sampleInput();

    // Instant manual respawn check (no timer, no death screen)
    if (respawn.dead) {
      respawnPromptEl.classList.remove('hidden');
      const anc = respawn.tryManualRespawn(input.respawnPressed);
      if (anc) {
        hp = maxHp;
        movement.teleport(anc.x, anc.y, anc.z, anc.yaw);
        respawnPromptEl.classList.add('hidden');
      }
      return;
    }
    respawnPromptEl.classList.add('hidden');

    camBlood01 = Math.max(0, camBlood01 - dt * 0.25);
    damageFlash01 = Math.max(0, damageFlash01 - dt * 2.8);
    bloodOverlayEl.style.opacity = String(camBlood01.toFixed(2));
    damageFlashEl.style.opacity = String(damageFlash01.toFixed(2));

    // Switch weapons (1/2/3/Tab) when on foot
    if (!vehicles.activeVehicle) {
      if (heldKeys.has('Digit1')) viewmodel.setActiveSlot('primary');
      if (heldKeys.has('Digit2')) viewmodel.setActiveSlot('secondary');
      if (heldKeys.has('Digit3') && (viewmodel.hasVostok || unlockedGuns.has('vostok'))) {
        viewmodel.setPrimaryGun('vostok');
      }
      // Money-gated weapon upgrades in City mode near Garage (U key)
      if (mode === 'city' && heldKeys.has('KeyU')) {
        if (!unlockedGuns.has('vostok') && money >= WEAPON_SPECS.vostok.cost) {
          money -= WEAPON_SPECS.vostok.cost;
          unlockedGuns.add('vostok');
          viewmodel.setPrimaryGun('vostok');
        } else if (!unlockedGuns.has('carbine') && money >= WEAPON_SPECS.carbine.cost) {
          money -= WEAPON_SPECS.carbine.cost;
          unlockedGuns.add('carbine');
          viewmodel.setPrimaryGun('carbine');
        }
      }
    }

    // Enter / Exit Vehicle in City mode (Y / F)
    if (mode === 'city' && input.interactPressed) {
      if (vehicles.activeVehicle) {
        const exitPos = vehicles.exitVehicle();
        if (exitPos) {
          movement.teleport(exitPos.x, exitPos.y, exitPos.z, exitPos.yaw);
          camera.fov = 78;
          camera.updateProjectionMatrix();
        }
      } else {
        const entered = vehicles.enterNearestVehicle(movement.pos.x, movement.pos.y, movement.pos.z);
        if (entered) {
          carLookYawOffset = 0;
          carLookPitchOffset = 0;
        }
      }
    }

    if (vehicles.activeVehicle) {
      if (input.cameraTogglePressed) vehicles.toggleCamera();
      viewmodel.cameraRig.visible = false;
      viewmodel.legs.root.visible = false;
      carLookYawOffset = THREE.MathUtils.damp(carLookYawOffset, 0, 2.5, dt);
      carLookPitchOffset = THREE.MathUtils.damp(carLookPitchOffset, 0, 2.5, dt);

      vehicles.update({
        dt,
        elapsed,
        input,
        col,
        camera,
        playerYawOffset: carLookYawOffset,
        playerPitchOffset: carLookPitchOffset,
        onFireSound: (muf) => mobAudio.playGunshot('car_gun', muf),
        onGearFoley: () => mobAudio.playCockpitFoley('gear_clunk'),
        onSteamFoley: () => mobAudio.playCockpitFoley('steam'),
        onHitEnemyAt: (hx, hy, hz, dmg) => {
          for (const e of chars.getAllEnemies()) {
            if (!e.alive) continue;
            if (Math.hypot(e.x - hx, e.z - hz) < 1.6 && Math.abs(e.y + 1 - hy) < 1.5) {
              const res = chars.applyDamage(e.key, dmg, 0, 0, 8, 2, 0.4, 'chest');
              if (res.killed) money += 45;
              break;
            }
          }
        },
        onHitPlayerCar: (dmg) => applyPlayerDamage(dmg),
        onCrewSpawnFromEnemyCar: (cx, cy, cz, terrId) => {
          money += 120;
          chars.spawnShooter(cx - 1.5, cy, cz, { territoryId: terrId });
          chars.spawnShooter(cx + 1.5, cy, cz, { territoryId: terrId });
        },
      });
      const spd = Math.hypot(vehicles.activeVehicle.vx, vehicles.activeVehicle.vz);
      mobAudio.updateHoverHum(true, Math.min(1, spd / 35), Math.min(1, vehicles.activeVehicle.y / 60), !vehicles.thirdPersonCamera);
    } else {
      viewmodel.cameraRig.visible = true;
      viewmodel.legs.root.visible = true;
      mobAudio.updateHoverHum(false, 0, 0, false);

      // Cigarette heal (RB / H)
      if (input.smokePressed && cigarettes > 0 && hp < maxHp) {
        cigarettes--;
        hp = Math.min(maxHp, hp + 35);
        viewmodel.triggerSmokeHeal();
      }

      // Grab execution & Face Stomp / Air Stomp / Corpse Throw
      if (input.grabPressed) {
        exec.triggerGrab(execCallbacks);
      }
      if (input.meleePressed) {
        const fwdX = -Math.sin(movement.yaw);
        const fwdZ = -Math.cos(movement.yaw);
        exec.triggerMeleeOrStomp(movement.isGrounded, movement.pos, fwdX, fwdZ, execCallbacks);
      }

      const fwdX = -Math.sin(movement.yaw);
      const fwdZ = -Math.cos(movement.yaw);
      exec.update(dt, movement.isGrounded, input.grabHeld, input.flickDir, fwdX, fwdZ, execCallbacks);

      // Shooting / Sword combat
      fireCd = Math.max(0, fireCd - dt);
      if (reloadTimer > 0) {
        reloadTimer -= dt;
        if (reloadTimer <= 0) {
          const gid = viewmodel.primaryGunId;
          magAmmo[gid] = WEAPON_SPECS[gid].magSize;
          pistolSideAmmo = 15;
        }
      } else if (input.reloadPressed) {
        reloadTimer = 0.75;
      }

      if (!exec.isActive && reloadTimer <= 0) {
        if (viewmodel.activeSlot === 'primary') {
          const auto = viewmodel.primaryGunId === 'buria' || viewmodel.primaryGunId === 'carbine';
          if ((auto ? input.fireHeld : input.firePressed) && fireCd <= 0) {
            fireShot(viewmodel.primaryGunId);
          }
        } else {
          // Secondary stance: Sword ALWAYS out; hold LT/RMB = pistol drawn & RT/LMB fires pistol;
          // otherwise RT/LMB swings КЛИНОК sword (which instantly exits pistol aim)!
          if (input.aimHeld && input.firePressed && fireCd <= 0) {
            fireShot('pistol_side');
          } else if (!input.aimHeld && input.firePressed) {
            if (viewmodel.triggerSwordSwing(2.2)) {
              mobAudio.playSwordWhoosh(false);
            }
          }
        }
      }

      // Sword ACTIVE hit check against enemies
      if (viewmodel.activeSlot === 'secondary' && viewmodel.swordSwing.phase === 'ACTIVE' && !viewmodel.swordSwing.hitChecked) {
        camera.getWorldPosition(rayOriginScratch);
        camera.getWorldDirection(rayDirScratch);
        const hit = chars.raycastEnemies(
          rayOriginScratch.x,
          rayOriginScratch.y,
          rayOriginScratch.z,
          rayDirScratch.x,
          rayDirScratch.y,
          rayDirScratch.z,
          2.65,
        );
        if (hit) {
          viewmodel.swordSwing.hitChecked = true;
          const res = chars.applyDamage(
            hit.key,
            115,
            rayDirScratch.x,
            rayDirScratch.z,
            12,
            3.2,
            0.85,
            hit.zone,
            hit.limbName,
          );
          mobAudio.playGoreImpact('knife');
          if (res.killed && mode === 'city') money += 55;
        }
      }

      movement.update(
        dt,
        input,
        col,
        exec.locksMovement,
        exec.phase === 'air_stomp_dive',
        camera,
      );

      // Update viewmodel & first-person legs (legs STAY VISIBLE during stomps!)
      viewmodel.legs.root.position.set(movement.pos.x, movement.pos.y, movement.pos.z);
      viewmodel.legs.root.rotation.set(0, movement.yaw, 0);
      viewmodel.update({
        dt,
        elapsed,
        horizSpeed: movement.horizSpeed,
        isGrounded: movement.isGrounded,
        wallRunBlend: movement.wallRunBlend,
        wallSide: movement.wallSide,
        stridePhase: movement.stridePhase,
        eyeHeight: movement.eyeHeight,
        aimHeld: input.aimHeld,
        flashlightOn: mode === 'maze' || heldKeys.has('KeyL'),
        execMode: exec.phase,
        execProgress01: exec.duration > 0 ? Math.min(1, exec.timer / exec.duration) : 0,
        stompProgress01: exec.stompProgress01,
        airStompDive01: exec.airStompDive01,
      });

      if (mode === 'city') {
        vehicles.update({
          dt,
          elapsed,
          input,
          col,
          camera,
          playerYawOffset: 0,
          playerPitchOffset: 0,
          onFireSound: () => {},
          onGearFoley: () => {},
          onSteamFoley: () => {},
          onHitEnemyAt: () => {},
          onHitPlayerCar: () => {},
          onCrewSpawnFromEnemyCar: () => {},
        });
      }
    }

    // Step Rapier + characters + gore
    col.step(dt);
    gore.update(dt, col);
    chars.update({
      dt,
      elapsed,
      playerPos: vehicles.activeVehicle
        ? new THREE.Vector3(vehicles.activeVehicle.x, vehicles.activeVehicle.y, vehicles.activeVehicle.z)
        : movement.pos,
      playerDead: respawn.dead,
      col,
      swordBlocking: viewmodel.isSwordBlockingActive(),
      getSwordSegment: (a, b) => {
        viewmodel.getSwordBladeSegmentWorld(swordBaseScratch, swordTipScratch);
        a.copy(swordBaseScratch);
        b.copy(swordTipScratch);
      },
      onPlayerHit: (dmg) => applyPlayerDamage(dmg),
      onBulletBlocked: () => mobAudio.playBulletSlice(),
    });

    // Mode-specific directors
    if (mode === 'maze') {
      mobAudio.updateCityEdm(false, 0, false);
      maze.updateGatesAndPickups(
        dt,
        elapsed,
        movement.pos.x,
        movement.pos.z,
        col,
        chars,
        (gate) => {
          respawn.setAnchor(gate.anchorX, 0, gate.anchorZ, movement.yaw);
        },
        () => {
          viewmodel.setPrimaryGun('vostok');
          mobAudio.playCockpitFoley('gear_clunk');
        },
      );

      // Seamless Elevator Ride + Background Floor 2 Streaming (min 4s, zero loading screen!)
      const elev = maze.elevator;
      if (elev.state === 'waiting' && maze.isPlayerInsideElevator(movement.pos.x, movement.pos.z)) {
        elev.state = 'closing';
        elev.rideTimer = 0;
        mobAudio.playElevatorBell();
      } else if (elev.state === 'closing') {
        elev.doorClosed01 = Math.min(1, elev.doorClosed01 + dt * 2.0);
        if (elev.doorClosed01 >= 1) {
          elev.state = 'riding';
          elev.rideTimer = 0;
          elevatorLoadTriggered = false;
        }
      } else if (elev.state === 'riding') {
        elev.rideTimer += dt;
        if (!elevatorLoadTriggered && elev.rideTimer > 0.35) {
          elevatorLoadTriggered = true;
          // Stream Floor 2 asynchronously behind closed doors!
          setTimeout(() => {
            elev.nextFloorReady = true;
          }, 600);
        }
        // Ride lasts >= 4.0s AND until Floor 2 finishes loading!
        if (elev.rideTimer >= 4.0 && elev.nextFloorReady) {
          const nextFloor = floorNumber + 1;
          floorNumber = nextFloor;
          const prevDoorClosed = 1;
          const layout2 = maze.buildFloor(nextFloor, 20261204 + nextFloor * 1337, col, chars);
          maze.elevator.doorClosed01 = prevDoorClosed;
          // Place player inside arrival room / start of Floor 2 seamlessly
          movement.teleport(layout2.spawnX, layout2.spawnY, layout2.spawnZ, layout2.spawnYaw);
          respawn.setAnchor(layout2.spawnX, layout2.spawnY, layout2.spawnZ, layout2.spawnYaw);
          mobAudio.playElevatorBell();
          elev.state = 'done';
        }
      }
      maze.updateElevatorDoorsVisual(elapsed);
    } else {
      const cityInfo = cityDirector.update(
        dt,
        elapsed,
        vehicles.activeVehicle
          ? new THREE.Vector3(vehicles.activeVehicle.x, vehicles.activeVehicle.y, vehicles.activeVehicle.z)
          : movement.pos,
        col,
        chars,
        vehicles,
        () => {
          money += 250;
          mobAudio.playElevatorBell();
        },
      );
      territoryEl.textContent = cityInfo.territorySummary;
      mobAudio.updateCityEdm(true, cityInfo.marketProximity01, Boolean(vehicles.activeVehicle && !vehicles.thirdPersonCamera));
    }

    // Update minimal HUD
    modeBadgeEl.textContent =
      mode === 'maze' ? `MAZE · FLOOR ${floorNumber}` : `GRID CITY · ESCALATION ${cityDirector.escalationTier}`;
    hpFillEl.style.width = `${Math.max(0, Math.min(100, hp))}%`;
    hpTextEl.textContent = `${Math.ceil(hp)}`;
    cigEl.textContent = `CIG [H/RB]: ${cigarettes}`;
    if (vehicles.activeVehicle) {
      weaponNameEl.textContent = 'ПАРИТЕЛЬ-9 SIDE GUNS';
      ammoTextEl.textContent = 'LB / RB · F GEAR · C CAM';
    } else if (viewmodel.activeSlot === 'secondary') {
      weaponNameEl.textContent = 'КЛИНОК + PM-9';
      ammoTextEl.textContent = `${pistolSideAmmo} / ∞`;
    } else {
      const gid = viewmodel.primaryGunId;
      weaponNameEl.textContent = WEAPON_SPECS[gid].label;
      ammoTextEl.textContent = `${magAmmo[gid]} / ∞`;
    }
    moneyTextEl.textContent = `$${money}`;
  };

  let proofPaused = false;

  // Expose deterministic Proof Still harness (Playwright proof stills only!)
  window.__MOB_WAR_PROOF__ = {
    setupScene: async (name) => {
      proofPaused = true;
      if (name === 'maze_gate_fight') {
        startMaze(1);
        const gate1 = maze.gates[0];
        // Place pack cleanly ahead between player and Gate 1 so flashlight frames zombies + locked red gate
        let zi = 0;
        for (const z of chars.zombies) {
          if (z.gateGroupId === gate1.gateGroupId) {
            z.x = gate1.anchorX - 2.6 - zi * 0.9;
            z.z = gate1.anchorZ + (zi % 2 === 0 ? -0.55 : 0.55);
            z.yaw = -Math.PI / 2;
            zi++;
          }
        }
        movement.teleport(gate1.anchorX - 6.8, 0, gate1.anchorZ, -Math.PI / 2, -0.04);
        viewmodel.setPrimaryGun('buria');
      } else if (name === 'maze_face_stomp' || name === 'maze_face_stomp_midswing') {
        startMaze(1);
        // Supine zombie at z=-3.50, yaw=PI -> head sits at z=-2.735, eyes facing +Y
        // Player at z=-2.00, pitch=-1.04 -> right boot extends to z=-2.74, y=0.22 directly ON the face!
        const z = chars.zombies[0];
        z.x = 0.04;
        z.y = 0;
        z.z = -3.26;
        z.yaw = Math.PI;
        z.downed = true;
        z.alive = true;
        z.hp = 40;
        movement.teleport(0, 0, -2.00, 0, -1.08);
        const victimView: ExecutionVictimView = {
          key: z.key,
          kind: 'zombie',
          x: z.x,
          y: z.y,
          z: z.z,
          headY: 0.16,
          yaw: z.yaw,
          alive: true,
          downed: true,
          freshCorpse: false,
          stompCount: 0,
          dist: 0.75,
        };
        if (name === 'maze_face_stomp_midswing') {
          exec.beginFaceStompAtMidSwing(victimView, execCallbacks);
        } else {
          exec.beginFaceStompAtImpact(victimView, execCallbacks);
          camBlood01 = 0.14;
          bloodOverlayEl.style.opacity = '0.14';
        }
      } else if (name === 'maze_elevator_ride') {
        startMaze(1);
        const eb = maze.layout.elevatorBounds;
        movement.teleport(eb.centerX, 0, eb.centerZ + 0.35, Math.PI, -0.02); // facing closed steel doors + passing light strips!
        maze.elevator.state = 'riding';
        maze.elevator.doorClosed01 = 1;
        maze.elevator.rideTimer = 2.0;
        viewmodel.setPrimaryGun('vostok');
      } else if (name === 'maze_wide_gunfight') {
        startMaze(1);
        const wideNode = maze.layout.nodes.find((n) => n.kind === 'wide_room')!;
        const cx = (wideNode.minX + wideNode.maxX) * 0.5;
        movement.teleport(cx, 0, wideNode.maxZ - 2.0, 0, -0.04);
        viewmodel.setPrimaryGun('vostok');
      } else if (name === 'city_territory_takeover') {
        startCity();
        const terr = cityDirector.city!.territories[0];
        for (const s of chars.shooters) {
          if (s.territoryId === terr.id) {
            s.alive = false;
            s.dying = true;
          }
        }
        for (const v of vehicles.vehicles) {
          if (v.territoryId === terr.id) {
            v.alive = false;
            v.rig.root.visible = false;
          }
        }
        movement.teleport(terr.centerX, 0, terr.centerZ + 23, 0, 0.18);
        viewmodel.setActiveSlot('secondary');
      } else if (name === 'city_team_vehicle') {
        startCity();
        const tv = vehicles.teamVehicle!;
        movement.teleport(tv.x - 5.2, 0, tv.z - 5.6, -Math.PI * 0.72, 0.04);
      } else if (name === 'city_cockpit_chase' || name === 'city_cockpit_evolution') {
        startCity();
        const playerCar = vehicles.vehicles.find((v) => v.variant === 'player')!;
        vehicles.activeVehicle = playerCar;
        vehicles.thirdPersonCamera = false;
        playerCar.driverIsPlayer = true;
        playerCar.rig.setCockpitVisible(true);
        playerCar.x = 18;
        playerCar.y = name === 'city_cockpit_evolution' ? 3.4 : 0.7;
        playerCar.z = 12;
        playerCar.vx = 0;
        playerCar.vz = -18;
        playerCar.yaw = 0;
        playerCar.steamTimer = name === 'city_cockpit_evolution' ? 0.8 : 0;
        playerCar.gearPullAnim = name === 'city_cockpit_evolution' ? 0.45 : 0;
        carLookYawOffset = 0;
        carLookPitchOffset = name === 'city_cockpit_evolution' ? -0.06 : 0.05;
        const enemyCar = vehicles.vehicles.find((v) => v.variant === 'enemy')!;
        enemyCar.x = 17.5;
        enemyCar.y = 0.8;
        enemyCar.z = 1.0;
        enemyCar.yaw = 0.18;
        enemyCar.leftFlash = 0.9;
      }
      stepSimulation(0.016);
      post.render(0.016);
    },
    stepFrames: (n, dt = 0.016) => {
      for (let i = 0; i < n; i++) {
        stepSimulation(dt);
      }
      post.render(dt);
    },
  };

  let lastTime = performance.now();
  const loop = (now: number) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    if (!proofPaused) {
      stepSimulation(dt);
      post.render(dt);
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

void boot();
