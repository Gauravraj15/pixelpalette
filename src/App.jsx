import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getPixels, kMeans, loadImage, makeSampleImage } from "./lib/extract.js";
import { contrast, readableOn, rgbToHex } from "./lib/color.js";
import { buildTheme, toCss, toJson, toTailwind } from "./lib/theme.js";

/* ---------- small building blocks ---------- */

const Icon = {
  copy: (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V6a2 2 0 0 1 2-2h9" />
    </svg>
  ),
  check: (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m5 12 5 5 9-10" />
    </svg>
  ),
  upload: (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 16V4m0 0-4 4m4-4 4 4" />
      <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
    </svg>
  ),
  palette: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.9 1.5-1.9-.3-1 .4-2.1 1.5-2.1H17a4 4 0 0 0 4-4c0-5-4-10-9-10Z" />
      <circle cx="7.5" cy="11" r="1" fill="currentColor" />
      <circle cx="11" cy="7" r="1" fill="currentColor" />
      <circle cx="16" cy="8.5" r="1" fill="currentColor" />
    </svg>
  ),
  layout: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 9h18M9 9v11" />
    </svg>
  ),
  code: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m8 8-5 4 5 4M16 8l5 4-5 4M14 5l-4 14" />
    </svg>
  ),
};

function Card({ title, action, children, className = "" }) {
  return (
    <section className={`rounded-2xl border border-line bg-white ${className}`}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <h2 className="text-sm font-bold">{title}</h2>
          {action}
        </header>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

function Segmented({ options, value, onChange, label }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-lg bg-canvas p-0.5 text-xs font-semibold">
      {options.map(([id, text]) => (
        <button
          key={id}
          onClick={() => onChange(id)}
          aria-pressed={value === id}
          className={`rounded-md px-3 py-1.5 transition-colors ${
            value === id ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"
          }`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

function Logo({ colors }) {
  const fallback = ["#4338ca", "#f97316", "#14b8a6", "#e11d48"];
  const c = colors.length >= 4 ? colors.slice(0, 4).map((x) => x.hex) : fallback;
  return (
    <span className="grid h-7 w-7 grid-cols-2 gap-0.5 overflow-hidden rounded-md" aria-hidden="true">
      {c.map((hex, i) => (
        <span key={i} style={{ background: hex }} />
      ))}
    </span>
  );
}

function ratingFor(ratio) {
  if (ratio >= 7) return { label: "AAA", cls: "bg-emerald-50 text-emerald-700" };
  if (ratio >= 4.5) return { label: "AA", cls: "bg-emerald-50 text-emerald-700" };
  if (ratio >= 3) return { label: "AA large", cls: "bg-amber-50 text-amber-700" };
  return { label: "Low", cls: "bg-red-50 text-red-700" };
}

/* ---------- app ---------- */

export default function App() {
  const [imageSrc, setImageSrc] = useState(null);
  const [fileName, setFileName] = useState("");
  const [pixels, setPixels] = useState([]);
  const [count, setCount] = useState(6);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [mode, setMode] = useState("light");
  const [format, setFormat] = useState("css");
  const [copied, setCopied] = useState("");
  const timer = useRef(null);

  const colors = useMemo(() => (pixels.length ? kMeans(pixels, count) : []), [pixels, count]);
  const theme = useMemo(() => (colors.length ? buildTheme(colors, mode) : null), [colors, mode]);

  const copy = useCallback(async (text, key) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
    } catch {
      setCopied("");
      setError("Copy failed. Select the text and copy it manually.");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(""), 1600);
  }, []);

  const handleSource = useCallback(async (src, name = "Sample image") => {
    try {
      setError("");
      const img = await loadImage(src);
      setPixels(getPixels(img));
      setImageSrc(src);
      setFileName(name);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  const handleFile = useCallback(
    (file) => {
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        setError("Choose an image file (PNG, JPG, WebP, GIF or SVG).");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => handleSource(reader.result, file.name);
      reader.onerror = () => setError("That file could not be read.");
      reader.readAsDataURL(file);
    },
    [handleSource]
  );

  useEffect(() => {
    const onPaste = (e) => {
      const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith("image/"));
      if (item) handleFile(item.getAsFile());
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [handleFile]);

  const reset = () => {
    setImageSrc(null);
    setPixels([]);
    setError("");
  };

  const exportText = colors.length
    ? format === "css"
      ? toCss(colors, theme)
      : format === "tailwind"
      ? toTailwind(colors)
      : toJson(colors)
    : "";

  return (
    <div className="flex min-h-screen flex-col">
      {/* Top bar */}
      <header className="sticky top-0 z-10 border-b border-line bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <div className="flex items-center gap-2.5">
            <Logo colors={colors} />
            <span className="text-base font-extrabold tracking-tight">PixelPalette</span>
          </div>
          {imageSrc && (
            <button
              onClick={reset}
              className="rounded-lg border border-line bg-white px-3.5 py-2 text-sm font-semibold hover:bg-canvas"
            >
              New image
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10">
        {!imageSrc ? (
          /* ---------- Landing ---------- */
          <div className="mx-auto max-w-2xl text-center">
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              Extract color palettes from any image
            </h1>
            <p className="mx-auto mt-4 max-w-lg text-lg text-muted">
              Upload a photo, logo or screenshot. Get its dominant colors and a ready-to-use theme in seconds.
            </p>

            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                handleFile(e.dataTransfer.files[0]);
              }}
              className={`mt-10 flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed bg-white px-6 py-14 transition-colors focus-within:ring-2 focus-within:ring-brand ${
                dragging ? "border-brand bg-indigo-50/50" : "border-line hover:border-brand/50"
              }`}
            >
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => handleFile(e.target.files[0])}
              />
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-brand">
                {Icon.upload}
              </span>
              <span className="mt-4 text-base font-bold">Drop an image here, or click to browse</span>
              <span className="mt-1 text-sm text-muted">PNG, JPG, WebP, GIF or SVG. You can also paste with Ctrl+V.</span>
            </label>

            <button
              onClick={() => handleSource(makeSampleImage())}
              className="mt-5 text-sm font-semibold text-brand hover:text-brand-dark hover:underline"
            >
              No image handy? Try a sample
            </button>

            <ul className="mt-16 grid gap-8 text-left sm:grid-cols-3">
              {[
                [Icon.palette, "Dominant colors", "Clustering finds the colors that define your image, ranked by how much of it they cover."],
                [Icon.layout, "Live theme preview", "See your palette applied to a real interface, in light and dark, with readable text."],
                [Icon.code, "Export anywhere", "Copy CSS variables, a Tailwind config or JSON. Everything stays in your browser."],
              ].map(([icon, title, text]) => (
                <li key={title}>
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-brand ring-1 ring-line">
                    {icon}
                  </span>
                  <h3 className="mt-3 text-sm font-bold">{title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{text}</p>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          /* ---------- Workspace ---------- */
          <div className="grid gap-6 lg:grid-cols-[320px_1fr] lg:items-start">
            {/* Sidebar */}
            <aside className="space-y-6 lg:sticky lg:top-24">
              <Card title="Image">
                <img
                  src={imageSrc}
                  alt="Uploaded"
                  className="max-h-64 w-full rounded-lg bg-canvas object-contain"
                />
                <p className="mt-3 truncate text-sm font-semibold" title={fileName}>
                  {fileName}
                </p>
              </Card>
              <Card title="Settings">
                <label className="block text-sm font-semibold" htmlFor="count">
                  Number of colors
                </label>
                <div className="mt-3 flex items-center gap-3">
                  <input
                    id="count"
                    type="range"
                    min="3"
                    max="10"
                    value={count}
                    onChange={(e) => setCount(+e.target.value)}
                    className="w-full"
                  />
                  <span className="w-6 text-right text-sm font-bold tabular-nums">{count}</span>
                </div>
              </Card>
            </aside>

            {/* Main */}
            <div className="min-w-0 space-y-6">
              <Card title="Palette">
                <div className="flex h-20 overflow-hidden rounded-xl ring-1 ring-black/5">
                  {colors.map((c) => (
                    <button
                      key={c.hex}
                      onClick={() => copy(c.hex, c.hex)}
                      style={{ background: c.hex, flexGrow: Math.max(c.share, 0.06) }}
                      className="min-w-0 flex-1 transition-[flex-grow] hover:brightness-95"
                      aria-label={`Copy ${c.hex}`}
                      title={c.hex}
                    />
                  ))}
                </div>

                <ul className="mt-4 divide-y divide-line">
                  {colors.map((c) => {
                    const text = readableOn(c.rgb);
                    const ratio = contrast(c.rgb, text);
                    const rating = ratingFor(ratio);
                    return (
                      <li key={c.hex} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                        <span
                          className="h-10 w-10 shrink-0 rounded-lg ring-1 ring-black/10"
                          style={{ background: c.hex }}
                        />
                        <div className="min-w-[7rem]">
                          <p className="text-sm font-bold tabular-nums">{c.hex.toUpperCase()}</p>
                          <p className="text-xs text-muted">{Math.round(c.share * 100)}% of image</p>
                        </div>
                        <p className="hidden flex-1 text-xs text-muted tabular-nums md:block">
                          rgb({c.rgb.join(", ")})
                          <br />
                          hsl({c.hsl[0]}, {c.hsl[1]}%, {c.hsl[2]}%)
                        </p>
                        <span
                          className={`ml-auto rounded-md px-2 py-1 text-xs font-semibold ${rating.cls}`}
                          title={`Text on this color: ${ratio.toFixed(1)}:1 contrast`}
                        >
                          {rating.label} {ratio.toFixed(1)}:1
                        </span>
                        <button
                          onClick={() => copy(c.hex, c.hex)}
                          className="flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold hover:bg-canvas"
                          aria-label={`Copy ${c.hex}`}
                        >
                          {copied === c.hex ? Icon.check : Icon.copy}
                          {copied === c.hex ? "Copied" : "Copy"}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </Card>

              <div className="grid gap-6 xl:grid-cols-2">
                <Card
                  title="Theme preview"
                  action={
                    <Segmented
                      label="Theme mode"
                      value={mode}
                      onChange={setMode}
                      options={[
                        ["light", "Light"],
                        ["dark", "Dark"],
                      ]}
                    />
                  }
                >
                  <div
                    className="overflow-hidden rounded-xl ring-1 ring-black/10"
                    style={{ background: theme.surface, color: theme.text }}
                  >
                    <div
                      className="flex items-center gap-1.5 px-4 py-2.5"
                      style={{ background: theme.panel }}
                    >
                      {[0, 1, 2].map((i) => (
                        <span key={i} className="h-2.5 w-2.5 rounded-full" style={{ background: theme.text, opacity: 0.25 }} />
                      ))}
                    </div>
                    <div className="p-6">
                      <span
                        className="inline-block rounded-full px-2.5 py-1 text-xs font-bold"
                        style={{ background: theme.accent, color: theme.onAccent }}
                      >
                        New
                      </span>
                      <p className="mt-3 text-2xl font-extrabold leading-tight">Your image, as an interface</p>
                      <p className="mt-2 text-sm leading-relaxed opacity-75">
                        Every color here comes from your picture, with text chosen to stay readable.
                      </p>
                      <div className="mt-4 rounded-lg p-3 text-sm" style={{ background: theme.panel }}>
                        Panels blend the surface and text colors.
                      </div>
                      <button
                        className="mt-4 rounded-lg px-4 py-2 text-sm font-bold"
                        style={{ background: theme.accent, color: theme.onAccent }}
                      >
                        Get started
                      </button>
                    </div>
                  </div>
                </Card>

                <Card
                  title="Export"
                  action={
                    <Segmented
                      label="Export format"
                      value={format}
                      onChange={setFormat}
                      options={[
                        ["css", "CSS"],
                        ["tailwind", "Tailwind"],
                        ["json", "JSON"],
                      ]}
                    />
                  }
                >
                  <pre className="max-h-72 overflow-auto rounded-xl bg-ink p-4 text-xs leading-relaxed text-slate-100">
                    {exportText}
                  </pre>
                  <button
                    onClick={() => copy(exportText, "export")}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-dark"
                  >
                    {copied === "export" ? Icon.check : Icon.copy}
                    {copied === "export" ? "Copied to clipboard" : "Copy code"}
                  </button>
                </Card>
              </div>
            </div>
          </div>
        )}

        {error && (
          <p role="alert" className="mx-auto mt-6 max-w-2xl rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
            {error}
          </p>
        )}
      </main>

      <footer className="border-t border-line py-6 text-center text-sm text-muted">
        Your images are processed in your browser and never uploaded.
      </footer>
    </div>
  );
}