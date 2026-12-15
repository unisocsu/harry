import { Input } from "./core/input";
import { startLoop } from "./core/loop";
import {
  loadBestSlalom,
  loadDiscovered,
  loadSettings,
  saveBestSlalom,
  saveDiscovered,
  saveSettings,
  type Settings,
} from "./core/settings";
import { createWorld, stepWorld, cameraTarget, type GameMode, type SimEvent, type World } from "./sim/world";
import type { FlightCommand } from "./sim/entities/player";
import { getLandmark } from "./sim/landmarks";
import { clamp } from "./sim/math";
import { createStage } from "./render/scene";
import { buildPitch } from "./render/pitch";
import { WorldView } from "./render/world";
import { RingsView } from "./render/rings";
import { PlayerView } from "./render/broom";
import { CameraRig } from "./render/camera";
import { Fx } from "./render/fx";
import { Hud } from "./ui/hud";
import { Menus } from "./ui/menus";

const canvas = document.getElementById("scene") as HTMLCanvasElement | null;
const uiRoot = document.getElementById("ui");
if (!canvas || !uiRoot) throw new Error("Root DOM elements missing");

const stage = createStage(canvas);
const pitch = buildPitch();
stage.scene.add(pitch);
/** מסגרת הזכוכית של המגרש — מוצגת רק בסלאלום */
const cage = pitch.getObjectByName("cage");
const worldView = new WorldView();
stage.scene.add(worldView.group);

const rings = new RingsView(createWorld("slalom").course);
stage.scene.add(rings.group);

const playerView = new PlayerView();
stage.scene.add(playerView.group);

const cameraRig = new CameraRig(stage.camera);
const fx = new Fx(stage.scene, stage.camera);

const input = new Input(canvas);

let settings: Settings = loadSettings();

type AppState = "menu" | "playing" | "paused" | "finished";
let state: AppState = "menu";
let world: World = createWorld("slalom", loadBestSlalom());
let ballCam = false;
let clock = 0;

const hud = new Hud(uiRoot);
hud.show(false);

const menus = new Menus(
  uiRoot,
  {
    onStart: (mode: GameMode) => startGame(mode),
    onResume: () => resumeGame(),
    onRestart: () => startGame(world.mode),
    onMainMenu: () => goToMenu(),
  },
  settings,
  (next) => {
    settings = next;
    saveSettings(settings);
  },
);

function goToMenu(): void {
  state = "menu";
  input.releaseLock();
  rings.setVisible(false);
  if (cage) cage.visible = false;
  playerView.setVisible(false);
  hud.show(false);
  menus.showMain(loadBestSlalom(), loadDiscovered().length);
}

function startGame(mode: GameMode): void {
  const discovered = loadDiscovered();
  world = createWorld(mode, mode === "slalom" ? loadBestSlalom() : null, discovered);
  if (cage) cage.visible = mode === "slalom";
  worldView.resetDiscovered(discovered);
  rings.setVisible(mode === "slalom");
  playerView.setVisible(true);
  playerView.snap(world.player);
  cameraRig.reset(world.player);
  ballCam = false;
  state = "playing";
  menus.hide();
  hud.show(true);
  input.requestLock();
}

function resumeGame(): void {
  state = "playing";
  hud.show(true);
  input.requestLock();
}

function pauseGame(): void {
  if (state !== "playing") return;
  state = "paused";
  input.releaseLock();
  menus.showPause();
}

function finishGame(): void {
  state = "finished";
  input.releaseLock();
  if (world.mode === "slalom" && world.best !== null) saveBestSlalom(world.best);
  menus.showResults(world);
}

input.setLockListener((locked) => {
  if (!locked && state === "playing") pauseGame();
});

window.addEventListener("keydown", (e) => {
  if (e.code === "Escape") {
    if (state === "playing") pauseGame();
    else if (state === "paused") resumeGame();
  }
  if (e.code === "KeyC" && state === "playing") ballCam = !ballCam;
  if (e.code === "Enter" && state === "finished") startGame(world.mode);
});

canvas.addEventListener("click", () => {
  if (state === "playing") input.requestLock();
});

function buildCommand(frame: ReturnType<Input["consume"]>): FlightCommand {
  const sens = settings.sensitivity * 0.0024;
  const invert = settings.invertY ? -1 : 1;
  return {
    throttle: frame.throttle,
    turn: frame.turn,
    vertical: frame.vertical,
    boost: frame.boost,
    barrelRoll: frame.barrelRoll,
    yawDelta: frame.mouseDX * sens,
    pitchDelta: clamp(-frame.mouseDY * sens * invert, -0.05, 0.05),
  };
}

function handleEvents(events: SimEvent[]): void {
  for (const ev of events) {
    switch (ev.type) {
      case "ring":
        rings.onRingPassed(ev.index);
        fx.burst(ev.pos, 0x7de3a8, 24, 7);
        hud.flash("ring");
        break;
      case "start":
        hud.toast("זינוק!", 1200);
        break;
      case "boost":
        fx.burst(world.player.pos, 0xffb347, 10, 4);
        hud.flash("boost");
        break;
      case "barrel":
        fx.burst(world.player.pos, 0x9fd4ff, 14, 5);
        break;
      case "wall":
        fx.burst(ev.at, 0xff6b5f, Math.min(28, 10 + ev.speed), 6 + ev.speed * 0.2);
        hud.flash("wall");
        break;
      case "discover": {
        const lm = getLandmark(ev.id);
        worldView.markDiscovered(ev.id);
        saveDiscovered(world.discovered);
        fx.burst(world.player.pos, lm.color, 30, 9);
        hud.flash("discover");
        hud.toast(`גילית: ${ev.name}!`, 3200);
        break;
      }
      case "finish":
        fx.burst(world.player.pos, 0xffd166, 40, 9);
        hud.flash("finish");
        finishGame();
        break;
    }
  }
  world.events.length = 0;
}

goToMenu();

if (import.meta.env.DEV) {
  Object.assign(window, {
    __qwidich: {
      get world() {
        return world;
      },
      get state() {
        return state;
      },
      get clock() {
        return clock;
      },
    },
  });
}

startLoop({
  playing: () => state === "playing",
  step: (dt) => {
    const frame = input.consume();
    const cmd = buildCommand(frame);
    world.events.length = 0;
    stepWorld(world, cmd, dt);
    handleEvents(world.events);
  },
  draw: (alpha, frameDt) => {
    clock += frameDt;
    worldView.update(clock);
    if (state === "playing" || state === "finished") {
      playerView.update(world.player, alpha, clock);
      cameraRig.update(world.player, frameDt, {
        ballCam,
        target: cameraTarget(world),
        reducedMotion: settings.reduceMotion,
        free: world.mode === "free",
      });
      rings.update(world, clock);
      fx.update(frameDt, world.player.speed, settings.reduceMotion);
      hud.update(world, ballCam);
    } else if (state === "menu") {
      cameraRig.cinematic(clock);
    }
    stage.renderer.render(stage.scene, stage.camera);
  },
});
