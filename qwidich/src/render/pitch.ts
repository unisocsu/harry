import * as THREE from "three";
import { PITCH } from "../sim/constants";

function canvas2d(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("2D context unavailable");
  return [c, ctx];
}

function floorTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 922;
  const [c, ctx] = canvas2d(W, H);
  const px = W / PITCH.width; // פיקסלים למטר

  // דשא בפסים
  const bands = 16;
  for (let i = 0; i < bands; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#1c3d25" : "#204628";
    ctx.fillRect(0, (i * H) / bands, W, H / bands + 1);
  }

  // רעש עדין
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.012 + Math.random() * 0.02})`;
    ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2);
  }

  ctx.strokeStyle = "rgba(235,245,255,0.55)";
  ctx.lineWidth = 2.5;
  const m = 1.4 * px;
  ctx.strokeRect(m, m, W - m * 2, H - m * 2);

  ctx.beginPath();
  ctx.moveTo(m, H / 2);
  ctx.lineTo(W - m, H / 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(W / 2, H / 2, 6 * px, 0, Math.PI * 2);
  ctx.stroke();

  // רחבת שער
  const boxW = 20 * px;
  const boxH = 12 * px;
  ctx.strokeRect((W - boxW) / 2, m, boxW, boxH);
  ctx.strokeRect((W - boxW) / 2, H - m - boxH, boxW, boxH);

  ctx.beginPath();
  ctx.arc(W / 2, m + boxH, 4 * px, 0, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W / 2, H - m - boxH, 4 * px, Math.PI, Math.PI * 2);
  ctx.stroke();

  // סמל מרכזי
  ctx.strokeStyle = "rgba(255,206,92,0.5)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, 2.4 * px, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,206,92,0.65)";
  ctx.font = `bold ${2.1 * px}px Georgia, serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("Q", W / 2, H / 2 + 4);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function glowTexture(inner: string, outer: string): THREE.CanvasTexture {
  const [c, ctx] = canvas2d(128, 128);
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, inner);
  g.addColorStop(0.45, outer);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildFloor(): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(PITCH.width, PITCH.length);
  const mat = new THREE.MeshStandardMaterial({
    map: floorTexture(),
    roughness: 0.95,
    metalness: 0,
  });
  const floor = new THREE.Mesh(geo, mat);
  floor.rotation.x = -Math.PI / 2;
  return floor;
}

function buildWallCage(): THREE.Group {
  const group = new THREE.Group();
  const wallMat = new THREE.MeshBasicMaterial({
    color: 0x8ec5ff,
    transparent: true,
    opacity: 0.045,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const h = PITCH.ceiling;
  const walls: Array<[number, number, number, number, number]> = [
    [PITCH.width, h, -PITCH.length / 2, 0, 0],
    [PITCH.width, h, PITCH.length / 2, 0, Math.PI],
    [PITCH.length, h, 0, -PITCH.width / 2, Math.PI / 2],
    [PITCH.length, h, 0, PITCH.width / 2, -Math.PI / 2],
  ];
  for (const [w, height, z, x, ry] of walls) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, height), wallMat);
    mesh.position.set(x, height / 2, z);
    mesh.rotation.y = ry;
    group.add(mesh);
  }

  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(PITCH.width, PITCH.ceiling, PITCH.length)),
    new THREE.LineBasicMaterial({ color: 0x9ecbff, transparent: true, opacity: 0.32 }),
  );
  edges.position.y = PITCH.ceiling / 2;
  group.add(edges);
  return group;
}

function buildGoals(): THREE.Group {
  const group = new THREE.Group();
  const ringGeo = new THREE.TorusGeometry(PITCH.goalRingRadius, 0.1, 12, 48);
  const glowTex = glowTexture("rgba(255,236,170,0.9)", "rgba(255,186,64,0.35)");
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffcf5c,
    emissive: 0xffb52e,
    emissiveIntensity: 1.5,
    metalness: 0.55,
    roughness: 0.28,
  });
  const glowMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffc75a,
    transparent: true,
    opacity: 0.4,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  for (const side of [-1, 1]) {
    for (const x of [-PITCH.goalRingSpread, 0, PITCH.goalRingSpread]) {
      for (const y of PITCH.goalRingHeights) {
        const ring = new THREE.Mesh(ringGeo, mat);
        ring.position.set(x, y, side * PITCH.goalZ);
        group.add(ring);

        const glow = new THREE.Sprite(glowMat);
        glow.position.copy(ring.position);
        glow.scale.setScalar(5.4);
        group.add(glow);
      }
    }
  }
  return group;
}

