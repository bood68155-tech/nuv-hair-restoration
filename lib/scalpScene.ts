import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { ZONE_INDEX, fringe, isLost, zoneAt } from "@/lib/scalpPattern";
import type { NorwoodStage, SelectableZone } from "@/types/clinic";

export type ScalpView = "front" | "side" | "top" | "back";

export interface ScalpScene {
  setPattern: (stage: NorwoodStage, zones: SelectableZone[]) => void;
  setMonth: (month: number) => void;
  setView: (view: ScalpView, animate: boolean) => void;
  dispose: () => void;
}

const SEGMENTS = 6;
const TARGET = new THREE.Vector3(0, -0.08, -0.06);
const VIEWS: Record<ScalpView, [number, number, number]> = {
  front: [-2.1, 1.5, 7.9],
  side: [-7.9, 1.2, 1.6],
  top: [-0.4, 7.4, 3.7],
  back: [-2.1, 4.6, -6.6],
};

/** Usual growth after a session: stubble, shedding, regrowth from month 3, full length near 12. */
const GROWTH: [number, number][] = [[0, 0.04], [1, 0.015], [2, 0.015], [3, 0.12], [6, 0.52], [9, 0.82], [12, 1]];

function growthAt(month: number): number {
  for (let i = 1; i < GROWTH.length; i += 1) {
    const [m1, g1] = GROWTH[i];
    const [m0, g0] = GROWTH[i - 1];
    if (month <= m1) return g0 + ((month - m0) / (m1 - m0)) * (g1 - g0);
  }
  return 1;
}

/** Small seeded generator so every visitor sees the same head of hair. */
function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Roots {
  count: number;
  position: Float32Array;
  normal: Float32Array;
  direction: Float32Array;
  /** length, random, lift */
  shape: Float32Array;
}

const SKULL = new THREE.Vector3(0, 0.36, -0.14);

/** Outward direction of the skull, treated as an ellipsoid so strands never see mesh noise. */
function outward(p: THREE.Vector3, target: THREE.Vector3): THREE.Vector3 {
  target.copy(p).sub(SKULL);
  return target.set(target.x / 0.593, target.y / 0.74, target.z / 0.903).normalize();
}

/** Scatter hair roots evenly over the scalp mesh and comb them to the side and back. */
function scatterRoots(scalp: THREE.Mesh, wanted: number): Roots {
  const rand = seeded(7);
  const pos = scalp.geometry.attributes.position;
  const index = scalp.geometry.index!;
  const corner = (i: number, target: THREE.Vector3) =>
    target.fromBufferAttribute(pos, index.getX(i)).applyMatrix4(scalp.matrixWorld);
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

  const triangles: number[] = [];
  const areas: number[] = [];
  let total = 0;
  for (let i = 0; i < index.count; i += 3) {
    corner(i, a);
    corner(i + 1, b);
    corner(i + 2, c);
    if (fringe((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3) < -0.04) continue;
    total += b.sub(a).cross(c.sub(a)).length();
    triangles.push(i);
    areas.push(total);
  }

  const roots: Roots = {
    count: 0,
    position: new Float32Array(wanted * 3),
    normal: new Float32Array(wanted * 3),
    direction: new Float32Array(wanted * 3),
    shape: new Float32Array(wanted * 3),
  };
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const down = new THREE.Vector3();
  const clamp = THREE.MathUtils.clamp;

  for (let k = 0; k < wanted; k += 1) {
    const pick = rand() * total;
    let lo = 0;
    let hi = areas.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (areas[mid] < pick) lo = mid + 1;
      else hi = mid;
    }
    const i = triangles[lo];
    let u = rand();
    let v = rand();
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    corner(i, a);
    corner(i + 1, b);
    corner(i + 2, c);
    p.copy(a).addScaledVector(b.sub(a), u).addScaledVector(c.sub(a), v);

    const edge = fringe(p.x, p.y, p.z) + (rand() - 0.5) * 0.04;
    if (edge < 0 || (Math.abs(p.x) > 0.8 && p.y < 0.12)) continue;

    outward(p, n);
    const top = clamp((p.y - 0.45) / 0.35, 0, 1);
    dir.set(0.75, 1.1 * clamp((p.z - 0.1) / 0.6, 0, 1), -0.75).multiplyScalar(top);
    down.set(0, -1, p.z > -0.1 ? -0.75 : -0.35).multiplyScalar(1 - top);
    dir.add(down);
    dir.addScaledVector(n, -dir.dot(n)).normalize();
    // Neighbouring hairs lean together in soft locks.
    const lock = Math.sin(p.x * 31 + p.y * 17 + p.z * 23) + Math.sin(-p.x * 19 + p.y * 29 + p.z * 37);
    down.crossVectors(n, dir);
    dir.addScaledVector(down, lock * 0.09 + (rand() - 0.5) * 0.3).normalize();

    const j = roots.count;
    roots.count += 1;
    p.toArray(roots.position, j * 3);
    n.toArray(roots.normal, j * 3);
    dir.toArray(roots.direction, j * 3);
    roots.shape[j * 3] = 0.42 * (0.42 + 0.58 * top) * (0.45 + 0.55 * Math.min(1, edge / 0.2)) * (0.74 + 0.36 * rand());
    roots.shape[j * 3 + 1] = rand();
    roots.shape[j * 3 + 2] = 0.1 + 0.4 * top * clamp((p.z + 0.4) / 1, 0, 1);
  }
  return roots;
}

