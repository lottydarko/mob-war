import * as THREE from 'three';
import type { CollisionWorld } from './physics';
import type { GoreFxSystem } from './gore';
import { BULLET_SWING_BLOCK_RADIUS, closestSegmentSegment } from './swordMechanism';
import type { EnemyRayHit, ExecutionVictimView } from './types';

export interface ArticulatedBody {
  root: THREE.Group;
  pelvis: THREE.Group;
  spine: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  leftForearm: THREE.Group;
  rightArm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  leftShin: THREE.Group;
  rightLeg: THREE.Group;
  rightShin: THREE.Group;
  headMesh: THREE.Mesh;
  leftArmMesh: THREE.Mesh;
  rightArmMesh: THREE.Mesh;
  leftLegMesh: THREE.Mesh;
  rightLegMesh: THREE.Mesh;
  bloodPool: THREE.Mesh;
  gunMesh?: THREE.Group;
  eyeMeshes?: THREE.Mesh[];
  materials: THREE.Material[];
}

export interface ZombieAgent {
  kind: 'zombie';
  key: string;
  gateGroupId?: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  dying: boolean;
  downed: boolean;
  stompCount: number;
  deathTimer: number;
  isSprinter: boolean;
  gaitPhase: number;
  attackCd: number;
  execMode: string;
  execProgress: number;
  severedMask: number; // bit 0=head, 1=Larm, 2=Rarm, 3=Lleg, 4=Rleg
  body: ArticulatedBody;
  thrownActive: boolean;
}

/**
 * Separate Shadow Walker class (NEVER merged with regular zombies).
 * Pure #000000 light-eating material, red glowing eyes, spider-crawl locomotion,
 * red blood, human silhouette revert beat on death before splatter.
 */
export class ShadowWalkerAgent {
  public readonly kind = 'shadow_walker' as const;
  public readonly key: string;
  public readonly gateGroupId?: string;
  public x: number;
  public y: number;
  public z: number;
  public vx = 0;
  public vy = 0;
  public vz = 0;
  public yaw: number;
  public hp = 95;
  public maxHp = 95;
  public alive = true;
  public dying = false;
  public downed = false;
  public stompCount = 0;
  public deathTimer = 0;
  public reverted = false;
  public crawlBlend = 0;
  public gaitPhase = Math.random() * Math.PI * 2;
  public headTwist = 0;
  public attackCd = 0;
  public execMode = 'none';
  public execProgress = 0;
  public severedMask = 0;
  public thrownActive = false;
  public readonly body: ArticulatedBody;

  constructor(key: string, x: number, y: number, z: number, yaw: number, gateGroupId?: string) {
    this.key = key;
    this.x = x;
    this.y = y;
    this.z = z;
    this.yaw = yaw;
    this.gateGroupId = gateGroupId;
    this.body = buildProceduralBody('shadow_walker', Math.random());
    this.body.root.position.set(x, y, z);
    this.body.root.rotation.y = yaw;
  }
}

export interface ShooterAgent {
  kind: 'shooter';
  key: string;
  gateGroupId?: string;
  territoryId?: string;
  x: number;
  y: number;
  z: number;
  homeX: number;
  homeZ: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  dying: boolean;
  downed: boolean;
  stompCount: number;
  deathTimer: number;
  fireCd: number;
  burstLeft: number;
  gaitPhase: number;
  execMode: string;
  execProgress: number;
  severedMask: number;
  thrownActive: boolean;
  body: ArticulatedBody;
}

export interface TeammateAgent {
  kind: 'teammate';
  key: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  alive: boolean;
  fireCd: number;
  gaitPhase: number;
  ridingVehicle: boolean;
  seatIndex: number;
  body: ArticulatedBody;
}

export interface EnemyBullet {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  fromTeammate: boolean;
  damage: number;
}

