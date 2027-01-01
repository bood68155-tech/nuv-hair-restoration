import * as THREE from "three";

/** One eye on the face, in the model's own units: its two corners, the height of both lids and the middle of the iris. */
interface Eye { outer: [number, number]; inner: [number, number]; iris: [number, number] }
interface Look { eyes: [Eye, Eye]; upper: number; lower: number; iris: number; near: string; far: string; skin: string; lash: number; z: number }

export const EYES: Record<"man" | "woman", Look> = {
  man: {
    eyes: [{ outer: [-0.1165, 0.6272], inner: [-0.0375, 0.6222], iris: [-0.0825, 0.6305] }, { outer: [0.1215, 0.6285], inner: [0.0425, 0.6215], iris: [0.0858, 0.6313] }],
    upper: 0.0163, lower: 0.0092, iris: 0.0145, near: "#7f949c", far: "#2d4250", skin: "#a87a60", lash: 0.0022, z: 0.1,
  },
  woman: {
    eyes: [{ outer: [-0.0985, 0.6952], inner: [-0.0345, 0.6925], iris: [-0.0658, 0.7002] }, { outer: [0.0995, 0.6952], inner: [0.0325, 0.6925], iris: [0.0648, 0.7002] }],
    upper: 0.0148, lower: 0.0068, iris: 0.0128, near: "#86a8b8", far: "#2c4b62", skin: "#b98f80", lash: 0.0062, z: 0.1,
  },
};

const glsl = (value: number) => value.toFixed(5);
const pair = ([x, y]: [number, number]) => `vec2(${glsl(x)}, ${glsl(y)})`;
const tone = (value: string) => {
  const { r, g, b } = new THREE.Color(value);
  return `vec3(${glsl(r)}, ${glsl(g)}, ${glsl(b)})`;
};

