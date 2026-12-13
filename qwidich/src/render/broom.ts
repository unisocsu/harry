import * as THREE from "three";
import { FLIGHT } from "../sim/constants";
import type { PlayerState } from "../sim/entities/player";
import { lerpV } from "../sim/math";

const TRAIL_POINTS = 44;

function mesh(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  pos: [number, number, number],
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(pos[0], pos[1], pos[2]);
  return m;
}

/**
 * מטאטא + רוכב. הכל פרימיטיבים — נכסים מקוריים, אפס טעינות.
 * המודל פונה ל־+Z (כמו forwardVector).
 */
export class PlayerView {
  readonly group = new THREE.Group();
  private model = new THREE.Group();
  private flame = new THREE.Group();
  private trail: THREE.Line;
  private trailPositions: Float32Array;
  private trailColors: Float32Array;

  constructor() {
    this.group.rotation.order = "YXZ";

    const wood = new THREE.MeshStandardMaterial({ color: 0x7a4a24, roughness: 0.65, metalness: 0.08 });
    const gold = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      metalness: 0.75,
      roughness: 0.25,
      emissive: 0x6b4a00,
      emissiveIntensity: 0.5,
    });
    const robe = new THREE.MeshStandardMaterial({ color: 0x8f1d27, roughness: 0.75 });
    const robeDark = new THREE.MeshStandardMaterial({ color: 0x5c1018, roughness: 0.8 });
    const goldCloth = new THREE.MeshStandardMaterial({ color: 0xe8b53c, roughness: 0.8 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xd9a06b, roughness: 0.85 });
    const hair = new THREE.MeshStandardMaterial({ color: 0x2a1a12, roughness: 0.95 });
    const black = new THREE.MeshStandardMaterial({ color: 0x14141c, roughness: 0.4, metalness: 0.3 });
    const bristle = new THREE.MeshStandardMaterial({ color: 0xc7a05c, roughness: 0.95 });

    // מקל
    const shaft = mesh(new THREE.CylinderGeometry(0.075, 0.1, 3.7, 8), wood, [0, -0.42, 0.05]);
    shaft.rotation.x = Math.PI / 2;
    this.model.add(shaft);

    const tip = mesh(new THREE.SphereGeometry(0.13, 10, 8), gold, [0, -0.42, 1.92]);
    this.model.add(tip);

    const bristles = mesh(new THREE.ConeGeometry(0.42, 1.35, 10), bristle, [0, -0.42, -1.95]);
    bristles.rotation.x = Math.PI / 2;
    this.model.add(bristles);

    const band = mesh(new THREE.TorusGeometry(0.3, 0.055, 8, 18), gold, [0, -0.42, -1.3]);
    band.rotation.x = Math.PI / 2;
    this.model.add(band);

    // רגליים
    for (const side of [-1, 1]) {
      const leg = mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.78, 7), robeDark, [
        side * 0.17,
        0.16,
        0.02,
      ]);
      leg.rotation.x = 1.32;
      leg.rotation.z = side * -0.12;
      this.model.add(leg);
    }

    // גוף וגלימה
    const torso = mesh(new THREE.CapsuleGeometry(0.26, 0.5, 4, 10), robe, [0, 0.82, 0.04]);
    torso.rotation.x = 0.38;
    this.model.add(torso);

    const cloak = mesh(new THREE.ConeGeometry(0.6, 1.25, 12, 1, true), robeDark, [0, 0.66, -0.36]);
    cloak.rotation.x = 1.02;
    this.model.add(cloak);

    const scarf = mesh(new THREE.BoxGeometry(0.5, 0.13, 0.34), goldCloth, [0, 1.09, 0.1]);
    scarf.rotation.x = 0.3;
    this.model.add(scarf);

    // ידיים אוחזות במקל
    for (const side of [-1, 1]) {
      const arm = mesh(new THREE.CylinderGeometry(0.062, 0.055, 0.72, 7), robe, [
        side * 0.27,
        0.86,
        0.34,
      ]);
      arm.rotation.x = 1.05;
      arm.rotation.z = side * 0.22;
      this.model.add(arm);
      const hand = mesh(new THREE.SphereGeometry(0.075, 8, 6), skin, [side * 0.2, 0.62, 0.62]);
      this.model.add(hand);
    }

    // ראש
    const head = mesh(new THREE.SphereGeometry(0.245, 14, 12), skin, [0, 1.42, 0.16]);
    this.model.add(head);

    const hairCap = mesh(
      new THREE.SphereGeometry(0.26, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hair,
      [0, 1.44, 0.14],
    );
    hairCap.rotation.x = -0.3;
    this.model.add(hairCap);

    for (const side of [-1, 1]) {
      const lens = mesh(new THREE.TorusGeometry(0.075, 0.015, 6, 14), black, [
        side * 0.095,
        1.45,
        0.38,
      ]);
      this.model.add(lens);
    }
    const bridge = mesh(new THREE.BoxGeometry(0.08, 0.015, 0.02), black, [0, 1.45, 0.38]);
    this.model.add(bridge);

    // להבת בוסט
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0xffb347,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const flameCoreMat = new THREE.MeshBasicMaterial({
      color: 0xfff3c4,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const flameOuter = mesh(new THREE.ConeGeometry(0.26, 1.5, 9), flameMat, [0, -0.42, -2.35]);
    flameOuter.rotation.x = -Math.PI / 2;
    const flameInner = mesh(new THREE.ConeGeometry(0.13, 0.9, 8), flameCoreMat, [0, -0.42, -2.1]);
    flameInner.rotation.x = -Math.PI / 2;
    this.flame.add(flameOuter, flameInner);
    this.flame.visible = false;
    this.model.add(this.flame);

    this.group.add(this.model);

    // שובל
    this.trailPositions = new Float32Array(TRAIL_POINTS * 3);
    this.trailColors = new Float32Array(TRAIL_POINTS * 3);
    for (let i = 0; i < TRAIL_POINTS; i++) {
      const f = 1 - i / (TRAIL_POINTS - 1);
      this.trailColors[i * 3] = 1.0 * f;
      this.trailColors[i * 3 + 1] = 0.78 * f;
      this.trailColors[i * 3 + 2] = 0.34 * f;
    }
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute("position", new THREE.BufferAttribute(this.trailPositions, 3));
    trailGeo.setAttribute("color", new THREE.BufferAttribute(this.trailColors, 3));
    const trailMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.trail = new THREE.Line(trailGeo, trailMat);
    this.trail.frustumCulled = false;
    this.group.add(this.trail);
  }

  setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  snap(player: PlayerState): void {
    for (let i = 0; i < TRAIL_POINTS; i++) {
      this.trailPositions[i * 3] = player.pos.x;
      this.trailPositions[i * 3 + 1] = player.pos.y;
      this.trailPositions[i * 3 + 2] = player.pos.z;
    }
    const attr = this.trail.geometry.getAttribute("position") as THREE.BufferAttribute;
    attr.needsUpdate = true;
    this.group.position.set(player.pos.x, player.pos.y, player.pos.z);
    this.group.rotation.set(-player.pitch, player.yaw, player.bank);
  }

  update(player: PlayerState, alpha: number, time: number): void {
    const pos = lerpV(player.prevPos, player.pos, alpha);
    this.group.position.set(pos.x, pos.y, pos.z);

    const rollProgress = player.rollTime > 0 ? 1 - player.rollTime / FLIGHT.barrelDuration : 0;
    const rollSpin = player.rollTime > 0 ? rollProgress * Math.PI * 2 * player.rollDir : 0;
    this.group.rotation.set(-player.pitch, player.yaw, player.bank + rollSpin);

    const boosting = player.boostTime > 0;
    this.flame.visible = boosting;
    if (boosting) {
      const flicker = 0.85 + Math.sin(time * 55) * 0.15 + Math.random() * 0.12;
      this.flame.scale.set(flicker, flicker, flicker * (0.9 + Math.random() * 0.35));
    }

    // הזזת השובל
    const p = this.trailPositions;
    for (let i = TRAIL_POINTS - 1; i > 0; i--) {
      p[i * 3] = p[(i - 1) * 3] ?? 0;
      p[i * 3 + 1] = p[(i - 1) * 3 + 1] ?? 0;
      p[i * 3 + 2] = p[(i - 1) * 3 + 2] ?? 0;
    }
    p[0] = pos.x;
    p[1] = pos.y;
    p[2] = pos.z;
    const attr = this.trail.geometry.getAttribute("position") as THREE.BufferAttribute;
    attr.needsUpdate = true;
  }
}