function buildProceduralBody(
  role: 'zombie' | 'shadow_walker' | 'shooter' | 'teammate',
  seed: number,
): ArticulatedBody {
  const root = new THREE.Group();
  const isWalker = role === 'shadow_walker';
  const isShooter = role === 'shooter';
  const isTeammate = role === 'teammate';

  const skinColor = isWalker
    ? 0x000000
    : isShooter
      ? 0xa48874
      : isTeammate
        ? 0xb5957d
        : 0x6f7568;
  const clothColor = isWalker
    ? 0x000000
    : isShooter
      ? 0x20252d
      : isTeammate
        ? 0x3b4d2b
        : seed > 0.5
          ? 0x3a2f2a
          : 0x2a3136;

  const skinMat: THREE.Material = isWalker
    ? new THREE.MeshBasicMaterial({ color: 0x000000 })
    : new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.78, metalness: 0.05 });

  const clothMat: THREE.Material = isWalker
    ? new THREE.MeshBasicMaterial({ color: 0x000000 })
    : new THREE.MeshStandardMaterial({ color: clothColor, roughness: 0.86, metalness: 0.08 });

  const bootMat: THREE.Material = isWalker
    ? new THREE.MeshBasicMaterial({ color: 0x000000 })
    : new THREE.MeshStandardMaterial({ color: 0x151618, roughness: 0.68, metalness: 0.2 });

  const eyeMat = new THREE.MeshBasicMaterial({
    color: isWalker ? 0xff1616 : isShooter ? 0xff4422 : 0xc8b48c,
  });

  const poolMat = new THREE.MeshStandardMaterial({
    color: 0x5c0605,
    roughness: 0.14,
    metalness: 0.05,
    transparent: true,
    opacity: 0.92,
  });

  const materials: THREE.Material[] = [skinMat, clothMat, bootMat, eyeMat, poolMat];

  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.88, 0);
  root.add(pelvis);

  const pelvisMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.2), clothMat);
  pelvis.add(pelvisMesh);

  const spine = new THREE.Group();
  spine.position.set(0, 0.08, 0);
  pelvis.add(spine);

  const torsoW = role === 'zombie' ? 0.34 : 0.38;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(torsoW, 0.46, 0.22), clothMat);
  torso.position.set(0, 0.24, 0);
  torso.castShadow = !isWalker;
  spine.add(torso);

  if (isShooter || isTeammate) {
    const vestMat = new THREE.MeshStandardMaterial({
      color: isShooter ? 0x14161a : 0x6b5c2e,
      roughness: 0.55,
      metalness: 0.25,
    });
    materials.push(vestMat);
    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.32, 0.25), vestMat);
    vest.position.set(0, 0.28, 0);
    spine.add(vest);
  }

  // Head
  const head = new THREE.Group();
  head.position.set(0, 0.5, 0);
  spine.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.1, 8), skinMat);
  neck.position.set(0, 0.04, 0);
  head.add(neck);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), skinMat);
  headMesh.scale.set(0.92, 1.12, 1.0);
  headMesh.position.set(0, 0.17, 0);
  head.add(headMesh);

  const eyeMeshes: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(isWalker ? 0.022 : 0.015, 8, 8),
      eyeMat,
    );
    eye.position.set(sx * 0.042, 0.185, 0.098);
    head.add(eye);
    eyeMeshes.push(eye);
  }

  if (isShooter) {
    const helmetMat = new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.45, metalness: 0.3 });
    materials.push(helmetMat);
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.128, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
      helmetMat,
    );
    helmet.position.set(0, 0.19, 0);
    head.add(helmet);
  }

  // Arms
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.22, 0.44, 0);
    spine.add(arm);
    const lenScale = role === 'zombie' ? 0.92 + (side < 0 ? seed * 0.22 : (1 - seed) * 0.18) : 1;
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.22 * lenScale, 4, 8), clothMat);
    upper.position.set(0, -0.14 * lenScale, 0);
    arm.add(upper);

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.28 * lenScale, 0);
    arm.add(forearm);

    const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.22 * lenScale, 4, 8), skinMat);
    lower.position.set(0, -0.14 * lenScale, 0);
    forearm.add(lower);

    return { arm, forearm, upper };
  };

  const la = makeArm(-1);
  const ra = makeArm(1);

  let gunMesh: THREE.Group | undefined;
  if (isShooter || isTeammate) {
    gunMesh = new THREE.Group();
    const gunMat = new THREE.MeshStandardMaterial({ color: 0x181a1e, metalness: 0.8, roughness: 0.35 });
    const trimMat = new THREE.MeshBasicMaterial({ color: isShooter ? 0xff2018 : 0x55d470 });
    materials.push(gunMat, trimMat);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.48), gunMat);
    body.position.set(0, 0, 0.18);
    gunMesh.add(body);
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.018, 0.04), trimMat);
    sight.position.set(0, 0.04, 0.12);
    gunMesh.add(sight);
    gunMesh.position.set(0, -0.26, 0.04);
    gunMesh.rotation.x = -Math.PI / 2;
    ra.forearm.add(gunMesh);
  }

  // Legs
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.105, -0.04, 0);
    pelvis.add(leg);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.3, 4, 8), clothMat);
    thigh.position.set(0, -0.21, 0);
    leg.add(thigh);

    const shin = new THREE.Group();
    shin.position.set(0, -0.42, 0);
    leg.add(shin);

    const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.3, 4, 8), clothMat);
    calf.position.set(0, -0.2, 0);
    shin.add(calf);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.22), bootMat);
    boot.position.set(0, -0.4, 0.04);
    shin.add(boot);

    return { leg, shin, thigh };
  };

  const ll = makeLeg(-1);
  const rl = makeLeg(1);

  const bloodPool = new THREE.Mesh(new THREE.CircleGeometry(0.68, 16), poolMat);
  bloodPool.rotation.x = -Math.PI / 2;
  bloodPool.position.set(0, 0.01, 0);
  bloodPool.scale.setScalar(0.01);
  bloodPool.visible = false;
  root.add(bloodPool);

  return {
    root,
    pelvis,
    spine,
    head,
    leftArm: la.arm,
    leftForearm: la.forearm,
    rightArm: ra.arm,
    rightForearm: ra.forearm,
    leftLeg: ll.leg,
    leftShin: ll.shin,
    rightLeg: rl.leg,
    rightShin: rl.shin,
    headMesh,
    leftArmMesh: la.upper,
    rightArmMesh: ra.upper,
    leftLegMesh: ll.thigh,
    rightLegMesh: rl.thigh,
    bloodPool,
    gunMesh,
    eyeMeshes,
    materials,
  };
}

export type AnyEnemy = ZombieAgent | ShadowWalkerAgent | ShooterAgent;

