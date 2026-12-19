import { writeFileSync } from "node:fs";

// Floor rectangles use inclusive grid coordinates. Carving also assigns a named
// area, independent of the coordinates or the shape of the room.
const width = 108,
  height = 78,
  cells = Array(width * height).fill(1);
const zones = Array(width * height).fill(-1),
  doors = [],
  markings = [];
const areas = [
  ["Deployment bay", 3, 12, 36],
  ["Intake lab", 0, 22, 19],
  ["Trauma ward", 2, 8, 16],
  ["Freight hall", 1, 46, 18],
  ["Cold storage", 3, 47, 37],
  ["Replication lab", 2, 73, 15],
  ["Specimen transfer", 0, 75, 40],
  ["Pump house", 4, 96, 24],
  ["Service tunnels", 3, 93, 52],
  ["Turbine station", 4, 68, 63],
  ["Control gallery", 0, 47, 59],
  ["Foundry core", 5, 21, 60],
  ["Emergency stores", 1, 94, 70],
];
const centers = areas.map(([, , x, y]) => [x, y]);
const index = (x, y) => x + y * width;
const set = (x, y, v) => (cells[index(x, y)] = v);
function carve(area, ...runs) {
  for (const [left, top, right, bottom] of runs)
    for (let y = top; y <= bottom; y++)
      for (let x = left; x <= right; x++) {
        const i = index(x, y);
        if (zones[i] !== -1 && zones[i] !== area)
          throw Error("Overlapping areas " + x + "," + y);
        cells[i] = 0;
        zones[i] = area;
      }
}
function place(...items) {
  for (const [x, y, v, w = 1, h = 1] of items)
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++) {
        if (zones[index(i, j)] === -1)
          throw Error("Outside floor " + i + "," + j);
        set(i, j, v);
      }
}
// 'x' spans a horizontal grid row, 'y' a column. Each gate fills its passage.
function door(x, y, axis, label, locked = false) {
  const tiles = [];
  for (let i = -1; i <= 1; i++) {
    const p = index(x + (axis === "x" ? i : 0), y + (axis === "y" ? i : 0));
    if (cells[p] !== 0) throw Error("Blocked threshold " + label);
    cells[p] = 5;
    tiles.push(p);
  }
  doors.push({ x, y, axis, label, locked, tiles, area: zones[index(x, y)] });
}
function stencil(x, y, label, axis = "x") {
  markings.push({ x, y, label, axis });
}

