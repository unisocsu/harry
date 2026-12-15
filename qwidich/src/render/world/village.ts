import * as THREE from "three";
import { groundHeight, SHACK_HILL } from "../../sim/terrain";
import { boxMesh, gableGeometry, makeGlow, makeSign, radialTexture, Smoke, WINDOW_MAT } from "./common";

/**
 * הוגסמיד: רחוב ראשי עם בקתות ציוריות, שלושת המטאטאים, האנידוקס,
 * דואר הינשופים, עץ מקושט בכיכר — ובקצה, הצריף המיילל על הגבעה.
 */

const flat = (color: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.88, flatShading: true, ...extra });

const darkWood = flat(0x3b2a1e);
const roofSnow = flat(0xdfe6f2, { roughness: 0.7 });
const stone = flat(0x7c7a86);

function box(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
): THREE.Mesh {
  return boxMesh(parent, w, h, d, mat, x, y, z);
}

type CottageOpts = {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  roofH: number;
  wall: number;
  roof: number;
  rot?: number;
  ridgeAlongX?: boolean;
  chimney?: boolean;
  windowMat?: THREE.Material;
};

function makeCottage(o: CottageOpts): THREE.Group {
  const g = new THREE.Group();
  g.position.set(o.x, groundHeight(o.x, o.z) + 0.02, o.z);
  g.rotation.y = o.rot ?? 0;

  const wallMat = flat(o.wall);
  const roofMat = flat(o.roof, { roughness: 0.72 });
  box(g, o.w, o.h, o.d, wallMat, 0, o.h / 2, 0);

  // גג משופע
  const ridgeX = o.ridgeAlongX ?? o.w >= o.d;
  const roofGeo = ridgeX ? gableGeometry(o.d + 0.9, o.w + 0.9, o.roofH) : gableGeometry(o.w + 0.9, o.d + 0.9, o.roofH);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  if (ridgeX) roof.rotation.y = Math.PI / 2;
  roof.position.y = o.h;
  g.add(roof);

  // שכבת "כפור" דקה על הרכס
  box(g, ridgeX ? o.w * 0.86 : 0.55, 0.12, ridgeX ? 0.55 : o.d * 0.86, roofSnow, 0, o.h + o.roofH + 0.02, 0);

  const winMat = o.windowMat ?? WINDOW_MAT;
  const wy = o.h * 0.56;
  const frontZ = o.d / 2 + 0.07;
  // דלת כהה
  box(g, 1.0, 1.9, 0.14, darkWood, 0, 0.95, frontZ);
  // חלונות חזית וגב
  for (const sx of [-1, 1]) {
    if (o.w > 7.6) box(g, 0.85, 1.05, 0.14, winMat, sx * o.w * 0.3, wy, frontZ);
    box(g, 0.8, 0.95, 0.14, winMat, sx * o.w * 0.28, wy, -(o.d / 2 + 0.07));
  }
  if (o.w > 9.5) {
    box(g, 0.85, 1.05, 0.14, winMat, 0, wy + 0.1, frontZ);
  }

  if (o.chimney !== false) {
    box(g, 0.85, 2.4, 0.85, stone, o.w * 0.27, o.h + o.roofH * 0.55 + 0.7, -o.d * 0.14);
  }
  return g;
}

function addTimberFrame(g: THREE.Group, w: number, h: number, d: number): void {
  const z = d / 2 + 0.1;
  for (const sx of [-1, 1]) {
    box(g, 0.28, h, 0.16, darkWood, sx * (w / 2 - 0.2), h / 2, z);
  }
  box(g, w, 0.28, 0.16, darkWood, 0, h * 0.52, z);
  box(g, w, 0.28, 0.16, darkWood, 0, h - 0.15, z);
  for (const sx of [-0.5, 0.5]) {
    box(g, 0.24, h * 0.5, 0.16, darkWood, sx * w * 0.72, h * 0.27, z);
  }
  box(g, 0.24, h * 0.46, 0.16, darkWood, -w * 0.08, h * 0.76, z);
  box(g, 0.24, h * 0.46, 0.16, darkWood, w * 0.08, h * 0.76, z);
}

export class HogsmeadeView {
  readonly group = new THREE.Group();
  private sparkles: THREE.Sprite[] = [];

