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
import { QuidditchView } from "./render/quidditch";
import {
  QUIDDITCH,
  TEAM_NAMES,
  createQuidditch,
  stepQuidditch,
  quidditchCameraTarget,
  type QuidditchMatch,
} from "./sim/quidditch";
import { Hud } from "./ui/hud";
import { Menus } from "./ui/menus";
import { QuidditchHud } from "./ui/quidditchHud";
import { v3 } from "./sim/math";
import { loadProfile, saveProfile } from "./core/profile";
import {
  applyMatchReward,
  buyBroom,
  equipBroom,
  getCharacter,
  resolveMods,
  selectCharacter,
  type BroomId,
  type CharacterId,
} from "./sim/brooms";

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

const qView = new QuidditchView();
stage.scene.add(qView.group);

let settings: Settings = loadSettings();
let profile = loadProfile();
let userMods = resolveMods(profile);

type AppState = "menu" | "playing" | "paused" | "finished";
let state: AppState = "menu";
let world: World = createWorld("slalom", loadBestSlalom());
let match: QuidditchMatch | null = null;
let ballCam = false;
let clock = 0;

const hud = new Hud(uiRoot);
hud.show(false);
const qHud = new QuidditchHud(uiRoot);

const menus = new Menus(
  uiRoot,
  {
    onStart: (mode: GameMode) => startGame(mode),
    onResume: () => resumeGame(),
    onRestart: () => startGame(world.mode),
    onMainMenu: () => goToMenu(),
    onSelectCharacter: (id: CharacterId) => {
      selectCharacter(profile, id);
      saveProfile(profile);
      refreshMenu();
    },
    onBuyBroom: (id: BroomId) => {
      if (buyBroom(profile, id) === "bought") saveProfile(profile);
      refreshMenu();
    },
    onEquipBroom: (id: BroomId) => {
      if (equipBroom(profile, id)) saveProfile(profile);
      refreshMenu();
    },
  },
  settings,
  (next) => {
    settings = next;
    saveSettings(settings);
  },
);

function refreshMenu(): void {
  userMods = resolveMods(profile);
  menus.showMain(loadBestSlalom(), loadDiscovered().length, profile);
}

function goToMenu(): void {
  state = "menu";
  match = null;
  input.releaseLock();
  rings.setVisible(false);
  if (cage) cage.visible = false;
  playerView.setVisible(false);
  qView.setVisible(false);
  qHud.show(false);
  hud.show(false);
  menus.showMain(loadBestSlalom(), loadDiscovered().length, profile);
}

function startGame(mode: GameMode): void {
  const discovered = loadDiscovered();
  const isQuidditch = mode === "quidditch";
  userMods = resolveMods(profile);
  if (isQuidditch) {
    const character = getCharacter(profile.character);
    match = createQuidditch(
      (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0,
      character.role,
      character.name,
    );
    world = createWorld("free", null, discovered);
    world.mode = "quidditch";
    world.player = match.flight;
  } else {
    match = null;
    world = createWorld(mode, mode === "slalom" ? loadBestSlalom() : null, discovered);
  }
  if (cage) cage.visible = mode === "slalom";
  worldView.resetDiscovered(discovered);
  rings.setVisible(mode === "slalom");
  qView.setVisible(isQuidditch);
  playerView.setVisible(!isQuidditch);
  if (!isQuidditch) playerView.snap(world.player);
  cameraRig.reset(world.player);
  ballCam = false;
  state = "playing";
  menus.hide();
  hud.show(!isQuidditch);
  qHud.show(isQuidditch);
  input.requestLock();
}

function resumeGame(): void {
  state = "playing";
  const isQuidditch = world.mode === "quidditch";
  hud.show(!isQuidditch);
  qHud.show(isQuidditch);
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
  let earned = 0;
  if (world.mode === "quidditch" && match) {
    earned = applyMatchReward(profile, match);
    saveProfile(profile);
    qHud.show(false);
  }
  menus.showResults(world, match, earned, profile.points);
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

function handleQuidditchEvents(): void {
  if (!match) return;
  const m = match;
  for (const ev of m.events) {
    switch (ev.type) {
      case "goal": {
        const z = (ev.team === 0 ? 1 : -1) * QUIDDITCH.goalZ;
        fx.burst(v3(0, 5, z), ev.team === 0 ? 0xffd166 : 0x7dffb0, 42, 11);
        qHud.toast(`שער! ${TEAM_NAMES[ev.team]} +${ev.points}`, 2300);
        break;
      }
      case "save": {
        const k = m.players[ev.by];
        if (k) fx.burst(k.pos, 0x8ec5ff, 18, 6);
        qHud.toast("הצלה!", 1500);
        break;
      }
      case "miss":
        qHud.toast("החמצה!", 1200);
        break;
      case "steal": {
        const s = m.players[ev.by];
        if (s) fx.burst(s.pos, 0xffe08a, 12, 5);
        qHud.toast(`חטיפה! ${TEAM_NAMES[ev.team]}`, 1300);
        break;
      }
      case "bludger": {
        const t = m.players[ev.target];
        if (t) fx.burst(t.pos, 0xff6b5f, 26, 8);
        qHud.toast("פגיעת בלודג׳ר!", 1500);
        break;
      }
      case "snitch": {
        const catcher = m.players[ev.by];
        fx.burst(m.snitch.pos, 0xffd166, 56, 13);
        qHud.toast(`${catcher?.name ?? "המחפש"} תופס את הסניטש! +${ev.points} ל${TEAM_NAMES[ev.team]}`, 2800);
        break;
      }
      case "end":
        finishGame();
        break;
      default:
        break;
    }
  }
  m.events.length = 0;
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
      get match() {
        return match;
      },
      get profile() {
        return profile;
      },
    },
  });
}

startLoop({
  playing: () => state === "playing",
  step: (dt) => {
    const frame = input.consume();
    const cmd = buildCommand(frame);
    if (match && world.mode === "quidditch") {
      stepQuidditch(
        match,
        { cmd: { ...cmd, barrelRoll: false }, action: frame.action, switchPlayer: frame.switchPlayer, mods: userMods },
        dt,
      );
      world.time = match.time;
      handleQuidditchEvents();
      if (match.phase === "ended" && state === "playing") finishGame();
    } else {
      world.events.length = 0;
      stepWorld(world, cmd, dt, userMods);
      handleEvents(world.events);
    }
  },
  draw: (alpha, frameDt) => {
    clock += frameDt;
    worldView.update(clock);
    if (state === "playing" || state === "finished") {
      const isQuidditch = world.mode === "quidditch" && match !== null;
      if (isQuidditch && match) {
        qView.update(match, clock);
        if (state === "playing") qHud.update(match);
      } else {
        playerView.update(world.player, alpha, clock);
      }
      cameraRig.update(world.player, frameDt, {
        ballCam,
        target: isQuidditch && match ? quidditchCameraTarget(match) : cameraTarget(world),
        reducedMotion: settings.reduceMotion,
        free: world.mode !== "slalom",
      });
      rings.update(world, clock);
      fx.update(frameDt, world.player.speed, settings.reduceMotion);
      if (!isQuidditch) hud.update(world, ballCam);
    } else if (state === "menu") {
      cameraRig.cinematic(clock);
    }
    stage.renderer.render(stage.scene, stage.camera);
  },
});
