import * as THREE from 'three';
import type { FoundryMaterialSet } from './materials';
import { createBeveledBox, createLoftedGeometry, solveTwoBoneIK } from './sculpt';
import { createCompactSMG, type CompactSMG } from './smg';

export interface MobGunmanRig {
  root: THREE.Group;
  smg: CompactSMG;
  update: (elapsed: number, delta: number, paused: boolean) => void;
  dispose: () => void;
}

const _vTarget = new THREE.Vector3();
const _vPole = new THREE.Vector3();
const _vHipWorld = new THREE.Vector3();
const _vShoulderWorld = new THREE.Vector3();
const _qWorld = new THREE.Quaternion();

/**
 * Deforms a high-resolution sphere into a realistic, hard-featured adult male head
 * with square jaw, heavy brow ridge, cheekbones, and recessed orbital sockets.
 */
function createHardMaleHeadGeometry(): THREE.BufferGeometry {
  const geom = new THREE.SphereGeometry(0.098, 40, 32);
  const pos = geom.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Base adult male head aspect: slightly narrower side-to-side, deeper front-to-back, taller
    x *= 0.82;
    y *= 1.16;
    z *= 1.02;

    const absX = Math.abs(x);

    // Flatten temples slightly
    if (y > -0.01 && y < 0.065 && absX > 0.05) {
      x *= 0.94;
    }

    // Back of skull (occipital fullness, slightly flat nape)
    if (z < -0.02 && y < 0.01) {
      z += 0.01 * Math.max(0, -y / 0.1);
    }

    // Heavy square jawline & forward chin (y < 0, z > -0.02)
    if (y < 0.005) {
      const jawT = THREE.MathUtils.clamp(-y / 0.105, 0, 1);
      // Widen jaw angles at sides
      if (z > -0.03 && z < 0.045) {
        x *= 1 + jawT * 0.24;
      }
      // Taper front chin into squared block
      if (z > 0.025) {
        const chinPush = Math.exp(-Math.pow(x / 0.032, 2)) * jawT;
        z += chinPush * 0.024;
        y -= chinPush * 0.006;
      }
      // Flatten underside of jaw
      if (y < -0.088) {
        y = -0.088 + (y + 0.088) * 0.35;
      }
    }

    // Cheekbones (zygomatic prominence)
    const cheekDist = Math.hypot((absX - 0.046) / 0.024, (y + 0.01) / 0.022, (z - 0.056) / 0.032);
    if (cheekDist < 1.2) {
      const w = Math.pow(Math.max(0, 1 - cheekDist / 1.2), 2);
      z += w * 0.014;
      x += Math.sign(x) * w * 0.007;
    }

    // Heavy brow ridge (menacing supraorbital shelf)
    if (z > 0.045 && y > 0.016 && y < 0.048 && absX < 0.058) {
      const browW =
        Math.exp(-Math.pow((y - 0.031) / 0.013, 2)) *
        Math.exp(-Math.pow(absX / 0.046, 2));
      z += browW * 0.015;
    }

    // Deep-set eye sockets (recessed under the brow)
    if (z > 0.04) {
      const eyeSocket = Math.hypot((absX - 0.03) / 0.018, (y - 0.01) / 0.014);
      if (eyeSocket < 1.0) {
        const rec = Math.pow(1 - eyeSocket, 1.5);
        z -= rec * 0.016;
      }
    }

    // Subtle philtrum / mouth mound
    if (z > 0.055 && y < -0.018 && y > -0.072 && absX < 0.036) {
      const mouthW =
        Math.exp(-Math.pow((y + 0.044) / 0.022, 2)) *
        Math.exp(-Math.pow(absX / 0.028, 2));
      z += mouthW * 0.01;
    }

    pos.setXYZ(i, x, y, z);
  }

  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds a close-cropped masculine hair cap with temple tapers and hairline.
 */
