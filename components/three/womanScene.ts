import * as THREE from "three";
import type { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { addEyes } from "@/components/three/eyes";
import { breathe } from "@/components/three/device";
import { dressForLight, matter, type Matter } from "@/components/three/light";
import { StoryScene } from "@/components/three/story";
import { HairStrands } from "@/components/three/strands";
import { seeded } from "@/lib/strands";
import { modelFile } from "@/components/three/files";

/** Where the hair thins at each stop: half the width of the parting, and the share of hair lost inside it. */
const STOPS: readonly [width: number, loss: number][] = [[0.006, 0], [0.022, 0.55], [0.038, 0.76], [0.058, 0.86], [0.096, 0.94]];
const LAST = STOPS.length - 1;
/** Top of her head, seen from above. Inside it the lost hair can come back. */
const BOX = { x: -0.14, z: -0.08, size: 0.3 };
const CELLS = 48;

const mix = THREE.MathUtils.lerp;
const smooth = THREE.MathUtils.smoothstep;

function thinning(place: number) {
  const at = Math.min(LAST - 1, Math.floor(place));
  const part = Math.min(1, place - at);
  return [mix(STOPS[at][0], STOPS[at + 1][0], part), mix(STOPS[at][1], STOPS[at + 1][1], part)] as const;
}

/** Share of hair lost at a point of the top. The same sum runs in the shader. */
function lost(x: number, y: number, z: number, width: number, loss: number) {
  const wide = width * mix(0.62, 1, smooth(z, -0.02, 0.13));
  return loss * (1 - smooth(Math.abs(x - 0.014), wide * 0.15, wide * 1.6)) * smooth(z, 0, 0.075) * (1 - smooth(z, 0.13, 0.182)) * smooth(y, 0.85, 0.885);
}

const LOST = /* glsl */ `
  varying vec3 vSpot;
  uniform vec2 uThin;
  uniform sampler2D uGrown;
  uniform float uFilled;
  float lostAt(vec3 p) {
    float wide = uThin.x * mix(0.62, 1.0, smoothstep(-0.02, 0.13, p.z));
    return uThin.y * (1.0 - smoothstep(wide * 0.15, wide * 1.6, abs(p.x - 0.014))) * smoothstep(0.0, 0.075, p.z) * (1.0 - smoothstep(0.13, 0.182, p.z)) * smoothstep(0.85, 0.885, p.y);
  }
  float grownAt(vec3 p) {
    return texture2D(uGrown, (p.xz - vec2(${BOX.x}, ${BOX.z})) / ${BOX.size}).r;
  }
  float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  // Her hair falls to both sides of the parting, so the gaps run that way too.
  float lockAt(vec3 p) {
    float side = step(0.014, p.x);
    float along = p.z + abs(p.x - 0.014) * 0.25;
    float fine = floor(along * 760.0);
    return 0.62 * chance(vec2(fine, side + floor(abs(p.x - 0.014) * 9.0 + chance(vec2(fine, 3.0)) * 4.0) * 2.0)) + 0.38 * chance(vec2(floor(along * 170.0), 7.0 + side));
  }
`;

/** She does not go bald: the parting widens stop by stop. In the last scene the visitor fills it in. */
export class WomanScene extends StoryScene {
  protected readonly views: readonly [number, number, number][] = [[0.4, 0.02, 1], [0.3, 0.42, 0.88], [-0.12, 0.66, 0.78], [-0.42, 0.72, 0.8], [0.25, 0.78, 0.76], [0.08, 0.8, 0.84], [Math.PI * 2 + 0.4, 0.02, 0.94]];
  protected centre = 0.665;
  protected target: THREE.Mesh | null = null;
  private thin = { value: new THREE.Vector2(STOPS[0][0], 0) };
  private filled = { value: 0 };
  private share = 0;
  private fill = new Float32Array(CELLS * CELLS);
  private now = new Float32Array(CELLS * CELLS);
  private weight = new Float32Array(CELLS * CELLS);
  private grown = new THREE.DataTexture(new Uint8Array(CELLS * CELLS), CELLS, CELLS, THREE.RedFormat);
  private hair: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | null = null;
  private thinHair: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | null = null;
  private sprouts: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | null = null;
  private roots: { x: number; z: number }[] = [];

  protected async load(loader: GLTFLoader) {
    this.grown.magFilter = this.grown.minFilter = THREE.LinearFilter;
    this.grown.unpackAlignment = 1;
    this.grown.needsUpdate = true;
    const { scene: root } = await loader.loadAsync(modelFile("head-woman.glb"));
    if (this.dead) return;
    root.updateMatrixWorld(true);
    const parts: Record<string, THREE.Mesh> = {};
    root.traverse((item) => {
      if (!(item instanceof THREE.Mesh)) return;
      parts[item.name] = item;
      const material = item.material as THREE.MeshStandardMaterial;
      const cloth = item.name === "shirt" || item.name === "collar";
      dressForLight(item, cloth ? "cloth" : item.name === "hair" ? "strands" : "skin");
      if (cloth) {
        material.onBeforeCompile = (shader) => matter(shader, "cloth");
        material.customProgramCacheKey = () => "journey-true";
      }
      if (item.name === "shirt" || item.name === "collar") material.color.set("#3d2f5e");
      if (item.name === "hair") material.color.setRGB(1.05, 0.99, 0.92);
      if (material.map) material.map.anisotropy = 4;
    });
    const body = parts.woman.material as THREE.MeshStandardMaterial;
    body.bumpMap = body.map;
    body.bumpScale = 0.5;
    this.sharpen(body, "detail-woman.webp");
    const long = parts.hair.material as THREE.MeshStandardMaterial;
    long.bumpMap = long.map;
    long.bumpScale = 1;
    this.open(body, "if (lostAt(vSpot) * (1.0 - grownAt(vSpot)) > lockAt(vSpot)) discard;", true);
    // The long hair opens strand by strand at the parting, and loses volume all the way down.
    this.open(long, `
      float strand = chance(vec2(floor(vMapUv.x * 210.0), 5.0)) * 0.7 + chance(vec2(floor(vMapUv.x * 52.0), 9.0)) * 0.3;
      float less = uThin.y * (1.0 - uFilled) * (0.12 + 0.3 * vMapUv.y) + 0.35 * smoothstep(0.9, 1.0, vMapUv.y);
      if (less > strand || lostAt(vSpot) * (1.0 - grownAt(vSpot)) > lockAt(vSpot)) discard;`, false, "strands");
    this.open(parts.cap.material as THREE.MeshStandardMaterial, "if (lostAt(vSpot) > 0.02) discard;", false, "hair");
    this.open(parts.under.material as THREE.MeshStandardMaterial, `
      float bare = lostAt(vSpot) * (1.0 - uFilled);
      if (bare < 0.015) discard;
      // Hair roots darken the scalp, most of all where hair is left.
      float stubble = (1.0 - bare * 0.72) * (0.65 + 0.35 * lockAt(vSpot));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.1, 0.055), clamp(stubble, 0.0, 1.0));`, false, null);
    // The scalp lies under hair that the shadow map still counts, so it takes light without it.
    parts.under.receiveShadow = parts.under.castShadow = parts.cap.castShadow = false;
    this.target = parts.under;
    this.scene.add(root);

    for (let at = 0; at < this.weight.length; at += 1) {
      const [x, z] = [BOX.x + ((at % CELLS) + 0.5) / CELLS * BOX.size, BOX.z + (Math.floor(at / CELLS) + 0.5) / CELLS * BOX.size];
      this.weight[at] = lost(x, 1, z, ...STOPS[LAST]) > 0.3 ? 1 : 0;
    }
    this.fall(parts.hair);
    await breathe();
    if (this.dead) return;
    this.fine(parts.under);
    this.sprout(parts.under);
  }

  private open(material: THREE.MeshStandardMaterial, body: string, face = false, kind: Matter | null = "skin") {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uThin = this.thin;
      shader.uniforms.uGrown = { value: this.grown };
      shader.uniforms.uFilled = this.filled;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vSpot;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = (modelMatrix * vec4(position, 1.0)).xyz;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\n${LOST}`)
        .replace("#include <map_fragment>", `#include <map_fragment>\n${body}`);
      if (face) addEyes(shader, "woman", this.eyes);
      if (kind) matter(shader, kind);
    };
    material.customProgramCacheKey = () => `woman-${body.length}`;
  }

  private region = {
    keep: (spot: THREE.Vector3) => lost(spot.x, spot.y, spot.z, ...STOPS[LAST]) > 0.06,
    comb: (spot: THREE.Vector3, out: THREE.Vector3) => {
      out.set(Math.sign(spot.x - 0.014), -0.1, -0.12 + Math.sin(spot.x * 400 + spot.z * 190) * 0.16).normalize();
    },
  };

  /** Long fair strands that leave with the locks they belong to. */
  private fall(mesh: THREE.Mesh) {
    const strands = new HairStrands(mesh, Math.round(this.options.strands / 12), this.region);
    const { root, traits } = strands.mesh.geometry.attributes as Record<string, THREE.InstancedBufferAttribute>;
    const random = seeded(51);
    const fate = new Float32Array(strands.roots.length * 4);
    const second = new Float32Array(strands.roots.length * 2).fill(-1);
    strands.roots.forEach((_, at) => {
      const chance = random();
      let when = 0.02;
      while (when < LAST && lost(root.getX(at), root.getY(at), root.getZ(at), ...thinning(when)) < chance) when += 0.04;
      fate.set([when >= LAST ? 99 : Math.min(LAST - 0.6, when), random() * 2 - 1, random() * 2 - 1, 1 + random() * 3], at * 4);
      traits.setX(at, 0.1 + random() * 0.1);
    });
    this.hair = this.falling(strands, fate, second, { root: "#5a4735", tip: "#b59c7e" });
  }

  /** Fine hair left on the scalp between the locks. It thins too, but some of it always stays. */
  private fine(under: THREE.Mesh) {
    const inside = (spot: THREE.Vector3) => lost(spot.x, spot.y, spot.z, ...STOPS[LAST]) > 0.3;
    const strands = new HairStrands(under, Math.round(this.options.strands / 9), { ...this.region, keep: inside });
    const { root, traits } = strands.mesh.geometry.attributes as Record<string, THREE.InstancedBufferAttribute>;
    const random = seeded(63);
    const fate = new Float32Array(strands.roots.length * 4);
    const second = new Float32Array(strands.roots.length * 2).fill(0);
    strands.roots.forEach((_, at) => {
      const chance = 0.3 + random() * 1.1;
      let when = 0.3;
      while (when < LAST && lost(root.getX(at), root.getY(at), root.getZ(at), ...thinning(when)) < chance) when += 0.04;
      fate.set([when >= LAST ? 99 : Math.min(LAST - 0.6, when), random() * 2 - 1, random() * 2 - 1, 1 + random() * 3], at * 4);
      second[at * 2 + 1] = -1;
      traits.setXYZW(at, 0.05 + random() * 0.05, traits.getY(at), traits.getZ(at), 0.16 + random() * 0.12);
    });
    this.thinHair = this.falling(strands, fate, second, { root: "#43342a", tip: "#8d7666" });
  }

  /** New hair, in copper like every planned graft on the site. */
  private sprout(under: THREE.Mesh) {
    const strands = new HairStrands(under, Math.round(this.options.strands / 9), this.region);
    const { root, traits } = strands.mesh.geometry.attributes as Record<string, THREE.InstancedBufferAttribute>;
    const random = seeded(77);
    const fate = new Float32Array(strands.roots.length * 4);
    const second = new Float32Array(strands.roots.length * 2);
    strands.roots.forEach((_, at) => {
      fate[at * 4] = -9;
      second[at * 2 + 1] = -1;
      traits.setXYZW(at, 0.03 + random() * 0.03, traits.getY(at), traits.getZ(at), 0.3 + random() * 0.25);
      this.roots.push({ x: root.getX(at), z: root.getZ(at) });
    });
    this.sprouts = this.falling(strands, fate, second);
  }

  protected touch(point: THREE.Vector3) {
    const reach = 0.03;
    for (let at = 0; at < this.fill.length; at += 1) {
      const x = BOX.x + ((at % CELLS) + 0.5) / CELLS * BOX.size;
      const z = BOX.z + (Math.floor(at / CELLS) + 0.5) / CELLS * BOX.size;
      this.fill[at] = Math.max(this.fill[at], 1 - smooth(Math.hypot(x - point.x, z - point.z), reach * 0.55, reach * 1.25));
    }
    const second = this.sprouts!.geometry.attributes.second as THREE.InstancedBufferAttribute;
    this.roots.forEach(({ x, z }, at) => {
      const far = Math.hypot(x - point.x, z - point.z);
      if (far < reach && second.getY(at) < 0) second.setY(at, this.clock + (far / reach) * 0.25);
    });
    second.needsUpdate = true;
    let full = 0;
    let all = 0;
    this.weight.forEach((weight, at) => { all += weight; full += weight * this.fill[at]; });
    this.share = full / all;
    if (!this.planted(this.share / 0.7)) return;
    this.share = 1;
    this.fill.fill(1);
    this.roots.forEach(({ x, z }, at) => {
      if (second.getY(at) < 0) second.setY(at, this.clock + Math.hypot(x - 0.014, z - 0.1) * 3);
    });
  }

  clear() {
    this.fill.fill(0);
    this.share = 0;
    this.back.aim = 0;
    const second = this.sprouts?.geometry.attributes.second as THREE.InstancedBufferAttribute | undefined;
    if (!second) return;
    for (let at = 0; at < second.count; at += 1) second.setY(at, -1);
    second.needsUpdate = true;
    this.options.onPlant(0);
    this.wake();
  }

  protected update(step: number, game: number) {
    const loss = Math.min(LAST, this.place);
    const [width, share] = thinning(loss);
    this.thin.value.set(width, share * (1 - this.restored * smooth(game, 0.5, 1)));
    for (const hair of [this.hair, this.thinHair, this.sprouts]) {
      if (!hair) continue;
      const { uLoss, uGame, uTime } = hair.material.uniforms;
      uLoss.value = loss;
      uGame.value = game;
      hair.material.uniforms.uSurge.value = this.surge;
      hair.material.uniforms.uLong.value = this.surge * 0.5;
      hair.material.uniforms.uLift.value = 0.12;
      hair.material.uniforms.uBack.value = this.restored * smooth(game, 0.5, 1);
      uTime.value = this.clock;
    }
    if (this.hair) this.hair.visible = this.place > 0 && this.place < LAST;
    if (this.thinHair) this.thinHair.visible = this.place > 0.1;
    if (this.sprouts) this.sprouts.visible = game > 0;

    // The locks fill in a little after the new hairs. Scrolling back to the story takes them away.
    const bytes = this.grown.image.data as Uint8Array;
    const risen = smooth(this.surge, 0.25, 0.8);
    const filled = Math.max(this.share, risen) * game;
    let moving = Math.abs(filled - this.filled.value) > 0.004;
    this.filled.value = moving && !this.options.still ? mix(this.filled.value, filled, 1 - Math.exp(-step * 1.6)) : filled;
    this.now.forEach((value, at) => {
      const aim = Math.max(this.fill[at], risen) * game;
      if (Math.abs(aim - value) < 0.004) return;
      moving = true;
      this.now[at] = value + (aim - value) * (this.options.still ? 1 : 1 - Math.exp(-step * 2.2));
      bytes[at] = Math.round(this.now[at] * 255);
    });
    if (moving) this.grown.needsUpdate = true;
    return moving;
  }

  dispose() {
    super.dispose();
    this.grown.dispose();
  }
}
