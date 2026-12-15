import * as THREE from "three";
import { groundHeight, LAKE, lakeDistance, CASTLE_HILL, smoothstep } from "../../sim/terrain";
import { canvas2d, makeGlow, radialTexture, smooth } from "./common";

/**
 * שטח העולם הפתוח: רשת אחת גדולה עם צבעי קודקודים (דשא, יער, סלע, שלג, חוף)
 * + האגם השחור עם מים זורמים, דיונון ענק וסירות משוטים קטנות.
 */

const SIZE = 760;
const SEG = 150;

const COL = {
  grassA: new THREE.Color(0x2b5a36),
  grassB: new THREE.Color(0x386a3e),
  forest: new THREE.Color(0x1c3d2d),
  dirt: new THREE.Color(0x4b463c),
  sand: new THREE.Color(0x6d6450),
  under: new THREE.Color(0x102238),
  rock: new THREE.Color(0x5c6278),
  rockDark: new THREE.Color(0x3d4560),
  snow: new THREE.Color(0xe4edfb),
};

function terrainColor(x: number, z: number, h: number, dLake: number, out: THREE.Color): void {
  const n = Math.sin(x * 0.13 + 1.7) * Math.cos(z * 0.11 - 0.3) * 0.5 + 0.5;
  out.copy(COL.grassA).lerp(COL.grassB, n);

  // היער האסור — ירוק כהה ואפל
  const fd = Math.hypot((x + 165) / 96, (z - 45) / 82);
  const forestT = 1 - smooth(0.72, 1.2, fd);
  if (forestT > 0) out.lerp(COL.forest, forestT * (0.65 + 0.35 * n));

  // הוגסמיד — אדמה מרוקעת סביב הבתים
  const vd = Math.hypot(x - 108, z - 186);
  const villageT = 1 - smoothstep(26, 48, vd);
  if (villageT > 0) out.lerp(COL.dirt, villageT * 0.55);

  // חוף ואגן האגם
  if (dLake < 1.14) {
    if (dLake < 1) {
      const deep = smoothstep(1.0, 0.62, dLake);
      out.lerp(COL.sand, (1 - deep) * 0.85);
      out.lerp(COL.under, smoothstep(0.95, 0.7, dLake));
    } else {
      const shoreT = 1 - smoothstep(1.0, 1.14, dLake);
      out.lerp(COL.sand, shoreT * 0.8);
    }
  }

  // סלעים ופסגות מושלגות
  const castleDist = Math.hypot(x - CASTLE_HILL.x, z - CASTLE_HILL.z);
  const crag = 1 - smoothstep(CASTLE_HILL.radius * 0.55, CASTLE_HILL.radius * 0.95, castleDist);
  const rockT = Math.max(smoothstep(15, 32, h), crag * smoothstep(5, 16, h));
  if (rockT > 0) {
    out.lerp(COL.rockDark, rockT * (0.55 + 0.25 * n));
    out.lerp(COL.rock, rockT * 0.45 * (1 - n));
  }
  const snowT = smoothstep(40, 55, h);
  if (snowT > 0) out.lerp(COL.snow, snowT);
}

export function buildTerrain(): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.getAttribute("position");
  const colors = new Float32Array(pos.count * 3);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = groundHeight(x, z);
    pos.setY(i, h - 0.22);
    terrainColor(x, z, h, lakeDistance(x, z), tmp);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.96,
    metalness: 0,
    flatShading: true,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = "terrain";
  return mesh;
}

