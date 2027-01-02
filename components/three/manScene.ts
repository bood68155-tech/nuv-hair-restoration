import * as THREE from "three";
import type { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { addEyes, addSpot } from "@/components/three/eyes";
import { breathe } from "@/components/three/device";
import { dressForLight, matter } from "@/components/three/light";
import { StoryScene } from "@/components/three/story";
import { HairStrands } from "@/components/three/strands";
import { flatten, hairLeft, insideHairline, type ScalpPoint } from "@/lib/hairField";
import type { HairType } from "@/lib/hairTypes";
import { seeded } from "@/lib/strands";
import { modelFile } from "@/components/three/files";

/** The story of his head, in order. Hair lost at one stage stays lost in the next. */
const JOURNEY: readonly HairType[] = ["full", "shedding", "temples", "crown", "bald", "extensive", "bare"];
const LAST = JOURNEY.length - 1;
const ROUND = Math.PI * 2;
/** Part of the bare scalp that can be planted from the front. */
const REACH = 0.4;

/** Hair a stage leaves in the story. Shedding is milder than in the picker, because what falls here stays gone. */
function left(point: ScalpPoint, type: HairType, noise: number) {
  const share = hairLeft(point, type, noise);
  return type === "shedding" ? 0.45 + 0.55 * share : share;
}

/** He loses his hair strand by strand as the page scrolls, then the visitor plants it back. */
export class ManScene extends StoryScene {
  // It keeps turning the same way, all the way round.
  protected readonly views: readonly [number, number, number][] = [[0.42, 0.02, 1], [0.8, 0.34, 0.9], [0.45, 0.16, 0.8], [2.5, 0.6, 0.88], [ROUND + 0.6, 0.22, 0.94], [ROUND + 1.1, 0.16, 0.86], [ROUND + 0.42, 0.06, 1], [ROUND + 0.42, 0.66, 0.92], [ROUND * 2 + 0.42, 0.02, 0.94]];
  protected target: THREE.Mesh | null = null;
  private hair: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | null = null;
  private long: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | null = null;
  private second: THREE.InstancedBufferAttribute | null = null;
  private spots: { at: number; x: number; y: number; z: number }[] = [];
  private done = 0;
  private wig: THREE.Group | null = null;
  private gone = { value: 0 };
  private tight = { value: 0 };
  private shades: Float32Array[] = [];
  private shadeStep = -1;
  private cover = { value: 0 };

  protected async load(loader: GLTFLoader) {
    const [{ scene: root }, { scene: wig }] = await Promise.all([loader.loadAsync(modelFile("head-bald.glb")), loader.loadAsync(modelFile("head-hair.glb"))]);
    if (this.dead) return;
    root.updateMatrixWorld(true);
    root.traverse((item) => {
      if (!(item instanceof THREE.Mesh)) return;
      const material = item.material as THREE.MeshStandardMaterial;
      const cloth = item.name === "shirt" || item.name === "collar";
      dressForLight(item, cloth ? "cloth" : "skin");
      if (item.name !== "bust" && item.name !== "scalp") {
        material.onBeforeCompile = (shader) => matter(shader, cloth ? "cloth" : "skin");
        material.customProgramCacheKey = () => `journey-${cloth}`;
      }
      if (cloth) material.color.set("#2c2244");
      if (material.map) material.map.anisotropy = 4;
      if (item.name === "bust") {
        material.bumpMap = material.map;
        material.bumpScale = 0.5;
        this.sharpen(material, "detail-skin.webp");
        material.onBeforeCompile = (shader) => {
          addSpot(shader);
          addEyes(shader, "man", this.eyes);
          matter(shader, "skin");
        };
        material.customProgramCacheKey = () => "journey-face";
      }
      if (item.name === "scalp") this.prepare(item, material);
    });
    this.scene.add(root);
    await breathe();
    if (this.dead) return;
    wig.updateMatrixWorld(true);
    wig.traverse((item) => {
      if (item instanceof THREE.Mesh) this.wear(item);
    });
    this.wig = wig;
    this.scene.add(wig);
  }

  private prepare(scalp: THREE.Mesh, material: THREE.MeshStandardMaterial) {
    this.target = scalp;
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
      matter(shader, "skin");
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
      fate[at * 4] = stage === 0 ? -9 : stage - 1 + turn * 0.4;
      fate[at * 4 + 1] = random() * 2 - 1;
      fate[at * 4 + 2] = random() * 2 - 1;
      fate[at * 4 + 3] = 3 + random() * 9;
      const donor = root.random < hairLeft(root.point, "bald", root.noise);
      second[at * 2] = donor ? 1 : 0;
      second[at * 2 + 1] = -1;
      if (!donor && stage !== 0 && insideHairline(root.point) > 0.02 && random() < 0.5) this.spots.push({ at, x: roots.getX(at), y: roots.getY(at), z: roots.getZ(at) });
    });
    this.hair = this.falling(strands, fate, second, { root: "#17110e", tip: "#6a5341" });
    this.second = shape.attributes.second as THREE.InstancedBufferAttribute;
  }

  /** His own hair: it thins out from the top while long strands lift off its surface. */
  private wear(mesh: THREE.Mesh) {
    const material = mesh.material as THREE.MeshStandardMaterial;
    dressForLight(mesh, "hair");
    material.color.setRGB(1.6, 1.36, 1.16);
    if (material.map) material.map.anisotropy = 4;
    material.bumpMap = material.map;
    material.bumpScale = 1;
    this.sharpen(material, "detail-hair.webp");
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uGone = this.gone;
      shader.uniforms.uTight = this.tight;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vSpot;\nuniform float uTight;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = (modelMatrix * vec4(position, 1.0)).xyz;\ntransformed += (vec3(0.0, 0.74, -0.01) - transformed) * uTight;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vSpot;\nuniform float uGone;")
        .replace("#include <map_fragment>", `
          if (uGone > 0.001) {
            // Long thin gaps, so it opens in locks and not in dots.
            vec3 cell = floor(vSpot * vec3(210.0, 34.0, 210.0));
            float lock = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
            if (clamp((1.0 - vSpot.y) / 0.62, 0.0, 1.0) * 0.45 + lock * 0.55 < uGone) discard;
          }
          #include <map_fragment>
          // The scan carries slivers of skin along the hairline.
          if (diffuseColor.r > 0.38 && vSpot.y < 0.95 && vSpot.z > -0.02) discard;`);
      matter(shader, "hair");
    };
    // Its shadow opens in the same locks.
    const depth = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
    depth.onBeforeCompile = (shader) => {
      shader.uniforms.uGone = this.gone;
      shader.uniforms.uTight = this.tight;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vSpot;\nuniform float uTight;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = (modelMatrix * vec4(position, 1.0)).xyz;\ntransformed += (vec3(0.0, 0.74, -0.01) - transformed) * uTight;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vSpot;\nuniform float uGone;")
        .replace("#include <map_fragment>", `
          vec3 cell = floor(vSpot * vec3(210.0, 34.0, 210.0));
          float lock = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
          if (clamp((1.0 - vSpot.y) / 0.62, 0.0, 1.0) * 0.45 + lock * 0.55 < uGone) discard;`);
    };
    mesh.customDepthMaterial = depth;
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
      fate.set([0.01 + (low * 0.45 + random() * 0.55) * 0.36, random() * 2 - 1, random() * 2 - 1, 1 + random() * 3], at * 4);
      second.set([-1, -1], at * 2);
      traits.setX(at, 0.07 + random() * 0.07);
    });
    this.long = this.falling(strands, fate, second, { root: "#3a2a20", tip: "#8a6a52" });
  }

  protected touch(point: THREE.Vector3) {
    if (!this.second) return;
    const { x: hx, y: hy, z: hz } = point;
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
    if (count === 0) return;
    this.done += count;
    if (this.planted(this.done / this.spots.length / REACH)) {
      // The last ones sprout in a wave from the middle outwards.
      for (const spot of this.spots) if (this.second.getY(spot.at) < 0) this.second.setY(spot.at, this.clock + Math.hypot(spot.x, spot.z) * 2.5);
      this.done = this.spots.length;
    }
    this.second.needsUpdate = true;
  }

  clear() {
    if (!this.second) return;
    for (const spot of this.spots) this.second.setY(spot.at, -1);
    this.second.needsUpdate = true;
    this.done = 0;
    this.planted(0);
    this.wake();
  }

  protected update(_: number, game: number) {
    const back = this.restored * THREE.MathUtils.smoothstep(game, 0.5, 1);
    for (const hair of [this.hair, this.long]) {
      if (!hair) continue;
      const { uLoss, uGame, uTime, uUnder } = hair.material.uniforms;
      uLoss.value = Math.min(LAST, this.place);
      uGame.value = game;
      hair.material.uniforms.uBack.value = back;
      hair.material.uniforms.uLong.value = this.spots.length ? 0.5 * (this.done / this.spots.length) + Math.max(back * 0.8, this.surge * 1.5) : 0;
      hair.material.uniforms.uSurge.value = this.surge;
      uTime.value = this.clock;
      uUnder.value = THREE.MathUtils.smoothstep(this.place, 0.04, 0.5);
    }
    // Hair that nobody can see is not worth drawing.
    if (this.hair) this.hair.visible = this.place > 0.04 && back < 0.95;
    if (this.target) this.shade(this.target, back);
    // At the end his hair comes back lock by lock, growing out from the scalp.
    const grown = THREE.MathUtils.smoothstep(back, 0.15, 0.95);
    this.gone.value = back > 0 ? 1 - grown : this.place / 0.48;
    this.tight.value = back > 0 ? 0.09 * (1 - THREE.MathUtils.smoothstep(back, 0.2, 1)) : 0;
    if (this.wig) this.wig.visible = this.place < 0.48 || grown > 0;
    if (this.long) this.long.visible = this.place > 0 && this.place < 1;
    return false;
  }

  private shade(scalp: THREE.Mesh, back: number) {
    const step = back > 0 ? LAST + 1 : Math.min(LAST, Math.floor(this.place));
    this.cover.value = back > 0 ? back : Math.min(1, this.place - step);
    if (step === this.shadeStep) return;
    this.shadeStep = step;
    const shade = scalp.geometry.attributes.shade as THREE.BufferAttribute;
    for (let at = 0; at < shade.count; at += 1) shade.setXY(at, this.shades[step][at], (this.shades[step + 1] ?? this.shades[0])[at]);
    shade.needsUpdate = true;
  }
}
