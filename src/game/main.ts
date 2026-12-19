import { windowSize } from "./display";
import { Game, AUTO, Scale } from "phaser";
import { Game as Factory } from "./scenes/Game";
export default (parent: string) =>
  new Game({
    parent,
    antialiasGL: true,
    antialias: true,
    pixelArt: false,
    fps: { smoothStep: false },
    type: AUTO,
    ...windowSize(),
    backgroundColor: "#080f17",
    scale: { mode: Scale.FIT, autoCenter: Scale.CENTER_BOTH },
    scene: [Factory],
  });
