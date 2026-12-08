import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createMobGunman } from './character';
import { createFoundryMaterials } from './materials';
import { createFoundryTextures } from './textures';

export type CameraPresetId = 'threeQuarter' | 'front' | 'weapon' | 'head' | 'profile' | 'back';

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'threeQuarter',
    label: '3/4 Stance',
    position: [1.18, 1.3, 2.38],
    target: [0.02, 0.96, 0.04],
  },
  {
    id: 'front',
    label: 'Front',
    position: [0.0, 1.18, 2.55],
    target: [0.02, 0.96, 0.04],
  },
  {
    id: 'weapon',
    label: 'SMG & Grip',
    position: [0.62, 1.34, 1.04],
    target: [0.04, 1.24, 0.24],
  },
  {
    id: 'head',
    label: 'Face & Hair',
    position: [0.34, 1.66, 0.72],
    target: [0.01, 1.62, 0.06],
  },
  {
    id: 'profile',
    label: 'Profile',
    position: [-2.45, 1.18, 0.2],
    target: [0.0, 0.96, 0.02],
  },
  {
    id: 'back',
    label: 'Rear',
    position: [-0.4, 1.24, -2.52],
    target: [0.0, 0.96, 0.0],
  },
];

export interface FoundryViewportProps {
  activePreset: CameraPresetId;
  presetNonce: number;
  idlePaused: boolean;
  autoOrbit: boolean;
  keyLightAzimuthDeg: number;
}

const _camPosTarget = new THREE.Vector3();
const _orbitTarget = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export function FoundryViewport({
  activePreset,
  presetNonce,
  idlePaused,
  autoOrbit,
  keyLightAzimuthDeg,
}: FoundryViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const stateRef = useRef({
    idlePaused,
    autoOrbit,
    keyLightAzimuthDeg,
    transitionActive: false,
    targetCamPos: new THREE.Vector3(...CAMERA_PRESETS[0].position),
    targetLookAt: new THREE.Vector3(...CAMERA_PRESETS[0].target),
  });

  // Sync latest React props without recreating WebGL lifecycle
  stateRef.current.idlePaused = idlePaused;
  stateRef.current.autoOrbit = autoOrbit;
  stateRef.current.keyLightAzimuthDeg = keyLightAzimuthDeg;

  useEffect(() => {
    const found = CAMERA_PRESETS.find((p) => p.id === activePreset) ?? CAMERA_PRESETS[0];
    stateRef.current.targetCamPos.set(...found.position);
    stateRef.current.targetLookAt.set(...found.target);
    stateRef.current.transitionActive = presetNonce > 0;
  }, [activePreset, presetNonce]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x0a0a0c, 1);

    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0a0c);
    scene.fog = new THREE.FogExp2(0x0a0a0c, 0.085);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.08, 45);
    camera.position.set(...CAMERA_PRESETS[0].position);

    // Subtle studio environment reflections for metal/leather/eye highlights
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.3;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Procedural PBR textures & materials
    const textures = createFoundryTextures(renderer.capabilities.getMaxAnisotropy());
    const materials = createFoundryMaterials(textures);

    // Plain dark concrete floor
    const floorGeom = new THREE.CircleGeometry(8.5, 64);
    const floorMesh = new THREE.Mesh(floorGeom, materials.floor);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = 0;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // Mob Gunman actor grounded at Y = 0
    const gunman = createMobGunman(materials);
    scene.add(gunman.root);

    // Lighting: Single cold key light + faint cool fill + subtle rim light
    const keyLight = new THREE.DirectionalLight(0xc9dcf2, 2.85);
    keyLight.position.set(-2.1, 3.9, 2.5);
    keyLight.target.position.set(0, 1.0, 0);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 11;
    keyLight.shadow.camera.left = -1.5;
    keyLight.shadow.camera.right = 1.5;
    keyLight.shadow.camera.top = 2.2;
    keyLight.shadow.camera.bottom = -1.2;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.018;
    keyLight.shadow.radius = 2.5;
    scene.add(keyLight);
    scene.add(keyLight.target);

    const fillLight = new THREE.HemisphereLight(0x2d3a4f, 0x0b0b0e, 0.38);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x88a9cc, 1.1);
    rimLight.position.set(2.2, 2.5, -2.6);
    rimLight.target.position.set(0, 1.15, 0);
    scene.add(rimLight);
    scene.add(rimLight.target);

    // OrbitControls for full 360-degree inspection
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS[0].target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.minDistance = 0.65;
    controls.maxDistance = 5.4;
    controls.minPolarAngle = 0.14;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.enablePan = true;
    controls.panSpeed = 0.65;
    controls.rotateSpeed = 0.78;
    controls.zoomSpeed = 0.85;
    controls.autoRotate = false;
    controls.autoRotateSpeed = 0.85;
    controls.update();

    const onControlStart = () => {
      stateRef.current.transitionActive = false;
    };
    controls.addEventListener('start', onControlStart);

    // Pre-compile shaders on hardware GPUs
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.elapsedTime;
      const s = stateRef.current;

      // Update key light azimuth smoothly
      const azRad = THREE.MathUtils.degToRad(s.keyLightAzimuthDeg);
      const keyRadius = 3.25;
      keyLight.position.set(
        Math.sin(azRad) * keyRadius,
        3.9,
        Math.cos(azRad) * keyRadius,
      );

      // Update tense idle animation (paused if user paused or reduced motion active)
      gunman.update(elapsed, delta, s.idlePaused || prefersReducedMotion);

      // Smoothly damp camera preset transitions
      if (s.transitionActive) {
        _camPosTarget.copy(s.targetCamPos);
        _orbitTarget.copy(s.targetLookAt);

        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camPosTarget.x, 6.5, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camPosTarget.y, 6.5, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camPosTarget.z, 6.5, delta);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, _orbitTarget.x, 7.5, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _orbitTarget.y, 7.5, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _orbitTarget.z, 7.5, delta);

        if (
          camera.position.distanceToSquared(_camPosTarget) < 0.00025 &&
          controls.target.distanceToSquared(_orbitTarget) < 0.00025
        ) {
          camera.position.copy(_camPosTarget);
          controls.target.copy(_orbitTarget);
          s.transitionActive = false;
        }
      }

      controls.autoRotate = !isSoftwareGl && s.autoOrbit && !s.transitionActive;
      controls.update();

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      renderer.render(scene, camera);
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      gunman.dispose();
      floorGeom.dispose();
      materials.dispose();
      textures.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full bg-[#0a0a0c]">
      <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0a0a0c] text-[#d5d8e0]">
          <div className="text-center space-y-2 px-6">
            <p className="text-base font-medium">Graphics context interrupted</p>
            <p className="text-sm text-[#8a909e]">
              Waiting for WebGL context recovery or reload the window to resume inspection.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
