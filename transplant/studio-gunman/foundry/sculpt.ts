import * as THREE from 'three';

export interface LoftSection {
  y: number;
  rx: number;
  rz: number;
  ox?: number;
  oz?: number;
  /** Optional flattening factor on +Z (front) or -Z (back), 0 = ellipse, >0 = squared */
  squareness?: number;
  /** Slight twist around Y in radians */
  twist?: number;
}

/**
 * Builds a closed, smooth UV-mapped lofted BufferGeometry from anatomical cross-sections.
 * Enables sculpted clothing folds, muscular tapers, and realistic torso/limb silhouettes
 * without primitive cylinder/capsule look.
 */
export function createLoftedGeometry(
  sections: LoftSection[],
  radialSegments = 20,
  capBottom = true,
  capTop = true,
): THREE.BufferGeometry {
  const ringCount = sections.length;
  const cols = radialSegments + 1;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const yMin = sections[0].y;
  const yMax = sections[ringCount - 1].y;
  const ySpan = Math.max(0.0001, yMax - yMin);

  for (let r = 0; r < ringCount; r++) {
    const s = sections[r];
    const ox = s.ox ?? 0;
    const oz = s.oz ?? 0;
    const sq = s.squareness ?? 0;
    const twist = s.twist ?? 0;
    const v = (s.y - yMin) / ySpan;

    for (let c = 0; c <= radialSegments; c++) {
      const u = c / radialSegments;
      const theta = u * Math.PI * 2 + twist;
      let cx = Math.cos(theta);
      let cz = Math.sin(theta);

      if (sq > 0) {
        const exp = 1 - sq * 0.45;
        cx = Math.sign(cx) * Math.pow(Math.abs(cx), exp);
        cz = Math.sign(cz) * Math.pow(Math.abs(cz), exp);
      }

      positions.push(ox + cx * s.rx, s.y, oz + cz * s.rz);
      uvs.push(u, v);
    }
  }

  for (let r = 0; r < ringCount - 1; r++) {
    for (let c = 0; c < radialSegments; c++) {
      const a = r * cols + c;
      const b = a + cols;
      const d = a + 1;
      const e = b + 1;
      // Outward CCW winding
      indices.push(a, d, b);
      indices.push(d, e, b);
    }
  }

  if (capBottom && sections[0].rx > 0.001) {
    const s0 = sections[0];
    const centerIdx = positions.length / 3;
    positions.push(s0.ox ?? 0, s0.y, s0.oz ?? 0);
    uvs.push(0.5, 0);
    for (let c = 0; c < radialSegments; c++) {
      indices.push(centerIdx, c, c + 1);
    }
  }

  if (capTop && sections[ringCount - 1].rx > 0.001) {
    const sTop = sections[ringCount - 1];
    const centerIdx = positions.length / 3;
    const base = (ringCount - 1) * cols;
    positions.push(sTop.ox ?? 0, sTop.y, sTop.oz ?? 0);
    uvs.push(0.5, 1);
    for (let c = 0; c < radialSegments; c++) {
      indices.push(centerIdx, base + c + 1, base + c);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Creates a rounded extruded box/plate with crisp chamfered edges so mechanical
 * and leather parts catch cold key/rim highlights realistically.
 */
export function createBeveledBox(
  width: number,
  height: number,
  depth: number,
  bevel = 0.004,
  cornerRadius = 0.004,
): THREE.ExtrudeGeometry {
  const hw = Math.max(0.002, width / 2 - bevel);
  const hh = Math.max(0.002, height / 2 - bevel);
  const r = Math.min(cornerRadius, hw * 0.85, hh * 0.85);

  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const extrudeDepth = Math.max(0.002, depth - bevel * 2);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeDepth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geom.center();
  geom.computeVertexNormals();
  return geom;
}

/**
 * Solves exact 2-bone analytical Inverse Kinematics (Law of Cosines) in world space
 * and sets rootBone and midBone rotations so the end effector reaches targetWorld
 * with zero gap and consistent pole-vector bend direction.
 */
const _vRoot = new THREE.Vector3();
const _vTarget = new THREE.Vector3();
const _vPole = new THREE.Vector3();
const _vDir = new THREE.Vector3();
const _vSide = new THREE.Vector3();
const _vNegSide = new THREE.Vector3();
const _vBendDir = new THREE.Vector3();
const _vElbow = new THREE.Vector3();
const _vLocalDir = new THREE.Vector3();
const _vNegDir = new THREE.Vector3();
const _vAxisY = new THREE.Vector3(0, 1, 0);
const _vAxisNegY = new THREE.Vector3(0, -1, 0);
const _mWorldInv = new THREE.Matrix4();
const _qParentWorld = new THREE.Quaternion();
const _qDesiredWorld = new THREE.Quaternion();
const _qLocal = new THREE.Quaternion();
const _mBasis = new THREE.Matrix4();

export function solveTwoBoneIK(
  rootJoint: THREE.Object3D,
  midJoint: THREE.Object3D,
  len1: number,
  len2: number,
  targetWorld: THREE.Vector3,
  poleWorld: THREE.Vector3,
  boneAxis: 'down' | 'up' = 'down',
): void {
  rootJoint.parent?.updateWorldMatrix(true, false);
  rootJoint.getWorldPosition(_vRoot);

  _vTarget.copy(targetWorld);
  _vDir.subVectors(_vTarget, _vRoot);
  const rawDist = _vDir.length();
  if (rawDist < 1e-5) return;

  const minDist = Math.abs(len1 - len2) + 0.005;
  const maxDist = len1 + len2 - 0.002;
  const dist = THREE.MathUtils.clamp(rawDist, minDist, maxDist);
  _vDir.divideScalar(rawDist);

  // Law of cosines for upper-bone angle from root->target line
  const cosAlpha = THREE.MathUtils.clamp(
    (len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist),
    -1,
    1,
  );
  const sinAlpha = Math.sqrt(Math.max(0, 1 - cosAlpha * cosAlpha));

  // Orthogonal pole direction perpendicular to root->target
  _vPole.subVectors(poleWorld, _vRoot);
  _vBendDir.copy(_vPole).addScaledVector(_vDir, -_vPole.dot(_vDir));
  if (_vBendDir.lengthSq() < 1e-6) {
    _vBendDir.set(0, 0, -1);
  } else {
    _vBendDir.normalize();
  }

  // Exact world position of midJoint (elbow or knee)
  _vElbow
    .copy(_vRoot)
    .addScaledVector(_vDir, len1 * cosAlpha)
    .addScaledVector(_vBendDir, len1 * sinAlpha);

  // Orient rootJoint so its bone axis points toward _vElbow, keeping det = +1
  const localAim = boneAxis === 'down' ? _vAxisNegY : _vAxisY;
  _vLocalDir.subVectors(_vElbow, _vRoot).normalize();
  _vSide.crossVectors(_vLocalDir, _vBendDir).normalize();
  const orthoBend = _vPole.crossVectors(_vSide, _vLocalDir).normalize();

  if (boneAxis === 'down') {
    _vNegSide.copy(_vSide).negate();
    _vNegDir.copy(_vLocalDir).negate();
    _mBasis.makeBasis(_vNegSide, _vNegDir, orthoBend);
  } else {
    _mBasis.makeBasis(_vSide, _vLocalDir, orthoBend);
  }
  _qDesiredWorld.setFromRotationMatrix(_mBasis);

  if (rootJoint.parent) {
    rootJoint.parent.getWorldQuaternion(_qParentWorld);
    _qLocal.copy(_qParentWorld).invert().multiply(_qDesiredWorld);
    rootJoint.quaternion.copy(_qLocal);
  } else {
    rootJoint.quaternion.copy(_qDesiredWorld);
  }

  rootJoint.updateMatrixWorld(true);

  // Orient midJoint so its bone axis points directly from midJoint world pos to targetWorld
  midJoint.getWorldPosition(_vElbow);
  _vDir.subVectors(_vTarget, _vElbow).normalize();
  _mWorldInv.copy(rootJoint.matrixWorld).invert();
  _vLocalDir.copy(_vDir).transformDirection(_mWorldInv).normalize();

  _qLocal.setFromUnitVectors(localAim, _vLocalDir);
  midJoint.quaternion.copy(_qLocal);
  midJoint.updateMatrixWorld(true);
}
