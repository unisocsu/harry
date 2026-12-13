import * as THREE from "three";
import type { SlalomRing } from "../sim/course";
import type { World } from "../sim/world";
import { SLALOM } from "../sim/constants";

type Entry = {
  ring: SlalomRing;
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  glow: THREE.Sprite;
  glowMat: THREE.SpriteMaterial;
  label: THREE.Sprite;
  labelMat: THREE.SpriteMaterial;
  flash: number;
};

const TORUS_GEO = new THREE.TorusGeometry(SLALOM.ringRadius, 0.17, 10, 56);
const Z_AXIS = new THREE.Vector3(0, 0, 1);

function labelTexture(text: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.beginPath();
    ctx.arc(64, 64, 52, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(8,14,34,0.82)";
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = "rgba(255,236,190,0.9)";
    ctx.stroke();
    ctx.fillStyle = "#fff6df";
    ctx.font = "bold 64px 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 64, 68);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function glowTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, "rgba(255,255,255,0.85)");
    g.addColorStop(0.35, "rgba(255,255,255,0.28)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class RingsView {
  readonly group = new THREE.Group();
  private entries: Entry[] = [];
  private glowMap = glowTexture();

  constructor(course: SlalomRing[]) {
    this.build(course);
  }

  private build(course: SlalomRing[]): void {
    for (const ring of course) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x7d94c7,
        emissive: 0x2d3f6b,
        emissiveIntensity: 0.5,
        metalness: 0.4,
        roughness: 0.35,
      });
      const mesh = new THREE.Mesh(TORUS_GEO, mat);
      mesh.position.set(ring.pos.x, ring.pos.y, ring.pos.z);
      mesh.quaternion.setFromUnitVectors(
        Z_AXIS,
        new THREE.Vector3(ring.normal.x, ring.normal.y, ring.normal.z).normalize(),
      );
      this.group.add(mesh);

      const glowMat = new THREE.SpriteMaterial({
        map: this.glowMap,
        color: 0x88a6ff,
        transparent: true,
        opacity: 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const glow = new THREE.Sprite(glowMat);
      glow.position.copy(mesh.position);
      glow.scale.setScalar(SLALOM.ringRadius * 2.9);
      this.group.add(glow);

      const labelMat = new THREE.SpriteMaterial({
        map: labelTexture(String(ring.index + 1)),
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      });
      const label = new THREE.Sprite(labelMat);
      label.position.set(mesh.position.x, mesh.position.y + SLALOM.ringRadius + 1.1, mesh.position.z);
      label.scale.setScalar(1.7);
      this.group.add(label);

      this.entries.push({ ring, mesh, mat, glow, glowMat, label, labelMat, flash: 0 });
    }
  }

  setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  onRingPassed(index: number): void {
    const entry = this.entries[index];
    if (entry) entry.flash = 1;
  }

  update(world: World, time: number): void {
    for (const e of this.entries) {
      if (e.flash > 0) e.flash = Math.max(0, e.flash - 0.03);

      const isNext = e.ring.index === world.nextRing && !world.finished;
      const isDone = e.ring.index < world.nextRing;

      if (isNext) {
        const pulse = 1 + Math.sin(time * 4.2) * 0.025 + e.flash * 0.2;
        e.mesh.scale.setScalar(pulse);
        e.mat.color.setHex(0xffd977);
        e.mat.emissive.setHex(0xffb52e);
        e.mat.emissiveIntensity = 1.7 + Math.sin(time * 5) * 0.35 + e.flash * 2.5;
        e.glowMat.color.setHex(0xffc75a);
        e.glowMat.opacity = 0.42 + Math.sin(time * 4.2) * 0.1 + e.flash * 0.35;
        e.labelMat.color.setHex(0xffe6a3);
      } else if (isDone) {
        e.mesh.scale.setScalar(1);
        e.mat.color.setHex(0x64c98d);
        e.mat.emissive.setHex(0x1f8f55);
        e.mat.emissiveIntensity = 0.7;
        e.glowMat.color.setHex(0x62d492);
        e.glowMat.opacity = 0.16;
        e.labelMat.color.setHex(0xa9f0c4);
      } else {
        e.mesh.scale.setScalar(1);
        e.mat.color.setHex(0x7d94c7);
        e.mat.emissive.setHex(0x2d3f6b);
        e.mat.emissiveIntensity = 0.5;
        e.glowMat.color.setHex(0x88a6ff);
        e.glowMat.opacity = 0.12;
        e.labelMat.color.setHex(0xdfe9ff);
      }
      e.label.position.y = e.mesh.position.y + SLALOM.ringRadius + 1.1;
    }
  }
}
