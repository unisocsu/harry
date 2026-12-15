import * as THREE from "three";
import { groundHeight } from "../../sim/terrain";
import { gableGeometry, makeGlow, radialTexture, Smoke, WINDOW_MAT } from "./common";

/**
 * ציוני הדרך של העולם: הצריף של האגריד, הערבה המפליקה, מגדל הינשופים והחממות.
 * כולם פרימיטיבים לואו־פולי, כל אחד עם קצת חיים (עשן, ענפים מתנדנדים, ינשופים).
 */

function mesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

const flat = (color: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.88, flatShading: true, ...extra });

// ---------------------------------------------------------------- האגריד

export class HagridView {
  readonly group = new THREE.Group();

  constructor(smoke: Smoke) {
    const x = -74;
    const z = 44;
    const baseY = groundHeight(x, z);
    this.group.position.set(x, baseY, z);

    const stone = flat(0x8e8676);
    const stoneDark = flat(0x625d55);
    const thatch = flat(0xa8884c);
    const woodMat = flat(0x4c3423);
    const pumpkin = flat(0xe07a2c, { roughness: 0.7 });
    const stem = flat(0x3f5a2a);

    // הצריף העגול
    mesh(this.group, new THREE.CylinderGeometry(4.2, 4.4, 4.2, 12), stone, 0, 2.1, 0);
    mesh(this.group, new THREE.ConeGeometry(5.9, 4.5, 12), thatch, 0, 6.45, 0);
    // תוספת צד
    mesh(this.group, new THREE.CylinderGeometry(2.5, 2.6, 5.4, 10), stone, 3.8, 2.7, 0.8);
    mesh(this.group, new THREE.ConeGeometry(3.4, 3.6, 10), thatch, 3.8, 5.4 + 1.7, 0.8);
    // ארובה
    mesh(this.group, new THREE.BoxGeometry(1.1, 3.0, 1.1), stoneDark, 1.0, 8.3, -1.2);
    smoke.add(x + 1.0, baseY + 10.0, z - 1.2, { count: 6, size: 2.3, rise: 3.6 });

    // דלת וחלונות
    mesh(this.group, new THREE.BoxGeometry(1.5, 2.5, 0.35), woodMat, -0.6, 1.35, 4.12);
    for (const wx of [-2.4, 1.6]) {
      const wz = Math.sqrt(Math.max(0, 4.36 * 4.36 - wx * wx)) - 0.02;
      mesh(this.group, new THREE.BoxGeometry(1.05, 1.1, 0.22), WINDOW_MAT, wx, 2.45, wz);
    }
    const glow = makeGlow(radialTexture("rgba(255,210,140,0.9)", "rgba(255,170,80,0.3)", 64), 0xffb060, 7, 0.3);
    glow.position.set(0, 2.8, 4.8);
    this.group.add(glow);

    // גדר עץ קטנה
    for (let i = 0; i < 5; i++) {
      mesh(this.group, new THREE.BoxGeometry(0.18, 1.2, 0.18), woodMat, -6.5, 0.6, 3 + i * 1.8);
    }
    mesh(this.group, new THREE.BoxGeometry(0.12, 0.14, 7.6), woodMat, -6.5, 0.85, 6.6);
    mesh(this.group, new THREE.BoxGeometry(0.12, 0.14, 7.6), woodMat, -6.5, 0.4, 6.6);

    // מדלעת ענקית וגינה
    const patch: Array<[number, number, number]> = [
      [6.2, 2.8, 0.55],
      [7.6, 4.2, 0.45],
      [5.4, 5.0, 0.4],
      [8.3, 1.8, 0.5],
      [6.8, 6.4, 0.5],
      [-4.8, 6.0, 0.42],
      [-6.2, 2.0, 0.38],
    ];
    const stemGeo = new THREE.CylinderGeometry(0.07, 0.1, 0.32, 5);
    const bodyGeo = new THREE.SphereGeometry(0.6, 8, 6);
    for (const [px, pz, s] of patch) {
      const pl = mesh(this.group, bodyGeo, pumpkin, px, 0.42 * s + 0.2, pz);
      pl.scale.set(s * 1.15, s * 0.82, s * 1.15);
      mesh(this.group, stemGeo, stem, px, 0.42 * s + 0.2 + 0.5 * s, pz);
    }

    // פרפרים/זוהר קסום קטן ליד הצריף
    const spark = makeGlow(radialTexture("rgba(200,235,255,0.9)", "rgba(120,190,255,0.3)", 64), 0x9fd8ff, 2.2, 0.35);
    spark.position.set(-3.5, 3.4, 3.6);
    this.group.add(spark);
  }
}

