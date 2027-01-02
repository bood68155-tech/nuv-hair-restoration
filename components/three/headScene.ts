import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { addEyes, eyeUniforms } from "@/components/three/eyes";
import { dressForLight, matter, Rig, type Matter } from "@/components/three/light";
import { drawsInSoftware, Pace, ratioAt, warm } from "@/components/three/device";
import { HairStrands } from "@/components/three/strands";
import { flatten, graftsPlanned, hairLeft } from "@/lib/hairField";
import type { HairType } from "@/lib/hairTypes";
import { modelFile } from "@/components/three/files";

type ModelName = "bald" | "hair" | "woman";
interface Model { root: THREE.Group; show: { value: number }; leaving: { value: number }; target: number }

/** Camera for each type, looking at the part that changed: [turn, height], in radians. */
const VIEWS: Record<HairType, [number, number]> = {
  full: [0.45, 0.08],
  shedding: [0.5, 0.62],
  temples: [0.5, 0.3],
  crown: [2.45, 0.68],
  bald: [0.66, 0.34],
  extensive: [0.85, 0.26],
  bare: [0.5, 0.16],
  women: [0.32, 0.55],
};
/** With the plan on, look from the front, where the grafts go first. */
const PLAN_VIEWS: Partial<Record<HairType, [number, number]>> = { crown: [0.6, 0.62], extensive: [0.55, 0.42] };

/** The man with a full head is the bald one wearing his own hair. */
const modelsFor = (type: HairType): ModelName[] => (type === "women" ? ["woman"] : type === "full" ? ["bald", "hair"] : ["bald"]);
const wrapTurn = (from: number, to: number) => from + THREE.MathUtils.euclideanModulo(to - from + Math.PI, Math.PI * 2) - Math.PI;

export interface HeadOptions { strands: number; dark?: boolean; still: boolean; onReady: () => void; onLost: () => void }

/** The 3D head: three models on the same spot, and hair that grows or goes as the type changes. */
export class HeadScene {
  private renderer: THREE.WebGLRenderer;
  private rig: Rig;
  private pace: Pace;
  private beat = 0;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(26, 1, 0.1, 10);
  private loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  private models: Partial<Record<ModelName, Model>> = {};
  private loading: Partial<Record<ModelName, Promise<void>>> = {};
  private strands: HairStrands | null = null;
  private scalp: THREE.Mesh | null = null;
  private cover = { value: 1 };
  private eyes = eyeUniforms();
  private type: HairType = "bald";
  private planned = false;
  private blend = 1;
  private view = { turn: 0.6, height: 0.3 };
  private aim = { turn: 0.6, height: 0.3 };
  private frame = 0;
  private last = 0;
  private seen = true;
  private dead = false;