const HEAD = /* glsl */ `
  uniform vec3 uGaze;   // the point both eyes look at
  uniform float uBlink; // 0 open, 1 closed
  float eyeOn = 0.0;
  vec3 eyeNormal = vec3(0.0, 0.0, 1.0);
  vec3 eyeLight = vec3(0.0);
  float eyeHash(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
  float eyeWave(float a) { float i = floor(a); return mix(eyeHash(i), eyeHash(i + 1.0), smoothstep(0.0, 1.0, fract(a))); }

  void drawEye(inout vec3 skin, vec3 p, vec2 outer, vec2 inner, vec2 middle, float upper, float lower, float irisSize, vec3 nearTone, vec3 farTone, vec3 lidTone, float lash) {
    float t = (p.x - outer.x) / (inner.x - outer.x);
    if (t < -0.16 || t > 1.08 || abs(p.y - middle.y) > 0.03) return;
    float c = clamp(t, 0.0, 1.0);
    float arch = pow(4.0 * c * (1.0 - c), 0.72) * (1.0 + 0.10 * (0.45 - c));
    float cup = pow(4.0 * c * (1.0 - c), 0.85) * (1.0 - 0.18 * (0.5 - c));
    float line = mix(outer.y, inner.y, c);
    float open = line + upper * arch;
    float low = line - lower * cup;
    float lid = mix(open, low + 0.0006, uBlink);
    float edge = fwidth(p.y) * 1.2 + 0.00012;

    // The eyeball is a sphere behind the lids. The iris sits where the gaze leaves it.
    float ball = irisSize * 1.95;
    vec2 d = (p.xy - middle) / ball;
    vec3 n = vec3(d, sqrt(max(0.02, 1.0 - dot(d, d))));
    vec3 gaze = normalize(uGaze - vec3(middle, p.z));
    gaze = normalize(vec3(clamp(gaze.x, -0.34, 0.34), clamp(gaze.y, -0.2, 0.2), 1.0));
    float away = acos(clamp(dot(n, gaze), -1.0, 1.0)) / asin(irisSize / ball);
    vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), gaze));
    vec3 top = cross(gaze, side);
    float angle = atan(dot(n, top), dot(n, side));

    float corner = smoothstep(0.30, 0.0, min(c, 1.0 - c));
    vec3 white = mix(vec3(0.5, 0.47, 0.46), vec3(0.42, 0.2, 0.18), corner * 0.75);
    float fibre = 0.55 * eyeWave(angle * 22.0 + 90.0) + 0.45 * eyeWave(angle * 57.0 + 300.0 + away * 3.0);
    vec3 iris = mix(farTone, nearTone, smoothstep(0.95, 0.35, away) * (0.35 + 0.75 * fibre));
    iris = mix(iris, nearTone * vec3(1.05, 0.86, 0.62), smoothstep(0.64, 0.46, away) * 0.55);
    iris *= 0.6 + 0.45 * fibre;
    iris *= mix(1.0, 0.16, smoothstep(0.78, 1.0, away));
    // Light gathers on the side away from the lamp, as it does in a real iris.
    iris *= 0.72 + 0.75 * smoothstep(0.5, -0.7, dot(n - gaze, vec3(0.4, 0.9, 0.0)) * 2.4);
    iris = mix(iris, vec3(0.004), smoothstep(0.44, 0.38, away));
    vec3 eye = mix(iris, white, smoothstep(0.94, 1.06, away));
    // The upper lid and its lashes throw a shadow on the ball.
    eye *= mix(0.22, 1.0, smoothstep(0.0, upper * 0.62, lid - p.y));
    eye *= mix(0.62, 1.0, smoothstep(0.0, lower * 0.5, p.y - low));

    // The ring mirror of the clinic shows in the cornea, with a small lamp beside it.
    vec3 toEye = normalize(cameraPosition - vec3(middle, p.z));
    vec3 ring = normalize(toEye + normalize(vec3(-0.55, 0.75, 1.0)));
    float ringAt = acos(clamp(dot(n, ring), -1.0, 1.0));
    vec3 lamp = normalize(toEye + normalize(vec3(0.75, -0.1, 1.0)));
    float lampAt = acos(clamp(dot(n, lamp), -1.0, 1.0));
    float wet = smoothstep(1.35, 1.0, away);
    vec3 shine = vec3(1.0, 0.94, 0.88) * smoothstep(0.045, 0.02, abs(ringAt - 0.10)) * 0.95 + vec3(0.72, 0.62, 1.0) * smoothstep(0.075, 0.03, lampAt) * 0.4;
    shine *= wet;
    shine += vec3(0.5, 0.42, 0.4) * smoothstep(0.0011, 0.0003, abs(p.y - low - 0.0011)) * 0.35;

    float within = step(0.0, t) * step(t, 1.0);
    float inEye = smoothstep(-edge, edge, lid - p.y) * smoothstep(-edge, edge, p.y - low) * within;
    // Smooths the smudged lower lashes of the scan.
    float under = smoothstep(0.0062, 0.0015, low - p.y) * step(p.y, low) * smoothstep(0.0, 0.14, t) * smoothstep(1.0, 0.86, t);
    skin = mix(skin, mix(skin, lidTone * 0.92, 0.62), under);
    // Closing, the lid brings its own skin down over the eye.
    float closed = smoothstep(-edge, edge, open - p.y) * smoothstep(-edge, edge, p.y - lid) * within * step(0.001, uBlink);
    float roll = clamp((p.y - lid) / max(0.0005, open - lid), 0.0, 1.0);
    skin = mix(skin, lidTone * mix(0.82, 0.62, roll), closed);
    skin = mix(skin, eye, inEye);

    // Lash line and lashes travel with the lid.
    float rim = smoothstep(0.0013 + edge, 0.0003, abs(p.y - lid)) * smoothstep(-0.02, 0.06, t) * smoothstep(1.02, 0.86, t);
    float rise = p.y - lid;
    float reach = lash * (0.45 + 0.75 * (1.0 - c)) * mix(1.0, -0.8, uBlink);
    float up = rise / reach;
    float row = (p.x - outer.x) / (inner.x - outer.x) * 34.0 + up * up * 2.3 * (1.0 - c * 0.9);
    float hair = smoothstep(0.34 * (1.0 - up) + 0.06, 0.0, abs(fract(row) - 0.5)) * step(0.0, up) * step(up, 0.72 + 0.28 * eyeHash(floor(row))) * smoothstep(-0.1, 0.02, t) * smoothstep(0.95, 0.75, t);
    skin = mix(skin, vec3(0.012, 0.008, 0.008), max(rim * 0.9, hair * 0.85));
    float amount = inEye * (1.0 - rim);
    if (amount > eyeOn) {
      eyeOn = amount;
      eyeNormal = n;
      eyeLight = shine * amount * smoothstep(0.0, upper * 0.3, lid - p.y);
    }
  }
`;

