import "./style.css";
import { installRotationPrompt } from "./game/orientation";
import StartGame from "./game/main";

document.addEventListener("DOMContentLoaded", () => {
  installRotationPrompt();
  StartGame("game-container");
});
