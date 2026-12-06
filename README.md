# G1263 – Geode Catoptric

A web-based 2D optical puzzle game set inside luminous crystalline geode hollows. Players tilt quartz-facet parabolic reflectors to guide and concentrate sunbeams onto solar receivers under a strict move budget while navigating pass-through nodes, locked relays, and moving resonant crystal shards.

---

## Screenshots

| Main Menu | Level Selection |
| :---: | :---: |
| ![Main Menu](assets/images/main-menu.png) | ![Level Select](assets/images/level-select.png) |

| Level 1 – First Reflection | Level 5 – Geode Master |
| :---: | :---: |
| ![Level 1 Gameplay](assets/images/level-1-gameplay.png) | ![Level 5 Gameplay](assets/images/level-5-gameplay.png) |

| Level Victory | Campaign Completion |
| :---: | :---: |
| ![Victory Screen](assets/images/victory-screen.png) | ![Campaign Completion](assets/images/campaign-complete.png) |

---

## Game Features

- **Five Progressive Puzzle Chambers:** Unique layouts progressing from a two-mirror tutorial (Level 1) to multi-receiver, locked-relay, and moving-shard challenges (Levels 2–5).
- **Real-Time Raycast Light Propagation:** Continuous multi-bounce beam calculation with glowing golden light paths and impact flares.
- **Adjustable Quartz Reflectors:** Smooth selection and `5°` discrete tilt controls with configurable minimum/maximum angle limits and locked relay mirrors.
- **Solar Receiver Activation:** Supports both terminal absorbing receivers and translucent pass-through (`[PASS]`) nodes that must all be energized simultaneously.
- **Strict Move Budgets & Exact-Match Refunds:** Only accepted rotations spend a move; aligning a beam within the receiver's exact center tolerance awards `+1` move refund (once per receiver per attempt, capped at the initial budget).
- **Moving Resonant Crystal Shards:** Crimson crystal obstacles oscillating horizontally, vertically, diagonally, or in circular orbits that intercept beams on contact, paired with a `0.45s` stability lock and bounded `4.5s` obstruction resolution rule.
- **Synthesized Native Web Audio:** Original crystalline sound effects generated at runtime using the Web Audio API with persistent mute controls.
- **Persistent Progression:** Level unlocks, completions, and sound preferences persist safely in `localStorage`.
- **Responsive & Accessible Layout:** Fixed `960 × 540` (16:9) logical Canvas scaling across desktop, laptop, tablet, and mobile viewports with keyboard focus rings, non-color status badges, and `prefers-reduced-motion` support.

---

## Technology Stack

- **HTML5** (Semantic structure & Canvas element)
- **CSS3** (Custom properties, glassmorphic geode theme, responsive grids, keyframe transitions)
- **Vanilla JavaScript** (Classic deferred ES6+ modules under `window.GeodeCatoptric`)
- **HTML5 2D Canvas API** (8-layer cached rendering pipeline)
- **Web Audio API** (Synthesized sound effects without external audio assets)
- **`localStorage`** (Client-side progression & audio preference persistence)

No external frameworks, npm runtime packages, CDNs, or backend servers are required.

---

## Installation and Running Instructions

1. **Clone the repository:**
   ```bash
   git clone https://github.com/lakshyaasiva-coder/G1263-Geode-Catoptric.git
   ```
2. **Open the project folder:**
   ```bash
   cd G1263-Geode-Catoptric
   ```
3. **Launch the game:**
   Double-click `index.html` to open it directly in a modern web browser (Google Chrome, Microsoft Edge, or Mozilla Firefox). No build step or local server is required.

---

## Gameplay Controls

| Input Method | Action | Control |
| :--- | :--- | :--- |
| **Mouse / Touch** | Select a reflector | Click or tap directly on a reflector |
| **Mouse / Touch** | Tilt selected reflector | Click **⟲ -5°** or **+5° ⟳** buttons |
| **Mouse / Touch** | Switch reflector | Click **Next Reflector** |
| **Keyboard** | Tilt anticlockwise / clockwise | `ArrowLeft` / `A` and `ArrowRight` / `D` |
| **Keyboard** | Cycle interactive reflectors | `C` (or `Tab` when Canvas is focused) |
| **Keyboard** | Restart active level | `R` |
| **Keyboard** | Pause / Resume / Menu Back | `Escape` |

*(Note: Selecting reflectors, hitting rotation limits, or clicking locked reflectors does not spend moves.)*

---

## Level Overview

| Level | Name | Difficulty | Move Budget | Reflectors | Receivers | Resonant Shards |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: |
| **1** | First Reflection | Easy | 8 | 2 | 1 | 0 |
| **2** | Resonant Crystals | Medium | 10 | 3 | 1 | 1 |
| **3** | Multiple Receivers | Medium | 12 | 3 | 2 | 0 |
| **4** | Crystal Maze | Hard | 12 | 4 *(1 locked)* | 2 | 2 |
| **5** | Geode Master | Expert | 18 | 4 | 3 | 2 |

---

## Project Folder Structure

