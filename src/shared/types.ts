import * as THREE from 'three';

export type GameMode = 'maze' | 'city';

export type WeaponSlotId = 'primary' | 'secondary';
export type PrimaryGunId = 'pistol_only' | 'buria' | 'vostok' | 'carbine';

export type GoreFinisher =
  | 'head_bash'
  | 'punch_flurry'
  | 'knife'
  | 'choke';

export interface ColliderBox {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  wallRunnable?: boolean;
  isGate?: boolean;
  gateGroupId?: string;
  open?: boolean;
  tag?: string;
}

export interface EnemyRayHit {
  key: string;
  kind: 'zombie' | 'shadow_walker' | 'shooter' | 'vehicle';
  dist: number;
  point: THREE.Vector3;
  zone: 'head' | 'chest' | 'limb' | 'body';
  limbName?: 'head' | 'leftArm' | 'rightArm' | 'leftLeg' | 'rightLeg';
}

export interface ExecutionVictimView {
  key: string;
  kind: 'zombie' | 'shadow_walker' | 'shooter';
  x: number;
  y: number;
  z: number;
  headY: number;
  yaw: number;
  alive: boolean;
  downed: boolean;
  freshCorpse: boolean;
  stompCount: number;
  dist: number;
}

export interface PlayerInputState {
  forward: number;
  right: number;
  jumpPressed: boolean;
  crouchHeld: boolean;
  sprintHeld: boolean;
  fireHeld: boolean;
  firePressed: boolean;
  aimHeld: boolean;
  reloadPressed: boolean;
  switchPressed: boolean;
  grabHeld: boolean;
  grabPressed: boolean;
  meleePressed: boolean;
  meleeHeld: boolean;
  flickDir: 'none' | 'up' | 'down' | 'left' | 'right';
  interactPressed: boolean;
  smokePressed: boolean;
  cameraTogglePressed: boolean;
  liftDelta: number;
  driftHeld: boolean;
  leftGunHeld: boolean;
  rightGunHeld: boolean;
  gearPullPressed: boolean;
  respawnPressed: boolean;
}

export interface HudSnapshot {
  mode: GameMode;
  floorNumber: number;
  hp: number;
  maxHp: number;
  cigarettes: number;
  weaponLabel: string;
  ammoInMag: number;
  ammoReserve: string;
  money: number;
  dead: boolean;
  territoryInfo: string;
  inVehicle: boolean;
  elevatorRiding: boolean;
}
