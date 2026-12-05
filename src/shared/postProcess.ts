import * as THREE from 'three';
import {
  BloomEffect,
  EffectComposer,
  EffectPass,
  RenderPass,
  ToneMappingEffect,
  ToneMappingMode,
} from 'postprocessing';
import { MeshoptDecoder } from 'meshoptimizer';

/**
 * Ensures meshoptimizer decoder is ready for any GLB/meshopt assets.
 */
export async function ensureMeshoptReady(): Promise<void> {
  await MeshoptDecoder.ready;
}

/**
 * Postprocessing pipeline (bloom + ACES tone mapping) with Chromebook 60fps
 * adaptive guard: if frame time dips, bloom is disabled first before anything else.
 */
export class MobWarPostProcessor {
  public readonly composer: EffectComposer;
  private readonly bloomEffect: BloomEffect;
  private readonly bloomPass: EffectPass;
  private bloomEnabled = true;
  private slowFrames = 0;

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
  ) {
    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));

    this.bloomEffect = new BloomEffect({
      intensity: 0.62,
      luminanceThreshold: 0.72,
      luminanceSmoothing: 0.28,
      mipmapBlur: true,
    });
    const toneMapping = new ToneMappingEffect({
      mode: ToneMappingMode.ACES_FILMIC,
    });

    this.bloomPass = new EffectPass(camera, this.bloomEffect, toneMapping);
    this.composer.addPass(this.bloomPass);
  }

  public setSize(width: number, height: number): void {
    this.renderer.setSize(width, height, false);
    this.composer.setSize(width, height);
  }

  public setBloomEnabled(enabled: boolean): void {
    if (this.bloomEnabled === enabled) return;
    this.bloomEnabled = enabled;
    this.bloomEffect.intensity = enabled ? 0.62 : 0.0;
  }

  public render(dtSec: number): void {
    // Performance law: if frame rate dips on Chromebook, drop bloom first.
    if (this.bloomEnabled && dtSec > 0.028) {
      this.slowFrames++;
      if (this.slowFrames > 45) {
        this.setBloomEnabled(false);
      }
    } else if (this.slowFrames > 0) {
      this.slowFrames = Math.max(0, this.slowFrames - 1);
    }
    this.composer.render(dtSec);
  }

  public dispose(): void {
    this.composer.dispose();
  }
}
