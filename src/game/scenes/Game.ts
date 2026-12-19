import { rotateRequired, enterLandscape } from "../orientation";
import { stickVector } from "../controls";
import { position } from "../ordnance";
import { BURST_RADIUS, CINDER_RANGE, CINDER_ARC, CRUCIBLE_HP } from "../zombie";
import { VIEW_ZOOM, windowSize, hudToWorld, worldToHud } from "../display";
import { Guidance } from "../navigation";
import { fireLaser } from "../laser";
import { Scene, GameObjects } from "phaser";
import merc from "../mercenary.json";
import { weapons } from "../combat";
import { showFacility } from "../facilityMap";
import { icons, renderMenu, type MenuAction, type MenuPage } from "../menus";
import { buildShutters } from "../shutters";
import { art, propKey, DETAIL } from "../art";
import { Model } from "../model";
import {
  project,
  inverse,
  coords,
  cell,
  theme,
  W,
  type Point,
  distance,
} from "../world";
import { mount, hud, by, touch, SLOT_ORDER } from "../hud";
import { headlamp, illuminated, nightVision } from "../light";
import {
  score,
  loaded,
  playingNow,
  happyTime,
  positionPill,
  commercialBreak,
  rewardedBreak,
  resumeAudio,
  audio,
  sound,
  read,
  save,
} from "../platform";
const screen = (p: Point) => project(p.x, p.y);
type Image = GameObjects.Image;
export class Game extends Scene {
  g: Model;
  drawDoors: (p: Point) => void;
  drawDeck: (p: Point) => void;
  stains = new Map<string, HTMLCanvasElement>();
  cursor() {
    return hudToWorld(this.cameras.main, this.mx, this.my);
  }
  private fitDisplay = () => {
    if (rotateRequired() && this.g?.status === "live") this.pause();
    this.scale.refresh();
    const cam = this.cameras.main;
    const { width, height } = windowSize();
    if (width === cam.width && height === cam.height) return;
    const center = hudToWorld(cam, 640, 360);
    this.scale.setGameSize(width, height);
    cam
      .setSize(width, height)
      .setZoom((VIEW_ZOOM * width) / 1280)
      .centerOn(center.x, center.y);
  };
  stamp(x: number, y: number, key: string) {
    const left = Math.floor(x / 768) * 768,
      top = Math.floor(y / 384) * 384,
      id = "debris" + left + "_" + top;
    let canvas = this.stains.get(id);
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.width = 896;
      canvas.height = 512;
      this.textures.addCanvas(id, canvas);
      this.stains.set(id, canvas);
      this.add.image(left + 384, top + 192, id).setDepth(-200);
    }
    const src = this.textures.get(key).getSourceImage() as HTMLCanvasElement;
    canvas
      .getContext("2d")!
      .drawImage(
        src,
        x - left + 64 - src.width / 2,
        y - top + 64 - src.height / 2,
      );
    (this.textures.get(id) as Phaser.Textures.CanvasTexture).refresh();
  }
  props: { p: Point; img: Image; tile: number }[] = [];
  sprites = new Map<object, Image>();
  pool: Image[] = [];
  legs: Image;
  suit: Image;
  gun: Image;
  overlay: GameObjects.Graphics;
  lamp: GameObjects.Graphics;
  darkness: GameObjects.Image;
  visionTexture: Phaser.Textures.CanvasTexture;
  lit = true;
  mouseAim = !touch;
  padButtons: boolean[] = [];
  padMove = {x:0,y:0};
  padAim = {x:0,y:0};
  padRun = false;

  keys = new Set<string>();
  clicks = new Set<string>();
  left = { x: 0, y: 0 };
  right = { x: 0, y: 0 };
  lastFire = -1;
  lastCinderSpark = -1;
  lastHud = -10;
  mx = 845;
  my = 312;
  firing = false;
  touchFire = false;
  private releaseTrigger() {
    if (!this.firing && !this.touchFire && !this.padButtons[7]) {
      this.g.releaseFire();
      this.lastHud = -10;
      if (!this.mouseAim) this.angle = this.g.heading;
    }
  }
  private guide = new Guidance();
  angle = 0;
  acc = 0;
  muted = read("mute") === "1";
  shake = read("shake") !== "0";
  low = read("quality") === "low";
  private clearSticks: () => void = () => {};
  private adPlaying = false;
  private revived = false;
  private reviveExpired = false;
  private reviveNote = "";
  private reviveTimer?: number;
  private reviveLeft = 5;
  private clearReviveTimer() {
    if (this.reviveTimer !== undefined) {
      window.clearInterval(this.reviveTimer);
      this.reviveTimer = undefined;
    }
  }
  private lastVision = "";
  private manualStick = false;
  private nextWeapon() {
    const g = this.g;
    const cur = Math.max(0, SLOT_ORDER.indexOf(g.weapon as 0 | 1 | 2 | 3));
    for (let step = 1; step < SLOT_ORDER.length; step++) {
      const i = SLOT_ORDER[(cur + step) % SLOT_ORDER.length];
      if (g.ammo[i] > 0 || g.reserve[i] > 0) return i;
    }
    return g.weapon;
  }
  debug = false;
  shadows = new WeakMap<object, object>();
  shadowKey(b: object) {
    if (!this.shadows.has(b)) this.shadows.set(b, {});
    return this.shadows.get(b)!;
  }
  preload() {
    const fill = document.getElementById("load-fill");
    const pct = document.getElementById("load-pct");
    this.load.on("progress", (value: number) => {
      const p = Math.round(value * 100);
      if (fill) fill.style.width = p + "%";
      if (pct) pct.textContent = "LOADING \u00a0 " + p + "%";
    });
    for (const kind of ["zombie", "brute", "crawler", "leaker", "hunter", "cinder", "crucible"])
      for (const action of ["walk", "attack", "death"])
      for (const n of [1, 2])
        this.load.spritesheet(kind + "-" + action + n, "assets/" + kind + "/" + action + "-" + n + ".png", {
          frameWidth: 160, frameHeight: 176,
        });
    this.load.spritesheet("cinder-jet", "assets/cinder/jet.png", {
      frameWidth: 192,
      frameHeight: 128,
    });
    this.load.spritesheet("blast", "assets/foundry/blast.png", {
      frameWidth: 192,
      frameHeight: 192,
    });
    this.load.image("materials", "assets/foundry/materials.webp");
    this.load.image("equipment", "assets/foundry/props.webp");
    this.load.svg("gun3", "assets/engineer/blast.svg");
    for (const key of ["boots", "vest"])
      this.load.spritesheet(key, "assets/engineer/" + key + ".webp", {
        frameWidth: merc.width,
        frameHeight: merc.height,
      });
    this.load.svg("gun0", "assets/engineer/pulse.svg");
    this.load.svg("gun2", "assets/engineer/rail.svg");
    this.load.svg("gun1", "assets/engineer/scatter.svg");
  }
  create() {
    window.addEventListener("resize", this.fitDisplay);
    this.events.once("shutdown", () =>
      window.removeEventListener("resize", this.fitDisplay),
    );
    if (!this.anims.exists("eruption"))
      this.anims.create({
        key: "eruption",
        frames: this.anims.generateFrameNumbers("blast", { start: 0, end: 39 }),
        frameRate: 40,
        repeat: 0,
      });
    if (!this.anims.exists("cinder-jet-fx"))
      this.anims.create({
        key: "cinder-jet-fx",
        frames: this.anims.generateFrameNumbers("cinder-jet", { start: 0, end: 23 }),
        frameRate: 36,
        repeat: 0,
      });
    mount();
    loaded();
    if (touch) positionPill(0, 72);
    const loader = document.getElementById("loading");
    if (loader) {
      loader.classList.add("done");
      window.setTimeout(() => loader.remove(), 260);
    }
    this.reset();
    this.fitDisplay();
    requestAnimationFrame(() => {
      if (this.scene.isActive()) this.fitDisplay();
    });
    window.onkeydown = (e) => {
      if (e.repeat || rotateRequired() || this.adPlaying) return;
      const k = e.code;
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(k))
        e.preventDefault();
      if (k === "KeyM" || this.g.status === "map") {
        if (["KeyM", "Escape", "KeyP"].includes(k)) this.toggleMap();
        return;
      }
      if (this.g.status !== "live") {
        if (k === "ArrowUp" || k === "ArrowDown") {
          const buttons = Array.from(by("overlay").querySelectorAll<HTMLButtonElement>("nav button"));
          if (!buttons.length) return;
          e.preventDefault();
          const current = buttons.findIndex(button => button === document.activeElement);
          const step = k === "ArrowDown" ? 1 : -1;
          buttons[(current + step + buttons.length) % buttons.length].focus();
        } else if (k === "Escape" || k === "KeyP") {
          if (this.doorBusy) return;
          if (this.page !== "main") this.doorWipe(() => this.menu());
          else this.pause();
        } else if (k === "Enter" && !(e.target instanceof HTMLButtonElement)) {
          if (this.doorBusy) return;
          by("overlay").querySelector("button")?.click();
        }
        return;
      }
      if (k === "KeyF") {
        if (!this.g.blackout) this.lit = !this.lit;
        return;
      }
      if (k === "Escape" || k === "KeyP") {
        this.pause();
        return;
      }
      if (import.meta.env.DEV && k === "Backquote") {
        this.debug = !this.debug;
        return;
      }
      this.keys.add(k);
      this.clicks.add(k);
    };
    window.onkeyup = (e) => this.keys.delete(e.code);
    window.onblur = () => {
      this.clearSticks();
      if (this.doorBusy) {
        this.cancelDoorWipe();
        this.g.status = "paused";
        this.menu();
        return;
      }
      if (this.g.status === "live") this.pause(true);
    };
    const onHide = () => window.onblur?.(new FocusEvent("blur"));
    document.onvisibilitychange = () => {
      if (document.hidden) onHide();
    };
    window.addEventListener("pagehide", onHide);
    document.addEventListener("freeze", onHide);
    this.events.once("shutdown", () => {
      this.cancelDoorWipe();
      this.clearReviveTimer();
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("freeze", onHide);
    });
    const canvas = this.game.canvas;
    canvas.oncontextmenu = (e) => e.preventDefault();
    canvas.onpointermove = (e) => {
      if (e.pointerType === "touch") return;
      this.mouseAim = true;
      const r = canvas.getBoundingClientRect();
      this.mx = ((e.clientX - r.left) * 1280) / r.width;
      this.my = ((e.clientY - r.top) * 720) / r.height;
    };
    canvas.onpointerdown = (e) => {
      if (e.pointerType === "touch") return;
      this.mouseAim = true;
      canvas.onpointermove?.(e);
      if (this.g.status !== "live") return;
      if (e.button === 0) {
        this.firing = true;
        canvas.setPointerCapture(e.pointerId);
        if (!this.muted) resumeAudio();
      }
    };
    canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
      if (e.pointerType === "touch" || (e.type==="pointerup" && e.button!==0)) return;
      this.firing=false;
      this.releaseTrigger();
    };
    by("pause").onpointerdown = (e) => {
      e.preventDefault();
      if (!this.adPlaying) this.pause();
    };
    by("pause").onclick = (e) => {
      if (e.detail === 0 && !this.adPlaying) this.pause();
    };
    by("map-wrap").onpointerdown = (e) => {
      e.preventDefault();
      if (!this.adPlaying) this.toggleMap();
    };
    by("map-wrap").onclick = (e) => {
      if (e.detail === 0 && !this.adPlaying) this.toggleMap();
    };
    for (const [id, key] of [
      ["weapon", "switch"],
      ["use", "KeyE"],
      ["reload", "KeyR"],
    ]) {
      if (by(id))
        by(id).onpointerdown = (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (this.g.status !== "live" || this.adPlaying) return;
          if (!this.muted) resumeAudio();
          try { navigator.vibrate?.(12); } catch {}
          this.clicks.add(key);
        };
    }
    for (let pos = 0; pos < SLOT_ORDER.length; pos++) {
      const id = SLOT_ORDER[pos];
      by("slot" + id).onpointerdown = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (this.g.status !== "live" || this.adPlaying) return;
        if (!this.muted) resumeAudio();
        this.clicks.add("Digit" + (pos + 1));
      };
    }
    const clearSticks = () => {
      for (const reset of resets) reset();
    };
    this.clearSticks = clearSticks;
    const resets: (() => void)[] = [];
    const onResize = () => {
      if (rotateRequired() || this.g.status !== "live") clearSticks();
    };
    window.addEventListener("resize", onResize);
    this.events.once("shutdown", () => window.removeEventListener("resize", onResize));
    for (const id of ["left", "right"] as const) {
        const stick = by(id);
        let active: number | undefined;
        let originX = 0, originY = 0;
        const move = (e: PointerEvent) => {
          if (active !== e.pointerId || this.g.status !== "live") return;
          const r = stick.getBoundingClientRect();
          // Anchor the right (FIRE+AIM) stick at the thumb's touchdown point so holding
          // keeps your heading while dragging aims 360° directly from the thumb.
          const v = id === "right"
            ? stickVector((e.clientX - originX) / (r.width * 0.42), (e.clientY - originY) / (r.height * 0.42), 0.18)
            : stickVector((e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1, 0.16);
          this[id] = v;
          stick.style.setProperty("--x", Math.max(-1, Math.min(1, v.x)) * 60 + "%");
          stick.style.setProperty("--y", Math.max(-1, Math.min(1, v.y)) * 60 + "%");
          this.mouseAim = false;
        };
        stick.onpointerdown = (e) => {
          if (e.pointerType === "mouse" && e.button !== 0) return;
          e.preventDefault();
          e.stopPropagation();
          if (active !== undefined || this.g.status !== "live" || this.adPlaying) return;
          if (!this.muted) resumeAudio();
          active = e.pointerId;
          originX = e.clientX;
          originY = e.clientY;
          stick.classList.add("active");
          if (id === "right") {
            this.touchFire = true;
            this.manualStick = false;
          }
          try {
            stick.setPointerCapture(active);
          } catch {}
          move(e);
        };
        const release = () => {
          if (active === undefined) return;
          const pointer = active;
          active = undefined;
          try {
            if (stick.hasPointerCapture(pointer)) stick.releasePointerCapture(pointer);
          } catch {}
          stick.classList.remove("active");
          if (id === "right") {
            this.touchFire = false;
            this.manualStick = false;
            this.releaseTrigger();
          }
          this[id] = { x: 0, y: 0 };
          stick.removeAttribute("style");
        };
        const end = (e: PointerEvent) => {
          if (active === e.pointerId) release();
        };
        resets.push(release);
        stick.onlostpointercapture = stick.onpointercancel = stick.onpointerup = end;
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", end);
        window.addEventListener("pointercancel", end);
        this.events.once("shutdown", () => {
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", end);
          window.removeEventListener("pointercancel", end);
        });
      }

  }
  private controllerAvailable = true;
  private pollController() {
    if (!this.controllerAvailable) return;
    let pad: Gamepad | null | undefined;
    try {
      pad = navigator.getGamepads?.().find(p=>p?.mapping==="standard");
    } catch {
      // Embedded browsers can deny gamepad access through Permissions Policy.
      this.controllerAvailable = false;
    }
    if (!pad || document.hidden || !document.hasFocus()) {
      this.padMove = this.padAim = {x:0,y:0};
      this.padRun=false;
      this.padButtons=[];
      return;
    }
    const down=pad.buttons.map(b=>b.pressed);
    const previous=this.padButtons;
    const pressed=(i:number)=>down[i] && !previous[i];
    this.padButtons=down;
    if (previous[7] && !down[7]) this.releaseTrigger();
    this.padMove=stickVector(pad.axes[0],pad.axes[1],.22);
    this.padAim=stickVector(pad.axes[2],pad.axes[3],.22);
    this.padRun=down[10];
    if (this.padAim.x || this.padAim.y) this.mouseAim=false;
    if (this.g.status==="map") {
      if (pressed(1)||pressed(8)||pressed(9)) this.toggleMap();
      return;
    }
    if (this.g.status!=="live") {
      const items=Array.from(by("overlay").querySelectorAll<HTMLButtonElement>("nav button"));
      if (!items.length) return;
      if (pressed(12)||pressed(13)) {
        const i=items.findIndex(el=>el===document.activeElement);
        items[(i+items.length+(pressed(12)?-1:1))%items.length].focus();
      } else if (pressed(0)) {
        if (!this.doorBusy) items.find(el=>el===document.activeElement)?.click();
      } else if (pressed(1)||pressed(9)) {
        if (this.doorBusy) return;
        if (this.page!=="main") this.doorWipe(() => this.menu());
        else if (this.g.status==="ready" && pressed(9)) this.play();
        else this.pause();
      }
      return;
    }
    if (pressed(9)) return this.pause();
    if (pressed(5) && !this.g.blackout) this.lit=!this.lit;
    if (pressed(8)) return this.toggleMap();
    ["KeyE", "", "KeyR", "switch"].forEach((key, i) => {
      if (key && pressed(i)) this.clicks.add(key);
    });
  }
  reset() {
    this.tweens.killAll();
    this.children.removeAll(true);
    this.sprites.clear();
    this.props = [];
    for (const id of this.stains.keys()) this.textures.remove(id);
    this.stains.clear();
    this.pool = [];
    this.keys.clear();
    this.clicks.clear();
    this.clearSticks();
    this.clearReviveTimer();
    this.revived = false;
    this.reviveExpired = false;
    this.reviveNote = "";
    this.reviveLeft = 5;
    this.padButtons = [];
    this.padMove = { x: 0, y: 0 };
    this.padAim = { x: 0, y: 0 };
    this.padRun = false;
    this.manualStick = false;
    this.lastVision = "";
    document.body.classList.remove("blackout");
    this.firing = this.touchFire = false;
    this.g?.releaseFire();
    audio(false);
    this.acc = 0;
    this.lastHud = -10;
    this.lastFire = -1;
    this.left = { x: 0, y: 0 };
    this.right = { x: 0, y: 0 };
    this.mx = 850;
    this.my = 443;
    this.g = new Model();
    if (import.meta.env.DEV) Object.assign(window, { factory: this });
    const g = this.g;
    this.drawDeck = art(this, g.world);
    this.drawDoors = buildShutters(this, g.world);
    g.world.tiles.forEach((v, i) => {
      if (
        !v ||
        v === 5 ||
        (v === 1 &&
          ![i - 1, i + 1, i - W, i + W].some(
            (j) => g.world.tiles[j] !== 1 && g.world.tiles[j] !== undefined,
          ))
      )
        return;
      const p = coords(i),
        s = screen(p);
      if (
        [6, 7, 8, 11, 18, 19].includes(v) ||
        (v === 1 && (p.x + p.y) % 6 === 0)
      )
        this.add
          .image(s.x, s.y, "pool" + (v === 7 ? 6 : v === 18 ? 7 : theme(p)))
          .setAlpha(v === 1 ? 0.22 : 0.31)
          .setDepth(-350);
      this.props.push({
        p,
        img: this.add
          .image(s.x, s.y - 72, propKey(v, p.x, p.y, g.world))
          .setScale(1 / DETAIL)
          .setDepth(s.y),
        tile: v,
      });
    });
    this.legs = this.add
      .image(0, 0, "boots")
      .setOrigin(0.5, 94 / 120)
      .setScale(112 / merc.width);
    this.suit = this.add
      .image(0, 0, "vest")
      .setOrigin(0.5, 94 / 120)
      .setScale(112 / merc.width);
    this.gun = this.add
      .image(0, 0, "gun0")
      .setOrigin(0.1, 0.5)
      .setDisplaySize(47, 14);
    const mobile = navigator.maxTouchPoints > 0 && Math.min(innerWidth, innerHeight) < 700;
    const visionW = mobile ? 640 : 1280, visionH = mobile ? 400 : 800;
    this.visionTexture ??= this.textures.createCanvas(
      "night-vision",
      visionW,
      visionH,
    )!;
    this.darkness = this.add
      .image(0, 0, "night-vision")
      .setDepth(7900)
      .setScale(this.visionTexture.width === 640 ? 4 : 2)
      .setVisible(false);
    this.lamp = this.add.graphics().setDepth(-120);
    this.overlay = this.add.graphics().setDepth(8000);
    g.effect = (kind, p, to) => this.fx(kind, p, to);
    const s = screen(g.player);
    this.cameras.main
      .setZoom((VIEW_ZOOM * this.cameras.main.width) / 1280)
      .centerOn(s.x, s.y - 30);
    this.cameras.main.roundPixels = false;
    this.angle = -Math.PI / 4;
    by("overlay").innerHTML = "";
    hud(g, this.angle);
    this.menu();
  }
  mapReturn = "live";
  page = "main";
  private doorBusy = false;
  private doorTimers: number[] = [];
  private cancelDoorWipe() {
    for (const id of this.doorTimers) window.clearTimeout(id);
    this.doorTimers.length = 0;
    this.doorBusy = false;
    const doors = document.getElementById("blast-doors");
    doors?.classList.remove("closing", "closed", "opening", "busy");
  }
  private doorWipe(swap: () => void, after?: () => void) {
    if (this.doorBusy) return;
    const doors = document.getElementById("blast-doors");
    if (!doors || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      swap();
      after?.();
      return;
    }
    this.doorBusy = true;
    this.keys.clear();
    this.clicks.clear();
    this.clearSticks();
    doors.classList.add("busy");
    doors.classList.remove("closed", "opening");
    // Ensure a clean starting frame before slamming shut
    void doors.offsetWidth;
    const canAudio = () => !this.muted && !document.hidden && !rotateRequired() && !this.adPlaying;
    if (canAudio()) {
      audio(true);
      sound("doorClose");
    }
    doors.classList.add("closing");
    this.doorTimers.push(
      window.setTimeout(() => {
        doors.classList.remove("closing");
        doors.classList.add("closed");
        swap();
        this.doorTimers.push(
          window.setTimeout(() => {
            if (canAudio()) {
              audio(true);
              sound("doorOpen");
            }
            doors.classList.remove("closed");
            doors.classList.add("opening");
            this.doorTimers.push(
              window.setTimeout(() => {
                doors.classList.remove("opening", "busy");
                this.doorBusy = false;
                this.doorTimers.length = 0;
                if (this.g.status !== "live") audio(false);
                after?.();
              }, 330),
            );
          }, 90),
        );
      }, 250),
    );
  }
  play(instant = false) {
    if (rotateRequired()) return;
    const go = () => {
      this.g.status = "live";
      by("overlay").innerHTML = "";
      this.acc = 0;
      this.tweens.resumeAll();
      this.anims.resumeAll();
      playingNow(true);
      if (!this.muted) audio(true);
      hud(this.g, this.angle);
    };
    if (instant) go();
    else this.doorWipe(go);
  }
  toggleMap() {
    if (this.doorBusy) return;
    const g = this.g;
    if (g.status === "map") {
      this.doorWipe(() => {
        g.status = this.mapReturn;
        by("overlay").innerHTML = "";
        if (g.status === "live") {
          this.play(true);
        } else if (g.status === "paused") this.menu();
      });
      return;
    }
    if (!["live", "paused"].includes(g.status)) return;
    this.doorWipe(() => {
      this.mapReturn = g.status;
      g.status = "map";
      this.keys.clear();
      this.clicks.clear();
      this.clearSticks();
      this.firing = this.touchFire = false;
      this.g?.releaseFire();
      this.left = { x: 0, y: 0 };
      this.right = { x: 0, y: 0 };
      playingNow(false);
      audio(false);
      for (const stick of document.querySelectorAll<HTMLElement>(".stick")) stick.removeAttribute("style");
      this.tweens.pauseAll();
      this.anims.pauseAll();
      showFacility(g, by("overlay"), () => this.toggleMap());
    });
  }
  pause(instant = false) {
    if (instant) {
      this.cancelDoorWipe();
      if (this.g.status === "live") {
        this.g.status = "paused";
        this.menu();
      }
      return;
    }
    if (this.doorBusy) return;
    if (this.g.status === "paused") this.play();
    else if (this.g.status === "live") {
      this.g.status = "paused";
      this.doorWipe(() => this.menu());
    }
  }
  menu(page: MenuPage = "main", keepAudio = false) {
    this.page = page;
    const g = this.g, paused = g.status === "paused", ready = g.status === "ready";
    this.clearSticks();
    this.clearReviveTimer();
    for (const stick of document.querySelectorAll<HTMLElement>(".stick")) stick.removeAttribute("style");
    this.tweens.pauseAll();
    this.anims.pauseAll();
    this.firing = this.touchFire = false;
    this.g?.releaseFire();
    this.keys.clear();
    this.clicks.clear();
    if (!keepAudio) audio(false);
    playingNow(false);
    this.left = { x: 0, y: 0 };
    this.right = { x: 0, y: 0 };
    const record = "salvage-best";
    const best = Math.max(g.cellsDestroyed, Number(read(record)) || 0);
    save(record, String(best));
    const overlay = by("overlay");
    const controls = touch
      ? [["LEFT STICK","Move"],["HOLD FIRE","Aim & shoot"],["WEAPON","Cycle guns"],["USE / RELOAD","Action / reload"],["MINIMAP","Facility map"],["FULL TILT","Sprint"]]
      : [["WASD","Move"],["SHIFT","Sprint"],["LMB","Fire"],["1–4 / R","Guns / reload"],["E / F","Use / light"],["M / ESC","Map / pause"]];
    const actions: MenuAction[] = [];
    const add = (a: MenuAction) => actions.push(a);
    const restart = () => {
      if (this.adPlaying) return;
      this.clearReviveTimer();
      void commercialBreak(
        () => {
          this.adPlaying = true;
          audio(false);
          this.tweens.pauseAll();
          this.anims.pauseAll();
        },
        () => {
          this.adPlaying = false;
          this.doorWipe(() => {
            this.reset();
            this.play(true);
          });
        },
      );
    };
    const addMobileControlSettings = (targetPage: MenuPage) => {
      if (!touch) return;
      const curScale = Number(read("stickScale") || 1);
      const scalePct = Math.round(curScale * 100);
      const scaleText = curScale >= 1.1 ? "LARGE" : curScale <= 0.9 ? "SMALL" : "STD";
      add({
        id: "stick-size",
        label: "TOUCH SIZE",
        variant: "setting",
        icon: icons.controls,
        state: { text: scaleText, on: true, meter: scalePct >= 110 ? 100 : scalePct >= 95 ? 80 : 60 },
        run: () => {
          const next = curScale === 1 ? 1.15 : curScale >= 1.1 ? 0.88 : 1;
          save("stickScale", String(next));
          by("ui").style.setProperty("--stick-scale", String(next));
          this.menu(targetPage);
        },
      });
      const leftHanded = read("hand") === "left";
      add({
        id: "hand-layout",
        label: "HAND LAYOUT",
        variant: "setting",
        icon: icons.aim,
        state: { text: leftHanded ? "LEFT" : "RIGHT", on: leftHanded },
        run: () => {
          const next = leftHanded ? "right" : "left";
          save("hand", next);
          by("ui").classList.toggle("handed-left", next === "left");
          this.menu(targetPage);
        },
      });
    };
    if (page === "settings") {
      addMobileControlSettings(page);
      add({
        id: "audio", label: "SOUND", variant: "setting", icon: this.muted ? icons.mute : icons.sound,
        state: { text: this.muted ? "OFF" : "ON", on: !this.muted },
        run: () => { this.muted = !this.muted; save("mute", this.muted ? "1" : "0"); this.menu(page); },
      });
      add({
        id: "shake", label: "SCREEN SHAKE", variant: "setting", icon: icons.shake,
        state: { text: this.shake ? "ON" : "OFF", on: this.shake },
        run: () => { this.shake = !this.shake; save("shake", this.shake ? "1" : "0"); this.menu(page); },
      });
      const opVal = Number(read("opacity") || 1);
      const opPct = Math.round(opVal * 100);
      add({
        id: "opacity", label: "HUD OPACITY", variant: "setting", icon: icons.hud,
        state: { text: opPct + "%", on: true, meter: opPct },
        run: () => {
          const next = opVal === 1 ? 0.8 : opVal === 0.8 ? 0.6 : 1;
          save("opacity", String(next));
          by("ui").style.setProperty("--opacity", String(next));
          this.menu(page);
        },
      });
      add({
        id: "quality", label: "EFFECTS", variant: "setting", icon: icons.fx,
        state: { text: this.low ? "LOW" : "HIGH", on: !this.low },
        run: () => { this.low = !this.low; save("quality", this.low ? "low" : "high"); this.menu(page); },
      });
    } else if (page === "main") {
      if (ready) {
        add({ id: "start", label: "PLAY", variant: "primary", icon: icons.play, run: () => this.play() });
      } else if (paused) {
        add({ id: "resume", label: "RESUME", variant: "primary", icon: icons.resume, run: () => this.play() });
      } else {
        // Keep RESTART as the first/default non-ad action per Poki rewarded-ad guidelines.
        add({ id: "restart", label: g.status === "won" ? "PLAY AGAIN" : "RESTART", variant: "primary", icon: icons.restart, run: restart });
        if (g.status === "lost" && !this.revived && !this.reviveExpired) {
          add({
            id: "revive",
            label: "REVIVE",
            variant: "revive",
            icon: icons.video,
            countdown: this.reviveLeft,
            run: () => {
              if (this.adPlaying || this.revived || this.reviveExpired) return;
              this.clearReviveTimer();
              void rewardedBreak(
                () => {
                  this.adPlaying = true;
                  audio(false);
                  this.tweens.pauseAll();
                  this.anims.pauseAll();
                },
                () => {
                  this.adPlaying = false;
                },
              ).then((rewarded) => {
                if (this.g !== g || g.status !== "lost") return;
                if (rewarded) {
                  this.revived = true;
                  this.reviveExpired = true;
                  this.doorWipe(() => {
                    if (this.g !== g) return;
                    g.revive();
                    this.gun.visible = true;
                    this.suit.setFrame(merc.upper.aim[0]);
                    this.legs.setFrame(merc.lower.idle[0]);
                    this.lastHud = -10;
                    by("overlay").innerHTML = "";
                    this.acc = 0;
                    this.tweens.resumeAll();
                    this.anims.resumeAll();
                    playingNow(true);
                    if (!this.muted) audio(true);
                    hud(this.g, this.angle);
                  });
                } else {
                  // Offer expired or ad unavailable/cancelled — stay safely on defeat screen.
                  this.reviveExpired = true;
                  this.reviveNote = "Ad unavailable — tap RESTART to play again.";
                  this.menu("main", true);
                }
              });
            },
          });
        }
      }
      if (paused) add({ id: "facility", label: "MAP", variant: "tile", icon: icons.map, run: () => this.toggleMap() });
      add({ id: "controls", label: "CONTROLS", variant: paused ? "tile" : "secondary", icon: icons.controls, run: () => this.doorWipe(() => this.menu("controls")) });
      add({ id: "settings", label: "SETTINGS", variant: paused ? "tile" : "secondary", icon: icons.settings, run: () => this.doorWipe(() => this.menu("settings")) });
      if (ready && document.fullscreenEnabled && !document.fullscreenElement &&
          !matchMedia("(display-mode: fullscreen)").matches) {
        add({
          id: "fullscreen", label: "FULLSCREEN", variant: "secondary", icon: icons.fullscreen,
          run: async () => {
            await enterLandscape();
            if (this.g === g && g.status === "ready") this.menu();
          },
        });
      }
      if (paused) add({ id: "restart", label: "RESTART", variant: "tile", icon: icons.restart, run: () => this.doorWipe(() => this.menu("restart")) });
      if (!ready) add({ id: "home", label: paused ? "QUIT TO TITLE" : "MAIN MENU", variant: "secondary", icon: icons.home, run: () => paused ? this.doorWipe(() => this.menu("exit")) : this.doorWipe(() => this.reset()) });
    } else if (page !== "controls") {
      add({ id: "cancel", label: "CANCEL", variant: "secondary", run: () => this.doorWipe(() => this.menu()) });
      add({
        id: "confirm", label: page === "exit" ? "QUIT" : "RESTART", variant: "danger",
        icon: page === "exit" ? icons.home : icons.restart,
        run: () => page === "exit" ? this.doorWipe(() => this.reset()) : restart(),
      });
    }
    if (page === "controls") {
      addMobileControlSettings(page);
    }
    if (page === "controls" || page === "settings") {
      add({ id: "back", label: "BACK", variant: "back", icon: icons.back, run: () => this.doorWipe(() => this.menu()) });
    }
    overlay.innerHTML = renderMenu({ g, page, best, touch, controls, actions, reviveNote: g.status === "lost" ? this.reviveNote : "" });
    for (const a of actions) by(a.id).onclick = () => { sound("uiClick"); a.run(); };
    by(actions[0].id).focus({ preventScroll: true });
    if (g.status === "lost" && page === "main" && !this.revived && !this.reviveExpired) {
      let lastTick = performance.now();
      this.reviveTimer = window.setInterval(() => {
        if (this.g !== g || g.status !== "lost" || this.page !== "main" || this.adPlaying) {
          this.clearReviveTimer();
          return;
        }
        const now = performance.now();
        if (document.hidden) {
          lastTick = now;
          return;
        }
        const left = Math.max(0, this.reviveLeft - (now - lastTick) / 1000);
        lastTick = now;
        this.reviveLeft = left;
        const badge = document.getElementById("revive-timer");
        const bar = document.getElementById("revive-bar");
        if (badge) badge.textContent = Math.ceil(left) + "s";
        if (bar) bar.style.width = (left / 5) * 100 + "%";
        if (left <= 0) {
          // Expire the optional revive offer instead of auto-launching a video ad (Poki policy).
          this.clearReviveTimer();
          this.reviveExpired = true;
          this.reviveNote = "Revive offer expired — tap RESTART to play again.";
          this.menu("main", true);
        }
      }, 100);
    }
  }
  fx(kind: string, p: Point, to?: Point) {
    if (
      kind === "doorOpen" ||
      kind === "doorClose" ||
      kind === "doorLocked" ||
      kind === "doorUnlock" ||
      kind === "crucibleWindup" ||
      kind === "crucibleDeath" ||
      kind === "powerOut" ||
      kind === "victory" ||
      kind === "defeat" ||
      kind === "weaponSwitch" ||
      kind === "loaded" ||
      kind === "pickup" ||
      kind === "use" ||
      kind === "hurt" ||
      kind === "uiClick"
    ) {
      sound(kind);
      return;
    }
    if (kind === "medkit") {
      sound("medkit");
      const q = screen(this.g.player);
      const ring = this.add
        .ellipse(q.x, q.y - 24, 34, 18)
        .setStrokeStyle(3, 0x5cff9c, 0.95)
        .setDepth(6100);
      this.tweens.add({
        targets: ring,
        scale: 2.3,
        alpha: 0,
        duration: 380,
        onComplete: () => ring.destroy(),
      });
      return;
    }
    if (kind === "cinderShield" || kind === "cinderCrit") {
      sound(kind);
      if (this.lastCinderSpark === this.g.tick) return;
      this.lastCinderSpark = this.g.tick;
      const q = screen(p);
      const col = kind === "cinderShield" ? 0xffd04d : 0xff5a32;
      const count = this.low ? 3 : kind === "cinderCrit" ? 6 : 4;
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 14 + Math.random() * 22;
        const spark = this.pool.pop() ?? this.add.image(0, 0, "dot");
        spark
          .setTexture("dot")
          .setTint(col)
          .setVisible(true)
          .setAlpha(1)
          .setPosition(q.x, q.y - 52)
          .setDepth(6100)
          .setScale(0.32, 0.2)
          .setRotation(ang);
        this.tweens.add({
          targets: spark,
          x: q.x + Math.cos(ang) * dist,
          y: q.y - 52 + Math.sin(ang) * dist * 0.7,
          alpha: 0,
          duration: 140,
          onComplete: () => {
            spark.clearTint().setVisible(false);
            this.pool.push(spark);
          },
        });
      }
      if (this.shake && kind === "cinderCrit") this.cameras.main.shake(55, 0.0014);
      return;
    }
    if (kind === "cinderJet" && to) {
      const start = screen(p), end = screen(to);
      const angle = Math.atan2(end.y - start.y, end.x - start.x);
      const jet = this.add.sprite(start.x + Math.cos(angle) * 28, start.y - 54 + Math.sin(angle) * 14, "cinder-jet")
        .setOrigin(0.08, 0.5)
        .setRotation(angle)
        .setDisplaySize(Math.max(150, Math.hypot(end.x - start.x, end.y - start.y) * 1.05), 116)
        .setDepth(Math.max(start.y, end.y) + 12)
        .play("cinder-jet-fx");
      jet.once("animationcomplete", () => jet.destroy());
      if (this.shake) this.cameras.main.shake(95, 0.0022);
      return;
    }
    if (kind === "crucibleLaser" && to) {
      const start = screen(p), end = screen(to);
      sound("crucibleLaser");
      fireLaser(this, {x:start.x,y:start.y-110}, {x:end.x,y:end.y-110}, true);
      if (this.shake) this.cameras.main.shake(120, 0.003);
      return;
    }
    if (kind==="blastShot" && to) {
      sound(kind);
      const a=screen(p), b=screen(to);
      const angle=Math.atan2(b.y-a.y,b.x-a.x);
      const x=a.x+Math.cos(angle)*48, y=a.y-48+Math.sin(angle)*48;
      const trail=this.add.graphics().setDepth(6100);
      trail.lineStyle(12,0xff640b,.45).lineBetween(x,y,b.x,b.y);
      trail.lineStyle(4,0xffed97,1).lineBetween(x,y,b.x,b.y);
      trail.fillStyle(0xffb63a,.9).fillCircle(x,y,13);
      this.tweens.add({targets:trail,alpha:0,duration:145,onComplete:()=>trail.destroy()});
      return;
    }
    sound(kind);
    const { x, y } = screen(p);
    if (to) {
      const t = screen(to),
        a = Math.atan2(t.y - y, t.x - x);
      const muzzleDistance = kind === "rail" ? 49 : 44;
      const barrel = project(Math.cos(this.g.heading), Math.sin(this.g.heading)),
        heading = Math.atan2(barrel.y, barrel.x);
      const muzzleX = x + Math.cos(heading) * muzzleDistance,
        muzzleY = y - 48 + Math.sin(heading) * muzzleDistance;
      if (this.lastFire !== this.g.tick) {
        this.lastFire = this.g.tick;
        const muzzle = this.add
          .image(
            muzzleX,
            muzzleY,
            kind === "rail" ? "aura" : kind === "fire" ? "dot" : "loot",
          )
          .setDepth(6002)
          .setScale(kind === "scatter" ? 2 : 1.4);
        if (kind === "rail") muzzle.setTint(0x37eaff);
        if (this.shake && (kind === "rail" || kind === "scatter"))
          this.cameras.main.shake(65, 0.0014);
        this.tweens.add({
          targets: muzzle,
          alpha: 0,
          scale: 0.2,
          duration: 95,
          onComplete: () => muzzle.destroy(),
        });
        if (!this.low && !touch && kind !== "rail") {
          const shell = this.add
            .rectangle(x, y - 48, 7, 3, 0xffbf60)
            .setDepth(6001);
          this.tweens.add({
            targets: shell,
            x: x + Math.sin(a) * 32,
            y: y + 7,
            angle: 320,
            duration: 320,
            onComplete: () => shell.destroy(),
          });
        }
      }

      const impactY = t.y - ("kind" in to && to.kind === "crawler" ? 12 : "kind" in to && to.kind === "crucible" ? 110 : 28);
      if (kind === "rail") {
        fireLaser(this, { x: muzzleX, y: muzzleY }, { x: t.x, y: impactY });
        return;
      }
      const dx = t.x - muzzleX,
        dy = impactY - muzzleY;
      const beam = this.add
        .rectangle(
          muzzleX,
          muzzleY,
          Math.hypot(dx, dy),
          kind === "fire" ? 3 : 1.7,
          kind === "fire" ? 0x86ffff : 0xffda7c,
        )
        .setOrigin(0, 0.5)
        .setRotation(Math.atan2(dy, dx))
        .setDepth(6000);
      this.tweens.add({
        targets: beam,
        alpha: 0,
        duration: 95,
        onComplete: () => beam.destroy(),
      });
      return;
    }
    if (kind === "slam") {
      const ring = this.add
        .ellipse(x, y, 16, 8)
        .setStrokeStyle(2, 0xf2a751)
        .setDepth(5600);
      this.tweens.add({
        targets: ring,
        scale: 11,
        alpha: 0,
        duration: 470,
        onComplete: () => ring.destroy(),
      });
    }
    if (kind === "detonate" || kind === "blastImpact" || kind === "break" || kind === "cacheOpen") {
      const major = kind !== "break" && kind !== "cacheOpen";
      const burst = this.add
        .sprite(x, y, "blast")
        .setOrigin(0.5, 124 / 192)
        .setScale(major ? 2.05 : 1.05)
        .setDepth(5600);
      burst.once("animationcomplete", () => burst.destroy());
      burst.play("eruption");
      if (major && this.shake) this.cameras.main.shake(165, 0.004);
      if (kind === "detonate") this.stamp(x, y, "wreck");
    }
    if (kind === "break" || kind === "cacheOpen") this.stamp(x, y, "wreck");
    if (
      kind === "break" ||
      kind === "cacheOpen" ||
      kind === "detonate" || kind === "blastImpact" ||
      kind === "spark"
    ) {
      for (let i = 0; i < (this.low ? 2 : 5); i++) {
        const a = Math.random() * 6.28,
          r = Math.random() * 28;
        const part = this.pool.pop() ?? this.add.image(0, 0, "dot");
        part
          .setTexture(i % 3 ? "loot" : "dot")
          .setVisible(true)
          .setAlpha(1)
          .setPosition(x, y - 19)
          .setDepth(6100)
          .setScale(0.25 + Math.random() * 0.4, 0.24)
          .setRotation(a);
        this.tweens.add({
          targets: part,
          x: x + r * Math.cos(a),
          y: y - 20 + r * Math.sin(a),
          alpha: 0,
          duration: 150 + Math.random() * 300,
          onComplete: () => {
            part.setVisible(false);
            this.pool.push(part);
          },
        });
      }
    }
  }
  update(_: number, dt: number) {
    if (rotateRequired() || this.adPlaying) {
      if (this.doorBusy) this.cancelDoorWipe();
      if (this.g.status === "live") this.pause(true);
      return;
    }
    this.pollController();
    const g = this.g;
    if (g.status !== "live") {
      by("route-edge").hidden = true;
      return;
    }
    const key = (a: string, b = "") =>
      Number(this.keys.has(a) || this.keys.has(b));
    const kx = key("KeyD","ArrowRight") - key("KeyA","ArrowLeft");
    const ky = key("KeyS","ArrowDown") - key("KeyW","ArrowUp");
    const move = (this.left.x || this.left.y)
      ? this.left
      : (this.padMove.x || this.padMove.y)
        ? this.padMove
        : { x: kx, y: ky };
    const mx = move.x, my = move.y;
    const stick = this.right.x || this.right.y ? this.right : this.padAim;
    const stickMag = Math.hypot(stick.x, stick.y);
    // Responsive threshold for anchor-relative right-stick dragging vs holding current aim.
    if (stickMag > 0.08) this.manualStick = true;
    else if (stickMag < 0.02) this.manualStick = false;
    const aimStick = this.manualStick;
    const isFiringHeld = this.firing || this.touchFire || !!this.padButtons[7];
    const pointerAim = this.mouseAim && !aimStick;
    const s = screen(g.player);
    const pointer = this.cursor();
    // Place cannon rounds on the floor under the cursor unless aiming at a body.
    const cannon = g.weapon === 3 || this.clicks.has("Digit1");
    let aimHeight = cannon ? 0 : 48;
    if (pointerAim) {
      for (const z of g.zombies) {
        const heavy = z.kind === "crucible" || z.kind === "brute" || z.kind === "cinder";
        if ((!cannon && z.kind !== "crawler" && !heavy) || (g.blackout && !illuminated(g, this.angle, z))) continue;
        const q = screen(z);
        const crucible = z.kind === "crucible";
        const low = z.kind === "crawler";
        const rx = crucible ? 62 : z.kind === "brute" ? 38 : z.kind === "cinder" ? 34 : 25;
        const oy = crucible ? 109 : low ? 12 : z.kind === "brute" ? 60 : z.kind === "cinder" ? 56 : 43;
        const ry = crucible ? 98 : low ? 20 : z.kind === "brute" ? 56 : z.kind === "cinder" ? 52 : 40;
        if (Math.hypot((pointer.x - q.x) / rx, (pointer.y - q.y + oy) / ry) <= 1) {
          pointer.x = q.x;
          pointer.y = q.y;
          aimHeight = 0;
          break;
        }
      }
    }
    const aim = pointerAim
      ? inverse(pointer.x-s.x,pointer.y-s.y+aimHeight)
      : inverse(stick.x,stick.y);
    const manual = aim.x || aim.y ? Math.atan2(aim.y,aim.x) : this.angle;

    this.acc = Math.min(100, this.acc + dt);
    while (this.acc >= 1000 / 60) {
      const c = this.clicks;
      g.step({
        mx,
        my,
        angle: manual,
        aimRange: pointerAim ? Math.hypot(aim.x, aim.y) : undefined,
        manualAim: pointerAim || aimStick,
        shoot: isFiringHeld,
        sprint: this.padRun || Math.hypot(this.left.x,this.left.y)>.92 || !!key("ShiftLeft", "ShiftRight"),
        use: c.has("KeyE"),
        reload: c.has("KeyR"),
        weapon: c.has("switch")
          ? this.nextWeapon()
          : c.has("Digit4")
            ? SLOT_ORDER[3]
            : c.has("Digit3")
              ? SLOT_ORDER[2]
              : c.has("Digit2")
                ? SLOT_ORDER[1]
                : c.has("Digit1")
                  ? SLOT_ORDER[0]
                  : g.weapon,
      });
      this.angle=g.heading;
      c.clear();
      this.acc -= 1000 / 60;
    }
    this.renderWorld(mx, my, dt);
    if (
      Math.abs(g.tick - this.lastHud) >= 5 ||
      ["lost", "won"].includes(g.status)
    ) {
      hud(g, this.angle);
      this.lastHud = g.tick;
    }
    if (this.g.status === "lost") {
      this.gun.visible = false;
      const direction = project(Math.cos(this.angle), Math.sin(this.angle));
      const d =
        (Math.round((Math.atan2(direction.y, direction.x) * 4) / Math.PI) + 8) %
        8;
      this.tweens.addCounter({
        from: 0,
        to: 9,
        duration: 620,
        onUpdate: (t) => {
          if (this.g !== g) return;
          const frame = Math.floor(t.getValue() ?? 0) * 8 + d;
          this.suit.setFrame(merc.upper.defeat[0] + frame);
          this.legs.setFrame(merc.lower.defeat[0] + frame);
        },
        onComplete: () => {
          if (this.g === g && g.status === "lost") this.menu("main", true);
        },
      });
    } else if (this.g.status === "won") {
      happyTime(1);
      this.menu("main", true);
    }
  }
  renderWorld(mx: number, my: number, dt: number) {
    const g = this.g,
      cam = this.cameras.main,
      p = screen(g.player);
    const ambient = g.tick;
    const f = 1 - Math.exp(-dt / 90);
    cam.scrollX +=
      (p.x -
        cam.width / 2 +
        (!this.mouseAim ? (this.manualStick ? this.right.x * 48 : 0) : (this.mx - 640) * 0.12) -
        cam.scrollX) *
      f;
    cam.scrollY +=
      (p.y -
        cam.height / 2 -
        30 +
        (!this.mouseAim ? (this.manualStick ? this.right.y * 36 : 0) : (this.my - 360) * 0.11) -
        cam.scrollY) *
      f;
    this.drawDeck(p);
    this.drawDoors(p);
    for (const { img, p: q, tile } of this.props) {
      const x = img.x - p.x,
        y = img.y + 72 - p.y;
      img.visible =
        g.world.tiles[cell(q.x, q.y)] !== 0 &&
        Math.abs(x) < 1080 &&
        Math.abs(y) < 710;
      if (img.visible)
        img.alpha =
          (y > 0 &&
            y <
              (tile === 7 || tile === 8
                ? 204
                : tile === 9 || tile === 12
                  ? 104
                  : 136) &&
            Math.abs(x) < 79) ||
          (tile === 6 && distance(g.player, q) < 0.8)
            ? 0.3
            : 1;
    }
    const visible = new Set<object>();
    const sprite = (
      key: object,
      tex: string,
      x: number,
      y: number,
      z: number,
    ) => {
      visible.add(key);
      let img = this.sprites.get(key);
      if (!img) {
        img = this.add.image(x, y, tex);
        this.sprites.set(key, img);
      }
      return img.setPosition(x, y).setDepth(z);
    };
    document.body.classList.toggle("blackout", g.blackout);
    this.darkness.setVisible(g.blackout);
    if (g.blackout) {
      this.darkness.setPosition(p.x, p.y);
      const visionKey = g.player.x.toFixed(2) + "," + g.player.y.toFixed(2) + "," + this.angle.toFixed(3) + "," + g.world.revision;
      if (visionKey !== this.lastVision) {
        this.lastVision = visionKey;
        nightVision(g, this.angle, this.visionTexture.context);
        this.visionTexture.refresh();
      }
    }
    if (g.blackout || (this.lit && !this.low))
      headlamp(g, this.lamp, p, this.angle);
    else this.lamp.clear();
    const gfx = this.overlay.clear();
    for (const prop of this.props) {
      if (!prop.img.visible) continue;
      if (prop.tile === 4 && !this.low) {
        sprite(
          prop,
          "fan",
          prop.img.x - 12,
          prop.img.y + 51,
          prop.img.depth + 0.1,
        )
          .setRotation(ambient * 0.095)
          .setAlpha(prop.img.alpha * 0.7);
        if (ambient % 95 < 52)
          sprite(
            this.shadowKey(prop),
            "steam",
            prop.img.x,
            prop.img.y + 10 - (ambient % 95),
            prop.img.depth + 0.2,
          )
            .setTint(0xe2e5d5)
            .setScale(1 + (ambient % 95) * 0.03)
            .setAlpha(0.6 - (ambient % 95) * 0.011);
      }
      if (![7, 8, 11, 12, 18].includes(prop.tile)) continue;
      const light = sprite(
        prop,
        prop.tile === 12 ? "bolt" : "aura",
        prop.img.x,
        prop.img.y + (prop.tile === 12 ? 48 : prop.tile === 11 ? 0 : 24),
        prop.img.depth + 0.01,
      );
      light.setAlpha(
        prop.img.alpha * (0.36 + 0.17 * Math.sin(ambient * 0.08 + prop.p.x)),
      );
      if (prop.tile === 8) light.setTint(0x99ff45);
      if (prop.tile === 18) light.setAlpha(ambient % 76 < 5 ? 0.9 : 0);
    }
    const threat = g.crucible
      ? g.crucible.enraged ? 7 : 4
      : g.horde.nearby >= 12 ? 7 : g.horde.nearby >= 4 ? 4 : g.blackout || g.horde.nearby > 0 ? 2 : 0;
    if (g.status === "live") score(g.tick, threat);
    for (const round of g.ordnance.rounds) {
      const {age, duration, radius} = round;
      const t = age / duration;
      const roundPos = position(round);
      if (g.blackout && !radius && !illuminated(g, this.angle, roundPos)) continue;
      const q = screen(roundPos);
      if (radius) {
        const target = screen(round.target);
        const width = radius * 128 * Math.SQRT2;
        gfx.lineStyle(2,0xff6329,0.95).strokeEllipse(target.x,target.y,width,width/2);
        const countdown = width * (1-Math.max(t,0));
        gfx.lineStyle(2,0xffca56,0.92).strokeEllipse(target.x,target.y,countdown,countdown/2);
        gfx.lineStyle(2,0xff6336,1).lineBetween(target.x-9,target.y,target.x+9,target.y)
          .lineBetween(target.x,target.y-5,target.x,target.y+5);
        if(age<0) continue;
        const height = (f:number) => 126*(1-f)+460*f*(1-f);
        const x=q.x, y=q.y-height(t);
        const start=screen(round.origin);
        const vx=target.x-start.x, vy=target.y-start.y+126-460*(1-2*t);
        const len=Math.hypot(vx,vy)||1, dx=vx/len, dy=vy/len;
        for(let i=1;i<=Math.min(12,age);i++){
          const trail=screen(position(round,age-i));
          gfx.fillStyle(0xd4bfa6,(13-i)*0.035)
            .fillCircle(trail.x,trail.y-height((age-i)/duration),4+i*0.7);
        }
        const segment=(a:number,b:number,w:number,color:number) =>
          gfx.lineStyle(w,color,1).lineBetween(x+dx*a,y+dy*a,x+dx*b,y+dy*b);
        segment(-12,-28-4*Math.sin(age*3),7,0xff5f18);
        segment(-12,-23,4,0xffed86);
        segment(-13,12,12,0x141923);
        segment(-10,7,8,0xc2d2d9);
        segment(-11,-6,10,0x576579);
        segment(6,13,8,0xea3925);
        segment(13,17,4,0xffad4c);
      } else {
        const prev=screen(position(round,age-1));
        const h=round.hunter ? 49 : age<5?106-age*12:47;
        gfx.lineStyle(7,0xff710e,0.45).lineBetween(prev.x,prev.y-h,q.x,q.y-h);
        gfx.lineStyle(3,0xffef94,1).lineBetween(prev.x,prev.y-h,q.x,q.y-h);
        if(age<3 && !round.hunter){
          const muzzle=screen(round.origin);
          gfx.fillStyle(0xffab28,0.65).fillCircle(muzzle.x,muzzle.y-106,19);
          gfx.fillStyle(0xfffbc4,1).fillCircle(muzzle.x,muzzle.y-106,8);
        }
      }
    }
    const crucible = g.crucible;
    if (crucible?.laser && crucible.attack) {
      const a = screen(crucible), b = screen(crucible.laser);
      const charge = 1 - crucible.attack / crucible.windup;
      gfx.lineStyle(6, 0xff2319, 0.24).lineBetween(a.x,a.y-110,b.x,b.y-110);
      gfx.lineStyle(1+charge*2, 0xff473a, 1).lineBetween(a.x,a.y-110,b.x,b.y-110);
      gfx.lineStyle(3, 0xff392d, 0.65).lineBetween(a.x,a.y,b.x,b.y);
      gfx.fillStyle(0xffb075, 1).fillCircle(a.x,a.y-110,5+charge*11);
    }
    if (crucible) for (const zone of crucible.zones) {
      const q = screen(zone);
      const diameter = zone.radius * 128 * Math.SQRT2;
      const power = crucible.attack ? 1 - crucible.attack / crucible.windup : 1;
      const fade = crucible.attack ? 1 : crucible.recovery / 24;
      const color = crucible.enraged ? 0xff6819 : 0xff9526;
      gfx.lineStyle(3, color, fade).strokeEllipse(q.x,q.y,diameter,diameter/2);
      gfx.fillStyle(color, fade * (crucible.attack ? 0.24 : 0.58))
        .fillEllipse(q.x,q.y,diameter*power,diameter*power/2);
      if (!crucible.attack) for (let i=0;i<18;i++) {
        const a=i*2.4, r=diameter*(i%6)/13;
        gfx.fillStyle(0xffdc70,fade).fillCircle(q.x+Math.cos(a)*r,
          q.y+Math.sin(a)*r/2-90*(1-fade),3+i%4);
      }
    }
    for (const z of [...g.fallen, ...g.zombies]) {
      const q = screen(z);
      if (Math.abs(q.x - p.x) > 1060 || Math.abs(q.y - p.y) > 680) continue;
      if (g.blackout && !illuminated(g, this.angle, z)) continue;
      if (z.kind === "crucible" && z.deathAge < 0) {
        const enraged = z.hp <= CRUCIBLE_HP / 2;
        const pulse = 0.52 + 0.24 * Math.sin(ambient * (enraged ? 0.2 : 0.1));
        sprite(this.shadowKey(z), "shadow", q.x, q.y, -100).setScale(1.45).setAlpha(0.75);
        gfx.lineStyle(2.5, enraged ? 0xff4526 : 0xff9e38, pulse).strokeEllipse(q.x, q.y, 172, 86);
      }
      if (z.kind === "cinder" && z.deathAge < 0) {
        // Diegetic shield (gold front arc) vs twin slag-tank weak spot (red rear arc)
        const fd = project(Math.cos(z.aim), Math.sin(z.aim));
        const fa = Math.atan2(fd.y, fd.x);
        if (z.stun <= 0) {
          gfx.lineStyle(3, 0xffd04d, 0.72);
          gfx.beginPath();
          for (let i = -6; i <= 6; i++) {
            const a = fa + (i / 6) * 0.78;
            const ex = q.x + Math.cos(a) * 42, ey = q.y + Math.sin(a) * 21;
            if (i === -6) gfx.moveTo(ex, ey); else gfx.lineTo(ex, ey);
          }
          gfx.strokePath();
        }
        gfx.lineStyle(3, 0xff4c30, 0.72);
        gfx.beginPath();
        for (let i = -6; i <= 6; i++) {
          const a = fa + Math.PI + (i / 6) * 0.72;
          const ex = q.x + Math.cos(a) * 42, ey = q.y + Math.sin(a) * 21;
          if (i === -6) gfx.moveTo(ex, ey); else gfx.lineTo(ex, ey);
        }
        gfx.strokePath();
        if (z.attack > 0) {
          // Fair plasma arc-jet floor telegraph cone during windup
          const progress = 1 - z.attack / z.windup;
          gfx.fillStyle(0xff9b28, 0.14 + progress * 0.22);
          gfx.lineStyle(2, progress > 0.7 ? 0x5ef3ff : 0xffb428, 0.88);
          gfx.beginPath();
          gfx.moveTo(q.x, q.y);
          for (let i = -8; i <= 8; i++) {
            const a = z.aim + (i / 8) * CINDER_ARC;
            const e = screen({ x: z.x + Math.cos(a) * CINDER_RANGE, y: z.y + Math.sin(a) * CINDER_RANGE });
            gfx.lineTo(e.x, e.y);
          }
          gfx.closePath();
          gfx.fillPath();
          gfx.strokePath();
        }
      }
      if (z.kind === "hunter" && z.attack) {
        const dx=Math.cos(z.aim),dy=Math.sin(z.aim);
        const length=g.world.ray(z,dx,dy,9);
        const end=screen({x:z.x+dx*length,y:z.y+dy*length});
        gfx.lineStyle(1.5,0xff6340,1-z.attack/55).lineBetween(q.x,q.y-51,end.x,end.y-47);
      }
      if (z.kind === "leaker" && (z.attack || z.recovery)) {
        const radius = BURST_RADIUS * 64 * Math.SQRT2;
        const progress = z.attack ? 1 - z.attack / z.windup : 1;
        const alpha = z.attack ? 0.85 : z.recovery / 24;
        gfx.lineStyle(2, 0xc6ff60, alpha).strokeEllipse(q.x, q.y, radius * 2, radius);
        gfx.fillStyle(0x95f134, alpha * (z.attack ? 0.12 : 0.32))
          .fillEllipse(q.x, q.y, radius * 2 * progress, radius * progress);
        for (let i = 0; i < 14; i++) {
          const a = i * 2.4 + ambient * 0.025;
          const r = radius * progress * (0.4 + (i % 5) * 0.14);
          gfx.fillStyle(0xd6ff89, alpha).fillCircle(q.x + Math.cos(a) * r,
            q.y + Math.sin(a) * r / 2 - (z.recovery ? 24 - z.recovery : 0), 2 + i % 3);
        }
      }
      const sheet = z.kind + "-" + z.animation + (z.facing < 4 ? 1 : 2);
      const frame = (z.facing % 4) * 24 + z.frame;
      const body = sprite(z, sheet, q.x, q.y, z.deathAge >= 45 ? q.y - 36 : q.y)
        .setTexture(sheet, frame).setOrigin(0.5, 124 / 176)
        .setScale(z.kind === "crucible" ? 2.25 : z.kind === "brute" ? 1.34 : z.kind === "cinder" ? 1.24 : 1)
        .setAlpha(Math.min(1, (180 - z.deathAge) / 36));
      if (z.entering && z.entrance) {
        const f=z.entering/24;
        const offset=project(z.entrance.dx*f*.52,z.entrance.dy*f*.52);
        body.setPosition(q.x-offset.x,q.y-offset.y).setAlpha(1-f*f);
      }
      body.clearTint();
      if (z.flash > 0) body.setTint(0xff5555);
      else if (z.stun > 0) body.setTint(0x75cfff);
      else if (z.attack > 0 && z.attack <= 10) body.setTint(0xffac80);
    }
    for (const d of g.drops) {
      if (g.blackout && !illuminated(g, this.angle, d)) continue;
      const s = screen(d);
      if (Math.abs(s.x - p.x) > 1060 || Math.abs(s.y - p.y) > 680) continue;
      const loot = sprite(d, "drop" + d.kind, s.x, s.y - 8, s.y);
      if (d.kind === 9) {
        const bob = Math.sin(ambient * 0.1 + d.x + d.y) * 3;
        loot.setPosition(s.x, s.y - 10 + bob).setScale(1.18);
        gfx.lineStyle(2, 0x5cff9c, 0.45 + 0.25 * Math.sin(ambient * 0.12))
          .strokeEllipse(s.x, s.y - 2, 34, 17);
      } else if (d.kind === 5) {
        loot.setTint(0x70ff94).setScale(2);
        gfx
          .lineStyle(4, 0x86ffcf)
          .lineBetween(s.x - 7, s.y - 9, s.x + 7, s.y - 9)
          .lineBetween(s.x, s.y - 16, s.x, s.y - 2);
      }
    }
    const dir = project(Math.cos(this.angle), Math.sin(this.angle)),
      a = Math.atan2(dir.y, dir.x);
    const moving = mx !== 0 || my !== 0;
    const facing = moving ? Math.atan2(my, mx) : a;
    const dir8 = (angle: number) => (Math.round((angle * 4) / Math.PI) + 8) % 8;
    const foot = moving ? (g.running ? "run" : "walk") : "idle";
    const [start, len] = merc.lower[foot];
    const phase = (ambient / (moving ? (g.running ? 22 : 34) : 96)) % 1;
    const bob = moving
      ? Math.sin(phase * 4 * Math.PI) * 1.45
      : Math.sin(ambient * 0.07) * 0.8;
    sprite(g.player, "shadow", p.x, p.y, -100).setScale(0.54);
    sprite(this.shadowKey(g.player), "pool0", p.x, p.y, -115)
      .setScale(0.56)
      .setAlpha(0.34);
    gfx
      .lineStyle(1.6, 0xf0d390, g.blackout ? 0.28 : 0.64)
      .strokeEllipse(p.x, p.y, g.blackout ? 62 : 53, g.blackout ? 30 : 25);
    const playerDepth = g.blackout ? 7901 : p.y;
    this.legs
      .setPosition(p.x, p.y)
      .setFrame(start + 8 * Math.floor(phase * len) + dir8(facing))
      .setDepth(playerDepth + 0.1);
    const age = g.tick - this.lastFire;
    const motion =
      g.hurt > 13
        ? "hit"
        : g.reload
          ? "reload"
          : this.lastFire >= 0 && age < 7
            ? "shoot"
            : "aim";
    const [base, count] = merc.upper[motion];
    const dirs = motion === "shoot" || motion === "aim" ? 16 : 8;
    const progress =
      motion === "hit"
        ? (21 - g.hurt) / 8
        : motion === "reload"
          ? 1 - g.reload / weapons[g.weapon].reload
          : motion === "shoot"
            ? age / 7
            : 0;
    this.suit
      .setFrame(
        base +
          dirs * Math.floor(progress * count) +
          ((Math.round((a * dirs) / (2 * Math.PI)) + dirs) % dirs),
      )
      .setPosition(p.x, p.y + bob)
      .setDepth(playerDepth + 0.3)
      .setTint(g.hurt > 15 ? 0xff9575 : 0xffffff);
    const recoil =
      motion === "shoot" ? [4, 8, 6, 10][g.weapon] * (1 - progress) : 0;
    const tilt = a + (g.reload ? 0.85 * Math.sin(progress * Math.PI) : 0);
    this.gun
      .setTexture("gun" + g.weapon)
      .setDisplaySize([51, 49, 55, 60][g.weapon], [15, 17, 16, 20][g.weapon])
      .setRotation(tilt)
      .setFlipY(Math.cos(tilt) < 0)
      .setPosition(
        p.x - Math.cos(tilt) * recoil,
        p.y - 48 + bob - Math.sin(tilt) * recoil,
      )
      .setDepth(playerDepth + (Math.sin(tilt) < -0.65 ? 0.2 : 0.4));
    for (const [key, img] of this.sprites)
      if (!visible.has(key)) {
        img.destroy();
        this.sprites.delete(key);
      }
    const arrow = by("route-edge");
    const hint =
      g.nearby || g.status !== "live"
        ? undefined
        : this.guide.sample(
            g.world,
            g.player,
            g.destination,
            worldToHud(cam, p.x, p.y),
            dt,
          );
    arrow.hidden = !hint;
    if (hint) {
      arrow.style.transform =
        "translate(" + (hint.x - 12) + "px," + (hint.y - 12) + "px)";
      arrow.style.setProperty("--bearing", hint.angle + "rad");
      arrow.style.color = hint.door ? "#f4fbff" : g.markerColor;
      const label = arrow.firstElementChild as HTMLElement;
      label.textContent = (hint.threshold ? "DOOR " + hint.threshold.id : g.routeName) + " · " + hint.meters + "m";
      const offset = hint.side
        ? hint.y < 360
          ? 91
          : -91
        : hint.x < 640
          ? 91
          : -91;
      label.style.transform = hint.side
        ? "translateY(" + offset + "px) rotate(-90deg)"
        : "translateX(" + offset + "px)";
    }
    if (this.mouseAim) {
      const { x: u, y: v } = this.cursor();
      gfx.lineStyle(2, 0xe9ffff).strokeCircle(u, v, 10);
      for (let i = 0; i < 4; i++) {
        const x = Math.cos((i * Math.PI) / 2),
          y = Math.sin((i * Math.PI) / 2);
        gfx.lineBetween(u + x * 6, v + y * 6, u + x * 16, v + y * 16);
      }
      gfx.fillStyle(0x37ffff).fillCircle(u, v, 2);
    } else if (g.status === "live") {
      // Touch / gamepad sightline & reticle so aim direction is always visible.
      const maxR = Math.min(weapons[g.weapon].range, this.manualStick ? 10 : 6.5);
      const dx = Math.cos(this.angle), dy = Math.sin(this.angle);
      const dist = g.world.ray(g.player, dx, dy, maxR);
      const aimEnd = screen({ x: g.player.x + dx * dist, y: g.player.y + dy * dist });
      const active = this.touchFire || this.manualStick || !!this.padButtons[7];
      const col = this.manualStick ? 0xffba4e : 0x56f6ff;
      gfx.lineStyle(active ? 2 : 1.5, col, active ? 0.55 : 0.28)
        .lineBetween(p.x, p.y - 44, aimEnd.x, aimEnd.y - 44);
      if (active) {
        gfx.lineStyle(2, col, 0.85).strokeCircle(aimEnd.x, aimEnd.y - 44, 8);
        gfx.fillStyle(col, 0.95).fillCircle(aimEnd.x, aimEnd.y - 44, 2.5);
      }
    }
    if (import.meta.env.DEV) {
      const heap = (
        performance as Performance & { memory?: { usedJSHeapSize: number } }
      ).memory;
      by("perf").textContent = this.debug
        ? Math.round(this.game.loop.actualFps) +
          " fps / " +
          dt.toFixed(1) +
          " ms · " +
          this.tweens.getTweens().length +
          " effects · " +
          visible.size +
          " sprites · " +
          (heap
            ? Math.round(heap.usedJSHeapSize / 1048576) + " MB"
            : "heap unavailable")
        : "";
    }
  }
}
