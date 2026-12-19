// Original mono PCM rendered once at load. All times are in seconds.
export const sampleRate = 32000;
const tau = 2 * Math.PI;
export function synthesize(kind: string, duration: number, peak: number) {
  const out = new Float32Array(Math.ceil(sampleRate * duration));
  let seed = 74333 + duration * 1000;
  const noise = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2147483648 - 1;
  function layer(start: number, length: number, fn: (t: number) => number) {
    const first = Math.round(start * sampleRate);
    const count = Math.min(out.length - first, Math.round(length * sampleRate));
    for (let i = 0; i < count; i++)
      out[first + i] +=
        fn(i / sampleRate) * Math.min(1, i / 10, (count - i - 1) / 160);
  }
  // A band-limited noise burst, with independent low and high cutoffs.
  function burst(
    start: number,
    level: number,
    decay: number,
    low: number,
    high: number,
  ) {
    let a = 0,
      b = 0;
    const fast = 1 - Math.exp((-tau * high) / sampleRate),
      slow = 1 - Math.exp((-tau * low) / sampleRate);
    layer(start, decay * 6, (t) => {
      const n = noise();
      a += fast * (n - a);
      b += slow * (n - b);
      return (a - b) * level * Math.exp(-t / decay);
    });
  }
  function pitch(
    start: number,
    level: number,
    from: number,
    to: number,
    fall: number,
    decay: number,
  ) {
    layer(
      start,
      decay * 6,
      (t) =>
        level *
        Math.exp(-t / decay) *
        Math.sin(
          tau * (to * t + (from - to) * fall * (1 - Math.exp(-t / fall))),
        ),
    );
  }
  // A rough glottal pulse excites three vocal resonances. Jitter and a
  // half-frequency undertone keep the throat from sounding like a synth note.
  function voice(start: number, length: number, from: number, to: number,
    formants: number[], breath: number, tremor: number) {
    const filters = formants.map((hz,i) => {
      const r = Math.exp(-Math.PI * (105 + 75*i) / sampleRate);
      return { a: 2*r*Math.cos(tau*hz/sampleRate), b:r*r,
        gain:(1-r)/(1+i*.5), prev:0, older:0 };
    });
    let phase=0, jitter=0;
    layer(start,length,t=>{
      const f=t/length;
      jitter=.985*jitter+.015*noise();
      const fundamental=from+(to-from)*f+from*.16*Math.sin(Math.PI*f);
      phase+=fundamental*(1+.055*Math.sin(tau*13*t)+jitter*.7)/sampleRate;
      const pulse=Math.exp(-13*(phase%1))*(Math.floor(phase)%2 ? .48 : 1);
      const src=(pulse-.058)*(1+.65*noise())+breath*noise();
      let value=0;
      for(const filter of filters){
        const y=src+filter.a*filter.prev-filter.b*filter.older;
        filter.older=filter.prev;
        filter.prev=y;
        value+=filter.gain*y;
      }
      const envelope=Math.min(1,f*14,(1-f)*4)*(.78+.22*Math.sin(tau*t*tremor));
      return envelope*(Math.tanh(4*value)+.16*Math.sin(Math.PI*phase));
    });
  }
  function bubbles(start:number, count:number, length:number) {
    for(let i=0;i<count;i++) {
      const at=start+length*(i+.3*noise()+.3)/count;
      const hz=340+210*noise();
      pitch(at,.44,hz,hz*2.2,.018,.022);
      burst(at,.62,.023,220,1800);
    }
  }
  function fall(at:number, mass:number) {
    pitch(at,.86,160/mass,53/mass,.028,.115*mass);
    burst(at,2.6,.105*mass,42,480/mass);
    burst(at+.018,.68,.054,500,3800);
  }
  if (kind === "zombieWindup") {
    voice(0,.37,94,154,[525,1250,2450],.10,28);
    burst(.06,.38,.14,950,5600);
  } else if (kind === "zombieStrike") {
    // Three claws sweep past in quick succession.
    for (const at of [0,.033,.068]) burst(at,.86,.055,1200,7800);
    voice(.008,.22,153,62,[670,1420,2180],.16,35);
  } else if (kind === "zombieDeath") {
    voice(0,.74,163,47,[470,885,1810],.14,21);
    burst(.32,.55,.19,690,3600);
    fall(.75,1);
  } else if (kind === "bruteWindup") {
    voice(0,.59,51,95,[245,560,1170],.065,19);
    voice(.065,.49,68,49,[375,720,1320],.04,27);
  } else if (kind === "bruteStrike") {
    fall(0,1.55);
    pitch(.012,1.2,111,37,.044,.26);
    for(const at of [.04,.091,.19,.275]) burst(at,.68,.036,310,2900);
  } else if (kind === "bruteDeath") {
    voice(0,.87,84,32,[265,530,1120],.085,17);
    fall(.42,.84);
    fall(.75,1.68);
    burst(.83,1.6,.23,85,780);
  } else if (kind === "crawlerWindup") {
    burst(0,.78,.095,680,4850);
    voice(.055,.32,181,302,[990,1930,3180],.19,44);
  } else if (kind === "crawlerStrike") {
    for (const at of [0,.059]) {
      burst(at,1.14,.022,730,8900);
      pitch(at,.47,680,154,.008,.037);
    }
    voice(.04,.16,255,119,[820,1770,2660],.15,38);
  } else if (kind === "crawlerDeath") {
    voice(0,.46,316,78,[950,1710,3240],.21,41);
    burst(.24,.81,.16,540,4100);
    fall(.60,.62);
    burst(.77,.32,.1,910,5200);
  } else if (kind === "hunterWindup") {
    pitch(0,.34,315,1200,.22,.27);
    for(const t of [0,.21,.42]) pitch(t,.27,1310,990,.01,.027);
  } else if (kind === "hunterStrike") {
    burst(0,1.7,.027,600,7800);
    pitch(0,1,650,93,.024,.052);
    pitch(.04,.32,1800,430,.02,.04);
  } else if (kind === "hunterDeath") {
    pitch(0,.68,1400,60,.17,.21);
    for(const t of [.03,.13,.28,.56,.75]) burst(t,1,.05,770,8500);
    fall(.75,1.24);
    pitch(.76,.34,861,753,.025,.14);
  } else if (kind === "cinderWindup") {
    // Pressurized plasma-cutter spool-up whine + steam hiss
    pitch(0, 0.72, 190, 920, 0.14, 0.34);
    burst(0.18, 0.56, 0.18, 1800, 7200);
  } else if (kind === "cinderStrike") {
    // Roaring cyan-plasma arc crack + heavy thermal jet punch
    burst(0, 1.55, 0.24, 950, 8400);
    pitch(0, 1.1, 480, 72, 0.03, 0.19);
    fall(0.05, 0.92);
  } else if (kind === "cinderDeath") {
    // Twin slag-tank pressure rupture + sizzle sparks
    voice(0, 0.65, 130, 42, [340, 760, 1520], 0.11, 18);
    fall(0.06, 1.72);
    burst(0.08, 1.48, 0.32, 420, 6800);
    for (const at of [0.35, 0.54, 0.78]) burst(at, 0.65, 0.09, 1400, 8600);
  } else if (kind === "cinderShield") {
    // Crisp metallic riot-shield ricochet clang + spark ping
    pitch(0, 0.92, 2150, 860, 0.025, 0.07);
    pitch(0.008, 0.58, 1340, 1180, 0.04, 0.09);
    burst(0, 1.25, 0.026, 2200, 9200);
  } else if (kind === "cinderCrit") {
    // Pressurized slag-tank puncture crunch + rising steam hiss
    pitch(0, 1.15, 340, 78, 0.022, 0.095);
    burst(0, 1.55, 0.065, 900, 8600);
    pitch(0.03, 0.52, 620, 1280, 0.06, 0.07);
  } else if (kind === "doorOpen") {
    // Pneumatic seal hiss + ascending hydraulic rolling shutter + top latch clunk
    burst(0, 1.1, 0.055, 1400, 7800);
    layer(0.04, 0.56, (t) => {
      const f = t / 0.56;
      const hz = 76 + f * 58 + 7 * Math.sin(tau * 18 * t);
      return 0.42 * Math.sin(f * Math.PI) * (Math.sin(tau * hz * t) * 0.65 + noise() * 0.32);
    });
    burst(0.07, 0.72, 0.16, 120, 820);
    pitch(0.56, 0.85, 290, 96, 0.015, 0.055);
    burst(0.56, 0.9, 0.03, 620, 4200);
  } else if (kind === "doorClose") {
    // Descending rolling steel shutter rumble + heavy floor slam + bolt lock
    layer(0, 0.58, (t) => {
      const f = t / 0.58;
      const hz = 128 - f * 62 + 8 * Math.sin(tau * 16 * t);
      return 0.44 * Math.sin(f * Math.PI) * (Math.sin(tau * hz * t) * 0.68 + noise() * 0.34);
    });
    burst(0.02, 0.75, 0.17, 110, 740);
    fall(0.54, 1.25);
    pitch(0.59, 0.55, 520, 210, 0.012, 0.038);
  } else if (kind === "doorLocked") {
    // Industrial deadbolt denied double-buzz + rattle click
    for (const at of [0, 0.18]) {
      layer(at, 0.13, (t) => {
        const s = Math.sin(tau * 175 * t) + 0.55 * Math.sin(tau * 262 * t);
        return 0.38 * Math.tanh(2.4 * s);
      });
      burst(at, 0.65, 0.022, 950, 5200);
    }
  } else if (kind === "doorUnlock") {
    // Heavy relay slam + rising dual-tone security chime + vent hiss
    fall(0, 0.9);
    pitch(0.08, 0.6, 392, 396, 0.08, 0.14);
    pitch(0.22, 0.65, 523, 528, 0.08, 0.15);
    pitch(0.36, 0.78, 784, 792, 0.1, 0.19);
    burst(0.1, 0.85, 0.09, 1500, 8200);
  } else if (kind === "hurt") {
    // Metallic armor crunch + low body thud + brief suit warning chirp
    fall(0, 1.15);
    burst(0, 1.4, 0.045, 480, 4400);
    pitch(0.05, 0.48, 880, 520, 0.04, 0.065);
  } else if (kind === "loaded") {
    // Magazine eject click -> slide rack -> chamber lock clack
    burst(0, 0.9, 0.014, 1800, 8800);
    pitch(0, 0.45, 920, 410, 0.01, 0.024);
    burst(0.11, 1.05, 0.024, 900, 6200);
    pitch(0.11, 0.55, 560, 290, 0.015, 0.032);
    burst(0.22, 1.2, 0.016, 1600, 9200);
    pitch(0.22, 0.65, 1280, 520, 0.01, 0.028);
  } else if (kind === "use") {
    // Tactile industrial console keypress + telemetry confirm chirp
    burst(0, 0.75, 0.012, 1200, 5400);
    pitch(0.03, 0.62, 660, 665, 0.04, 0.08);
    pitch(0.11, 0.72, 990, 995, 0.05, 0.11);
  } else if (kind === "pickup") {
    // Metallic latch grab + bright uplifting supply chime
    burst(0, 0.75, 0.018, 1600, 7600);
    pitch(0.01, 0.62, 587, 592, 0.05, 0.09);
    pitch(0.09, 0.72, 880, 892, 0.06, 0.12);
  } else if (kind === "medkit") {
    // Medical case latch pop + bio-spray hiss + warm rising heal triad
    burst(0, 0.9, 0.02, 1800, 8400);
    burst(0.04, 0.75, 0.09, 2200, 9600);
    pitch(0.06, 0.55, 523, 528, 0.05, 0.11);
    pitch(0.15, 0.6, 659, 665, 0.06, 0.13);
    pitch(0.24, 0.72, 1046, 1054, 0.08, 0.18);
  } else if (kind === "spark") {
    // Crisp steel wall ricochet zip + brief crackle
    pitch(0, 0.85, 2900, 940, 0.022, 0.045);
    burst(0, 1.15, 0.018, 2800, 10800);
  } else if (kind === "cacheOpen") {
    // Blue supply cache latch pop + pressurized hiss + reward triad
    burst(0, 1.2, 0.03, 950, 6800);
    burst(0.05, 0.85, 0.09, 1800, 8600);
    pitch(0.08, 0.6, 523, 528, 0.06, 0.12);
    pitch(0.17, 0.62, 659, 665, 0.06, 0.13);
    pitch(0.26, 0.7, 784, 792, 0.08, 0.16);
  } else if (kind === "crucibleWindup") {
    // Terrifying low turbine spool-up + molten sub-bass groan
    voice(0, 0.8, 46, 84, [180, 420, 980], 0.09, 15);
    pitch(0.05, 0.78, 92, 320, 0.42, 0.35);
    burst(0.12, 0.85, 0.24, 340, 3200);
  } else if (kind === "crucibleLaser") {
    // Apocalyptic twin-reactor beam roar + crackling plasma discharge
    burst(0, 2.0, 0.08, 320, 10400);
    layer(0, 0.8, (t) => {
      const f = t / 0.8;
      const env = Math.min(1, f * 16, (1 - f) * 2.5);
      return env * (0.55 * Math.sin(tau * (110 + 18 * Math.sin(tau * 22 * t)) * t) + 0.38 * Math.sin(tau * 220 * t) + 0.32 * noise());
    });
    pitch(0, 0.9, 1480, 190, 0.16, 0.34);
  } else if (kind === "crucibleDeath") {
    // Cascading multi-stage reactor collapse & colossal explosion
    for (const [at, mass] of [[0, 1.3], [0.28, 1.5], [0.62, 1.9], [1.02, 2.1]]) {
      fall(at, mass);
      burst(at, 2.4, 0.18 * mass, 40, 1800);
    }
    voice(0, 1.2, 110, 26, [240, 510, 1040], 0.18, 14);
    pitch(0.6, 0.75, 420, 48, 0.4, 0.65);
  } else if (kind === "powerOut") {
    // Giant foundry breaker trip clang + dying turbine spool-down
    fall(0, 1.5);
    burst(0, 1.6, 0.05, 800, 7400);
    layer(0.05, 1.15, (t) => {
      const f = t / 1.15;
      const hz = 220 * Math.pow(0.18, f);
      return 0.48 * (1 - f * 0.85) * (Math.sin(tau * hz * t) + 0.25 * noise());
    });
  } else if (kind === "victory") {
    // Heroic rising synth-brass fanfare chord (C4 -> E4 -> G4 -> C5)
    for (const [at, hz] of [[0, 261.6], [0.16, 329.6], [0.32, 392.0], [0.48, 523.3]]) {
      layer(at, 0.92, (t) => {
        const env = Math.min(1, t * 22) * Math.exp(-t / 0.42);
        return env * (0.42 * Math.sin(tau * hz * t) + 0.22 * Math.sin(tau * hz * 2 * t) + 0.1 * Math.sin(tau * hz * 3 * t));
      });
    }
  } else if (kind === "defeat") {
    // Dark descending suit-offline power-down
    for (const [at, hz] of [[0, 246.9], [0.22, 196.0], [0.46, 146.8]]) {
      layer(at, 0.72, (t) => {
        const env = Math.min(1, t * 18) * Math.exp(-t / 0.34);
        return env * (0.46 * Math.sin(tau * hz * t) + 0.18 * Math.sin(tau * hz * 0.5 * t));
      });
    }
    pitch(0.1, 0.65, 320, 44, 0.5, 0.52);
  } else if (kind === "uiClick") {
    // Crisp armored tactile switch click
    burst(0, 0.85, 0.01, 1800, 7400);
    pitch(0, 0.65, 760, 280, 0.008, 0.02);
  } else if (kind === "weaponSwitch") {
    // Quick metallic holster draw + bolt clack
    burst(0, 0.9, 0.014, 1400, 8200);
    pitch(0.01, 0.55, 620, 240, 0.012, 0.032);
    burst(0.07, 0.75, 0.012, 2000, 9200);
  } else if (kind === "leakerWindup") {
    bubbles(0,9,.64);
    voice(.09,.65,72,108,[380,790,1600],.23,14);
    layer(.19,.6,t=>noise()*t*.55);
  } else if (kind === "leakerStrike") {
    burst(0,1.9,.21,1450,9700);
    burst(.015,1.4,.17,130,1350);
    bubbles(.04,16,.48);
  } else if (kind === "leakerDeath") {
    burst(0,1.35,.38,1800,8500);
    pitch(.01,.38,1540,175,.22,.27);
    bubbles(.09,20,.92);
    fall(.75,.91);
    pitch(.81,.26,1100,980,.018,.125);
  } else if (kind === "blastImpact") {
    // Layered concussive blast: supersonic snap, deep sub-bass punch, roaring plasma fireball,
    // foundry chamber shockwave echo, and metallic shrapnel crackle.
    burst(0, 2.2, 0.024, 850, 11500);
    pitch(0.004, 1.55, 142, 26, 0.02, 0.38);
    pitch(0.11, 0.68, 92, 29, 0.09, 0.42);
    burst(0.008, 4.6, 0.44, 42, 420);
    burst(0.014, 2.1, 0.28, 220, 2600);
    burst(0.18, 3.2, 0.48, 32, 190);
    burst(0.26, 1.25, 0.26, 140, 880);
    for (let i = 0; i < 18; i++) {
      const at = 0.04 + Math.abs(noise()) * 0.88;
      burst(at, 0.42, 0.011, 1600, 10800);
      pitch(at, 0.11, 1700 + 1100 * noise(), 680 + 420 * noise(), 0.012, 0.028);
    }
  } else if (kind === "detonate" || kind === "break") {
    const big = kind === "detonate";
    burst(0, 1.8, 0.032, 500, 10800);
    pitch(0.008, 1.25, 182, big ? 43 : 79, 0.034, big ? 0.29 : 0.115);
    burst(0.006, 5, big ? 0.34 : 0.108, 32, 290);
    burst(0.021, 1.55, big ? 0.21 : 0.09, 190, 2050);
    if (big) {
      burst(0.16, 3.4, 0.34, 35, 160);
      burst(0.28, 1.4, 0.2, 110, 690);
      pitch(0.13, 0.38, 88, 36, 0.12, 0.35);
    }
    for (let i = 0; i < (big ? 27 : 12); i++) {
      const at = 0.045 + Math.abs(noise()) * (big ? 0.84 : 0.27);
      burst(at, 0.36, 0.009, 1800, 11000);
      pitch(at, 0.09, 1900 + 900 * noise(), 820 + 470 * noise(), 0.014, 0.026);
    }
  } else if (kind === "missile") {
    pitch(0, 0.8, 115, 780, 0.26, 0.19);
    burst(0, 1.8, 0.19, 260, 4600);
    burst(0.08, 0.8, 0.24, 1100, 8100);
  } else if (kind === "blastShot") {
    burst(0,1.6,.056,210,7800);
    pitch(0,1.3,360,47,.018,.16);
    pitch(.02,.46,1250,180,.08,.105);
    burst(.23,.74,.032,1100,5600);
  } else if (kind === "cannon") {
    burst(0, 1.6, 0.025, 470, 8300);
    pitch(0, 1.4, 255, 60, 0.016, 0.058);
    burst(0.012, 0.6, 0.05, 70, 840);
  } else if (kind === "rail") {
    const base = 285,
      life = 0.124;
    burst(0, 0.68, 0.025, 1150, 9300);
    pitch(0, 0.66, 340, base * 0.36, 0.018, life * 0.8);
    layer(0, life * 5, (t) => {
      const phase = tau * base * (t + 0.19 * (1 - Math.exp(-t / 0.048)));
      const mod = Math.sin(tau * 79 * t);
      return (
        Math.exp(-t / life) *
        (0.82 + 0.18 * mod) *
        (0.46 * Math.sin(phase + 0.75 * mod) +
          0.2 * Math.sin(2.013 * phase) +
          0.11 * Math.sin(3 * phase + 0.8 * mod))
      );
    });
    pitch(0.012, 0.19, 2220, base * 1.3, 0.086, life);
  } else {
    const heavy = kind === "scatter";
    const decay = heavy ? 0.112 : 0.055;
    burst(0, 1.6, 0.013, 1100, 11900);
    burst(0.002, 2.1, decay, 120, heavy ? 1250 : 2300);
    pitch(
      0.001,
      1.05,
      305,
      heavy ? 64 : 98,
      0.012,
      decay,
    );
    if (!heavy) pitch(0, 0.24, 1640, 492, 0.021, 0.045);
    if (heavy) burst(0.025, 2.25, 0.13, 45, 470);
    // Bolt return and pump action.
    for (const at of heavy ? [0.23, 0.322] : [0.056]) {
      burst(at, 0.53, 0.013, 900, 7600);
      pitch(at, 0.14, 1470, 682, 0.007, 0.02);
    }
  }
  // Short, irregular early reflections give the shots an indoor tail.
  for (const [delay, gain] of [
    [0.083, 0.12],
    [0.051, 0.16],
    [0.029, 0.19],
  ]) {
    const offset = Math.round(delay * sampleRate);
    for (let i = out.length - 1; i >= offset; i--)
      out[i] += out[i - offset] * gain;
  }
  let max = 0.001;
  for (let i = 0; i < out.length; i++) {
    out[i] = Math.tanh(out[i] * 1.13) * Math.min(1, (out.length - i - 1) / 640);
    max = Math.max(max, Math.abs(out[i]));
  }
  return out.map((v) => (v * peak) / max);
}
export const bank = new Map<string, Float32Array>();
for (const [key, [duration, peak]] of Object.entries({
  zombieWindup: [0.4, 0.32],
  zombieStrike: [0.34, 0.38],
  zombieDeath: [1.25, 0.37],
  bruteWindup: [0.60, 0.42],
  bruteStrike: [0.96, 0.53],
  bruteDeath: [1.66, 0.48],
  crawlerWindup: [0.40, 0.27],
  crawlerStrike: [0.32, 0.33],
  crawlerDeath: [1.12, 0.31],
  hunterWindup: [0.66, 0.25],
  hunterStrike: [0.30, 0.29],
  hunterDeath: [1.38, 0.38],
  cinderWindup: [0.68, 0.30],
  cinderStrike: [0.76, 0.44],
  cinderDeath: [1.52, 0.46],
  cinderShield: [0.28, 0.36],
  cinderCrit: [0.38, 0.42],
  doorOpen: [0.72, 0.34],
  doorClose: [0.78, 0.38],
  doorLocked: [0.42, 0.30],
  doorUnlock: [0.84, 0.36],
  hurt: [0.32, 0.42],
  loaded: [0.36, 0.32],
  use: [0.34, 0.28],
  pickup: [0.30, 0.30],
  medkit: [0.56, 0.34],
  spark: [0.18, 0.28],
  cacheOpen: [0.58, 0.36],
  crucibleWindup: [0.85, 0.46],
  crucibleLaser: [0.92, 0.52],
  crucibleDeath: [2.20, 0.56],
  powerOut: [1.30, 0.46],
  victory: [1.50, 0.38],
  defeat: [1.35, 0.38],
  uiClick: [0.09, 0.22],
  weaponSwitch: [0.17, 0.26],
  leakerWindup: [0.80, 0.29],
  leakerStrike: [0.82, 0.37],
  leakerDeath: [1.43, 0.36],
  blastShot: [0.63, 0.41],
  blastImpact: [1.28, 0.57],
  fire: [0.32, 0.35],

  scatter: [0.68, 0.47],
  missile: [0.76, 0.36],
  cannon: [0.27, 0.29],
  rail: [0.66, 0.39],
  break: [0.58, 0.34],
  detonate: [1.85, 0.56],
}))
  bank.set(key, synthesize(key, duration, peak));
