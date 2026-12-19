import { contrast, readableOn, luminance, rgbToHex } from "./color.js";

// Turn a palette into a small UI theme (light or dark).
export function buildTheme(colors, mode = "light") {
  const byLum = [...colors].sort((a, b) => luminance(a.rgb) - luminance(b.rgb));
  const darkest = byLum[0];
  const lightest = byLum[byLum.length - 1];

  const surfaceColor = mode === "light" ? lightest : darkest;
  const surface = surfaceColor.rgb;

  // Text: the opposite end of the palette if readable, else near-black / white.
  const textCandidate = (mode === "light" ? darkest : lightest).rgb;
  const text = contrast(surface, textCandidate) >= 4.5 ? textCandidate : readableOn(surface);

  // Accent: the most saturated color that stands out from the surface.
  const accentPool = colors
    .filter((c) => c.hex !== surfaceColor.hex)
    .sort((a, b) => b.hsl[1] - a.hsl[1]);
  const accent = (accentPool.find((c) => contrast(c.rgb, surface) >= 3) || accentPool[0] || surfaceColor).rgb;

  // Muted panel: a soft mix of surface and text.
  const panel = surface.map((v, i) => Math.round(v * 0.9 + text[i] * 0.1));

  return {
    surface: rgbToHex(surface),
    panel: rgbToHex(panel),
    text: rgbToHex(text),
    accent: rgbToHex(accent),
    onAccent: rgbToHex(readableOn(accent)),
  };
}

export function toCss(colors, theme) {
  const lines = [":root {"];
  colors.forEach((c, i) => lines.push(`  --color-${i + 1}: ${c.hex};`));
  lines.push("");
  lines.push(`  --surface: ${theme.surface};`);
  lines.push(`  --panel: ${theme.panel};`);
  lines.push(`  --text: ${theme.text};`);
  lines.push(`  --accent: ${theme.accent};`);
  lines.push(`  --on-accent: ${theme.onAccent};`);
  lines.push("}");
  return lines.join("\n");
}

export function toTailwind(colors) {
  const body = colors.map((c, i) => `      "palette-${i + 1}": "${c.hex}",`).join("\n");
  return `// tailwind.config.js\nexport default {\n  theme: {\n    extend: {\n      colors: {\n${body}\n      },\n    },\n  },\n};`;
}

export function toJson(colors) {
  return JSON.stringify(
    colors.map((c) => ({ hex: c.hex, rgb: c.rgb, hsl: c.hsl, share: +(c.share * 100).toFixed(1) })),
    null,
    2
  );
}