/** One hair: a thin strip that the vertex shader bends over the skull and turns to the camera. */
function strandGeometry(): THREE.InstancedBufferGeometry {
  const geometry = new THREE.InstancedBufferGeometry();
  const vertices: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= SEGMENTS; i += 1) {
    vertices.push(-1, i / SEGMENTS, 0, 1, i / SEGMENTS, 0);
    if (i < SEGMENTS) {
      const k = i * 2;
      indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  return geometry;
}

const HAIR_VERTEX = /* glsl */ `
  attribute vec3 aRoot, aNormal, aDir;
  attribute vec3 aShape;
  attribute float aFrom, aTo;
  uniform float uMix, uGrow, uWidth;
  varying vec3 vTangent, vView, vNormalW;
  varying float vT, vRand, vGraft;

  // state: 0 = lost and not selected, 1 = native hair, 2 = graft that grows with the month
  float grown(float state) {
    if (state > 1.5) return clamp(uGrow * (0.86 + 0.28 * aShape.y), 0.0, 1.0);
    return state;
  }
  vec3 along(float s) {
    return aRoot + aDir * s + aNormal * (aShape.z * s - s * s * (0.55 + aShape.z * 0.75) + 0.004 + 0.016 * aShape.y * smoothstep(0.0, 0.1, s));
  }
  void main() {
    float scale = mix(grown(aFrom), grown(aTo), uMix);
    float len = aShape.x * scale;
    float s = position.y * len;
    vec4 world = modelMatrix * vec4(along(s), 1.0);
    vec3 tangent = normalize(along(s + 0.01) - along(s));
    vec3 view = normalize(cameraPosition - world.xyz);
    vec3 side = normalize(cross(tangent, view));
    float taper = 1.0 - 0.75 * position.y * position.y;
    world.xyz += side * position.x * uWidth * taper * step(0.004, len);
    vTangent = tangent;
    vView = view;
    vNormalW = aNormal;
    vT = position.y;
    vRand = aShape.y;
    vGraft = step(1.5, mix(aFrom, aTo, step(0.5, uMix)));
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const HAIR_FRAGMENT = /* glsl */ `
  varying vec3 vTangent, vView, vNormalW;
  varying float vT, vRand, vGraft;
  float lobe(vec3 t, vec3 h, float power) {
    float d = dot(t, h);
    return pow(sqrt(max(0.0, 1.0 - d * d)), power);
  }
  void main() {
    vec3 light = normalize(vec3(-0.55, 0.8, 0.55));
    vec3 t = normalize(vTangent + vNormalW * (vRand - 0.5) * 0.22);
    vec3 h = normalize(light + normalize(vView));
    float wrap = 0.35 + 0.65 * max(0.0, dot(vNormalW, light) * 0.6 + 0.4);
    vec3 base = mix(vec3(0.034, 0.020, 0.012), vec3(0.105, 0.060, 0.034), vRand);
    base = mix(base, base * vec3(1.55, 1.2, 1.0), vGraft * 0.5);
    vec3 color = base * wrap * (0.45 + 0.55 * smoothstep(0.0, 0.5, vT));
    color += vec3(0.30, 0.20, 0.13) * lobe(t, h, 42.0) * wrap * (0.35 + 0.4 * vRand);
    color += vec3(0.20, 0.15, 0.11) * lobe(t, h, 180.0) * wrap * 0.45;
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

const DOT_VERTEX = /* glsl */ `
  attribute vec3 aNormal;
  attribute float aFrom, aTo, aShow;
  uniform float uMix, uFade, uSize;
  varying float vAlpha, vPlanned;
  void main() {
    float state = mix(aFrom, aTo, step(0.5, uMix));
    vPlanned = step(1.5, state);
    vAlpha = aShow * (vPlanned > 0.5 ? uFade : (state < 0.5 ? 0.38 : 0.0));
    vec4 mv = modelViewMatrix * vec4(position + aNormal * 0.007, 1.0);
    vec3 facing = normalize(normalMatrix * aNormal);
    vAlpha *= smoothstep(0.02, 0.25, dot(facing, normalize(-mv.xyz)));
    gl_PointSize = vAlpha > 0.01 ? uSize * (vPlanned > 0.5 ? 1.0 : 0.7) / -mv.z : 0.0;
    gl_Position = projectionMatrix * mv;
  }
`;

const DOT_FRAGMENT = /* glsl */ `
  varying float vAlpha, vPlanned;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = vAlpha * smoothstep(0.5, 0.38, d);
    if (a < 0.01) discard;
    gl_FragColor = vec4(mix(vec3(0.16, 0.09, 0.06), vec3(0.012, 0.075, 0.045), vPlanned), a);
    #include <colorspace_fragment>
  }
`;

export async function createScalpScene(host: HTMLElement, onZone: (zone: SelectableZone) => void): Promise<ScalpScene> {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 40);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04);
  room.dispose();
  pmrem.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.42;
  scene.add(new THREE.HemisphereLight(0xfffaf2, 0xb9c4b6, 0.7));
  const key = new THREE.DirectionalLight(0xfff3e4, 1.9);
  key.position.set(-3.2, 4.2, 5);
  const fill = new THREE.DirectionalLight(0xf2f5ef, 0.55);
  fill.position.set(4.6, 1.2, 3.4);
  const rim = new THREE.DirectionalLight(0xffeedd, 1.1);
  rim.position.set(2.4, 3, -4.8);
  scene.add(key, fill, rim);

  let gltf;
  try {
    gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync("/models/scalp.glb");
  } catch (error) {
    environment.dispose();
    renderer.dispose();
    throw error;
  }
  const model = gltf.scene;
  model.updateMatrixWorld(true);
  let scalp: THREE.Mesh | null = null;
  model.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const source = child.material as THREE.MeshStandardMaterial;
    const skin = child.name === "Scalp";
    child.material = new THREE.MeshStandardMaterial({
      map: source.map ?? null,
      color: source.map || skin ? 0xffffff : source.color,
      vertexColors: skin,
      roughness: 0.6,
      side: skin ? THREE.FrontSide : THREE.DoubleSide,
    });
    source.dispose();
    if (skin) scalp = child;
  });
  if (!scalp) throw new Error("scalp.glb has no Scalp mesh");
  const head: THREE.Mesh = scalp;
  scene.add(model);

  const small = host.clientWidth < 600;
  const roots = scatterRoots(head, small ? 24000 : 42000);
  const { count } = roots;
  const from = new THREE.InstancedBufferAttribute(new Float32Array(count).fill(1), 1);
  const to = new THREE.InstancedBufferAttribute(new Float32Array(count).fill(1), 1);

  const strands = strandGeometry();
  strands.instanceCount = count;
  strands.setAttribute("aRoot", new THREE.InstancedBufferAttribute(roots.position, 3));
  strands.setAttribute("aNormal", new THREE.InstancedBufferAttribute(roots.normal, 3));
  strands.setAttribute("aDir", new THREE.InstancedBufferAttribute(roots.direction, 3));
  strands.setAttribute("aShape", new THREE.InstancedBufferAttribute(roots.shape, 3));
  strands.setAttribute("aFrom", from);
  strands.setAttribute("aTo", to);
  const mixUniform = { value: 1 };
  const hairMaterial = new THREE.ShaderMaterial({
    vertexShader: HAIR_VERTEX,
    fragmentShader: HAIR_FRAGMENT,
    side: THREE.DoubleSide,
    uniforms: { uMix: mixUniform, uGrow: { value: 0 }, uWidth: { value: small ? 0.0044 : 0.0033 } },
  });
  const hair = new THREE.Mesh(strands, hairMaterial);
  hair.frustumCulled = false;
  scene.add(hair);

  // Graft markers: a thinned-out copy of the roots, so single points stay readable.
  const dots = new THREE.BufferGeometry();
  const dotFrom = new THREE.BufferAttribute(new Float32Array(count).fill(1), 1);
  const dotTo = new THREE.BufferAttribute(new Float32Array(count).fill(1), 1);
  const show = new Float32Array(count);
  for (let i = 0; i < count; i += small ? 5 : 8) show[i] = 1;
  dots.setAttribute("position", new THREE.BufferAttribute(roots.position, 3));
  dots.setAttribute("aNormal", new THREE.BufferAttribute(roots.normal, 3));
  dots.setAttribute("aFrom", dotFrom);
  dots.setAttribute("aTo", dotTo);
  dots.setAttribute("aShow", new THREE.BufferAttribute(show, 1));
  dots.setDrawRange(0, count);
  const dotMaterial = new THREE.ShaderMaterial({
    vertexShader: DOT_VERTEX,
    fragmentShader: DOT_FRAGMENT,
    transparent: true,
    depthWrite: false,
    uniforms: { uMix: mixUniform, uFade: { value: 1 }, uSize: { value: 1 } },
  });
  const markers = new THREE.Points(dots, dotMaterial);
  markers.frustumCulled = false;
  scene.add(markers);

  const canvas = renderer.domElement;
  canvas.style.display = "block";
  host.appendChild(canvas);

  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(TARGET);
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.enableDamping = !reduced;
  controls.minPolarAngle = 0.15;
  controls.maxPolarAngle = 1.75;
  canvas.style.touchAction = "pan-y"; // sideways drag turns the head, vertical swipe scrolls the page

  let raf = 0;
  let visible = true;
  let monthTarget = 0;
  let month = 0;
  let goal: THREE.Spherical | null = null;
  const spherical = new THREE.Spherical();
  const offset = new THREE.Vector3();

  const wake = () => {
    if (!raf && visible) raf = requestAnimationFrame(frame);
  };

  let last = 0;
  function frame(time: number) {
    raf = 0;
    const dt = Math.min(0.05, last ? (time - last) / 1000 : 0.016);
    last = time;
    let busy = false;

    if (mixUniform.value < 1) {
      mixUniform.value = reduced ? 1 : Math.min(1, mixUniform.value + dt * 2.2);
      busy = true;
    }
    if (Math.abs(monthTarget - month) > 0.005) {
      month = reduced ? monthTarget : month + (monthTarget - month) * Math.min(1, dt * 9);
      busy = true;
    } else month = monthTarget;
    hairMaterial.uniforms.uGrow.value = growthAt(month);
    dotMaterial.uniforms.uFade.value = 1 - THREE.MathUtils.smoothstep(month, 2.5, 6);

    if (goal) {
      spherical.setFromVector3(offset.copy(camera.position).sub(TARGET));
      const k = Math.min(1, dt * 5);
      let turn = goal.theta - spherical.theta;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      spherical.theta += turn * k;
      spherical.phi += (goal.phi - spherical.phi) * k;
      camera.position.setFromSpherical(spherical).add(TARGET);
      if (Math.abs(turn) + Math.abs(goal.phi - spherical.phi) < 0.004) goal = null;
      busy = true;
    }
    if (controls.update()) busy = true;
    renderer.render(scene, camera);
    if (busy) wake();
    else last = 0;
  }

  controls.addEventListener("start", () => {
    goal = null;
    wake();
  });
  controls.addEventListener("change", wake);

  const resize = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.fov = w / h < 0.8 ? 26 : 23;
    camera.updateProjectionMatrix();
    dotMaterial.uniforms.uSize.value = h * renderer.getPixelRatio() * 0.05;
    wake();
  });
  resize.observe(host);

  const seen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    wake();
  });
  seen.observe(host);

  // A tap (not a drag) on the scalp toggles the zone under the pointer.
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector2();
  const onDown = (event: PointerEvent) => down.set(event.clientX, event.clientY);
  const onUp = (event: PointerEvent) => {
    if (Math.hypot(event.clientX - down.x, event.clientY - down.y) > 6) return;
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new THREE.Vector2(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2),
      camera,
    );
    const hit = ray.intersectObject(head)[0]?.point;
    const zone = hit ? zoneAt(hit.x, hit.y, hit.z) : null;
    if (zone) onZone(zone);
  };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointerup", onUp);

  return {
    setPattern(stage, zones) {
      const selected = new Set(zones.map((zone) => ZONE_INDEX[zone]));
      from.array.set(to.array);
      for (let i = 0; i < count; i += 1) {
        const [x, y, z] = roots.position.subarray(i * 3, i * 3 + 3);
        const zone = zoneAt(x, y, z);
        const chosen = zone !== null && selected.has(ZONE_INDEX[zone]);
        const r = roots.shape[i * 3 + 1];
        // A chosen zone with little loss at this stage still shows some thinning to fill.
        const lost = isLost(stage, x, y, z, r) || (chosen && r < 0.3);
        to.array[i] = lost ? (chosen ? 2 : 0) : 1;
      }
      (dotFrom.array as Float32Array).set(from.array);
      (dotTo.array as Float32Array).set(to.array);
      for (const attribute of [from, to, dotFrom, dotTo]) attribute.needsUpdate = true;
      mixUniform.value = 0;
      wake();
    },
    setMonth(value) {
      monthTarget = value;
      wake();
    },
    setView(view, animate) {
      const place = new THREE.Vector3(...VIEWS[view]);
      if (animate && !reduced) goal = new THREE.Spherical().setFromVector3(place);
      else camera.position.copy(place).add(TARGET);
      wake();
    },
    dispose() {
      cancelAnimationFrame(raf);
      visible = false;
      resize.disconnect();
      seen.disconnect();
      controls.dispose();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
      model.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        child.geometry.dispose();
        const material = child.material as THREE.MeshStandardMaterial;
        material.map?.dispose();
        material.dispose();
      });
      environment.dispose();
      strands.dispose();
      hairMaterial.dispose();
      dots.dispose();
      dotMaterial.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
