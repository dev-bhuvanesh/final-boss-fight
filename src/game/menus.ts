import { type Model } from "./model";

export type MenuPage = "main" | "settings" | "controls" | "exit" | "restart";

export interface MenuAction {
  id: string;
  label: string;
  run: () => void;
  variant?: "primary" | "danger" | "secondary" | "tile" | "setting" | "back" | "revive";
  icon?: string;
  countdown?: number;
  state?: { text: string; on: boolean; meter?: number };
}

const svg = (path: string, size = 20) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;

export const icons = {
  play: `<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true"><path d="M6 4l15 8-15 8V4z"/></svg>`,
  resume: `<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="M6 4l15 8-15 8V4z"/></svg>`,
  map: svg(`<path d="M9 18l-6 3V6l6-3 6 3 6-3v15l-6 3-6-3z"/><path d="M9 3v15M15 6v15"/>`),
  controls: svg(`<rect x="2" y="6" width="20" height="12" rx="4"/><path d="M6 12h4M8 10v4M15 11h.01M18 13h.01"/>`),
  settings: svg(`<circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1"/>`),
  fullscreen: svg(`<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>`),
  restart: svg(`<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>`),
  home: svg(`<path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/>`),
  back: svg(`<path d="M15 18l-6-6 6-6"/><path d="M9 12h10"/>`),
  warn: svg(`<path d="M12 3l10 18H2L12 3z"/><path d="M12 9v5M12 17h.01"/>`, 38),
  trophy: svg(`<path d="M7 4h10v6a5 5 0 0 1-10 0V4z"/><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 15v4M8 20h8"/>`, 40),
  skull: svg(`<circle cx="12" cy="10" r="7"/><path d="M9 17v3h6v-3M9 11h.01M15 11h.01M12 14v1"/>`, 40),
  aim: svg(`<circle cx="12" cy="12" r="7"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>`),
  sound: svg(`<path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>`),
  mute: svg(`<path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M22 9l-6 6M16 9l6 6"/>`),
  shake: svg(`<path d="M4 12l2-5 3 10 3-10 3 10 3-10 2 5"/>`),
  hud: svg(`<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h4M7 12h10M7 16h6"/>`),
  fx: svg(`<path d="M13 2L4 14h7l-1 8 10-13h-7z"/>`),
  hp: svg(`<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>`, 14),
  armor: svg(`<path d="M12 2l9 4v6l-9 10-9-10V6z"/>`, 14),
  stage: svg(`<path d="M4 20V6l8-3 8 3v14M9 20v-5h6v5"/>`, 14),
  video: svg(`<rect x="2" y="5" width="15" height="14" rx="2"/><path d="M17 10l5-3v10l-5-3z"/><polygon points="8,9 13,12 8,15" fill="currentColor" stroke="none"/>`, 22),
  check: svg(`<path d="M20 6L9 17l-5-5"/>`, 18),
};

const embers = Array.from({ length: 10 }, (_, i) =>
  `<i class="ember" style="--x:${(i * 11 + 7) % 94}%;--d:${(i * 0.7) % 4}s;--t:${3.4 + (i % 4) * 0.9}s;--s:${4 + (i % 3) * 2}px"></i>`,
).join("");

