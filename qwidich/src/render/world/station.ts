import * as THREE from "three";
import { groundHeight } from "../../sim/terrain";
import { boxMesh, gableGeometry, makeGlow, makeSign, radialTexture, Smoke, WINDOW_MAT } from "./common";

/**
 * תחנת הוגסמיד: רציף עץ עם סככה ופנסים, בית תחנה קטן,
 * מגדל מים, מסילת רכבת שמטפסת אל הגבעות — וההוגוורטס אקספרס עומדת ברציף.
 */

const TRACK_Z = 214;
const TRACK_X0 = 140;
const TRACK_X1 = 252;

const flat = (color: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.88, flatShading: true, ...extra });

const crimson = flat(0x9e2430, { roughness: 0.6, metalness: 0.15 });
const crimsonDark = flat(0x7a1a24, { roughness: 0.65, metalness: 0.15 });
const blackMetal = flat(0x1c1e2a, { roughness: 0.55, metalness: 0.35 });
const brass = flat(0xd9ae52, { roughness: 0.32, metalness: 0.7 });
const wood = flat(0x5b3d27);
const woodDark = flat(0x3c291b);
const roofMat = flat(0x4c3b36, { roughness: 0.7 });

function buildTrack(): THREE.Group {
  const g = new THREE.Group();
  const railMat = flat(0x8d93a8, { roughness: 0.4, metalness: 0.55 });

  // אדנים
  const sleeperCount = Math.floor((TRACK_X1 - TRACK_X0) / 1.6);
  const sleepers = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.32, 0.14, 2.9),
    woodDark,
    sleeperCount,
  );
  const dummy = new THREE.Object3D();
  for (let i = 0; i < sleeperCount; i++) {
    const x = TRACK_X0 + i * 1.6;
    dummy.position.set(x, groundHeight(x, TRACK_Z) + 0.08, TRACK_Z);
    dummy.updateMatrix();
    sleepers.setMatrixAt(i, dummy.matrix);
  }
  sleepers.instanceMatrix.needsUpdate = true;
  g.add(sleepers);

  // פסים — מקטעים שמתאימים את עצמם לגובה השטח
  const step = 4;
  for (let x = TRACK_X0; x < TRACK_X1; x += step) {
    const y0 = groundHeight(x, TRACK_Z);
    const y1 = groundHeight(x + step, TRACK_Z);
    const dy = y1 - y0;
    const len = Math.hypot(step, dy) + 0.15;
    const angle = Math.atan2(dy, step);
    for (const side of [-0.78, 0.78]) {
      const rail = boxMesh(g, len, 0.14, 0.14, railMat, x + step / 2, (y0 + y1) / 2 + 0.24, TRACK_Z + side);
      rail.rotation.z = angle;
    }
  }
  return g;
}

