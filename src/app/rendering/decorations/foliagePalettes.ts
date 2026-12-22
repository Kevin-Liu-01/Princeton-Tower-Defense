export interface HedgePalette {
  shadowFace: string;
  litFace: string;
  litFaceEdge: string;
  topBright: string;
  topMid: string;
  topDark: string;
  leftLeaf: [string, string, string, string];
  rightLeaf: [string, string, string, string];
  topLeaf: [string, string, string];
  highlight: string;
  stem: string;
  stemDark: string;
}

export const HEDGE_PALETTES: HedgePalette[] = [
  {
    highlight: "#5abf5a",
    leftLeaf: ["#1d5a1d", "#226822", "#1a521a", "#1f601f"],
    litFace: "#2e7a2e",
    litFaceEdge: "#267026",
    rightLeaf: ["#3a8a3a", "#348234", "#2e7a2e", "#368636"],
    shadowFace: "#1a4a1a",
    stem: "#3d2b1a",
    stemDark: "#4a3520",
    topBright: "#5abf5a",
    topDark: "#369036",
    topLeaf: ["#43a043", "#3a963a", "#4aaa4a"],
    topMid: "#43a043",
  },
  {
    highlight: "#5ad08a",
    leftLeaf: ["#1d6a3d", "#227842", "#1a623a", "#1f703f"],
    litFace: "#2e8a5e",
    litFaceEdge: "#268050",
    rightLeaf: ["#3a9a5a", "#349254", "#2e8a4e", "#369656"],
    shadowFace: "#1a5a3a",
    stem: "#3d2b1a",
    stemDark: "#4a3520",
    topBright: "#5ad08a",
    topDark: "#36a060",
    topLeaf: ["#43b070", "#3aa66a", "#4aba7a"],
    topMid: "#43b070",
  },
  {
    highlight: "#8abf5a",
    leftLeaf: ["#3d5a1d", "#426822", "#3a521a", "#3f601f"],
    litFace: "#5a7a2e",
    litFaceEdge: "#507026",
    rightLeaf: ["#6a8a3a", "#648234", "#5e7a2e", "#668636"],
    shadowFace: "#3a4a1a",
    stem: "#4a3520",
    stemDark: "#3d2b1a",
    topBright: "#8abf5a",
    topDark: "#609036",
    topLeaf: ["#70a043", "#6a963a", "#7aaa4a"],
    topMid: "#70a043",
  },
  {
    highlight: "#4aaf4a",
    leftLeaf: ["#124a12", "#165816", "#104210", "#145014"],
    litFace: "#1e6a1e",
    litFaceEdge: "#186018",
    rightLeaf: ["#2a7a2a", "#267226", "#206a20", "#287628"],
    shadowFace: "#0f3a0f",
    stem: "#2d1f14",
    stemDark: "#3d2b1a",
    topBright: "#4aaf4a",
    topDark: "#2a802a",
    topLeaf: ["#359035", "#2e862e", "#3a9a3a"],
    topMid: "#359035",
  },
];

export const HEDGE_FLOWER_PALETTES = [
  ["#ff4081", "#ffffff", "#ffeb3b", "#ff80ab", "#e8f5e9"],
  ["#ce93d8", "#e1bee7", "#ffffff", "#f3e5f5", "#e8f5e9"],
  ["#ffb74d", "#ffe082", "#ffffff", "#fff3e0", "#e8f5e9"],
  ["#ef9a9a", "#ffffff", "#ffcdd2", "#fce4ec", "#e8f5e9"],
];