// A secure armory with a single outward route. The first shutter is straight
// to screen right from the deployment marker, on the D-key line.
carve(0, [6, 33, 19, 41], [9, 42, 15, 43], [15, 32, 17, 32]);
place(
  [7, 33, 16, 3],
  [10, 33, 10],
  [12, 33, 9],
  [13, 33, 18],
  [6, 35, 16, 1, 2],
  [7, 38, 15],
  [7, 39, 17],
  [9, 41, 14],
  [10, 41, 2],
  [11, 42, 2],
  [15, 41, 10],
  [17, 39, 2, 2],
  [18, 40, 14],
  [19, 35, 10],
  [19, 36, 16],
  [18, 34, 4],
);
door(16, 32, "x", "BAY 01");
stencil(11, 39, "DEPLOY");
stencil(16, 34, "EXIT");
// Intake with a recessed security desk, dividing walls and triage pod banks.
carve(
  1,
  [15, 29, 17, 31],
  [14, 9, 29, 28],
  [17, 5, 26, 8],
  [30, 15, 32, 19],
  [33, 16, 33, 18],
  [28, 23, 31, 26],
  [11, 24, 13, 27],
  [13, 14, 13, 16],
);
place(
  [15, 10, 10, 3],
  [18, 10, 9],
  [19, 10, 17],
  [15, 12, 7],
  [15, 13, 8],
  [19, 13, 1, 1, 6],
  [20, 13, 7, 3],
  [23, 13, 8],
  [24, 13, 10],
  [26, 9, 16, 3],
  [26, 10, 14],
  [24, 16, 12],
  [25, 18, 9],
  [26, 18, 17],
  [27, 18, 10],
  [16, 20, 9],
  [17, 20, 15],
  [18, 20, 15],
  [20, 22, 1, 6],
  [23, 23, 10, 2],
  [26, 24, 12],
  [28, 25, 2],
  [29, 25, 14],
  [22, 27, 10],
  [23, 27, 16],
  [14, 25, 18],
  [18, 6, 16, 3],
  [25, 7, 14],
  [22, 7, 9],
  [23, 7, 17],
);
stencil(22, 18, "INTAKE");
stencil(30, 17, "DOCK");
// Side ward loops back behind intake security.
carve(2, [3, 10, 11, 22], [5, 23, 10, 27], [12, 14, 12, 16]);
place(
  [4, 11, 17],
  [5, 11, 9],
  [6, 11, 10],
  [10, 11, 14],
  [4, 14, 15, 3],
  [4, 18, 15, 3],
  [8, 19, 1, 4],
  [8, 20, 15],
  [9, 20, 15],
  [6, 25, 14],
  [7, 25, 2],
);
door(12, 15, "y", "MED 03");
stencil(8, 16, "MED", "y");
// Freight: two loading bays around long shelving, with a fork truck lane.
carve(
  3,
  [34, 16, 36, 18],
  [37, 6, 54, 28],
  [34, 8, 36, 13],
  [55, 10, 57, 25],
  [41, 3, 51, 5],
  [58, 14, 59, 16],
  [44, 29, 46, 30],
  [52, 29, 54, 30],
);
door(34, 17, "y", "DOCK 04");
for (const x of [39, 45, 51])
  for (const y of [9, 21])
    place(
      [x, y, 2, 2, 5],
      [x + 1, y + 1, 14],
      [x, y + 4, 12],
      [x + 2, y + 3, 2],
    );
place(
  [35, 9, 14],
  [35, 10, 2],
  [38, 16, 13],
  [42, 19, 13],
  [48, 8, 13],
  [50, 18, 12],
  [54, 18, 13],
  [56, 11, 10],
  [56, 12, 16],
  [56, 23, 14],
  [42, 4, 2, 3],
  [50, 4, 14],
  [47, 25, 1, 1, 4],
  [48, 25, 16, 1, 2],
  [42, 11, 12],
  [43, 24, 3],
);
stencil(46, 17, "FREIGHT");
stencil(53, 27, "COLD");
// Cold storage is a second way round the laboratory, with a supply room.
carve(
  4,
  [39, 31, 56, 42],
  [36, 35, 38, 39],
  [57, 36, 65, 38],
  [43, 43, 50, 44],
);
door(45, 30, "x", "COLD 05");
place(
  [40, 32, 4, 3],
  [40, 33, 10],
  [41, 33, 10],
  [44, 35, 1, 5],
  [45, 36, 8, 3],
  [49, 32, 1, 1, 4],
  [51, 33, 2, 1, 3],
  [52, 33, 14],
  [53, 33, 12],
  [55, 40, 3],
  [40, 38, 14],
  [37, 36, 14],
  [38, 38, 2],
  [43, 40, 2, 3],
  [48, 41, 4, 2],
  [49, 44, 14],
  [58, 36, 18],
  [62, 38, 4],
);
stencil(47, 39, "FROST");
stencil(61, 37, "LINK");
// Replication: glass cylinders and service aisles around a central lab island.
carve(
  5,
  [60, 14, 63, 16],
  [64, 5, 82, 26],
  [69, 2, 77, 4],
  [61, 19, 63, 24],
  [83, 10, 85, 22],
  [86, 16, 89, 18],
  [72, 27, 74, 31],
);
door(60, 15, "y", "LAB 06");
for (const x of [65, 76])
  for (const y of [7, 20])
    place(
      [x, y, 1, 5],
      [x, y + 1, 7],
      [x + 1, y + 1, 8],
      [x + 2, y + 1, 7],
      [x + 3, y + 1, 10],
      [x + 4, y + 1, 18],
    );
