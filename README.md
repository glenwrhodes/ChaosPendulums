# Chaos Pendulums

[![CI](https://github.com/glenwrhodes/ChaosPendulums/actions/workflows/ci.yml/badge.svg)](https://github.com/glenwrhodes/ChaosPendulums/actions/workflows/ci.yml)

Three hundred double pendulums released from starting angles that differ by one millionth of a radian in total.
For the first seven seconds they swing as a single white-hot pendulum. Then the tiny difference grows about
tenfold every one and a half seconds, and the white trail tears open into a rainbow fan that fills the whole bowl.

TypeScript, an HTML canvas and Vite. The physics is a fourth-order Runge-Kutta (RK4) integrator with an on-screen
energy check, so you can see that the chaos is real and not numerical error.

![300 pendulums fanning out into rainbow sheets of neon trails](docs/hero.png)

## Quick start

```sh
npm start
```

That installs dependencies on the first run, starts the Vite dev server and prints a local URL to open.
It needs Node.js 22.12 or newer.

## What you are looking at

| Time | What happens |
| --- | --- |
| 0 to 7 s | All 300 pendulums overlap and add up to one white pendulum with a white trail. |
| 7 to 9 s | The two ends of the range separate by a few centimetres; colour fringes appear along the arms and trail. |
| 9 to 11 s | The trail opens into rainbow sheets, red at one end of the range and violet at the other. |
| 11 s on | The fan fills the bowl the starting energy allows, and every pendulum follows its own path. |

The readout in the top left shows how far each pendulum's total energy has drifted from its value at the start:
about 3 × 10⁻⁸ after 10 seconds with RK4. Press **E** to swap in plain Euler steps at the same step size and watch the
drift run away (21% after 10 seconds); the extra energy even carries the pendulums over the top of the bowl.

The graph (press **G**) plots how wide the fan is over time on a log scale: a straight climb while the pendulums
split, then a flat line once they are fully mixed. The fitted slope is printed underneath, about ×10 every 1.6 s.

![The readout, controls panel and fan-width graph](docs/panels.png)

## Controls

The panel in the top right:

| Control | Range | Effect |
| --- | --- | --- |
| count | 1 to 600 | Number of pendulums. Restarts the run. |
| spread | 10⁻¹² to 10⁻² rad | Total range of the upper starting angle across all pendulums. Restarts the run. |
| speed | 0.1× to 3× | Simulation speed. Takes effect immediately. |
| trail | off to 6 s | Trail length. Shorter trails keep the colours readable once the fan is fully open. |
| method | RK4 or Euler | Integrator. Restarts the run so the drift readout starts from zero. |
| Pause, Reset, Graph | | Pause or play, restart from the beginning, show or hide the fan-width graph. |

### Keys

| Key | Action |
| --- | --- |
| Space | Pause or play |
| R | Restart from the beginning |
| E | Switch between RK4 and Euler (restarts) |
| G | Show or hide the fan-width graph |
| H | Hide every panel and the mouse cursor for clean shots; press again to bring them back |

### URL parameters

Every setting can be given in the URL, and the address bar updates as you change things, so a copied URL
reproduces the exact setup. Only values that differ from the default are written.

| Parameter | Default | Values |
| --- | --- | --- |
| `n` | `300` | Number of pendulums, 1 to 600 |
| `spread` | `1e-6` | Starting-angle range in radians, `1e-12` to `1e-2` |
| `speed` | `1` | `0.05` to `4` |
| `trail` | `2.5` | Trail length in seconds, `0` (off) to `6` |
| `method` | `rk4` | `rk4` or `euler` |
| `paused` | off | `1` starts paused |
| `graph` | off | `1` shows the fan-width graph |
| `clean` | off | `1` starts with every panel and the cursor hidden |

For example, `?n=100&trail=0.75&graph=1` or `?clean=1&paused=1`.

## Recording

The simulation advances only from `requestAnimationFrame` timestamps, in fixed steps of 1/600 s. A recording
script that controls the clock gets exactly the same frames every time. With Playwright:

```js
await page.clock.install({ time: 0 });
await page.clock.pauseAt(1000); // without this, real time leaks in on top of runFor()
await page.goto("http://localhost:5173/?clean=1");
await page.clock.runFor(10_000); // ten seconds of simulation
await page.screenshot({ path: "frame.png" });
```

The page exposes its live state on `window.chaos` for scripts to read:

| Field | Meaning |
| --- | --- |
| `t`, `steps`, `h` | Simulation time in seconds, steps taken, step size |
| `settings` | Current settings, as in the URL table |
| `state`, `energy` | Angles, angular velocities and energy of pendulum 0 |
| `pendulums` | The same for every pendulum |
| `separation` | Distance between the lower bobs of the first and last pendulum, metres |
| `drift` | `{ max, mean }` relative energy drift since the start |
| `fanWidth`, `growthRate` | Latest fan width in radians and the fitted growth rate per second |
| `trailPoints`, `frameMs` | Points held per trail, CPU time of the last frame in ms |

## Scripts

| Command | What it does |
| --- | --- |
| `npm start` | Install if needed, then run the dev server |
| `npm test` | Unit tests (Vitest) |
| `npm run typecheck` | TypeScript type-check |
| `npm run build` | Type-check and production build into `dist/` |
| `npm run shot -- out.png 1280 720 "graph=1" "3,9,16"` | Headless screenshots at chosen simulation times, with `window.chaos` printed for each |
| `npm run perf -- 1920 1080 0,9,14` | Headless frame-cost measurement at chosen simulation times |

`shot` and `perf` drive the Chrome already installed on the machine through `playwright-core`, headless, and
shut everything down when they finish.

## How it works

- **Physics** (`src/physics`). Ideal double pendulum: point masses of 1 kg on massless 1 m rods, g = 9.81 m/s².
  The equations of motion are stepped with classic RK4 at 600 Hz. All pendulums live in flat `Float64Array`s, and
  each one is stepped by the same function as a single pendulum, so the ensemble is bit-for-bit identical to
  running them one at a time.
- **Energy check.** Each pendulum's energy at the start is the baseline; the readout shows the worst and mean
  relative drift every frame.
- **Fan width** (`src/physics/spread.ts`). The RMS spread of the lower-arm angles about their circular mean, so whole
  flips don't count. It levels off near π/√3 when the angles are scattered round the circle. The growth rate is a
  least-squares fit to the upper envelope of its straight stretch.
- **Rendering** (`src/render`). Canvas 2D with additive blending, so overlapping pendulums sum to white and split into
  their own colours as they separate. Neighbouring colours are batched into about 60 paths. Trails are drawn
  incrementally: each new 1/60 s segment is drawn once into one of about ten offscreen layers, and the layers fade
  with age, so the cost per frame does not grow with trail length.
- **Tests.** Unit tests cover the core logic: equations of motion, RK4's fourth-order convergence, energy
  conservation, chaos, the ensemble, Euler, the fixed time step, trails, the fan-width measure and fit, and the
  settings and URL handling.

## Project layout

```
src/
  main.ts       wiring: settings, simulation loop, rendering, keys, window.chaos
  physics/      equations of motion, RK4 and Euler, ensemble, energy, fan width
  sim/          fixed time step, trail buffers and layer schedule, time series and growth fit
  render/       lab background, pendulums, palette, incremental trail layers
  ui/           readout, controls panel, graph, settings and URL, formatting, panel scaling
scripts/        headless screenshot and performance tools
.github/        CI: type-check, tests and build on every push and pull request
```

---

© 2026 Tiny Moosh Games Inc.