```text
G1263-Geode-Catoptric/
├── index.html                  # Semantic HTML5 entry point, Canvas, HUD, and overlays
├── README.md                   # Project documentation
├── .gitignore                  # OS, IDE, and temp file exclusions
├── css/
│   └── style.css               # Geode color palette, responsive layout, animations
├── js/
│   ├── objects.js              # Seeded environment, source, reflector, receiver & shard factories
│   ├── physics.js              # 2D vector math, raycasting, reflection, receiver & shard collision
│   ├── levels.js               # Data-driven configurations for Levels 1–5
│   ├── renderer.js             # 8-layer HTML5 Canvas renderer with static layer caching
│   ├── audio.js                # Native Web Audio API synthesizer and mute controls
│   ├── controls.js             # Mouse, touch, and keyboard input handling
│   ├── ui.js                   # Screen state overlays, HUD updates, and Level Select cards
│   ├── game.js                 # Central state machine, move budget, refund ledger & game loop
│   └── main.js                 # Canvas setup, 16:9 resizing & application bootstrap
└── assets/
    ├── audio/                  # Reserved directory (Web Audio synthesis used at runtime)
    └── images/                 # Gameplay screenshots referenced in README
        ├── main-menu.png
        ├── level-select.png
        ├── level-1-gameplay.png
        ├── level-5-gameplay.png
        ├── victory-screen.png
        └── campaign-complete.png
```

---

## System Architecture

- **`main.js`** — Initializes the `960 × 540` Canvas, preserves responsive 16:9 sizing, initializes `Renderer`, and boots `Game`.
- **`game.js`** — Owns the central state machine (`MAIN_MENU`, `LEVEL_SELECT`, `HOW_TO_PLAY`, `PLAYING`, `PAUSED`, `VICTORY`, `DEFEAT`, `CAMPAIGN_COMPLETE`), move budget, once-per-receiver exact-match refund ledger, stability/obstruction fairness timers, and `localStorage` persistence.
- **`objects.js`** — Defines deterministic seeded cavern generation (`createSeededRng`), decorative crystal facets, particles, `SunlightSource`, `BeamSegment`, `Reflector`, `SolarReceiver`, and `ResonantShard`.
- **`physics.js`** — Pure mathematical engine handling 2D vector operations, ray-bounds, ray-segment, ray-circle intersections, reflection vectors, multi-bounce propagation, receiver evaluation, and `runValidationSuite()`.
- **`renderer.js`** — 8-layer Canvas pipeline caching static cavern backgrounds and foreground vignettes offscreen, rendering gameplay optics, and running a single clamped delta-time `requestAnimationFrame` loop.
- **`controls.js`** — Converts viewport mouse/touch events into `960 × 540` logical coordinates, performs reflector hit detection, and handles repeat-guarded keyboard shortcuts.
- **`levels.js`** — Stores immutable level definitions and returns deep-cloned runtime chamber configurations.
- **`ui.js`** — Manages single-overlay visibility, keyboard focus safety, dynamic Level Select cards, HUD indicators, and summary overlays.
- **`audio.js`** — Lazily initializes a Web Audio `AudioContext` on user interaction and synthesizes cooldown-guarded UI and gameplay cues.

---

## Optical Physics

Light propagation computes each ray $P(t) = \mathbf{O} + t\mathbf{D}$ against chamber boundaries, reflectors, absorbing receivers, and active resonant shards, selecting the nearest positive intersection.

When a ray approaches the front reflective face of a quartz mirror ($\mathbf{D} \cdot \mathbf{N} < -\epsilon$), its reflected direction $\mathbf{R}$ is computed using the 2D law of reflection:

$$\mathbf{R} = \mathbf{D} - 2(\mathbf{D} \cdot \mathbf{N})\mathbf{N}$$

where $\mathbf{D}$ is the normalized incoming beam direction and $\mathbf{N}$ is the normalized surface normal.

> **Optical Model Disclosure:** Reflectors feature a parabolic-inspired crystalline cradle visual design, while optical collision and reflection calculations use a clearly defined effective flat reflective chord centered at the reflector pivot rather than physically exact curved-caustic ray tracing.

---

## Testing and Validation

- **Mathematical & Optical Validation (`GeodeCatoptric.Physics.runValidationSuite()`):** **32 / 32** assertions passed in headless Microsoft Edge and Google Chrome, verifying vector operations, zero-length/`NaN` guards, ray-boundary intersections, mirror reflections, multi-bounce chaining, infinite-loop caps, receiver exact-match tolerances, and resonant shard blocking.
- **Automated Regression Suite:** **15 / 15** checks passed in headless Microsoft Edge and Google Chrome across `1920×1080`, `1366×768`, `1024×768`, `768×1024`, `390×844`, and `360×800` viewport configurations—verifying corrupted `localStorage` recovery, all 5 level solutions, `Continue` progression, refund exploit prevention, accurate logical coordinate mapping, zero horizontal overflow, and zero uncaught page errors.

---

## Deployment (GitHub Pages)

This project is structured for static hosting with relative paths and `index.html` at the repository root:

1. Push all commits on `main` to GitHub.
2. Open the repository on GitHub and go to **Settings → Pages**.
3. Under **Build and deployment**, select **Deploy from a branch**, choose **`main`** and **`/ (root)`**, and click **Save**.
4. Once GitHub Pages builds, the expected site URL is:
   `https://lakshyaasiva-coder.github.io/G1263-Geode-Catoptric/`

---

## Known Limitations

- **Simplified Parabolic Model:** Reflectors simulate an effective flat optical chord with parabolic visual styling rather than curved focal-point ray optics.
- **Desktop & Mobile Touch Tilt Controls:** Reflectors tilt via discrete `5°` clicks/keys/buttons rather than freehand continuous drag rotation to preserve deterministic puzzle solvability under strict move budgets.
- **Browser Support Verified:** Automated checks ran in headless Microsoft Edge and Google Chrome on Windows via `file://`; Mozilla Firefox and live remote GitHub Pages hosting require manual verification after pushing.

---

## Credits

Developed as a college-assigned web-based 2D puzzle game project (**G1263 – Geode Catoptric**) using pure HTML5, CSS3, Vanilla JavaScript, HTML5 Canvas, and Web Audio APIs.