function buildStands(): THREE.Group {
  const group = new THREE.Group();
  const palette = [0xb3383f, 0xf0c14b, 0x3c5c9e, 0x3f7c54, 0x6c4a8c, 0xe8e4dc];
  const seatGeo = new THREE.BoxGeometry(0.42, 0.72, 0.42);
  const seatMat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.05 });
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  const placements: Array<{ x: number; y: number; z: number }> = [];
  for (const side of [-1, 1]) {
    for (let tier = 0; tier < 3; tier++) {
      const x = side * (PITCH.width / 2 + 4.4 + tier * 2.1);
      const y = 1.0 + tier * 1.15;
      for (let s = 0; s < 118; s++) {
        if (Math.random() < 0.14) continue;
        placements.push({
          x: x + (Math.random() - 0.5) * 0.6,
          y,
          z: -43 + s * 0.74 + (Math.random() - 0.5) * 0.3,
        });
      }
    }
  }

  const crowd = new THREE.InstancedMesh(seatGeo, seatMat, placements.length);
  placements.forEach((p, i) => {
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.y = Math.random() * 0.6 - 0.3;
    dummy.scale.set(1, 0.85 + Math.random() * 0.35, 1);
    dummy.updateMatrix();
    crowd.setMatrixAt(i, dummy.matrix);
    color.setHex(palette[Math.floor(Math.random() * palette.length)] ?? 0xffffff);
    color.offsetHSL(0, 0, (Math.random() - 0.5) * 0.12);
    crowd.setColorAt(i, color);
  });
  crowd.instanceMatrix.needsUpdate = true;
  if (crowd.instanceColor) crowd.instanceColor.needsUpdate = true;
  group.add(crowd);

  // מדרגות Beton
  const tierMat = new THREE.MeshStandardMaterial({ color: 0x2b3350, roughness: 0.9 });
  for (const side of [-1, 1]) {
    for (let tier = 0; tier < 3; tier++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9 + tier * 1.15, 90), tierMat);
      step.position.set(side * (PITCH.width / 2 + 4.4 + tier * 2.1), (0.9 + tier * 1.15) / 2 - 0.35, 0);
      group.add(step);
    }
  }
  return group;
}

function buildFloodlights(): THREE.Group {
  const group = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1f2436, roughness: 0.7 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfff3cf,
    emissive: 0xffe6a8,
    emissiveIntensity: 2.2,
  });
  const glowTex = glowTexture("rgba(255,248,220,1)", "rgba(255,214,130,0.3)");
  const glowMat = new THREE.SpriteMaterial({
    map: glowTex,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * (PITCH.width / 2 + 6.6);
      const z = sz * (PITCH.length / 2 + 2);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 19, 8), poleMat);
      pole.position.set(x, 9.5, z);
      group.add(pole);

      const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 1.1), lampMat);
      lamp.position.set(x, 19.2, z);
      group.add(lamp);

      const glow = new THREE.Sprite(glowMat);
      glow.position.set(x, 19.4, z);
      glow.scale.setScalar(11);
      group.add(glow);
    }
  }
  return group;
}

function buildClouds(): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xd6e2ff,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    roughness: 1,
  });
  const geo = new THREE.SphereGeometry(1, 10, 8);
  for (let i = 0; i < 7; i++) {
    const cluster = new THREE.Group();
    const angle = (i / 7) * Math.PI * 2;
    const radius = 70 + Math.random() * 40;
    cluster.position.set(Math.cos(angle) * radius, 34 + Math.random() * 14, Math.sin(angle) * radius);
    for (let j = 0; j < 3; j++) {
      const puff = new THREE.Mesh(geo, mat);
      puff.position.set((j - 1) * 5 + Math.random() * 2, Math.random() * 2, Math.random() * 3);
      puff.scale.set(7 + Math.random() * 5, 2.4 + Math.random() * 1.4, 4 + Math.random() * 2);
      cluster.add(puff);
    }
    group.add(cluster);
  }
  return group;
}

function buildStars(): THREE.Points {
  const count = 600;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.42;
    const r = 240;
    positions[i * 3] = Math.cos(theta) * Math.sin(phi) * r;
    positions[i * 3 + 1] = Math.cos(phi) * r + 20;
    positions[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * r;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xc7dbff,
    size: 1.7,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
    fog: false,
  });
  return new THREE.Points(geo, mat);
}

export function buildPitch(): THREE.Group {
  const group = new THREE.Group();
  group.add(buildFloor());
  group.add(buildWallCage());
  group.add(buildGoals());
  group.add(buildStands());
  group.add(buildFloodlights());
  group.add(buildClouds());
  group.add(buildStars());
  return group;
}