  constructor(private canvas: HTMLCanvasElement, private options: HeadOptions) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    if (drawsInSoftware(this.renderer)) {
      this.renderer.dispose();
      throw new Error("No graphics card");
    }
    this.rig = new Rig(this.renderer, this.scene);
    this.pace = new Pace(options.strands > 30000 ? 1 : 0, options.strands > 30000 ? 2 : 1);
    this.scene.add(this.camera);
    canvas.addEventListener("webglcontextlost", this.lost);
  }

  private lost = (event: Event) => {
    event.preventDefault();
    this.options.onLost();
  };

  async start(type: HairType, planned: boolean) {
    this.type = type;
    this.planned = planned;
    const [turn, height] = this.viewOf();
    this.view = { turn: turn - (this.options.still ? 0 : 0.5), height };
    this.aim = { turn, height };
    await Promise.all(modelsFor(type).map((name) => this.load(name)));
    if (this.dead) return;
    await warm(this.renderer, this.scene, this.camera);
    if (this.dead) return;
    this.apply(true);
    this.options.onReady();
  }

  private viewOf(): [number, number] {
    return (this.planned && PLAN_VIEWS[this.type]) || VIEWS[this.type];
  }

  private load(name: ModelName): Promise<void> {
    return (this.loading[name] ??= this.fetch(name).catch((error) => {
      delete this.loading[name];
      throw error;
    }));
  }

  private async fetch(name: ModelName) {
    const { scene: root } = await this.loader.loadAsync(modelFile(`head-${name}.glb`));
    if (this.dead) return;
    root.updateMatrixWorld(true);
    const show = { value: 0 };
    const leaving = { value: 0 };
    root.traverse((item) => {
      if (!(item instanceof THREE.Mesh)) return;
      const material = item.material as THREE.MeshStandardMaterial;
      const cloth = item.name === "shirt" || item.name === "collar";
      const kind: Matter = cloth ? "cloth" : name === "hair" || item.name === "cap" ? "hair" : item.name === "hair" ? "strands" : "skin";
      dressForLight(item, kind);
      if (item.name === "bust" || item.name === "woman" || item.name === "hair") {
        material.bumpMap = material.map;
        material.bumpScale = item.name === "hair" ? 1 : 0.5;
      }
      if (name === "hair") material.color.setRGB(1.6, 1.36, 1.16);
      if (material.map) material.map.anisotropy = 4;
      const isScalp = name === "bald" && item.name === "scalp";
      if (isScalp) this.addHair(item);
      // The scalp under her hair belongs to the home page story.
      if (item.name === "under") item.visible = false;
      if (name === "woman" && item.name === "hair") material.color.setRGB(1.05, 0.99, 0.92);
      if (cloth) material.color.set(name === "woman" ? "#3d2f5e" : "#2c2244");
      this.dress(material, name, show, leaving, isScalp, (name === "bald" && item.name === "bust") || (name === "woman" && item.name === "woman"), kind);
    });
    root.visible = false;
    this.scene.add(root);
    this.models[name] = { root, show, leaving, target: 0 };
  }

  private addHair(scalp: THREE.Mesh) {
    this.scalp = scalp;
    const count = scalp.geometry.attributes.position.count;
    scalp.geometry.setAttribute("shade", new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    this.strands = new HairStrands(scalp, this.options.strands);
    this.scene.add(this.strands.mesh);
  }

  /** One model gives way to the next from the top down; the scalp also darkens under the hair. */
  private dress(material: THREE.MeshStandardMaterial, name: ModelName, show: { value: number }, leaving: { value: number }, isScalp: boolean, isFace: boolean, kind: Matter) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uShow = show;
      shader.uniforms.uLeaving = leaving;
      shader.uniforms.uBlend = this.cover;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\nvarying vec3 vSpot;${isScalp ? "\nattribute vec2 shade;\nvarying float vShade;\nuniform float uBlend;" : ""}`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>\nvSpot = (modelMatrix * vec4(position, 1.0)).xyz;${isScalp ? "\nvShade = mix(shade.x, shade.y, uBlend);" : ""}`);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\nvarying vec3 vSpot;\nuniform float uShow;\nuniform float uLeaving;${isScalp ? "\nvarying float vShade;" : ""}
          float grain(vec3 p) { return fract(sin(dot(floor(p * 260.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453); }`)
        .replace("#include <map_fragment>", `
          if (uShow < 0.999) {
            float sweep = clamp(1.08 - vSpot.y, 0.0, 1.08) / 1.08 * 0.93 + grain(vSpot) * 0.07;
            if ((uLeaving > 0.5 ? 1.0 - sweep : sweep) >= uShow) discard;
          }
          #include <map_fragment>
          ${isScalp ? "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.06, 0.037, 0.023), clamp(vShade, 0.0, 1.0) * 0.8);" : ""}
          ${name === "woman" ? PARTING : ""}`);
      if (isFace) addEyes(shader, name === "woman" ? "woman" : "man", this.eyes);
      matter(shader, kind);
    };
    material.customProgramCacheKey = () => `${name}-${isScalp}-${isFace}-${kind}`;
  }

  /** Show another type, or the same one with its graft plan. */
  async set(type: HairType, planned: boolean) {
    if (type === this.type && planned === this.planned) return;
    this.type = type;
    this.planned = planned;
    const [turn, height] = this.viewOf();
    this.aim = { turn: wrapTurn(this.aim.turn, turn), height };
    this.wake();
    await Promise.all(modelsFor(type).map((name) => this.load(name)));
    // A later choice may have arrived while this model was loading.
    if (this.dead || this.type !== type || this.planned !== planned) return;
    this.apply(this.options.still);
  }

  private apply(now: boolean) {
    const names = modelsFor(this.type);
    for (const key of Object.keys(this.models) as ModelName[]) {
      const model = this.models[key]!;
      model.target = names.includes(key) ? 1 : 0;
      model.leaving.value = 1 - model.target;
      if (now) model.show.value = model.target;
    }
    // Under the models with hair of their own the strands stay out of the way.
    if (this.strands && this.scalp && this.type !== "women") {
      this.strands.set(this.type, this.planned);
      this.shadeScalp();
      this.blend = now ? 1 : 0;
    }
    this.wake();
  }

  private shadeScalp() {
    const place = this.scalp!.geometry.attributes.position;
    const shade = this.scalp!.geometry.attributes.shade as THREE.BufferAttribute;
    const spot = new THREE.Vector3();
    for (let at = 0; at < place.count; at += 1) {
      spot.fromBufferAttribute(place, at).applyMatrix4(this.scalp!.matrixWorld);
      const point = flatten(spot.x, spot.y, spot.z);
      const now = shade.getX(at) + (shade.getY(at) - shade.getX(at)) * this.cover.value;
      const own = hairLeft(point, this.type);
      const grafts = this.planned ? graftsPlanned(point, this.type) * 0.45 : 0;
      shade.setXY(at, now, this.type === "shedding" ? own ** 1.5 : Math.min(1, own + grafts));
    }
    shade.needsUpdate = true;
  }

  turn(byX: number, byY: number) {
    this.aim.turn -= byX;
    this.aim.height = THREE.MathUtils.clamp(this.aim.height + byY, -0.15, 1.25);
    this.wake();
  }

  resize(width: number, height: number) {
    if (width === 0 || height === 0) return;
    this.renderer.setPixelRatio(this.options.still ? Math.min(window.devicePixelRatio, 2) : ratioAt(this.pace.level));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.wake();
  }

  setSeen(seen: boolean) {
    this.seen = seen;
    if (seen) this.wake();
  }

  private wake() {
    if (this.frame || !this.seen || this.dead) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (time: number) => {
    this.frame = 0;
    const step = Math.min(0.1, Math.max(0.001, (time - this.last) / 1000));
    this.last = time;
    const ease = this.options.still ? 1 : 1 - Math.exp(-step * 4.2);
    this.view.turn += (this.aim.turn - this.view.turn) * ease;
    this.view.height += (this.aim.height - this.view.height) * ease;
    let busy = Math.abs(this.aim.turn - this.view.turn) + Math.abs(this.aim.height - this.view.height) > 0.0006;

    if (this.blend < 1) {
      this.blend = Math.min(1, this.blend + step / 1.5);
      busy = true;
    }
    this.cover.value = THREE.MathUtils.smoothstep(this.blend, 0, 1);
    if (this.strands) this.strands.mesh.material.uniforms.uBlend.value = this.blend;

    for (const model of Object.values(this.models)) {
      if (model.show.value !== model.target) {
        const away = model.target - model.show.value;
        model.show.value = Math.abs(away) < step * 1.2 ? model.target : model.show.value + Math.sign(away) * step * 1.2;
        busy = true;
      }
      model.root.visible = model.show.value > 0;
    }
    // Under the man's own hair the strands would only show through.
    const hair = this.models.hair?.show.value === 1;
    if (this.strands) this.strands.mesh.visible = !hair && (this.models.bald?.show.value ?? 0) > 0.5;

    this.place();
    this.rig.set(this.view.turn, 0, 1, 0, busy);
    const { x, y, z } = this.camera.position;
    this.eyes.uGaze.value.set(x, y * 0.75 + 0.16, Math.max(0.9, z));
    this.renderer.render(this.scene, this.camera);
    const lag = (time - this.beat) / 1000;
    this.beat = time;
    if (busy && !this.options.still && lag > 0 && lag < 0.6) {
      const next = this.pace.take(lag);
      if (next === "change") this.resize(this.canvas.clientWidth, this.canvas.clientHeight);
      if (next === "stop") {
        this.dead = true;
        return this.options.onLost();
      }
    }
    if (busy && this.seen && !this.frame) this.frame = requestAnimationFrame(this.tick);
  };

  private place() {
    const { turn, height } = this.view;
    const woman = this.models.woman?.show.value ?? 0;
    // Narrow frames need more distance to keep the ears in.
    const distance = (1.78 + woman * 0.3) * Math.max(1, 0.86 / this.camera.aspect);
    const centre = 0.64 + woman * 0.07 + Math.max(0, height) * 0.07;
    this.camera.position.set(Math.sin(turn) * Math.cos(height) * distance, centre + Math.sin(height) * distance, Math.cos(turn) * Math.cos(height) * distance);
    this.camera.lookAt(0, centre, 0);
  }

  /** Draws the final state at once. Used to make the still pictures. */
  finish() {
    this.view = { ...this.aim };
    this.blend = 1;
    for (const model of Object.values(this.models)) model.show.value = model.target;
    this.tick(performance.now());
  }

  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.frame);
    this.canvas.removeEventListener("webglcontextlost", this.lost);
    this.strands?.dispose();
    this.scene.traverse((item) => {
      if (!(item instanceof THREE.Mesh)) return;
      item.geometry.dispose();
      const material = item.material as THREE.MeshStandardMaterial;
      material.map?.dispose();
      material.dispose();
    });
    this.rig.dispose();
    this.renderer.dispose();
  }
}

/** A wider parting, the usual sign of thinning in women. Hairs cross it at uneven lengths. */
const PARTING = /* glsl */ `
  {
    float hairs = 0.0;
    for (int i = 0; i < 3; i++) {
      float scale = 420.0 + float(i) * 310.0;
      float row = vSpot.z * scale + abs(vSpot.x) * scale * 0.55 + float(i) * 17.0;
      float edge = fract(sin(floor(row) * 91.345 + sign(vSpot.x) * 7.1) * 47453.5453);
      float next = fract(sin((floor(row) + 1.0) * 91.345 + sign(vSpot.x) * 7.1) * 47453.5453);
      hairs += mix(edge, next, smoothstep(0.0, 1.0, fract(row))) / 3.0;
    }
    float wide = 0.008 + 0.017 * smoothstep(0.2, 0.08, vSpot.z);
    float reach = smoothstep(-0.03, 0.06, vSpot.z) * smoothstep(0.83, 0.87, vSpot.y);
    float gap = smoothstep(wide, wide * 0.2, abs(vSpot.x - mix(0.002, 0.014, smoothstep(0.1, 0.2, vSpot.z))) + (hairs - 0.5) * 0.022) * reach;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.66, 0.43, 0.33) * (0.75 + 0.4 * hairs), gap * 0.72);
  }
`;
