import * as THREE from "three";

type Shader = THREE.WebGLProgramParametersWithUniforms;
/** What a surface is made of decides how light enters it. */
export type Matter = "skin" | "hair" | "strands" | "cloth";

/** The clinic at night as the head sees it: ring mirror, violet window, a soft lamp above, warm wood below. */
function clinic() {
  const room = new THREE.Scene();
  const put = (shape: THREE.BufferGeometry, color: string, power: number, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  const walls = new THREE.Mesh(new THREE.BoxGeometry(12, 7, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color("#3a3152"), side: THREE.BackSide }));
  room.add(walls);
  put(new THREE.PlaneGeometry(4.4, 2.8), "#ffe9d8", 7, 3, 2.9, 3.4);
  put(new THREE.PlaneGeometry(2.4, 4), "#d9ceff", 1.6, -4.6, 0.6, 3);
  put(new THREE.TorusGeometry(1.15, 0.16, 10, 48), "#ffe2c4", 16, 1.8, 0.4, -5);
  put(new THREE.PlaneGeometry(2.6, 4.2), "#6a4cff", 4, -5, 0.4, -2.6);
  put(new THREE.PlaneGeometry(10, 10), "#7a4a30", 0.55, 0, -3.3, 0);
  return room;
}

const LAMPS = [
  // The key stands high to one side, so the nose, brow and hair throw real shadows.
  { color: "#ffe3cc", power: 3.1, at: [1.25, 1.2, 1.25], on: [0.3, 0.85], swing: 0.16 },
  { color: "#cdbfff", power: 0.6, at: [-1.5, 0.15, 1.5], on: [0.45, 1], swing: 0.16 },
  { color: "#8f6bff", power: 3.6, at: [-1.5, 0.75, -1.15], on: [0, 0.45], swing: 0.3 },
  { color: "#ffb27e", power: 2.5, at: [1.55, 0.55, -1.3], on: [0.1, 0.6], swing: 0.3 },
] as const;

/** All the light on a head. It turns with the camera, so each side of the head is lit as a portrait. */
export class Rig {
  private group = new THREE.Group();
  private lamps: THREE.DirectionalLight[] = [];
  private cast = { turn: 99, until: 0 };
  private env: THREE.Texture;

  constructor(private renderer: THREE.WebGLRenderer, private scene: THREE.Scene, private fine: boolean) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = clinic();
    this.env = pmrem.fromScene(room, 0.03).texture;
    room.traverse((item) => {
      if (!(item instanceof THREE.Mesh)) return;
      item.geometry.dispose();
      item.material.dispose();
    });
    pmrem.dispose();
    scene.environment = this.env;
    const middle = new THREE.Object3D();
    middle.position.set(0, 0.7, 0);
    this.group.position.set(0, 0.7, 0);
    scene.add(this.group, middle);
    for (const { color, power, at } of LAMPS) {
      const lamp = new THREE.DirectionalLight(color, power);
      lamp.position.set(at[0], at[1], at[2]);
      lamp.target = middle;
      this.group.add(lamp);
      this.lamps.push(lamp);
    }
    const key = this.lamps[0];
    key.castShadow = true;
    key.shadow.mapSize.setScalar(fine ? 2048 : 1024);
    Object.assign(key.shadow.camera, { left: -0.58, right: 0.58, top: 0.58, bottom: -0.58, near: 0.4, far: 3.6 });
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.006;
    key.shadow.radius = fine ? 5 : 3;
    key.shadow.intensity = 0.92;
    // The violet window is strong enough to need a shadow too. Phones go without and get less of it.
    const window2 = this.lamps[2];
    window2.castShadow = fine;
    window2.shadow.mapSize.setScalar(1024);
    Object.assign(window2.shadow.camera, { left: -0.58, right: 0.58, top: 0.58, bottom: -0.58, near: 0.4, far: 3.6 });
    window2.shadow.bias = -0.001;
    window2.shadow.normalBias = 0.01;
    window2.shadow.radius = 4;
  }

  /** `arrival` brings the lamps up one by one, `pulse` is the swell of the last scene, `changed` redraws the shadow. */
  set(turn: number, place: number, arrival: number, pulse: number, changed: boolean) {
    LAMPS.forEach(({ power, at: [x, y, z], on, swing }, index) => {
      const angle = swing * Math.sin(place * 1.35 + index * 1.7);
      this.lamps[index].position.set(x * Math.cos(angle) + z * Math.sin(angle), y, z * Math.cos(angle) - x * Math.sin(angle));
      this.lamps[index].intensity = power * (index === 2 && !this.fine ? 0.6 : 1) * THREE.MathUtils.smoothstep(arrival, on[0], on[1]) * (1 + pulse * (index < 2 ? 0.1 : 0.7));
    });
    this.group.rotation.y = turn;
    this.scene.environmentRotation.y = turn;
    this.scene.environmentIntensity = 0.62 * (0.1 + 0.9 * (1 - (1 - arrival) ** 3));
    const now = turn + place * 0.2;
    // On phones the shadow is drawn again only once the light has clearly moved.
    if (changed || Math.abs(now - this.cast.turn) > (this.fine ? 0.0015 : 0.02)) {
      this.cast.turn = now;
      this.renderer.shadowMap.needsUpdate = true;
    }
  }

  /** For a machine that cannot keep up: one shadow, drawn less often. */
  ease() {
    if (!this.fine) return;
    this.fine = false;
    this.lamps[2].castShadow = false;
    this.cast.turn = 99;
  }

  dispose() {
    this.env.dispose();
    this.lamps[0].shadow.dispose();
    this.lamps[2].shadow.dispose();
  }
}