export class CharacterManager {
  public readonly group = new THREE.Group();
  public readonly zombies: ZombieAgent[] = [];
  public readonly shadowWalkers: ShadowWalkerAgent[] = [];
  public readonly shooters: ShooterAgent[] = [];
  public readonly teammates: TeammateAgent[] = [];
  public readonly bullets: EnemyBullet[] = [];
  private nextId = 1;
  private readonly bulletGeo = new THREE.BoxGeometry(0.045, 0.045, 0.65);
  private readonly enemyBulletMat = new THREE.MeshBasicMaterial({ color: 0xff5a28 });
  private readonly teamBulletMat = new THREE.MeshBasicMaterial({ color: 0x70ff88 });
  private readonly swordBaseScratch = new THREE.Vector3();
  private readonly swordTipScratch = new THREE.Vector3();
  private readonly bulletPrevScratch = new THREE.Vector3();
  private readonly bulletCurrScratch = new THREE.Vector3();
  private readonly contactScratch = new THREE.Vector3();
  private readonly segResScratch = { dist: 0, s: 0, t: 0 };

  constructor(
    scene: THREE.Scene,
    private readonly gore: GoreFxSystem,
  ) {
    this.group.name = 'CharacterManager';
    scene.add(this.group);
  }

  public spawnZombie(x: number, y: number, z: number, isSprinter = false, gateGroupId?: string): ZombieAgent {
    const key = `zombie_${this.nextId++}`;
    const body = buildProceduralBody('zombie', Math.random());
    body.root.position.set(x, y, z);
    this.group.add(body.root);
    const ag: ZombieAgent = {
      kind: 'zombie',
      key,
      gateGroupId,
      x,
      y,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: Math.random() * Math.PI * 2,
      hp: isSprinter ? 65 : 85,
      maxHp: isSprinter ? 65 : 85,
      alive: true,
      dying: false,
      downed: false,
      stompCount: 0,
      deathTimer: 0,
      isSprinter,
      gaitPhase: Math.random() * Math.PI * 2,
      attackCd: 0,
      execMode: 'none',
      execProgress: 0,
      severedMask: 0,
      body,
      thrownActive: false,
    };
    this.zombies.push(ag);
    return ag;
  }

  public spawnShadowWalker(x: number, y: number, z: number, gateGroupId?: string): ShadowWalkerAgent {
    const key = `walker_${this.nextId++}`;
    const sw = new ShadowWalkerAgent(key, x, y, z, Math.random() * Math.PI * 2, gateGroupId);
    this.group.add(sw.body.root);
    this.shadowWalkers.push(sw);
    return sw;
  }

  public spawnShooter(
    x: number,
    y: number,
    z: number,
    opts?: { gateGroupId?: string; territoryId?: string; hp?: number },
  ): ShooterAgent {
    const key = `shooter_${this.nextId++}`;
    const body = buildProceduralBody('shooter', Math.random());
    body.root.position.set(x, y, z);
    this.group.add(body.root);
    const hp = opts?.hp ?? 95;
    const sh: ShooterAgent = {
      kind: 'shooter',
      key,
      gateGroupId: opts?.gateGroupId,
      territoryId: opts?.territoryId,
      x,
      y,
      z,
      homeX: x,
      homeZ: z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: Math.random() * Math.PI * 2,
      hp,
      maxHp: hp,
      alive: true,
      dying: false,
      downed: false,
      stompCount: 0,
      deathTimer: 0,
      fireCd: 0.6 + Math.random() * 1.1,
      burstLeft: 0,
      gaitPhase: Math.random() * Math.PI * 2,
      execMode: 'none',
      execProgress: 0,
      severedMask: 0,
      thrownActive: false,
      body,
    };
    this.shooters.push(sh);
    return sh;
  }

  public spawnTeammate(x: number, y: number, z: number, seatIndex = 0): TeammateAgent {
    const key = `mate_${this.nextId++}`;
    const body = buildProceduralBody('teammate', Math.random());
    body.root.position.set(x, y, z);
    this.group.add(body.root);
    const tm: TeammateAgent = {
      kind: 'teammate',
      key,
      x,
      y,
      z,
      yaw: 0,
      hp: 160,
      alive: true,
      fireCd: 0.4,
      gaitPhase: Math.random() * Math.PI * 2,
      ridingVehicle: false,
      seatIndex,
      body,
    };
    this.teammates.push(tm);
    return tm;
  }

  public getAllEnemies(): AnyEnemy[] {
    return [...this.zombies, ...this.shadowWalkers, ...this.shooters];
  }

  public countLivingInGateGroup(gateGroupId: string): number {
    let n = 0;
    for (const z of this.zombies) if (z.gateGroupId === gateGroupId && z.alive && !z.downed) n++;
    for (const w of this.shadowWalkers) if (w.gateGroupId === gateGroupId && w.alive && !w.downed) n++;
    for (const s of this.shooters) if (s.gateGroupId === gateGroupId && s.alive && !s.downed) n++;
    return n;
  }

  public countLivingInTerritory(territoryId: string): number {
    let n = 0;
    for (const s of this.shooters) {
      if (s.territoryId === territoryId && s.alive && !s.downed) n++;
    }
    return n;
  }

  public findEnemyByKey(key: string): AnyEnemy | null {
    for (const z of this.zombies) if (z.key === key) return z;
    for (const w of this.shadowWalkers) if (w.key === key) return w;
    for (const s of this.shooters) if (s.key === key) return s;
    return null;
  }

