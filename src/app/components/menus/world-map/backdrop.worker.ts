import { setPerformanceSettings } from "../../../rendering/performance";
import { createBackdrop } from "./rendering/mapBackdrop";
import type { MapFrame } from "./rendering/mapBackdrop";

const draw = createBackdrop((w, h) => new OffscreenCanvas(w, h));
const output = new OffscreenCanvas(1, 1);
const font = new FontFace(
  "bc-novatica-cyr",
  "url(/fonts/bc-novatica-cyr/BCNovaticaCyr-Bold.woff2)",
  { weight: "700" }
);
async function loadFont() {
  try {
    (self as unknown as { fonts: FontFaceSet }).fonts.add(await font.load());
  } catch {
    // Match the map's serif fallback when offline.
  }
}
const ready = loadFont();

self.addEventListener("message", async ({ data }: MessageEvent<MapFrame>) => {
  await ready;
  try {
    if (data.mobile) {
      setPerformanceSettings({ disableShadows: true });
    }
    draw(output, data);
    const bitmap = output.transferToImageBitmap();
    self.postMessage(bitmap, { transfer: [bitmap] });
  } catch {
    self.postMessage(null, { transfer: [] });
  }
});