function buildPlatform(): { group: THREE.Group; glowTex: THREE.CanvasTexture } {
  const g = new THREE.Group();
  const glowTex = radialTexture("rgba(255,232,170,0.95)", "rgba(255,180,80,0.3)", 64);
  g.position.set(0, groundHeight(199, 210), 0);

  const stone = flat(0x6e6c78);
  const deck = flat(0x6b5641);
  const roof = flat(0x35405f, { roughness: 0.6 });
  const metal = flat(0x262a3c);

  // רציף
  boxMesh(g, 38, 1.1, 5.6, stone, 199, 0.1, 210.2);
  boxMesh(g, 37.4, 0.16, 5.0, deck, 199, 0.73, 210.2);
  boxMesh(g, 37.4, 0.1, 0.24, flat(0xe8c36a), 199, 0.83, 212.72);

  // סככה
  const postXs = [182, 190, 199, 208, 216];
  for (const px of postXs) {
    for (const pz of [208.0, 212.4]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 3.9, 7), wood);
      post.position.set(px, 2.75, pz);
      g.add(post);
    }
    boxMesh(g, 0.22, 0.22, 4.7, wood, px, 4.72, 210.2);
  }
  boxMesh(g, 38.4, 0.24, 5.8, roof, 199, 4.95, 210.2);
  // גג משופע קל
  for (const side of [-1, 1]) {
    const slope = boxMesh(g, 38.4, 0.14, 2.6, roof, 199, 5.45, 210.2 + side * 1.55);
    slope.rotation.x = side * 0.42;
  }
  boxMesh(g, 38.4, 0.2, 0.22, flat(0xe8c36a), 199, 5.12, 212.95);

  // שלט התחנה
  const sign = makeSign("HOGSMEADE STATION", 13, 1.7, { bg: "#2c3350", fg: "#ffe2a0" });
  sign.position.set(199, 6.05, 212.98);
  sign.rotation.y = Math.PI;
  g.add(sign);

  // פנסים תלויים
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffe4a8, toneMapped: false });
  for (const lx of [186, 195, 204, 213]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), lampMat);
    lamp.position.set(lx, 4.1, 210.2);
    g.add(lamp);
    const glow = makeGlow(glowTex, 0xffc878, 4.2, 0.5);
    glow.position.set(lx, 4.1, 210.2);
    g.add(glow);
  }

  // ספסלים, ארגזים, פנסי רציף
  for (const bx of [188, 200, 212]) {
    boxMesh(g, 2.6, 0.16, 0.7, wood, bx, 1.32, 208.6);
    boxMesh(g, 2.6, 0.8, 0.14, wood, bx, 1.55, 208.25);
    for (const sx of [-1, 1]) boxMesh(g, 0.16, 0.55, 0.6, blackMetal, bx + sx * 1.05, 1.05, 208.6);
  }
  for (const [lx, lz] of [
    [180, 208.1],
    [220, 208.1],
    [236, 212.2],
  ] as Array<[number, number]>) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 4.2, 6), metal);
    pole.position.set(lx, 2.1, lz);
    g.add(pole);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.5), lampMat);
    lamp.position.set(lx, 4.35, lz);
    g.add(lamp);
    const glow = makeGlow(glowTex, 0xffc878, 3.6, 0.5);
    glow.position.set(lx, 4.35, lz);
    g.add(glow);
  }

  return { group: g, glowTex };
}

function buildStationHouse(smoke: Smoke): THREE.Group {
  const g = new THREE.Group();
  const hx = 190;
  const hz = 200;
  const baseY = groundHeight(hx, hz);
  g.position.set(hx, baseY, hz);
  // חזית פונה לדרום (+Z) — نحو הרציף והמסילה
  const wall = flat(0xd9cfbb);
  const stone = flat(0x7c7a86);

  boxMesh(g, 11.5, 5.4, 6.6, wall, 0, 2.7, 0);
  boxMesh(g, 12, 0.7, 7.0, stone, 0, 0.35, 0);
  const roof = new THREE.Mesh(gableGeometry(7.4, 12.2, 3.6), roofMat);
  roof.rotation.y = Math.PI / 2;
  roof.position.y = 5.4;
  g.add(roof);
  // קורות עץ
  for (const sx of [-5.5, -2, 2, 5.5]) {
    boxMesh(g, 0.26, 5.3, 0.18, woodDark, sx, 2.7, 3.38);
  }
  boxMesh(g, 11.6, 0.3, 0.18, woodDark, 0, 2.9, 3.38);
  boxMesh(g, 11.6, 0.3, 0.18, woodDark, 0, 5.25, 3.38);
  // דלת כפולה ושני חלונות מוארים
  boxMesh(g, 1.9, 3.0, 0.2, woodDark, 0, 1.55, 3.36);
  boxMesh(g, 0.16, 3.0, 0.22, flat(0xd8b25a), 0, 1.55, 3.4);
  for (const wx of [-3.7, 3.8]) {
    boxMesh(g, 1.5, 1.7, 0.18, WINDOW_MAT, wx, 3.4, 3.38);
    boxMesh(g, 1.7, 0.16, 0.24, woodDark, wx, 4.3, 3.42);
    boxMesh(g, 0.12, 1.7, 0.24, woodDark, wx, 3.4, 3.42);
  }
  // חלון עגול בעליית הגג
  const attic = new THREE.Mesh(new THREE.CircleGeometry(0.55, 16), WINDOW_MAT);
  attic.position.set(0, 6.6, 3.36);
  g.add(attic);

  // ארובה ועשן
  boxMesh(g, 0.95, 2.8, 0.95, stone, 3.4, 8.4, -1.4);
  smoke.add(hx + 3.4, baseY + 10.2, hz - 1.4, { count: 6, size: 2.4, rise: 3.6 });

  const glow = makeGlow(radialTexture("rgba(255,214,150,0.95)", "rgba(255,170,80,0.3)", 64), 0xffb45e, 9, 0.28);
  glow.position.set(0, 3.4, 4.4);
  g.add(glow);
  return g;
}