function renderButton(a: MenuAction): string {
  const cls = ["gbtn", a.variant ? "gbtn-" + a.variant : "gbtn-secondary"].join(" ");
  const icon = a.icon ? `<span class="gbtn-ico">${a.icon}</span>` : "";
  if (a.variant === "revive") {
    const secs = Math.max(0, Math.ceil(a.countdown ?? 5));
    const pct = Math.max(0, Math.min(100, ((a.countdown ?? 5) / 5) * 100));
    return `<button id="${a.id}" class="${cls}" type="button" ${secs <= 0 ? "disabled" : ""} aria-label="Watch video ad to revive (${secs}s left)">
      <span class="revive-main">${icon}<b>${a.label}</b><span id="revive-timer" class="revive-timer">${secs}s</span></span>
      <span class="revive-sub">WATCH VIDEO AD · +100 HP</span>
      <span class="revive-track" aria-hidden="true"><i id="revive-bar" class="revive-bar" style="width:${pct}%"></i></span>
    </button>`;
  }
  if (a.variant === "setting" && a.state) {
    const control = a.state.meter !== undefined
      ? `<span class="gmeter">${[60, 80, 100].map(step => `<b class="${a.state!.meter! >= step ? "lit" : ""}"></b>`).join("")}<em>${a.state.text}</em></span>`
      : `<span class="gswitch ${a.state.on ? "on" : ""}"><em>${a.state.text}</em><i></i></span>`;
    return `<button id="${a.id}" class="${cls}" type="button"><span class="gbtn-left">${icon}<b>${a.label}</b></span>${control}</button>`;
  }
  return `<button id="${a.id}" class="${cls}" type="button">${icon}<b>${a.label}</b></button>`;
}