place(
  [71, 12, 9, 4],
  [71, 13, 17],
  [74, 13, 10],
  [67, 16, 12],
  [81, 14, 12],
  [70, 18, 15, 2],
  [75, 17, 15, 2],
  [80, 24, 14],
  [64, 23, 14],
  [70, 3, 14],
  [73, 3, 10, 3],
  [83, 11, 7],
  [84, 11, 8],
  [83, 20, 9],
  [84, 20, 17],
  [66, 24, 2],
);
stencil(73, 15, "GENESIS");
stencil(73, 28, "LIFT", "y");
// Lower transfer loop. Both branches converge on the coolant spine.
carve(
  6,
  [66, 36, 69, 38],
  [70, 32, 81, 47],
  [67, 41, 69, 46],
  [82, 35, 86, 39],
  [79, 48, 81, 51],
  [82, 49, 84, 51],
);
door(66, 37, "y", "LINK 07");
door(73, 31, "x", "POD 07");
place(
  [71, 33, 10],
  [72, 33, 7, 2],
  [75, 35, 1, 1, 5],
  [76, 36, 8, 1, 3],
  [71, 40, 9],
  [72, 40, 17],
  [70, 44, 14],
  [74, 45, 12],
  [77, 43, 15, 2],
  [81, 41, 1, 1, 4],
  [82, 36, 4],
  [84, 38, 18],
  [80, 33, 14],
);
stencil(79, 39, "TRANSFER", "y");
// Pump house with twin pipe banks and a northwest repair alcove.
carve(
  7,
  [90, 12, 104, 35],
  [94, 6, 101, 11],
  [87, 25, 89, 38],
  [90, 36, 97, 39],
  [95, 40, 97, 44],
);
door(89, 17, "y", "PUMP 08");
for (const x of [92, 99])
  for (const y of [14, 25])
    place(
      [x, y, 3, 2],
      [x, y + 1, 4, 2],
      [x, y + 2, 1, 2, 3],
      [x + 1, y + 5, 12],
    );
place(
  [95, 8, 14],
  [96, 8, 2],
  [100, 7, 18],
  [101, 21, 10],
  [102, 21, 18],
  [88, 27, 4, 1, 3],
  [88, 36, 12],
  [92, 37, 3],
  [93, 37, 11],
  [103, 33, 14],
);
stencil(96, 22, "PUMPS", "y");
// A chicane of short galleries, dead-end maintenance bays and steam outlets.
carve(
  8,
  [85, 45, 103, 55],
  [89, 56, 94, 61],
  [95, 58, 102, 61],
  [100, 42, 105, 47],
  [79, 57, 88, 61],
  [80, 52, 82, 56],
  [92, 62, 94, 65],
);
door(96, 44, "x", "DUCT 09");
place(
  [85, 47, 1, 7],
  [88, 48, 4, 3],
  [90, 53, 1, 1, 3],
  [91, 53, 4],
  [93, 50, 1, 7],
  [95, 49, 4, 2],
  [97, 51, 12],
  [101, 45, 14],
  [102, 46, 2],
  [101, 54, 4],
  [91, 57, 18],
  [92, 57, 4],
  [94, 60, 12],
  [98, 59, 4],
  [101, 60, 14],
  [84, 58, 4],
  [86, 60, 18],
  [80, 55, 4],
);
stencil(87, 51, "VENT");
stencil(96, 54, "SVC");
// Emergency stores are a detour off the service tunnels.
carve(12, [86, 66, 101, 74], [102, 68, 104, 72]);
door(93, 65, "x", "ARMORY");
place(
  [87, 67, 2, 4],
  [87, 68, 14, 2],
  [89, 72, 12],
  [94, 72, 2, 4],
  [97, 71, 14],
  [96, 67, 16, 4],
  [100, 68, 13],
  [102, 71, 14],
);
stencil(94, 69, "SUPPLY");
// Power plant. A recessed console overlooks four transformer banks.
carve(
  9,
  [60, 53, 77, 72],
  [78, 58, 78, 60],
  [64, 49, 72, 52],
  [55, 61, 59, 63],
  [66, 73, 74, 75],
);
door(78, 59, "y", "GRID 10");
for (const x of [62, 71])
  for (const y of [55, 65])
    place([x, y, 11, 2, 2], [x, y + 2, 3, 2], [x + 2, y + 1, 12]);
