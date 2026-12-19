// Keep the tablet layout available on square displays and larger foldables.
export function phonePortrait(width: number, height: number) {
  return width < 600 && width < height * 0.8;
}

export function rotateRequired() {
  return phonePortrait(innerWidth, innerHeight);
}

export async function enterLandscape() {
  // Android browsers may require a fullscreen gesture before accepting a lock.
  if (!document.fullscreenElement && document.fullscreenEnabled) {
    try {
      await document.documentElement.requestFullscreen({ navigationUI: "hide" });
    } catch {
      // A physical turn still works in browsers that deny fullscreen.
    }
  }
  const orientation = screen.orientation as ScreenOrientation & {
    lock?: (mode: "landscape") => Promise<void>;
  };
  if (rotateRequired()) {
    try {
      await orientation?.lock?.("landscape");
    } catch {
      // Browser tabs and embedded games may not have orientation permission.
    }
  }
}

export function installRotationPrompt() {
  const rotate = document.getElementById("rotate-phone")!;
  const action = document.getElementById("rotate-action") as HTMLButtonElement;
  const message = document.getElementById("rotate-help")!;
  const sync = () => {
    const blocked = rotateRequired();
    rotate.hidden = !blocked;
    document.getElementById("game-container")!.inert = blocked;
    const ui = document.getElementById("ui");
    if (ui) ui.inert = blocked;
    if (!blocked) message.textContent = "Turn your phone sideways to play.";
  };
  action.hidden = !document.fullscreenEnabled && !(screen.orientation && "lock" in screen.orientation);
  action.onclick = async () => {
    await enterLandscape();
    if (rotateRequired()) message.textContent = "Enable auto-rotate on your phone, then turn it sideways.";
  };
  window.addEventListener("resize", sync);
  window.visualViewport?.addEventListener("resize", sync);
  screen.orientation?.addEventListener?.("change", sync);
  document.addEventListener("fullscreenchange", sync);
  sync();
}
