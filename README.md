# G1031: Geyser Alembic

**G1031: Geyser Alembic** is a single-screen 2D HTML5 Canvas strategy game built exclusively with **HTML5**, **CSS3**, **Vanilla JavaScript**, and the **HTML5 Canvas API** (no external game engines or frameworks).

Operate vent-steam alembic rigs across five increasingly volatile geothermal geyser basins. Balance incoming steam flow, pressure surges, ambient expansion/contraction cycles, and temporary eruption pipe blockages to condense vapor into pure elixirs without overheating and shattering any flask.

---

## Playable Levels

1. **Level 1 – Emerald Springs** *(Beginner)*: Peaceful emerald valley with waterfalls and wooden bridges. 1 Alembic rig, 1 geyser vent, stable ambient temp. Objective: **1 Pure Elixir (>= 75% purity)**.
2. **Level 2 – Crystal Caverns** *(Easy-Med)*: Underground turquoise & violet crystal cave. 2 Alembic rigs, 2 geysers, active **Expansion & Contraction** thermal cycles. Objective: **2 Pure Elixirs (>= 78% purity)**.
3. **Level 3 – Inferno Basin** *(Medium)*: Volcanic lava landscape. 2 Alembic rigs, 3 geysers with switchable junction valves, **Eruption Pressure Cycles**, and temporary route blockages. Objective: **3 Pure Elixirs (>= 80% purity)**.
4. **Level 4 – Forgotten Alchemy Works** *(Med-Hard)*: Ancient copper-and-bronze workshop. 3 interconnected Alembic rigs sharing a manifold, thermal cycles, and blocked pipes. Objective: **4 Pure Elixirs (>= 82% purity, >= 1 per rig)**.
5. **Level 5 – The Eternal Geyser** *(Final)*: Royal purple & golden geyser kingdom. 4 Alembic rigs, 4 volatile geysers, rapid thermal swings, strong eruption surges, and multi-route blockages. Objective: **6 Pure Elixirs (>= 84% purity, >= 1 per rig)**.

---

## Controls

| Input | Action |
| :--- | :--- |
| `W` / `Arrow Up` | Increase steam flow (`+5%`, hold for continuous) |
| `S` / `Arrow Down` | Decrease steam flow (`-5%`, hold for continuous) |
| `Spacebar` | Open relief valve to vent excess steam pressure |
| `C` | Engage cryo-cooling mist on the selected flask |
| `Mouse Click` | Select alembic machines, click route valve wheels to reroute, or use HUD controls |
| `1` – `4` / `Tab` | Quick-select Alembic machine `#1`–`#4` |
| `R` | Instant restart current level |
| `Esc` | Pause / Resume game |
| `M` | Mute / Unmute procedural Web Audio SFX |

---

## Project Structure

```text
Geyser-Alembic-2D-Game/
├── index.html
├── style.css
├── README.md
├── .gitignore
├── src/
│   ├── collision.js     # Rectangle and circle collision helpers
│   ├── levels.js        # Configurations & balance thresholds for Levels 1–5
│   ├── physics.js       # Steam flow, pressure, ambient/flask temp, condensation, purity, eruptions
│   ├── particles.js     # Steam plumes, cooling mist, droplets, sparks, & droplet-flask collisions
│   ├── audio.js         # Procedural Web Audio API sound synthesizer
│   ├── controls.js      # Keyboard & scaled mouse coordinate input bindings
│   ├── hud.js           # Dynamic HUD gauges, color indicators, & clickable HUD hitboxes
│   ├── character.js     # Aerin cartoon character sprite & state-driven animations
│   ├── engine.js        # requestAnimationFrame loop, 5 themed environments, & all 8 game screens
│   └── game.js          # GameController, state transitions, instant restart, & level unlock storage
└── assets/
    ├── characters/      # Aerin idle, working, victory, & overheat SVG sprites
    ├── backgrounds/     # Emerald Springs, Crystal Caverns, Inferno Basin, Alchemy Works, Eternal Geyser
    ├── machines/        # Alembic apparatus & geyser vent SVGs
    ├── effects/         # Steam plume SVG
    ├── ui/              # Gauges & UI icon SVGs
    └── sounds/          # Procedural Web Audio preset definitions
└── tests/
    └── run-tests.js     # Automated unit, physics, collision, render, & 5-level playthrough tests
```

---

## Running & Testing Locally

