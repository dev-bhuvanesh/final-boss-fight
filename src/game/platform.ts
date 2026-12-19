import { bank, sampleRate } from "./soundBank.ts";
type SDK = {
  init(): Promise<void>;
  gameLoadingFinished(): void;
  gameplayStart(): void;
  gameplayStop(): void;
  commercialBreak?(fn?: () => void): Promise<void>;
  rewardedBreak?(fn?: () => void): Promise<boolean>;
  happyTime?(intensity?: number): void;
  movePill?(topPercent: number, topPx: number): void;
};
const getSdk = () => (window as Window & { PokiSDK?: SDK }).PokiSDK;
let playing = false;
let initialized = false;
let adActive = false;
export function loaded() {
  if (initialized) return;
  initialized = true;
  const sdk = getSdk();
  if (!sdk) return;
  sdk
    .init()
    .then(() => sdk.gameLoadingFinished())
    .catch(() => {
      try {
        sdk.gameLoadingFinished();
      } catch { }
    });
}
export function playingNow(value: boolean) {
  if (value === playing) return;
  playing = value;
  const sdk = getSdk();
  try {
    if (value) sdk?.gameplayStart();
    else sdk?.gameplayStop();
  } catch { }
}
export function happyTime(intensity = 1) {
  try {
    getSdk()?.happyTime?.(intensity);
  } catch { }
}
export function positionPill(topPercent: number, topPx = 0) {
  try {
    getSdk()?.movePill?.(topPercent, topPx);
  } catch { }
}
export async function commercialBreak(onPause: () => void, onResume: () => void) {
  if (adActive) return;
  const sdk = getSdk();
  if (!sdk?.commercialBreak) {
    onResume();
    return;
  }
  adActive = true;
  playingNow(false);
  let didPause = false;
  const pauseOnce = () => {
    if (didPause) return;
    didPause = true;
    onPause();
  };
  pauseOnce();
  try {
    await sdk.commercialBreak(pauseOnce);
  } catch {
  } finally {
    adActive = false;
    onResume();
  }
}
export async function rewardedBreak(onPause: () => void, onResume: () => void) {
  if (adActive) return false;
  const sdk = getSdk();
  if (!sdk?.rewardedBreak) return false;
  adActive = true;
  playingNow(false);
  let didPause = false;
  const pauseOnce = () => {
    if (didPause) return;
    didPause = true;
    onPause();
  };
  pauseOnce();
  try {
    return await sdk.rewardedBreak(pauseOnce);
  } catch {
    return false;
  } finally {
    adActive = false;
    onResume();
  }
}
export function resumeAudio() {
  if (ctx && ctx.state !== "running") void ctx.resume();
}
export function save(key: string, value: string) {
  try {
    localStorage.setItem("foundry-" + key, value);
  } catch { }
}
export function read(key: string) {
  try {
    return localStorage.getItem("foundry-" + key);
  } catch {
    return null;
  }
}
let ctx: AudioContext | undefined;
const samples = new Map<string, AudioBuffer>();
const nextPlay = new Map<string, number>();
let effects: DynamicsCompressorNode;
export function audio(on: boolean) {
  if (!on) {
    void ctx?.suspend();
    return;
  }
  if (!ctx) {
    ctx = new AudioContext();
    effects = ctx.createDynamicsCompressor();
    effects.threshold.value = -9;
    effects.ratio.value = 12;
    effects.knee.value = 5;
    effects.attack.value = 0.002;
    effects.release.value = 0.14;
    effects.connect(ctx.destination);
    for (const [name, pcm] of bank) {
      const buffer = ctx.createBuffer(1, pcm.length, sampleRate);
      buffer.getChannelData(0).set(pcm);
      samples.set(name, buffer);
    }
  }
  void ctx.resume();
}
let last = -1;
let noise: AudioBuffer | undefined;
// A short filtered noise attack gives each shot a transient above the bass pulse.
function report(ac: AudioContext, kind: string, t: number) {
  const spec: Record<string, number[]> = {
    door: [1200, 0.38, 0.14],
    slam: [300, 0.15, 0.29],
    loaded: [6200, 0.05, 0.07],
  };
  if (!spec[kind]) return;
  const [hz, length, volume] = spec[kind];
  if (!noise) {
    noise = ac.createBuffer(1, Math.ceil(ac.sampleRate * 0.4), ac.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const shot = ac.createBufferSource(),
    filter = ac.createBiquadFilter(),
    gain = ac.createGain();
  shot.buffer = noise;
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(hz, t);
  filter.frequency.exponentialRampToValueAtTime(hz * 0.22, t + length);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  shot.connect(filter).connect(gain).connect(effects);
  shot.start(t);
  shot.stop(t + length);
}
export function sound(kind: string) {
  if (!ctx || ctx.state !== "running") return;
  const buffer = samples.get(kind);
  if (buffer) {
    const now = ctx.currentTime;
    // Coalesce pellets of one shot, never suppress unrelated impacts.
    if (now < (nextPlay.get(kind) ?? 0)) return;
    const gap =
      kind === "doorLocked" ? 1.1 :
        kind === "doorOpen" || kind === "doorClose" ? 0.2 :
          kind === "cinderShield" || kind === "cinderCrit" ? 0.08 :
            kind === "spark" ? 0.06 :
              kind === "pickup" ? 0.07 :
                kind === "hurt" ? 0.12 :
                  kind === "weaponSwitch" ? 0.08 :
                    kind === "uiClick" ? 0.04 :
                      kind === "blastImpact" ? 0.04 :
                        kind === "break" ? 0.042 : 0.015;
    nextPlay.set(kind, now + gap);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = 0.975 + Math.random() * 0.05;
    source.connect(effects);
    source.start(now);
    return;
  }
  const hz: Record<string, number> = {
    slam: 60,
    door: 730,
  };
  if (!hz[kind] || ctx.currentTime - last < 0.018) return;
  const osc = ctx.createOscillator(),
    gain = ctx.createGain();
  const t = (last = ctx.currentTime),
    d = kind === "door" ? 0.32 : 0.11;
  report(ctx, kind, t);
  osc.type = kind === "pickup" ? "sine" : "triangle";
  osc.frequency.setValueAtTime(hz[kind], t);
  osc.frequency.exponentialRampToValueAtTime(hz[kind] * 0.12, t + d);
  gain.gain.setValueAtTime(0.16, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + d);
  osc.connect(gain).connect(effects);
  osc.start(t);
  osc.stop(t + d);
}

// Short, beat-aligned envelopes leave room for weapon and pickup cues.
let beat = -1;
export function score(tick: number, threat: number) {
  if (!ctx || ctx.state !== "running" || tick === 0) return;
  const step = Math.floor(tick / 8);
  if (beat === step) return;
  beat = step;
  const now = ctx.currentTime;
  const note = (pitch: number, volume: number, length: number, fall = 1) => {
    if (!ctx) return;
    const osc = ctx.createOscillator(),
      gain = ctx.createGain();
    osc.type = fall === 1 ? "triangle" : "sine";
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * fall, now + length);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
    osc.connect(gain).connect(effects);
    osc.start(now);
    osc.stop(now + length);
  };
  const root = [55, 55, 65.41, 49][Math.floor(step / 16) % 4];
  if (step % 8 === 0) note(root, 0.075, 1.1);
  if (threat >= 2 && step % 4 === 0) note(142, 0.1, 0.24, 0.26);
  if (threat >= 4 && [0, 3, 6].includes(step % 8)) note(root * 2, 0.045, 0.26);
  if (threat >= 7 && step % 2 === 1) note(root * 6, 0.017, 0.095, 0.74);
}