function addWheels(parent: THREE.Object3D, positions: Array<[number, number]>, radius: number, zOff: number): void {
  const wheelGeo = new THREE.CylinderGeometry(radius, radius, 0.24, 12);
  const rimGeo = new THREE.CylinderGeometry(radius * 0.55, radius * 0.55, 0.28, 10);
  for (const [wx, wy] of positions) {
    for (const sz of [-1, 1]) {
      const wheel = new THREE.Mesh(wheelGeo, blackMetal);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, wy, sz * zOff);
      parent.add(wheel);
      const rim = new THREE.Mesh(rimGeo, brass);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(wx, wy, sz * (zOff + 0.02));
      parent.add(rim);
    }
  }
}

function buildLocomotive(glowTex: THREE.CanvasTexture): { group: THREE.Group; lampGlow: THREE.Sprite } {
  const g = new THREE.Group();
  // שלד
  boxMesh(g, 10.2, 0.5, 2.5, blackMetal, 0, 0.72, 0);
  // דוד
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, 6.2, 14), crimson);
  boiler.rotation.z = Math.PI / 2;
  boiler.position.set(1.55, 2.05, 0);
  g.add(boiler);
  const front = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.7, 14), blackMetal);
  front.rotation.z = Math.PI / 2;
  front.position.set(4.9, 2.05, 0);
  g.add(front);
  // פסי זהב על הדוד
  for (const bx of [-0.6, 1.6, 3.8]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.16, 0.18, 14), brass);
    band.rotation.z = Math.PI / 2;
    band.position.set(bx, 2.05, 0);
    g.add(band);
  }
  // ארובה וקונוס
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.36, 1.9, 10), blackMetal);
  funnel.position.set(3.95, 4.05, 0);
  g.add(funnel);
  const funnelTop = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.52, 0.32, 10), brass);
  funnelTop.position.set(3.95, 5.08, 0);
  g.add(funnelTop);
  // כיפה
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.58, 10, 8), brass);
  dome.position.set(1.2, 3.28, 0);
  g.add(dome);
  // תא נהג
  boxMesh(g, 3.1, 3.0, 2.7, crimsonDark, -3.3, 2.45, 0);
  boxMesh(g, 3.5, 0.28, 3.05, blackMetal, -3.3, 4.08, 0);
  for (const sz of [-1, 1]) {
    boxMesh(g, 1.1, 0.95, 0.14, WINDOW_MAT, -3.3, 3.15, sz * 1.36);
    boxMesh(g, 1.5, 2.1, 0.12, flat(0x2a1a1c), -3.3, 1.8, sz * 1.36);
  }
  // מגן חזית
  const cow = new THREE.Mesh(new THREE.ConeGeometry(1.35, 1.5, 4), blackMetal);
  cow.rotation.z = -Math.PI / 2;
  cow.rotation.x = Math.PI / 4;
  cow.position.set(5.55, 0.75, 0);
  cow.scale.set(1, 1, 0.6);
  g.add(cow);
  // גלגלים ומטלטל
  addWheels(g, [[3.6, 0.82], [1.7, 0.82], [-1.3, 1.0], [-3.4, 1.0]], 0.8, 1.28);
  boxMesh(g, 6.6, 0.16, 0.1, brass, 1.2, 0.82, 1.52);
  // פנס קדמי
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff0c4, toneMapped: false }));
  lamp.position.set(5.6, 2.85, 0);
  g.add(lamp);
  const glow = makeGlow(glowTex, 0xffe0a0, 5.2, 0.6);
  glow.position.set(5.8, 2.85, 0);
  g.add(glow);
  return { group: g, lampGlow: glow };
}