  public raycastEnemies(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number,
  ): EnemyRayHit | null {
    let best: EnemyRayHit | null = null;
    let bestDist = maxDist;

    const testEnemy = (ag: AnyEnemy) => {
      if (!ag.alive && !ag.downed) return;
      const centerH = ag.downed ? 0.25 : 1.0;
      const radius = ag.downed ? 0.45 : 0.42;
      const cx = ag.x;
      const cy = ag.y + centerH;
      const cz = ag.z;

      const ocx = ox - cx;
      const ocy = oy - cy;
      const ocz = oz - cz;
      const proj = -(ocx * dx + ocy * dy + ocz * dz);
      if (proj < 0 || proj > bestDist) return;

      const px = ox + dx * proj;
      const py = oy + dy * proj;
      const pz = oz + dz * proj;
      const distHoriz = Math.hypot(px - cx, pz - cz);
      const halfH = ag.downed ? 0.3 : 0.92;
      if (distHoriz <= radius && Math.abs(py - cy) <= halfH) {
        bestDist = proj;
        const relY = py - ag.y;
        const zone: EnemyRayHit['zone'] =
          relY > 1.38 ? 'head' : relY > 0.82 ? 'chest' : 'limb';
        const limbName: EnemyRayHit['limbName'] =
          zone === 'head'
            ? 'head'
            : zone === 'limb'
              ? Math.random() < 0.5
                ? 'leftLeg'
                : 'rightLeg'
              : Math.random() < 0.5
                ? 'leftArm'
                : 'rightArm';
        best = {
          key: ag.key,
          kind: ag.kind,
          dist: proj,
          point: new THREE.Vector3(px, py, pz),
          zone,
          limbName,
        };
      }
    };

    for (const z of this.zombies) testEnemy(z);
    for (const w of this.shadowWalkers) testEnemy(w);
    for (const s of this.shooters) testEnemy(s);
    return best;
  }

  /**
   * Apply bullet / sword hit: bullets make zombies FLY and die, blood follows
   * velocity, and heavy/lethal hits dismember joints!
   */
  public applyDamage(
    key: string,
    damage: number,
    dirX: number,
    dirZ: number,
    knockbackSpeed: number,
    upwardLaunch: number,
    dismemberForce: number,
    zone: 'head' | 'chest' | 'limb' | 'body' = 'chest',
    limbName?: 'head' | 'leftArm' | 'rightArm' | 'leftLeg' | 'rightLeg',
  ): { killed: boolean; dismembered: boolean } {
    const ag = this.findEnemyByKey(key);
    if (!ag) return { killed: false, dismembered: false };

    ag.hp -= damage;
    // Bullets make zombies FLY & impart velocity!
    const flyMul = ag.kind === 'zombie' ? 1.15 : 0.68;
    ag.vx += dirX * knockbackSpeed * flyMul;
    ag.vz += dirZ * knockbackSpeed * flyMul;
    if (upwardLaunch > 0 && (ag.hp <= 0 || knockbackSpeed > 11)) {
      ag.vy = Math.max(ag.vy, upwardLaunch * flyMul);
    }

    // Velocity-following blood spray!
    this.gore.spawnVelocityBlood(
      ag.x,
      ag.y + (zone === 'head' ? 1.55 : 1.05),
      ag.z,
      ag.vx + dirX * 3.5,
      ag.vy + 1.4,
      ag.vz + dirZ * 3.5,
      damage > 45 ? 14 : 7,
    );

    let dismembered = false;
    if ((ag.hp <= 0 || dismemberForce >= 0.72) && Math.random() < dismemberForce) {
      dismembered = this.trySeverLimb(ag, limbName ?? (zone === 'head' ? 'head' : 'rightArm'), dirX, dirZ);
    }

    if (ag.hp <= 0 && ag.alive) {
      // Chance for heavy non-head hits to leave enemy DOWNED for face stomping!
      if (zone !== 'head' && damage < 120 && Math.random() < 0.25 && ag.kind !== 'shadow_walker') {
        ag.alive = true;
        ag.downed = true;
        ag.hp = 35;
      } else {
        this.killAgent(ag, dirX, dirZ);
        return { killed: true, dismembered };
      }
    }
    return { killed: false, dismembered };
  }

  private trySeverLimb(
    ag: AnyEnemy,
    limb: 'head' | 'leftArm' | 'rightArm' | 'leftLeg' | 'rightLeg',
    dirX: number,
    dirZ: number,
  ): boolean {
    const bit =
      limb === 'head' ? 1 : limb === 'leftArm' ? 2 : limb === 'rightArm' ? 4 : limb === 'leftLeg' ? 8 : 16;
    if ((ag.severedMask & bit) !== 0) return false;
    ag.severedMask |= bit;

    const targetMesh =
      limb === 'head'
        ? ag.body.head
        : limb === 'leftArm'
          ? ag.body.leftArm
          : limb === 'rightArm'
            ? ag.body.rightArm
            : limb === 'leftLeg'
              ? ag.body.leftLeg
              : ag.body.rightLeg;

    const worldPos = new THREE.Vector3();
    targetMesh.getWorldPosition(worldPos);
    targetMesh.visible = false;

    const chunk = new THREE.Mesh(
      new THREE.CapsuleGeometry(limb === 'head' ? 0.11 : 0.055, limb === 'head' ? 0.06 : 0.28, 4, 8),
      new THREE.MeshStandardMaterial({
        color: ag.kind === 'shadow_walker' ? 0x220404 : 0x5c1816,
        roughness: 0.45,
      }),
    );
    this.gore.spawnSeveredLimb(
      chunk,
      worldPos,
      ag.vx + dirX * 5.5 + (Math.random() - 0.5) * 3,
      4.2 + Math.random() * 2.5,
      ag.vz + dirZ * 5.5 + (Math.random() - 0.5) * 3,
    );
    return true;
  }

