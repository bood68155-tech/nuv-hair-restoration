import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { STRAND_FRAGMENT, type HairStrands } from "@/components/three/strands";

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
    float fall = clamp((uLoss - fate.x) / 0.42, 0.0, 1.0);
    vec3 up2 = up;
    vec3 comb2 = comb;
    vec3 shift = vec3(0.0);
    float grown = second.x < -0.5 ? 0.0 : uUnder;
    vGraft = 0.0;
    if (fall >= 1.0) {
      // Gone. In the last scene donor hair returns, and planted hair grows.
      float sprout = second.y < 0.0 ? 0.0 : clamp((uTime - second.y) / 0.9, 0.0, 1.0);
      sprout = 1.0 - pow(1.0 - sprout, 3.0);
      grown = max(second.x, sprout) * uGame;
      if (second.x < 0.5) grown *= 1.0 + uLong;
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
      float sway = sin(uTime * 1.1 + traits.y * 40.0) * 0.035;
      shift = up * 0.09 * sin(min(1.0, fall * 2.2) * 1.5708)
        + vec3((fate.y * 0.62 + sway) * fall, 0.05 * fall - 1.15 * fall * fall, (fate.z * 0.4 + sway) * fall);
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
  protected clock = 0;
  protected until = 0;
  protected dead = false;
  /** Once most of the head is planted the rest follows by itself, and the head ends as it began. */
  protected back = { aim: 0, value: 0 };
  /** Camera for each stop: [turn, height]. The last stop is the planting. */
  protected abstract readonly views: readonly [number, number][];
  protected centre = 0.645;
  private ray = new THREE.Raycaster();
  private extra = 0;
  private extraAim = 0;
  private side = 0;
  private frame = 0;
  private last = 0;
  private seen = true;
  private ratio = 1;
  private slow = 0;

  constructor(private canvas: HTMLCanvasElement, protected options: StoryOptions) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1;
    const room = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = room.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.42;
    room.dispose();
    // The clinic at night: a warm lamp in front, the ring mirror and the violet window behind.
    for (const [color, power, x, y, z] of [["#ffe6d2", 1.7, 1.2, 1.9, 1.8], ["#f3ecff", 0.55, -0.8, 0.1, 2], ["#9a78ff", 4.2, -2, 1.1, -1.5], ["#ffb07c", 2.4, 2.1, 0.9, -1.5]] as const) {
      const light = new THREE.DirectionalLight(color, power);
      light.position.set(x, y, z);
      this.camera.add(light);
    }
    this.scene.add(this.camera);
    // Ordinary screens get a sharper picture than their own pixels; slow machines step back down.
    this.ratio = options.fine ? Math.min(2, Math.max(1.6, window.devicePixelRatio)) : Math.min(2, window.devicePixelRatio);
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
    return this.views.length - 2;
  }

  async start() {
    await this.load(new GLTFLoader().setMeshoptDecoder(MeshoptDecoder));
    if (this.dead) return;
    this.wake();
    this.options.onReady();
  }

  /** The story starts with lighter pictures. On large screens the full ones from the scans follow. */
  protected sharpen(material: THREE.MeshStandardMaterial, file: string) {
    if (!this.options.fine || !material.map) return;
    new THREE.TextureLoader().load(`/models/${file}`, (picture) => {
      if (this.dead) return picture.dispose();
      const old = material.map!;
      picture.flipY = old.flipY;
      picture.colorSpace = old.colorSpace;
      picture.wrapS = old.wrapS;
      picture.wrapT = old.wrapT;
      picture.anisotropy = 8;
      picture.offset.copy(old.offset);
      picture.repeat.copy(old.repeat);
      material.map = picture;
      if (material.bumpMap) material.bumpMap = picture;
      old.dispose();
      this.wake();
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
        uLoss: { value: 0 }, uGame: { value: 0 }, uTime: { value: 0 }, uUnder: { value: 1 }, uBack: { value: 0 }, uLong: { value: 0 },
        uGlow: { value: new THREE.Color("#9c86d8") },
        ...(tones.root ? { uRoot: { value: new THREE.Color(tones.root) } } : {}),
        ...(tones.tip ? { uTip: { value: new THREE.Color(tones.tip) } } : {}),
      },
    }));
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    return mesh;
  }

  setPlace(place: number, side: number) {
    if (this.place === place && this.side === side) return;
    const turned = this.side !== side;
    this.place = place;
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
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (time: number) => {
    this.frame = 0;
    const step = Math.min(0.1, Math.max(0.001, (time - this.last) / 1000));
    this.last = time;
    this.clock += step;
    this.extra += (this.extraAim - this.extra) * (this.options.still ? 1 : 1 - Math.exp(-step * 4));

    const game = ease(Math.min(1, Math.max(0, this.place - this.final)));
    const before = this.back.value;
    const aim = this.back.aim;
    this.back.value = this.options.still ? aim : before + Math.sign(aim - before) * Math.min(Math.abs(aim - before), step / 2.6);
    const moving = this.update(step, game) || this.back.value !== aim;

    const from = Math.min(this.views.length - 2, Math.floor(this.place));
    const part = ease(Math.min(1, this.place - from));
    // The finished head turns back to the view the story began with.
    const home = ease(this.back.value) * game;
    const turn = THREE.MathUtils.lerp(THREE.MathUtils.lerp(this.views[from][0], this.views[from + 1][0], part), this.views[0][0] + Math.round((this.views[from + 1][0] - this.views[0][0]) / (Math.PI * 2)) * Math.PI * 2, home) + this.extra;
    const height = THREE.MathUtils.lerp(THREE.MathUtils.lerp(this.views[from][1], this.views[from + 1][1], part), this.views[0][1], home);
    const distance = 1.78 * Math.max(this.side === 0 ? 1.72 : 1.42, 0.95 / this.camera.aspect) * (1 - game * 0.08);
    const centre = this.centre + Math.max(0, height) * 0.07;
    this.camera.position.set(Math.sin(turn) * Math.cos(height) * distance, centre + Math.sin(height) * distance, Math.cos(turn) * Math.cos(height) * distance);
    this.camera.lookAt(0, centre, 0);
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);

    // Hairs in the air keep swaying while the page rests between two stops.
    const loss = Math.min(this.final, this.place);
    const inAir = !this.options.still && loss > 0.02 && loss < this.final && loss % 1 > 0.01;
    const busy = moving || inAir || this.clock < this.until || Math.abs(this.extraAim - this.extra) > 0.001;
    this.slow = busy && step > 0.045 ? this.slow + 1 : Math.max(0, this.slow - 1);
    if (this.slow > 24 && this.ratio > 1.05) {
      this.slow = 0;
      this.ratio = Math.max(1, this.ratio * 0.75);
      this.resize(this.canvas.clientWidth, this.canvas.clientHeight);
    }
    if (busy && this.seen && !this.dead && !this.frame) this.frame = requestAnimationFrame(this.tick);
  };

  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.frame);
    this.canvas.removeEventListener("webglcontextlost", this.lost);
    this.scene.traverse((item) => {
      if (!(item instanceof THREE.Mesh)) return;
      item.geometry.dispose();
      const material = item.material as THREE.MeshStandardMaterial;
      material.map?.dispose();
      material.dispose();
    });
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }
}
