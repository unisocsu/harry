import * as THREE from "three";
import { LANDMARKS, type LandmarkId } from "../../sim/landmarks";
import { CastleView } from "./castle";
import { makeLabelSprite, Smoke } from "./common";
import { ForestView } from "./forest";
import { GreenhousesView, HagridView, OwleryView, WillowView } from "./landmarks";
import { PropsView } from "./props";
import { SkyView } from "./sky";
import { StationView } from "./station";
import { LakeView, buildTerrain } from "./terrain";
import { HogsmeadeView, ShackView } from "./village";

/**
 * העולם הפתוח שמחוץ למגרש: השטח, האגם, הטירה, היער, הוגסמיד וכל השאר.
 * WorldView רק מצייר ומנפיש — כל חוקי המשחק חיים ב-sim.
 */

type LabelEntry = {
  id: LandmarkId;
  sprite: THREE.Sprite;
  baseY: number;
  phase: number;
};

export class WorldView {
  readonly group = new THREE.Group();
  private lake: LakeView;
  private castle: CastleView;
  private hagrid: HagridView;
  private willow: WillowView;
  private owlery: OwleryView;
  private greenhouses: GreenhousesView;
  private hogsmeade: HogsmeadeView;
  private shack: ShackView;
  private forest: ForestView;
  private station: StationView;
  private sky: SkyView;
  private smoke: Smoke;
  private labels: LabelEntry[] = [];
  private discovered = new Set<LandmarkId>();

  constructor() {
    this.smoke = new Smoke();
    this.sky = new SkyView();
    this.lake = new LakeView();
    this.castle = new CastleView();
    this.hagrid = new HagridView(this.smoke);
    this.willow = new WillowView();
    this.owlery = new OwleryView();
    this.greenhouses = new GreenhousesView();
    this.hogsmeade = new HogsmeadeView(this.smoke);
    this.shack = new ShackView();
    this.forest = new ForestView();
    this.station = new StationView(this.smoke);

    this.group.add(
      buildTerrain(),
      this.sky.group,
      this.lake.group,
      this.castle.group,
      this.hagrid.group,
      this.willow.group,
      this.owlery.group,
      this.greenhouses.group,
      this.hogsmeade.group,
      this.shack.group,
      this.forest.group,
      this.station.group,
      new PropsView().group,
      this.smoke.group,
    );

    // תוויות שם מרחפות מעל ציוני הדרך
    const labelGroup = new THREE.Group();
    labelGroup.name = "labels";
    LANDMARKS.forEach((lm, i) => {
      const sprite = makeLabelSprite(lm.name, 22);
      sprite.position.set(lm.pos.x, lm.labelY, lm.pos.z);
      labelGroup.add(sprite);
      this.labels.push({ id: lm.id, sprite, baseY: lm.labelY, phase: i * 1.37 });
    });
    this.group.add(labelGroup);
  }

  /** מעדכן את מצב התוויות לפי המקומות שכבר התגלו (למשל בטעינה מהשמירה) */
  resetDiscovered(ids: LandmarkId[]): void {
    this.discovered = new Set(ids);
    for (const l of this.labels) this.styleLabel(l);
  }

  markDiscovered(id: LandmarkId): void {
    this.discovered.add(id);
    for (const l of this.labels) {
      if (l.id === id) this.styleLabel(l);
    }
  }

  private styleLabel(l: LabelEntry): void {
    const mat = l.sprite.material as THREE.SpriteMaterial;
    if (this.discovered.has(l.id)) {
      mat.color.setHex(0x9dffc4);
      mat.opacity = 0.58;
    } else {
      mat.color.setHex(0xffffff);
      mat.opacity = 0.95;
    }
  }

  update(time: number): void {
    this.sky.update(time);
    this.lake.update(time);
    this.castle.update(time);
    this.willow.update(time);
    this.owlery.update(time);
    this.hogsmeade.update(time);
    this.station.update(time);
    this.forest.update(time);
    this.smoke.update(time);
    for (const l of this.labels) {
      l.sprite.position.y = l.baseY + Math.sin(time * 1.25 + l.phase) * 0.7;
    }
  }
}
