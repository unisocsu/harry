import * as THREE from "three";
import { CASTLE_HILL, groundHeight, LAKE } from "../../sim/terrain";
import { boxMesh, gableGeometry, makeGlow, radialTexture, WINDOW_MAT } from "./common";

/**
 * טירת הוגוורטס: האולם הגדול, מגדלים מחודדים, מגדל האסטרונומיה הגבוה,
 * הויאדוקט המחבר אותה אל הגבעה, ובית הסירות על שפת האגם.
 * הכל פרימיטיבים לואו־פולי — נכסים מקוריים.
 */

type Flag = { mesh: THREE.Mesh; base: number; phase: number };

const stone = new THREE.MeshStandardMaterial({ color: 0x8b90a9, roughness: 0.9, flatShading: true });
const stoneDark = new THREE.MeshStandardMaterial({ color: 0x656b88, roughness: 0.92, flatShading: true });
const stoneWarm = new THREE.MeshStandardMaterial({ color: 0xa49a8e, roughness: 0.9, flatShading: true });
const roofSlate = new THREE.MeshStandardMaterial({ color: 0x3e4c7c, roughness: 0.65, metalness: 0.12, flatShading: true });
const roofPurple = new THREE.MeshStandardMaterial({ color: 0x4d3f76, roughness: 0.65, metalness: 0.12, flatShading: true });
const goldMat = new THREE.MeshStandardMaterial({
  color: 0xf2c75c,
  metalness: 0.7,
  roughness: 0.3,
  emissive: 0x5a3f00,
  emissiveIntensity: 0.5,
});
const wood = new THREE.MeshStandardMaterial({ color: 0x5b3f2a, roughness: 0.9, flatShading: true });
const flagRed = new THREE.MeshStandardMaterial({ color: 0xb93a44, roughness: 0.8, side: THREE.DoubleSide });
const flagGold = new THREE.MeshStandardMaterial({ color: 0xe7b84a, roughness: 0.8, side: THREE.DoubleSide });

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

export class CastleView {
  /** כל הטירה בקואורדינטות עולם */
  readonly group = new THREE.Group();
  /** חלק הטירה עצמה — מקומי סביב גבעת הטירה */
  private root = new THREE.Group();
  private flags: Flag[] = [];

  constructor() {
    this.group.add(this.root);
    this.buildCastle();
    this.buildViaduct();
    this.buildBoathouse();
  }

