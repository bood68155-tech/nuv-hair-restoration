import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { HairStrands, STRAND_FRAGMENT } from "@/components/three/strands";
import { flatten, hairLeft, insideHairline, type ScalpPoint } from "@/lib/hairField";
import type { HairType } from "@/lib/hairTypes";
import { seeded } from "@/lib/strands";

/** The story of one head, in order. Hair lost at one stage stays lost in the next. */
export const JOURNEY: readonly HairType[] = ["full", "shedding", "temples", "crown", "bald", "extensive", "bare"];
const LAST = JOURNEY.length - 1;
/** Grafts that stand for a fully planted top, from the middle of the range the calculator gives for NW6. */
const FULL_GRAFTS = 3900;

/** Camera for each stage and for the planting at the end: [turn, height]. It keeps turning the same way. */
const ROUND = Math.PI * 2;
const VIEWS: [number, number][] = [[0.42, 0.02], [0.8, 0.34], [0.45, 0.16], [2.5, 0.6], [ROUND + 0.6, 0.22], [ROUND + 1.1, 0.16], [ROUND + 0.42, 0.06], [ROUND + 0.42, 0.66]];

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
      vGraft = second.x > 0.5 ? 0.0 : 1.0;
    } else if (fall > 0.0) {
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

/** Hair a stage leaves in the story. Shedding is milder than in the picker, because what falls here stays gone. */
function left(point: ScalpPoint, type: HairType, noise: number) {
  const share = hairLeft(point, type, noise);
  return type === "shedding" ? 0.45 + 0.55 * share : share;
}

const ease = (value: number) => value * value * (3 - 2 * value);

export interface JourneyOptions { strands: number; still: boolean; onReady: () => void; onLost: () => void; onPlant: (grafts: number, share: number) => void }

/** One head that loses its hair strand by strand as the page scrolls, then lets the visitor plant it back. */
export class JourneyScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(26, 1, 0.1, 12);
  private hair: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> | null = null;
  private second: THREE.InstancedBufferAttribute | null = null;
  private spots: { at: number; x: number; y: number; z: number }[] = [];
  private planted = 0;
  private long: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> | null = null;
  private wig: THREE.Group | null = null;
  private gone = { value: 0 };
  private scalp: THREE.Mesh | null = null;
  private shades: Float32Array[] = [];
  private shadeStep = -1;
  private cover = { value: 0 };
  private ray = new THREE.Raycaster();
  private place = 0;
  private extra = 0;
  private extraAim = 0;
  private side = 0;
  private frame = 0;
  private clock = 0;
  private last = 0;
  private until = 0;
  private seen = true;
  private dead = false;

  constructor(private canvas: HTMLCanvasElement, private options: JourneyOptions) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 0.95;
    const room = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = room.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.8;
    room.dispose();
    const key = new THREE.DirectionalLight("#fff3e6", 1.25);
    key.position.set(1.2, 2.2, 1.8);
    const rim = new THREE.DirectionalLight("#e6e9ff", 1.1);
    rim.position.set(-2, 1.4, -1.4);
    // A soft light beside the camera opens the eyes and keeps the face friendly.
    const fill = new THREE.DirectionalLight("#fff8f0", 0.7);
    fill.position.set(-0.7, 0.15, 2);
    this.camera.add(key, rim, fill);
    this.scene.add(this.camera);
    canvas.addEventListener("webglcontextlost", this.lost);
  }

  private lost = (event: Event) => {
    event.preventDefault();
    this.options.onLost();
  };

  async start() {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const [{ scene: root }, { scene: wig }] = await Promise.all([loader.loadAsync("/models/head-bald.glb"), loader.loadAsync("/models/head-hair.glb")]);
    if (this.dead) return;
    root.updateMatrixWorld(true);
    root.traverse((item) => {
      if (!(item instanceof THREE.Mesh)) return;
      const material = item.material as THREE.MeshStandardMaterial;
      material.roughness = item.name === "shirt" || item.name === "collar" ? 0.92 : 0.56;
      material.metalness = 0;
      if (material.map) material.map.anisotropy = 4;
      if (item.name === "scalp") this.prepare(item, material);
    });
    this.scene.add(root);
    wig.updateMatrixWorld(true);
    wig.traverse((item) => {
      if (item instanceof THREE.Mesh) this.wear(item);
    });
    this.wig = wig;
    this.scene.add(wig);
    this.wake();
    this.options.onReady();
  }

  private prepare(scalp: THREE.Mesh, material: THREE.MeshStandardMaterial) {
    this.scalp = scalp;
    // How dark the scalp is under the hair at each stage; the last one is the head to plant.
    const place = scalp.geometry.attributes.position;
    const spot = new THREE.Vector3();
    const points: ScalpPoint[] = [];
    for (let at = 0; at < place.count; at += 1) {
      spot.fromBufferAttribute(place, at).applyMatrix4(scalp.matrixWorld);
      points.push(flatten(spot.x, spot.y, spot.z));
    }
    const kept = new Float32Array(place.count).fill(1);
    this.shades = JOURNEY.map((type) => {
      points.forEach((point, at) => { kept[at] = Math.min(kept[at], left(point, type, 0)); });
      return kept.map((value) => value ** 1.4);
    });
    this.shades.push(Float32Array.from(points, (point) => hairLeft(point, "bald")));
    scalp.geometry.setAttribute("shade", new THREE.BufferAttribute(new Float32Array(place.count * 2), 2));
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uCover = this.cover;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec2 shade;\nvarying float vShade;\nuniform float uCover;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvShade = mix(shade.x, shade.y, uCover);");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vShade;")
        .replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.06, 0.037, 0.023), clamp(vShade, 0.0, 1.0) * 0.8);");
    };
    material.customProgramCacheKey = () => "journey-scalp";

    const strands = new HairStrands(scalp, this.options.strands);
    const shape = strands.mesh.geometry;
    const roots = shape.attributes.root;
    const random = seeded(33);
    const fate = new Float32Array(strands.roots.length * 4);
    const second = new Float32Array(strands.roots.length * 2);
    strands.roots.forEach((root, at) => {
      // The stage that takes this strand, and its turn within it: the front goes a little before the back.
      let stage = JOURNEY.findIndex((type) => root.random >= left(root.point, type, root.noise));
      if (stage < 0) stage = LAST;
      const turn = 0.65 * random() + 0.35 * Math.min(1, Math.max(0, (1.1 - root.point.v) / 2.6));
      fate[at * 4] = stage === 0 ? -9 : stage - 1 + turn * 0.56;
      fate[at * 4 + 1] = random() * 2 - 1;
      fate[at * 4 + 2] = random() * 2 - 1;
      fate[at * 4 + 3] = 3 + random() * 9;
      const donor = root.random < hairLeft(root.point, "bald", root.noise);
      second[at * 2] = donor ? 1 : 0;
      second[at * 2 + 1] = -1;
      if (!donor && stage !== 0 && insideHairline(root.point) > 0.02 && random() < 0.5) this.spots.push({ at, x: roots.getX(at), y: roots.getY(at), z: roots.getZ(at) });
    });
    shape.setAttribute("fate", new THREE.InstancedBufferAttribute(fate, 4));
    this.second = new THREE.InstancedBufferAttribute(second, 2);
    this.second.setUsage(THREE.DynamicDrawUsage);
    shape.setAttribute("second", this.second);
    strands.mesh.material.dispose();
    this.hair = new THREE.Mesh(shape, this.look(strands));
    this.hair.frustumCulled = false;
    this.scene.add(this.hair);
  }

  /** His own hair: it thins out from the top while long strands lift off its surface. */
  private wear(mesh: THREE.Mesh) {
    const material = mesh.material as THREE.MeshStandardMaterial;
    material.roughness = 0.6;
    material.metalness = 0;
    material.color.setRGB(1.14, 0.98, 0.84);
    if (material.map) material.map.anisotropy = 4;
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uGone = this.gone;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vSpot;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = (modelMatrix * vec4(position, 1.0)).xyz;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vSpot;\nuniform float uGone;")
        .replace("#include <map_fragment>", `
          if (uGone > 0.001) {
            // Long thin gaps, so it opens in locks and not in dots.
            vec3 cell = floor(vSpot * vec3(210.0, 34.0, 210.0));
            float lock = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
            if (clamp((1.0 - vSpot.y) / 0.62, 0.0, 1.0) * 0.45 + lock * 0.55 < uGone) discard;
          }
          #include <map_fragment>`);
    };
    material.customProgramCacheKey = () => "journey-hair";

    const strands = new HairStrands(mesh, Math.round(this.options.strands / 9));
    const shape = strands.mesh.geometry;
    const roots = shape.attributes.root;
    const traits = shape.attributes.traits as THREE.InstancedBufferAttribute;
    const random = seeded(91);
    const fate = new Float32Array(strands.roots.length * 4);
    const second = new Float32Array(strands.roots.length * 2);
    strands.roots.forEach((_, at) => {
      const low = Math.min(1, Math.max(0, (1 - roots.getY(at)) / 0.62));
      fate.set([0.01 + (low * 0.45 + random() * 0.55) * 0.46, random() * 2 - 1, random() * 2 - 1, 1 + random() * 3], at * 4);
      second.set([-1, -1], at * 2);
      traits.setX(at, 0.07 + random() * 0.07);
    });
    shape.setAttribute("fate", new THREE.InstancedBufferAttribute(fate, 4));
    shape.setAttribute("second", new THREE.InstancedBufferAttribute(second, 2));
    strands.mesh.material.dispose();
    this.long = new THREE.Mesh(shape, this.look(strands));
    this.long.frustumCulled = false;
    this.scene.add(this.long);
  }

  private look(strands: HairStrands) {
    return new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: STRAND_FRAGMENT,
      side: THREE.DoubleSide,
      uniforms: { ...strands.mesh.material.uniforms, uWidth: { value: 0.00125 * Math.sqrt(46000 / this.options.strands) }, uLoss: { value: 0 }, uGame: { value: 0 }, uTime: { value: 0 }, uUnder: { value: 1 } },
    });
  }

  /** Where the page is in the story: 0 is the full head, 6 the bare one, 7 the planting. */
  setPlace(place: number, side: number) {
    if (this.place === place && this.side === side) return;
    const turned = this.side !== side;
    this.place = place;
    this.side = side;
    if (place < LAST + 0.5) this.extraAim = 0;
    if (turned) this.resize(this.canvas.clientWidth, this.canvas.clientHeight);
    this.wake();
  }

  /** Plant around a point of the canvas, given from 0 to 1. Returns false when it misses the scalp. */
  plant(x: number, y: number): boolean {
    if (!this.scalp || !this.second || this.place < LAST + 0.6) return false;
    this.ray.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), this.camera);
    const hit = this.ray.intersectObject(this.scalp, false)[0];
    if (!hit) return false;
    const { x: hx, y: hy, z: hz } = hit.point;
    const reach = 0.034 ** 2;
    let count = 0;
    for (const spot of this.spots) {
      if (this.second.getY(spot.at) >= 0) continue;
      const far = (spot.x - hx) ** 2 + (spot.y - hy) ** 2 + (spot.z - hz) ** 2;
      if (far > reach) continue;
      // Hair nearer the pointer starts first.
      this.second.setY(spot.at, this.clock + (far / reach) * 0.25);
      count += 1;
    }
    if (count > 0) {
      this.planted += count;
      this.second.needsUpdate = true;
      this.report();
      this.until = this.clock + 1.4;
      this.wake();
    }
    return true;
  }

  private report() {
    const share = this.spots.length ? this.planted / this.spots.length : 0;
    this.options.onPlant(Math.round((share * FULL_GRAFTS) / 10) * 10, share);
  }

  clear() {
    if (!this.second) return;
    for (const spot of this.spots) this.second.setY(spot.at, -1);
    this.second.needsUpdate = true;
    this.planted = 0;
    this.report();
    this.wake();
  }

  turnBy(angle: number) {
    this.extraAim += angle;
    this.wake();
  }

  resize(width: number, height: number) {
    if (width === 0 || height === 0) return;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.setViewOffset(width, height, this.side * width * -0.16, this.side === 0 ? height * 0.17 : height * 0.045, width, height);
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
    this.clock += step;
    this.extra += (this.extraAim - this.extra) * (this.options.still ? 1 : 1 - Math.exp(-step * 4));

    const loss = Math.min(LAST, this.place);
    const game = ease(Math.min(1, Math.max(0, this.place - LAST)));
    for (const hair of [this.hair, this.long]) {
      if (!hair) continue;
      const { uLoss, uGame, uTime, uUnder } = hair.material.uniforms;
      uLoss.value = loss;
      uGame.value = game;
      uTime.value = this.clock;
      uUnder.value = THREE.MathUtils.smoothstep(this.place, 0.04, 0.5);
    }
    if (this.hair) this.shade();
    this.gone.value = this.place / 0.48;
    if (this.wig) this.wig.visible = this.place < 0.48;
    if (this.long) this.long.visible = this.place > 0 && this.place < 1;

    const from = Math.min(VIEWS.length - 2, Math.floor(this.place));
    const part = ease(Math.min(1, this.place - from));
    const turn = THREE.MathUtils.lerp(VIEWS[from][0], VIEWS[from + 1][0], part) + this.extra;
    const height = THREE.MathUtils.lerp(VIEWS[from][1], VIEWS[from + 1][1], part);
    const distance = 1.78 * Math.max(this.side === 0 ? 1.72 : 1.42, 0.95 / this.camera.aspect) * (1 - game * 0.08);
    const centre = 0.645 + Math.max(0, height) * 0.07;
    this.camera.position.set(Math.sin(turn) * Math.cos(height) * distance, centre + Math.sin(height) * distance, Math.cos(turn) * Math.cos(height) * distance);
    this.camera.lookAt(0, centre, 0);
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);

    // Hairs in the air keep swaying while the page rests between two stages.
    const inAir = !this.options.still && loss > 0.02 && loss < LAST && loss % 1 > 0.01;
    const busy = inAir || this.clock < this.until || Math.abs(this.extraAim - this.extra) > 0.001;
    if (busy && this.seen && !this.dead) this.frame = requestAnimationFrame(this.tick);
  };

  private shade() {
    const step = Math.min(LAST, Math.floor(this.place));
    this.cover.value = Math.min(1, this.place - step);
    if (step === this.shadeStep) return;
    this.shadeStep = step;
    const shade = this.scalp!.geometry.attributes.shade as THREE.BufferAttribute;
    for (let at = 0; at < shade.count; at += 1) shade.setXY(at, this.shades[step][at], this.shades[step + 1][at]);
    shade.needsUpdate = true;
  }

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