export interface EyeUniforms { uGaze: { value: THREE.Vector3 }; uBlink: { value: number } }
export const eyeUniforms = (): EyeUniforms => ({ uGaze: { value: new THREE.Vector3(0, 0.66, 4) }, uBlink: { value: 0 } });

/** Draws living eyes over the painted ones of a scan. The shader must already carry `vSpot`, the place on the head. */
export function addEyes(shader: THREE.WebGLProgramParametersWithUniforms, who: keyof typeof EYES, uniforms: EyeUniforms) {
  const look = EYES[who];
  Object.assign(shader.uniforms, uniforms);
  const calls = look.eyes.map((eye) => `drawEye(diffuseColor.rgb, vSpot, ${pair(eye.outer)}, ${pair(eye.inner)}, ${pair(eye.iris)}, ${glsl(look.upper)}, ${glsl(look.lower)}, ${glsl(look.iris)}, ${tone(look.near)}, ${tone(look.far)}, ${tone(look.skin)}, ${glsl(look.lash)});`).join("\n");
  shader.fragmentShader = shader.fragmentShader
    .replace("void main() {", `${HEAD}\nvoid main() {`)
    .replace("#include <color_fragment>", `#include <color_fragment>\nif (vSpot.z > ${glsl(look.z)}) {\n${calls}\n}`)
    .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.1, eyeOn);")
    .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = normalize(mix(normal, normalize((viewMatrix * vec4(eyeNormal, 0.0)).xyz), eyeOn));")
    .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += eyeLight;");
}

/** Adds the place on the head to a shader that does not have it yet. */
export function addSpot(shader: THREE.WebGLProgramParametersWithUniforms) {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vSpot;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = (modelMatrix * vec4(position, 1.0)).xyz;");
  shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vSpot;");
}

/** When the eyes blink and where they wander, so the face never freezes. */
export class EyeLife {
  private next = 1.8;
  private start = -9;
  private twice = false;
  private glance = new THREE.Vector2();
  private glanceAim = new THREE.Vector2();
  private glanceAt = 0;
  private gaze = new THREE.Vector3(0, 0.66, 4);

  update(clock: number, step: number, uniforms: EyeUniforms, camera: THREE.Vector3, pointer: THREE.Vector2) {
    if (clock > this.next) {
      this.start = clock;
      this.twice = !this.twice && Math.random() < 0.2;
      this.next = clock + (this.twice ? 0.32 : 2.4 + Math.random() * 3.6);
    }
    // Lids fall fast and open slowly.
    const t = clock - this.start;
    uniforms.uBlink.value = t < 0.09 ? THREE.MathUtils.smoothstep(t, 0, 0.09) : 1 - THREE.MathUtils.smoothstep(t, 0.11, 0.34);
    if (clock > this.glanceAt) {
      this.glanceAt = clock + 1.1 + Math.random() * 2.6;
      this.glanceAim.set((Math.random() - 0.5) * 0.16, (Math.random() - 0.5) * 0.08);
    }
    this.glance.lerp(this.glanceAim, 1 - Math.exp(-step * 22));
    const aim = new THREE.Vector3(camera.x + pointer.x * 0.9 + this.glance.x, camera.y * 0.75 + 0.16 + pointer.y * 0.45 + this.glance.y, Math.max(0.9, camera.z));
    this.gaze.lerp(aim, 1 - Math.exp(-step * 9));
    uniforms.uGaze.value.copy(this.gaze);
  }
}
