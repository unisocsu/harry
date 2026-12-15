import * as THREE from "three";

/** עזרים משותפים לבניית העולם הפתוח: טקסטורות פרוצדורליות, תוויות, עשן וגגות. */

export function canvas2d(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("2D context unavailable");
  return [c, ctx];
}

/** טקסטורה רדיאלית (זוהר / עשן) */
export function radialTexture(inner: string, outer: string, size = 128): THREE.CanvasTexture {
  const [c, ctx] = canvas2d(size, size);
  const half = size / 2;
  const g = ctx.createRadialGradient(half, half, 2, half, half, half - 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.45, outer);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** מחולל מספרים דטרמיניסטי — אותו עולם בכל טעינה */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const smooth = (e0: number, e1: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** ספרייט זוהר קל */
export function makeGlow(
  map: THREE.Texture,
  color: number,
  scale: number,
  opacity = 0.4,
): THREE.Sprite {
  const mat = new THREE.SpriteMaterial({
    map,
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.setScalar(scale);
  return sprite;
}

/** תווית שם מרחפת בעברית (canvas → sprite) */
export function makeLabelSprite(text: string, width = 22): THREE.Sprite {
  const W = 640;
  const H = 160;
  const [c, ctx] = canvas2d(W, H);
  ctx.clearRect(0, 0, W, H);

  const r = 44;
  const x0 = 14;
  const y0 = 26;
  const w = W - x0 * 2;
  const h = H - y0 * 2;
  ctx.beginPath();
  ctx.moveTo(x0 + r, y0);
  ctx.lineTo(x0 + w - r, y0);
  ctx.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r);
  ctx.lineTo(x0 + w, y0 + h - r);
  ctx.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h);
  ctx.lineTo(x0 + r, y0 + h);
  ctx.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r);
  ctx.lineTo(x0, y0 + r);
  ctx.quadraticCurveTo(x0, y0, x0 + r, y0);
  ctx.closePath();
  ctx.fillStyle = "rgba(8, 13, 32, 0.74)";
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = "rgba(255, 222, 150, 0.88)";
  ctx.stroke();

  let size = 62;
  ctx.font = `700 ${size}px "Segoe UI", "Rubik", Arial, sans-serif`;
  const tw = ctx.measureText(text).width;
  if (tw > w - 60) {
    size = Math.max(34, Math.floor((size * (w - 60)) / tw));
    ctx.font = `700 ${size}px "Segoe UI", "Rubik", Arial, sans-serif`;
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.direction = "rtl";
  ctx.fillStyle = "#ffe9b8";
  ctx.shadowColor = "rgba(255, 190, 80, 0.55)";
  ctx.shadowBlur = 12;
  ctx.fillText(text, W / 2, H / 2 + 4);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: 0.95,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(width, (width * H) / W, 1);
  sprite.center.set(0.5, 0.5);
  return sprite;
}

/** מנסרה משולשת לגג: בסיס width × depth, שיא בגובה height, הרכס לאורך Z */
export function gableGeometry(width: number, depth: number, height: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(width / 2, 0);
  shape.lineTo(0, height);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}

type Puff = {
  sprite: THREE.Sprite;
  x: number;
  y: number;
  z: number;
  phase: number;
  rise: number;
  drift: number;
  baseScale: number;
};

/** ארובות עשן: ספרייטים רכים שעולים ומתפוגגים בלולאה */
export class Smoke {
  readonly group = new THREE.Group();
  private puffs: Puff[] = [];
  private map: THREE.CanvasTexture;

  constructor() {
    this.map = radialTexture("rgba(235,240,250,0.85)", "rgba(170,180,205,0.32)", 64);
  }

  add(x: number, y: number, z: number, opts: { count?: number; size?: number; rise?: number } = {}): void {
    const count = opts.count ?? 5;
    const size = opts.size ?? 2.4;
    const rise = opts.rise ?? 2.8;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.map,
        color: 0xd8dfef,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      this.group.add(sprite);
      this.puffs.push({
        sprite,
        x,
        y,
        z,
        phase: i / count,
        rise,
        drift: 0.9 + (i % 3) * 0.25,
        baseScale: size * (0.85 + (i % 2) * 0.3),
      });
    }
  }

  update(time: number): void {
    for (const p of this.puffs) {
      const t = (time * 0.24 + p.phase) % 1;
      p.sprite.position.set(
        p.x + t * p.drift + Math.sin(time * 0.8 + p.phase * 9) * 0.25,
        p.y + t * p.rise,
        p.z + t * p.drift * 0.4,
      );
      const s = p.baseScale * (0.55 + t * 1.5);
      p.sprite.scale.set(s, s, 1);
      (p.sprite.material as THREE.SpriteMaterial).opacity = Math.sin(Math.PI * t) * 0.42;
    }
  }
}

/** חלון מואר חם — חומר בסיסי משותף לכל החלונות */
export const WINDOW_MAT = new THREE.MeshBasicMaterial({ color: 0xffd27a, toneMapped: false });
export const WINDOW_DIM_MAT = new THREE.MeshBasicMaterial({ color: 0x8a93b8, toneMapped: false });

/** קוביית יחידה משותפת — כל הקופסאות בעולם הן scaling של אותה גאומטריה */
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);

export function boxMesh(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
): THREE.Mesh {
  const m = new THREE.Mesh(UNIT_BOX, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

/** שלט עץ עם טקסט — טקסטורה קטנה מדי פעם, לא על כל בית */
export type SignStyle = { bg?: string; fg?: string; border?: string };

export function makeSign(text: string, width: number, height: number, style: SignStyle = {}): THREE.Mesh {
  const W = 512;
  const H = 128;
  const [c, ctx] = canvas2d(W, H);
  ctx.fillStyle = style.bg ?? "#4a3120";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = style.border ?? "#c9a25a";
  ctx.lineWidth = 8;
  ctx.strokeRect(7, 7, W - 14, H - 14);
  let size = 66;
  ctx.font = `700 ${size}px Georgia, "Times New Roman", serif`;
  const tw = ctx.measureText(text).width;
  if (tw > W - 64) {
    size = Math.max(30, Math.floor((size * (W - 64)) / tw));
    ctx.font = `700 ${size}px Georgia, "Times New Roman", serif`;
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = style.fg ?? "#ffe6ae";
  ctx.fillText(text, W / 2, H / 2 + 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  return mesh;
}