// ---------------------------------------------------------------- הערבה המפליקה

type WillowArm = {
  arm: THREE.Group;
  elbow: THREE.Group;
  wrist: THREE.Group;
  phase: number;
  baseZ: number;
  bend: number;
};

export class WillowView {
  readonly group = new THREE.Group();
  private arms: WillowArm[] = [];

  constructor() {
    const x = -52;
    const z = 24;
    const baseY = groundHeight(x, z);
    this.group.position.set(x, baseY, z);

    const bark = flat(0x3c2c24);
    const barkLight = flat(0x4e3a2c);
    const earth = flat(0x37301f);

    mesh(this.group, new THREE.CylinderGeometry(5.4, 6.6, 1.0, 10), earth, 0, 0.3, 0);
    const trunk = mesh(this.group, new THREE.CylinderGeometry(1.25, 2.1, 7.8, 7), bark, 0, 4.2, 0);
    trunk.rotation.z = 0.1;
    const trunk2 = mesh(this.group, new THREE.CylinderGeometry(0.8, 1.25, 5.2, 6), barkLight, 0.9, 6.2, 0.3);
    trunk2.rotation.z = -0.4;
    const burl = mesh(this.group, new THREE.SphereGeometry(1.7, 8, 6), bark, 0.2, 3.0, 0.7);
    burl.scale.set(1, 0.85, 1);

    const segGeo = (r0: number, r1: number, len: number): THREE.CylinderGeometry =>
      new THREE.CylinderGeometry(r1, r0, len, 6);
    const angles = [0.5, 1.85, 3.3, 4.55];
    angles.forEach((angle, i) => {
      const arm = new THREE.Group();
      arm.position.set(0, 6.6 + (i % 2) * 0.5, 0);
      arm.rotation.y = angle;
      arm.rotation.z = 0.12;
      const s1 = mesh(arm, segGeo(0.78, 0.5, 6.6), bark, 3.3, 0, 0);
      s1.rotation.z = -Math.PI / 2;

      const elbow = new THREE.Group();
      elbow.position.set(6.6, 0, 0);
      elbow.rotation.z = 0.45;
      const s2 = mesh(elbow, segGeo(0.5, 0.3, 5.2), barkLight, 2.6, 0, 0);
      s2.rotation.z = -Math.PI / 2;

      const wrist = new THREE.Group();
      wrist.position.set(5.2, 0, 0);
      for (const [ty, tz] of [
        [0.5, 0],
        [-0.45, 0.3],
        [0.1, -0.5],
      ] as Array<[number, number]>) {
        const twig = mesh(wrist, segGeo(0.26, 0.12, 3.0), bark, 1.4, 0, 0);
        twig.rotation.z = -Math.PI / 2;
        twig.rotation.y = tz;
        twig.position.set(1.4, ty, tz);
      }
      // גושי אזוב כהים
      const moss = mesh(elbow, new THREE.IcosahedronGeometry(1.15, 0), flat(0x243a2a), 2.2, 0.55, 0.2);
      moss.scale.set(1.3, 0.8, 1.1);

      elbow.add(wrist);
      arm.add(elbow);
      this.group.add(arm);
      this.arms.push({ arm, elbow, wrist, phase: i * 1.6, baseZ: 0.12, bend: 0.45 });
    });

    // שורשים חשופים
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.4;
      const root = mesh(this.group, segGeo(0.5, 0.22, 3.4), bark, Math.sin(a) * 3.2, 0.45, Math.cos(a) * 3.2);
      root.rotation.z = Math.sin(a) * 1.15;
      root.rotation.x = Math.cos(a) * 1.15;
    }
  }

  update(time: number): void {
    for (const a of this.arms) {
      a.arm.rotation.z = a.baseZ + Math.sin(time * 1.5 + a.phase) * 0.24;
      a.arm.rotation.x = Math.sin(time * 1.1 + a.phase * 1.3) * 0.16;
      a.elbow.rotation.z = a.bend + Math.sin(time * 2.2 + a.phase * 1.7) * 0.5;
      a.wrist.rotation.y = Math.sin(time * 1.9 + a.phase) * 0.7;
    }
  }
}

