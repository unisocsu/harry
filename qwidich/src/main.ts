import * as THREE from "three";
import { Input } from "./core/Input";
import { createScene } from "./render/createScene";
import "./style.css";

const app = document.querySelector<HTMLElement>("#app");
if (!app) {
  throw new Error("Application root #app was not found.");
}

const game = createScene(app);
const input = new Input();
const clock = new THREE.Clock();
const cameraOffset = new THREE.Vector3(0, 6, 9);
const desiredCameraPosition = new THREE.Vector3();

function update(deltaSeconds: number): void {
  const movement = input.read();
  const direction = new THREE.Vector3(movement.right, 0, -movement.forward);

  if (direction.lengthSq() > 0) {
    direction.normalize();
    const speed = movement.sprint ? 11 : 6;
    game.player.position.addScaledVector(direction, speed * deltaSeconds);
    game.player.rotation.y = Math.atan2(direction.x, direction.z);
  }

  game.player.position.x = THREE.MathUtils.clamp(game.player.position.x, -28, 28);
  game.player.position.z = THREE.MathUtils.clamp(game.player.position.z, -28, 28);

  desiredCameraPosition.copy(game.player.position).add(cameraOffset);
  game.camera.position.lerp(desiredCameraPosition, 1 - Math.exp(-5 * deltaSeconds));
  game.camera.lookAt(game.player.position.x, game.player.position.y, game.player.position.z);
}

function frame(): void {
  const deltaSeconds = Math.min(clock.getDelta(), 0.05);
  update(deltaSeconds);
  game.renderer.render(game.scene, game.camera);
  requestAnimationFrame(frame);
}

const onResize = (): void => game.resize();
window.addEventListener("resize", onResize);
requestAnimationFrame(frame);

window.addEventListener("pagehide", () => {
  window.removeEventListener("resize", onResize);
  input.dispose();
  game.dispose();
}, { once: true });