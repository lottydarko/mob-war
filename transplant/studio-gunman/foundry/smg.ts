import * as THREE from 'three';
import type { FoundryMaterialSet } from './materials';
import { createBeveledBox } from './sculpt';

export interface CompactSMG {
  group: THREE.Group;
  /** Firing hand (right) grip attachment frame */
  gripAnchor: THREE.Object3D;
  /** Support hand (left) forend attachment frame */
  forendAnchor: THREE.Object3D;
  /** Collapsed PDW stock buttpad reference */
  stockAnchor: THREE.Object3D;
  /** Barrel muzzle point */
  muzzleAnchor: THREE.Object3D;
  dispose: () => void;
}

/**
 * Builds a realistic compact street submachine gun (MP5K / APC9-inspired profile).
 * Local space: +Z = muzzle forward, +Y = top rail up, +X = right side.
 */
export function createCompactSMG(materials: FoundryMaterialSet): CompactSMG {
  const group = new THREE.Group();
  group.name = 'CompactSMG';

  const geometries: THREE.BufferGeometry[] = [];
  const trackGeom = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  const addPart = (
    geom: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(trackGeom(geom), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  // 1. Stamped/machined upper receiver (+Z: -0.10 to +0.13)
  addPart(createBeveledBox(0.044, 0.052, 0.23, 0.004, 0.006), materials.gunSteel, 0, 0.012, 0.015);

  // Upper receiver top spine + Picatinny rail base
  addPart(createBeveledBox(0.024, 0.012, 0.21, 0.002, 0.002), materials.gunSteel, 0, 0.041, 0.018);

  // Picatinny rail notches via InstancedMesh (14 crisp machined ribs)
  const ribGeom = trackGeom(new THREE.BoxGeometry(0.023, 0.0045, 0.0065));
  const ribCount = 14;
  const railRibs = new THREE.InstancedMesh(ribGeom, materials.gunSteel, ribCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < ribCount; i++) {
    dummy.position.set(0, 0.048, -0.075 + i * 0.014);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    railRibs.setMatrixAt(i, dummy.matrix);
  }
  railRibs.instanceMatrix.needsUpdate = true;
  railRibs.computeBoundingSphere();
  railRibs.castShadow = true;
  group.add(railRibs);

  // Rear diopter drum sight
  addPart(new THREE.CylinderGeometry(0.009, 0.009, 0.016, 12), materials.gunSteel, 0, 0.055, -0.074, 0, 0, Math.PI / 2);
  addPart(createBeveledBox(0.018, 0.016, 0.014, 0.0015, 0.002), materials.gunSteel, 0, 0.052, -0.076);

  // Front hooded sight post
  addPart(new THREE.CylinderGeometry(0.01, 0.01, 0.014, 14, 1, true), materials.gunSteel, 0, 0.052, 0.145, Math.PI / 2, 0, 0);
  addPart(new THREE.BoxGeometry(0.003, 0.012, 0.004), materials.gunSteel, 0, 0.05, 0.145);

  // Ejection port & recessed steel bolt carrier on right side (+X)
  addPart(createBeveledBox(0.005, 0.022, 0.056, 0.001, 0.002), materials.gunBolt, 0.021, 0.014, 0.032);

  // Charging handle tube & cocking knob on left side (-X)
  addPart(new THREE.CylinderGeometry(0.0095, 0.0095, 0.125, 14), materials.gunSteel, 0, 0.026, 0.175, Math.PI / 2, 0, 0);
  addPart(new THREE.CylinderGeometry(0.005, 0.006, 0.024, 10), materials.gunPolymer, -0.021, 0.031, 0.158, 0, 0, Math.PI / 2);

  // 2. Polymer lower receiver & trigger group
  addPart(createBeveledBox(0.04, 0.036, 0.185, 0.003, 0.005), materials.gunPolymer, 0, -0.026, 0.008);

  // Ambidextrous fire selector lever on left side
  addPart(createBeveledBox(0.007, 0.008, 0.02, 0.001, 0.002), materials.gunBolt, -0.022, -0.022, -0.035, -0.35, 0, 0);

  // 3. Textured pistol grip (swept back ~18 degrees for ergonomic wrist alignment)
  addPart(createBeveledBox(0.032, 0.105, 0.044, 0.004, 0.008), materials.gunPolymer, 0, -0.084, -0.054, -0.32, 0, 0);
  // Grip flare baseplate
  addPart(createBeveledBox(0.035, 0.012, 0.048, 0.002, 0.003), materials.gunSteel, 0, -0.132, -0.07, -0.32, 0, 0);

  // Trigger guard & curved steel trigger
  addPart(createBeveledBox(0.014, 0.006, 0.048, 0.001, 0.002), materials.gunPolymer, 0, -0.068, -0.004);
  addPart(createBeveledBox(0.014, 0.026, 0.006, 0.001, 0.002), materials.gunPolymer, 0, -0.054, 0.018);
  addPart(createBeveledBox(0.005, 0.018, 0.006, 0.001, 0.001), materials.gunBolt, 0, -0.052, -0.008, 0.25, 0, 0);

  // 4. Shrouded compact vented forend / handguard (+Z: +0.115 to +0.245)
  addPart(createBeveledBox(0.046, 0.052, 0.132, 0.005, 0.009), materials.gunPolymer, 0, -0.008, 0.18);
  // Hand-stop lip at front underside of forend
  addPart(createBeveledBox(0.026, 0.018, 0.018, 0.002, 0.004), materials.gunPolymer, 0, -0.038, 0.236);
  // Side M-LOK / cooling vents accent
  addPart(createBeveledBox(0.049, 0.014, 0.075, 0.0015, 0.002), materials.gunSteel, 0, -0.006, 0.182);

  // 5. Short barrel + 3-lug / fluted flash suppressor (+Z: +0.245 to +0.345)
  addPart(new THREE.CylinderGeometry(0.011, 0.0115, 0.075, 16), materials.gunSteel, 0, 0.004, 0.275, Math.PI / 2, 0, 0);
  addPart(new THREE.CylinderGeometry(0.0145, 0.0145, 0.038, 12), materials.gunBolt, 0, 0.004, 0.322, Math.PI / 2, 0, 0);

  // 6. Curved 30-round steel stick magazine (extruded curved profile)
  const magShape = new THREE.Shape();
  magShape.moveTo(-0.018, 0);
  magShape.lineTo(0.018, 0);
  magShape.quadraticCurveTo(0.026, -0.09, 0.039, -0.175);
  magShape.lineTo(0.004, -0.182);
  magShape.quadraticCurveTo(-0.008, -0.092, -0.018, 0);

  const magGeom = new THREE.ExtrudeGeometry(magShape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 2,
    curveSegments: 10,
  });
  // Rotate so magazine curve sweeps forward (+Z) and width is along X
  magGeom.translate(0, 0, -0.012);
  magGeom.rotateY(-Math.PI / 2);
  magGeom.computeVertexNormals();
  addPart(magGeom, materials.gunSteel, 0, -0.036, 0.074);

  // Magwell collar
  addPart(createBeveledBox(0.036, 0.026, 0.046, 0.002, 0.004), materials.gunPolymer, 0, -0.042, 0.072);

  // 7. Compact PDW telescoping rails & rubberized buttpad (-Z: -0.10 to -0.27)
  addPart(createBeveledBox(0.046, 0.044, 0.022, 0.003, 0.005), materials.gunSteel, 0, 0.004, -0.104);
  // Left & right sliding steel struts
  addPart(createBeveledBox(0.006, 0.011, 0.165, 0.001, 0.002), materials.gunSteel, -0.021, 0.008, -0.185);
  addPart(createBeveledBox(0.006, 0.011, 0.165, 0.001, 0.002), materials.gunSteel, 0.021, 0.008, -0.185);
  // Rubberized shoulder buttpad
  addPart(createBeveledBox(0.036, 0.092, 0.022, 0.004, 0.006), materials.gunPolymer, 0, -0.024, -0.268);

  // 8. Explicit attachment anchors for IK hands & shoulder pocket
  const gripAnchor = new THREE.Object3D();
  gripAnchor.name = 'SMG_GripAnchor';
  gripAnchor.position.set(0.004, -0.084, -0.056);
  gripAnchor.rotation.set(-0.32, 0, 0);
  group.add(gripAnchor);

  const forendAnchor = new THREE.Object3D();
  forendAnchor.name = 'SMG_ForendAnchor';
  forendAnchor.position.set(-0.004, -0.026, 0.182);
  group.add(forendAnchor);

  const stockAnchor = new THREE.Object3D();
  stockAnchor.name = 'SMG_StockAnchor';
  stockAnchor.position.set(0, -0.024, -0.272);
  group.add(stockAnchor);

  const muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.name = 'SMG_MuzzleAnchor';
  muzzleAnchor.position.set(0, 0.004, 0.345);
  group.add(muzzleAnchor);

  return {
    group,
    gripAnchor,
    forendAnchor,
    stockAnchor,
    muzzleAnchor,
    dispose: () => {
      for (const g of geometries) {
        g.dispose();
      }
    },
  };
}
