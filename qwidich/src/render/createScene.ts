import * as THREE from "three";

export type SceneBundle = {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  player: THREE.Mesh;
  resize: () => void;
  dispose: () => void;
};

export function createScene(container: HTMLElement): SceneBundle {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x101820);
  scene.fog = new THREE.Fog(0x101820, 24, 70);

  const camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.1,
    150
  );
  camera.position.set(0, 7, 11);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xdceeff, 0x263238, 2));

  const sunlight = new THREE.DirectionalLight(0xffffff, 2.2);
  sunlight.position.set(-8, 14, 6);
  sunlight.castShadow = true;
  sunlight.shadow.mapSize.set(1024, 1024);
  scene.add(sunlight);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(100, 100),
    new THREE.MeshStandardMaterial({ color: 0x344b43, roughness: 0.92 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const grid = new THREE.GridHelper(60, 60, 0x78918a, 0x526b63);
  grid.position.y = 0.015;
  scene.add(grid);

  const player = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1.6, 1),
    new THREE.MeshStandardMaterial({ color: 0x42a5f5, roughness: 0.55 })
  );
  player.position.y = 0.8;
  player.castShadow = true;
  scene.add(player);

  const marker = new THREE.Mesh(
    new THREE.TorusGeometry(0.85, 0.035, 8, 48),
    new THREE.MeshStandardMaterial({ color: 0xffd166, metalness: 0.25, roughness: 0.4 })
  );
  marker.rotation.x = Math.PI / 2;
  marker.position.y = 0.04;
  scene.add(marker);

  const resize = (): void => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  };

  const dispose = (): void => {
    renderer.dispose();
    scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => material.dispose());
      }
    });
    renderer.domElement.remove();
  };

  return { scene, camera, renderer, player, resize, dispose };
}