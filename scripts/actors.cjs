// Orthographic, articulated 2D sprite sheets. All positions are relative to the feet.
const { createCanvas, loadImage } = require("@napi-rs/canvas"),
  fs = require("node:fs");
const tau = 2 * Math.PI,
  { sin, cos } = Math;
const save = (canvas, path) =>
  fs.writeFileSync(
    "public/assets/" + path + ".webp",
    canvas.toBuffer("image/webp", 94),
  );
const black = "#100f10",

  leather = "#423627",
  skin = "#e9a675",
  pants = "#48535b",
  boot = "#293039",
  bone = "#e6c988";
function tint(hex, amount) {
  return (
    "rgb(" +
    [1, 3, 5]
      .map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * amount))
      .join(",") +
    ")"
  );
}
function painter(c, a) {
  const layers = [];
  const pos = ([f, s, z]) => [
    f * cos(a) - s * sin(a),
    0.51 * (f * sin(a) + s * cos(a)) - z,
  ];
  function ball(p, r, h, col, front = 0, rot = 0) {
    const [x, y] = pos(p);
    layers.push([
      p[0] * sin(a) + p[1] * cos(a) + front,
      () => {
        c.save();
        c.translate(x, y);
        c.rotate(rot);
        c.scale(r, h);
        const g = c.createRadialGradient(
          -0.36,
          -0.53,
          0.04,
          -0.23,
          -0.34,
          1.25,
        );
        g.addColorStop(0, tint(col, 1.53));
        g.addColorStop(0.35, tint(col, 1.03));
        g.addColorStop(0.78, tint(col, 0.54));
        g.addColorStop(1, tint(col, 0.28));
        c.fillStyle = g;
        c.beginPath();
        c.arc(0, 0, 1, 0, tau);
        c.strokeStyle = black;
        c.lineWidth = 1.65 / Math.max(r, h);
        c.stroke();
        c.fill();
        c.restore();
      },
    ]);
  }
  function limb(p, q, r, col, front = 0, end = r * 0.76) {
    const [x, y] = pos(p),
      [xx, yy] = pos(q),
      angle = Math.atan2(yy - y, xx - x);
    layers.push([
      ((p[0] + q[0]) * sin(a) + (p[1] + q[1]) * cos(a)) / 2 + front,
      () => {
        c.save();
        c.translate(x, y);
        c.rotate(angle);
        const len = Math.hypot(xx - x, yy - y);
        const g = c.createLinearGradient(0, -r, 0, r);
        for (const [f, k] of [
          [0, 0.5],
          [0.24, 1.3],
          [0.52, 1],
          [0.76, 0.62],
          [1, 0.3],
        ])
          g.addColorStop(f, tint(col, cos(angle) < 0 ? 1.62 - k : k));
        c.beginPath();
        c.moveTo(0, -r);
        c.lineTo(len, -end);
        c.arc(len, 0, end, -Math.PI / 2, Math.PI / 2);
        c.lineTo(0, r);
        c.arc(0, 0, r, Math.PI / 2, 1.5 * Math.PI);
        c.strokeStyle = black;
        c.lineWidth = 1.6;
        c.stroke();
        c.fillStyle = g;
        c.fill();
        c.restore();
      },
    ]);
  }
  // Bevels and edge lighting stay aligned to the isometric camera.
  function plate(p,w,h,col,front=0,angle=0) {
    const [x,y]=pos(p);
    layers.push([p[0]*sin(a)+p[1]*cos(a)+front,()=>{
      c.save();c.translate(x,y);c.rotate(angle);
      const cut=Math.min(w,h)*.48;
      const polygon=(fill,...points)=>{
        c.beginPath();
        for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
        c.closePath();c.fillStyle=fill;c.fill();
      };
      polygon(col,-w,-h+cut,-w+cut,-h,w-cut,-h,w,-h+cut,w,h-cut,w-cut,h,-w+cut,h,-w,h-cut);
      c.strokeStyle=black;c.lineWidth=1.6;c.stroke();
      polygon(tint(col,1.42),-w+.8,-h+cut,-w+cut,-h+.8,w-cut,-h+.8,w-1,-h+cut,-w+2,-h+cut+1);
      polygon(tint(col,.55),-w+1,h-cut,w-2,h-cut-1,w-1,-h+cut,w-1,h-cut,w-cut,h-1,-w+cut,h-1);
      c.fillStyle=tint(col,1.8);c.fillRect(-w+cut,-h+1,w*.7,1);
      if(w>4){c.fillStyle=black;c.fillRect(w-3,h-3,1.5,1.5)}
      c.restore();
    }]);
  }
  return {
    plate,
    ball,
    limb,
    finish: () => layers.sort((a, b) => a[0] - b[0]).forEach((l) => l[1]()),
  };
}
const detail=1.5;
function sheet(path, width, height, foot, clips, paint) {
  width*=detail;
  height*=detail;
  foot*=detail;
  const total = Object.values(clips).reduce((s, [n, d]) => s + n * d, 0),
    columns = 16;
  const canvas = createCanvas(
      width * columns,
      height * Math.ceil(total / columns),
    ),
    c = canvas.getContext("2d");
  const info = {};
  let i = 0;
  for (const [name, [length, dirs]] of Object.entries(clips)) {
    info[name] = [i, length];
    for (let t = 0; t < length; t++)
      for (let d = 0; d < dirs; d++, i++) {
        c.save();
        c.translate(
          (i % columns) * width + width / 2,
          Math.floor(i / columns) * height + foot,
        );
        c.scale(detail, detail);
        paint(c, name, t / length, (d * tau) / dirs, t / (length - 1 || 1));
        c.restore();
      }
  }
  // Fixed palette steps give cloth, armor and chitin sharp highlights.
  const image = c.getImageData(0, 0, canvas.width, canvas.height),
    data = image.data;
  for (let j = 0; j < data.length; j += 4)
    if (data[j + 3]) {
      const x = (j / 4) % width, y = Math.floor(j / 4 / canvas.width) % height;
      if (data[j + 3] >= 86 && (x === 0 || x === width - 1 || y === 0 || y === height - 1)) {
        throw new Error(path + " touches the sprite boundary at pixel " + j / 4);
      }
      if (data[j + 3] < 86) data[j + 3] = 0;
      else
        for (let k = 0; k < 3; k++)
          data[j + k] =
            Math.round(
              (data[j + k] +
                ((((j / 4) * 31 + Math.floor(j / 4 / canvas.width) * 47) % 17) -
                  8) *
                  0.7) /
                10,
            ) * 10;
    }
  c.putImageData(image, 0, 0);
  save(canvas, path);
  return info;
}
const lower = sheet(
  "engineer/boots",
  112,
  120,
  94,
  { idle: [6, 8], walk: [10, 8], run: [10, 8], dash: [6, 8], defeat: [10, 8] },
  (c, name, t, a, f) => {
    const { ball, limb, plate, finish } = painter(c, a),
      run = name === "run",
      dash = name === "dash",
      fall = name === "defeat" ? f : 0;
    for (const s of [-1, 1]) {
      const stride =
        (name === "idle"
          ? sin(t * tau) * 0.45
          : name === "defeat"
            ? 0
            : dash
              ? 5 + 13 * sin(f * Math.PI)
              : sin(t * tau) * (run ? 16 : 11)) * s;
      const lift =
        dash
          ? Math.max(0, sin(f * Math.PI + s * 0.7)) * 9
          : Math.max(0, -s * cos(t * tau)) * (run ? 11 : name === "walk" ? 7 : 0);
      const hip = [0, 5 * s, 34 - fall * 27],
        knee = [
          5 + stride * 0.63 + fall * 9,
          6 * s,
          20 + lift * 0.6 - fall * 13,
        ],
        ankle = [stride + fall * 24, 8 * s, 6 + lift];
      limb(hip, knee, 6.6, pants);
      limb(knee, ankle, 5, pants);
      plate([knee[0]+2,knee[1],knee[2]],5,5.6,"#788254",2);
      plate([knee[0]+3,knee[1],knee[2]],3.6,3.5,"#3a453d",3);
      limb([ankle[0],ankle[1],10+lift],ankle,5.1,boot,2);
      plate([ankle[0]+4,ankle[1],4+lift],5,3.3,"#37424a",2);
      plate([2 + stride * 0.26, 9 * s, 28 - fall * 20], 4, 5, "#726545", 1);
      limb(ankle, [ankle[0] + 5, ankle[1], 3 + lift], 4.7, boot, 1);
      limb(
        [ankle[0] - 2, ankle[1], 1 + lift],
        [ankle[0] + 7, ankle[1], 1 + lift],
        2,
        black,
        2,
      );
    }
    ball([0, 0, 35 - fall * 26], 10, 6, leather, 2);
    finish();
  },
);
const upper = sheet(
  "engineer/vest",
  112,
  120,
  94,
  {
    aim: [1, 16],
    shoot: [4, 16],
    reload: [8, 8],
    hit: [4, 8],
    defeat: [10, 8],
  },
  (c, name, t, a, f) => {
    const kick =
      name === "shoot"
        ? 4 * (1 - t)
        : name === "hit"
          ? 6 * sin(Math.PI * t)
          : 0;
    const reload = name === "reload" ? sin(Math.PI * t) : 0,
      fall = name === "defeat" ? f : 0;
    c.scale(1.08, 1);
    // Keep the belt planted on the hips as the torso falls backward.
    c.translate(-kick * cos(a), kick * -0.5 * sin(a) - 35 + fall * 26);
    c.rotate(fall * (cos(a) > 0 ? -1 : 1) * 1.42);
    c.translate(0, 35);
    const { ball, limb, plate, finish } = painter(c, a);
    const armor="#65754e", steel="#4c606a", webbing="#312e29", amber="#f18c2e";
    // Carrier, twin power cells and segmented breastplate.
    ball([0,0,48],12,15,"#374239");
    plate([-9,0,50],10,12,steel,1);
    plate([-12,0,50],7,9,"#2d3b46",2);
    for (const z of [46,49,52]) limb([-13,-4,z],[-13,4,z],.9,"#6bdceb",3,1);
    plate([6,0,53],11,9,armor,1);
    for(const s of [-1,1]){
      const near=s*cos(a);
      limb([5,s*7,59],[6,s*6,40],2.3,webbing,2);
      plate([7,s*6,54],5.4,5,"#849059",3,-.16*s*cos(a));
      plate([7,s*7,43],3.9,4.2,"#786042",3);
      const elbow=[6,s*15,44], hand=[(s===1?12:24)-reload*9,s*2,48-reload*10];
      // Bare upper arms, armored bracers and fingerless gloves.
      limb([1,s*13,54],elbow,5.8,skin,1,4.4);
      limb(elbow,hand,4.6,skin,2);
      const bracer=elbow.map((n,i)=>n*.59+hand[i]*.41);
      limb(bracer,hand,5,steel,3+Math.max(0,near)*7,3.9);
      plate(hand,4.2,4,boot,6+Math.max(0,near)*9);
      plate([0,s*13,56],7.4,6.6,armor,5,near*.18);
      plate([1,s*14,56],5.8,4.6,"#87905d",6,near*.18);
      limb([0,s*17,58],[2,s*17,54],1.45,amber,8,1.45);
      limb([-2,s*17,58],[0,s*17,54],.75,bone,8,.75);
    }
    plate([9,0,52],3,4,steel,5);
    ball([10,0,53],1.6,1.2,"#6dfbff",6);
    for(let j=-1;j<=1;j++)plate([8,j*6,38],3,3.6,leather,5);
    limb([-3,-7,60],[2,7,60],3,"#962f21",10);
    ball([1,0,61],5,5,skin,11);
    // Square jaw, cropped hair and a red field band with a side radio.
    plate([3,0,69],8,9,"#c17b50",14);
    ball([2,0,72],8.9,8.7,"#442e26",15);
    plate([6,0,66],6,5.4,"#965634",15);
    plate([8,0,65],4.7,3.7,"#d18c5a",16);
    ball([1,0,77],8.6,5,"#362727",19);
    for(let j=-3;j<=3;j++)
      limb([2,j*2,78],[-1,j*2,81-Math.abs(j)*.72],1.9,j%2?"#593729":"#473129",20);
    for(const side of [-1,1]){
      limb([-5,side*6,74],[7,side*6,74],1.9,"#bc3622",19,1.8);
      plate([0,side*8,69],2.8,4,steel,18);
      ball([0,side*9,69],1.35,2,"#c2854a",19);
      limb([9,side*1,70],[8,side*5,70.5],1.95,black,18,1.65);
      limb([9,side*1,70],[8,side*4.6,70.5],.86,amber,19,.8);
    }
    limb([8,-6,74],[8,6,74],1.85,"#e04325",20,1.85);
    limb([-5,-5,74],[-12,-6,68],1.6,"#a1271e",3,.9);
    ball([10,0,67.5],1.7,2,"#f2ae76",19);
    limb([10,-2,64.5],[10,2,64.5],.7,"#472b28",18,.7);
    finish();
  },
);
fs.writeFileSync("src/game/mercenary.json", JSON.stringify({ lower, upper, width:112*detail, height:120*detail }));
async function materials() {
  for (const key of ["props", "materials"]) {
    const img = await loadImage("scripts/source/" + key + ".png");
    const canvas = createCanvas(img.width, img.height);
    canvas.getContext("2d").drawImage(img, 0, 0);
    save(canvas, "foundry/" + key);
  }
}
if (!process.argv.includes("--player-only")) materials().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