  private addTower(
    x: number,
    z: number,
    r: number,
    h: number,
    roofH: number,
    roofMat: THREE.Material,
    opts: { baseY?: number; mat?: THREE.Material; flag?: boolean } = {},
  ): void {
    const baseY = opts.baseY ?? 0;
    const g = this.root;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r, h, 8), opts.mat ?? stone);
    body.position.set(x, baseY + h / 2, z);
    g.add(body);

    const crown = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.14, r * 1.02, 1.4, 8), stoneDark);
    crown.position.set(x, baseY + h + 0.35, z);
    g.add(crown);

    const roofY = baseY + h + 1.0;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(r * 1.32, roofH, 8), roofMat);
    roof.position.set(x, roofY + roofH / 2, z);
    g.add(roof);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.32, r * 0.16), 8, 6), goldMat);
    finial.position.set(x, roofY + roofH + 0.25, z);
    g.add(finial);

    if (opts.flag) {
      const mat = opts.flag && this.flags.length % 2 === 0 ? flagRed : flagGold;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.2, 5), stoneDark);
      pole.position.set(x, roofY + roofH + 1.6, z);
      g.add(pole);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.25), mat);
      flag.geometry.translate(1.2, 0, 0);
      flag.position.set(x, roofY + roofH + 2.6, z);
      g.add(flag);
      this.flags.push({ mesh: flag, base: 0.3, phase: x * 0.37 });
    }

    // חלונות מוארים בצד הפונה למגרש (+Z)
    const count = Math.max(2, Math.round(h / 9));
    for (let i = 0; i < count; i++) {
      const wy = baseY + h * (0.32 + (0.5 * i) / Math.max(1, count - 1));
      box(g, 0.44, 1.15, 0.16, WINDOW_MAT, x, wy, z + r * 0.93);
    }
  }

  private buildCastle(): void {
    const g = this.root;
    const baseY = groundHeight(CASTLE_HILL.x, CASTLE_HILL.z);
    g.position.set(CASTLE_HILL.x, baseY, CASTLE_HILL.z);

    // --- האולם הגדול ---
    box(g, 26, 9, 12, stoneWarm, 16, 4.5, 10);
    const hallRoof = new THREE.Mesh(gableGeometry(13.2, 27.6, 7.4), roofSlate);
    hallRoof.rotation.y = Math.PI / 2;
    hallRoof.position.set(16, 9, 10);
    g.add(hallRoof);
    // חלונות גבוהים וקשתות תמיכה
    for (let i = 0; i < 6; i++) {
      const wx = 6.5 + i * 3.8;
      box(g, 1.15, 3.9, 0.18, WINDOW_MAT, wx, 4.3, 16.08);
      if (i < 5) box(g, 0.55, 7.2, 0.8, stoneDark, wx + 1.9, 3.6, 16.3);
    }
    // כניסה מקושתת בקצה המערבי של האולם
    box(g, 2.6, 5.2, 0.3, stoneDark, 3.0, 2.6, 15.6);

    // --- הליבה המרכזית ---
    box(g, 22, 24, 16, stone, -8, 12, -6);
    const keepRoof = new THREE.Mesh(gableGeometry(23, 17, 6.5), roofSlate);
    keepRoof.position.set(-8, 24, -6);
    g.add(keepRoof);
    for (let i = 0; i < 5; i++) {
      box(g, 1.5, 1.6, 1.2, stoneDark, -18 + i * 5, 25.0, 1.5);
      box(g, 0.6, 2.4, 0.2, WINDOW_MAT, -16 + i * 4, 14 + (i % 2) * 5, 2.12);
      box(g, 0.6, 2.4, 0.2, WINDOW_MAT, -16 + i * 4, 10 + (i % 2) * 4, 2.12);
    }

    // גשר אבן פנימי בין האולם לליבה
    box(g, 8, 3.2, 2.4, stoneDark, 2, 7, 3);

    // --- מגדלים ---
    this.addTower(-2, 2, 4.7, 32, 11, roofSlate, { flag: true });
    this.addTower(20, -10, 3.9, 40, 13, roofPurple, { flag: true }); // מגדל האסטרונומיה
    this.addTower(-21, -12, 3.7, 27, 10, roofPurple, { flag: true });
    this.addTower(-12, -4, 2.9, 36, 12, roofSlate, { flag: false });
    this.addTower(-19, 5, 2.3, 18, 6.5, roofSlate, {});
    this.addTower(6, -14, 2.6, 21, 7.5, roofPurple, {});
    this.addTower(30, 4, 2.2, 17, 6.5, roofSlate, {});
    this.addTower(24, 16, 2.0, 14, 5.5, roofPurple, {});

    // --- חומה נמוכה וחצר קדמית ---
    box(g, 34, 2.6, 1.0, stoneDark, 6, 1.3, 22);
    box(g, 2.4, 4.6, 2.4, stone, -8, 2.3, 22);
    box(g, 2.4, 4.6, 2.4, stone, 20, 2.3, 22);
  }

  private buildViaduct(): void {
    const g = this.root;
    // הויאדוקט יוצא מהגבעה מזרחה, בגובה הקרוב לרמת הטירה (מקומית)
    const deckY = -2.0;
    const z = 10;
    box(g, 62, 1.5, 5.2, stone, 61, deckY, z);
    box(g, 62, 1.1, 0.45, stoneDark, 61, deckY + 1.2, z + 2.45);
    box(g, 62, 1.1, 0.45, stoneDark, 61, deckY + 1.2, z - 2.45);
    for (const px of [36, 46, 56, 66, 76, 86]) {
      box(g, 2.4, 32, 4.4, stoneDark, px, deckY - 16, z);
    }
    // מגדל שער בקצה המזרחי, על הקרקע שמתחת
    const endGround = groundHeight(CASTLE_HILL.x + 94, CASTLE_HILL.z + z) - groundHeight(CASTLE_HILL.x, CASTLE_HILL.z);
    this.addTower(94, z, 3.2, 22, 6.5, roofSlate, { baseY: endGround, mat: stoneWarm });
  }

  private buildBoathouse(): void {
    const bx = -4;
    const bz = -175;
    const baseY = groundHeight(bx, bz);
    const g = new THREE.Group();
    g.position.set(bx, baseY, bz);
    this.group.add(g);

    const localWater = LAKE.level - baseY;
    // יסוד אבן משופע לתוך המים
    box(g, 10, 2.6, 9, stoneDark, 0, -1.2, 0);
    // בית הסירות
    box(g, 5.4, 3.6, 4.4, stoneWarm, 0, 1.9, 0);
    const roof = new THREE.Mesh(gableGeometry(4.9, 5.9, 2.8), roofSlate);
    roof.rotation.y = Math.PI / 2;
    roof.position.set(0, 3.7, 0);
    g.add(roof);
    box(g, 1.3, 2.2, 0.2, wood, 0, 1.4, 2.26);
    box(g, 0.8, 0.9, 0.2, WINDOW_MAT, -1.8, 2.0, 2.24);
    box(g, 0.8, 0.9, 0.2, WINDOW_MAT, 1.8, 2.0, 2.24);

    // רציף עץ יורד אל המים
    const dockY = localWater + 0.55;
    box(g, 2.6, 0.28, 10, wood, 0, dockY, 6.5);
    for (const pz of [2.5, 5, 7.5, 10.5]) {
      box(g, 0.24, 2.2, 0.24, wood, -1.05, dockY - 0.9, pz);
      box(g, 0.24, 2.2, 0.24, wood, 1.05, dockY - 0.9, pz);
    }
    // כבש ירידה מהמצעה לרציף
    const ramp = box(g, 2.2, 0.24, 6.2, wood, 0, (0.4 + dockY) / 2 + 0.25, 4.4);
    ramp.rotation.x = Math.atan2(0.4 - dockY, 5.6);

    // פנסים
    const glowTex = radialTexture("rgba(255,236,180,0.95)", "rgba(255,180,80,0.35)", 64);
    for (const [lx, ly, lz] of [
      [-2.2, 3.2, 2.6],
      [1.1, dockY + 1.5, 11.2],
    ] as Array<[number, number, number]>) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe6a8, toneMapped: false }));
      lamp.position.set(lx, ly, lz);
      g.add(lamp);
      const glow = makeGlow(glowTex, 0xffcf7a, 3.2, 0.55);
      glow.position.set(lx, ly, lz);
      g.add(glow);
    }
  }

  update(time: number): void {
    for (const f of this.flags) {
      f.mesh.rotation.y = f.base + Math.sin(time * 3.1 + f.phase) * 0.35;
    }
  }
}