function waterTexture(): THREE.CanvasTexture {
  const [c, ctx] = canvas2d(256, 256);
  ctx.fillStyle = "#1b4677";
  ctx.fillRect(0, 0, 256, 256);
  // גלי אור עדינים
  for (let i = 0; i < 70; i++) {
    const y = Math.random() * 256;
    const x = Math.random() * 256;
    const len = 14 + Math.random() * 46;
    ctx.strokeStyle = `rgba(150, 205, 255, ${0.06 + Math.random() * 0.16})`;
    ctx.lineWidth = 1 + Math.random() * 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + len * 0.3, y - 3, x + len * 0.6, y + 3, x + len, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

type Boat = { group: THREE.Group; phase: number; baseY: number };

type Tentacle = {
  segments: THREE.Object3D[];
  group: THREE.Group;
  baseY: number;
  phase: number;
};

/** האגם השחור: מים, סירות, והדיונון הענק שמציץ מדי פעם */
export class LakeView {
  readonly group = new THREE.Group();
  private waterMat: THREE.MeshStandardMaterial;
  private boats: Boat[] = [];
  private tentacles: Tentacle[] = [];
  private head: THREE.Group;
  private headBaseY: number;
  private glowTex: THREE.CanvasTexture;

  constructor() {
    this.glowTex = radialTexture("rgba(180,225,255,0.9)", "rgba(90,150,255,0.3)", 64);

    // --- מים ---
    const waterGeo = new THREE.CircleGeometry(1, 64);
    waterGeo.rotateX(-Math.PI / 2);
    this.waterMat = new THREE.MeshStandardMaterial({
      map: waterTexture(),
      color: 0xb8d4ff,
      roughness: 0.26,
      metalness: 0.45,
      transparent: true,
      opacity: 0.93,
      emissive: 0x0a1a33,
      emissiveIntensity: 0.6,
    });
    const water = new THREE.Mesh(waterGeo, this.waterMat);
    water.scale.set(LAKE.rx * 1.05, 1, LAKE.rz * 1.05);
    water.position.set(LAKE.x, LAKE.level, LAKE.z);
    water.name = "lake-water";
    this.group.add(water);

    // --- סירות ראשונים עם פנסים ---
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x5a3b25, roughness: 0.85 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffe2a0, toneMapped: false });
    const boatSpots: Array<[number, number, number]> = [
      [2, -173, 0.3],
      [10, -177, -0.4],
      [16, -169, 0.9],
    ];
    for (const [bx, bz, rot] of boatSpots) {
      const g = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.55, 1.05), hullMat);
      hull.position.y = 0.2;
      g.add(hull);
      const bow = new THREE.Mesh(new THREE.ConeGeometry(0.52, 1.2, 4), hullMat);
      bow.rotation.z = -Math.PI / 2;
      bow.rotation.x = Math.PI / 4;
      bow.position.set(1.85, 0.2, 0);
      g.add(bow);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 5), hullMat);
      post.position.set(-0.9, 0.85, 0);
      g.add(post);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), lampMat);
      lamp.position.set(-0.9, 1.45, 0);
      g.add(lamp);
      const glow = makeGlow(this.glowTex, 0xffd890, 2.6, 0.55);
      glow.position.copy(lamp.position);
      g.add(glow);
      g.position.set(bx, LAKE.level, bz);
      g.rotation.y = rot;
      this.group.add(g);
      this.boats.push({ group: g, phase: bx * 0.7, baseY: LAKE.level });
    }

    // --- הדיונון הענק ---
    const squidMat = new THREE.MeshStandardMaterial({
      color: 0x324a72,
      roughness: 0.55,
      metalness: 0.15,
      emissive: 0x12233d,
      emissiveIntensity: 0.7,
    });
    const spots: Array<[number, number]> = [
      [68, -132],
      [84, -152],
      [58, -154],
      [96, -136],
    ];
    spots.forEach(([sx, sz], ti) => {
      const root = new THREE.Group();
      root.position.set(sx, LAKE.level - 4.2, sz);
      const segments: THREE.Object3D[] = [];
      let parent: THREE.Object3D = root;
      for (let i = 0; i < 5; i++) {
        const pivot = new THREE.Group();
        const len = 2.6 - i * 0.22;
        const r0 = 0.9 - i * 0.14;
        const r1 = r0 - 0.14;
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, 7), squidMat);
        seg.position.y = len / 2;
        pivot.add(seg);
        pivot.position.set(0, i === 0 ? 0 : 2.2, 0);
        parent.add(pivot);
        parent = pivot;
        segments.push(pivot);
      }
      this.group.add(root);
      this.tentacles.push({ segments, group: root, baseY: LAKE.level - 4.2, phase: ti * 1.7 });
    });

    this.head = new THREE.Group();
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(2.6, 14, 10), squidMat);
    headMesh.scale.set(1, 1.25, 1);
    this.head.add(headMesh);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffe27a, toneMapped: false });
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), eyeMat);
      eye.position.set(side * 1.05, 2.0, 1.85);
      this.head.add(eye);
      const eyeGlow = makeGlow(this.glowTex, 0xffe27a, 2.2, 0.55);
      eyeGlow.position.copy(eye.position);
      this.head.add(eyeGlow);
    }
    this.head.position.set(106, LAKE.level - 3.0, -138);
    this.headBaseY = LAKE.level - 3.0;
    this.group.add(this.head);
  }

  update(time: number): void {
    this.waterMat.map!.offset.set(time * 0.012, time * 0.006);

    for (const b of this.boats) {
      b.group.position.y = b.baseY + Math.sin(time * 1.2 + b.phase) * 0.09;
      b.group.rotation.z = Math.sin(time * 1.05 + b.phase * 1.3) * 0.07;
    }

    for (const t of this.tentacles) {
      // מחזור עלייה/שקיעה איטי — הנפה מציצה מדי פעם
      const cycle = Math.sin(time * 0.33 + t.phase * 1.9);
      t.group.position.y = t.baseY + cycle * 3.2;
      t.group.rotation.z = Math.sin(time * 0.22 + t.phase) * 0.22;
      t.segments.forEach((seg, i) => {
        seg.rotation.x = Math.sin(time * 1.1 + t.phase + i * 0.75) * 0.24;
        seg.rotation.z = Math.sin(time * 0.9 + t.phase * 1.4 + i * 0.6) * 0.2;
      });
    }

    const hc = Math.sin(time * 0.27 + 1.2);
    this.head.position.y = this.headBaseY + hc * 3.2;
    this.head.rotation.y = Math.sin(time * 0.18) * 0.5;
  }
}
