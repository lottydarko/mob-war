import * as THREE from 'three';
import type { FoundryTextureSet } from './textures';

export interface FoundryMaterialSet {
  jacket: THREE.MeshPhysicalMaterial;
  jacketRib: THREE.MeshStandardMaterial;
  undershirt: THREE.MeshStandardMaterial;
  pants: THREE.MeshStandardMaterial;
  beltLeather: THREE.MeshStandardMaterial;
  buckleMetal: THREE.MeshStandardMaterial;
  bootsLeather: THREE.MeshStandardMaterial;
  bootsSole: THREE.MeshStandardMaterial;
  skin: THREE.MeshPhysicalMaterial;
  faceSkin: THREE.MeshPhysicalMaterial;
  lips: THREE.MeshStandardMaterial;
  sclera: THREE.MeshStandardMaterial;
  iris: THREE.MeshPhysicalMaterial;
  hair: THREE.MeshStandardMaterial;
  gunSteel: THREE.MeshPhysicalMaterial;
  gunBolt: THREE.MeshStandardMaterial;
  gunPolymer: THREE.MeshStandardMaterial;
  floor: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createFoundryMaterials(tex: FoundryTextureSet): FoundryMaterialSet {
  const materials: THREE.Material[] = [];
  const track = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Matte black street jacket: distinct dark slate-black with slight waxed sheen
  const jacket = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.jacketMap,
      bumpMap: tex.jacketBump,
      bumpScale: 0.008,
      roughnessMap: tex.jacketRoughness,
      roughness: 0.72,
      metalness: 0.04,
      sheen: 0.28,
      sheenRoughness: 0.75,
      sheenColor: new THREE.Color(0x2d333d),
    }),
  );

  const jacketRib = track(
    new THREE.MeshStandardMaterial({
      color: 0x16171b,
      roughness: 0.88,
      metalness: 0.0,
    }),
  );

  const undershirt = track(
    new THREE.MeshStandardMaterial({
      color: 0x24272d,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  // Darker pants: visibly deeper matte charcoal-black than the jacket
  const pants = track(
    new THREE.MeshStandardMaterial({
      color: 0xd8dce4,
      map: tex.pantsMap,
      bumpMap: tex.pantsBump,
      bumpScale: 0.006,
      roughness: 0.87,
      metalness: 0.02,
    }),
  );

  const beltLeather = track(
    new THREE.MeshStandardMaterial({
      color: 0x1a1512,
      roughness: 0.54,
      metalness: 0.05,
    }),
  );

  const buckleMetal = track(
    new THREE.MeshStandardMaterial({
      color: 0x5c626d,
      roughness: 0.32,
      metalness: 0.88,
    }),
  );

  // Worn dark leather boots: lower roughness than pants/jacket for distinct leather catchlight
  const bootsLeather = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex.bootsMap,
      bumpMap: tex.bootsBump,
      bumpScale: 0.007,
      roughness: 0.44,
      metalness: 0.08,
    }),
  );

  const bootsSole = track(
    new THREE.MeshStandardMaterial({
      color: 0x101012,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  // Weathered street skin: distinct warm-olive tone with subtle oil sheen
  const skin = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.skinMap,
      bumpMap: tex.skinBump,
      bumpScale: 0.0025,
      roughness: 0.62,
      metalness: 0.0,
      sheen: 0.16,
      sheenRoughness: 0.65,
      sheenColor: new THREE.Color(0xc48b78),
    }),
  );

  const faceSkin = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.faceStubbleMap,
      bumpMap: tex.skinBump,
      bumpScale: 0.003,
      roughness: 0.6,
      metalness: 0.0,
      sheen: 0.16,
      sheenRoughness: 0.65,
      sheenColor: new THREE.Color(0xb88472),
    }),
  );

  const lips = track(
    new THREE.MeshStandardMaterial({
      color: 0x866156,
      roughness: 0.58,
      metalness: 0.0,
    }),
  );

  const sclera = track(
    new THREE.MeshStandardMaterial({
      color: 0xc8c5be,
      roughness: 0.35,
      metalness: 0.0,
    }),
  );

  const iris = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x1e1612,
      roughness: 0.08,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    }),
  );

  // Short cropped hair: matte dark espresso-charcoal
  const hair = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex.hairMap,
      bumpMap: tex.hairBump,
      bumpScale: 0.006,
      roughness: 0.89,
      metalness: 0.0,
    }),
  );

  // Compact SMG materials
  const gunSteel = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.gunSteelMap,
      roughness: 0.33,
      metalness: 0.88,
      anisotropy: 0.55,
    }),
  );

  const gunBolt = track(
    new THREE.MeshStandardMaterial({
      color: 0x525864,
      roughness: 0.24,
      metalness: 0.92,
    }),
  );

  const gunPolymer = track(
    new THREE.MeshStandardMaterial({
      color: 0x141518,
      bumpMap: tex.gunPolymerBump,
      bumpScale: 0.004,
      roughness: 0.78,
      metalness: 0.06,
    }),
  );

  const floor = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex.floorMap,
      roughnessMap: tex.floorRoughness,
      roughness: 0.82,
      metalness: 0.06,
    }),
  );

  const contactShadow = track(
    new THREE.MeshBasicMaterial({
      map: tex.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.82,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  return {
    jacket,
    jacketRib,
    undershirt,
    pants,
    beltLeather,
    buckleMetal,
    bootsLeather,
    bootsSole,
    skin,
    faceSkin,
    lips,
    sclera,
    iris,
    hair,
    gunSteel,
    gunBolt,
    gunPolymer,
    floor,
    contactShadow,
    dispose: () => {
      for (const m of materials) {
        m.dispose();
      }
    },
  };
}