function buildCarriage(roofColor: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  boxMesh(g, 9.4, 2.7, 2.5, roofColor, 0, 2.2, 0);
  boxMesh(g, 9.8, 0.42, 2.82, flat(0x2b2f44, { roughness: 0.6 }), 0, 3.72, 0);
  boxMesh(g, 9.46, 0.2, 2.58, brass, 0, 1.2, 0);
  boxMesh(g, 9.46, 0.16, 2.58, brass, 0, 3.2, 0);
  for (let i = 0; i < 5; i++) {
    const wx = -3.4 + i * 1.7;
    for (const sz of [-1, 1]) {
      boxMesh(g, 0.95, 1.05, 0.14, WINDOW_MAT, wx, 2.35, sz * 1.27);
    }
  }
  for (const ex of [-4.72, 4.72]) {
    boxMesh(g, 0.18, 2.4, 1.1, flat(0x24181a), ex, 2.15, 0);
  }
  addWheels(g, [[-3.1, 0.5], [3.1, 0.5]], 0.5, 1.2);
  boxMesh(g, 0.9, 0.16, 0.3, blackMetal, 4.95, 1.1, 0);
  boxMesh(g, 0.9, 0.16, 0.3, blackMetal, -4.95, 1.1, 0);
  return g;
}

function buildWaterTower(): THREE.Group {
  const g = new THREE.Group();
  const tx = 224;
  const tz = 201;
  const baseY = groundHeight(tx, tz);
  g.position.set(tx, baseY, tz);
  const tank = flat(0x5a3a28);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      boxMesh(g, 0.28, 5.6, 0.28, woodDark, sx * 1.55, 2.8, sz * 1.55);
    }
  }
  boxMesh(g, 4.2, 0.22, 4.2, woodDark, 0, 3.2, 0);
  boxMesh(g, 0.2, 0.2, 4.2, woodDark, 1.55, 2.2, 0);
  boxMesh(g, 0.2, 0.2, 4.2, woodDark, -1.55, 2.2, 0);
  const tub = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 3.1, 12), tank);
  tub.position.y = 7.1;
  g.add(tub);
  for (const hy of [6.0, 7.1, 8.2]) {
    const hoop = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.25, 0.14, 12), blackMetal);
    hoop.position.y = hy;
    g.add(hoop);
  }
  const cap = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.8, 12), roofMat);
  cap.position.y = 9.55;
  g.add(cap);
  // צינור מים אל המסילה
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 4.2, 7), blackMetal);
  pipe.rotation.x = Math.PI / 2.6;
  pipe.position.set(0, 5.2, 3.2);
  g.add(pipe);
  return g;
}

export class StationView {
  readonly group = new THREE.Group();
  private trainLamp: THREE.Sprite;

  constructor(smoke: Smoke) {
    this.group.add(buildTrack());
    const platform = buildPlatform();
    this.group.add(platform.group);
    this.group.add(buildStationHouse(smoke));
    this.group.add(buildWaterTower());

    // --- הרכבת ---
    const trainY = (x: number): number => groundHeight(x, TRACK_Z) + 0.95;
    const loco = buildLocomotive(platform.glowTex);
    loco.group.position.set(190, trainY(190), TRACK_Z);
    this.group.add(loco.group);
    this.trainLamp = loco.lampGlow;

    const carriageColors = [
      flat(0x2f4a66, { roughness: 0.6, metalness: 0.15 }),
      flat(0x5a2c3a, { roughness: 0.6, metalness: 0.15 }),
      flat(0x2f4a66, { roughness: 0.6, metalness: 0.15 }),
    ];
    const carXs = [201.5, 211.8, 222.1];
    carXs.forEach((cx, i) => {
      const car = buildCarriage(carriageColors[i] ?? carriageColors[0]!);
      car.position.set(cx, trainY(cx), TRACK_Z);
      this.group.add(car);
    });

    // עשן מהארובה
    smoke.add(190 + 3.95, trainY(190) + 5.2, TRACK_Z, { count: 9, size: 3.2, rise: 5.2 });
  }

  update(time: number): void {
    const glow = this.trainLamp.material as THREE.SpriteMaterial;
    glow.opacity = 0.52 + Math.sin(time * 3.2) * 0.08;
  }
}