function createShortHairGeometry(): THREE.BufferGeometry {
  const geom = new THREE.SphereGeometry(0.1015, 36, 26, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const pos = geom.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    x *= 0.835;
    y *= 1.15;
    z *= 1.025;

    // Pull down at the back of the head (nape) and temples, keep forehead high
    if (z < 0.01) {
      const backFactor = THREE.MathUtils.clamp((-z + 0.01) / 0.1, 0, 1);
      y -= backFactor * 0.042;
    }

    // Sharp cropped hairline across forehead
    if (z > 0.035 && y < 0.055) {
      y = 0.055 + (y - 0.055) * 0.15;
      z -= 0.004;
    }

    // Temple sideburns taper
    const absX = Math.abs(x);
    if (absX > 0.062 && z > -0.02 && z < 0.04 && y < 0.045) {
      y -= 0.018;
      x *= 0.97;
    }

    pos.setXYZ(i, x, y, z);
  }

  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds a realistic heavy leather boot (flush at Y = 0) with lugged sole,
 * heel block, reinforced toe cap, laced vamp, and ankle shaft.
 */
function createBootGroup(
  materials: FoundryMaterialSet,
  sideSign: 1 | -1,
  trackGeom: <T extends THREE.BufferGeometry>(g: T) => T,
): THREE.Group {
  const boot = new THREE.Group();

  // 1. Outsole (flat bottom at y = 0.00)
  const soleShape = new THREE.Shape();
  soleShape.moveTo(-0.044, -0.105);
  soleShape.quadraticCurveTo(-0.052, -0.02, -0.053, 0.06);
  soleShape.quadraticCurveTo(-0.052, 0.155, 0.0, 0.172);
  soleShape.quadraticCurveTo(0.052, 0.155, 0.053, 0.06);
  soleShape.quadraticCurveTo(0.052, -0.02, 0.044, -0.105);
  soleShape.quadraticCurveTo(0, -0.118, -0.044, -0.105);

  const soleGeom = trackGeom(
    new THREE.ExtrudeGeometry(soleShape, {
      depth: 0.02,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 2,
      curveSegments: 8,
    }),
  );
  soleGeom.rotateX(Math.PI / 2);
  // After rotateX(PI/2), Y ranges from ~[-0.023, +0.003]; shift so bottom is exactly 0.000
  soleGeom.computeBoundingBox();
  const minSoleY = soleGeom.boundingBox!.min.y;
  soleGeom.translate(0, -minSoleY, 0);
  const soleMesh = new THREE.Mesh(soleGeom, materials.bootsSole);
  soleMesh.castShadow = true;
  soleMesh.receiveShadow = true;
  boot.add(soleMesh);

  // Raised heel block
  const heelMesh = new THREE.Mesh(
    trackGeom(createBeveledBox(0.088, 0.016, 0.078, 0.003, 0.01)),
    materials.bootsSole,
  );
  heelMesh.position.set(0, 0.012, -0.068);
  heelMesh.castShadow = true;
  heelMesh.receiveShadow = true;
  boot.add(heelMesh);

  // 2. Leather lower vamp & rounded toe cap
  const toeMesh = new THREE.Mesh(
    trackGeom(new THREE.SphereGeometry(0.051, 18, 14)),
    materials.bootsLeather,
  );
  toeMesh.scale.set(0.96, 0.68, 1.38);
  toeMesh.position.set(sideSign * 0.002, 0.048, 0.086);
  toeMesh.castShadow = true;
  toeMesh.receiveShadow = true;
  boot.add(toeMesh);

  // Mid-foot bridge & heel counter
  const vampMesh = new THREE.Mesh(
    trackGeom(createBeveledBox(0.088, 0.064, 0.145, 0.014, 0.024)),
    materials.bootsLeather,
  );
  vampMesh.position.set(0, 0.056, -0.014);
  vampMesh.rotation.x = 0.08;
  vampMesh.castShadow = true;
  vampMesh.receiveShadow = true;
  boot.add(vampMesh);

  // 3. Laced ankle shaft rising up inside pant cuff
  const shaftGeom = trackGeom(
    createLoftedGeometry(
      [
        { y: 0.05, rx: 0.052, rz: 0.065, oz: -0.016, squareness: 0.12 },
        { y: 0.11, rx: 0.049, rz: 0.057, oz: -0.02, squareness: 0.08 },
        { y: 0.19, rx: 0.051, rz: 0.058, oz: -0.022, squareness: 0.05 },
      ],
      18,
    ),
  );
  const shaftMesh = new THREE.Mesh(shaftGeom, materials.bootsLeather);
  shaftMesh.castShadow = true;
  shaftMesh.receiveShadow = true;
  boot.add(shaftMesh);

  // Lacing tongue & cross-laces detail on front of boot
  for (let i = 0; i < 4; i++) {
    const lace = new THREE.Mesh(
      trackGeom(new THREE.CylinderGeometry(0.0028, 0.0028, 0.038, 6)),
      materials.bootsSole,
    );
    lace.rotation.z = Math.PI / 2;
    lace.position.set(0, 0.088 + i * 0.02, 0.04 - i * 0.005);
    boot.add(lace);
  }

  // Soft contact shadow directly under the boot sole
  const contact = new THREE.Mesh(
    trackGeom(new THREE.PlaneGeometry(0.28, 0.38)),
    materials.contactShadow,
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.set(0, 0.002, 0.025);
  boot.add(contact);

  return boot;
}

/**
 * Builds an articulated, sculpted hand (palm + thumb + 4 curled fingers)
 * posed specifically for either the pistol grip or the SMG forend.
 */
function createArticulatedHand(
  materials: FoundryMaterialSet,
  pose: 'grip' | 'forend',
  trackGeom: <T extends THREE.BufferGeometry>(g: T) => T,
): { handGroup: THREE.Group; wristSocket: THREE.Object3D } {
  const handGroup = new THREE.Group();
  const side = pose === 'grip' ? 1 : -1;

  // Wrist bridge ball (connects cleanly to forearm wrist end)
  const wrist = new THREE.Mesh(
    trackGeom(new THREE.SphereGeometry(0.026, 12, 10)),
    materials.skin,
  );
  wrist.scale.set(0.95, 0.85, 0.72);
  handGroup.add(wrist);

  const wristSocket = new THREE.Object3D();
  handGroup.add(wristSocket);

  if (pose === 'grip') {
    // Firing hand (right): wrapped around pistol grip, index extended forward on trigger/guard
    wristSocket.position.set(0.022, 0.034, -0.022);
    wrist.position.copy(wristSocket.position);

    // Palm / metacarpal block wrapping right side & backstrap of grip
    const palm = new THREE.Mesh(
      trackGeom(createBeveledBox(0.024, 0.072, 0.062, 0.007, 0.01)),
      materials.skin,
    );
    palm.position.set(0.017, 0.0, -0.005);
    palm.rotation.set(0.15, 0.05, -0.08);
    palm.castShadow = true;
    handGroup.add(palm);

    // Thumb curled around left/back of pistol grip
    const thumbProx = new THREE.Mesh(
      trackGeom(new THREE.CapsuleGeometry(0.0095, 0.026, 4, 8)),
      materials.skin,
    );
    thumbProx.position.set(-0.01, 0.026, -0.024);
    thumbProx.rotation.set(0.3, 0, 1.15);
    thumbProx.castShadow = true;
    handGroup.add(thumbProx);

    const thumbDist = new THREE.Mesh(
      trackGeom(new THREE.CapsuleGeometry(0.0085, 0.02, 4, 8)),
      materials.skin,
    );
    thumbDist.position.set(-0.02, 0.022, 0.004);
    thumbDist.rotation.set(1.25, 0, 0.35);
    thumbDist.castShadow = true;
    handGroup.add(thumbDist);

    // Index finger resting straight along trigger guard / trigger
    const idxProx = new THREE.Mesh(
      trackGeom(new THREE.CapsuleGeometry(0.008, 0.032, 4, 8)),
      materials.skin,
    );
    idxProx.position.set(0.018, 0.028, 0.036);
    idxProx.rotation.set(1.38, 0, 0.14);
    idxProx.castShadow = true;
    handGroup.add(idxProx);

    const idxDist = new THREE.Mesh(
      trackGeom(new THREE.CapsuleGeometry(0.0072, 0.026, 4, 8)),
      materials.skin,
    );
    idxDist.position.set(0.006, 0.029, 0.064);
    idxDist.rotation.set(1.42, 0, 0.42);
    idxDist.castShadow = true;
    handGroup.add(idxDist);

    // Middle, ring, pinky curled tightly around front of pistol grip
    for (let f = 0; f < 3; f++) {
      const yOff = 0.006 - f * 0.019;
      const prox = new THREE.Mesh(
        trackGeom(new THREE.CapsuleGeometry(0.0082 - f * 0.0006, 0.026, 4, 8)),
        materials.skin,
      );
      prox.position.set(0.007, yOff, 0.026);
      prox.rotation.set(1.5, 0, 0.65);
      prox.castShadow = true;
      handGroup.add(prox);

      const dist = new THREE.Mesh(
        trackGeom(new THREE.CapsuleGeometry(0.0075 - f * 0.0005, 0.024, 4, 8)),
        materials.skin,
      );
      dist.position.set(-0.014, yOff - 0.002, 0.02);
      dist.rotation.set(0.2, 0, 1.5);
      dist.castShadow = true;
      handGroup.add(dist);
    }
  } else {
    // Support hand (left): cupped firmly around bottom & sides of SMG forend
    wristSocket.position.set(-0.036, -0.026, -0.018);
    wrist.position.copy(wristSocket.position);

    // Palm cupping underneath & left side of forend
    const palm = new THREE.Mesh(
      trackGeom(createBeveledBox(0.056, 0.022, 0.072, 0.006, 0.01)),
      materials.skin,
    );
    palm.position.set(-0.005, -0.024, 0.0);
    palm.rotation.set(0.05, 0.1, -0.35);
    palm.castShadow = true;
    handGroup.add(palm);

    // Left side wall of palm
    const palmSide = new THREE.Mesh(
      trackGeom(createBeveledBox(0.02, 0.042, 0.064, 0.006, 0.008)),
      materials.skin,
    );
    palmSide.position.set(-0.028, -0.003, -0.002);
    palmSide.castShadow = true;
    handGroup.add(palmSide);

    // Thumb hooked along left upper edge of handguard (C-clamp ready grip)
    const thumbProx = new THREE.Mesh(
      trackGeom(new THREE.CapsuleGeometry(0.009, 0.028, 4, 8)),
      materials.skin,
    );
    thumbProx.position.set(-0.028, 0.022, 0.015);
    thumbProx.rotation.set(1.25, 0, -0.25);
    thumbProx.castShadow = true;
    handGroup.add(thumbProx);

    const thumbDist = new THREE.Mesh(
      trackGeom(new THREE.CapsuleGeometry(0.008, 0.022, 4, 8)),
      materials.skin,
    );
    thumbDist.position.set(-0.018, 0.032, 0.038);
    thumbDist.rotation.set(1.45, 0, -0.65);
    thumbDist.castShadow = true;
    handGroup.add(thumbDist);

    // 4 fingers wrapped upward around right side (+X) of forend
    for (let f = 0; f < 4; f++) {
      const zOff = 0.026 - f * 0.018;
      const prox = new THREE.Mesh(
        trackGeom(new THREE.CapsuleGeometry(0.008 - f * 0.0004, 0.028, 4, 8)),
        materials.skin,
      );
      prox.position.set(0.026, -0.012, zOff);
      prox.rotation.set(0, 0, -0.45);
      prox.castShadow = true;
      handGroup.add(prox);

      const dist = new THREE.Mesh(
        trackGeom(new THREE.CapsuleGeometry(0.0072 - f * 0.0004, 0.022, 4, 8)),
        materials.skin,
      );
      dist.position.set(0.026, 0.014, zOff);
      dist.rotation.set(0, 0, 0.35);
      dist.castShadow = true;
      handGroup.add(dist);
    }
  }

  void side;
  return { handGroup, wristSocket };
}

/**
 * Builds the complete mob gunman character with sculpted dark street clothing,
 * weathered face, short hair, two-handed ready SMG grip, and organic tense idle.
 */
export function createMobGunman(materials: FoundryMaterialSet): MobGunmanRig {
  const root = new THREE.Group();
  root.name = 'MobGunman';

  const geometries: THREE.BufferGeometry[] = [];
  const trackGeom = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  // =========================================================================
  // 1. PLANTED BOOTS ON FLOOR (Y = 0.00)
  // =========================================================================
  const leftFootGroup = createBootGroup(materials, -1, trackGeom);
  leftFootGroup.position.set(-0.155, 0, 0.165);
  leftFootGroup.rotation.y = -0.1;
  root.add(leftFootGroup);

  const leftAnkleTarget = new THREE.Object3D();
  leftAnkleTarget.position.set(0, 0.115, -0.02);
  leftFootGroup.add(leftAnkleTarget);

  const rightFootGroup = createBootGroup(materials, 1, trackGeom);
  rightFootGroup.position.set(0.185, 0, -0.185);
  rightFootGroup.rotation.y = 0.44;
  root.add(rightFootGroup);

  const rightAnkleTarget = new THREE.Object3D();
  rightAnkleTarget.position.set(0, 0.115, -0.02);
  rightFootGroup.add(rightAnkleTarget);

  // =========================================================================
  // 2. PELVIS, BELT & DARK HEAVY TWILL PANTS
  // =========================================================================
  const pelvisBasePos = new THREE.Vector3(0.01, 0.905, -0.008);
  const pelvisPivot = new THREE.Group();
  pelvisPivot.position.copy(pelvisBasePos);
  pelvisPivot.rotation.set(0.04, 0.34, 0);
  root.add(pelvisPivot);

  // Sculpted trouser hips/pelvis
  const pelvisGeom = trackGeom(
    createLoftedGeometry(
      [
        { y: -0.095, rx: 0.168, rz: 0.112, squareness: 0.14 },
        { y: -0.02, rx: 0.178, rz: 0.122, oz: -0.004, squareness: 0.18 },
        { y: 0.06, rx: 0.17, rz: 0.118, squareness: 0.16 },
        { y: 0.12, rx: 0.158, rz: 0.112, squareness: 0.15 },
      ],
      22,
    ),
  );
  const pelvisMesh = new THREE.Mesh(pelvisGeom, materials.pants);
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  pelvisPivot.add(pelvisMesh);

  // Heavy leather belt & brushed gunmetal buckle
  const beltGeom = trackGeom(
    createLoftedGeometry(
      [
        { y: 0.068, rx: 0.174, rz: 0.124, squareness: 0.18 },
        { y: 0.106, rx: 0.172, rz: 0.123, squareness: 0.18 },
      ],
      22,
    ),
  );
  const beltMesh = new THREE.Mesh(beltGeom, materials.beltLeather);
  beltMesh.castShadow = true;
  pelvisPivot.add(beltMesh);

  const buckleMesh = new THREE.Mesh(
    trackGeom(createBeveledBox(0.054, 0.042, 0.014, 0.003, 0.004)),
    materials.buckleMetal,
  );
  buckleMesh.position.set(0, 0.087, 0.125);
  buckleMesh.castShadow = true;
  pelvisPivot.add(buckleMesh);

  // Spare SMG magazine pouch on left hip
  const magPouch = new THREE.Mesh(
    trackGeom(createBeveledBox(0.028, 0.115, 0.056, 0.004, 0.006)),
    materials.beltLeather,
  );
  magPouch.position.set(-0.182, 0.05, 0.015);
  magPouch.rotation.z = -0.08;
  magPouch.castShadow = true;
  pelvisPivot.add(magPouch);

  // Leg assembly builder (thigh + knee + draped pant calf)
  const thighLen = 0.42;
  const shinLen = 0.41;

  function buildLeg(sideSign: 1 | -1) {
    const hipJoint = new THREE.Group();
    hipJoint.position.set(sideSign * 0.102, -0.022, 0);
    pelvisPivot.add(hipJoint);

    const thighGeom = trackGeom(
      createLoftedGeometry(
        [
          { y: -thighLen + 0.02, rx: 0.072, rz: 0.074, oz: 0.004, squareness: 0.06 },
          { y: -thighLen * 0.72, rx: 0.082, rz: 0.085, oz: 0.005, squareness: 0.08 },
          { y: -thighLen * 0.35, rx: 0.094, rz: 0.098, oz: 0.004, squareness: 0.1 },
          { y: 0.02, rx: 0.098, rz: 0.104, squareness: 0.12 },
        ],
        18,
      ),
    );
    const thighMesh = new THREE.Mesh(thighGeom, materials.pants);
    thighMesh.castShadow = true;
    thighMesh.receiveShadow = true;
    hipJoint.add(thighMesh);

    const kneeJoint = new THREE.Group();
    kneeJoint.position.set(0, -thighLen, 0);
    hipJoint.add(kneeJoint);

    // Knee fabric fold volume
    const kneeCrease = new THREE.Mesh(
      trackGeom(new THREE.SphereGeometry(0.075, 16, 12)),
      materials.pants,
    );
    kneeCrease.scale.set(0.98, 0.9, 1.04);
    kneeCrease.castShadow = true;
    kneeJoint.add(kneeCrease);

    // Pant calf draping down over boot top
    const shinGeom = trackGeom(
      createLoftedGeometry(
        [
          { y: -shinLen + 0.015, rx: 0.068, rz: 0.071, oz: 0.002, squareness: 0.06 },
          { y: -shinLen * 0.76, rx: 0.071, rz: 0.075, oz: -0.003, squareness: 0.06 },
          { y: -shinLen * 0.42, rx: 0.078, rz: 0.082, oz: -0.005, squareness: 0.08 },
          { y: 0.0, rx: 0.073, rz: 0.077, squareness: 0.08 },
        ],
        18,
      ),
    );
    const shinMesh = new THREE.Mesh(shinGeom, materials.pants);
    shinMesh.castShadow = true;
    shinMesh.receiveShadow = true;
    kneeJoint.add(shinMesh);

    return { hipJoint, kneeJoint };
  }

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // =========================================================================
  // 3. SPINE, CHEST & MATTE BLACK STREET JACKET
  // =========================================================================
  const spinePivot = new THREE.Group();
  spinePivot.position.set(0, 0.105, 0);
  spinePivot.rotation.set(0.11, -0.06, 0);
  pelvisPivot.add(spinePivot);

  // Lower jacket waist & ribbed hem hanging cleanly over belt
  const waistJacketGeom = trackGeom(
    createLoftedGeometry(
      [
        { y: -0.055, rx: 0.184, rz: 0.132, squareness: 0.18 },
        { y: -0.015, rx: 0.179, rz: 0.129, squareness: 0.18 },
      ],
      24,
    ),
  );
  const waistHemMesh = new THREE.Mesh(waistJacketGeom, materials.jacketRib);
  waistHemMesh.castShadow = true;
  waistHemMesh.receiveShadow = true;
  spinePivot.add(waistHemMesh);

  const abdomenGeom = trackGeom(
    createLoftedGeometry(
      [
        { y: -0.016, rx: 0.182, rz: 0.132, squareness: 0.18 },
        { y: 0.08, rx: 0.186, rz: 0.136, oz: 0.004, squareness: 0.2 },
        { y: 0.175, rx: 0.198, rz: 0.144, oz: 0.006, squareness: 0.22 },
      ],
      24,
    ),
  );
  const abdomenMesh = new THREE.Mesh(abdomenGeom, materials.jacket);
  abdomenMesh.castShadow = true;
  abdomenMesh.receiveShadow = true;
  spinePivot.add(abdomenMesh);

  const chestPivot = new THREE.Group();
  chestPivot.position.set(0, 0.175, 0);
  chestPivot.rotation.set(0.08, -0.14, 0);
  spinePivot.add(chestPivot);

  // Broad upper torso / street jacket shell (solid build, broad shoulders, heavy chest)
  const chestGeom = trackGeom(
    createLoftedGeometry(
      [
        { y: -0.02, rx: 0.196, rz: 0.142, oz: 0.004, squareness: 0.22 },
        { y: 0.08, rx: 0.214, rz: 0.15, oz: 0.008, squareness: 0.26 },
        { y: 0.18, rx: 0.224, rz: 0.146, oz: 0.006, squareness: 0.28 },
        { y: 0.245, rx: 0.198, rz: 0.125, oz: 0.002, squareness: 0.22 },
        { y: 0.278, rx: 0.105, rz: 0.095, oz: 0.005, squareness: 0.08 },
      ],
      26,
    ),
  );
  const chestMesh = new THREE.Mesh(chestGeom, materials.jacket);
  chestMesh.castShadow = true;
  chestMesh.receiveShadow = true;
  chestPivot.add(chestMesh);

  // Front storm-flap & dark oxidized zipper hardware
  const placket = new THREE.Mesh(
    trackGeom(createBeveledBox(0.042, 0.42, 0.016, 0.003, 0.004)),
    materials.jacket,
  );
  placket.position.set(0, 0.06, 0.146);
  placket.rotation.x = -0.02;
  placket.castShadow = true;
  chestPivot.add(placket);

  const zipperLine = new THREE.Mesh(
    trackGeom(new THREE.BoxGeometry(0.008, 0.39, 0.008)),
    materials.buckleMetal,
  );
  zipperLine.position.set(0, 0.045, 0.154);
  chestPivot.add(zipperLine);

  // Dark charcoal undershirt peeking out at the throat V
  const undershirtV = new THREE.Mesh(
    trackGeom(new THREE.CylinderGeometry(0.072, 0.082, 0.07, 16)),
    materials.undershirt,
  );
  undershirtV.position.set(0, 0.258, 0.022);
  chestPivot.add(undershirtV);

  // Standing folded jacket collar framing neck
  const collarGeom = trackGeom(
    new THREE.CylinderGeometry(0.092, 0.1, 0.068, 22, 1, true, 0.38, Math.PI * 2 - 0.76),
  );
  const collarMat = materials.jacket.clone();
  collarMat.side = THREE.DoubleSide;
  const collarMesh = new THREE.Mesh(collarGeom, collarMat);
  collarMesh.position.set(0, 0.285, 0.008);
  collarMesh.rotation.y = Math.PI;
  collarMesh.castShadow = true;
  chestPivot.add(collarMesh);

  // Subtle jacket chest pocket flaps & shoulder seam welts
  for (const s of [-1, 1]) {
    const pocketWelt = new THREE.Mesh(
      trackGeom(createBeveledBox(0.076, 0.018, 0.012, 0.002, 0.003)),
      materials.jacket,
    );
    pocketWelt.position.set(s * 0.105, 0.145, 0.142);
    pocketWelt.rotation.y = s * 0.22;
    pocketWelt.castShadow = true;
    chestPivot.add(pocketWelt);

    const sidePocket = new THREE.Mesh(
      trackGeom(createBeveledBox(0.016, 0.085, 0.048, 0.003, 0.004)),
      materials.jacket,
    );
    sidePocket.position.set(s * 0.175, -0.055, 0.068);
    sidePocket.rotation.set(0.18, s * 0.28, 0);
    sidePocket.castShadow = true;
    chestPivot.add(sidePocket);
  }

  // =========================================================================
  // 4. NECK, HARD SCULPTED HEAD & SHORT CROPPED HAIR
  // =========================================================================
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.275, 0.012);
  neckPivot.rotation.set(0.11, 0.02, 0);
  chestPivot.add(neckPivot);

  const neckGeom = trackGeom(
    createLoftedGeometry(
      [
        { y: -0.02, rx: 0.07, rz: 0.072, squareness: 0.08 },
        { y: 0.045, rx: 0.062, rz: 0.064, oz: 0.004, squareness: 0.1 },
        { y: 0.1, rx: 0.059, rz: 0.062, oz: 0.006, squareness: 0.1 },
      ],
      18,
    ),
  );
  const neckMesh = new THREE.Mesh(neckGeom, materials.skin);
  neckMesh.castShadow = true;
  neckMesh.receiveShadow = true;
  neckPivot.add(neckMesh);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.125, 0.014);
  // Subtle chin-down focused gaze over the SMG sights
  headPivot.rotation.set(0.06, -0.08, 0);
  neckPivot.add(headPivot);

  const headGeom = trackGeom(createHardMaleHeadGeometry());
  const headMesh = new THREE.Mesh(headGeom, materials.faceSkin);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headPivot.add(headMesh);

  // Short cropped hair cap
  const hairGeom = trackGeom(createShortHairGeometry());
  const hairMesh = new THREE.Mesh(hairGeom, materials.hair);
  hairMesh.position.set(0, 0.003, -0.001);
  hairMesh.castShadow = true;
  hairMesh.receiveShadow = true;
  headPivot.add(hairMesh);

  // Sculpted nasal bridge & tip
  const noseGeom = trackGeom(
    createLoftedGeometry(
      [
        { y: -0.024, rx: 0.014, rz: 0.018, oz: 0.005, squareness: 0.2 },
        { y: -0.008, rx: 0.01, rz: 0.014, oz: 0.007, squareness: 0.25 },
        { y: 0.024, rx: 0.008, rz: 0.009, oz: -0.002, squareness: 0.2 },
      ],
      10,
    ),
  );
  const noseMesh = new THREE.Mesh(noseGeom, materials.faceSkin);
  noseMesh.position.set(0, 0.004, 0.095);
  noseMesh.rotation.x = -0.18;
  noseMesh.castShadow = true;
  headPivot.add(noseMesh);

  // Tight-set lips & clenched jaw mouth line
  const upperLip = new THREE.Mesh(
    trackGeom(createBeveledBox(0.036, 0.007, 0.012, 0.002, 0.003)),
    materials.lips,
  );
  upperLip.position.set(0, -0.043, 0.09);
  headPivot.add(upperLip);

  const lowerLip = new THREE.Mesh(
    trackGeom(createBeveledBox(0.032, 0.008, 0.012, 0.002, 0.003)),
    materials.lips,
  );
  lowerLip.position.set(0, -0.05, 0.089);
  headPivot.add(lowerLip);

  // Deep-set eyes (sclera + dark iris + furrowed brows) & ears
  for (const s of [-1, 1]) {
    const eyeSclera = new THREE.Mesh(
      trackGeom(new THREE.SphereGeometry(0.0115, 14, 12)),
      materials.sclera,
    );
    eyeSclera.position.set(s * 0.029, 0.012, 0.075);
    eyeSclera.scale.set(1.05, 0.8, 0.95);
    headPivot.add(eyeSclera);

    const eyeIris = new THREE.Mesh(
      trackGeom(new THREE.SphereGeometry(0.0062, 12, 10)),
      materials.iris,
    );
    eyeIris.position.set(s * 0.029, 0.012, 0.0825);
    headPivot.add(eyeIris);

    // Furrowed brow ridge
    const brow = new THREE.Mesh(
      trackGeom(createBeveledBox(0.029, 0.0065, 0.012, 0.0018, 0.003)),
      materials.hair,
    );
    brow.position.set(s * 0.029, 0.026, 0.088);
    brow.rotation.set(0.1, s * -0.18, s * -0.12);
    headPivot.add(brow);

    // Ear with helix contour
    const ear = new THREE.Mesh(
      trackGeom(createBeveledBox(0.011, 0.036, 0.022, 0.004, 0.008)),
      materials.skin,
    );
    ear.position.set(s * 0.081, 0.002, -0.008);
    ear.rotation.set(-0.12, s * 0.18, s * 0.1);
    ear.castShadow = true;
    headPivot.add(ear);
  }

  // =========================================================================
  // 5. SUBMACHINE GUN & SHOULDER-TUCKED AIM RIG
  // =========================================================================
  const smg = createCompactSMG(materials);

  const aimRig = new THREE.Group();
  aimRig.position.set(0.032, 0.155, 0.372);
  // Tucked into right shoulder pocket, barrel ready forward & slightly across chest
  aimRig.rotation.set(0.16, -0.34, -0.04);
  chestPivot.add(aimRig);
  aimRig.add(smg.group);

  // Articulated hands attached directly to SMG grip & forend (zero floating!)
  const rightHand = createArticulatedHand(materials, 'grip', trackGeom);
  smg.gripAnchor.add(rightHand.handGroup);

  const leftHand = createArticulatedHand(materials, 'forend', trackGeom);
  smg.forendAnchor.add(leftHand.handGroup);

  // =========================================================================
  // 6. ARMS & JACKET SLEEVES (2-BONE ANALYTICAL IK TO WRIST SOCKETS)
  // =========================================================================
  const upperArmLen = 0.31;
  const forearmLen = 0.28;

  function buildArm(sideSign: 1 | -1) {
    const shoulderJoint = new THREE.Group();
    shoulderJoint.position.set(sideSign * 0.222, 0.215, 0.005);
    chestPivot.add(shoulderJoint);

    // Deltoid jacket shoulder cap
    const shoulderCap = new THREE.Mesh(
      trackGeom(new THREE.SphereGeometry(0.068, 16, 14)),
      materials.jacket,
    );
    shoulderCap.scale.set(0.95, 1.08, 1.02);
    shoulderCap.castShadow = true;
    shoulderCap.receiveShadow = true;
    shoulderJoint.add(shoulderCap);

    // Upper arm sleeve
    const upperSleeveGeom = trackGeom(
      createLoftedGeometry(
        [
          { y: -upperArmLen + 0.01, rx: 0.054, rz: 0.056, squareness: 0.08 },
          { y: -upperArmLen * 0.52, rx: 0.063, rz: 0.066, squareness: 0.1 },
          { y: 0.0, rx: 0.064, rz: 0.067, squareness: 0.1 },
        ],
        16,
      ),
    );
    const upperMesh = new THREE.Mesh(upperSleeveGeom, materials.jacket);
    upperMesh.castShadow = true;
    upperMesh.receiveShadow = true;
    shoulderJoint.add(upperMesh);

    const elbowJoint = new THREE.Group();
    elbowJoint.position.set(0, -upperArmLen, 0);
    shoulderJoint.add(elbowJoint);

    // Elbow fabric bend
    const elbowPad = new THREE.Mesh(
      trackGeom(new THREE.SphereGeometry(0.054, 14, 12)),
      materials.jacket,
    );
    elbowPad.castShadow = true;
    elbowJoint.add(elbowPad);

    // Forearm sleeve (from elbow down to cuffed wrist)
    const forearmSleeveGeom = trackGeom(
      createLoftedGeometry(
        [
          { y: -forearmLen + 0.045, rx: 0.044, rz: 0.044, squareness: 0.08 },
          { y: -forearmLen * 0.45, rx: 0.053, rz: 0.055, squareness: 0.1 },
          { y: 0.0, rx: 0.054, rz: 0.055, squareness: 0.08 },
        ],
        16,
      ),
    );
    const forearmMesh = new THREE.Mesh(forearmSleeveGeom, materials.jacket);
    forearmMesh.castShadow = true;
    forearmMesh.receiveShadow = true;
    elbowJoint.add(forearmMesh);

    // Ribbed cuff at sleeve end
    const cuffMesh = new THREE.Mesh(
      trackGeom(new THREE.CylinderGeometry(0.044, 0.041, 0.026, 16)),
      materials.jacketRib,
    );
    cuffMesh.position.set(0, -forearmLen + 0.044, 0);
    cuffMesh.castShadow = true;
    elbowJoint.add(cuffMesh);

    // Bare skin wrist extending cleanly into hand socket
    const wristStem = new THREE.Mesh(
      trackGeom(new THREE.CylinderGeometry(0.028, 0.025, 0.048, 12)),
      materials.skin,
    );
    wristStem.position.set(0, -forearmLen + 0.02, 0);
    wristStem.castShadow = true;
    elbowJoint.add(wristStem);

    return { shoulderJoint, elbowJoint };
  }

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // =========================================================================
  // 7. INITIAL POSE & ORGANIC TENSE IDLE ANIMATION
  // =========================================================================
  const baseAimPos = aimRig.position.clone();
  const baseAimRot = aimRig.rotation.clone();
  const baseSpineRot = spinePivot.rotation.clone();
  const baseChestRot = chestPivot.rotation.clone();
  const baseNeckRot = neckPivot.rotation.clone();
  const baseHeadRot = headPivot.rotation.clone();
  const basePelvisRot = pelvisPivot.rotation.clone();

  let simTime = 0;

  function applyKinematics(t: number): void {
    // Organic non-harmonic breathing & tense street vigilance
    const breath = Math.sin(t * 1.65) * 0.5 + Math.sin(t * 0.825 + 0.7) * 0.18;
    const weightShift = Math.sin(t * 0.58) * 0.65 + Math.sin(t * 1.13 + 1.4) * 0.35;
    const microSwayX = Math.sin(t * 1.24 + 0.3) * 0.55 + Math.sin(t * 2.17) * 0.25;
    const microSwayY = Math.cos(t * 0.91 + 0.9) * 0.65 + Math.sin(t * 1.79) * 0.25;
    // Subtle isometric muscle tension tremor on the SMG
    const tremor = Math.sin(t * 7.3) * 0.0012 + Math.cos(t * 11.7) * 0.0008;

    // 1. Subtle weight shift in pelvis (boots remain anchored on Y = 0)
    pelvisPivot.position.set(
      pelvisBasePos.x + weightShift * 0.011,
      pelvisBasePos.y - Math.abs(weightShift) * 0.004 + breath * 0.003,
      pelvisBasePos.z + Math.cos(t * 0.72) * 0.006,
    );
    pelvisPivot.rotation.set(
      basePelvisRot.x + breath * 0.008,
      basePelvisRot.y + weightShift * 0.018,
      basePelvisRot.z - weightShift * 0.014,
    );

    // 2. Spine & chest breathing expansion
    spinePivot.rotation.set(
      baseSpineRot.x - breath * 0.016,
      baseSpineRot.y + weightShift * 0.012,
      baseSpineRot.z + weightShift * 0.008,
    );
    chestPivot.rotation.set(
      baseChestRot.x - breath * 0.022,
      baseChestRot.y - weightShift * 0.016,
      baseChestRot.z,
    );

    // 3. Vigilant micro-head scan (eyes stay leveled, chin steady)
    neckPivot.rotation.set(
      baseNeckRot.x + breath * 0.018,
      baseNeckRot.y + Math.sin(t * 0.43 + 0.5) * 0.025,
      baseNeckRot.z,
    );
    headPivot.rotation.set(
      baseHeadRot.x + breath * 0.014 + Math.sin(t * 0.85) * 0.012,
      baseHeadRot.y + Math.sin(t * 0.37 + 1.1) * 0.048,
      baseHeadRot.z + Math.sin(t * 0.61) * 0.012,
    );

    // 4. Tiny gun sway + breathing lift + tension tremor (gun never quite still)
    aimRig.position.set(
      baseAimPos.x + microSwayX * 0.0035,
      baseAimPos.y + breath * 0.005 + microSwayY * 0.0025,
      baseAimPos.z + breath * 0.0025,
    );
    aimRig.rotation.set(
      baseAimRot.x + microSwayY * 0.011 + tremor,
      baseAimRot.y + microSwayX * 0.014 + tremor * 0.8,
      baseAimRot.z + weightShift * 0.01,
    );

    root.updateMatrixWorld(true);

    // 5. Solve Legs IK so planted boots never slide or float
    leftAnkleTarget.getWorldPosition(_vTarget);
    leftLeg.hipJoint.getWorldPosition(_vHipWorld);
    _vPole.set(_vHipWorld.x - 0.14, _vHipWorld.y - 0.18, _vHipWorld.z + 0.65);
    solveTwoBoneIK(leftLeg.hipJoint, leftLeg.kneeJoint, thighLen, shinLen, _vTarget, _vPole, 'down');

    rightAnkleTarget.getWorldPosition(_vTarget);
    rightLeg.hipJoint.getWorldPosition(_vHipWorld);
    _vPole.set(_vHipWorld.x + 0.24, _vHipWorld.y - 0.18, _vHipWorld.z + 0.58);
    solveTwoBoneIK(rightLeg.hipJoint, rightLeg.kneeJoint, thighLen, shinLen, _vTarget, _vPole, 'down');

    // 6. Solve Arms IK directly to the SMG's grip & forend wrist sockets
    rightHand.wristSocket.getWorldPosition(_vTarget);
    rightArm.shoulderJoint.getWorldPosition(_vShoulderWorld);
    _vPole.set(_vShoulderWorld.x + 0.42, _vShoulderWorld.y - 0.45, _vShoulderWorld.z - 0.18);
    solveTwoBoneIK(
      rightArm.shoulderJoint,
      rightArm.elbowJoint,
      upperArmLen,
      forearmLen,
      _vTarget,
      _vPole,
      'down',
    );

    leftHand.wristSocket.getWorldPosition(_vTarget);
    leftArm.shoulderJoint.getWorldPosition(_vShoulderWorld);
    _vPole.set(_vShoulderWorld.x - 0.36, _vShoulderWorld.y - 0.52, _vShoulderWorld.z - 0.08);
    solveTwoBoneIK(
      leftArm.shoulderJoint,
      leftArm.elbowJoint,
      upperArmLen,
      forearmLen,
      _vTarget,
      _vPole,
      'down',
    );

    void _qWorld;
  }

  // Evaluate initial frame so pose is exact on frame 0
  applyKinematics(0);

  return {
    root,
    smg,
    update: (_elapsed: number, delta: number, paused: boolean) => {
      if (!paused) {
        simTime += Math.min(delta, 0.05);
      }
      applyKinematics(simTime);
    },
    dispose: () => {
      collarMat.dispose();
      smg.dispose();
      for (const g of geometries) {
        g.dispose();
      }
    },
  };
}