### Play in Browser
- **Option A (Direct):** Open `index.html` directly in Chrome, Edge, or Firefox (all scripts use a clean global namespace with zero ES-module CORS restrictions).
- **Option B (Local Server / VS Code Live Server):**
  ```bash
  python -m http.server 8080
  ```
  Then open `http://localhost:8080` in your browser.

### Run Automated Test Suite
Requires Node.js (v18+):
```bash
node tests/run-tests.js
```
The test suite verifies collision math, all 5 level configurations, steam/pressure/temperature simulation, venting and cooling recovery, overheating shatter vs. recovery, eruption route blockages & rerouting, particle droplet-flask absorption, purity degradation, instant restart, and full automated playthroughs winning Levels 1–5.

---

## Recommended 36-Commit GitHub History Plan

When committing this project incrementally to GitHub from your local terminal / VS Code Source Control, use the following 36 milestone commits:

1. `chore: initialize geyser alembic project structure and gitignore` (`.gitignore`)
2. `feat(ui): create base html5 single-screen canvas layout` (`index.html`)
3. `feat(ui): add responsive brass-framed viewport styling` (`style.css`)
4. `feat(assets): add geothermal basin background svg asset` (`assets/backgrounds/geothermal-basin.svg`)
5. `feat(assets): add alembic rig and steam plume svg assets` (`assets/sprites/alembic-rig.svg`, `assets/effects/steam-plume.svg`)
6. `feat(assets): add procedural audio preset specification` (`assets/sounds/sound-presets.json`)
7. `feat(collision): implement rectangle and circle collision helpers` (`src/collision.js`)
8. `feat(levels): configure level 1 the calm basin tutorial` (`src/levels.js` - L1)
9. `feat(levels): configure level 2 the shifting vents thermal cycles` (`src/levels.js` - L2)
10. `feat(levels): configure level 3 pressure rising eruptions and valves` (`src/levels.js` - L3)
11. `feat(levels): configure level 4 the broken network multi-rig manifold` (`src/levels.js` - L4)
12. `feat(levels): configure level 5 the grand eruption master basin` (`src/levels.js` - L5)
13. `feat(state): implement game state model and machine telemetry sync` (`src/physics.js`)
14. `feat(physics): implement steam flow and pressure simulation` (`src/physics.js`)
15. `feat(physics): implement ambient expansion-contraction and flask temperature simulation` (`src/physics.js`)
16. `feat(physics): implement condensation progress and elixir purity calculation` (`src/physics.js`)
17. `feat(physics): implement eruption pressure cycles and temporary route blockages` (`src/physics.js`)
18. `feat(physics): implement venting, cryo-cooling, and overheating shatter logic` (`src/physics.js`)
19. `feat(particles): implement steam, mist, spark, and droplet collision particle system` (`src/particles.js`)
20. `feat(audio): implement procedural web audio synthesizer for sfx and alerts` (`src/audio.js`)
21. `feat(hud): render top telemetry bar with score, ambient phase, and elixir count` (`src/hud.js`)
22. `feat(hud): render machine inspector panel with color-coded gauges and action buttons` (`src/hud.js`)
23. `feat(hud): add eruption warning banner, tutorial hints, and controls strip` (`src/hud.js`)
24. `feat(render): draw geothermal cavern backdrop and animated geyser vents` (`src/engine.js`)
25. `feat(render): render connecting steam pipes, interactive valve wheels, and blockage clamps` (`src/engine.js`)
26. `feat(render): draw alembic rigs, glass condensation tubes, and glowing elixir flasks` (`src/engine.js`)
27. `feat(screens): implement main menu and 5-level selection screen with unlock tracking` (`src/engine.js`)
28. `feat(screens): implement pause, level complete, game over, and final victory screens` (`src/engine.js`)
29. `feat(engine): implement requestAnimationFrame delta-time loop and event dispatch` (`src/engine.js`)
30. `feat(controls): implement keyboard shortcuts and scaled canvas mouse interactions` (`src/controls.js`)
31. `feat(game): implement game controller, instant restart, and localStorage progression` (`src/game.js`)
32. `test: add unit tests for collision detection and level configurations` (`tests/run-tests.js`)
33. `test: add 5-level playthrough simulations verifying physics, purity, and eruptions` (`tests/run-tests.js`)
34. `fix(physics): calibrate steam heat gain and immediate droplet absorption` (`src/physics.js`, `src/particles.js`)
35. `fix(hud): clamp objective and hint text widths to prevent top-bar overflow` (`src/hud.js`)
36. `docs: complete readme with gameplay guide, controls, and commit roadmap` (`README.md`)
