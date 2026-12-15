import * as THREE from "three";
import { CAMERA, PITCH, WORLD } from "../sim/constants";
import { forwardVector, type PlayerState } from "../sim/entities/player";
import { clamp, clamp01, expDamp, type Vec3 } from "../sim/math";
import { surfaceHeight } from "../sim/terrain";

export type CameraOptions = {
  ballCam: boolean;
  target: Vec3;
  reducedMotion: boolean;
  /** טיסה חופשית — המצלמה לא כלאה במגרש אלא בעולם הפתוח */
  free?: boolean;
};

export class CameraRig {
  private desired = new THREE.Vector3();
  private look = new THREE.Vector3();
  private lookDesired = new THREE.Vector3();
  private camera: THREE.PerspectiveCamera;
  private ready = false;

  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;
  }

  reset(player: PlayerState): void {
    const back = 8;
    this.camera.position.set(
      player.pos.x - Math.sin(player.yaw) * back,
      player.pos.y + 2.4,
      player.pos.z - Math.cos(player.yaw) * back,
    );
    this.camera.lookAt(player.pos.x, player.pos.y + 1.2, player.pos.z);
    this.camera.fov = CAMERA.fovBase;
    this.camera.updateProjectionMatrix();
    this.look.set(player.pos.x, player.pos.y + 1.2, player.pos.z);
    this.ready = true;
  }

  update(player: PlayerState, dt: number, opts: CameraOptions): void {
    if (!this.ready) this.reset(player);

    const pos = player.pos;
    const speed = player.speed;
    const damp = CAMERA.chaseDamp + speed * 0.06;

    if (opts.ballCam) {
      const dx = opts.target.x - pos.x;
      const dz = opts.target.z - pos.z;
      const len = Math.hypot(dx, dz) || 1;
      const tx = dx / len;
      const tz = dz / len;
      this.desired.set(
        pos.x - tx * CAMERA.ballDistance,
        pos.y + CAMERA.ballHeight,
        pos.z - tz * CAMERA.ballDistance,
      );
      this.lookDesired.set(
        opts.target.x,
        opts.target.y + 0.5,
        opts.target.z,
      );
    } else {
      const f = forwardVector(player.yaw, player.pitch * 0.38);
      const flatX = Math.sin(player.yaw);
      const flatZ = Math.cos(player.yaw);
      const dist = CAMERA.chaseDistance + clamp(speed, 0, 34) * 0.07;
      this.desired.set(
        pos.x - flatX * dist,
        pos.y - f.y * dist * 0.55 + CAMERA.chaseHeight + speed * 0.018,
        pos.z - flatZ * dist,
      );
      this.lookDesired.set(
        pos.x + flatX * 5.5,
        pos.y + 1.55 + f.y * 5.5,
        pos.z + flatZ * 5.5,
      );
    }

    if (opts.free) {
      // העולם הפתוח: נשארים בתוך גבולות העולם ומעל פני השטח
      const lim = WORLD.halfSize + 8;
      this.desired.x = clamp(this.desired.x, -lim, lim);
      this.desired.z = clamp(this.desired.z, -lim, lim);
      const minY = surfaceHeight(this.desired.x, this.desired.z) + 1.1;
      this.desired.y = clamp(this.desired.y, minY, WORLD.ceiling + 16);
    } else {
      // לא יוצאים מהמגרש דרך הקיר
      this.desired.x = clamp(this.desired.x, -PITCH.width / 2 + 0.8, PITCH.width / 2 - 0.8);
      this.desired.z = clamp(this.desired.z, -PITCH.length / 2 + 0.8, PITCH.length / 2 - 0.8);
      this.desired.y = clamp(this.desired.y, 1.5, PITCH.ceiling - 1);
    }

    const k = this.camera.position.distanceTo(this.desired) > 25 ? 30 : damp;
    this.camera.position.x = expDamp(this.camera.position.x, this.desired.x, k, dt);
    this.camera.position.y = expDamp(this.camera.position.y, this.desired.y, k, dt);
    this.camera.position.z = expDamp(this.camera.position.z, this.desired.z, k, dt);

    this.look.x = expDamp(this.look.x, this.lookDesired.x, CAMERA.lookDamp, dt);
    this.look.y = expDamp(this.look.y, this.lookDesired.y, CAMERA.lookDamp, dt);
    this.look.z = expDamp(this.look.z, this.lookDesired.z, CAMERA.lookDamp, dt);

    this.camera.lookAt(this.look);
    if (!opts.reducedMotion) {
      this.camera.rotation.z += player.bank * 0.2 + (player.rollTime > 0 ? player.rollDir * 0.12 : 0);
    }

    const targetFov = opts.reducedMotion
      ? CAMERA.fovBase
      : CAMERA.fovBase + clamp01((speed - 5) / 26) * (CAMERA.fovMax - CAMERA.fovBase);
    const fov = expDamp(this.camera.fov, targetFov, 3.6, dt);
    if (Math.abs(fov - this.camera.fov) > 0.01) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
  }

  cinematic(time: number): void {
    // מסלול הקדמה שמקיף את כל העולם הפתוח: המגרש, האגם, הטירה והוגסמיד
    const radius = 235 + Math.sin(time * 0.07) * 28;
    const angle = time * 0.042;
    this.camera.position.set(
      Math.cos(angle) * radius + 20,
      76 + Math.sin(time * 0.11) * 12,
      Math.sin(angle) * radius - 24,
    );
    this.camera.lookAt(10, 14, -28);
    if (Math.abs(this.camera.fov - CAMERA.fovBase) > 0.01) {
      this.camera.fov = CAMERA.fovBase;
      this.camera.updateProjectionMatrix();
    }
    this.ready = false;
  }
}
