# MAPEO — Interactive 3D Weather Dashboard

> A premium weather experience built on a real-time spinning Earth. Search any city, explore the globe, and read the forecast — all in one immersive interface.

![Tech Stack](https://img.shields.io/badge/Three.js-WebGL-blue?logo=threedotjs) ![Tailwind](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss) ![Vanilla JS](https://img.shields.io/badge/JavaScript-ES6%2B-F7DF1E?logo=javascript) ![Chart.js](https://img.shields.io/badge/Chart.js-4.x-FF6384?logo=chartdotjs)

---

## ✨ What it is

MAPEO is a single-page weather dashboard that pairs an interactive **WebGL Earth** with a real-time **weather panel**. The left side is a living, rotatable 3D globe; the right side shows current conditions, an hourly forecast strip, and an 8-day temperature chart.

---

## 🖥️ Tech Stack

| Layer | Technology |
|---|---|
| 3D Engine | **Three.js** (WebGL) |
| Styling | **Tailwind CSS v4** |
| Logic | **Vanilla JavaScript** (ES6+ modules) |
| Charts | **Chart.js 4** |
| Data *(planned)* | OpenWeatherMap REST API |
| Animations *(planned)* | GSAP (GreenSock) |

---

## 🌍 Globe Features

- **SphereGeometry(5, 64, 64)** — high-resolution mesh
- **Blue Marble texture** — NASA high-res Earth surface
- **Bump map** — physical terrain relief
- **Cloud layer** — semi-transparent overlay sphere
- **Fresnel atmosphere** — custom GLSL shader with additive blending creates a physically-accurate blue atmospheric rim (bright on the silhouette edge, invisible at the centre)
- **Star field** — 1 200 randomised point particles
- **Interactive controls** — click-drag & touch to rotate, scroll-wheel to zoom, UI `+`/`−` buttons wired to the camera
- **Responsive** — `ResizeObserver` keeps the canvas in sync with container size

---

## 📱 Responsive Design

| Breakpoint | Layout |
|---|---|
| ≥ 1024 px (Desktop) | Two-column: globe left · weather panel right |
| 768 – 1023 px (Tablet) | Single column stacked, globe at 50 vh |
| < 768 px (Phone) | Compact single column, globe at 35 vh |

---

## 🗂️ Project Structure

```
MAPEO/
├── index.html          # Shell — markup, responsive CSS, importmap
├── source/
│   ├── main.js         # Three.js globe + all UI logic (ES module)
│   └── input.css       # Tailwind entry point
└── public/
    └── output.css      # Tailwind compiled output
```

---

## 🚀 Getting Started

```bash
# Install dependencies
npm install

# Compile Tailwind (watch mode)
npx @tailwindcss/cli -i ./source/input.css -o ./public/output.css --watch

# Serve locally (e.g. with VS Code Live Server on port 5500)
# then open http://localhost:5500
```

> **Requires** a local HTTP server — ES modules don't run from `file://`.

---

## 🔭 Roadmap — Features to Reach Senior Level

The following features would elevate MAPEO from a portfolio project to a production-grade, senior-engineer application.

### 🌐 1. Real API Integration (OpenWeatherMap)
- Replace all mock data with live calls to the [OpenWeatherMap API](https://openweathermap.org/api)
- Debounced city search with autocomplete (`/geo/1.0/direct`)
- Current conditions, hourly, and 8-day endpoints
- Graceful error states (rate limit, network failure, unknown city)
- Cache layer (e.g. `Map` + TTL) to avoid redundant requests

### 🗺️ 2. Globe Click-to-Search
- Implement a ray-caster (`THREE.Raycaster`) so clicking anywhere on the globe converts the 3D hit-point back to latitude/longitude and auto-fetches the weather for that location
- Animate the camera to smoothly orbit to the clicked city

### ✈️ 3. GSAP Transition Animations
- Smooth camera fly-to animation when a city is searched
- Weather card entrance animations when data updates
- `ScrollTrigger` to reveal forecast sections on mobile scroll

### 🌑 4. Day/Night Terminator Shader
- Add a second texture pass (city lights at night) and a GLSL shader that blends between day and night textures based on the real-time Sun position (calculated from UTC date)
- Gives a scientifically accurate day/night split on the globe

### 📍 5. Location Markers on the Globe
- Render searched cities as glowing `THREE.Sprite` billboards pinned to the globe surface
- Show a tooltip card on hover using `renderer.domElement` mouse coordinates mapped to world space

### 🔒 6. Backend Proxy + API Key Security
- Move the OpenWeatherMap API key to a lightweight **Node.js / Edge Function** proxy (e.g. Vercel Serverless Function)
- Prevents key exposure in client-side code — a baseline security requirement for any production app

### 📊 7. Advanced Charts & Data Visualisation
- Replace the static Chart.js strip with animated SVG/Canvas charts using **D3.js**
- Wind rose diagram, UV index gauge, precipitation probability bar
- Transition animations between data states with `d3-transition`

### 🌩️ 8. Weather Particle System
- GLSL-based particle system to visualise rain, snow, or fog over the globe
- Uses `THREE.Points` with a custom vertex shader that moves particles along a gravity vector derived from the current wind speed/direction data

### 🌍 9. PWA + Offline Support
- Service Worker caching (`Cache-First` for assets, `Network-First` for API calls with stale-while-revalidate fallback)
- Web App Manifest for install-to-homescreen on mobile
- Last-known weather shown offline with a banner indicating staleness

### 🧪 10. Test Suite & CI
- Unit tests for data-transform utilities (`vitest`)
- Visual regression tests for the globe render (Playwright screenshot diff)
- GitHub Actions pipeline: lint → test → deploy to Vercel on push to `main`

---

## 📄 License

MIT — feel free to fork, extend, and build on it.
