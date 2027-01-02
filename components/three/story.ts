import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { EyeLife, eyeUniforms } from "@/components/three/eyes";
import { breathe, drawsInSoftware, Pace, ratioAt, warm } from "@/components/three/device";
import { Rig } from "@/components/three/light";
import { STRAND_FRAGMENT, type HairStrands } from "@/components/three/strands";
import { modelFile } from "@/components/three/files";

const VERTEX = /* glsl */ `
  attribute vec3 root;
  attribute vec3 up;
  attribute vec3 comb;
  attribute vec4 traits; // length, random, tone, lift
  attribute vec4 fate;   // when it falls, drift to the side, drift in depth, spin
  attribute vec2 second; // 1: stays as donor hair, -1: seen only while falling; then the moment it was planted
  uniform float uLoss;
  uniform float uGame;
  uniform float uTime;
  uniform float uWidth;
  uniform float uBack;   // 1 when the hair is back as it was at the start
  uniform float uLong;   // planted hair grows longer as the head fills
  uniform float uSurge;  // the last scene: every root sends out a strong new hair
  uniform float uLift;   // how far new hair stands up
  uniform float uUnder;  // 0 while his own long hair still covers the short strands
  varying float vAlong;
  varying float vTone;
  varying float vGraft;
  varying vec3 vTangent;
  varying vec3 vView;
  varying vec3 vUp;

  vec3 spin(vec3 v, vec3 axis, float angle) {
    float c = cos(angle);
    return v * c + cross(axis, v) * sin(angle) + axis * dot(axis, v) * (1.0 - c);
  }

  void main() {
    float fall = clamp((uLoss - fate.x) / 0.6, 0.0, 1.0);
    vec3 up2 = up;
    vec3 comb2 = comb;
    vec3 shift = vec3(0.0);
    float grown = second.x < -0.5 ? 0.0 : uUnder;
    vGraft = 0.0;
    if (fall >= 1.0) {
      // Gone. In the last scene donor hair returns, and planted hair grows.
      float sprout = second.y < 0.0 ? 0.0 : clamp((uTime - second.y) / 0.9, 0.0, 1.0);
      if (second.x > -0.5) sprout = max(sprout, smoothstep(0.0, 1.0, clamp((uSurge - traits.y * 0.34) / 0.22, 0.0, 1.0)));
      sprout = 1.0 - pow(1.0 - sprout, 3.0);
      grown = max(second.x, sprout) * uGame;
      grown *= 1.0 + uLong * (second.x < 0.5 ? 1.0 : uSurge);
      // The new hair stands up and waves while it grows.
      float power = uSurge * (1.0 - uBack);
      comb2 = normalize(comb + up * uLift * power + vec3(sin(uTime * 2.1 + traits.y * 9.0 + root.x * 14.0), 0.0, cos(uTime * 1.7 + traits.y * 7.0 + root.z * 14.0)) * 0.3 * power);
      grown *= 1.0 - smoothstep(0.35, 0.95, uBack);
      vGraft = second.x > 0.5 ? 0.0 : 1.0 - uBack;
    } else if (fall <= 0.0) {
      grown *= 1.0 - smoothstep(0.35, 0.95, uBack);
    } else {
      // Lifts off, tumbles and drifts down past the page.
      vec3 axis = normalize(vec3(fate.z, 0.35, -fate.y));
      float angle = fate.w * fall;
      up2 = spin(up, axis, angle);
      comb2 = spin(comb, axis, angle);
      // It hangs in the air for a moment, circles slowly and sinks like a feather.
      float round = traits.y * 6.2832 + fall * (2.2 + traits.y * 2.6);
      float sway = sin(uTime * 0.8 + traits.y * 40.0) * 0.03;
      float drift = fall * fall * (3.0 - 2.0 * fall);
      shift = up * 0.13 * sin(min(1.0, fall * 1.7) * 1.5708)
        + vec3(fate.y * 0.66 * drift + (sin(round) * 0.075 + sway) * fall, 0.07 * sin(fall * 3.1416) - 1.1 * pow(fall, 2.3), fate.z * 0.5 * drift + (cos(round) * 0.075 + sway) * fall);
      grown = (second.x < -0.5 ? 1.0 : uUnder) + 0.35 * smoothstep(0.0, 0.3, fall);
      grown *= 1.0 - smoothstep(0.9, 1.0, fall);
    }

    float size = traits.x * grown;
    float t = position.y;
    vec3 here = root + shift;
    float s = size * t;
    here += up2 * (s * traits.w * (1.0 - 0.45 * t) - s * s * 2.1) + comb2 * s * (0.62 + 0.38 * t);
    float t2 = t + 0.12;
    float s2 = size * t2;
    vec3 ahead = root + shift + up2 * (s2 * traits.w * (1.0 - 0.45 * t2) - s2 * s2 * 2.1) + comb2 * s2 * (0.62 + 0.38 * t2);
    vec4 view = modelViewMatrix * vec4(here, 1.0);
    vec3 tangent = normalize((modelViewMatrix * vec4(ahead, 1.0)).xyz - view.xyz + vec3(1e-6));
    vec3 side = normalize(cross(tangent, normalize(view.xyz)));
    float width = uWidth * (fall > 0.0 && fall < 1.0 ? 1.35 : 1.0);
    view.xyz += side * position.x * width * (1.0 - 0.72 * t) * smoothstep(0.02, 0.35, grown);
    vAlong = t;
    vTone = traits.z;
    vTangent = tangent;
    vView = normalize(-view.xyz);
    vUp = normalize(normalMatrix * up2);
    gl_Position = grown < 0.02 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * view;
  }
`;

