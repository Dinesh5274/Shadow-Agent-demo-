export const CANVAS_W = 960;
export const CANVAS_H = 540;

export const LEVELS = [
  {
    name: "Level 1: Training Facility",
    spawn: { x: 48, y: 460 },
    walls: [
      { x: 0, y: 0, w: CANVAS_W, h: 16 },
      { x: 0, y: CANVAS_H - 16, w: CANVAS_W, h: 16 },
      { x: 0, y: 0, w: 16, h: CANVAS_H },
      { x: CANVAS_W - 16, y: 0, w: 16, h: CANVAS_H },
      { x: 180, y: 260, w: 140, h: 28 },
      { x: 430, y: 150, w: 28, h: 220 },
      { x: 640, y: 280, w: 140, h: 28 }
    ],
    movingBlockers: [],
    terminals: [
      { x: 90, y: 70, w: 28, h: 28, active: false },
      { x: 840, y: 70, w: 28, h: 28, active: false }
    ],
    guards: [
      {
        x: 250,
        y: 160,
        r: 13,
        angle: Math.PI / 2,
        fov: Math.PI / 3,
        range: 210,
        type: "rotate",
        rotSpeed: 0.9,
        minAngle: 0.2,
        maxAngle: Math.PI - 0.2,
        dir: 1
      },
      {
        x: 720,
        y: 160,
        r: 13,
        angle: Math.PI,
        fov: Math.PI / 3,
        range: 200,
        type: "patrol",
        speed: 75,
        waypoints: [
          { x: 720, y: 160 },
          { x: 720, y: 420 }
        ],
        wpIndex: 1
      }
    ]
  },
  {
    name: "Level 2: Dynamic Security",
    spawn: { x: 468, y: 480 },
    walls: [
      { x: 0, y: 0, w: CANVAS_W, h: 16 },
      { x: 0, y: CANVAS_H - 16, w: CANVAS_W, h: 16 },
      { x: 0, y: 0, w: 16, h: CANVAS_H },
      { x: CANVAS_W - 16, y: 0, w: 16, h: CANVAS_H },
      { x: 466, y: 140, w: 28, h: 200 },
      { x: 160, y: 340, w: 120, h: 24 },
      { x: 680, y: 340, w: 120, h: 24 }
    ],
    movingBlockers: [
      {
        x: 190,
        y: 210,
        w: 70,
        h: 22,
        startX: 140,
        endX: 330,
        startY: 210,
        endY: 210,
        speed: 110,
        dir: 1
      },
      {
        x: 680,
        y: 210,
        w: 70,
        h: 22,
        startX: 560,
        endX: 760,
        startY: 210,
        endY: 210,
        speed: 125,
        dir: -1
      }
    ],
    terminals: [
      { x: 60, y: 60, w: 28, h: 28, active: false },
      { x: 872, y: 60, w: 28, h: 28, active: false }
    ],
    guards: [
      {
        x: 240,
        y: 110,
        r: 13,
        angle: Math.PI / 2,
        fov: Math.PI / 2.8,
        range: 240,
        type: "rotate",
        rotSpeed: 1.35,
        minAngle: 0.35,
        maxAngle: Math.PI - 0.35,
        dir: 1
      },
      {
        x: 720,
        y: 110,
        r: 13,
        angle: Math.PI / 2,
        fov: Math.PI / 2.8,
        range: 240,
        type: "rotate",
        rotSpeed: 1.45,
        minAngle: 0.35,
        maxAngle: Math.PI - 0.35,
        dir: -1
      },
      {
        x: 280,
        y: 410,
        r: 13,
        angle: 0,
        fov: Math.PI / 3.2,
        range: 210,
        type: "patrol",
        speed: 120,
        waypoints: [
          { x: 240, y: 410 },
          { x: 720, y: 410 }
        ],
        wpIndex: 1
      }
    ]
  }
];

export function cloneLevel(index) {
  const src = LEVELS[index];
  return {
    name: src.name,
    spawn: { ...src.spawn },
    walls: src.walls.map((w) => ({ ...w })),
    movingBlockers: src.movingBlockers.map((b) => ({ ...b })),
    terminals: src.terminals.map((t) => ({ ...t, active: false })),
    guards: src.guards.map((g) => ({
      ...g,
      waypoints: g.waypoints ? g.waypoints.map((p) => ({ ...p })) : null
    }))
  };
}
