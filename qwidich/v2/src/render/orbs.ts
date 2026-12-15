import * as THREE from "three";
import type { World } from "../sim/world";

export class OrbsView {
  readonly group = new THREE.Group();
  private meshes: THREE.Group[] = [];

  constructor(world: World) {
    const sphereGeo = new THREE.SphereGeometry(0.55, 16, 12);
    const haloGeo = new THREE.TorusGeometry(0.85, 0.06, 8, 22);
    const sphereMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: 0xff9f1c,
      emissiveIntensity: 0.75,
      metalness: 0.85,
      roughness: 0.18,
    });
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xfff3b0,
      transparent: true,
      opacity: 0.65,
    });

    for (const orb of world.orbs) {
      const item = new THREE.Group();
      item.position.set(orb.pos.x, orb.pos.y, orb.pos.z);

      const core = new THREE.Mesh(sphereGeo, sphereMat);
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.rotation.x = Math.PI / 3;
      item.add(core, halo);

      this.group.add(item);
      this.meshes.push(item);
    }
  }

  update(world: World, time: number): void {
    for (let i = 0; i < world.orbs.length; i++) {
      const orb = world.orbs[i];
      const m = this.meshes[i];
      if (!orb || !m) continue;
      m.visible = !orb.collected;
      if (!orb.collected) {
        m.position.y = orb.pos.y + Math.sin(time * 2.8 + i * 0.9) * 0.35;
        m.rotation.y = time * 2.2 + i;
      }
    }
  }
}