export const ease = (value: number) => value * value * (3 - 2 * value);

export interface StoryOptions { strands: number; fine: boolean; still: boolean; onReady: () => void; onLost: () => void; onPlant: (share: number) => void }
type Tones = { root?: string; tip?: string };

/** One head whose hair changes as the page scrolls, and a last scene where the visitor puts it back. */
export abstract class StoryScene {
  protected renderer: THREE.WebGLRenderer;
  protected scene = new THREE.Scene();
  protected camera = new THREE.PerspectiveCamera(26, 1, 0.1, 12);
  protected place = 0;
  private aim = 0;
  /** 0 in the dark before the opening shot, 1 once the camera has arrived. */
  private arrival = 0;
  private pointer = new THREE.Vector2();
  private pointerAim = new THREE.Vector2();
  protected eyes = eyeUniforms();
  private life = new EyeLife();
  private rig: Rig;
  private dust: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial> | null = null;
  private drawn = 0;
  private beat = 0;
  protected clock = 0;
  protected until = 0;
  protected dead = false;
  /** Once most of the head is planted the rest follows by itself, and the head ends as it began. */
  protected back = { aim: 0, value: 0 };
  /** 0 to 1 through the last scene, where the hair grows back with the scroll. */
  protected surge = 0;
  /** Camera for each stop: how far round, how high, how near. The last stop is the planting. */
  protected abstract readonly views: readonly [turn: number, height: number, near: number][];
  protected centre = 0.645;
  private ray = new THREE.Raycaster();
  private extra = 0;
  private extraAim = 0;
  private side = 0;
  private frame = 0;
  private last = 0;
  private seen = true;
  private ratio = 1;
  private pace: Pace;
  private finer: (() => void)[] = [];
  private shown = false;
  /** Share of the hairs that are drawn. Fewer hairs are drawn a little wider. */
  private crowds: { shape: THREE.InstancedBufferGeometry; count: number; width: { value: number }; wide: number }[] = [];
  private resting = false;

