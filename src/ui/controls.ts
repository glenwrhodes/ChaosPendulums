import { formatSci } from "./format";
import type { Settings } from "./settings";

/** Speed slider stops (sim seconds per real second). */
export const SPEEDS = [0.1, 0.25, 0.5, 1, 1.5, 2, 3] as const;

const fmtSpeed = (x: number) => `${x}×`;
const fmtTrail = (x: number) => (x === 0 ? "off" : `${x} s`);
const fmtSpread = (x: number) => `${formatSci(x)} rad`;

/** Index of the stop closest to x. */
function nearest(stops: readonly number[], x: number): number {
  let best = 0;
  stops.forEach((s, i) => {
    if (Math.abs(s - x) < Math.abs(stops[best] - x)) best = i;
  });
  return best;
}

export interface ControlHandlers {
  change: (patch: Partial<Settings>) => void;
  reset: () => void;
}

/**
 * The controls panel. Sliders update their label while dragging and apply on
 * release (count, spread and trail rebuild things, so not on every pixel).
 */
export class Controls {
  private readonly $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  private readonly inCount = this.$<HTMLInputElement>("in-count");
  private readonly inSpread = this.$<HTMLInputElement>("in-spread");
  private readonly inSpeed = this.$<HTMLInputElement>("in-speed");
  private readonly inTrail = this.$<HTMLInputElement>("in-trail");
  private readonly out = {
    count: this.$<HTMLOutputElement>("out-count"),
    spread: this.$<HTMLOutputElement>("out-spread"),
    speed: this.$<HTMLOutputElement>("out-speed"),
    trail: this.$<HTMLOutputElement>("out-trail"),
  };
  private readonly btnRk4 = this.$<HTMLButtonElement>("btn-rk4");
  private readonly btnEuler = this.$<HTMLButtonElement>("btn-euler");
  private readonly btnPause = this.$<HTMLButtonElement>("btn-pause");
  private readonly btnReset = this.$<HTMLButtonElement>("btn-reset");
  private readonly btnGraph = this.$<HTMLButtonElement>("btn-graph");

  constructor(private readonly on: ControlHandlers) {
    const slider = (
      input: HTMLInputElement,
      read: () => number,
      label: (v: number) => void,
      apply: (v: number) => void,
    ) => {
      input.addEventListener("input", () => label(read()));
      input.addEventListener("change", () => {
        apply(read());
        input.blur(); // keep Space / R / E for the global shortcuts
      });
    };
    slider(
      this.inCount,
      () => Number(this.inCount.value),
      (v) => (this.out.count.textContent = String(v)),
      (v) => this.on.change({ count: v }),
    );
    slider(
      this.inSpread,
      () => 10 ** Number(this.inSpread.value),
      (v) => (this.out.spread.textContent = fmtSpread(v)),
      (v) => this.on.change({ spread: v }),
    );
    slider(
      this.inSpeed,
      () => SPEEDS[Number(this.inSpeed.value)],
      (v) => (this.out.speed.textContent = fmtSpeed(v)),
      (v) => this.on.change({ speed: v }),
    );
    slider(
      this.inTrail,
      () => Number(this.inTrail.value),
      (v) => (this.out.trail.textContent = fmtTrail(v)),
      (v) => this.on.change({ trail: v }),
    );

    const click = (b: HTMLButtonElement, fn: () => void) =>
      b.addEventListener("click", () => {
        fn();
        b.blur();
      });
    click(this.btnRk4, () => this.on.change({ method: "rk4" }));
    click(this.btnEuler, () => this.on.change({ method: "euler" }));
    click(this.btnPause, () => this.on.change({ paused: !this.paused }));
    click(this.btnReset, () => this.on.reset());
    click(this.btnGraph, () => this.on.change({ graph: !this.graph }));
  }

  private paused = false;
  private graph = false;

  /** Reflect the current settings in every control. */
  show(s: Settings): void {
    this.paused = s.paused;
    this.graph = s.graph;
    this.btnGraph.classList.toggle("on", s.graph);
    this.inCount.value = String(s.count);
    this.out.count.textContent = String(s.count);
    this.inSpread.value = String(Math.round(Math.log10(s.spread)));
    this.out.spread.textContent = fmtSpread(s.spread);
    this.inSpeed.value = String(nearest(SPEEDS, s.speed));
    this.out.speed.textContent = fmtSpeed(s.speed);
    this.inTrail.value = String(s.trail);
    this.out.trail.textContent = fmtTrail(s.trail);
    this.btnRk4.classList.toggle("on", s.method === "rk4");
    this.btnEuler.classList.toggle("on", s.method === "euler");
    this.btnEuler.classList.toggle("euler", s.method === "euler");
    this.btnPause.textContent = s.paused ? "Play" : "Pause";
    this.btnPause.classList.toggle("on", s.paused);
  }
}