place(
  [66, 50, 3],
  [67, 50, 10],
  [68, 50, 18],
  [70, 50, 14],
  [67, 59, 1, 1, 4],
  [68, 61, 10],
  [69, 61, 10],
  [69, 69, 3],
  [75, 69, 14],
  [76, 56, 4],
  [61, 70, 2],
  [72, 74, 14],
  [63, 61, 18],
  [66, 64, 10],
);
stencil(72, 60, "GRID");
stencil(58, 62, "CTRL");
// Armored server gallery and the final generator-interlocked blast door.
carve(
  10,
  [40, 50, 54, 68],
  [43, 46, 48, 49],
  [36, 59, 39, 61],
  [44, 69, 50, 72],
);
door(55, 62, "y", "CTRL 11");
for (const x of [42, 47, 52])
  place([x, 52, 10, 1, 5], [x, 64, 10, 1, 3], [x, 57, 12]);
place(
  [44, 47, 9],
  [45, 47, 17],
  [46, 47, 14],
  [50, 61, 1, 1, 4],
  [51, 61, 18],
  [45, 61, 9],
  [46, 61, 9],
  [44, 65, 14],
  [49, 71, 14],
);
stencil(46, 59, "CONTROL");
carve(
  11,
  [32, 59, 35, 61],
  [11, 49, 31, 71],
  [5, 54, 10, 66],
  [15, 72, 25, 74],
  [15, 46, 25, 48],
);
door(35, 60, "y", "CORE 12", true);
for (const x of [13, 26])
  for (const y of [52, 65])
    place([x, y, 19], [x + 1, y, 3], [x, y + 1, 11], [x + 1, y + 1, 12]);
place(
  [7, 55, 10, 1, 4],
  [7, 62, 10, 1, 4],
  [18, 47, 19, 4],
  [19, 72, 19, 4],
  [29, 55, 14],
  [29, 64, 14],
  [16, 56, 18],
  [24, 68, 3],
  [9, 61, 11],
);
stencil(21, 63, "CORE");
stencil(30, 60, "CORE");
// Seal secondary passages as well as the main route.
place([11, 27, 1], [86, 38, 1, 1, 2]);
door(11, 25, "y", "ward-return");
door(53, 30, "x", "cargo-return");
door(86, 36, "y", "pump-return");
door(84, 50, "y", "east-duct");
door(81, 52, "x", "south-duct");
const targets = [
  [20, 26],
  [66, 63],
  [16, 55],
];
targets.forEach(([x,y])=>set(x,y,6));
set(21,60,0);
const supplies = [
  [17, 29],
  [9, 13],
  [38, 18],
  [54, 37],
  [68, 15],
  [71, 38],
  [95, 32],
  [92, 54],
  [75, 60],
  [48, 60],
  [29, 59],
  [92, 70],
];
// Cut dead-end service corridors out of the exterior only. Their closed
// back walls face the camera. Never join adjacent rooms or bypass a gate.
const inlets = [];
for (let area=1; area<areas.length; area++) {
  if(area===11) continue;
  const options=[];
  for(let y=4;y<height-2;y++) for(let x=4;x<width-2;x++){
    if(zones[index(x,y)]!==area || cells[index(x,y)]!==0) continue;
    for(const [dx,dy] of [[1,0],[0,1]]){
      if(cells[index(x+dx,y+dy)]!==0) continue;
      for(const depth of [2,1]){
        let clear=true;
        for(let j=1;j<=depth+1;j++) for(let k=-1;k<=1;k++){
          const i=index(x-dx*j+dy*k,y-dy*j+dx*k);
          if(zones[i]!==-1 || cells[i]!==1) clear=false;
        }
        if(clear){options.push({x:x-dx*depth,y:y-dy*depth,dx,dy,depth,area});break}
      }
    }
  }
  const chosen=[];
  for(let n=0;n<4 && options.length;n++){
    const score=p=>Math.min(20,...chosen.map(q=>Math.hypot(q.x-p.x,q.y-p.y)))+p.depth*1.3;
    options.sort((a,b)=>score(b)-score(a));
    const p=options.shift();
    if(score(p)<5)break;
    chosen.push(p);
    for(let i=0;i<p.depth;i++){
      const x=p.x+i*p.dx,y=p.y+i*p.dy;
      carve(area,[x,y,x,y]);
    }
  }
  if(chosen.length<2)throw Error("Missing service entrances in "+area);
  inlets.push(...chosen);
}

