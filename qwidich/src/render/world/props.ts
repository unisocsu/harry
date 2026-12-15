import * as THREE from "three";
import { groundHeight } from "../../sim/terrain";
import { makeGlow, makeSign, radialTexture } from "./common";

/**
 * דרכים מתפתלות בין המקומות ושלט עץ עם חצים ליד יציאת המגרש —
 * כדי ששחקן שיוצא לראשונה מהמגרש יבין לאן אפשר לטוס.
 */

type Pt = [number, number];

function buildRibbon(points: Pt[], width: number, color: number): THREE.Mesh {
  // דוגמים את הפוליליין כל ~4 מטרים
  const samples: Array<{ x: number; z: number; tx: number; tz: number }> = [];
  for (let s = 0; s < points.length - 1; s++) {
    const [x0, z0] = points[s] as Pt;
    const [x1, z1] = points[s + 1] as Pt;
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.round(len / 4));
    const tx = dx / len;
    const tz = dz / len;
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      samples.push({ x: x0 + dx * t, z: z0 + dz * t, tx, tz });
    }
  }
  const last = points[points.length - 1] as Pt;
  const prev = points[points.length - 2] as Pt;
  const ldx = last[0] - prev[0];
  const ldz = last[1] - prev[1];
  const llen = Math.hypot(ldx, ldz) || 1;
  samples.push({ x: last[0], z: last[1], tx: ldx / llen, tz: ldz / llen });

  const positions = new Float32Array(samples.length * 2 * 3);
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i]!;
    // ממוצע כיוונים עם השכנים ליצירת פינה חלקה
    const pa = samples[Math.max(0, i - 1)]!;
    const pb = samples[Math.min(samples.length - 1, i + 1)]!;
    let tx = pb.x - pa.x;
    let tz = pb.z - pa.z;
    const tl = Math.hypot(tx, tz) || 1;
    tx /= tl;
    tz /= tl;
    const nx = -tz * (width / 2);
    const nz = tx * (width / 2);
    const lx = s.x + nx;
    const lz = s.z + nz;
    const rx = s.x - nx;
    const rz = s.z - nz;
    const o = i * 6;
    positions[o] = lx;
    positions[o + 1] = groundHeight(lx, lz) + 0.12;
    positions[o + 2] = lz;
    positions[o + 3] = rx;
    positions[o + 4] = groundHeight(rx, rz) + 0.12;
    positions[o + 5] = rz;
  }

  const indices: number[] = [];
  for (let i = 0; i < samples.length - 1; i++) {
    const a = i * 2;
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 1,
    metalness: 0,
    flatShading: true,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  return new THREE.Mesh(geo, mat);
}

function buildSignpost(): THREE.Group {
  const g = new THREE.Group();
  const x = 14;
  const z = -59;
  const baseY = Math.max(0.15, groundHeight(x, z));
  g.position.set(x, baseY, z);

  const wood = new THREE.MeshStandardMaterial({ color: 0x4b3321, roughness: 0.9, flatShading: true });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 5.6, 7), wood);
  pole.position.y = 2.8;
  g.add(pole);

  const boards: Array<{ text: string; y: number; rot: number; x: number; w: number }> = [
    { text: "HOGWARTS CASTLE", y: 4.6, rot: 0.34, x: 0.7, w: 5.2 },
    { text: "BLACK LAKE", y: 3.72, rot: -0.2, x: -0.5, w: 4.0 },
    { text: "HOGSMEADE", y: 2.86, rot: 0.08, x: 0.3, w: 4.2 },
    { text: "FORBIDDEN FOREST", y: 2.0, rot: -0.3, x: -0.6, w: 5.4 },
  ];
  for (const b of boards) {
    const sign = makeSign(b.text, b.w, b.w * 0.24, { bg: "#4a3120", fg: "#ffe2a0" });
    sign.position.set(b.x, b.y, 0.02);
    sign.rotation.y = b.rot;
    g.add(sign);
  }

  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffe4a8, toneMapped: false }),
  );
  lamp.position.y = 5.85;
  g.add(lamp);
  const glow = makeGlow(radialTexture("rgba(255,232,170,0.95)", "rgba(255,180,80,0.3)", 64), 0xffc878, 4.2, 0.5);
  glow.position.y = 5.85;
  g.add(glow);
  return g;
}

export class PropsView {
  readonly group = new THREE.Group();

  constructor() {
    const dirt = 0x5d5241;
    // המגרש → הוגסמיד → התחנה
    this.group.add(
      buildRibbon(
        [
          [0, 50],
          [14, 68],
          [40, 100],
          [66, 134],
          [92, 164],
          [108, 178],
          [126, 190],
          [148, 191],
          [168, 196],
          [180, 204],
          [190, 206],
        ],
        3.4,
        dirt,
      ),
    );
    // המגרש → מזרחית לאגם → בית הסירות והטירה
    this.group.add(
      buildRibbon(
        [
          [0, -50],
          [22, -66],
          [58, -80],
          [92, -94],
          [122, -112],
          [136, -138],
          [132, -164],
          [112, -184],
          [82, -194],
          [44, -196],
          [14, -186],
          [-4, -176],
        ],
        3.2,
        dirt,
      ),
    );
    // המגרש → הצריף של האגריד והערבה המפליקה
    this.group.add(
      buildRibbon(
        [
          [-40, 58],
          [-56, 48],
          [-74, 45],
        ],
        2.6,
        dirt,
      ),
    );
    this.group.add(
      buildRibbon(
        [
          [-56, 48],
          [-53, 34],
          [-52, 27],
        ],
        2.4,
        dirt,
      ),
    );
    this.group.add(buildSignpost());
  }
}
