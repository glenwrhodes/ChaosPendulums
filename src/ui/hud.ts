import { INTEGRATORS, type Integrator } from "../physics/doublePendulum";
import type { EnergyDrift } from "../physics/ensemble";
import { driftMeter, formatDrift } from "./format";

export interface HudState {
  method: Integrator;
  drift: EnergyDrift;
  t: number;
  n: number;
  speed: number;
  paused: boolean;
}

/** Meter colour by worst drift: green while tiny, amber, then red. */
function meterColor(x: number): string {
  if (x < 1e-6) return "#3dff9a";
  if (x < 1e-3) return "#ffd23d";
  return "#ff4d3d";
}

/** The on-screen readout. Only touches the DOM when a value's text changes. */
export class Hud {
  private readonly el = {
    method: document.getElementById("hud-method")!,
    max: document.getElementById("hud-max")!,
    mean: document.getElementById("hud-mean")!,
    bar: document.getElementById("hud-bar")!,
    t: document.getElementById("hud-t")!,
    n: document.getElementById("hud-n")!,
  };
  private last: Record<string, string> = {};

  private set(key: keyof Hud["el"], text: string): void {
    if (this.last[key] === text) return;
    this.last[key] = text;
    this.el[key].textContent = text;
  }

  update(s: HudState): void {
    this.set("method", INTEGRATORS[s.method].label);
    this.el.method.classList.toggle("euler", s.method === "euler");
    this.set("max", formatDrift(s.drift.max));
    this.set("mean", formatDrift(s.drift.mean));
    const note = s.paused ? " · paused" : s.speed !== 1 ? ` · ${s.speed}×` : "";
    this.set("t", `${s.t.toFixed(2)} s${note}`);
    this.set("n", String(s.n));
    const width = `${(driftMeter(s.drift.max) * 100).toFixed(1)}%`;
    if (this.last.bar !== width) {
      this.last.bar = width;
      this.el.bar.style.width = width;
      this.el.bar.style.background = meterColor(s.drift.max);
      this.el.bar.style.color = meterColor(s.drift.max);
    }
  }
}
