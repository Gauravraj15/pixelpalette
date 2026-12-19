import { rgbToHex, rgbToHsl } from "./color.js";

const MAX_SIDE = 120; // downscale for speed; plenty for dominant colors

// Draw an image onto a small canvas and return its opaque pixels as [r,g,b].
export function getPixels(img) {
  const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const pixels = [];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 125) continue; // skip transparent pixels
    pixels.push([data[i], data[i + 1], data[i + 2]]);
  }
  return pixels;
}

const dist2 = (a, b) =>
  (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

// k-means with deterministic farthest-point initialisation.
export function kMeans(pixels, k, iterations = 12) {
  if (pixels.length === 0) return [];
  k = Math.min(k, pixels.length);

  const centers = [pixels[0].slice()];
  while (centers.length < k) {
    let best = null;
    let bestD = -1;
    for (let i = 0; i < pixels.length; i += 7) {
      let d = Infinity;
      for (const c of centers) d = Math.min(d, dist2(pixels[i], c));
      if (d > bestD) {
        bestD = d;
        best = pixels[i];
      }
    }
    centers.push(best.slice());
  }

  let counts = new Array(k).fill(0);
  for (let it = 0; it < iterations; it++) {
    const sums = centers.map(() => [0, 0, 0]);
    counts = new Array(k).fill(0);
    for (const p of pixels) {
      let bi = 0;
      let bd = Infinity;
      for (let c = 0; c < k; c++) {
        const d = dist2(p, centers[c]);
        if (d < bd) {
          bd = d;
          bi = c;
        }
      }
      sums[bi][0] += p[0];
      sums[bi][1] += p[1];
      sums[bi][2] += p[2];
      counts[bi]++;
    }
    for (let c = 0; c < k; c++) {
      if (counts[c]) {
        centers[c] = sums[c].map((v) => v / counts[c]);
      }
    }
  }

  const total = pixels.length;
  return centers
    .map((rgb, i) => ({ rgb: rgb.map(Math.round), share: counts[i] / total }))
    .filter((c) => c.share > 0)
    .sort((a, b) => b.share - a.share)
    .map((c) => ({
      ...c,
      hex: rgbToHex(c.rgb),
      hsl: rgbToHsl(c.rgb),
    }));
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("That file could not be read as an image."));
    img.src = src;
  });
}

// A built-in sample so people can try the tool without an upload.
export function makeSampleImage() {
  const c = document.createElement("canvas");
  c.width = 600;
  c.height = 400;
  const g = c.getContext("2d");
  const sky = g.createLinearGradient(0, 0, 0, 400);
  sky.addColorStop(0, "#1b1f4b");
  sky.addColorStop(0.5, "#c2477a");
  sky.addColorStop(0.8, "#f6a35c");
  sky.addColorStop(1, "#ffd98a");
  g.fillStyle = sky;
  g.fillRect(0, 0, 600, 400);
  g.fillStyle = "#fff2c4";
  g.beginPath();
  g.arc(420, 250, 55, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#2b2a4a";
  g.beginPath();
  g.moveTo(0, 400);
  g.lineTo(0, 300);
  g.lineTo(130, 240);
  g.lineTo(250, 310);
  g.lineTo(380, 270);
  g.lineTo(520, 330);
  g.lineTo(600, 290);
  g.lineTo(600, 400);
  g.closePath();
  g.fill();
  g.fillStyle = "#0e2a3a";
  g.fillRect(0, 350, 600, 50);
  return c.toDataURL("image/png");
}
