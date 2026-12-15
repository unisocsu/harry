import * as THREE from "three";
import { WORLD } from "../../sim/constants";
import {
  CASTLE_HILL,
  groundHeight,
  lakeDistance,
  SHACK_HILL,
} from "../../sim/terrain";
import { createRng, radialTexture } from "./common";

/**
 * היער האסור: מאות עצים לואו־פולי ב-InstancedMesh (3 קריאות ציור),
 * בתוספת גחליליות קסומות ועיניים חיוורות שממצמצות בחשיכה.
 * עצים בודדים מפוזרים גם על שאר הגבעות, מחוץ לאזורים המיושבים.
 */

type Tree = {
  x: number;
  z: number;
  y: number;
  scale: number;
  rot: number;
  tint: THREE.Color;
};

const FOREST = { x: -168, z: 46, rx: 98, rz: 84 } as const;

const EXCLUSIONS: Array<{ x: number; z: number; r: number }> = [
  { x: 0, z: 0, r: 68 },
  { x: CASTLE_HILL.x, z: CASTLE_HILL.z, r: 60 },
  { x: 108, z: 186, r: 56 },
  { x: 196, z: 208, r: 40 },
  { x: -100, z: -152, r: 34 },
  { x: -74, z: 44, r: 16 },
  { x: -52, z: 24, r: 14 },
  { x: 92, z: 24, r: 15 },
  { x: SHACK_HILL.x, z: SHACK_HILL.z, r: 17 },
  { x: -4, z: -175, r: 14 },
  { x: 48, z: -140, r: 0 }, // האגם נבדק בנפרד
];

function blocked(x: number, z: number): boolean {
  const lim = WORLD.halfSize - 10;
  if (Math.abs(x) > lim || Math.abs(z) > lim) return true;
  if (lakeDistance(x, z) < 1.14) return true;
  for (const e of EXCLUSIONS) {
    if (e.r > 0 && Math.hypot(x - e.x, z - e.z) < e.r) return true;
  }
  return false;
}

function inForest(x: number, z: number): boolean {
  return Math.hypot((x - FOREST.x) / FOREST.rx, (z - FOREST.z) / FOREST.rz) < 1.02;
}

const TRUNK_H = 3.4;
const LOW_H = 7.6;
const LOW_R = 2.7;
const TOP_H = 5.4;
const TOP_R = 1.85;

export class ForestView {
  readonly group = new THREE.Group();
  private fireflyGeo: THREE.BufferGeometry;
  private fireflyBase: Float32Array;
  private fireflyPhase: Float32Array;
  private fireflyCount: number;
  private eyes: Array<{ a: THREE.Sprite; b: THREE.Sprite; phase: number }> = [];

