import * as THREE from 'three';
import { createGloveLeatherTexture } from './textures';
import {
  buildBuriaSmg,
  buildCarbine,
  buildTacticalPistol,
  buildTacticalSword,
  buildVostokShotgun,
  type BuiltGunRig,
  type TacticalSwordRig,
} from './weapons';
import {
  createInitialRhythmState,
  createSwingState,
  evaluateSwordViewmodelKinematics,
  generateUniqueCutVariation,
  getNaturalFlowNextCut,
  createSwordViewmodelKinematics,
  CUT_TIMINGS,
  type CutLine,
  type CutVariation,
  type SharedRhythmState,
  type SwingState,
} from './swordMechanism';
import type { PrimaryGunId, WeaponSlotId } from './types';

export interface FirstPersonHandsRig {
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftSleeve: THREE.Mesh;
  rightSleeve: THREE.Mesh;
  leftHand: THREE.Group;
  rightHand: THREE.Group;
  knifeMesh: THREE.Mesh;
  cigGroup: THREE.Group;
  cigEmberMat: THREE.MeshStandardMaterial;
  setBlood01: (v: number) => void;
  dispose: () => void;
}

function buildGlovedArms(maxAnisotropy: number): FirstPersonHandsRig {
  const leatherTex = createGloveLeatherTexture(maxAnisotropy);
  const disposables: Array<{ dispose: () => void }> = [leatherTex];
  const geo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x2a2d32,
    map: leatherTex,
    roughness: 0.62,
    metalness: 0.14,
  });
  const knuckleMat = new THREE.MeshStandardMaterial({
    color: 0x16181c,
    roughness: 0.45,
    metalness: 0.25,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: 0x262925,
    roughness: 0.88,
    metalness: 0.05,
  });
  const bloodGloveMat = new THREE.Color(0x551212);
  const baseGloveColor = new THREE.Color(0x2a2d32);
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xcfd6de,
    metalness: 0.94,
    roughness: 0.2,
  });
  const cigPaperMat = new THREE.MeshStandardMaterial({ color: 0xebe5d8, roughness: 0.9 });
  const cigEmberMat = new THREE.MeshStandardMaterial({
    color: 0xff5a12,
    emissive: 0xff4500,
    emissiveIntensity: 3.0,
    roughness: 0.4,
  });

  disposables.push(gloveMat, knuckleMat, sleeveMat, bladeMat, cigPaperMat, cigEmberMat);

  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    const sleeve = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.042, 0.048, 0.34, 12)), sleeveMat);
    sleeve.rotation.x = Math.PI / 2;
    sleeve.position.set(0, 0, 0.17);
    arm.add(sleeve);

    const hand = new THREE.Group();
    arm.add(hand);

    const palm = new THREE.Mesh(geo(new THREE.BoxGeometry(0.068, 0.032, 0.092)), gloveMat);
    palm.position.set(0, 0, -0.02);
    hand.add(palm);

    const knuckle = new THREE.Mesh(geo(new THREE.BoxGeometry(0.066, 0.016, 0.024)), knuckleMat);
    knuckle.position.set(0, 0.014, -0.054);
    hand.add(knuckle);

    // 4 articulated fingers + thumb
    for (let f = 0; f < 4; f++) {
      const finger = new THREE.Mesh(geo(new THREE.CapsuleGeometry(0.0085, 0.042, 4, 8)), gloveMat);
      finger.rotation.x = Math.PI / 2.6;
      finger.position.set((-0.024 + f * 0.016) * side, -0.012, -0.072);
      hand.add(finger);
    }
    const thumb = new THREE.Mesh(geo(new THREE.CapsuleGeometry(0.0095, 0.036, 4, 8)), gloveMat);
    thumb.rotation.set(Math.PI / 3, 0, side * 0.45);
    thumb.position.set(-side * 0.036, 0.006, -0.035);
    hand.add(thumb);

    return { arm, sleeve, hand };
  };

  const left = makeArm(-1);
  const right = makeArm(1);

  // Combat knife hidden unless knife finisher active
  const knifeMesh = new THREE.Mesh(geo(new THREE.BoxGeometry(0.014, 0.024, 0.19)), bladeMat);
  knifeMesh.position.set(0, 0.01, -0.14);
  knifeMesh.visible = false;
  right.hand.add(knifeMesh);

  // Cigarette held in left hand fingers when smoking
  const cigGroup = new THREE.Group();
  const cigStick = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.004, 0.004, 0.072, 8)), cigPaperMat);
  cigStick.rotation.x = Math.PI / 2;
  cigGroup.add(cigStick);
  const cigTip = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.0042, 0.0042, 0.012, 8)), cigEmberMat);
  cigTip.rotation.x = Math.PI / 2;
  cigTip.position.z = -0.038;
  cigGroup.add(cigTip);
  cigGroup.position.set(0.018, 0.028, -0.072);
  cigGroup.rotation.set(-0.35, 0.25, 0);
  cigGroup.visible = false;
  left.hand.add(cigGroup);

  return {
    leftArm: left.arm,
    rightArm: right.arm,
    leftSleeve: left.sleeve,
    rightSleeve: right.sleeve,
    leftHand: left.hand,
    rightHand: right.hand,
    knifeMesh,
    cigGroup,
    cigEmberMat,
    setBlood01(v: number) {
      gloveMat.color.copy(baseGloveColor).lerp(bloodGloveMat, THREE.MathUtils.clamp(v, 0, 0.85));
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}

export interface FirstPersonLegsUpdate {
  dt: number;
  elapsed: number;
  horizSpeed: number;
  isGrounded: boolean;
  wallRunBlend: number;
  wallSide: -1 | 0 | 1;
  stridePhase: number;
  eyeHeight: number;
  /** > 0 during face stomp so legs stay VISIBLE and boot rises + slams onto victim face */
  stompProgress01: number;
  /** > 0 during air stomp dive */
  airStompDive01: number;
}

export interface FirstPersonLegsRig {
  root: THREE.Group;
  bootWorldAnchor: THREE.Object3D;
  update: (s: FirstPersonLegsUpdate) => void;
  dispose: () => void;
}

/**
 * Articulated First-Person Tactical Legs & Lugged Boots.
 * Legs stay VISIBLE during stomps: on stompProgress01, right leg swings forward
 * into camera frame, knee rises then drives the lugged boot sole straight onto
 * the victim's face at impact (~0.45..0.55).
 */
export function buildFirstPersonLegs(): FirstPersonLegsRig {
  const root = new THREE.Group();
  root.name = 'FirstPersonLegs';
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const disposables: Array<{ dispose: () => void }> = [];
  const geo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  const pantMat = new THREE.MeshStandardMaterial({ color: 0x2c3440, roughness: 0.82, metalness: 0.08 });
  const kneeMat = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.52, metalness: 0.25 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x5c4636, roughness: 0.52, metalness: 0.18 });
  const weltMat = new THREE.MeshStandardMaterial({ color: 0xd4a46a, roughness: 0.62, metalness: 0.14 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.88, metalness: 0.08 });
  const bloodSoleMat = new THREE.MeshStandardMaterial({ color: 0x9c0e0a, roughness: 0.2, metalness: 0.05 });
  const laceMat = new THREE.MeshStandardMaterial({ color: 0xc2b6a4, roughness: 0.75 });
  disposables.push(pantMat, kneeMat, bootMat, weltMat, soleMat, bloodSoleMat, laceMat);

  const bootWorldAnchor = new THREE.Object3D();

  const makeLeg = (side: -1 | 1, isRight: boolean) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.11, -0.02, 0);
    bodyPivot.add(hip);

    const thigh = new THREE.Mesh(geo(new THREE.CapsuleGeometry(0.072, 0.29, 4, 12)), pantMat);
    thigh.position.set(0, -0.21, 0);
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.43, 0);
    hip.add(knee);

    const kneePad = new THREE.Mesh(geo(new THREE.BoxGeometry(0.105, 0.095, 0.072)), kneeMat);
    kneePad.position.set(0, -0.01, -0.046);
    knee.add(kneePad);

    const shin = new THREE.Mesh(geo(new THREE.CapsuleGeometry(0.055, 0.28, 4, 12)), pantMat);
    shin.position.set(0, -0.20, 0);
    knee.add(shin);

    const ankle = new THREE.Group();
    ankle.position.set(0, -0.40, 0);
    knee.add(ankle);

    const shaft = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.055, 0.06, 0.14, 12)), bootMat);
    shaft.position.set(0, 0.025, 0.004);
    ankle.add(shaft);

    const vamp = new THREE.Mesh(geo(new THREE.CapsuleGeometry(0.05, 0.13, 5, 10)), bootMat);
    vamp.rotation.x = Math.PI * 0.5;
    vamp.scale.set(1.06, 1.0, 0.72);
    vamp.position.set(0, -0.036, -0.065);
    ankle.add(vamp);

    const welt = new THREE.Mesh(geo(new THREE.BoxGeometry(0.105, 0.01, 0.26)), weltMat);
    welt.position.set(0, -0.062, -0.062);
    ankle.add(welt);

    const outsole = new THREE.Mesh(geo(new THREE.BoxGeometry(0.11, 0.022, 0.27)), soleMat);
    outsole.position.set(0, -0.078, -0.064);
    ankle.add(outsole);

    for (let li = 0; li < 4; li++) {
      const lug = new THREE.Mesh(geo(new THREE.BoxGeometry(0.10, 0.01, 0.02)), bloodSoleMat);
      lug.position.set(0, -0.09, -0.04 - li * 0.042);
      ankle.add(lug);
      const lace = new THREE.Mesh(geo(new THREE.BoxGeometry(0.068, 0.008, 0.01)), laceMat);
      lace.position.set(0, 0.002 + li * 0.018, -0.05 - li * 0.018);
      ankle.add(lace);
    }

    if (isRight) {
      bootWorldAnchor.position.set(0, -0.085, -0.08);
      ankle.add(bootWorldAnchor);
    }

    return { hip, knee, ankle };
  };

  const left = makeLeg(-1, false);
  const right = makeLeg(1, true);

  let smoothBackZ = 0.30;
  let smoothHipY = 0.82;
  let smoothLeanX = 0.06;
  let smoothWallRoll = 0;

  return {
    root,
    bootWorldAnchor,
    update(s: FirstPersonLegsUpdate) {
      const dt = Math.min(s.dt, 0.05);
      const speed01 = THREE.MathUtils.clamp(s.horizSpeed / 9.5, 0, 1.3);
      const stompU = THREE.MathUtils.clamp(s.stompProgress01, 0, 1);
      const stompActive = stompU > 0.001;

      // During stomp, bring hips forward & right so BOTH legs stay visible and right boot lands dead-center on victim's face!
      const stompEnv = stompActive ? Math.sin(Math.min(1, stompU * 1.15) * Math.PI) : 0;
      const targetBackZ = stompActive
        ? THREE.MathUtils.lerp(0.28, 0.16, stompEnv)
        : 0.30 + s.wallRunBlend * 0.04;
      const targetHipY = stompActive
        ? THREE.MathUtils.lerp(s.eyeHeight - 0.80, 0.78, stompEnv)
        : Math.max(0.4, s.eyeHeight - 0.80);
      const targetLeanX = stompActive
        ? THREE.MathUtils.lerp(0.06, 0.14, stompEnv)
        : s.wallSide !== 0
          ? -s.wallSide * s.wallRunBlend * 0.05 + 0.06
          : 0.06;
      const targetRoll = s.wallSide !== 0 ? s.wallSide * s.wallRunBlend * 0.28 : 0;

      smoothBackZ = stompActive ? targetBackZ : THREE.MathUtils.damp(smoothBackZ, targetBackZ, 12, dt);
      smoothHipY = stompActive ? targetHipY : THREE.MathUtils.damp(smoothHipY, targetHipY, 14, dt);
      smoothLeanX = stompActive ? targetLeanX : THREE.MathUtils.damp(smoothLeanX, targetLeanX, 12, dt);
      smoothWallRoll = THREE.MathUtils.damp(smoothWallRoll, targetRoll, 11, dt);

      bodyPivot.position.set(smoothLeanX, smoothHipY, smoothBackZ);
      bodyPivot.rotation.set(-s.wallRunBlend * 0.06, 0, smoothWallRoll);

      const sinP = Math.sin(s.stridePhase);
      const amp = s.isGrounded ? 0.08 + speed01 * 0.28 : 0.09;

      let lHipX = -0.24 + sinP * amp;
      let rHipX = -0.20 - sinP * amp;
      let lKneeX = -0.22 - Math.max(0, -sinP) * (0.24 + speed01 * 0.44);
      let rKneeX = -0.22 - Math.max(0, sinP) * (0.24 + speed01 * 0.44);
      let lAnkleX = -0.08;
      let rAnkleX = -0.08;

      if (s.airStompDive01 > 0.02) {
        const d = s.airStompDive01;
        rHipX = THREE.MathUtils.lerp(rHipX, 0.92, d);
        rKneeX = THREE.MathUtils.lerp(rKneeX, -0.35, d);
        rAnkleX = THREE.MathUtils.lerp(rAnkleX, 0.28, d);
        lHipX = THREE.MathUtils.lerp(lHipX, 0.35, d);
        lKneeX = THREE.MathUtils.lerp(lKneeX, -0.95, d);
      }

      if (stompActive) {
        // 0..0.35: boot rises sharply into view; 0.35..0.52: violent downward stomp onto face;
        // 0.52..0.72: boot planted squarely on face; 0.72..1.0: retract cleanly.
        let raise = 0;
        let drive = 0;
        if (stompU < 0.35) {
          raise = THREE.MathUtils.smoothstep(stompU, 0, 0.35);
        } else if (stompU < 0.52) {
          const p = (stompU - 0.35) / 0.17;
          raise = 1 - p * 0.15;
          drive = p * p;
        } else if (stompU < 0.74) {
          raise = 0.85;
          drive = 1.0;
        } else {
          const rel = 1 - THREE.MathUtils.smoothstep(stompU, 0.74, 1.0);
          raise = 0.85 * rel;
          drive = rel;
        }

        // Flex knee forward (+X) on impact so shin & laced brown boot plant squarely on face with thigh out of center view!
        rHipX = 0.56 * raise;
        rKneeX = -1.25 * raise + 1.85 * drive;
        rAnkleX = 0.15 * raise - 1.08 * drive;
        lHipX = 0.18;
        lKneeX = -0.32;
      }

      left.hip.rotation.set(lHipX, 0, stompActive ? -0.06 : -0.03);
      left.knee.rotation.set(lKneeX, 0, 0);
      left.ankle.rotation.set(lAnkleX, 0, 0);

      right.hip.rotation.set(rHipX, 0, stompActive ? -0.18 : 0.03);
      right.knee.rotation.set(rKneeX, 0, 0);
      right.ankle.rotation.set(rAnkleX, 0, 0);
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}

export interface PlayerViewmodelController {
  cameraRig: THREE.Group;
  weaponPivot: THREE.Group;
  flashlight: THREE.SpotLight;
  legs: FirstPersonLegsRig;
  hands: FirstPersonHandsRig;
  swordRig: TacticalSwordRig;
  pistolRig: BuiltGunRig;
  activeSlot: WeaponSlotId;
  primaryGunId: PrimaryGunId;
  hasVostok: boolean;
  swordSwing: SwingState;
  rhythm: SharedRhythmState;
  setPrimaryGun: (id: PrimaryGunId) => void;
  setActiveSlot: (slot: WeaponSlotId) => void;
  triggerSwordSwing: (targetDist?: number) => boolean;
  isSwordBlockingActive: () => boolean;
  getSwordBladeSegmentWorld: (outBase: THREE.Vector3, outTip: THREE.Vector3) => void;
  triggerRecoil: (amount: number, pumpCycle?: boolean) => void;
  triggerSmokeHeal: () => void;
  addHandBlood: (delta: number) => void;
  getMuzzleWorldPos: (out: THREE.Vector3) => void;
  update: (params: {
    dt: number;
    elapsed: number;
    horizSpeed: number;
    isGrounded: boolean;
    wallRunBlend: number;
    wallSide: -1 | 0 | 1;
    stridePhase: number;
    eyeHeight: number;
    aimHeld: boolean;
    flashlightOn: boolean;
    execMode: string;
    execProgress01: number;
    stompProgress01: number;
    airStompDive01: number;
  }) => void;
  dispose: () => void;
}

export function createPlayerViewmodel(camera: THREE.Camera): PlayerViewmodelController {
  const cameraRig = new THREE.Group();
  camera.add(cameraRig);

  const weaponPivot = new THREE.Group();
  cameraRig.add(weaponPivot);

  const hands = buildGlovedArms(4);
  weaponPivot.add(hands.leftArm, hands.rightArm);

  const legs = buildFirstPersonLegs();

  const gunRigs: Record<PrimaryGunId, BuiltGunRig> = {
    pistol_only: buildTacticalPistol(),
    buria: buildBuriaSmg(),
    vostok: buildVostokShotgun(),
    carbine: buildCarbine(),
  };

  for (const rig of Object.values(gunRigs)) {
    rig.root.visible = false;
    weaponPivot.add(rig.root);
  }

  const swordRig = buildTacticalSword();
  swordRig.root.visible = false;
  weaponPivot.add(swordRig.root);

  const pistolRig = buildTacticalPistol();
  pistolRig.root.visible = false;
  weaponPivot.add(pistolRig.root);

  // Weapon flashlight mounted onto cameraRig (primary maze illumination)
  const flashlight = new THREE.SpotLight(0xfff1dc, 11.5, 56, Math.PI * 0.30, 0.55, 1.15);
  flashlight.position.set(0.14, -0.06, -0.18);
  flashlight.target.position.set(0.02, -0.06, -12);
  cameraRig.add(flashlight);
  cameraRig.add(flashlight.target);

  // Subtle close-range bounce fill so weapon details & stomp boot/face read clearly at <1.5m
  const closeFill = new THREE.PointLight(0xffdfc2, 1.8, 3.8, 1.4);
  closeFill.position.set(0.05, -0.1, -0.35);
  cameraRig.add(closeFill);

  let activeSlot: WeaponSlotId = 'primary';
  let primaryGunId: PrimaryGunId = 'buria';
  let hasVostok = false;

  const swordSwing = createSwingState();
  const rhythm = createInitialRhythmState();
  const swordKin = createSwordViewmodelKinematics();
  const cutHistory: CutVariation[] = [];
  let lastCutLine: CutLine = 'HIGH_FOREHAND';

  let flashTimer = 0;
  let recoilKick = 0;
  let pumpTimer = 0;
  let adsSmooth = 0;
  let smokeTimer = 0;
  let handBlood01 = 0;

  const swordPivot = new THREE.Group();
  weaponPivot.add(swordPivot);
  swordPivot.add(swordRig.root);

  const syncVisibility = () => {
    for (const [id, rig] of Object.entries(gunRigs)) {
      rig.root.visible = activeSlot === 'primary' && id === primaryGunId;
    }
    swordRig.root.visible = activeSlot === 'secondary';
    pistolRig.root.visible = activeSlot === 'secondary' && adsSmooth > 0.04;
  };
  syncVisibility();

  const updateSwordMachine = (dt: number) => {
    if (swordSwing.phase === 'IDLE') return;
    swordSwing.timer += dt;
    const spec = CUT_TIMINGS[swordSwing.line];
    if (swordSwing.phase === 'WINDUP' && swordSwing.timer >= swordSwing.phaseDuration) {
      swordSwing.phase = 'ACTIVE';
      swordSwing.timer = 0;
      swordSwing.phaseDuration = spec.active * swordSwing.cutVar.tempoSkew;
      swordSwing.hitChecked = false;
    } else if (swordSwing.phase === 'ACTIVE' && swordSwing.timer >= swordSwing.phaseDuration) {
      swordSwing.phase = 'FOLLOWTHROUGH';
      swordSwing.timer = 0;
      swordSwing.phaseDuration = spec.followthrough;
    } else if (swordSwing.phase === 'FOLLOWTHROUGH' && swordSwing.timer >= swordSwing.phaseDuration) {
      swordSwing.phase = 'RECOVERY';
      swordSwing.timer = 0;
      swordSwing.phaseDuration = spec.recovery;
    } else if (swordSwing.phase === 'RECOVERY' && swordSwing.timer >= swordSwing.phaseDuration) {
      if (swordSwing.queuedCut) {
        const next = swordSwing.queuedCut;
        swordSwing.queuedCut = null;
        startSwing(next, 1.8);
      } else {
        swordSwing.phase = 'IDLE';
        swordSwing.timer = 0;
      }
    }
  };

  const startSwing = (line: CutLine, dist = 1.8) => {
    const spec = CUT_TIMINGS[line];
    swordSwing.line = line;
    swordSwing.phase = 'WINDUP';
    swordSwing.timer = 0;
    swordSwing.phaseDuration = spec.windup;
    swordSwing.hitChecked = false;
    swordSwing.cutVar = generateUniqueCutVariation(line, dist, 0.25, rhythm.rallyTouches, cutHistory);
    lastCutLine = line;
  };

  return {
    cameraRig,
    weaponPivot,
    flashlight,
    legs,
    hands,
    swordRig,
    pistolRig,
    get activeSlot() {
      return activeSlot;
    },
    get primaryGunId() {
      return primaryGunId;
    },
    get hasVostok() {
      return hasVostok;
    },
    swordSwing,
    rhythm,
    setPrimaryGun(id: PrimaryGunId) {
      primaryGunId = id;
      if (id === 'vostok') hasVostok = true;
      activeSlot = 'primary';
      syncVisibility();
    },
    setActiveSlot(slot: WeaponSlotId) {
      activeSlot = slot;
      syncVisibility();
    },
    triggerSwordSwing(targetDist = 1.8): boolean {
      // Sword swing instantly exits pistol aim (per brief!)
      adsSmooth = 0;
      if (swordSwing.phase === 'IDLE') {
        const next = getNaturalFlowNextCut(lastCutLine);
        startSwing(next, targetDist);
        return true;
      }
      if (swordSwing.phase === 'ACTIVE' || swordSwing.phase === 'FOLLOWTHROUGH') {
        swordSwing.queuedCut = getNaturalFlowNextCut(swordSwing.line);
        return true;
      }
      return false;
    },
    isSwordBlockingActive(): boolean {
      // Earned bullet block: active ONLY during sword swing ACTIVE window!
      return activeSlot === 'secondary' && swordSwing.phase === 'ACTIVE';
    },
    getSwordBladeSegmentWorld(outBase: THREE.Vector3, outTip: THREE.Vector3) {
      swordRig.guardAnchor.getWorldPosition(outBase);
      swordRig.tipAnchor.getWorldPosition(outTip);
    },
    triggerRecoil(amount: number, pumpCycle = false) {
      recoilKick = Math.min(1.6, recoilKick + amount);
      flashTimer = 0.055;
      if (pumpCycle) pumpTimer = 0.42;
    },
    triggerSmokeHeal() {
      smokeTimer = 1.35;
    },
    addHandBlood(delta: number) {
      handBlood01 = Math.min(1, handBlood01 + delta);
    },
    getMuzzleWorldPos(out: THREE.Vector3) {
      if (activeSlot === 'secondary') {
        pistolRig.muzzlePoint.getWorldPosition(out);
      } else {
        gunRigs[primaryGunId].muzzlePoint.getWorldPosition(out);
      }
    },
    update(p) {
      const dt = Math.min(p.dt, 0.05);
      recoilKick = Math.max(0, recoilKick - dt * 7.5);
      flashTimer = Math.max(0, flashTimer - dt);
      pumpTimer = Math.max(0, pumpTimer - dt);
      smokeTimer = Math.max(0, smokeTimer - dt);
      handBlood01 = Math.max(0, handBlood01 - dt * 0.045);

      hands.setBlood01(handBlood01);
      swordRig.setBloodOnBlade(handBlood01);

      const wantPistolAim =
        activeSlot === 'secondary' && p.aimHeld && swordSwing.phase === 'IDLE';
      adsSmooth = THREE.MathUtils.damp(
        adsSmooth,
        wantPistolAim || (activeSlot === 'primary' && p.aimHeld) ? 1 : 0,
        16,
        dt,
      );

      updateSwordMachine(dt);
      syncVisibility();

      // Muzzle flashes
      const flashVal = flashTimer > 0 ? flashTimer / 0.055 : 0;
      for (const [id, rig] of Object.entries(gunRigs)) {
        rig.setFlash(activeSlot === 'primary' && id === primaryGunId ? flashVal : 0);
      }
      pistolRig.setFlash(activeSlot === 'secondary' ? flashVal : 0);

      // VOSTOK pump animation
      if (gunRigs.vostok.setPumpOffset) {
        const pCycle = pumpTimer > 0 ? Math.sin((pumpTimer / 0.42) * Math.PI) * 0.095 : 0;
        gunRigs.vostok.setPumpOffset(pCycle);
      }

      // Flashlight state
      flashlight.intensity = p.flashlightOn ? 11.5 : 0;
      closeFill.intensity = p.stompProgress01 > 0.01 ? 5.2 : p.flashlightOn ? 2.2 : 0.45;

      // Weapon & hands pivot pose (tilts WITH camera during wall-runs!)
      const bobAmp = p.isGrounded ? Math.min(1, p.horizSpeed / 6.5) : 0;
      const bobX = Math.cos(p.stridePhase) * 0.008 * bobAmp;
      const bobY = Math.abs(Math.sin(p.stridePhase)) * -0.011 * bobAmp;
      const wallTiltRoll = p.wallSide * p.wallRunBlend * 0.22;

      // Only upper-body hand executions tuck the held weapon away; leg stomps (face_stomp, air_stomp_dive)
      // keep the held weapon, hands, and sleeves visible for every frame.
      const handExecActive =
        p.execMode === 'grab_hold' ||
        p.execMode === 'head_bash' ||
        p.execMode === 'punch_flurry' ||
        p.execMode === 'knife' ||
        p.execMode === 'choke' ||
        p.execMode === 'corpse_throw';
      if (handExecActive) {
        if (activeSlot === 'primary') {
          for (const rig of Object.values(gunRigs)) {
            rig.root.visible = false;
          }
        } else {
          swordRig.root.visible = false;
          pistolRig.root.visible = false;
        }
      }

      // Sleeves and hands never unload while the player is on foot.
      weaponPivot.visible = true;
      hands.leftArm.visible = true;
      hands.rightArm.visible = true;
      hands.leftSleeve.visible = true;
      hands.rightSleeve.visible = true;
      hands.leftHand.visible = true;
      hands.rightHand.visible = true;

      const stompEnv =
        p.stompProgress01 > 0.001
          ? Math.sin(Math.min(1, p.stompProgress01 * 1.15) * Math.PI)
          : 0;
      const stompWeight = Math.max(stompEnv, THREE.MathUtils.clamp(p.airStompDive01, 0, 1) * 0.65);
      const stompOffsetX = stompWeight * 0.035;
      const stompOffsetY = stompWeight * -0.015;
      const stompOffsetZ = stompWeight * -0.06;
      const stompPitch = stompWeight * -0.08;
      const stompRoll = stompWeight * -0.07;

      if (handExecActive) {
        // Execution hand poses (grab, head bash, punch flurry, knife, choke, throw)
        const u = p.execProgress01;
        weaponPivot.position.set(0, -0.06, -0.26);
        weaponPivot.rotation.set(0, 0, wallTiltRoll);
        hands.knifeMesh.visible = p.execMode === 'knife';
        hands.cigGroup.visible = false;

        if (p.execMode === 'grab_hold') {
          hands.leftArm.position.set(-0.16, -0.14, -0.24);
          hands.rightArm.position.set(0.16, -0.14, -0.24);
          hands.leftArm.rotation.set(0.2, 0.25, 0);
          hands.rightArm.rotation.set(0.2, -0.25, 0);
        } else if (p.execMode === 'head_bash') {
          const slam = Math.sin(u * Math.PI * 3);
          hands.leftArm.position.set(-0.12, -0.1 + slam * 0.08, -0.28 - slam * 0.08);
          hands.rightArm.position.set(0.12, -0.1 + slam * 0.08, -0.28 - slam * 0.08);
          hands.leftArm.rotation.set(-0.2 + slam * 0.35, 0.2, 0);
          hands.rightArm.rotation.set(-0.2 + slam * 0.35, -0.2, 0);
        } else if (p.execMode === 'punch_flurry') {
          const alt = Math.sin(u * Math.PI * 6);
          hands.leftArm.position.set(-0.14, -0.12, -0.22 - Math.max(0, alt) * 0.22);
          hands.rightArm.position.set(0.14, -0.12, -0.22 - Math.max(0, -alt) * 0.22);
          hands.leftArm.rotation.set(0, 0.1, 0);
          hands.rightArm.rotation.set(0, -0.1, 0);
        } else if (p.execMode === 'knife') {
          const stab = Math.sin(u * Math.PI * 6);
          hands.leftArm.position.set(-0.16, -0.14, -0.26);
          hands.leftArm.rotation.set(0.15, 0.22, 0);
          hands.rightArm.position.set(0.14, -0.06 + Math.abs(stab) * 0.06, -0.22 - Math.max(0, stab) * 0.2);
          hands.rightArm.rotation.set(-0.45, -0.15, 0.2);
        } else if (p.execMode === 'choke') {
          const squeeze = Math.sin(u * Math.PI * 4) * 0.015;
          hands.leftArm.position.set(-0.08 + squeeze, -0.08, -0.32);
          hands.rightArm.position.set(0.08 - squeeze, -0.08, -0.32);
          hands.leftArm.rotation.set(0.1, 0.35, 0);
          hands.rightArm.rotation.set(0.1, -0.35, 0);
        } else if (p.execMode === 'corpse_throw') {
          const push = Math.sin(u * Math.PI);
          hands.leftArm.position.set(-0.18, -0.08, -0.2 - push * 0.26);
          hands.rightArm.position.set(0.18, -0.08, -0.2 - push * 0.26);
          hands.leftArm.rotation.set(0.1, 0.12, 0);
          hands.rightArm.rotation.set(0.1, -0.12, 0);
        }
      } else if (activeSlot === 'secondary') {
        hands.knifeMesh.visible = false;
        const aim = adsSmooth;
        weaponPivot.position.set(bobX + stompOffsetX, bobY + stompOffsetY, stompOffsetZ);
        weaponPivot.rotation.set(stompPitch, 0, wallTiltRoll + stompRoll);

        evaluateSwordViewmodelKinematics(
          swordSwing,
          lastCutLine,
          rhythm,
          0,
          p.elapsed,
          0,
          aim,
          swordKin,
        );
        swordPivot.position.set(swordKin.shX + aim * 0.12, swordKin.shY, swordKin.shZ);
        swordPivot.rotation.set(swordKin.shRotX, swordKin.shRotY, swordKin.shRotZ);
        swordRig.bladeGroup.rotation.set(swordKin.wpRotX, swordKin.wpRotY, swordKin.wpRotZ);
        swordRig.setSlashTrail(swordKin.peakSpeed01);

        // Right hand grips sword hilt
        hands.rightArm.position.set(swordPivot.position.x + 0.02, swordPivot.position.y - 0.11, swordPivot.position.z + 0.04);
        hands.rightArm.rotation.set(swordPivot.rotation.x * 0.7, swordPivot.rotation.y * 0.7, swordPivot.rotation.z * 0.5);

        // Left hand draws PM-9 pistol when LT/RMB held, otherwise rests low / smokes
        const pistolUp = aim;
        pistolRig.root.position.set(
          THREE.MathUtils.lerp(-0.24, -0.09, pistolUp),
          THREE.MathUtils.lerp(-0.34, -0.14, pistolUp),
          THREE.MathUtils.lerp(-0.25, -0.44 + recoilKick * 0.04, pistolUp),
        );
        pistolRig.root.rotation.set(recoilKick * 0.14, 0, 0);
        hands.leftArm.position.set(
          pistolRig.root.position.x - 0.02,
          pistolRig.root.position.y - 0.04,
          pistolRig.root.position.z + 0.04,
        );
        hands.leftArm.rotation.set(recoilKick * 0.12, 0.08, 0);
      } else {
        // Primary long gun (BURIA / VOSTOK / CARBINE)
        hands.knifeMesh.visible = false;
        const hipX = 0.18;
        const hipY = -0.19;
        const hipZ = -0.42;
        const adsX = 0.0;
        const adsY = -0.135;
        const adsZ = -0.35;

        const rig = gunRigs[primaryGunId];
        rig.root.position.set(0, 0, 0);
        rig.root.rotation.set(0, 0, 0);

        weaponPivot.position.set(
          THREE.MathUtils.lerp(hipX, adsX, adsSmooth) + bobX + stompOffsetX,
          THREE.MathUtils.lerp(hipY, adsY, adsSmooth) + bobY + stompOffsetY,
          THREE.MathUtils.lerp(hipZ, adsZ, adsSmooth) + recoilKick * 0.055 + stompOffsetZ,
        );
        weaponPivot.rotation.set(recoilKick * 0.09 + stompPitch, 0, wallTiltRoll + stompRoll);

        hands.rightArm.position.set(0.02, -0.06, 0.04);
        hands.rightArm.rotation.set(0, -0.08, 0);
        hands.leftArm.position.set(-0.04, -0.04, -0.22);
        hands.leftArm.rotation.set(0.06, 0.32, -0.1);
      }

      // Cigarette heal visual
      if (smokeTimer > 0) {
        hands.cigGroup.visible = true;
        const drag = Math.sin((smokeTimer / 1.35) * Math.PI);
        hands.cigEmberMat.emissiveIntensity = 2.0 + drag * 4.5;
        hands.leftArm.position.set(-0.08, -0.14 + drag * 0.09, -0.26);
      } else {
        hands.cigGroup.visible = false;
      }

      // Always keep legs VISIBLE (especially during stomps!)
      legs.root.visible = true;
      legs.update({
        dt,
        elapsed: p.elapsed,
        horizSpeed: p.horizSpeed,
        isGrounded: p.isGrounded,
        wallRunBlend: p.wallRunBlend,
        wallSide: p.wallSide,
        stridePhase: p.stridePhase,
        eyeHeight: p.eyeHeight,
        stompProgress01: p.stompProgress01,
        airStompDive01: p.airStompDive01,
      });
    },
    dispose() {
      hands.dispose();
      legs.dispose();
      swordRig.dispose();
      pistolRig.dispose();
      for (const rig of Object.values(gunRigs)) rig.dispose();
    },
  };
}