  private killAgent(ag: AnyEnemy, dirX: number, dirZ: number): void {
    ag.alive = false;
    ag.dying = true;
    ag.downed = false;
    ag.deathTimer = 0;
    ag.hp = 0;
    if (ag.body.gunMesh) ag.body.gunMesh.visible = false;
    this.gore.spawnVelocityBlood(ag.x, ag.y + 1.1, ag.z, ag.vx + dirX * 4, ag.vy + 1.8, ag.vz + dirZ * 4, 16);
  }

  public findNearestVictim(
    px: number,
    py: number,
    pz: number,
    maxDist: number,
    includeDowned: boolean,
    includeFreshCorpse: boolean,
  ): ExecutionVictimView | null {
    let best: ExecutionVictimView | null = null;
    let bestDist = maxDist;

    const check = (ag: AnyEnemy) => {
      const isFreshCorpse = ag.dying && !ag.downed && ag.deathTimer < 14;
      const valid =
        (ag.alive && (!ag.downed || includeDowned)) ||
        (includeFreshCorpse && isFreshCorpse);
      if (!valid) return;
      if (includeDowned && !ag.downed && !ag.alive) return;
      if (Math.abs(ag.y - py) > 1.8) return;
      const d = Math.hypot(ag.x - px, ag.z - pz);
      if (d < bestDist) {
        bestDist = d;
        best = {
          key: ag.key,
          kind: ag.kind,
          x: ag.x,
          y: ag.y,
          z: ag.z,
          headY: ag.downed ? ag.y + 0.16 : ag.y + 1.56,
          yaw: ag.yaw,
          alive: ag.alive,
          downed: ag.downed,
          freshCorpse: isFreshCorpse,
          stompCount: ag.stompCount,
          dist: d,
        };
      }
    };

    for (const z of this.zombies) check(z);
    for (const w of this.shadowWalkers) check(w);
    for (const s of this.shooters) check(s);
    return best;
  }

  public setExecPose(key: string, mode: string, progress01: number): void {
    const ag = this.findEnemyByKey(key);
    if (!ag) return;
    ag.execMode = mode;
    ag.execProgress = progress01;
  }

  public incrementStomp(key: string): number {
    const ag = this.findEnemyByKey(key);
    if (!ag) return 0;
    ag.stompCount = Math.min(20, ag.stompCount + 1);
    const hx = ag.x - Math.sin(ag.yaw) * 0.72;
    const hz = ag.z - Math.cos(ag.yaw) * 0.72;
    this.gore.spawnVelocityBlood(hx, ag.y + 0.22, hz, 0, 2.2, 0, 14, 2.8);
    this.gore.spawnFloorDecal(hx, ag.y, hz, 0.95);
    return ag.stompCount;
  }

  public throwBody(key: string, dirX: number, dirZ: number, speed: number, upSpeed: number): void {
    const ag = this.findEnemyByKey(key);
    if (!ag) return;
    ag.execMode = 'none';
    ag.alive = false;
    ag.downed = false;
    ag.dying = true;
    ag.thrownActive = true;
    ag.vx = dirX * speed;
    ag.vy = upSpeed;
    ag.vz = dirZ * speed;
  }