// ---------------------------------------------------------------- מגדל הינשופים

type FlyingOwl = {
  group: THREE.Group;
  wingL: THREE.Object3D;
  wingR: THREE.Object3D;
  radius: number;
  speed: number;
  phase: number;
  height: number;
};

export class OwleryView {
  readonly group = new THREE.Group();
  private owls: FlyingOwl[] = [];

  constructor() {
    const x = 92;
    const z = 24;
    const baseY = groundHeight(x, z);
    this.group.position.set(x, baseY, z);

    const stone = flat(0x9a9db4);
    const stoneDark = flat(0x6f7390);
    const roofPurple = flat(0x4d3f76, { roughness: 0.65, metalness: 0.1 });
    const owlDark = flat(0x5a4d44);
    const owlLight = flat(0xd9d2c4);

    mesh(this.group, new THREE.CylinderGeometry(3.4, 4.3, 17, 10), stone, 0, 8.5, 0);
    mesh(this.group, new THREE.CylinderGeometry(4.4, 4.4, 1.5, 10), stoneDark, 0, 17.6, 0);
    mesh(this.group, new THREE.ConeGeometry(5.0, 6.2, 10), roofPurple, 0, 20.4 + 1.6, 0);
    mesh(this.group, new THREE.SphereGeometry(0.35, 8, 6), flat(0xf2c75c, { metalness: 0.6, roughness: 0.3 }), 0, 27.0, 0);

    // פתחים מוארים בבסיס המגדל
    for (const a of [0.2, 2.3, -2.2]) {
      const win = mesh(this.group, new THREE.BoxGeometry(1.0, 1.6, 0.24), WINDOW_MAT, Math.sin(a) * 3.75, 6.5, Math.cos(a) * 3.75);
      win.rotation.y = a;
      const slit = mesh(this.group, new THREE.BoxGeometry(0.5, 1.0, 0.22), flat(0x2a2d44), Math.sin(a + 0.5) * 3.95, 12.5, Math.cos(a + 0.5) * 3.95);
      slit.rotation.y = a + 0.5;
    }

    // ינשופים perched על הגג
    const owlBody = new THREE.SphereGeometry(0.36, 8, 6);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26 + 0.3;
      const owl = mesh(this.group, owlBody, i % 2 === 0 ? owlLight : owlDark, Math.sin(a) * 4.5, 18.7, Math.cos(a) * 4.5);
      owl.scale.set(0.9, 1.25, 0.9);
    }