  constructor() {
    const rng = createRng(9917);
    const trees: Tree[] = [];

    // --- עץ ביער האסור ---
    for (let i = 0; i < 1500 && trees.length < 360; i++) {
      const a = rng() * Math.PI * 2;
      const r = Math.sqrt(rng()) * 1.0;
      const x = FOREST.x + Math.cos(a) * r * FOREST.rx;
      const z = FOREST.z + Math.sin(a) * r * FOREST.rz;
      if (blocked(x, z)) continue;
      const center = 1 - Math.min(1, r);
      trees.push({
        x,
        z,
        y: groundHeight(x, z),
        scale: 0.85 + rng() * 0.55 + center * 0.35,
        rot: rng() * Math.PI * 2,
        tint: new THREE.Color().setHSL(0.37 + rng() * 0.06, 0.5, 0.06 + rng() * 0.05),
      });
    }

    // --- עצים מפוזרים על הגבעות ---
    for (let i = 0; i < 2600 && trees.length < 520; i++) {
      const x = (rng() - 0.5) * WORLD.halfSize * 2;
      const z = (rng() - 0.5) * WORLD.halfSize * 2;
      if (blocked(x, z) || inForest(x, z)) continue;
      if (rng() < 0.45) continue;
      trees.push({
        x,
        z,
        y: groundHeight(x, z),
        scale: 0.7 + rng() * 0.6,
        rot: rng() * Math.PI * 2,
        tint: new THREE.Color().setHSL(0.32 + rng() * 0.08, 0.44, 0.07 + rng() * 0.06),
      });
    }

    const count = trees.length;
    const dummy = new THREE.Object3D();

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3d2c22, roughness: 0.95, flatShading: true });
    const lowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });
    const topMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });

    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.32, 0.62, TRUNK_H, 6), trunkMat, count);
    const low = new THREE.InstancedMesh(new THREE.ConeGeometry(LOW_R, LOW_H, 7), lowMat, count);
    const top = new THREE.InstancedMesh(new THREE.ConeGeometry(TOP_R, TOP_H, 7), topMat, count);

    const cLow = new THREE.Color();
    const cTop = new THREE.Color();

    trees.forEach((t, i) => {
      const s = t.scale;
      dummy.position.set(t.x, t.y + (TRUNK_H * s) / 2, t.z);
      dummy.rotation.set(0, t.rot, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, t.y + TRUNK_H * s + (LOW_H * s) * 0.5 - 0.8 * s, t.z);
      dummy.rotation.set(0, t.rot, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      low.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, t.y + TRUNK_H * s + LOW_H * s * 0.82 + (TOP_H * s) * 0.5, t.z);
      dummy.rotation.set(0, t.rot + 0.5, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      top.setMatrixAt(i, dummy.matrix);

      cLow.copy(t.tint);
      low.setColorAt(i, cLow);
      cTop.copy(t.tint).offsetHSL(0.01, 0.02, 0.06);
      top.setColorAt(i, cTop);
    });

    for (const m of [trunks, low, top]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.frustumCulled = false;
      this.group.add(m);
    }

    // --- גחליליות (נקודות זוהרות מרחפות) ---
    this.fireflyCount = 90;
    this.fireflyBase = new Float32Array(this.fireflyCount * 3);
    this.fireflyPhase = new Float32Array(this.fireflyCount);
    const ffPos = new Float32Array(this.fireflyCount * 3);
    for (let i = 0; i < this.fireflyCount; i++) {
      const a = rng() * Math.PI * 2;
      const r = Math.sqrt(rng());
      const x = FOREST.x + Math.cos(a) * r * FOREST.rx * 0.95;
      const z = FOREST.z + Math.sin(a) * r * FOREST.rz * 0.95;
      const y = Math.max(1.2, groundHeight(x, z)) + 2 + rng() * 6;
      this.fireflyBase[i * 3] = x;
      this.fireflyBase[i * 3 + 1] = y;
      this.fireflyBase[i * 3 + 2] = z;
      this.fireflyPhase[i] = rng() * Math.PI * 2;
    }
    ffPos.set(this.fireflyBase);
    this.fireflyGeo = new THREE.BufferGeometry();
    this.fireflyGeo.setAttribute("position", new THREE.BufferAttribute(ffPos, 3));
    const dot = radialTexture("rgba(215,255,230,1)", "rgba(110,240,180,0.35)", 32);
    const ffMat = new THREE.PointsMaterial({
      map: dot,
      color: 0xa8f5cf,
      size: 1.5,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const fireflies = new THREE.Points(this.fireflyGeo, ffMat);
    fireflies.frustumCulled = false;
    this.group.add(fireflies);

    // --- עיניים בלבב היער ---
    const eyeTex = radialTexture("rgba(235,245,255,1)", "rgba(140,190,255,0.4)", 32);
    for (let i = 0; i < 9; i++) {
      const a = rng() * Math.PI * 2;
      const r = 0.2 + rng() * 0.55;
      const x = FOREST.x + Math.cos(a) * r * FOREST.rx;
      const z = FOREST.z + Math.sin(a) * r * FOREST.rz;
      const y = groundHeight(x, z) + 1.2 + rng() * 2.2;
      const mk = (dx: number): THREE.Sprite => {
        const s = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: eyeTex,
            color: 0xdcebff,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        s.position.set(x + dx, y, z);
        s.scale.setScalar(0.75);
        this.group.add(s);
        return s;
      };
      this.eyes.push({ a: mk(-0.42), b: mk(0.42), phase: rng() * 10 });
    }
  }

  update(time: number): void {
    const pos = this.fireflyGeo.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < this.fireflyCount; i++) {
      const ph = this.fireflyPhase[i] ?? 0;
      pos.setX(i, (this.fireflyBase[i * 3] ?? 0) + Math.sin(time * 0.55 + ph * 2.1) * 1.8);
      pos.setY(i, (this.fireflyBase[i * 3 + 1] ?? 0) + Math.sin(time * 1.15 + ph) * 1.3);
      pos.setZ(i, (this.fireflyBase[i * 3 + 2] ?? 0) + Math.cos(time * 0.47 + ph * 1.4) * 1.8);
    }
    pos.needsUpdate = true;

    for (const e of this.eyes) {
      const blink = Math.max(0, Math.sin(time * 0.42 + e.phase));
      const o = Math.pow(blink, 3) * 0.95;
      (e.a.material as THREE.SpriteMaterial).opacity = o;
      (e.b.material as THREE.SpriteMaterial).opacity = o;
    }
  }
}