// Nearest floor assignment gives cutaway walls the correct band and lights.
const queue = zones.flatMap((a, i) => (a >= 0 ? [i] : []));
for (const i of queue)
  for (const n of [i - 1, i + 1, i - width, i + width]) {
    if (zones[n] === -1) {
      zones[n] = zones[i];
      queue.push(n);
    }
  }
const metadata = {
  inlets,
  centers,
  areas,
  zones,
  markings,
  doors,
  targets,
  spawn: [12, 36],
  supplies,
};
const layers = [
  "Floor",
  "Walls",
  "Machinery",
  "Gate",
  "Terminals",
  "Laboratory",
].map((name, i) => ({
  name,
  id: i + 1,
  type: "tilelayer",
  visible: true,
  opacity: 1,
  x: 0,
  y: 0,
  width,
  height,
  data: cells.map(
    (v) =>
      [
        v === 1 ? 0 : 1,
        v === 1 ? 2 : 0,
        v >= 2 && v <= 4 ? v + 1 : 0,
        v === 5 ? 6 : 0,
        v === 6 ? 7 : 0,
        v >= 7 ? v + 1 : 0,
      ][i],
  ),
}));
const tilewidth = 128,
  tileheight = 64;
const map = {
  width,
  height,
  tilewidth,
  tileheight,
  type: "map",
  version: "1.10",
  orientation: "isometric",
  renderorder: "right-down",
  infinite: false,
  layers,
  properties: [
    { name: "layout", type: "string", value: JSON.stringify(metadata) },
  ],
  tilesets: [
    {
      firstgid: 1,
      name: "Foundry",
      tilewidth,
      tileheight,
      columns: 20,
      tilecount: 20,
      image: "palette.svg",
      imagewidth: 2560,
      imageheight: 64,
    },
  ],
};
writeFileSync("src/game/factory.json", JSON.stringify(map));
writeFileSync(
  "src/game/palette.svg",
  '<svg xmlns="http://www.w3.org/2000/svg" width="2560" height="64">' +
    [
      "#475867",
      "#172333",
      "#e98c2b",
      "#36e9d9",
      "#768193",
      "#de5444",
      "#ffd559",
      "#08d5f5",
      "#a4e754",
      "#eeeeee",
      "#587795",
      "#2085fa",
      "#ff5533",
      "#bf893e",
      "#98aa52",
      "#f8f1dc",
      "#7c8668",
      "#b4ac9c",
      "#675c59",
      "#d87c31",
    ]
      .map(
        (fill, i) =>
          '<path transform="translate(' +
          128 * i +
          ' 0)" d="M0 32 64 0 128 32 64 64Z" stroke="#111" fill="' +
          fill +
          '"/>',
      )
      .join("") +
    "</svg>",
);