export function renderMenu(opts: {
  g: Model;
  page: MenuPage;
  best: number;
  touch: boolean;
  controls: string[][];
  actions: MenuAction[];
  reviveNote?: string;
}): string {
  const { g, page, best, controls, actions, reviveNote } = opts;
  const ready = g.status === "ready";
  const paused = g.status === "paused";
  const won = g.status === "won";

  // Title Screen (full-bleed arcade stage, logo + hero boss crest + massive PLAY button)
  if (ready && page === "main") {
    const playAction = actions.find((a) => a.id === "start");
    const secondary = actions.filter((a) => a.id !== "start");
    return `<section class="game-title" role="dialog" aria-label="Final Boss fight title screen">
      <div class="title-bg" aria-hidden="true">
        <div class="title-grid"></div>
        <div class="title-glow"></div>
        <div class="title-embers">${embers}</div>
        <div class="hazard-trim top"></div>
        <div class="hazard-trim bottom"></div>
      </div>
      <div class="title-stage">
        <div class="title-left">
          <img class="title-emblem" src="assets/foundry/emblem.webp" width="160" height="189" alt="" />
          <h1 class="title-wordmark">FINAL BOSS<br><span>FIGHT</span></h1>
          <nav class="title-nav" aria-label="Main menu">
            ${playAction ? `<button id="${playAction.id}" class="gbtn gbtn-play" type="button">${icons.play}<b>PLAY</b></button>` : ""}
            <div class="title-sub">
              ${secondary.map((a) => `<button id="${a.id}" class="gbtn gbtn-dock" type="button">${a.icon ? `<span class="gbtn-ico">${a.icon}</span>` : ""}<b>${a.label}</b></button>`).join("")}
            </div>
          </nav>
        </div>
      </div>
    </section>`;
  }

  // Modal Shell for Pause / Win / Game Over / Settings / Controls / Confirm
  const modeClass =
    page === "exit" || page === "restart"
      ? "modal-warn"
      : won && page === "main"
        ? "modal-won"
        : !ready && !paused && page === "main"
          ? "modal-lost"
          : "modal-steel";

  let capTitle = "PAUSED";
  let capIcon = "";
  let body = "";
  let navClass = "modal-nav";

  if (page === "main" && paused) {
    capTitle = "PAUSED";
    const resume = actions.find((a) => a.id === "resume");
    const grid = actions.filter((a) => ["facility", "controls", "settings", "restart"].includes(a.id));
    const quit = actions.find((a) => a.id === "home");
    body = `
      <div class="status-strip">
        <div class="stat-pill"><span>${icons.stage}</span><b>0${g.mission}/06</b></div>
        <div class="stat-pill hp"><span>${icons.hp}</span><b>${Math.ceil(g.hp)}</b></div>
        <div class="stat-pill armor"><span>${icons.armor}</span><b>${g.armor}</b></div>
        <div class="stat-obj">${g.objective}</div>
      </div>
      <nav class="pause-nav" aria-label="Pause menu">
        ${resume ? renderButton(resume) : ""}
        <div class="pause-grid">${grid.map(renderButton).join("")}</div>
        ${quit ? renderButton(quit) : ""}
      </nav>`;
  } else if (page === "main" && !ready && !paused) {
    capTitle = won ? "VICTORY" : "GAME OVER";
    capIcon = `<div class="end-crest ${won ? "won" : "lost"}">${won ? icons.trophy : icons.skull}</div>`;
    const subTag = won ? "CORE OFFLINE" : "SUIT OFFLINE";
    body = `
      <div class="end-tag ${won ? "won" : "lost"}">${subTag}</div>
      <div class="stats-grid">
        <div class="stat-tile"><small>STAGE</small><b>0${g.mission}/06</b></div>
        <div class="stat-tile"><small>TARGETS</small><b>${g.cellsDestroyed}</b></div>
        <div class="stat-tile hi"><small>BEST</small><b>${best}</b></div>
        <div class="stat-tile"><small>CACHES</small><b>${g.caches}</b></div>
      </div>
      ${reviveNote ? `<p class="revive-note">${reviveNote}</p>` : ""}
      <nav class="end-nav" aria-label="End screen menu">
        ${actions.map(renderButton).join("")}
      </nav>`;
  } else if (page === "settings") {
    capTitle = "SETTINGS";
    const toggles = actions.filter((a) => a.id !== "back");
    const back = actions.find((a) => a.id === "back");
    body = `
      <nav class="settings-nav" aria-label="Settings">
        <div class="settings-list">${toggles.map(renderButton).join("")}</div>
        ${back ? `<div class="modal-foot">${renderButton(back)}</div>` : ""}
      </nav>`;
  } else if (page === "controls") {
    capTitle = "CONTROLS";
    const back = actions.find((a) => a.id === "back");
    const toggles = actions.filter((a) => a.id !== "back");
    const diagram = opts.touch
      ? `<div class="mobile-diagram" aria-hidden="true">
          <div class="md-stick md-move"><i></i><b>MOVE</b></div>
          <div class="md-arc">
            <span class="md-act md-r">↻<small>RELOAD</small></span>
            <span class="md-act md-u">↑<small>USE</small></span>
          </div>
          <div class="md-stick md-fire"><i></i><b>FIRE / AIM</b></div>
        </div>`
      : "";
    body = `
      ${diagram}
      <div class="controls-grid">
        ${controls.map(([key, action]) => `<div class="ctrl-card"><kbd>${key}</kbd><b>${action}</b></div>`).join("")}
      </div>
      ${toggles.length ? `<div class="mobile-ctrl-toggles">${toggles.map(renderButton).join("")}</div>` : ""}
      <nav class="${navClass}" aria-label="Controls menu">
        ${back ? `<div class="modal-foot">${renderButton(back)}</div>` : ""}
      </nav>`;
  } else {
    capTitle = page === "exit" ? "QUIT TO TITLE?" : "RESTART MISSION?";
    capIcon = `<div class="end-crest warn">${icons.warn}</div>`;
    body = `
      <p class="warn-copy">Unsaved mission progress will be lost.</p>
      <nav class="confirm-nav" aria-label="Confirm action">
        ${actions.map(renderButton).join("")}
      </nav>`;
  }

  return `<section class="game-modal-wrap ${ready ? "over-title" : "over-live"} ${modeClass}" role="dialog" aria-label="${capTitle}">
    ${ready ? `<div class="title-bg" aria-hidden="true"><div class="title-grid"></div><div class="title-glow"></div><div class="title-embers">${embers}</div><div class="hazard-trim top"></div><div class="hazard-trim bottom"></div></div>` : ""}
    <div class="game-modal">
      <div class="modal-cap">
        <div class="hazard-strip"></div>
        <h2>${capTitle}</h2>
      </div>
      <div class="modal-body">
        ${capIcon}
        ${body}
      </div>
      <span class="rivet tl" aria-hidden="true"></span>
      <span class="rivet tr" aria-hidden="true"></span>
      <span class="rivet bl" aria-hidden="true"></span>
      <span class="rivet br" aria-hidden="true"></span>
    </div>
  </section>`;
}