    // ינשופים שמרחפים סביב המגדל
    const wingGeo = new THREE.PlaneGeometry(1.7, 0.55);
    wingGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group();
      const body = mesh(g, owlBody, i % 2 === 0 ? owlLight : owlDark, 0, 0, 0);
      body.scale.set(1.25, 0.72, 0.8);
      const pivotL = new THREE.Group();
      pivotL.position.set(-0.15, 0.12, 0);
      mesh(pivotL, wingGeo, owlDark, -0.85, 0, 0);
      const pivotR = new THREE.Group();
      pivotR.position.set(0.15, 0.12, 0);
      mesh(pivotR, wingGeo, owlDark, 0.85, 0, 0);
      g.add(pivotL, pivotR);
      this.group.add(g);
      this.owls.push({
        group: g,
        wingL: pivotL,
        wingR: pivotR,
        radius: 9 + i * 2.6,
        speed: 0.45 + i * 0.11,
        phase: i * 1.7,
        height: 19 + (i % 2) * 3.2,
      });
    }
  }

  update(time: number): void {
    for (const o of this.owls) {
      const a = time * o.speed + o.phase;
      o.group.position.set(Math.cos(a) * o.radius, o.height + Math.sin(time * 0.9 + o.phase) * 2.2, Math.sin(a) * o.radius);
      o.group.rotation.y = -a + Math.PI; // אף לכיוון התנועה
      const flap = Math.sin(time * 8.5 + o.phase) * 0.6;
      o.wingL.rotation.z = -flap;
      o.wingR.rotation.z = flap;
    }
  }
}

// ---------------------------------------------------------------- החממות

export class GreenhousesView {
  readonly group = new THREE.Group();

  constructor() {
    const cx = -100;
    const cz = -152;
    const baseY = groundHeight(cx, cz);
    this.group.position.set(cx, baseY, cz);

    const glass = new THREE.MeshStandardMaterial({
      color: 0xa8f0d4,
      roughness: 0.12,
      metalness: 0.25,
      transparent: true,
      opacity: 0.36,
      emissive: 0x1f7a52,
      emissiveIntensity: 0.75,
      flatShading: true,
      depthWrite: false,
    });
    const frame = flat(0xd9dfe8, { roughness: 0.5, metalness: 0.2 });
    const baseStone = flat(0x7d828f);
    const soil = flat(0x4a3b2d);
    const leaf = flat(0x3f8f4e, { emissive: 0x123d22, emissiveIntensity: 0.4 });

    const plantGeo = new THREE.SphereGeometry(0.75, 7, 5);

    for (const gx of [-8.5, 8.5]) {
      for (const gz of [-15, 0, 15]) {
        // בסיס אבן
        mesh(this.group, new THREE.BoxGeometry(7.6, 1.0, 15.6), baseStone, gx, 0.5, gz);
        // קירות זכוכית
        mesh(this.group, new THREE.BoxGeometry(6.9, 3.3, 14.8), glass, gx, 2.65, gz);
        // גג זכוכית משופע
        const roof = mesh(this.group, gableGeometry(7.4, 15.2, 2.5), glass, gx, 4.3, gz);
        roof.renderOrder = 2;
        // קורות מתכת
        mesh(this.group, new THREE.BoxGeometry(0.2, 0.2, 15.4), frame, gx, 6.85, gz);
        for (const kz of [-7.4, 0, 7.4]) {
          for (const sx of [-1, 1]) {
            mesh(this.group, new THREE.BoxGeometry(0.22, 3.4, 0.22), frame, gx + sx * 3.5, 2.7, gz + kz);
          }
        }
        // אדנית וצמחים
        mesh(this.group, new THREE.BoxGeometry(5.6, 0.35, 13.2), soil, gx, 1.1, gz);
        for (let i = 0; i < 4; i++) {
          const pl = mesh(this.group, plantGeo, leaf, gx + ((i % 2) * 2 - 1) * 1.2, 2.0 + (i % 2) * 0.35, gz - 4.6 + i * 3.05);
          pl.scale.set(1, 0.9 + (i % 3) * 0.15, 1);
        }
      }
    }

    const glow = makeGlow(radialTexture("rgba(150,255,205,0.9)", "rgba(60,200,140,0.3)", 64), 0x7dffc0, 22, 0.16);
    glow.position.set(0, 6, 0);
    this.group.add(glow);
  }
}