  public update(params: {
    dt: number;
    elapsed: number;
    playerPos: THREE.Vector3;
    playerDead: boolean;
    col: CollisionWorld;
    swordBlocking: boolean;
    getSwordSegment: (a: THREE.Vector3, b: THREE.Vector3) => void;
    onPlayerHit: (dmg: number) => void;
    onBulletBlocked: () => void;
  }): void {
    const dt = Math.min(params.dt, 0.05);

    // 1. Update Zombies
    for (const z of this.zombies) {
      this.integrateBodyPhysics(z, dt, params.col);
      if (z.alive && !z.downed && z.execMode === 'none' && !params.playerDead) {
        const dx = params.playerPos.x - z.x;
        const dz = params.playerPos.z - z.z;
        const dist = Math.hypot(dx, dz);
        const speed = z.isSprinter ? 4.4 : 2.35;
        if (dist < 28 && dist > 1.25 && params.col.hasLineOfSight3D(z.x, z.y + 1.1, z.z, params.playerPos.x, params.playerPos.y + 1.2, params.playerPos.z)) {
          z.yaw = Math.atan2(dx, dz);
          const nx = dx / dist;
          const nz = dz / dist;
          const res = params.col.resolveCircleXZ(z.x + nx * speed * dt, z.y, z.z + nz * speed * dt, 0.4, 1.7);
          z.x = res.x;
          z.z = res.z;
          z.gaitPhase += dt * (z.isSprinter ? 13 : 7);
        } else if (dist <= 1.45 && Math.abs(params.playerPos.y - z.y) < 1.5) {
          z.attackCd -= dt;
          if (z.attackCd <= 0) {
            z.attackCd = 0.95;
            params.onPlayerHit(14);
          }
        }
      }
      this.poseAgent(z, dt, params.elapsed);
    }

    // 2. Update Shadow Walkers (separate class: pure black, red eyes, spider-crawl in motion)
    for (const w of this.shadowWalkers) {
      this.integrateBodyPhysics(w, dt, params.col);
      if (w.alive && !w.downed && w.execMode === 'none' && !params.playerDead) {
        const dx = params.playerPos.x - w.x;
        const dz = params.playerPos.z - w.z;
        const dist = Math.hypot(dx, dz);
        const moving = dist < 24 && dist > 1.2;
        w.crawlBlend = THREE.MathUtils.damp(w.crawlBlend, moving ? 1 : 0, 8, dt);
        if (moving) {
          w.yaw = Math.atan2(dx, dz);
          const speed = 3.85;
          const res = params.col.resolveCircleXZ(w.x + (dx / dist) * speed * dt, w.y, w.z + (dz / dist) * speed * dt, 0.38, 1.4);
          w.x = res.x;
          w.z = res.z;
          w.gaitPhase += dt * 14;
          w.headTwist += dt * 5.2;
        } else if (dist <= 1.45 && Math.abs(params.playerPos.y - w.y) < 1.5) {
          w.attackCd -= dt;
          if (w.attackCd <= 0) {
            w.attackCd = 0.85;
            params.onPlayerHit(18);
          }
        }
      }
      // Shadow Walker death law: brief human silhouette revert then red blood pool splatter
      if (w.dying && !w.reverted && w.deathTimer > 0.16) {
        w.reverted = true;
        for (const m of w.body.materials) {
          if (m instanceof THREE.MeshBasicMaterial && m.color.getHex() === 0x000000) {
            m.color.setHex(0x2a1c1c);
          }
        }
      }
      this.poseAgent(w, dt, params.elapsed);
    }

    // 3. Update Enemy Shooters
    for (const s of this.shooters) {
      this.integrateBodyPhysics(s, dt, params.col);
      if (s.alive && !s.downed && s.execMode === 'none' && !params.playerDead) {
        const dx = params.playerPos.x - s.x;
        const dy = params.playerPos.y + 1.35 - (s.y + 1.35);
        const dz = params.playerPos.z - s.z;
        const dist = Math.hypot(dx, dz);
        const hasLos =
          dist < 38 &&
          params.col.hasLineOfSight3D(s.x, s.y + 1.4, s.z, params.playerPos.x, params.playerPos.y + 1.35, params.playerPos.z);

        if (hasLos) {
          s.yaw = Math.atan2(dx, dz);
          if (dist > 11) {
            const res = params.col.resolveCircleXZ(s.x + (dx / dist) * 2.4 * dt, s.y, s.z + (dz / dist) * 2.4 * dt, 0.4, 1.7);
            s.x = res.x;
            s.z = res.z;
            s.gaitPhase += dt * 7;
          }
          s.fireCd -= dt;
          if (s.fireCd <= 0) {
            s.fireCd = s.burstLeft > 0 ? 0.14 : 1.05 + Math.random() * 0.65;
            s.burstLeft = s.burstLeft > 0 ? s.burstLeft - 1 : 2;
            const len = Math.hypot(dx, dy, dz) || 1;
            this.spawnBullet(
              s.x,
              s.y + 1.38,
              s.z,
              dx / len + (Math.random() - 0.5) * 0.04,
              dy / len + (Math.random() - 0.5) * 0.03,
              dz / len + (Math.random() - 0.5) * 0.04,
              32,
              false,
              10,
            );
          }
        }
      }
      this.poseAgent(s, dt, params.elapsed);
    }

    // 4. Update AI Teammates (City mode)
    for (const tm of this.teammates) {
      if (!tm.alive || tm.ridingVehicle) continue;
      let nearestEnemy: AnyEnemy | null = null;
      let nearestD = 32;
      for (const s of this.shooters) {
        if (!s.alive || s.downed) continue;
        const d = Math.hypot(s.x - tm.x, s.z - tm.z);
        if (d < nearestD) {
          nearestD = d;
          nearestEnemy = s;
        }
      }
      if (nearestEnemy) {
        const dx = nearestEnemy.x - tm.x;
        const dz = nearestEnemy.z - tm.z;
        tm.yaw = Math.atan2(dx, dz);
        tm.fireCd -= dt;
        if (tm.fireCd <= 0 && nearestD < 28) {
          tm.fireCd = 0.28 + Math.random() * 0.2;
          const len = Math.hypot(dx, dz) || 1;
          this.spawnBullet(tm.x, tm.y + 1.38, tm.z, dx / len, 0, dz / len, 36, true, 18);
        }
      } else {
        const dx = params.playerPos.x - tm.x;
        const dz = params.playerPos.z - tm.z;
        const d = Math.hypot(dx, dz);
        if (d > 4.2) {
          tm.yaw = Math.atan2(dx, dz);
          const res = params.col.resolveCircleXZ(tm.x + (dx / d) * 3.8 * dt, tm.y, tm.z + (dz / d) * 3.8 * dt, 0.38, 1.7);
          tm.x = res.x;
          tm.z = res.z;
          tm.gaitPhase += dt * 9;
        }
      }
      tm.body.root.position.set(tm.x, tm.y, tm.z);
      tm.body.root.rotation.set(0, tm.yaw, 0);
      tm.body.leftLeg.rotation.x = Math.sin(tm.gaitPhase) * 0.35;
      tm.body.rightLeg.rotation.x = -Math.sin(tm.gaitPhase) * 0.35;
    }

    // 5. Update Bullets + Sword Earned Bullet-Block
    if (params.swordBlocking) {
      params.getSwordSegment(this.swordBaseScratch, this.swordTipScratch);
    }

    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.life -= dt;
      this.bulletPrevScratch.set(b.x, b.y, b.z);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      this.bulletCurrScratch.set(b.x, b.y, b.z);
      b.mesh.position.set(b.x, b.y, b.z);

      // Earned sword bullet block (frozen КЛИНОК radius 0.36m during ACTIVE swing!)
      if (!b.fromTeammate && params.swordBlocking) {
        const res = closestSegmentSegment(
          this.bulletPrevScratch,
          this.bulletCurrScratch,
          this.swordBaseScratch,
          this.swordTipScratch,
          this.contactScratch,
          this.segResScratch,
        );
        if (res.dist <= BULLET_SWING_BLOCK_RADIUS) {
          b.vx = -b.vx;
          b.vz = -b.vz;
          b.fromTeammate = true;
          params.onBulletBlocked();
          continue;
        }
      }

      if (b.fromTeammate) {
        const hit = this.raycastEnemies(
          this.bulletPrevScratch.x,
          this.bulletPrevScratch.y,
          this.bulletPrevScratch.z,
          b.vx / 36,
          b.vy / 36,
          b.vz / 36,
          1.4,
        );
        if (hit) {
          this.applyDamage(hit.key, b.damage, b.vx / 36, b.vz / 36, 7.0, 1.5, 0.3, hit.zone, hit.limbName);
          this.removeBullet(i);
          continue;
        }
      } else if (!params.playerDead) {
        const pDist = Math.hypot(b.x - params.playerPos.x, b.z - params.playerPos.z);
        if (pDist < 0.45 && Math.abs(b.y - (params.playerPos.y + 1.15)) < 0.8) {
          params.onPlayerHit(b.damage);
          this.removeBullet(i);
          continue;
        }
      }

      const wallCheck = params.col.raycast(
        this.bulletPrevScratch.x,
        this.bulletPrevScratch.y,
        this.bulletPrevScratch.z,
        b.vx / 32,
        b.vy / 32,
        b.vz / 32,
        1.1,
      );
      if (wallCheck.hit || b.life <= 0) {
        this.removeBullet(i);
      }
    }
  }

  private spawnBullet(
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    speed: number,
    fromTeammate: boolean,
    damage: number,
  ): void {
    const mesh = new THREE.Mesh(
      this.bulletGeo,
      fromTeammate ? this.teamBulletMat : this.enemyBulletMat,
    );
    mesh.position.set(x, y, z);
    mesh.lookAt(x + dx, y + dy, z + dz);
    this.group.add(mesh);
    this.bullets.push({
      mesh,
      x,
      y,
      z,
      vx: dx * speed,
      vy: dy * speed,
      vz: dz * speed,
      life: 2.2,
      fromTeammate,
      damage,
    });
  }

  private removeBullet(idx: number): void {
    const b = this.bullets[idx];
    this.group.remove(b.mesh);
    this.bullets.splice(idx, 1);
  }

  private integrateBodyPhysics(ag: AnyEnemy, dt: number, col: CollisionWorld): void {
    const floorY = col.getFloorY(ag.x, ag.y + 0.2, ag.z, 0.3);
    if (ag.y > floorY + 0.01 || ag.vy > 0) {
      ag.vy -= 21 * dt;
      ag.y += ag.vy * dt;
      if (ag.y <= floorY) {
        ag.y = floorY;
        ag.vy = 0;
      }
    }
    if (Math.abs(ag.vx) > 0.05 || Math.abs(ag.vz) > 0.05) {
      const nx = ag.x + ag.vx * dt;
      const nz = ag.z + ag.vz * dt;
      const res = col.resolveCircleXZ(nx, ag.y, nz, 0.36, 1.5);
      ag.x = res.x;
      ag.z = res.z;
      if (res.collided) {
        ag.vx *= -0.25;
        ag.vz *= -0.25;
        this.gore.spawnWallDecal(ag.x, ag.y + 0.9, ag.z, res.hitNormalX, res.hitNormalZ, 0.9);
      }

      // Thrown corpse bowling down living enemies!
      if (ag.thrownActive && Math.hypot(ag.vx, ag.vz) > 4.0) {
        for (const other of this.getAllEnemies()) {
          if (other.key === ag.key || !other.alive || other.downed) continue;
          if (Math.hypot(other.x - ag.x, other.z - ag.z) < 0.85) {
            other.downed = true;
            other.hp = Math.min(other.hp, 30);
            other.vx += ag.vx * 0.45;
            other.vz += ag.vz * 0.45;
            this.gore.spawnVelocityBlood(other.x, other.y + 0.9, other.z, other.vx, 2.0, other.vz, 8);
          }
        }
      }

      // Velocity-following blood spray while flying!
      if (Math.hypot(ag.vx, ag.vy, ag.vz) > 3.5 && Math.random() < dt * 28) {
        this.gore.spawnVelocityBlood(ag.x, ag.y + 0.9, ag.z, ag.vx, ag.vy, ag.vz, 2, 1.2);
      }

      const damp = Math.exp((ag.y > floorY + 0.05 ? -1.4 : -6.0) * dt);
      ag.vx *= damp;
      ag.vz *= damp;
    } else {
      ag.thrownActive = false;
    }
  }

  private poseAgent(ag: AnyEnemy, dt: number, elapsed: number): void {
    const B = ag.body;
    B.root.position.set(ag.x, ag.y, ag.z);
    B.root.rotation.set(0, ag.yaw, 0);

    if (ag.execMode === 'downed_stomp' || ag.downed) {
      // Supine on floor, face upward for visible boot-on-face stomp!
      B.pelvis.position.set(0, 0.14, 0);
      B.pelvis.rotation.set(-Math.PI / 2, 0, 0);
      B.spine.rotation.set(0, 0, 0);
      const jolt = ag.execMode === 'downed_stomp' && ag.execProgress > 0.4 ? Math.sin(ag.execProgress * 28) * 0.12 : 0;
      B.head.rotation.set(jolt, Math.sin(elapsed * 2) * 0.12, 0);
      B.leftArm.rotation.set(0.2, 0, -0.5);
      B.rightArm.rotation.set(0.2, 0, 0.5);
      B.leftLeg.rotation.set(0.1, 0, -0.14);
      B.rightLeg.rotation.set(0.1, 0, 0.14);
      if (ag.stompCount > 0) {
        B.bloodPool.visible = true;
        B.bloodPool.scale.setScalar(Math.min(1.5, 0.4 + ag.stompCount * 0.12));
      }
      return;
    }

    if (ag.dying) {
      ag.deathTimer += dt;
      const u = Math.min(1, ag.deathTimer / 0.42);
      B.pelvis.position.set(0, THREE.MathUtils.lerp(0.88, 0.14, u), 0);
      B.pelvis.rotation.set(-Math.PI * 0.5 * u, 0, 0.12 * u);
      B.leftArm.rotation.set(0, 0, -0.6 * u);
      B.rightArm.rotation.set(0, 0, 0.6 * u);
      const allowPool = ag.kind !== 'shadow_walker' || ag.reverted;
      if (allowPool && u > 0.35) {
        B.bloodPool.visible = true;
        B.bloodPool.scale.setScalar(THREE.MathUtils.lerp(0.05, 1.05, (u - 0.35) / 0.65));
      }
      return;
    }

    if (ag.execMode !== 'none') {
      const shake = Math.sin(elapsed * 28) * 0.14;
      B.pelvis.position.set(0, 0.88, 0);
      B.pelvis.rotation.set(0, 0, 0);
      B.spine.rotation.set(0.12, shake, 0);
      B.head.rotation.set(shake * 1.4, 0, shake);
      B.leftArm.rotation.set(-0.9, 0, -0.35);
      B.rightArm.rotation.set(-0.9, 0, 0.35);
      return;
    }

    if (ag.kind === 'shadow_walker') {
      const c = ag.crawlBlend;
      const sc = Math.sin(ag.gaitPhase);
      B.pelvis.position.set(0, THREE.MathUtils.lerp(0.88, 0.38, c), 0);
      B.pelvis.rotation.set(THREE.MathUtils.lerp(0, 1.15, c), 0, 0);
      B.spine.rotation.set(THREE.MathUtils.lerp(0.25, 0.35, c), Math.sin(ag.gaitPhase * 0.5) * 0.18, 0);
      B.head.rotation.set(-0.7 * c, Math.sin(ag.headTwist) * 0.65, 0);
      B.leftArm.rotation.set(THREE.MathUtils.lerp(-0.3, -1.6 + sc * 0.55, c), 0, -0.38 * c);
      B.rightArm.rotation.set(THREE.MathUtils.lerp(-0.3, -1.6 - sc * 0.55, c), 0, 0.38 * c);
      B.leftLeg.rotation.set(sc * 0.52, 0, -0.28 * c);
      B.rightLeg.rotation.set(-sc * 0.52, 0, 0.28 * c);
      B.leftShin.rotation.set(0.65 * c, 0, 0);
      B.rightShin.rotation.set(0.65 * c, 0, 0);
      return;
    }

    const s = Math.sin(ag.gaitPhase);
    B.pelvis.position.set(0, 0.88, 0);
    B.pelvis.rotation.set(0, 0, 0);
    B.leftLeg.rotation.set(s * 0.42, 0, 0);
    B.rightLeg.rotation.set(-s * 0.42, 0, 0);
    B.leftShin.rotation.set(Math.max(0, -s) * 0.45, 0, 0);
    B.rightShin.rotation.set(Math.max(0, s) * 0.45, 0, 0);

    if (ag.kind === 'zombie') {
      B.spine.rotation.set(0.28, 0, Math.sin(elapsed * 2 + ag.x) * 0.06);
      B.leftArm.rotation.set(-1.35 + s * 0.15, 0, -0.1);
      B.rightArm.rotation.set(-1.35 - s * 0.15, 0, 0.1);
    } else {
      B.spine.rotation.set(0.05, 0, 0);
      B.rightArm.rotation.set(-1.38, -0.12, 0);
      B.leftArm.rotation.set(-1.18, 0.35, 0);
    }
  }

  public clearAll(): void {
    for (const z of this.zombies) this.disposeBody(z.body);
    for (const w of this.shadowWalkers) this.disposeBody(w.body);
    for (const s of this.shooters) this.disposeBody(s.body);
    for (const t of this.teammates) this.disposeBody(t.body);
    for (const b of this.bullets) this.group.remove(b.mesh);
    this.zombies.length = 0;
    this.shadowWalkers.length = 0;
    this.shooters.length = 0;
    this.teammates.length = 0;
    this.bullets.length = 0;
  }

  private disposeBody(b: ArticulatedBody): void {
    this.group.remove(b.root);
    for (const m of b.materials) m.dispose();
  }
}
