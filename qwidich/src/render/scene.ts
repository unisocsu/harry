import * as THREE from "three";
import { CAMERA } from "../sim/constants";

export type Stage = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
};

export function createStage(canvas: HTMLCanvasElement): Stage {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  // ערפל בקנה מידה של העולם הפתוח (המגרש עצמו בגודל ~90 מ׳)
  scene.fog = new THREE.Fog(0x27325a, 150, 620);

  const camera = new THREE.PerspectiveCamera(
    CAMERA.fovBase,
    window.innerWidth / window.innerHeight,
    0.1,
    1500,
  );
  camera.position.set(0, 20, 55);
  scene.add(camera);

  const hemi = new THREE.HemisphereLight(0xa8c8ff, 0x25301c, 1.25);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffe3b8, 2.4);
  sun.position.set(38, 58, 22);
  scene.add(sun);

  const rim = new THREE.DirectionalLight(0x6f8dff, 0.65);
  rim.position.set(-30, 24, -40);
  scene.add(rim);

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  return { renderer, scene, camera };
}