  constructor(smoke: Smoke) {
    const glowTex = radialTexture("rgba(255,214,150,0.95)", "rgba(255,170,80,0.3)", 64);
    const pad = new THREE.CylinderGeometry(0.16, 0.16, 0.16, 6);

    // --- רחוב מרוצף ---
    box(this.group, 80, 0.12, 5.8, flat(0x504d5c), 111, 0.05, 186);
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 9.5, 0.12, 18), flat(0x54515e));
    plaza.position.set(148, 0.05, 186);
    this.group.add(plaza);

    // --- שורת צפון (חזית לדרום, +Z) ---
    const north: CottageOpts[] = [
      { x: 82, z: 176.6, w: 8.2, d: 6.6, h: 4.7, roofH: 3.1, wall: 0xd8cdb8, roof: 0x5a3a52, rot: -0.05, chimney: true },
      // 94.5 נבנה בנפרד למטה — האנידוקס, עם סוכך וממתקים
      { x: 106.6, z: 176.8, w: 8.4, d: 6.8, h: 5.6, roofH: 3.4, wall: 0xb08a6a, roof: 0x3f4a70, rot: 0.035, chimney: true },
      { x: 117.6, z: 177.4, w: 7.4, d: 6.2, h: 4.2, roofH: 2.8, wall: 0xcac1b0, roof: 0x4a3d63, rot: -0.05, chimney: true },
      { x: 128, z: 176.9, w: 7.8, d: 6.4, h: 5.0, roofH: 3.2, wall: 0x9c8f80, roof: 0x5c3440, rot: 0.06, chimney: true },
    ];
    for (const c of north) this.group.add(makeCottage(c));

    // --- שורת דרום (חזית לצפון, -Z) ---
    const south: CottageOpts[] = [
      { x: 104.6, z: 196.2, w: 7.4, d: 6.0, h: 4.4, roofH: 2.8, wall: 0x8f8a99, roof: 0x3f4a70, rot: Math.PI + 0.04, chimney: true },
      { x: 115.6, z: 196.6, w: 8.0, d: 6.6, h: 4.9, roofH: 3.2, wall: 0xd8c8a8, roof: 0x4b3f6b, rot: Math.PI - 0.03, chimney: true },
      { x: 125.8, z: 196.0, w: 8.6, d: 6.5, h: 5.8, roofH: 3.5, wall: 0xa6724e, roof: 0x3a3f5c, rot: Math.PI + 0.04, chimney: true },
      { x: 136.4, z: 196.5, w: 7.2, d: 6.0, h: 4.3, roofH: 2.9, wall: 0xd9d2c4, roof: 0x6a3a45, rot: Math.PI - 0.05, chimney: true },
    ];
    for (const c of south) this.group.add(makeCottage(c));

    // --- שלושת המטאטאים (פונדק) ---
    const inn = makeCottage({
      x: 92.5,
      z: 196.6,
      w: 13,
      d: 8.2,
      h: 7.2,
      roofH: 4.2,
      wall: 0xcfc1a6,
      roof: 0x4a3a30,
      rot: Math.PI + 0.02,
      ridgeAlongX: true,
      chimney: true,
    });
    addTimberFrame(inn, 13, 7.2, 8.2);
    // חלונות גדולים ומוארים במיוחד
    for (const wx of [-3.6, 0, 3.6]) {
      box(inn, 1.5, 1.4, 0.16, WINDOW_MAT, wx, 3.4, 4.17);
      box(inn, 0.9, 0.9, 0.14, WINDOW_MAT, wx, 6.0, 4.15);
    }
    // שלט תלוי עם מטאטא זהב
    box(inn, 0.16, 0.16, 1.8, darkWood, 5.8, 5.2, 4.9);
    box(inn, 0.16, 2.8, 0.16, darkWood, 5.8, 3.8, 4.2);
    const handle = box(inn, 0.08, 1.5, 0.08, flat(0xf2c75c, { metalness: 0.5, roughness: 0.35 }), 5.8, 3.75, 5.5);
    handle.rotation.z = 0.9;
    const bristle = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.8, 6), flat(0xd9a441, { metalness: 0.4, roughness: 0.4 }));
    bristle.position.set(6.25, 3.3, 5.5);
    bristle.rotation.z = 0.9;
    inn.add(bristle);
    const innGlow = makeGlow(glowTex, 0xffb45e, 12, 0.32);
    innGlow.position.set(0, 4.0, 5.6);
    inn.add(innGlow);
    const innSign = makeSign("THREE BROOMSTICKS", 4.8, 1.2, { bg: "#3d2a1c", fg: "#ffd98a" });
    innSign.position.set(5.8, 6.0, 5.52);
    inn.add(innSign);
    // ארובה גדולה עם עשן
    box(inn, 1.2, 3.6, 1.2, stone, 3.4, 9.6, -1.2);
    smoke.add(92.5 - 3.4, 12.6, 196.6 + 1.2, { count: 6, size: 2.6, rise: 4.0 });
    this.group.add(inn);

    // --- האנידוקס: חזית מתוקה עם סוכך פסים ---
    const honey = makeCottage({
      x: 94.5,
      z: 176.2,
      w: 10.5,
      d: 7.2,
      h: 5.2,
      roofH: 3.7,
      wall: 0xe7c5c9,
      roof: 0x7b3b56,
      rot: 0.02,
      ridgeAlongX: true,
      chimney: true,
      windowMat: new THREE.MeshBasicMaterial({ color: 0xff9fd0, toneMapped: false }),
    });
    const stripes = [0xff8fbf, 0xfff1e0];
    for (let i = 0; i < 8; i++) {
      const s = box(honey, 1.05, 0.16, 1.9, flat(stripes[i % 2] ?? 0xffffff, { side: THREE.DoubleSide }), -3.7 + i * 1.05, 3.55, 4.3);
      s.rotation.x = 0.5;
    }
    // צנצנות סוכריות צבעוניות בחלון
    const candyColors = [0xff7fb0, 0x8fe3ff, 0xffe57a, 0x9dff9a, 0xc39bff];
    for (let i = 0; i < 6; i++) {
      const c = new THREE.Mesh(pad, flat(candyColors[i % candyColors.length] ?? 0xffffff, { emissive: 0x442244, emissiveIntensity: 0.4 }));
      c.position.set(-1.6 + i * 0.65, 2.85, 3.68);
      c.scale.set(1.2, 1.9, 1);
      honey.add(c);
    }
    const honeyGlow = makeGlow(radialTexture("rgba(255,170,220,0.95)", "rgba(255,120,190,0.3)", 64), 0xff8fd0, 10, 0.28);
    honeyGlow.position.set(0, 3.4, 5.2);
    honey.add(honeyGlow);
    const honeySign = makeSign("HONEYDUKES", 4.6, 1.1, { bg: "#5a2740", fg: "#ffd6ec" });
    honeySign.position.set(0, 4.72, 3.66);
    honey.add(honeySign);
    this.group.add(honey);
    smoke.add(94.5 + 2.8, 9.1, 176.2 - 1.0, { count: 5, size: 2.1, rise: 3.2 });

    // --- דואר הינשופים ---
    const post = makeCottage({
      x: 115.6,
      z: 196.6,
      w: 8.0,
      d: 6.6,
      h: 4.9,
      roofH: 3.2,
      wall: 0xd8c8a8,
      roof: 0x4b3f6b,
      rot: Math.PI - 0.03,
      chimney: true,
    });
    const postSign = makeSign("OWL POST", 3.6, 0.9, { bg: "#2e2a48", fg: "#e6dcff" });
    postSign.position.set(0, 4.25, 3.38);
    post.add(postSign);
    const postOwl = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), flat(0xcfc6b5));
    postOwl.scale.set(0.95, 1.3, 0.9);
    postOwl.position.set(0, 8.4, -0.4);
    post.add(postOwl);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffe27a, toneMapped: false }));
      eye.position.set(sx * 0.16, 8.5, 0.02);
      post.add(eye);
    }
    this.group.add(post);

    // --- פנסי רחוב ---
    const metal = flat(0x24283a);
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffe1a0, toneMapped: false });
    const lampSpots: Array<[number, number]> = [
      [78, 182.6],
      [92, 189.4],
      [106, 182.6],
      [120, 189.4],
      [134, 182.6],
      [141, 189.4],
    ];
    for (const [lx, lz] of lampSpots) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 3.4, 6), metal);
      pole.position.set(lx, 1.7, lz);
      this.group.add(pole);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), lampMat);
      lamp.position.set(lx, 3.55, lz);
      this.group.add(lamp);
      const glow = makeGlow(glowTex, 0xffc878, 3.4, 0.5);
      glow.position.set(lx, 3.55, lz);
      this.group.add(glow);
    }

    // --- עץ מקושט בכיכר ---
    const tree = new THREE.Group();
    tree.position.set(148, 0.1, 186);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.7, 2.4, 7), flat(0x4a3222));
    trunk.position.y = 1.2;
    tree.add(trunk);
    const pine = flat(0x1e4a34);
    for (const [r, h, y] of [
      [4.6, 6.0, 5.2],
      [3.4, 4.8, 8.2],
      [2.2, 3.6, 10.8],
    ] as Array<[number, number, number]>) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), pine);
      cone.position.y = y;
      tree.add(cone);
    }
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.6, 0),
      new THREE.MeshBasicMaterial({ color: 0xffe27a, toneMapped: false }),
    );
    star.position.y = 12.9;
    tree.add(star);
    const colors = [0xffe27a, 0xff6b6b, 0x7fe3ff, 0xff9ad5, 0x9dff9a];
    const bulbGeo = new THREE.SphereGeometry(0.17, 6, 5);
    const bulbMats = colors.map((c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
    let seed = 7;
    const rnd = (): number => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < 26; i++) {
      const tier = i % 3;
      const rad = [4.0, 2.9, 1.8][tier] ?? 3;
      const baseY = [4.6, 7.6, 10.2][tier] ?? 5;
      const a = rnd() * Math.PI * 2;
      const rr = rad * (0.55 + rnd() * 0.4);
      const bulb = new THREE.Mesh(bulbGeo, bulbMats[i % bulbMats.length] ?? bulbMats[0]!);
      bulb.position.set(Math.cos(a) * rr, baseY + rnd() * 2.4 - tier * 0.6, Math.sin(a) * rr);
      tree.add(bulb);
    }
    const treeGlow = makeGlow(radialTexture("rgba(255,230,160,0.8)", "rgba(255,180,90,0.25)", 64), 0xffd48a, 16, 0.26);
    treeGlow.position.y = 8;
    tree.add(treeGlow);
    this.group.add(tree);
    this.sparkles.push(treeGlow);
  }

  update(time: number): void {
    for (let i = 0; i < this.sparkles.length; i++) {
      const s = this.sparkles[i];
      if (s) (s.material as THREE.SpriteMaterial).opacity = 0.22 + Math.sin(time * 1.7 + i) * 0.06;
    }
  }
}

