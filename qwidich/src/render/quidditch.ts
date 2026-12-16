import * as THREE from "three";
import { QUIDDITCH, type QPlayer, type QuidditchMatch, type Role } from "../sim/quidditch";
import { clamp } from "../sim/math";
import { radialTexture } from "./world/common";

const TEAM_COLORS: Array<{ robe: number; robeDark: number; accent: number; skin: number }> = [
  { robe: 0x8f1d27, robeDark: 0x5c1018, accent: 0xe8b53c, skin: 0xd9a06b },
  { robe: 0x1c5c34, robeDark: 0x10381f, accent: 0xc9d6e3, skin: 0xc98f63 },
];

/** סדר התפקידים בתוך כל קבוצה (7 שחקנים) */
const ROLE_PATTERN: Role[] = ["chaser", "chaser", "chaser", "beater", "beater", "keeper", "seeker"];

type PlayerViz = {
  group: THREE.Group;
  model: THREE.Group;
  bat: THREE.Mesh | null;
  head: THREE.Mesh;
};

function part(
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

function buildPlayer(team: 0 | 1, role: Role): PlayerViz {
  const col = TEAM_COLORS[team]!;
  const robe = new THREE.MeshStandardMaterial({ color: col.robe, roughness: 0.8 });
  const robeDark = new THREE.MeshStandardMaterial({ color: col.robeDark, roughness: 0.85 });
  const accent = new THREE.MeshStandardMaterial({ color: col.accent, roughness: 0.6, metalness: 0.25 });
  const skin = new THREE.MeshStandardMaterial({ color: col.skin, roughness: 0.85 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4324, roughness: 0.75 });
  const bristle = new THREE.MeshStandardMaterial({ color: 0xc7a05c, roughness: 0.95 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x23252c, roughness: 0.6, metalness: 0.4 });

  const group = new THREE.Group();
  const model = new THREE.Group();
  group.add(model);

  // מטאטא
  const shaft = part(model, new THREE.CylinderGeometry(0.065, 0.085, 3.1, 8), wood, 0, -0.5, 0.2);
  shaft.rotation.x = Math.PI / 2;
  const tail = part(model, new THREE.ConeGeometry(0.34, 0.95, 9), bristle, 0, -0.5, -1.55);
  tail.rotation.x = -Math.PI / 2;
  part(model, new THREE.TorusGeometry(0.24, 0.045, 6, 14), accent, 0, -0.5, -1.05).rotation.y = Math.PI / 2;

  // robe / cloak
  const cloak = part(model, new THREE.ConeGeometry(0.5, 1.15, 10, 1, true), robeDark, 0, 0.55, -0.22);
  void cloak;
  part(model, new THREE.CapsuleGeometry(0.24, 0.5, 4, 10), robe, 0, 0.88, 0.05);
  // צווארון/accent
  part(model, new THREE.BoxGeometry(0.46, 0.11, 0.32), accent, 0, 1.12, 0.1);

  // ראש + כובע מחודד
  const head = part(model, new THREE.SphereGeometry(0.22, 12, 10), skin, 0, 1.42, 0.12);
  const hat = part(model, new THREE.ConeGeometry(0.27, 0.55, 10), robeDark, 0, 1.78, 0.06);
  hat.rotation.x = -0.12;
  part(model, new THREE.CylinderGeometry(0.3, 0.3, 0.05, 12), robeDark, 0, 1.56, 0.08);

  // אביזרים לפי תפקיד
  let bat: THREE.Mesh | null = null;
  if (role === "beater") {
    const b = part(model, new THREE.CylinderGeometry(0.055, 0.08, 1.15, 7), wood, 0.42, 0.95, 0.36);
    b.rotation.z = -0.65;
    b.rotation.x = 0.35;
    bat = b;
    part(model, new THREE.SphereGeometry(0.09, 8, 6), skin, 0.3, 0.78, 0.36);
  } else if (role === "keeper") {
    // כתפיות שומר
    part(model, new THREE.BoxGeometry(0.78, 0.18, 0.42), accent, 0, 1.14, 0.05);
    part(model, new THREE.BoxGeometry(0.3, 0.14, 0.34), dark, 0.5, 1.02, 0.05);
    part(model, new THREE.BoxGeometry(0.3, 0.14, 0.34), dark, -0.5, 1.02, 0.05);
  } else if (role === "seeker") {
    // שובל זהוב למחפש
    part(model, new THREE.TorusGeometry(0.27, 0.035, 6, 16), accent, 0, 1.2, 0.06).rotation.x = Math.PI / 2;
  } else {
    // ידיים קדימה למרדף
    part(model, new THREE.CylinderGeometry(0.055, 0.05, 0.55, 6), robe, 0.28, 0.92, 0.36).rotation.x = Math.PI / 2;
    part(model, new THREE.CylinderGeometry(0.055, 0.05, 0.55, 6), robe, -0.28, 0.92, 0.36).rotation.x = Math.PI / 2;
    part(model, new THREE.SphereGeometry(0.07, 8, 6), skin, 0.28, 0.92, 0.65);
    part(model, new THREE.SphereGeometry(0.07, 8, 6), skin, -0.28, 0.92, 0.65);
  }

  return { group, model, bat, head };
}

function glowSprite(color: number, opacity: number, scale: number): THREE.Sprite {
  const mat = new THREE.SpriteMaterial({
    map: radialTexture("rgba(255,255,255,0.95)", "rgba(255,255,255,0.25)"),
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const s = new THREE.Sprite(mat);
  s.scale.setScalar(scale);
  return s;
}

/**
 * ציור משחק הקווידיץ': 14 שחקנים לפי תפקיד וקבוצה, קוואפל, שני בלודג'רים וסניטש.
 * רק מסנכרן ויזואלית ממצב הסימולציה.
 */
export class QuidditchView {
  readonly group = new THREE.Group();
  private playerViz: PlayerViz[] = [];
  private quaffle: THREE.Group;
  private quaffleGlow: THREE.Sprite;
  private bludgers: THREE.Mesh[] = [];
  private snitch: THREE.Group;
  private snitchGlow: THREE.Sprite;
  private wingL: THREE.Group;
  private wingR: THREE.Group;
  private marker: THREE.Group;
  private markerCone: THREE.Mesh;

  constructor() {
    for (let i = 0; i < 14; i++) {
      const team: 0 | 1 = i < 7 ? 0 : 1;
      const role = ROLE_PATTERN[i % 7]!;
      const viz = buildPlayer(team, role);
      this.playerViz.push(viz);
      this.group.add(viz.group);
    }

    // קוואפל
    this.quaffle = new THREE.Group();
    const qMat = new THREE.MeshStandardMaterial({
      color: 0xb4362a,
      roughness: 0.55,
      metalness: 0.05,
      emissive: 0x3a0c08,
      emissiveIntensity: 0.7,
    });
    const qBall = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 14), qMat);
    this.quaffle.add(qBall);
    // פסים כהים
    const seamMat = new THREE.MeshStandardMaterial({ color: 0x5b1a14, roughness: 0.7 });
    for (const rz of [0, Math.PI / 2]) {
      const seam = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 6, 20), seamMat);
      seam.rotation.y = rz;
      this.quaffle.add(seam);
    }
    this.quaffleGlow = glowSprite(0xff9a6a, 0.32, 3.2);
    this.quaffle.add(this.quaffleGlow);
    this.group.add(this.quaffle);

    // בלודג'רים
    const bMat = new THREE.MeshStandardMaterial({
      color: 0x30333d,
      roughness: 0.32,
      metalness: 0.85,
      emissive: 0x1a0505,
      emissiveIntensity: 0.8,
    });
    for (let i = 0; i < 2; i++) {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.52, 16, 12), bMat);
      const g = glowSprite(0xff4b3a, 0.3, 3.4);
      mesh.add(g);
      const spike = new THREE.Mesh(new THREE.TorusGeometry(0.53, 0.06, 6, 18), bMat);
      spike.rotation.x = Math.PI / 2;
      mesh.add(spike);
      this.bludgers.push(mesh);
      this.group.add(mesh);
    }

    // סניטש
    this.snitch = new THREE.Group();
    const sMat = new THREE.MeshStandardMaterial({
      color: 0xffd54a,
      emissive: 0xffb300,
      emissiveIntensity: 2.4,
      metalness: 0.85,
      roughness: 0.2,
    });
    const sBall = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10), sMat);
    this.snitch.add(sBall);
    const wingMat = new THREE.MeshBasicMaterial({
      color: 0xfff3c4,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const wingGeo = new THREE.PlaneGeometry(0.62, 0.34);
    const mk = (): { g: THREE.Group; m: THREE.Mesh } => {
      const g = new THREE.Group();
      const m = new THREE.Mesh(wingGeo, wingMat);
      m.position.x = 0.42;
      g.add(m);
      this.snitch.add(g);
      return { g, m };
    };
    const l = mk();
    this.wingL = l.g;
    this.wingR = mk().g;
    this.wingR.rotation.y = Math.PI;
    this.snitchGlow = glowSprite(0xffd166, 0.9, 4.6);
    this.snitch.add(this.snitchGlow);
    this.group.add(this.snitch);

    // סמן לשחקן הנשלט
    this.marker = new THREE.Group();
    const markerMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: 0xffb300,
      emissiveIntensity: 2.0,
      roughness: 0.3,
      metalness: 0.3,
    });
    this.markerCone = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.72, 4), markerMat);
    this.markerCone.rotation.x = Math.PI;
    this.marker.add(this.markerCone);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.06, 6, 26), markerMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -2.05;
    this.marker.add(ring);
    this.group.add(this.marker);

    this.group.visible = false;
  }

  setVisible(v: boolean): void {
    this.group.visible = v;
  }

  update(m: QuidditchMatch, time: number): void {
    if (!this.group.visible) return;
    const activeId = m.players[m.active]?.id ?? -1;
    m.players.forEach((p, i) => {
      const viz = this.playerViz[i];
      if (!viz) return;
      this.placePlayer(viz, p, time, p.id === activeId);
    });

    // קוואפל
    const q = m.quaffle;
    this.quaffle.position.set(q.pos.x, q.pos.y, q.pos.z);
    this.quaffle.rotation.x = q.spin;
    this.quaffle.rotation.y = q.spin * 0.6;
    const pulse = 0.9 + Math.sin(time * 5) * 0.12;
    this.quaffle.scale.setScalar(q.owner !== null ? 1 : pulse);
    (this.quaffleGlow.material as THREE.SpriteMaterial).opacity = q.owner !== null ? 0.2 : 0.42;

    // בלודג'רים
    m.bludgers.forEach((b, i) => {
      const mesh = this.bludgers[i]!;
      mesh.position.set(b.pos.x, b.pos.y, b.pos.z);
      mesh.rotation.x = b.spin;
      mesh.rotation.z = b.spin * 0.7;
      const dangerous = b.homing > 0.05;
      mesh.scale.setScalar(dangerous ? 1.12 : 1);
    });

    // סניטש
    const sn = m.snitch;
    this.snitch.visible = sn.active;
    if (sn.active) {
      this.snitch.position.set(sn.pos.x, sn.pos.y, sn.pos.z);
      const flap = Math.sin(time * 42) * 0.95;
      this.wingL.rotation.z = flap;
      this.wingR.rotation.z = -flap;
      (this.snitchGlow.material as THREE.SpriteMaterial).opacity = 0.7 + Math.sin(time * 9) * 0.2;
    }

    // סמן מעל השחקן הנשלט
    const act = m.players[m.active];
    if (act) {
      this.marker.position.set(act.pos.x, act.pos.y + 2.55 + Math.sin(time * 4) * 0.14, act.pos.z);
      this.marker.rotation.y = time * 1.8;
      this.marker.visible = m.phase === "playing";
    }
  }

  private placePlayer(viz: PlayerViz, p: QPlayer, time: number, isActive: boolean): void {
    const bob = Math.sin(time * 3.1 + p.id * 1.7) * 0.12;
    viz.group.position.set(p.pos.x, p.pos.y + bob, p.pos.z);
    viz.group.rotation.y = p.yaw;
    viz.group.rotation.x = -p.pitch * 0.8;
    // הטיה פנימה לפנייה
    const lateral = p.vel.x * Math.cos(p.yaw) - p.vel.z * Math.sin(p.yaw);
    const lean = clamp(-lateral * 0.035, -0.55, 0.55);
    if (p.stun > 0) {
      // המום: מסתובב סביב עצמו
      viz.model.rotation.z = Math.min(1.25, (1 - p.stun / QUIDDITCH.stunTime) * 3) * 1.2;
      viz.model.rotation.y = time * 9 + p.id;
      viz.group.position.y -= 0.15;
      viz.head.scale.setScalar(1);
    } else {
      viz.model.rotation.z = lean;
      viz.model.rotation.y = 0;
    }
    if (viz.bat) {
      const swing = p.swing > 0 ? Math.sin((1 - p.swing / 0.35) * Math.PI) : 0;
      viz.bat.rotation.x = 0.35 - swing * 1.9;
      viz.bat.rotation.z = -0.65 + (isActive ? -0.15 : 0);
    }
  }
}
