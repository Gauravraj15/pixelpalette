# 🎨 PixelPalette

Extract color palettes from any image and export them as CSS, Tailwind or JSON.
Everything runs in your browser, with no backend.

**Live demo:** [your-vercel-link]

![PixelPalette screenshot](./screenshot.png)

## Features

- **Dominant colors:** finds the main colors in any image using k-means clustering
- **Color details:** HEX, RGB, HSL and the share of the image each color covers
- **Contrast check:** shows WCAG ratings (AA / AAA) for text on each color
- **Theme preview:** see your palette applied to a UI in light and dark mode
- **Export:** copy CSS variables, a Tailwind config or JSON in one click
- **Easy input:** drag and drop, browse, or paste an image with Ctrl+V
- **Private:** images are processed in your browser and never uploaded

## Tech Stack

- React 18
- Vite
- Tailwind CSS 4
- Canvas API

## Getting Started

You need Node.js 18 or newer.

```bash
git clone https://github.com/Gauravraj15/PixelPalette.git
cd PixelPalette
npm install
npm run dev
```

Open http://localhost:5173 in your browser.

## Build for Production

```bash
npm run build
```

The output goes to the `dist` folder. You can deploy it to Vercel, Netlify or Render (as a static site).

## How It Works

1. The image is drawn on a small hidden canvas (scaled down for speed).
2. Pixel colors are read with `getImageData()`.
3. K-means clustering groups similar colors and ranks them by size.
4. A light or dark theme is built from the palette, with text colors chosen for readable contrast.

## Project Structure

```
src/
├── App.jsx          # UI
├── index.css        # Tailwind theme and base styles
├── main.jsx         # Entry point
└── lib/
    ├── extract.js   # Pixel reading and k-means
    ├── theme.js     # Theme builder and export formats
    └── color.js     # Color conversion and contrast helpers
```

## Roadmap

- [ ] Save and share palettes
- [ ] Export as an image or PDF
- [ ] Color-blindness preview
- [ ] Pick a color from a point on the image

## Author

**Gaurav Raj**
GitHub: [@Gauravraj15](https://github.com/Gauravraj15)
LinkedIn: [your-linkedin-link]

## License

MIT