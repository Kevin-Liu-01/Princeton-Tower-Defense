const fs = require("node:fs");
const path = require("node:path");
const { createCanvas } = require("@napi-rs/canvas");
require("./register-typescript.cjs");
const root = path.resolve(process.argv[3] || ".", "src/app");
const out = path.resolve(process.argv[2] || "coverage/scenery");
fs.mkdirSync(out, { recursive: true });
const { renderDecorationItem } = require(
  path.join(root, "rendering/decorations/renderDecorationItem.ts")
);
const { drawHazardSprite } = require(
  path.join(root, "rendering/hazards/index.ts")
);
const types = fs.readFileSync(path.join(root, "types/index.ts"), "utf-8");
function inventory(key) {
  const list = types.split("export type " + key + " =")[1].split(";")[0];
  return Array.from(list.matchAll(/\|\s*"([^"]+)"/g), (m) => m[1]);
}
function sheet(name, items, render) {
  const cols = 7,
    size = 208;
  const canvas = createCanvas(
    size * cols,
    size * Math.ceil(items.length / cols)
  );
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#131a20";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const sprite = createCanvas(800, 800),
    c = sprite.getContext("2d");
  for (const [id, type] of items.entries()) {
    const x = (id % cols) * size,
      y = Math.floor(id / cols) * size;
    c.clearRect(0, 0, 800, 800);
    c.save();
    render(c, type);
    c.restore();
    const data = c.getImageData(0, 0, 800, 800).data;
    let l = 800,
      r = 0,
      t = 800,
      b = 0;
    for (let i = 0; i < 640_000; i++) {
      if (data[i * 4 + 3] < 8) {
        continue;
      }
      l = Math.min(l, i % 800);
      r = Math.max(r, i % 800);
      t = Math.min(t, Math.floor(i / 800));
      b = Math.max(b, Math.floor(i / 800));
    }
    ctx.fillStyle = "#29403c";
    ctx.fillRect(x + 3, y + 3, size - 6, size - 30);
    const w = r - l + 3,
      h = b - t + 3,
      k = Math.min(2, 186 / w, 168 / h);
    if (w > 0) {
      ctx.drawImage(
        sprite,
        l - 1,
        t - 1,
        w,
        h,
        x + 104 - (w * k) / 2,
        y + 91 - (h * k) / 2,
        w * k,
        h * k
      );
    } else {
      console.warn("No isolated model:", type);
      if (!process.argv[3]) {
        process.exitCode = 1;
      }
    }
    ctx.fillStyle = "#ffdb95";
    ctx.font = "bold 14px Georgia";
    ctx.textAlign = "center";
    ctx.fillText(type, x + 104, y + 197);
  }
  fs.writeFileSync(path.join(out, name + ".png"), canvas.toBuffer("image/png"));
}
const all = inventory("DecorationType");
for (let i = 0; i < all.length; i += 35) {
  sheet("scenery-" + (i / 35 + 1), all.slice(i, i + 35), (ctx, type) =>
    renderDecorationItem({
      ctx,
      screenPos: { x: 400, y: 460 },
      scale: 2,
      type,
      rotation: 0,
      variant: 1,
      decorTime: 1.25,
      decorX: 4,
      decorY: 7,
      selectedMap: "poe",
      mapTheme: "grassland",
      zoom: 1,
    })
  );
}
sheet("hazards", inventory("HazardType"), (ctx, type) =>
  drawHazardSprite(ctx, 400, 400, 190, type, 1.25)
);
