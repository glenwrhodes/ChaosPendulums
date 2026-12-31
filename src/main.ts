import { drawBackground, drawMount, drawPendulum, makeView, type PendulumPose } from "./render/scene";

const canvas = document.getElementById("stage") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;

// Starting pose (no physics yet): upper rod raised high, lower rod dropping back.
const pose: PendulumPose = { theta1: 2.2, theta2: -0.5, L1: 1, L2: 1 };

let cssW = 0;
let cssH = 0;

function resize(): void {
  const dpr = window.devicePixelRatio || 1;
  cssW = window.innerWidth;
  cssH = window.innerHeight;
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function render(): void {
  const view = makeView(cssW, cssH, pose.L1 + pose.L2);
  drawBackground(ctx, view);
  drawMount(ctx, view);
  drawPendulum(ctx, view, pose);
}

// All drawing happens inside requestAnimationFrame so a recording harness
// that controls rAF timestamps also controls every frame.
let pending = false;
function requestRender(): void {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => {
    pending = false;
    render();
  });
}

resize();
requestRender();
window.addEventListener("resize", () => {
  resize();
  requestRender();
});
