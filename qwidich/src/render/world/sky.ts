import * as THREE from "three";
import { createRng, makeGlow, radialTexture } from "./common";

/**
 * שמי הלילה של העולם הפתוח: כוכבים על כיפה גדולה, ירח עם הילה,
 * ועננים דקים שגולשים מעל הגבעות. הכל זול — נקודות וספרייטים.
 */

type CloudCluster = {
  group: THREE.Group;
  angle: number;
  radius: number;
  y: number;
  speed: number;
};

export class SkyView {
  readonly group = new THREE.Group();
  private clouds: CloudCluster[] = [];
  private moonGlow: THREE.Sprite;

  constructor() {
    const rng = createRng(20240611);

    // --- כוכבים ---
    const count = 1500;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = rng() * Math.PI * 2;
      const phi = rng() * Math.PI * 0.47;
      const r = 900 + rng() * 120;
      positions[i * 3] = Math.cos(theta) * Math.sin(phi) * r;
      positions[i * 3 + 1] = Math.cos(phi) * r + 30;
      positions[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xc7dbff,
      size: 1.9,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      fog: false,
    });
    const stars = new THREE.Points(starGeo, starMat);
    stars.frustumCulled = false;
    this.group.add(stars);

    // --- ירח ---
    const moonTex = radialTexture("rgba(255,250,232,1)", "rgba(190,210,255,0.35)", 128);
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(24, 20, 14),
      new THREE.MeshBasicMaterial({ color: 0xf4f1e4, fog: false, toneMapped: false }),
    );
    moon.position.set(-330, 260, -520);
    this.group.add(moon);

    this.moonGlow = makeGlow(moonTex, 0xcfe0ff, 190, 0.55);
    this.moonGlow.position.copy(moon.position);
    (this.moonGlow.material as THREE.SpriteMaterial).fog = false;
    this.group.add(this.moonGlow);

    // --- עננים רכים (ספרייטים) ---
    const cloudTex = radialTexture("rgba(226,234,255,0.85)", "rgba(160,180,235,0.32)", 96);
    const cloudMats = [0, 0.55, -0.4].map(
      (rot) =>
        new THREE.SpriteMaterial({
          map: cloudTex,
          color: 0xd4dff8,
          transparent: true,
          opacity: 0.24,
          depthWrite: false,
          rotation: rot,
        }),
    );
    for (let i = 0; i < 26; i++) {
      const cluster = new THREE.Group();
      const puffs = 3 + Math.floor(rng() * 2);
      for (let j = 0; j < puffs; j++) {
        const puff = new THREE.Sprite(cloudMats[Math.floor(rng() * cloudMats.length)] ?? cloudMats[0]);
        puff.position.set(
          (j - (puffs - 1) / 2) * 26 + (rng() - 0.5) * 10,
          (rng() - 0.5) * 5,
          (rng() - 0.5) * 12,
        );
        puff.scale.set(44 + rng() * 34, 15 + rng() * 9, 1);
        cluster.add(puff);
      }
      this.group.add(cluster);
      this.clouds.push({
        group: cluster,
        angle: rng() * Math.PI * 2,
        radius: 70 + rng() * 340,
        y: 76 + rng() * 60,
        speed: 0.006 + rng() * 0.01,
      });
    }
  }

  update(time: number): void {
    for (const c of this.clouds) {
      const a = c.angle + time * c.speed;
      c.group.position.set(
        Math.cos(a) * c.radius,
        c.y + Math.sin(time * 0.11 + c.angle * 3) * 2,
        Math.sin(a) * c.radius,
      );
    }
    const glow = this.moonGlow.material as THREE.SpriteMaterial;
    glow.opacity = 0.5 + Math.sin(time * 0.6) * 0.05;
  }
}
