import * as THREE from "three";
import { flatten, graftsPlanned, hairLeft, insideHairline, type ScalpPoint } from "@/lib/hairField";
import type { HairType } from "@/lib/hairTypes";
import { seeded } from "@/lib/strands";

/** Every strand is one bent ribbon. They are all drawn in a single instanced call. */
const SEGMENTS = 5;

const VERTEX = /* glsl */ `
  attribute vec3 root;
  attribute vec3 up;
  attribute vec3 comb;
  attribute vec4 traits; // length, random, tone, lift
  attribute vec4 state;  // size before, size after, graft before, graft after
  uniform float uBlend;
  uniform float uWidth;
  varying float vAlong;
  varying float vTone;
  varying float vGraft;
  varying vec3 vTangent;
  varying vec3 vView;
  varying vec3 vUp;

  vec3 along(float t, float size) {
    float s = size * t;
    return root + up * (s * traits.w * (1.0 - 0.45 * t) - s * s * 2.1) + comb * s * (0.62 + 0.38 * t);
  }

  void main() {
    float turn = smoothstep(0.0, 1.0, clamp(uBlend * 1.5 - traits.y * 0.5, 0.0, 1.0));
    float grown = mix(state.x, state.y, turn);
    float size = traits.x * grown;
    float t = position.y;
    vec3 here = along(t, size);
    vec3 ahead = along(t + 0.12, size);
    vec4 view = modelViewMatrix * vec4(here, 1.0);
    vec3 tangent = normalize((modelViewMatrix * vec4(ahead, 1.0)).xyz - view.xyz + vec3(1e-6));
    vec3 side = normalize(cross(tangent, normalize(view.xyz)));
    view.xyz += side * position.x * uWidth * (1.0 - 0.72 * t) * smoothstep(0.02, 0.35, grown);
    vAlong = t;
    vTone = traits.z;
    vGraft = mix(state.z, state.w, turn);
    vTangent = tangent;
    vView = normalize(-view.xyz);
    vUp = normalize(normalMatrix * up);
    gl_Position = grown < 0.02 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * view;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform vec3 uRoot;
  uniform vec3 uTip;
  uniform vec3 uGraft;
  uniform vec3 uKey;    // where the main light stands, seen from the camera
  uniform vec2 uLevels; // strength of the main light and of the rim light
  varying float vAlong;
  varying float vTone;
  varying float vGraft;
  varying vec3 vTangent;
  varying vec3 vView;
  varying vec3 vUp;

  float shine(vec3 light, float power) {
    float d = dot(vTangent, normalize(light + vView));
    return pow(sqrt(max(0.0, 1.0 - d * d)), power);
  }

  void main() {
    vec3 key = normalize(uKey);
    vec3 rim = normalize(vec3(-0.8, 0.5, -0.45));
    vec3 base = mix(uRoot, uTip, smoothstep(0.0, 1.0, vAlong) * 0.75 + vTone * 0.25) * (0.72 + 0.56 * vTone);
    base = mix(base, uGraft * (0.7 + 0.5 * vTone), vGraft * 0.85);
    float facing = 0.45 + 0.55 * max(0.0, dot(vUp, key));
    float wrap = sqrt(max(0.0, 1.0 - pow(dot(vTangent, key), 2.0)));
    vec3 color = base * uLevels.x * (0.5 + 0.9 * facing * wrap) * mix(0.42, 1.0, smoothstep(0.0, 0.55, vAlong));
    color += (base * 1.1 + 0.018) * shine(key, 48.0) * 0.8 * facing * uLevels.x;
    color += base * shine(rim, 16.0) * 0.35 * uLevels.y;
    // In the dark only the hairs at the outline catch the light.
    color += vec3(0.5, 0.47, 0.44) * pow(1.0 - abs(dot(vUp, vView)), 3.0) * max(0.0, uLevels.y - 1.0) * 0.16;
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

interface Root { point: ScalpPoint; random: number; noise: number }

/** Roots spread evenly over the scalp, each with its own growth direction. */
export class HairStrands {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private roots: Root[] = [];
  private state: THREE.InstancedBufferAttribute;

  constructor(scalp: THREE.Mesh, count: number) {
    const random = seeded(7);
    const positions: number[] = [];
    const ups: number[] = [];
    const combs: number[] = [];
    const traits: number[] = [];

    // Area-weighted picks over the triangles that carry hair.
    const geometry = scalp.geometry;
    const index = geometry.index!;
    const place = geometry.attributes.position;
    const normal = geometry.attributes.normal;
    const corner = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const edge = [new THREE.Vector3(), new THREE.Vector3()];
    const faces: number[] = [];
    const areas: number[] = [];
    let total = 0;
    for (let face = 0; face < index.count; face += 3) {
      corner.forEach((item, at) => item.fromBufferAttribute(place, index.getX(face + at)).applyMatrix4(scalp.matrixWorld));
      const point = flatten(corner[0].x, corner[0].y, corner[0].z);
      if (insideHairline(point) < -0.08) continue;
      total += edge[0].subVectors(corner[1], corner[0]).cross(edge[1].subVectors(corner[2], corner[0])).length();
      faces.push(face);
      areas.push(total);
    }

    const spot = new THREE.Vector3();
    const up = new THREE.Vector3();
    const part = new THREE.Vector3();
    const comb = new THREE.Vector3();
    const whorl = new THREE.Vector3(0.025, 0.93, -0.1);
    const upright = new THREE.Matrix3().getNormalMatrix(scalp.matrixWorld);
    for (let strand = 0; strand < count; strand += 1) {
      const wanted = random() * total;
      let low = 0;
      let high = areas.length - 1;
      while (low < high) {
        const middle = (low + high) >> 1;
        if (areas[middle] < wanted) low = middle + 1;
        else high = middle;
      }
      let a = random();
      let b = random();
      if (a + b > 1) { a = 1 - a; b = 1 - b; }
      const weights = [1 - a - b, a, b];
      spot.set(0, 0, 0);
      up.set(0, 0, 0);
      weights.forEach((weight, at) => {
        const vertex = index.getX(faces[low] + at);
        spot.addScaledVector(part.fromBufferAttribute(place, vertex).applyMatrix4(scalp.matrixWorld), weight);
        up.addScaledVector(part.fromBufferAttribute(normal, vertex).applyMatrix3(upright), weight);
      });
      up.normalize();

      const point = flatten(spot.x, spot.y, spot.z);
      // Out of the whorl on top, down and slightly back at the sides, in loose locks.
      comb.subVectors(spot, whorl).normalize();
      const low_ = Math.min(1, Math.max(0, (point.r - 0.9) / 0.7));
      comb.lerp(part.set(Math.sign(spot.x) * 0.05, -1, point.v > -1 ? -0.45 : 0), low_);
      const lock = Math.sin(spot.x * 61 + spot.z * 47) + Math.sin(spot.x * 113 - spot.z * 83 + spot.y * 71);
      comb.addScaledVector(part.crossVectors(up, comb).normalize(), lock * 0.16 + (random() - 0.5) * 0.34);
      comb.addScaledVector(up, -comb.dot(up)).normalize();

      const near = Math.min(1, Math.max(0, insideHairline(point) / 0.35));
      const length = (0.064 - 0.043 * low_) * (0.45 + 0.55 * near) * (0.72 + random() * 0.5) + 0.004;
      const chance = random();
      positions.push(spot.x, spot.y, spot.z);
      ups.push(up.x, up.y, up.z);
      combs.push(comb.x, comb.y, comb.z);
      traits.push(length, chance, Math.min(1, Math.max(0, 0.5 + lock * 0.13 + (random() - 0.5) * 0.6)), 0.42 + random() * 0.3 - low_ * 0.2);
      this.roots.push({ point, random: random(), noise: random() * 2 - 1 });
    }

    const ribbon: number[] = [];
    const order: number[] = [];
    for (let row = 0; row <= SEGMENTS; row += 1) {
      ribbon.push(-0.5, row / SEGMENTS, 0, 0.5, row / SEGMENTS, 0);
      if (row < SEGMENTS) order.push(row * 2, row * 2 + 1, row * 2 + 2, row * 2 + 1, row * 2 + 3, row * 2 + 2);
    }
    const shape = new THREE.InstancedBufferGeometry();
    shape.setAttribute("position", new THREE.Float32BufferAttribute(ribbon, 3));
    shape.setIndex(order);
    shape.setAttribute("root", new THREE.InstancedBufferAttribute(new Float32Array(positions), 3));
    shape.setAttribute("up", new THREE.InstancedBufferAttribute(new Float32Array(ups), 3));
    shape.setAttribute("comb", new THREE.InstancedBufferAttribute(new Float32Array(combs), 3));
    shape.setAttribute("traits", new THREE.InstancedBufferAttribute(new Float32Array(traits), 4));
    this.state = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
    this.state.setUsage(THREE.DynamicDrawUsage);
    shape.setAttribute("state", this.state);
    shape.instanceCount = count;

    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      side: THREE.DoubleSide,
      uniforms: {
        uBlend: { value: 1 },
        // Fewer strands are drawn a little wider, so phones get the same cover.
        uWidth: { value: 0.00125 * Math.sqrt(46000 / count) },
        uRoot: { value: new THREE.Color("#14100c") },
        uTip: { value: new THREE.Color("#524131") },
        uKey: { value: new THREE.Vector3(0.5, 0.9, 0.75) },
        uLevels: { value: new THREE.Vector2(1, 1) },
        uGraft: { value: new THREE.Color("#a87650") },
      },
    });
    this.mesh = new THREE.Mesh(shape, material);
    this.mesh.frustumCulled = false;
  }

  /** Aim at a type. The change itself is played by `uBlend`. */
  set(type: HairType, planned: boolean) {
    const { array } = this.state;
    const blend = this.mesh.material.uniforms.uBlend.value as number;
    this.roots.forEach((root, at) => {
      const slot = at * 4;
      const own = hairLeft(root.point, type, root.noise);
      const graft = planned ? graftsPlanned(root.point, type, root.noise) : 0;
      const isOwn = root.random < own;
      const isGraft = !isOwn && root.random < own + graft;
      // Hair at the edge of a bald area is shorter and finer.
      const thin = type === "shedding" && own < 0.9 ? 0.85 : 0.35 + 0.65 * Math.min(1, own * 1.15);
      // Start from what is on screen now, in case the last change is still running.
      const turn = THREE.MathUtils.smoothstep(THREE.MathUtils.clamp(blend * 1.5 - 0.25, 0, 1), 0, 1);
      array[slot] += (array[slot + 1] - array[slot]) * turn;
      array[slot + 1] = isOwn ? thin : isGraft ? 0.9 : 0;
      array[slot + 2] += (array[slot + 3] - array[slot + 2]) * turn;
      // A strand that disappears keeps its colour on the way out.
      array[slot + 3] = isGraft ? 1 : isOwn ? 0 : array[slot + 2];
      if (array[slot] < 0.02) array[slot + 2] = array[slot + 3];
    });
    this.state.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