  constructor(private canvas: HTMLCanvasElement, protected options: StoryOptions) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    if (drawsInSoftware(this.renderer)) {
      this.renderer.dispose();
      throw new Error("No graphics card");
    }
    this.rig = new Rig(this.renderer, this.scene);
    this.scene.add(this.camera);
    this.pace = new Pace(options.fine ? 1 : 0, options.fine ? 2 : 1);
    this.ratio = ratioAt(this.pace.level);
    canvas.addEventListener("webglcontextlost", this.lost);
  }

  private lost = (event: Event) => {
    event.preventDefault();
    this.options.onLost();
  };

  protected abstract load(loader: GLTFLoader): Promise<void>;
  /** Draws the story at `this.place`. `game` goes from 0 to 1 on the way into the planting. True while something still moves. */
  protected abstract update(step: number, game: number): boolean;
  /** Puts hair back around a point of the head. */
  protected abstract touch(point: THREE.Vector3): void;
  protected abstract readonly target: THREE.Mesh | null;
  abstract clear(): void;

  protected get final() {
    return this.views.length - 3;
  }

  /** How much of the first picture is back, by planting or by the last scene. */
  protected get restored() {
    return Math.max(this.back.value, THREE.MathUtils.smoothstep(this.surge, 0.46, 0.94));
  }

  async start() {
    await this.load(new GLTFLoader().setMeshoptDecoder(MeshoptDecoder));
    if (this.dead) return;
    if (this.options.still) this.arrival = 1;
    else this.addDust();
    this.place = this.aim;
    this.crowd();
    await breathe();
    if (this.dead) return;
    await warm(this.renderer, this.scene, this.camera);
    if (this.dead) return;
    this.wake();
  }

  private crowd() {
    const share = [0.55, 0.8, 1][this.pace.level];
    for (const { shape, count, width, wide } of this.crowds) {
      shape.instanceCount = Math.round(count * share);
      width.value = wide / Math.sqrt(share);
    }
  }

  /** Follows the machine: sharper and fuller when it has room, lighter when it does not. */
  private settle() {
    this.ratio = ratioAt(this.pace.level);
    this.rig.step = [0.05, 0.03, 0.006][this.pace.level];
    this.crowd();
    this.resize(this.canvas.clientWidth, this.canvas.clientHeight);
    if (this.pace.level < 2) return;
    this.finer.forEach((task) => task());
    this.finer = [];
  }

  /** Motes in the light of the mirror. */
  private addDust() {
    const count = this.options.fine ? 190 : 90;
    const at = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let item = 0; item < count; item += 1) {
      const round = Math.random() * Math.PI * 2;
      const far = 0.32 + Math.random() * 0.75;
      at.set([Math.sin(round) * far, 0.05 + Math.random() * 1.25, Math.cos(round) * far], item * 3);
      seed[item] = Math.random();
    }
    const shape = new THREE.BufferGeometry();
    shape.setAttribute("position", new THREE.BufferAttribute(at, 3));
    shape.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
    this.dust = new THREE.Points(shape, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uSize: { value: 1 }, uShow: { value: 0 } },
      vertexShader: `attribute float seed; uniform float uTime; uniform float uSize; varying float vSeed; varying float vLit;
        void main() {
          vec3 p = position;
          p.y = mod(p.y + uTime * (0.006 + seed * 0.014), 1.3);
          p.x += sin(uTime * 0.21 + seed * 40.0) * 0.05;
          p.z += cos(uTime * 0.17 + seed * 70.0) * 0.05;
          vec4 view = modelViewMatrix * vec4(p, 1.0);
          vSeed = seed;
          vLit = (0.35 + 0.65 * sin(uTime * (0.5 + seed) + seed * 50.0)) * smoothstep(0.0, 0.18, p.y) * smoothstep(1.3, 1.05, p.y);
          gl_PointSize = uSize * (0.5 + seed * seed * 2.2) / -view.z;
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: `uniform float uShow; varying float vSeed; varying float vLit;
        void main() {
          float soft = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
          vec3 tone = mix(vec3(0.72, 0.6, 1.0), vec3(1.0, 0.74, 0.5), step(0.45, vSeed));
          gl_FragColor = vec4(tone, soft * soft * max(0.0, vLit) * 0.55 * uShow);
        }`,
    }));
    this.dust.frustumCulled = false;
    this.scene.add(this.dust);
  }

  /** Where the pointer is on the stage, from -1 to 1. The eyes follow it, and the camera leans a little. */
  look(x: number, y: number) {
    this.pointerAim.set(x, y);
    this.wake();
  }

  /** The story starts with lighter pictures. The full ones from the scans come once the machine shows it has room. */
  protected sharpen(material: THREE.MeshStandardMaterial, file: string) {
    if (!this.options.fine || !material.map) return;
    this.finer.push(() => {
      new THREE.ImageBitmapLoader().setOptions({ imageOrientation: "none" }).load(modelFile(file), (bitmap) => {
        if (this.dead) return bitmap.close();
        const old = material.map!;
        const picture = old.clone();
        picture.source = new THREE.Source(bitmap);
        picture.anisotropy = 8;
        picture.needsUpdate = true;
        material.map = picture;
        if (material.bumpMap) material.bumpMap = picture;
        old.dispose();
        this.wake();
      });
    });
  }

  /** Call after planting. `share` is out of what the visitor can reach; at 1 the rest of the head follows. */
  protected planted(share: number) {
    const done = share >= 1;
    this.back.aim = done ? 1 : 0;
    this.options.onPlant(done ? 1 : share);
    return done;
  }

  /** Strands that fall when the story passes their `fate`, and grow again when `second` says so. */
  protected falling(strands: HairStrands, fate: Float32Array, second: Float32Array, tones: Tones = {}) {
    const shape = strands.mesh.geometry;
    shape.setAttribute("fate", new THREE.InstancedBufferAttribute(fate, 4));
    shape.setAttribute("second", new THREE.InstancedBufferAttribute(second, 2).setUsage(THREE.DynamicDrawUsage));
    strands.mesh.material.dispose();
    const base = strands.mesh.material.uniforms;
    const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: STRAND_FRAGMENT,
      side: THREE.DoubleSide,
      uniforms: {
        ...base,
        uWidth: { value: 0.00125 * Math.sqrt(46000 / this.options.strands) },
        uLoss: { value: 0 }, uGame: { value: 0 }, uTime: { value: 0 }, uUnder: { value: 1 }, uBack: { value: 0 }, uSurge: { value: 0 }, uLift: { value: 0.5 }, uLong: { value: 0 },
        uGlow: { value: new THREE.Color("#5b47a0") },
        ...(tones.root ? { uRoot: { value: new THREE.Color(tones.root) } } : {}),
        ...(tones.tip ? { uTip: { value: new THREE.Color(tones.tip) } } : {}),
      },
    }));
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    const width = mesh.material.uniforms.uWidth as { value: number };
    this.crowds.push({ shape, count: shape.instanceCount, width, wide: width.value });
    return mesh;
  }

  setPlace(place: number, side: number) {
    if (this.aim === place && this.side === side) return;
    const turned = this.side !== side;
    this.aim = place;
    if (this.options.still) this.place = place;
    this.side = side;
    if (place < this.final + 0.5) this.extraAim = 0;
    if (turned) this.resize(this.canvas.clientWidth, this.canvas.clientHeight);
    this.wake();
  }

  /** Plant around a point of the canvas, given from 0 to 1. */
  plant(x: number, y: number) {
    if (!this.target || this.place < this.final + 0.6) return;
    this.ray.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), this.camera);
    const hit = this.ray.intersectObject(this.target, false)[0];
    if (!hit) return;
    this.touch(hit.point);
    this.until = this.clock + 1.4;
    this.wake();
  }

  turnBy(angle: number) {
    this.extraAim += angle;
    this.wake();
  }

  resize(width: number, height: number) {
    if (width === 0 || height === 0) return;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.setViewOffset(width, height, this.side * width * -0.16, this.side === 0 ? height * 0.17 : height * 0.045, width, height);
    this.wake();
  }

  setSeen(seen: boolean) {
    this.seen = seen;
    if (seen) this.wake();
  }

  protected wake() {
    if (this.frame || !this.seen || this.dead) return;
    this.last = this.beat = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (time: number) => {
    this.frame = 0;
    const lag = (time - this.beat) / 1000;
    this.beat = time;
    // At rest she and he only breathe and blink, and half the frames are enough for that.
    if (this.resting && time - this.drawn < 30) {
      this.frame = requestAnimationFrame(this.tick);
      return;
    }
    this.drawn = time;
    const step = Math.min(0.1, Math.max(0.001, (time - this.last) / 1000));
    this.last = time;
    // The story glides after the page instead of jumping with the wheel.
    const gap = this.aim - this.place;
    this.place = Math.abs(gap) < 0.0006 || this.options.still ? this.aim : this.place + gap * (1 - Math.exp(-step * (Math.abs(gap) > 1.6 ? 7 : 3.4)));
    this.arrival = Math.min(1, this.arrival + step / 3.2);
    this.pointer.lerp(this.pointerAim, 1 - Math.exp(-step * 2.6));
    this.clock += step;
    this.extra += (this.extraAim - this.extra) * (this.options.still ? 1 : 1 - Math.exp(-step * 4));

    const game = ease(Math.min(1, Math.max(0, this.place - this.final)));
    this.surge = Math.min(1, Math.max(0, this.place - this.final - 1));
    const before = this.back.value;
    const aim = this.back.aim;
    this.back.value = this.options.still ? aim : before + Math.sign(aim - before) * Math.min(Math.abs(aim - before), step / 2.6);
    const moving = this.update(step, game) || this.back.value !== aim;

    const from = Math.min(this.views.length - 2, Math.floor(this.place));
    const part = ease(Math.min(1, this.place - from));
    const pulse = Math.sin(this.surge * Math.PI);
    // The finished head turns back to the view the story began with.
    const home = ease(this.back.value) * game;
    const turn = THREE.MathUtils.lerp(THREE.MathUtils.lerp(this.views[from][0], this.views[from + 1][0], part), this.views[0][0] + Math.round((this.views[from + 1][0] - this.views[0][0]) / (Math.PI * 2)) * Math.PI * 2, home) + this.extra;
    const height = THREE.MathUtils.lerp(THREE.MathUtils.lerp(this.views[from][1], this.views[from + 1][1], part), this.views[0][1], home);
    const near = THREE.MathUtils.lerp(THREE.MathUtils.lerp(this.views[from][2], this.views[from + 1][2], part), this.views[0][2], home);
    const arrived = 1 - (1 - this.arrival) ** 3;
    const sway = this.options.still ? 0 : Math.sin(this.clock * 0.33) * 0.022;
    const distance = (1 + (1 - arrived) * 0.42) * near * 1.78 * Math.max(this.side === 0 ? 1.72 : 1.42, 0.95 / this.camera.aspect);
    const centre = this.centre + Math.max(0, height) * 0.07 + (1 - near) * 0.16;
    const round = turn + sway + this.pointer.x * 0.07 + (1 - arrived) * 0.75;
    const tall = height + this.pointer.y * 0.035 + (this.options.still ? 0 : Math.sin(this.clock * 0.47) * 0.008) + (1 - arrived) * 0.1;
    this.camera.position.set(Math.sin(round) * Math.cos(tall) * distance, centre + Math.sin(tall) * distance, Math.cos(round) * Math.cos(tall) * distance);
    this.rig.set(turn, this.place, this.arrival, pulse, moving || this.place !== this.aim || this.arrival < 1);
    if (!this.options.still) this.life.update(this.clock, step, this.eyes, this.camera.position, this.pointer);
    if (this.dust) {
      const { uTime, uSize, uShow } = this.dust.material.uniforms;
      uTime.value = this.clock;
      uSize.value = 0.011 * this.canvas.clientHeight * this.ratio;
      uShow.value = arrived * (1 + pulse * 2.5);
      uTime.value += this.surge * 26;
    }
    this.camera.lookAt(0, centre, 0);
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);

    const inAir = this.place > 0.02 && this.place < this.final + 2 && this.place % 1 > 0.01;
    const busy = moving || this.place !== this.aim || this.arrival < 1 || this.pointer.distanceTo(this.pointerAim) > 0.01 || this.clock < this.until || Math.abs(this.extraAim - this.extra) > 0.001;
    this.resting = !busy && !inAir;
    if (!this.shown) {
      // Only now is there something to see, so only now may the still picture go.
      this.shown = true;
      this.renderer.getContext().finish();
      this.options.onReady();
    } else if (!this.options.still && lag > 0 && lag < 2) {
      const next = this.pace.take(lag);
      if (next === "change") this.settle();
      if (next === "stop") {
        this.dead = true;
        return this.options.onLost();
      }
    }
    if ((busy || !this.options.still) && this.seen && !this.dead && !this.frame) this.frame = requestAnimationFrame(this.tick);
  };

  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.frame);
    this.canvas.removeEventListener("webglcontextlost", this.lost);
    this.scene.traverse((item) => {
      if (!(item instanceof THREE.Mesh || item instanceof THREE.Points)) return;
      item.geometry.dispose();
      const material = item.material as THREE.MeshStandardMaterial;
      material.map?.dispose();
      material.dispose();
    });
    this.rig.dispose();
    this.renderer.dispose();
  }
}
