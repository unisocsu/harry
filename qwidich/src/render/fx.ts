import * as THREE from "three";
import { clamp01 } from "../sim/math";

type Spark = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  r: number;
  g: number;
  b: number;
};

const MAX_SPARKS = 220;
const STREAKS = 64;

/** ניצוצות פגיעה + קווי מהירות. הכל אובייקטים קלים, בלי post-processing. */
export class Fx {
  private sparks: Spark[] = [];
  private sparkPoints: THREE.Points;
  private sparkPositions: Float32Array;
  private sparkColors: Float32Array;
  private streaks: THREE.LineSegments;
  private streakData: { x: number; y: number; z: number; len: number }[] = [];
  private streakPositions: Float32Array;
  private streakMat: THREE.LineBasicMaterial;

  constructor(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    this.sparkPositions = new Float32Array(MAX_SPARKS * 3);
    this.sparkColors = new Float32Array(MAX_SPARKS * 3);
    for (let i = 0; i < MAX_SPARKS; i++) {
      this.sparkPositions[i * 3 + 1] = -999;
    }
    for (let i = 0; i < MAX_SPARKS; i++) {
      this.sparks.push({
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        r: 1,
        g: 1,
        b: 1,
      });
    }

    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute("position", new THREE.BufferAttribute(this.sparkPositions, 3));
    sparkGeo.setAttribute("color", new THREE.BufferAttribute(this.sparkColors, 3));
    const sparkMat = new THREE.PointsMaterial({
      size: 0.22,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.sparkPoints = new THREE.Points(sparkGeo, sparkMat);
    this.sparkPoints.frustumCulled = false;
    scene.add(this.sparkPoints);

    this.streakPositions = new Float32Array(STREAKS * 2 * 3);
    for (let i = 0; i < STREAKS; i++) {
      this.streakData.push({
        x: (Math.random() - 0.5) * 18,
        y: (Math.random() - 0.5) * 10,
        z: -8 - Math.random() * 34,
        len: 0.8 + Math.random() * 2.4,
      });
    }
    const streakGeo = new THREE.BufferGeometry();
    streakGeo.setAttribute("position", new THREE.BufferAttribute(this.streakPositions, 3));
    this.streakMat = new THREE.LineBasicMaterial({
      color: 0xcfe6ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    });
    this.streaks = new THREE.LineSegments(streakGeo, this.streakMat);
    this.streaks.frustumCulled = false;
    this.streaks.renderOrder = 5;
    camera.add(this.streaks);
    this.writeStreaks();
  }

  burst(at: { x: number; y: number; z: number }, hex: number, count = 18, power = 6): void {
    const color = new THREE.Color(hex);
    let spawned = 0;
    for (const s of this.sparks) {
      if (spawned >= count) break;
      if (s.life > 0) continue;
      s.x = at.x;
      s.y = at.y;
      s.z = at.z;
      const speed = power * (0.4 + Math.random() * 0.9);
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI;
      s.vx = Math.sin(phi) * Math.cos(theta) * speed;
      s.vy = Math.cos(phi) * speed * 0.7 + 1.5;
      s.vz = Math.sin(phi) * Math.sin(theta) * speed;
      s.maxLife = 0.35 + Math.random() * 0.5;
      s.life = s.maxLife;
      s.r = color.r;
      s.g = color.g;
      s.b = color.b;
      spawned++;
    }
  }

  update(dt: number, speed: number, reducedMotion: boolean): void {
    for (let i = 0; i < this.sparks.length; i++) {
      const s = this.sparks[i];
      if (!s) continue;
      if (s.life > 0) {
        s.life -= dt;
        s.vy -= 10 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        const f = Math.max(0, s.life / s.maxLife);
        this.sparkPositions[i * 3] = s.x;
        this.sparkPositions[i * 3 + 1] = s.y;
        this.sparkPositions[i * 3 + 2] = s.z;
        this.sparkColors[i * 3] = s.r * f;
        this.sparkColors[i * 3 + 1] = s.g * f;
        this.sparkColors[i * 3 + 2] = s.b * f;
      } else {
        this.sparkPositions[i * 3 + 1] = -999;
        this.sparkColors[i * 3] = 0;
        this.sparkColors[i * 3 + 1] = 0;
        this.sparkColors[i * 3 + 2] = 0;
      }
    }
    (this.sparkPoints.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (this.sparkPoints.geometry.getAttribute("color") as THREE.BufferAttribute).needsUpdate = true;

    if (reducedMotion) {
      this.streakMat.opacity = 0;
      return;
    }
    this.streakMat.opacity = clamp01((speed - 11) / 20) * 0.42;
    if (this.streakMat.opacity <= 0.001) return;

    for (const d of this.streakData) {
      d.z += speed * dt * 2.4;
      if (d.z > -2) {
        d.x = (Math.random() - 0.5) * 18;
        d.y = (Math.random() - 0.5) * 10;
        d.z = -34 - Math.random() * 24;
        d.len = 0.8 + Math.random() * 2.4;
      }
    }
    this.writeStreaks();
  }

  private writeStreaks(): void {
    for (let i = 0; i < this.streakData.length; i++) {
      const d = this.streakData[i];
      if (!d) continue;
      const o = i * 6;
      this.streakPositions[o] = d.x;
      this.streakPositions[o + 1] = d.y;
      this.streakPositions[o + 2] = d.z;
      this.streakPositions[o + 3] = d.x;
      this.streakPositions[o + 4] = d.y;
      this.streakPositions[o + 5] = d.z + d.len;
    }
    (this.streaks.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
  }
}
