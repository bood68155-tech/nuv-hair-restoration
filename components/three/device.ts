import * as THREE from "three";

/** True when the browser draws 3D on the processor. The scene would freeze the page there, so the stills stay. */
export function drawsInSoftware(renderer: THREE.WebGLRenderer) {
  try {
    // Automated checks run without a graphics card and ask for the scene anyway.
    if (sessionStorage.getItem("nuv3d") === "on") return false;
  } catch { /* storage may be blocked */ }
  const gl = renderer.getContext();
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
}

const forced = () => {
  try { return sessionStorage.getItem("nuv3d") === "on"; } catch { return false; }
};

/** Lets the page answer clicks and scrolls between two heavy pieces of work. */
export const breathe = () => new Promise<void>((done) => setTimeout(done, 0));

/** Compiles every shader away from the page's own thread, where the browser can. */
export async function warm(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  await Promise.race([renderer.compileAsync(scene, camera), new Promise((done) => setTimeout(done, 12000))]);
}

export type Level = 0 | 1 | 2;

/** Watches the time between frames. Starts modest, goes up once if there is room, steps down when there is not. */
export class Pace {
  level: Level;
  private total = 0;
  private frames = 0;
  private skip = 12;
  private settled = false;

  constructor(start: Level, private top: Level) {
    this.level = start;
  }

  /** Takes one frame time in seconds. Says what to do about it. */
  take(lag: number): "stay" | "change" | "stop" {
    if (this.skip > 0) {
      this.skip -= 1;
      return "stay";
    }
    this.total += Math.min(1, lag);
    this.frames += 1;
    const mean = this.total / this.frames;
    if (this.frames >= 10 && mean > 0.036) {
      if (this.level === 0) {
        if (mean > 0.14 && this.frames >= 16 && !forced()) return "stop";
        if (this.frames > 60) this.reset(0);
        return "stay";
      }
      this.level = (this.level - 1) as Level;
      this.settled = true;
      this.reset(8);
      return "change";
    }
    if (this.frames < 70) return "stay";
    const up = mean < 0.0195 && !this.settled && this.level < this.top;
    if (up) this.level = (this.level + 1) as Level;
    this.reset(up ? 20 : 0);
    return up ? "change" : "stay";
  }

  private reset(skip: number) {
    this.total = 0;
    this.frames = 0;
    this.skip = skip;
  }
}

/** Sharpness of the picture at each level. */
export const ratioAt = (level: Level) => [Math.min(1, window.devicePixelRatio), Math.min(1.4, window.devicePixelRatio), Math.min(2, Math.max(1.5, window.devicePixelRatio))][level];