/** הצריף המיילל — בית נטוי ומפחיד על גבעה מעל הוגסמיד */
export class ShackView {
  readonly group = new THREE.Group();

  constructor() {
    const x = SHACK_HILL.x;
    const z = SHACK_HILL.z;
    const baseY = groundHeight(x, z);
    this.group.position.set(x, baseY, z);

    const house = new THREE.Group();
    house.rotation.z = 0.055;
    house.rotation.y = 0.35;
    const wallMat = flat(0x3c3446);
    const roofMat = flat(0x262338);
    const boardMat = flat(0x8b7a64);

    box(house, 9.5, 5.2, 7, wallMat, 0, 2.6, 0);
    box(house, 7, 2.5, 5.8, flat(0x463e58), 0.2, 6.35, 0);
    const roof = new THREE.Mesh(gableGeometry(8.0, 10.6, 3.8), roofMat);
    roof.rotation.y = Math.PI / 2;
    roof.position.set(0, 7.6, 0);
    house.add(roof);
    const chimney = box(house, 0.9, 3.4, 0.9, flat(0x2f2a3c), -2.6, 9.8, -1.2);
    chimney.rotation.z = 0.2;

    // חלונות אפלים מרושתים בקרשים
    for (const wx of [-2.8, 0, 2.8]) {
      box(house, 1.15, 1.5, 0.16, flat(0x0f0f1c), wx, 3.3, 3.56);
      const b1 = box(house, 1.9, 0.16, 0.12, boardMat, wx, 3.45, 3.66);
      b1.rotation.z = 0.22;
      const b2 = box(house, 1.9, 0.16, 0.12, boardMat, wx, 3.1, 3.66);
      b2.rotation.z = -0.28;
    }
    box(house, 1.2, 2.1, 0.14, flat(0x1a1622), 0, 1.05, 3.58);
    this.group.add(house);

    // גדר שבורה
    for (let i = 0; i < 9; i++) {
      const a = i * 0.78 + 0.2;
      const r = 13 + (i % 3) * 1.2;
      const plank = box(this.group, 0.2, 1.9 + (i % 2) * 0.5, 0.2, boardMat, Math.cos(a) * r, 0.9, Math.sin(a) * r);
      plank.rotation.z = (i % 2 === 0 ? 1 : -1) * (0.12 + (i % 3) * 0.1);
      plank.rotation.y = a;
    }

    // עצים מתים עקומים
    const bark = flat(0x2e2a36);
    for (const [tx, tz, rot] of [
      [-10, 4, 0.2],
      [9, -5, -0.25],
      [7, 8, 0.1],
    ] as Array<[number, number, number]>) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.45, 4.6, 5), bark);
      trunk.position.set(tx, 2.3, tz);
      trunk.rotation.z = rot;
      this.group.add(trunk);
      for (const [by, bz] of [
        [0.6, 0.3],
        [-0.2, -0.5],
      ] as Array<[number, number]>) {
        const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.17, 2.6, 5), bark);
        branch.position.set(tx + by * 1.4, 4.2 + bz, tz);
        branch.rotation.z = rot + by * 1.1;
        this.group.add(branch);
      }
    }

    // הילה חיוורת ומסתורית
    const eerie = makeGlow(radialTexture("rgba(170,220,255,0.8)", "rgba(90,120,220,0.25)", 64), 0x9fb8ff, 18, 0.18);
    eerie.position.set(0, 8, 0);
    this.group.add(eerie);
  }
}