const CHUNK = "#include <lights_physical_pars_fragment>";
const PLAIN = "vec3 irradiance = dotNL * directLight.color;";

/**
 * Light the way each material takes it. Skin lets light through, so its shadows turn red at the edge.
 * Hair carries two bright bands across the strands. Baked contact shading sits in the folds of all of them.
 */
export function matter(shader: Shader, kind: Matter) {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nattribute float _ao;\nvarying float vAo;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvAo = _ao;");
  if (kind === "strands") {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 _strand;\nvarying vec3 vStrand;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvStrand = normalize(normalMatrix * _strand);");
  }
  let source = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vAo;");
  if (kind === "strands") {
    // Long hair shines as one body, not lock by lock: the normals lean towards the shape of the head.
    source = source
      .replace("varying float vAo;", "varying float vAo;\nvarying vec3 vStrand;")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = normalize(mix(normal, normalize((viewMatrix * vec4((vSpot - vec3(0.0, 0.70, -0.02)) * vec3(1.0, smoothstep(0.55, 0.8, vSpot.y), 1.0), 0.0)).xyz), 0.5));");
  }
  if (kind === "skin") {
    const physical = THREE.ShaderChunk.lights_physical_pars_fragment.replace(PLAIN, `
      float raw = dot( geometryNormal, directLight.direction );
      vec3 soft = vec3( 0.34, 0.13, 0.07 );
      vec3 through = pow( clamp( ( vec3( raw ) + soft ) / ( 1.0 + soft ), 0.0, 1.0 ), vec3( 1.25 ) );
      vec3 irradiance = through * directLight.color;`);
    source = source.replace(CHUNK, physical);
  }
  const shade = {
    skin: "vec3 folds = pow(vec3(smoothstep(0.0, 0.92, vAo)), vec3(0.62, 1.0, 1.12));\nreflectedLight.indirectDiffuse *= folds;\nreflectedLight.indirectSpecular *= folds * folds;\nreflectedLight.directDiffuse *= mix(vec3(1.0), folds, 0.55);\nreflectedLight.directSpecular *= folds;",
    cloth: "float folds = smoothstep(0.0, 0.95, vAo);\nreflectedLight.indirectDiffuse *= folds;\nreflectedLight.directDiffuse *= mix(0.55, 1.0, folds);",
    hair: "float folds = smoothstep(0.02, 0.62, vAo);\nreflectedLight.indirectDiffuse *= mix(0.16, 1.0, folds);\nreflectedLight.indirectSpecular *= folds * 0.5;\nreflectedLight.directDiffuse *= mix(0.42, 1.0, folds);\nreflectedLight.directSpecular *= folds * 0.7;",
    strands: `float folds = smoothstep(0.02, 0.62, vAo);
      reflectedLight.indirectDiffuse *= mix(0.16, 1.0, folds);
      reflectedLight.indirectSpecular *= folds * 0.35;
      reflectedLight.directDiffuse *= mix(0.42, 1.0, folds);
      reflectedLight.directSpecular *= 0.15;
      {
        vec3 strand = normalize(vStrand);
        float grain = diffuseColor.g * 2.4 - 0.5;
        vec3 first = normalize(strand + normal * (0.10 + grain * 0.16));
        vec3 second = normalize(strand + normal * (-0.16 + grain * 0.22));
        vec3 seen = normalize(vViewPosition);
        // Light that is blocked for the surface is blocked for its shine too.
        float lit = clamp(dot(reflectedLight.directDiffuse, vec3(1.0)) / max(0.02, dot(diffuseColor.rgb, vec3(1.0))) * 1.1, 0.0, 1.0);
        #if NUM_DIR_LIGHTS > 0
        for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
          vec3 toLamp = directionalLights[i].direction;
          vec3 half2 = normalize(toLamp + seen);
          float a = dot(first, half2);
          float b = dot(second, half2);
          float side = smoothstep(-0.25, 0.45, dot(normal, toLamp));
          vec3 glow = vec3(0.045) * pow(max(0.0, 1.0 - a * a), 90.0) + diffuseColor.rgb * 0.34 * pow(max(0.0, 1.0 - b * b), 22.0);
          reflectedLight.directSpecular += glow * directionalLights[i].color * side * folds * (i == 0 ? lit : 0.5);
        }
        #endif
      }`,
  }[kind];
  shader.fragmentShader = source.replace("#include <aomap_fragment>", `#include <aomap_fragment>\n${shade}`);
}

/** Cast and take shadows, and set how polished the surface is. */
export function dressForLight(mesh: THREE.Mesh, kind: Matter) {
  const material = mesh.material as THREE.MeshStandardMaterial;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  material.metalness = 0;
  material.roughness = { skin: 0.47, hair: 0.68, strands: 0.8, cloth: 0.96 }[kind];
}
