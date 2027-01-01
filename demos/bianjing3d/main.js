import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { LANDMARKS, TIME_PRESETS, ATTRIBUTION_DATA } from "./src/knowledge-data.js";
import { createBridgeLab } from "./src/bridge-lab.js";
import { createMobileControls } from "./src/mobile-controls.js";
import { createAmbientAudio } from "./src/ambient-audio.js";
import { createUIOverlay, setStoryOverlay } from "./src/ui-overlay.js";

/* ====== 《汴京 · 清明》 —— 《清明上河图》三维水墨交互画卷 ====== */
const Q = new URLSearchParams(location.search);
const SEEK = Q.has("t") ? +Q.get("t") : null;
const AUTO = Q.has("auto") || SEEK != null;
const FORCE_WALK = Q.has("walk") || (typeof __FORCE_WALK__ !== "undefined");
const KIT_DIR = Q.get("kit") || "kit";
const DET = Q.has("det");
const STORY = Q.get("story") === "1";
const QUALITY = {
  high: { dpr: 1.5, samples: 4, shadow: 2048, particles: 700 },
  "mobile-standard": { dpr: 1.1, samples: 2, shadow: 1024, particles: 300 },
  "mobile-eco": { dpr: 0.85, samples: 0, shadow: 512, particles: 100 },
};
function detectQuality() {
  const override = Q.get("quality");
  if (override === "high") return "high";
  if (override === "mid") return "mobile-standard";
  if (override === "low") return "mobile-eco";
  const mobile = navigator.userAgentData?.mobile || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)
    || (navigator.maxTouchPoints > 1 && matchMedia("(pointer: coarse)").matches);
  const cores = navigator.hardwareConcurrency ?? 8;
  const memory = navigator.deviceMemory ?? 8;
  if (memory <= 2 || cores <= 2 || (mobile && (memory <= 4 || cores <= 4))) return "mobile-eco";
  return mobile || memory <= 4 || cores <= 4 ? "mobile-standard" : "high";
}
const quality = detectQuality();
const budget = QUALITY[quality];
const NOUI = Q.has("noui");
const TOTAL = 90;

if (DET) document.body.classList.add("det");
if (NOUI) document.body.classList.add("bj-noui");
if (STORY) document.body.classList.add("bj-story");

const rnd = (() => {
  let s = 20261116;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
})();
const R = (a, b) => a + (b - a) * rnd();
const _lerp = THREE.MathUtils.lerp;
const _clamp = THREE.MathUtils.clamp;
const _ss01 = (x) => {
  const c = _clamp(x, 0, 1);
  return c * c * (3 - 2 * c);
};

/* ---------- core interactive state ---------- */
let assetsReady = false;
let started = false;
let activeLandmarkId = null;
let pinsVisible = !STORY;
const director = { camera: null, replayElapsed: undefined, showStoryLayer: STORY };
let lastStepSec = SEEK ?? 0;
let lastStepDt = 0;

function syncStoryLayer() {
  let layer = document.getElementById("story-layer");
  if (!layer && director.showStoryLayer) {
    layer = document.createElement("div");
    layer.id = "story-layer";
    Object.assign(layer.style, { position: "fixed", inset: "0", pointerEvents: "none", zIndex: "20" });
    document.body.appendChild(layer);
  }
  if (!layer) return;
  if (layer.parentElement?.closest(".bj-ui")) document.body.appendChild(layer);
  layer.hidden = !director.showStoryLayer;
}

if (DET || STORY) {
  const style = document.createElement("style");
  style.textContent = `
    body.det .lb, body.det #fade, body.det #bj-pin-layer, body.det #bj-pin-layer * { transition:none!important }
    body.det .grain { animation-play-state:paused; animation-delay:var(--bj-grain-delay,0s) }
    body.det #bj-pin-layer * { animation:none!important }
    body.bj-story .bj-ui[data-bj-ui], body.det.bj-pins .bj-ui[data-bj-ui] { display:block!important }
    body.bj-story .bj-ui[data-bj-ui] > :not(#bj-pin-layer):not(#story-layer),
    body.det.bj-pins .bj-ui[data-bj-ui] > :not(#bj-pin-layer):not(#story-layer) { display:none!important }
    body #story-layer.bj-ui:not([hidden]) { display:block!important }
    body #story-layer[hidden] { display:none!important }
  `;
  document.head.appendChild(style);
}
if (STORY) syncStoryLayer();
let timeOverride = null; // null = follow tour time; [0..1] = 卯时晨雾 -> 午时晴光 -> 酉时暮色
const splitState = { enabled: false, splitX: 0.5 };

let bridgeLab = null;
let waterMesh = null;
let heroBoatDyn = null;
let oppBoatDyn = null;
const heroBoatPos = new THREE.Vector3(34, -0.9, 0);

const ambientAudio = createAmbientAudio({ volume: 0.72 });

/* ---------- renderer / scene ---------- */
const cv = document.getElementById("gl");
const renderer = new THREE.WebGLRenderer({
  canvas: cv,
  antialias: quality === "high",
  preserveDrawingBuffer: SEEK != null || DET,
});
renderer.setPixelRatio(Math.min(devicePixelRatio, budget.dpr));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const FOG = new THREE.Color(0xcdbf98);
scene.fog = new THREE.FogExp2(FOG, 0.0105);
const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 600);

addEventListener("resize", () => {
  renderer.setPixelRatio(Math.min(devicePixelRatio, budget.dpr));
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  if (typeof resizePost === "function") resizePost();
});

// sky: vertical gradient dome smoothly dissolved into linear scene.fog.color at horizon (zero ceiling seam)
const skyU = {
  top: { value: new THREE.Color(0x9fb0a8) },
  bot: { value: new THREE.Color(0xe6d7ae) },
  fogC: { value: FOG },
};
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(500, 24, 12),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: skyU,
    vertexShader: "varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: `
      uniform vec3 top, bot, fogC;
      varying vec3 vP;
      void main() {
        float ny = normalize(vP).y;
        float h = clamp(ny * 1.45, 0.0, 1.0);
        vec3 skyLin = pow(max(mix(bot, top, pow(max(h, 1e-4), 0.7)), vec3(1e-4)), vec3(2.2));
        float horizonBlend = smoothstep(0.0, 0.26, ny);
        vec3 col = mix(fogC, skyLin, horizonBlend);
        gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
      }
    `,
  })
);
scene.add(sky);

const hemi = new THREE.HemisphereLight(0xfff0d0, 0x6a5a40, 1.25);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d8, 2.1);
sun.castShadow = true;
sun.shadow.mapSize.set(budget.shadow, budget.shadow);
const sc = sun.shadow.camera;
sc.left = -42;
sc.right = 42;
sc.top = 32;
sc.bottom = -32;
sc.near = 1;
sc.far = 160;
sun.shadow.bias = -0.0004;
scene.add(sun, sun.target);

/* silk-tone grading patched into every standard material, so all 3D assets share one Song painted palette */
const ARCHITECTURE = new Set(["gate", "tavern", "caililou", "shophouse", "pavilion", "wall", "bridge"]);

// Fragment-only: reconstruct world space from the standard instanced view position.
// Keep raw split and geometric raycasts independent of the brush treatment.
function architectureInkPatch(sh) {
  sh.uniforms.uInkSplit = postU.uSplit;
  sh.uniforms.uInkRes = postU.res;
  sh.uniforms.uInkAmount = postU.ink;
  sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
    uniform float uInkSplit, uInkAmount;
    uniform vec2 uInkRes;`).replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
    vec3 inkN = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
    vec3 inkP = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz;
    float inkDepth = length(vViewPosition);
    float inkWeight = uInkAmount * step(gl_FragCoord.x, uInkRes.x * uInkSplit);
    float bend = length(fwidth(inkN));
    float wall = (1.0 - smoothstep(0.07, 0.35, abs(inkN.y))) * (1.0 - smoothstep(0.01, 0.10, bend));
    #ifdef USE_MAP
      // Bias the mip level on broad vertical planes, retaining paint on joints and eaves.
      vec3 wash = texture2D(map, vMapUv, 1.65).rgb * diffuse;
      diffuseColor.rgb = mix(diffuseColor.rgb, wash, wall * inkWeight * 0.62);
    #endif
    float ridge = smoothstep(0.055, 0.36, bend);
    float rim = 1.0 - smoothstep(0.06, 0.36, abs(dot(normal, normalize(vViewPosition))));
    float eaves = smoothstep(1.6, 4.8, inkP.y) * smoothstep(0.12, 0.75, abs(inkN.y));
    float grain = 0.90 + 0.10 * sin(dot(inkP, vec3(3.0, 11.0, 4.0)));
    float inkStroke = max(ridge * (0.30 + 0.12 * eaves), rim * 0.34) * grain
                    * inkWeight * (1.0 - smoothstep(16.0, 62.0, inkDepth));`)
    .replace("#include <opaque_fragment>", `
      outgoingLight = mix(outgoingLight, vec3(0.028, 0.019, 0.012), inkStroke);
      #include <opaque_fragment>`);
}

function silk(mat, k = 1, assetName = null) {
  const architecture = ARCHITECTURE.has(assetName);
  mat.onBeforeCompile = (sh) => {
    if (architecture) architectureInkPatch(sh);
    sh.fragmentShader = sh.fragmentShader.replace(
      "#include <tonemapping_fragment>",
      `#include <tonemapping_fragment>
       { float l=dot(gl_FragColor.rgb,vec3(.299,.587,.114)); gl_FragColor.rgb=mix(vec3(l),gl_FragColor.rgb,.66)*vec3(1.07,1.0,.84); }`
    );
  };
  mat.customProgramCacheKey = () => "silk" + k + (architecture ? "-architecture" : "");
}

/* ---------- terrain + upgraded Bian River water ---------- */
const RIVER = 6.2;
const WATER_Y = -0.9;
let curWaterY = WATER_Y;
let groundMesh = null;
const GX = -10;
const hAt = (x, z) => {
  const a = Math.abs(z);
  const bank = THREE.MathUtils.smoothstep(a, RIVER - 1.5, RIVER + 1.8);
  return (
    -1.6 * (1 - bank) +
    0.10 * Math.sin(x * 0.21) * bank +
    0.12 * Math.sin(x * 0.07 + z * 0.11) * bank +
    (x > 28 ? 0.25 * Math.sin(x * 0.13 + z * 0.2) * bank : 0)
  );
};

{
  const g = new THREE.PlaneGeometry(900, 500, 600, 334);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, hAt(p.getX(i) + GX, p.getZ(i)));
  g.computeVertexNormals();
  {
    const col = new Float32Array(p.count * 3);
    const hn = (x, z) => {
      const a = Math.sin(x * 0.071 + Math.cos(z * 0.09) * 2.1) * 0.5 + Math.sin(z * 0.113 - x * 0.037) * 0.5;
      return a * 0.5 + 0.5;
    };
    const c1 = new THREE.Color(0xb6a370);
    const c2 = new THREE.Color(0x8c9560);
    const c3 = new THREE.Color(0x6f6a45);
    const c4 = new THREE.Color(0xc4b27c);
    const tc = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) - 10;
      const z = p.getZ(i);
      const n = hn(x, z);
      const a = Math.abs(z);
      tc.copy(c1).lerp(c2, THREE.MathUtils.smoothstep(n, 0.35, 0.75) * (a > 10 ? 1 : 0.35));
      tc.lerp(c3, THREE.MathUtils.smoothstep(RIVER + 1.2, RIVER - 0.4, a) * 0.8);
      if (z < -7.4 && z > -10.2) tc.lerp(c4, 0.65);
      col[i * 3] = tc.r;
      col[i * 3 + 1] = tc.g;
      col[i * 3 + 2] = tc.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  }
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const x = c.getContext("2d");
  x.fillStyle = "#d8ceb0";
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    x.fillStyle = `rgba(${90 + rnd() * 60},${75 + rnd() * 50},${40 + rnd() * 40},${rnd() * 0.22})`;
    x.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 3, 1 + rnd() * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(180, 100);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 1, metalness: 0 });
  silk(m, 2);
  const ground = new THREE.Mesh(g, m);
  ground.receiveShadow = true;
  ground.position.x = GX;
  scene.add(ground);
  groundMesh = ground;
}

const MAX_BOATS = 16;
const waterU = {
  time: { value: 0 },
  fogC: { value: FOG },
  fogD: { value: 0.0105 },
  skyTop: skyU.top,
  skyBot: skyU.bot,
  sunDir: { value: new THREE.Vector3(40, 36, 30).normalize() },
  sunCol: { value: sun.color },
  sunInt: { value: 1.8 },
  bridgeOn: { value: Q.has("nobridge") ? 0 : 1 },
  riverHalfW: { value: RIVER },
  uBoats: { value: Array.from({ length: MAX_BOATS }, () => new THREE.Vector4(9999, 0, -1, 0)) },
  uBoatCount: { value: 0 },
  uImpactPos: { value: new THREE.Vector2() },
  uImpactTime: { value: -1 }, // Seconds since brake onset. Visual staging only.
};

{
  waterMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(300, RIVER * 2 + 1, 150, 12).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: waterU,
      transparent: true,
      vertexShader: /* glsl */ `
        uniform float time;
        uniform float riverHalfW;
        varying vec3 vW;
        varying float vFog;

        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float bankMask = 1.0 - smoothstep(riverHalfW - 2.2, riverHalfW, abs(wp.z));
          float swell = sin(wp.x * 0.42 + time * 0.45 + wp.z * 0.25) * 0.016
                      + sin(wp.x * 0.95 + time * 0.78 - wp.z * 0.60) * 0.008;
          wp.y += swell * bankMask;
          vW = wp.xyz;
          vec4 mv = viewMatrix * wp;
          vFog = length(mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        #define MAX_BOATS 16

        uniform float time, fogD, sunInt, bridgeOn, riverHalfW;
        uniform vec3 fogC, skyTop, skyBot, sunDir, sunCol;
        uniform vec4 uBoats[MAX_BOATS];
        uniform int uBoatCount;
        uniform vec2 uImpactPos;
        uniform float uImpactTime;

        varying vec3 vW;
        varying float vFog;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        vec3 noised(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
          vec2 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));
          float k1 = b - a;
          float k2 = c - a;
          float k3 = a - b - c + d;
          return vec3(
            a + k1 * u.x + k2 * u.y + k3 * u.x * u.y,
            du * vec2(k1 + k3 * u.y, k2 + k3 * u.x)
          );
        }

        void main() {
          float zNorm = clamp(abs(vW.z) / riverHalfW, 0.0, 1.0);
          float detailFade = 1.0 - smoothstep(22.0, 88.0, vFog);

          // 1) Multi-octave directional current ripples along -x
          float channelBow = zNorm * zNorm * 1.15;
          vec2 s1 = vec2(0.18, 0.52);
          vec3 n1 = noised(vec2(vW.x + channelBow + time * 0.55, vW.z) * s1);

          vec2 s2 = vec2(0.46, 1.25);
          vec3 n2 = noised(vec2(vW.x + time * 0.85, vW.z + (n1.x - 0.5) * 0.85) * s2 + vec2(0.0, 3.7));

          vec2 k3 = vec2(1.35, 0.55);
          float ph3 = dot(vW.xz, k3) + time * 1.45 + n1.x * 1.6;
          vec2 k4 = vec2(2.30, -1.15);
          float ph4 = dot(vW.xz, k4) + time * 2.10 + n2.x * 1.4;
          float w3 = sin(ph3), w4 = sin(ph4);

          float ripple = clamp(
            n1.x * 0.48 + n2.x * 0.34 + (w3 * 0.11 + w4 * 0.07) * detailFade + 0.09,
            0.0, 1.0
          );
          vec2 grad = (n1.yz * s1) * 0.36
                    + (n2.yz * s2) * 0.22
                    + (cos(ph3) * k3 * 0.022 + cos(ph4) * k4 * 0.012) * detailFade;

          // 2) Animated boat wakes & hull-contact AO
          float wakeShimmer = 0.0;
          float hullAO = 0.0;
          vec2 wakeGrad = vec2(0.0);

          for (int i = 0; i < MAX_BOATS; i++) {
            if (i >= uBoatCount) break;
            vec4 b = uBoats[i];
            float along = (vW.x - b.x) * (-b.z);
            float dz = vW.z - b.y;
            float crossD = abs(dz);
            if (along < -7.5 || along > 18.0 || crossD > 4.6) continue;

            vec2 q = max(abs(vec2(along, crossD)) - vec2(3.6, 0.9), 0.0);
            float hullD = length(q) - 0.55;
            hullAO = max(hullAO, (1.0 - smoothstep(-0.1, 1.35, hullD)) * 0.40);
            float lapEnv = smoothstep(-0.2, 0.15, hullD) * exp(-max(hullD, 0.0) * 2.1);
            float lapWave = 0.5 + 0.5 * sin(hullD * 8.5 - time * 2.8 + along * 0.5);
            wakeShimmer += lapEnv * lapWave * 0.32;

            float wakeAmt = mix(0.20, 1.0, b.w);
            float u = along + 4.8;
            if (u > 0.0) {
              float armZ = 0.62 + u * 0.23;
              float dArm = crossD - armZ;
              float vEnv = smoothstep(0.0, 2.0, u) * (1.0 - smoothstep(8.5, 20.5, u))
                         * exp(-dArm * dArm * 1.45) * wakeAmt;
              float vPh = abs(dArm) * 6.8 - time * 3.8 + u * 0.45;
              float vWave = 0.5 + 0.5 * sin(vPh);
              wakeShimmer += vEnv * (0.35 + 0.65 * vWave) * 0.72;

              float sgnZ = (dz >= 0.0 ? 1.0 : -1.0) * smoothstep(0.0, 0.35, crossD);
              wakeGrad += vec2(b.z * 0.08, sgnZ * 0.22) * cos(vPh) * vEnv;

              float su = along - 4.2;
              if (su > 0.0) {
                float sEnv = smoothstep(0.0, 1.6, su) * (1.0 - smoothstep(4.5, 13.0, su))
                           * exp(-crossD * crossD * 1.55) * wakeAmt;
                float sWave = 0.5 + 0.5 * sin(su * 3.2 - time * 3.4 + crossD * 2.0);
                wakeShimmer += sEnv * sWave * 0.42;
              }
            }
          }
          wakeShimmer = clamp(wakeShimmer, 0.0, 0.85);
          grad += wakeGrad;

          // 3) River-edge ink wash & Rainbow Bridge underpass / sun-cast shadow
          float bankWobble = (n1.x - 0.5) * 0.75;
          float bankDist = riverHalfW - abs(vW.z) + bankWobble;
          float bankWash = 1.0 - smoothstep(0.0, 2.3, bankDist);
          float bankLap = smoothstep(-0.15, 0.22, bankDist) * (1.0 - smoothstep(0.22, 0.78, bankDist))
                        * (0.55 + 0.45 * sin(vW.x * 1.1 + time * 1.4 + n2.x * 3.0));

          float bridgeShade = 0.0;
          if (bridgeOn > 0.5) {
            float archHalfW = mix(3.2, 4.4, zNorm);
            float underArch = 1.0 - smoothstep(1.6, archHalfW + 2.3, abs(vW.x));
            float archH = mix(4.2, 1.3, pow(max(zNorm, 1e-4), 1.5));
            float sxOff = -(sunDir.x / max(sunDir.y, 0.35)) * archH;
            float castShad = (1.0 - smoothstep(1.7, 3.9, abs(vW.x - sxOff))) * 0.30;
            bridgeShade = clamp(underArch * mix(0.46, 0.68, zNorm) + castShad, 0.0, 0.74);
          }

          float inkMask = clamp(max(bankWash * 0.62, max(bridgeShade, hullAO)), 0.0, 0.78);
          float lightOpen = 1.0 - clamp(bridgeShade * 1.05 + bankWash * 0.45 + hullAO * 0.85, 0.0, 0.92);

          // 4) Muted Song silk-painting shading + sky Fresnel + dynamic sun glint
          vec3 N = normalize(vec3(-grad.x, 1.0, -grad.y));
          vec3 V = normalize(cameraPosition - vW);
          vec3 L = normalize(sunDir);
          vec3 H = normalize(L + V);

          vec3 deepCol    = vec3(0.24, 0.30, 0.25);
          vec3 shallowCol = vec3(0.49, 0.53, 0.41);
          vec3 inkCol     = vec3(0.13, 0.16, 0.14);
          vec3 wakeCol    = vec3(0.76, 0.74, 0.62);

          vec3 c = mix(deepCol, shallowCol, ripple);
          c += smoothstep(0.70, 0.92, ripple) * vec3(0.11, 0.11, 0.08) * (0.4 + 0.6 * lightOpen);

          float NoV = max(dot(N, V), 0.0);
          float fres = pow(max(1.0 - NoV, 1e-4), 3.6);
          vec3 R = reflect(-V, N);
          float skyH = clamp(max(R.y, 0.0) * 1.6 + 0.1, 0.0, 1.0);
          vec3 skyRefl = mix(skyBot, skyTop, pow(max(skyH, 1e-4), 0.7));
          c = mix(c, skyRefl, fres * 0.36 * (0.35 + 0.65 * lightOpen));

          c = mix(c, inkCol, inkMask);
          c = mix(c, wakeCol, bankLap * 0.14 * (1.0 - bridgeShade * 0.6));
          c = mix(c, wakeCol, wakeShimmer * 0.34 * (0.45 + 0.55 * lightOpen));

          // 急刹船头两圈墨纹，纯视觉演绎，不参与水位或净空测量。
          if (uImpactTime >= 0.0 && uImpactTime < 2.6) {
            float age = uImpactTime;
            float radius = length(vW.xz - uImpactPos) + (n2.x - 0.5) * 0.14;
            float front = 0.45 + age * 2.25;
            vec2 dist = abs(radius - vec2(front, front - 0.65));
            vec2 rings = 1.0 - smoothstep(vec2(0.018), vec2(0.15), dist);
            float strength = max(rings.x, rings.y * 0.78 * smoothstep(0.16, 0.36, age))
                           * (1.0 - smoothstep(0.38, 2.6, age));
            c = mix(c, inkCol, strength * 0.78);
            c = mix(c, wakeCol, strength * (0.18 + 0.48 * n1.x));
          }

          float NoH = max(dot(N, H), 0.0);
          float sheen = pow(max(NoH, 1e-4), 24.0) * 0.13;
          float glintMask = smoothstep(0.46, 0.84, n2.x * 0.65 + (w4 * 0.5 + 0.5) * 0.35);
          float glint = pow(max(NoH, 1e-4), 128.0) * 0.42 * glintMask * (0.35 + 0.65 * detailFade);
          float sunScale = clamp(sunInt * 0.48, 0.45, 1.25);
          float spec = min((sheen + glint) * sunScale * lightOpen, 0.36);
          c += spec * sunCol * vec3(1.04, 0.98, 0.84);

          float edge = 1.0 - smoothstep(riverHalfW - 0.45, riverHalfW + 0.48, abs(vW.z) + bankWobble * 0.18);
          float f = 1.0 - exp(-fogD * fogD * vFog * vFog);
          c = mix(c, fogC, f);

          gl_FragColor = vec4(pow(max(c, vec3(1e-4)), vec3(2.2)), edge > 0.98 ? 1.0 : edge);
        }
      `,
    })
  );
  waterMesh.position.set(-30, WATER_Y, 0);
  scene.add(waterMesh);
}

/* ---------- 水墨后期 + 实时分屏对比（uSplit） ---------- */
const _db = new THREE.Vector2();
renderer.getDrawingBufferSize(_db);
let rtSamples = Math.min(budget.samples, renderer.capabilities.maxSamples);
try {
  const gl = renderer.getContext();
  const dbg = gl.getExtension("WEBGL_debug_renderer_info");
  const renStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "") : "";
  if (!["high", "mid", "low"].includes(Q.get("quality")) && /SwiftShader|llvmpipe|Software/i.test(renStr)) rtSamples = 0;
} catch { /* ignore */ }
const rt = new THREE.WebGLRenderTarget(_db.x, _db.y, {
  samples: rtSamples,
  depthTexture: new THREE.DepthTexture(_db.x, _db.y),
});
const postU = {
  tC: { value: rt.texture },
  tD: { value: rt.depthTexture },
  res: { value: new THREE.Vector2(_db.x, _db.y) },
  near: { value: camera.near },
  far: { value: camera.far },
  time: { value: 0 },
  ink: { value: 1 },
  uSplit: { value: 1.0 },
  uExposure: { value: renderer.toneMappingExposure },
};
const postScene = new THREE.Scene();
const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
postScene.add(
  new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: postU,
      depthTest: false,
      depthWrite: false,
      vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }",
      fragmentShader: /* glsl */ `
        uniform sampler2D tC, tD;
        uniform vec2 res;
        uniform float near, far, time, ink;
        uniform float uSplit;
        uniform float uExposure;
        varying vec2 vUv;

        float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(h(i), h(i + vec2(1.0, 0.0)), f.x),
            mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float lin(float d) {
          float z = d * 2.0 - 1.0;
          return (2.0 * near * far) / (far + near - z * (far - near));
        }
        float L(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

        vec3 bjRRTAndODTFit(vec3 v) {
          vec3 a = v * (v + 0.0245786) - 0.000090537;
          vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
          return a / b;
        }
        vec3 acesFilmic(vec3 color, float exposure) {
          mat3 ACESInputMat = mat3(
            vec3(0.59719, 0.07600, 0.02840),
            vec3(0.35458, 0.90834, 0.13383),
            vec3(0.04823, 0.01566, 0.83777)
          );
          mat3 ACESOutputMat = mat3(
            vec3( 1.60475, -0.10208, -0.00327),
            vec3(-0.53108,  1.10813, -0.07276),
            vec3(-0.07367, -0.00605,  1.07602)
          );
          color *= exposure / 0.6;
          color = ACESInputMat * color;
          color = bjRRTAndODTFit(color);
          color = ACESOutputMat * color;
          return clamp(color, 0.0, 1.0);
        }

        void main() {
          float s = clamp(uSplit, 0.0, 1.0);
          float splitActive = step(0.001, s) * step(s, 0.999);

          vec2 px = 1.0 / res;
          float brushWobble = (n(vec2(vUv.y * res.y * 0.032, 3.7)) - 0.5) * 2.2
                            + (n(vec2(vUv.y * res.y * 0.11, 11.4)) - 0.5) * 0.8;
          float sideDist = (vUv.x - s) * res.x - brushWobble;

          float inkMask = (s >= 0.999) ? 1.0
                        : (s <= 0.001) ? 0.0
                        : (1.0 - smoothstep(-0.75, 0.75, sideDist));

          vec3 c0 = texture2D(tC, vUv).rgb;
          vec3 rawCol = vec3(0.0);
          vec3 inkCol = vec3(0.0);

          if (inkMask < 1.0) {
            rawCol = pow(max(acesFilmic(c0, uExposure), vec3(1e-5)), vec3(1.0 / 2.2));
            // Gently recover natural PBR saturation against the forward silk tint so 3D raw vs Song ink reads vividly
            rawCol = clamp(mix(vec3(L(rawCol)), rawCol, 1.26), 0.0, 1.0);
          }

          if (inkMask > 0.0) {
            vec2 w = (vec2(n(vUv * res * 0.045), n(vUv * res * 0.045 + 9.0)) - 0.5) * px * 3.2;
            vec2 uv = vUv + w;
            vec3 cb = (texture2D(tC, vUv + vec2(px.x * 2.0, 0.0)).rgb
                     + texture2D(tC, vUv - vec2(px.x * 2.0, 0.0)).rgb
                     + texture2D(tC, vUv + vec2(0.0, px.y * 2.0)).rgb
                     + texture2D(tC, vUv - vec2(0.0, px.y * 2.0)).rgb) * 0.25;
            vec3 cw = (texture2D(tC, vUv + vec2(px.x * 5.0, px.y * 3.0)).rgb
                     + texture2D(tC, vUv - vec2(px.x * 5.0, px.y * 3.0)).rgb
                     + texture2D(tC, vUv + vec2(-px.x * 3.0, px.y * 5.0)).rgb
                     + texture2D(tC, vUv + vec2(px.x * 3.0, -px.y * 5.0)).rgb) * 0.25;
            float nearF = smoothstep(3.0, 26.0, lin(texture2D(tD, vUv).r));
            vec3 c = mix(c0, mix(mix(c0, cb, 0.52), cw, 0.36), mix(0.08, 0.86, nearF));

            float d0 = lin(texture2D(tD, uv).r);
            float dl = lin(texture2D(tD, uv - vec2(px.x * 1.3, 0.0)).r);
            float dr = lin(texture2D(tD, uv + vec2(px.x * 1.3, 0.0)).r);
            float du = lin(texture2D(tD, uv + vec2(0.0, px.y * 1.3)).r);
            float dd = lin(texture2D(tD, uv - vec2(0.0, px.y * 1.3)).r);
            float e = (abs(dl - d0) + abs(dr - d0) + abs(du - d0) + abs(dd - d0)) / max(d0, 2.0);
            float edgeD = smoothstep(0.032, 0.15, e);

            float l0 = L(texture2D(tC, uv).rgb);
            float ll = L(texture2D(tC, uv - vec2(px.x, 0.0)).rgb);
            float lr = L(texture2D(tC, uv + vec2(px.x, 0.0)).rgb);
            float lu = L(texture2D(tC, uv + vec2(0.0, px.y)).rgb);
            float ld = L(texture2D(tC, uv - vec2(0.0, px.y)).rgb);
            float edgeL = smoothstep(0.065, 0.24, abs(ll - l0) + abs(lr - l0) + abs(lu - l0) + abs(ld - l0)) * 0.58;

            float broken = smoothstep(0.26, 0.60, n(vUv * res * 0.022 + 3.0) * 0.6 + n(vUv * res * 0.09) * 0.4);
            float contour = edgeD * 0.90 * (1.0 - smoothstep(38.0, 110.0, d0));
            float detail = edgeL * 0.38 * (1.0 - edgeD) * (1.0 - smoothstep(9.0, 35.0, d0));
            float edge = clamp(contour + detail, 0.0, 1.0) * ink * mix(0.38, 1.0, broken);

            c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
            c = pow(max(clamp(c, 0.0, 1.0), vec3(1e-5)), vec3(1.0 / 2.2));
            float l = L(c);
            c = mix(vec3(l), c, 0.50);
            float stroke = n(vec2(vUv.x * res.x * 0.024, vUv.y * res.y * 0.16)) * 0.5 + n(vUv * res * 0.055) * 0.5;
            c *= 0.965 + 0.07 * stroke;
            c *= vec3(1.03, 1.01, 0.94);
            c = c * 0.87 + vec3(0.085, 0.078, 0.068);
            vec3 paper = vec3(0.94, 0.915, 0.84);
            c = mix(c, paper, smoothstep(42.0, 135.0, d0) * 0.22);

            float fib = n(vec2(vUv.x * res.x * 0.018, vUv.y * res.y * 0.28)) * 0.45 + n(vUv * res * 0.65) * 0.55;
            c *= 0.975 + 0.045 * fib;
            c = mix(c, vec3(0.18, 0.15, 0.12), edge * 0.78);
            vec2 q = vUv - 0.5;
            c *= 1.0 - dot(q, q) * 0.36;
            inkCol = c;
          }

          vec3 outCol = mix(rawCol, inkCol, inkMask);

          if (splitActive > 0.5) {
            float ad = abs(sideDist);
            float edgeFade = smoothstep(0.0, 0.008, s) * (1.0 - smoothstep(0.992, 1.0, s));
            float taper = 0.65 + 0.55 * n(vec2(vUv.y * res.y * 0.022, 5.1));
            float brushHalfW = 1.35 * taper + 0.55;
            float dryEdge = n(vec2(vUv.y * res.y * 0.24, sideDist * 0.85));

            float shadowA = (1.0 - smoothstep(brushHalfW * 0.6, brushHalfW + 3.8, ad)) * 0.34 * edgeFade;
            outCol = mix(outCol, vec3(0.16, 0.12, 0.08), shadowA);

            float core = 1.0 - smoothstep(brushHalfW * 0.35, brushHalfW + 0.9, ad + (dryEdge - 0.5) * 0.55);
            float sheen = 0.5 + 0.5 * n(vec2(vUv.y * res.y * 0.06, 2.3));
            vec3 goldInk = mix(vec3(0.76, 0.58, 0.26), vec3(0.96, 0.84, 0.54), sheen);
            goldInk *= 0.90 + 0.14 * dryEdge;
            outCol = mix(outCol, goldInk, core * 0.92 * edgeFade);
          }

          gl_FragColor = vec4(outCol, 1.0);
        }
      `,
    })
  )
);

function resizePost() {
  renderer.getDrawingBufferSize(_db);
  rt.setSize(_db.x, _db.y);
  postU.res.value.set(_db.x, _db.y);
}

function applySplitUniform(val) {
  const c = _clamp(val, 0, 1);
  postU.uSplit.value = c;
  document.documentElement.style.setProperty("--split", String(c));
}

/* ---------- runtime uniforms for walk gait & hero boat mast folding ---------- */
const walkU = { time: { value: 0 }, sg: { value: FORCE_WALK ? 1 : 0 } };
const boatFoldU = { rad: { value: 0 }, hingeY: { value: 4.2 } };
let gaitK = FORCE_WALK ? 6.45 : 5.2 / 0.3;
let bobK = FORCE_WALK ? 0 : 1;

/* ---------- camera path & captions ---------- */
const KEYS = [
  [0, -2, 50, 125, -2, 2, -8],
  [4.5, 0, 42, 108, 0, 2, -8],
  [6.3, 44, 26, 36, 50, 3.0, -9.0],
  [8, 66, 4.4, -9.2, 54, 2.8, -9.0],
  [10.5, 61, 2.4, -9.2, 50, 2.6, -8.0],
  [14, 56, 2.0, -9.2, 46, 2.6, -6],
  [19, 47, 2.8, -9.2, 29, 3.0, -4],
  [27, 34, 2.8, -9.2, 14, 3.2, -3],
  [31, 26, 14, -14, 6, 2.0, -2],
  [34, 22, 8, -11, 4, 3.2, -2],
  [36, 19, 2.8, -9.2, 3, 4.5, -2],
  [43, 13.0, 5.2, -9.2, 2.0, 3.0, 0],
  [46, 10.6, 5.4, -8.8, 0.8, 2.8, 0],
  [49.3, 9.6, 4.8, -8.8, 0.4, 2.6, 0],
  [51.5, 8.0, 2.4, -12.2, -4, 3.5, -11],
  [54, 2.0, 2.3, -13.0, -12, 3.4, -11.5],
  [56, -4.0, 2.1, -12.2, -13, 2.8, -11],
  [58.5, -9, 12, -2, -22, 3, -12],
  [61.5, -17, 30, 32, -30, 2, -12],
  [64.5, -14, 12, 0, -24, 3, -12],
  [66.2, -11.5, 2.6, -7.8, -23, 6.0, -16],
  [68.5, -11.5, 2.4, -7.6, -25, 9.0, -19],
  [72.8, -13, 2.0, -7.4, -26.5, 11, -19.5],
  [73.6, -28, 2.6, -12.0, -38.5, 1.7, -9.0],
  [75.0, -32.5, 3.8, -13.0, -38.5, 1.0, -9.0],
  [76.4, -35.5, 3.4, -12.8, -39.5, 1.0, -9.0],
  [77.6, -41, 2.2, -10.8, -50, 4.5, -16.5],
  [78.4, -46, 2.2, -6.9, -58.5, 4.8, -17.8],
  [81.5, -52, 2.4, -6.9, -66, 4.8, -17.8],
  [83.2, -55, 5.5, -2.0, -66, 5.0, -14.0],
  [86.4, -42, 34, 52, -22, 0, -8],
  [90, -22, 85, 90, -22, 0, -8],
];

function camAt(t) {
  t = Math.max(0, Math.min(TOTAL, t));
  let i = 0;
  while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const p0 = KEYS[Math.max(0, i - 1)];
  const p3 = KEYS[Math.min(KEYS.length - 1, i + 2)];
  const u = (t - a[0]) / (b[0] - a[0]);
  const dt = b[0] - a[0];
  const out = [];
  for (let k = 1; k <= 6; k++) {
    const m1 = ((b[k] - p0[k]) / Math.max(1e-3, b[0] - p0[0])) * dt * (i ? 1 : 0);
    const m2 = ((p3[k] - a[k]) / Math.max(1e-3, p3[0] - a[0])) * dt * (i < KEYS.length - 2 ? 1 : 0);
    const u2 = u * u;
    const u3 = u2 * u;
    out.push(
      (2 * u3 - 3 * u2 + 1) * a[k] +
        (u3 - 2 * u2 + u) * m1 +
        (-2 * u3 + 3 * u2) * b[k] +
        (u3 - u2) * m2
    );
  }
  return out;
}
window.__cam = (v) => camAt(v);

const CAPS = [
  { a: 0.05, b: 5.6, title: "清明上河图", sub: "北宋 · 张择端 · 汴京三维" },
  { a: 18.5, b: 25.5, chap: "郊野", line: "汴京城外，清明时节。<br>柳未青，雾未散，<br>扫墓的人已在路上。" },
  { a: 27, b: 36.5, chap: "汴河", line: "漕运咽喉。<br>南北货物，皆由此入京。" },
  { a: 45.0, b: 49, chap: "虹桥", line: "无柱木拱，横跨汴河。<br>画中漕船正放倒桅杆。" },
  { a: 49.4, b: 56.4, bl: true, chap: "", line: "若落桅迟了，会发生什么？<br>眼前的急刹，是三维模型推演。" },
  { a: 66.2, b: 69.8, chap: "入城", line: "驼队穿过城门。<br>城防是否松弛，学者有不同解读。" },
  { a: 70.3, b: 72.8, chap: "城楼", line: "城楼巍然，<br>台阶之下，驼铃与行人络绎。" },
  { a: 74.6, b: 77.2, chap: "说书", line: "宋人笔下有说话艺人。<br>河岸旗幡，是本作添景。" },
  { a: 78.4, b: 81, chap: "医铺", line: "「赵太丞家」招牌之下，<br>问诊抓药，生老病死也在画里。" },
  { a: 82.8, b: 86.2, line: "一卷长图，一座城的一天。" },
  {
    a: 86.4,
    b: 90.5,
    seal: "汴京 · 清明",
    credit: "原画：北宋 张择端《清明上河图》（北京故宫博物院藏，公有领域）<br>三维水墨交互重建 · 汴京清明",
  },
];
const CAP_IDS = ["title", "sub", "chap", "line", "seal", "credit"];
const el = (id) => document.getElementById(id);

function setCap(id, html, on) {
  const e = el(id);
  if (!e) return;
  if (on && html != null && e.innerHTML !== html) e.innerHTML = html;
  e.classList.toggle("on", !!on);
}

function clearCaptions() {
  for (const id of CAP_IDS) {
    const e = el(id);
    if (!e) continue;
    e.classList.remove("on");
    if (DET) e.style.opacity = "0";
  }
}

function captions(t) {
  const c = CAPS.find((x) => t >= x.a && t < x.b) || {};
  setCap("title", c.title, !!c.title);
  setCap("sub", c.sub, !!c.sub);
  setCap("chap", c.chap, !!c.chap);
  setCap("line", c.line, !!c.line);
  const lineEl = el("line");
  if (lineEl) lineEl.classList.toggle("bl", !!c.bl);
  setCap("seal", c.seal, !!c.seal);
  setCap("credit", c.credit, !!c.credit);
  if (DET) {
    document.body.classList.add("det");
    const al = c.a === undefined ? 0 : Math.max(0, Math.min(1, Math.min((t - c.a) / 1.0, (c.b - t) / 1.0)));
    const map = { title: c.title, sub: c.sub, chap: c.chap, line: c.line, seal: c.seal, credit: c.credit };
    for (const id of CAP_IDS) {
      const e = el(id);
      if (e) e.style.opacity = map[id] ? al : 0;
    }
  }
}

/* ---------- 3-mode camera state machine ---------- */
const cam = {
  mode: FORCE_WALK ? "walk" : "tour", // "tour" | "walk" | "scroll"
  tourT: SEEK ?? 0,
  playing: false,
  orbitActive: false,
  orbit: { pivot: new THREE.Vector3(), r: 20, theta: 0, phi: 1.0 },
  scroll: { x: 50, targetX: 50, zoom: 1.0, targetZoom: 1.0 },
  fly: null,
  pos: new THREE.Vector3(-2, 50, 125),
  look: new THREE.Vector3(-2, 2, -8),
  fov: 48,
  wt: SEEK ?? 0,
};

const LANDMARK_WALK_SPAWNS = {
  countryside: [58.0, -9.6],
  canal: [24.0, -10.2],
  bridge: [7.2, -9.6],
  gate: [-14.5, -10.0],
  storyteller: [-33.5, -11.5],
  market: [-51.0, -10.2],
};

const BRIDGE_LAB_CAM = [13.2, 5.4, -7.8];
const BRIDGE_LAB_LOOK = [0.6, 2.6, 0.0];

const easeInOutCubic = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);

function flyTo(camPos, lookPos, duration = 1.1, opts = {}) {
  const toPos = Array.isArray(camPos) ? new THREE.Vector3(...camPos) : camPos.clone();
  const toLook = Array.isArray(lookPos) ? new THREE.Vector3(...lookPos) : lookPos.clone();
  const dist = cam.pos.distanceTo(toPos);
  const arcY = opts.arcY ?? (dist > 18 ? Math.min(12, dist * 0.14) : 0);
  cam.fly = {
    fromPos: cam.pos.clone(),
    fromLook: cam.look.clone(),
    toPos,
    toLook,
    fromFov: camera.fov,
    toFov: opts.fov ?? camera.fov,
    arcY,
    elapsed: 0,
    duration: Math.max(0.05, duration),
    onDone: opts.onDone || null,
  };
}

function stepFly(dt) {
  const f = cam.fly;
  if (!f) return false;
  f.elapsed = Math.min(f.duration, f.elapsed + dt);
  const e = easeInOutCubic(f.elapsed / f.duration);
  _cp.lerpVectors(f.fromPos, f.toPos, e);
  _cp.y += Math.sin(Math.PI * e) * f.arcY;
  _lk.lerpVectors(f.fromLook, f.toLook, e);
  const nextFov = _lerp(f.fromFov, f.toFov, e);
  if (Math.abs(camera.fov - nextFov) > 0.01) {
    camera.fov = nextFov;
    camera.updateProjectionMatrix();
  }
  if (f.elapsed >= f.duration) {
    const done = f.onDone;
    cam.fly = null;
    if (done) done();
  }
  return true;
}

function seedOrbitFromPose(posVec, lookVec) {
  const p = Array.isArray(posVec) ? new THREE.Vector3(...posVec) : posVec;
  const l = Array.isArray(lookVec) ? new THREE.Vector3(...lookVec) : lookVec;
  const off = new THREE.Vector3().subVectors(p, l);
  const r = _clamp(off.length(), 3, 150);
  cam.orbit.pivot.copy(l);
  cam.orbit.r = r;
  cam.orbit.theta = Math.atan2(off.x, off.z);
  cam.orbit.phi = Math.acos(_clamp(off.y / Math.max(r, 1e-4), -1, 1));
  cam.orbitActive = true;
}

function enterTourOrbit() {
  if (cam.mode !== "tour") return;
  const wasFlying = Boolean(cam.fly);
  cam.fly = null;
  if (!cam.orbitActive || wasFlying) {
    cam.playing = false;
    seedOrbitFromPose(cam.pos, cam.look);
    ui.updateState({ playing: false });
  }
}

/* ---------- first-person walk state (runtime-toggleable) ---------- */
const wk = { x: 0, z: 0, yaw: 0, pit: 0, eye: 2, base: 0, keys: new Set(), locked: false, boxes: null, on: false, t: 0 };
window.__wk = wk;
const WR = 0.35;
const WEYE = 1.65;

/* ---------- mount UI overlay immediately so loading progress renders live ---------- */
function syncUIAll() {
  ui.updateState({
    mode: cam.mode,
    playing: cam.playing,
    muted: ambientAudio.isMuted,
    tourTime: cam.tourT,
    totalTime: TOTAL,
    activeLandmarkId,
    splitEnabled: splitState.enabled,
    splitX: splitState.splitX,
    timeOverride,
    pinsVisible,
    bridgeLabActive: bridgeLab ? bridgeLab.getState().active : false,
  });
}

let suppressUiSelectCb = false;

function openUiLandmarkCard(id, { forceBridgeLab = false } = {}) {
  suppressUiSelectCb = true;
  try {
    if (typeof ui.openCard === "function") {
      ui.openCard(id, { forceBridgeLab });
    } else if (typeof ui.openLandmark === "function") {
      ui.openLandmark(id, { toggleIfSame: false, forceBridgeLab });
    }
  } finally {
    suppressUiSelectCb = false;
  }
}

function setSplitCompare(enabled, splitX) {
  splitState.enabled = Boolean(enabled);
  if (splitState.enabled && splitX !== undefined && Number.isFinite(Number(splitX))) {
    splitState.splitX = _clamp(Number(splitX), 0.08, 0.92);
  }
  applySplitUniform(splitState.enabled ? splitState.splitX : 1.0);
  ui.updateState({ splitEnabled: splitState.enabled, splitX: splitState.splitX });
}

function setTimeOfDay(valOrNull) {
  if (valOrNull == null || Number.isNaN(Number(valOrNull))) {
    timeOverride = null;
  } else {
    timeOverride = _clamp(Number(valOrNull), 0, 1);
  }
  ui.updateState({ timeOverride });
}

function setPinsVisible(enabled) {
  pinsVisible = Boolean(enabled);
  document.body.classList.toggle("bj-pins", pinsVisible);
  ui.updateState({ pinsVisible });
}

function exitWalkCleanup() {
  if (document.pointerLockElement === cv) {
    try { document.exitPointerLock(); } catch { /* ignore */ }
  }
  wk.locked = false;
  wk.on = false;
  wk.keys.clear();
  walkU.sg.value = 0;
  gaitK = 5.2 / 0.3;
  bobK = 1;
  mobileControls.setWalkVisible(false);
}

function commitWalkPose(x, z, yaw, pit = -0.04) {
  wk.x = x;
  wk.z = z;
  wk.base = surf(x, z);
  wk.eye = wk.base + WEYE;
  wk.yaw = yaw;
  wk.pit = _clamp(pit, -1.2, 1.2);
  wk.on = true;
}

function resolveWalkSpawn(opts = {}) {
  if (Number.isFinite(opts.x) && Number.isFinite(opts.z)) {
    const yaw = Number.isFinite(opts.yaw) ? opts.yaw : 0;
    return { x: opts.x, z: opts.z, yaw, pit: Number.isFinite(opts.pit) ? opts.pit : -0.04 };
  }
  const cx = cam.pos.x;
  const cz = cam.pos.z;
  const g0 = surf(cx, cz);
  const prevBase = wk.base;
  wk.base = g0;
  const nearGround = Math.abs(cam.pos.y - g0) < 11 && !walkBlocked(cx, cz);
  wk.base = prevBase;
  if (nearGround) {
    const dx = cam.look.x - cx;
    const dy = cam.look.y - cam.pos.y;
    const dz = cam.look.z - cz;
    const dist = Math.max(1e-4, Math.hypot(dx, dy, dz));
    return {
      x: cx,
      z: cz,
      yaw: Math.atan2(dx, dz),
      pit: _clamp(Math.asin(_clamp(dy / dist, -1, 1)), -0.6, 0.6),
    };
  }
  const streetX = _clamp(cx, -68, 68);
  for (const probeZ of [-9.6, -10.2, -9.0, -11.2, 9.4]) {
    wk.base = surf(streetX, probeZ);
    const blocked = walkBlocked(streetX, probeZ);
    wk.base = prevBase;
    if (!blocked) {
      return {
        x: streetX,
        z: probeZ,
        yaw: Math.atan2(cam.look.x - streetX, cam.look.z - probeZ),
        pit: -0.04,
      };
    }
  }
  const k = camAt(73.6);
  return { x: k[0], z: k[2], yaw: Math.atan2(k[3] - k[0], k[5] - k[2]), pit: -0.04 };
}

function setMode(nextMode, opts = {}) {
  if (nextMode !== "tour" && nextMode !== "walk" && nextMode !== "scroll") return;
  const prevMode = cam.mode;
  const instant = Boolean(opts.instant);
  cam.fly = null;

  if (prevMode === "walk" && nextMode !== "walk") {
    exitWalkCleanup();
  }

  cam.mode = nextMode;

  if (nextMode === "tour") {
    const targetT = Number.isFinite(opts.tourTime) ? _clamp(opts.tourTime, 0, TOTAL) : cam.tourT;
    cam.tourT = targetT;
    const shouldOrbit = Boolean(opts.orbit);
    cam.orbitActive = shouldOrbit;
    cam.playing = opts.playing !== undefined ? Boolean(opts.playing) : !shouldOrbit;
    if (!shouldOrbit) {
      const k = camAt(cam.tourT);
      const targetFov = 48 + 6 * THREE.MathUtils.smoothstep(cam.tourT, 6, 10) - 14 * THREE.MathUtils.smoothstep(cam.tourT, 82, 86);
      if (instant) {
        cam.pos.set(k[0], k[1], k[2]);
        cam.look.set(k[3], k[4], k[5]);
        camera.fov = targetFov;
        camera.position.copy(cam.pos);
        camera.lookAt(cam.look);
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
      } else {
        flyTo([k[0], k[1], k[2]], [k[3], k[4], k[5]], opts.duration ?? 1.0, { fov: targetFov });
      }
    }
  } else if (nextMode === "walk") {
    cam.playing = false;
    cam.orbitActive = false;
    clearCaptions();
    document.body.classList.remove("wide");
    walkU.sg.value = 1;
    gaitK = 6.45;
    bobK = 0;
    mobileControls.setWalkVisible(true);

    const sp = resolveWalkSpawn(opts);
    const eyeY = surf(sp.x, sp.z) + WEYE;
    const cp = Math.cos(sp.pit);
    const lookTarget = [
      sp.x + Math.sin(sp.yaw) * cp * 10,
      eyeY + Math.sin(sp.pit) * 10,
      sp.z + Math.cos(sp.yaw) * cp * 10,
    ];
    if (instant) {
      commitWalkPose(sp.x, sp.z, sp.yaw, sp.pit);
      cam.pos.set(sp.x, eyeY, sp.z);
      cam.look.set(...lookTarget);
      camera.fov = 52;
      camera.position.copy(cam.pos);
      camera.lookAt(cam.look);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    } else {
      wk.on = false;
      flyTo([sp.x, eyeY, sp.z], lookTarget, opts.duration ?? 1.1, {
        fov: 52,
        onDone: () => commitWalkPose(sp.x, sp.z, sp.yaw, sp.pit),
      });
    }
  } else if (nextMode === "scroll") {
    cam.playing = false;
    cam.orbitActive = false;
    clearCaptions();
    document.body.classList.remove("wide");

    const sx = Number.isFinite(opts.scrollX)
      ? _clamp(opts.scrollX, -65, 65)
      : _clamp(cam.pos.x, -65, 65);
    const z = Number.isFinite(opts.zoom) ? _clamp(opts.zoom, 0.62, 1.48) : 1.0;
    cam.scroll.targetX = sx;
    cam.scroll.targetZoom = z;
    const dstPos = [sx, 24 * z, -9 + 57 * z];
    const dstLook = [sx, 2.5, -9.0];
    if (instant) {
      cam.scroll.x = sx;
      cam.scroll.zoom = z;
      cam.pos.set(...dstPos);
      cam.look.set(...dstLook);
      camera.fov = 38;
      camera.position.copy(cam.pos);
      camera.lookAt(cam.look);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    } else {
      flyTo(dstPos, dstLook, opts.duration ?? 1.1, {
        fov: 38,
        onDone: () => {
          cam.scroll.x = cam.scroll.targetX;
          cam.scroll.zoom = cam.scroll.targetZoom;
        },
      });
    }
  }

  syncUIAll();
}

function selectLandmark(id, opts = {}) {
  const lm = LANDMARKS.find((item) => item.id === id);
  if (!lm) return;
  activeLandmarkId = lm.id;
  const instant = Boolean(opts.instant);

  const camPos = [lm.cam[0], lm.cam[1], lm.cam[2]];
  const lookPos = [lm.cam[3], lm.cam[4], lm.cam[5]];
  cam.wt = lm.tourTime;
  cam.fly = null;

  if (cam.mode === "tour") {
    cam.tourT = lm.tourTime;
    T = lm.tourTime;
    cam.playing = false;
    cam.orbitActive = true;
    if (instant) {
      cam.pos.set(...camPos);
      cam.look.set(...lookPos);
      camera.fov = 50;
      camera.position.copy(cam.pos);
      camera.lookAt(cam.look);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      seedOrbitFromPose(camPos, lookPos);
    } else {
      flyTo(camPos, lookPos, opts.duration ?? 1.1, {
        fov: 50,
        onDone: () => seedOrbitFromPose(camPos, lookPos),
      });
    }
  } else if (cam.mode === "scroll") {
    const sx = _clamp(lm.pin[0], -65, 65);
    cam.scroll.targetX = sx;
    const z = cam.scroll.targetZoom;
    const dstPos = [sx, 24 * z, -9 + 57 * z];
    const dstLook = [sx, 2.5, -9.0];
    if (instant) {
      cam.scroll.x = sx;
      cam.scroll.zoom = z;
      cam.pos.set(...dstPos);
      cam.look.set(...dstLook);
      camera.fov = 38;
      camera.position.copy(cam.pos);
      camera.lookAt(cam.look);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    } else {
      flyTo(dstPos, dstLook, opts.duration ?? 1.1, {
        fov: 38,
        onDone: () => {
          cam.scroll.x = sx;
        },
      });
    }
  } else if (cam.mode === "walk") {
    const spawn = LANDMARK_WALK_SPAWNS[lm.id] || [
      _clamp(lm.pin[0], -68, 68),
      -10.0,
    ];
    const [sx, sz] = spawn;
    const eyeY = surf(sx, sz) + WEYE;
    const yaw = Math.atan2(lm.pin[0] - sx, lm.pin[2] - sz);
    const dist = Math.max(1, Math.hypot(lm.pin[0] - sx, lm.pin[2] - sz));
    const pit = _clamp(Math.atan2(lm.pin[1] - eyeY, dist), -0.45, 0.45);
    if (instant) {
      commitWalkPose(sx, sz, yaw, pit);
      cam.pos.set(sx, eyeY, sz);
      cam.look.set(lm.pin[0], lm.pin[1], lm.pin[2]);
      camera.fov = 52;
      camera.position.copy(cam.pos);
      camera.lookAt(cam.look);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    } else {
      wk.on = false;
      flyTo([sx, eyeY, sz], [lm.pin[0], lm.pin[1], lm.pin[2]], opts.duration ?? 1.1, {
        fov: 52,
        onDone: () => commitWalkPose(sx, sz, yaw, pit),
      });
    }
  }

  syncUIAll();
}

function focusBridgeLabCamera(opts = {}) {
  const instant = Boolean(opts.instant);
  activeLandmarkId = "bridge";
  if (cam.mode !== "tour") {
    if (cam.mode === "walk") exitWalkCleanup();
    cam.mode = "tour";
    clearCaptions();
    document.body.classList.remove("wide");
  }
  cam.tourT = 46.0;
  T = 46.0;
  cam.wt = 46.0;
  cam.playing = false;
  cam.orbitActive = true;
  cam.fly = null;
  if (instant) {
    cam.pos.set(...BRIDGE_LAB_CAM);
    cam.look.set(...BRIDGE_LAB_LOOK);
    camera.fov = 48;
    camera.position.copy(cam.pos);
    camera.lookAt(cam.look);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    seedOrbitFromPose(BRIDGE_LAB_CAM, BRIDGE_LAB_LOOK);
  } else {
    flyTo(BRIDGE_LAB_CAM, BRIDGE_LAB_LOOK, opts.duration ?? 1.05, {
      fov: 48,
      onDone: () => seedOrbitFromPose(BRIDGE_LAB_CAM, BRIDGE_LAB_LOOK),
    });
  }
  syncUIAll();
}

function setBridgeLabActive(active, opts = {}) {
  if (!bridgeLab) return;
  const on = Boolean(active);
  director.replayElapsed = undefined;
  bridgeLab.setActive(on);
  if (on) {
    focusBridgeLabCamera(opts);
    if (opts.instant) {
      const st = bridgeLab.getState();
      curWaterY = st.waterLevelY;
      if (waterMesh) waterMesh.position.y = curWaterY;
      boatFoldU.rad.value = THREE.MathUtils.degToRad(st.mastFoldDeg);
    }
  } else {
    curWaterY = WATER_Y;
    if (waterMesh) waterMesh.position.y = WATER_Y;
    boatFoldU.rad.value = 0;
  }
  ui.updateBridgeMetrics(bridgeLab.getState());
  syncUIAll();
}

function triggerBridgeLabReplay(opts = {}) {
  if (!bridgeLab) return;
  if (!bridgeLab.getState().active) {
    bridgeLab.setActive(true);
  }
  director.replayElapsed = undefined;
  bridgeLab.triggerReplay();
  const distToBridgeView = cam.pos.distanceTo(new THREE.Vector3(...BRIDGE_LAB_CAM));
  if (opts.instant || cam.mode !== "tour" || distToBridgeView > 14) {
    focusBridgeLabCamera(opts);
  } else {
    enterTourOrbit();
  }
  ui.updateBridgeMetrics(bridgeLab.getState());
  syncUIAll();
}

function toggleTourPlay() {
  if (cam.mode !== "tour") {
    setMode("tour", { playing: true, orbit: false });
    return;
  }
  if (cam.playing) {
    cam.playing = false;
    syncUIAll();
    return;
  }
  if (cam.tourT >= TOTAL - 0.15) {
    cam.tourT = 0;
  }
  if (cam.orbitActive) {
    const k = camAt(cam.tourT);
    const targetFov =
      48 +
      6 * THREE.MathUtils.smoothstep(cam.tourT, 6, 10) -
      14 * THREE.MathUtils.smoothstep(cam.tourT, 82, 86);
    flyTo([k[0], k[1], k[2]], [k[3], k[4], k[5]], 0.7, {
      fov: targetFov,
      onDone: () => {
        cam.orbitActive = false;
        cam.playing = true;
        syncUIAll();
      },
    });
  } else {
    cam.playing = true;
    syncUIAll();
  }
}

function scrubTour(t) {
  const clamped = _clamp(t, 0, TOTAL);
  if (cam.mode !== "tour") {
    if (cam.mode === "walk") exitWalkCleanup();
    cam.mode = "tour";
  }
  cam.fly = null;
  cam.orbitActive = false;
  cam.tourT = clamped;
  cam.wt = clamped;
  syncUIAll();
}

function resetView() {
  cam.fly = null;
  if (cam.mode === "walk") {
    walkReset();
    wk.on = true;
    return;
  }
  if (cam.mode === "scroll") {
    cam.fly = null;
    cam.scroll.targetX = 50;
    cam.scroll.targetZoom = 1.0;
    flyTo([50, 24, 48], [50, 2.5, -9.0], 0.9, {
      fov: 38,
      onDone: () => {
        cam.scroll.x = 50;
        cam.scroll.zoom = 1.0;
      },
    });
    return;
  }
  cam.tourT = 0;
  cam.orbitActive = false;
  cam.playing = true;
  const k = camAt(0);
  flyTo([k[0], k[1], k[2]], [k[3], k[4], k[5]], 0.9, { fov: 48 });
  syncUIAll();
}

const ui = createUIOverlay({
  landmarks: LANDMARKS,
  timePresets: TIME_PRESETS,
  attribution: ATTRIBUTION_DATA,
  callbacks: {
    onEnterMode: (mode) => {
      if (!assetsReady) return;
      started = true;
      last = performance.now();
      ambientAudio.start();
      if (mode === "walk") {
        const k = camAt(73.6);
        setMode("walk", {
          instant: true,
          x: k[0],
          z: k[2],
          yaw: Math.atan2(k[3] - k[0], k[5] - k[2]),
          pit: -0.04,
        });
      } else {
        cam.tourT = 0;
        cam.wt = 0;
        setMode(mode, { instant: true, playing: mode === "tour" });
      }
      syncUIAll();
    },
    onSetMode: (mode) => {
      if (!assetsReady) return;
      if (!started) started = true;
      setMode(mode);
    },
    onTogglePlay: () => {
      if (!assetsReady) return;
      if (!started) started = true;
      toggleTourPlay();
    },
    onScrubTour: (t) => {
      if (!assetsReady) return;
      if (!started) started = true;
      scrubTour(t);
    },
    onToggleMute: () => {
      const muted = ambientAudio.toggleMute();
      ui.updateState({ muted });
    },
    onSelectLandmark: (id) => {
      if (!assetsReady || suppressUiSelectCb) return;
      if (!started) started = true;
      selectLandmark(id);
    },
    onSetSplitCompare: (enabled, splitX) => {
      setSplitCompare(enabled, splitX);
    },
    onSetTimeOfDay: (valOrNull) => {
      setTimeOfDay(valOrNull);
    },
    onTogglePins: (enabled) => {
      setPinsVisible(enabled);
    },
    onBridgeLabToggle: (active, opts) => {
      if (!assetsReady) return;
      setBridgeLabActive(active, opts);
    },
    onBridgeLabParams: (params) => {
      if (!bridgeLab) return;
      if (bridgeLab.getState().replayElapsed != null) bridgeLab.sampleReplayAt(null);
      const st = bridgeLab.setParams(params);
      ui.updateBridgeMetrics(st);
    },
    onBridgeLabReplay: () => {
      if (!assetsReady) return;
      triggerBridgeLabReplay();
    },
    onResetView: () => {
      if (!assetsReady) return;
      resetView();
    },
  },
});

if (AUTO || DET || STORY) {
  ui.hideStart();
}

/* ---------- shared look & dolly handlers (mouse + touch) ---------- */
function applyLookDelta(dx, dy) {
  if (!started || DET) return;
  if (cam.mode === "walk") {
    if (!wk.on) return;
    wk.yaw -= dx * 0.0038;
    wk.pit = _clamp(wk.pit - dy * 0.0034, -1.2, 1.2);
  } else if (cam.mode === "scroll") {
    cam.fly = null;
    cam.scroll.targetX = _clamp(cam.scroll.targetX - dx * 0.12 * cam.scroll.zoom, -65, 65);
  } else {
    enterTourOrbit();
    cam.orbit.theta -= dx * 0.0045;
    cam.orbit.phi = _clamp(cam.orbit.phi - dy * 0.0038, 0.14, Math.PI * 0.72);
  }
}

function applyDollyFactor(factor) {
  if (!started || DET) return;
  if (cam.mode === "scroll") {
    cam.fly = null;
    cam.scroll.targetZoom = _clamp(cam.scroll.targetZoom * factor, 0.62, 1.48);
  } else if (cam.mode === "tour") {
    enterTourOrbit();
    cam.orbit.r = _clamp(cam.orbit.r * factor, 3, 150);
  }
}

const mobileControls = createMobileControls({
  canvas: cv,
  onLookDelta: applyLookDelta,
  onDollyDelta: applyDollyFactor,
  getMode: () => cam.mode,
});
mobileControls.mount(document.body);

/* ---------- asset kit & vertex shader patches ---------- */
const KIT = {
  bridge: ["bridgeC", "z", 22, 0],
  boat: ["boat", "x", 10.5, 0],
  gate: ["gate", "x", 15, 0],
  caililou: ["caililou", "x", 7.5, 0],
  shophouse: ["shophouse", "x", 9, 0],
  tavern: ["tavern", "x", 11.5, 0],
  willow: ["willow", "y", 9.5, 0],
  camel: ["camel", "x", 3.1, 0],
  porter: ["porter", "y", 1.72, 0],
  scholar: ["scholar", "y", 1.72, 0],
  elder: ["elder", "y", 1.62, 0],
  woman: ["woman", "y", 1.60, 0],
  child: ["child", "y", 1.10, 0],
  soldier: ["soldier", "y", 1.80, 0],
  merchant: ["merchant", "y", 1.68, 0],
  monk: ["monk", "y", 1.70, 0],
  donkey: ["donkey", "x", 1.7, 0],
  cart: ["cart", "y", 2.8, 0],
  pine: ["pine", "y", 8.5, 0],
  wall: ["wall", "y", 6.2, 0],
  house: ["house", "x", 7, 0],
  pavilion: ["pavilion", "x", 5.2, 0],
};
const HUMANS = ["porter", "scholar", "elder", "woman", "child", "soldier", "merchant", "monk"];

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

function shrink(tex, px) {
  const im = tex.image;
  if (!im || !im.width || im.width <= px) return tex;
  const c = document.createElement("canvas");
  const s = px / Math.max(im.width, im.height);
  c.width = Math.round(im.width * s);
  c.height = Math.round(im.height * s);
  c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = tex.colorSpace;
  t.flipY = tex.flipY;
  t.anisotropy = 4;
  return t;
}

function legPatch(m, geo, worldLen, dir) {
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const H = bb.max.y - bb.min.y;
  const ext = bb.max.x - bb.min.x;
  const cx = (bb.max.x + bb.min.x) / 2;
  const cz = (bb.max.z + bb.min.z) / 2;
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh) => {
    prev(sh);
    sh.uniforms.uWT = walkU.time;
    sh.uniforms.uLH = { value: H };
    sh.uniforms.uLY0 = { value: bb.min.y };
    sh.uniforms.uLExt = { value: ext };
    sh.uniforms.uLCx = { value: cx };
    sh.uniforms.uLCz = { value: cz };
    sh.uniforms.uLDir = { value: dir };
    sh.uniforms.uSG = walkU.sg;
    sh.uniforms.uLWL = { value: worldLen };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uWT,uLH,uLY0,uLExt,uLCx,uLCz,uLDir,uSG,uLWL;\nattribute float aSpd;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
      if (uSG > 0.5 && aSpd > 0.04) {
        float rel = (position.y - uLY0) / uLH;
        float legw = 1.0 - smoothstep(0.16, 0.46, rel);
        float footw = 1.0 - smoothstep(0.0, 0.22, rel);
        float fr = ((position.x - uLCx) * uLDir) > 0.0 ? 1.0 : 0.0;
        float sd = position.z >= uLCz ? 1.0 : 0.0;
        float off = fr > 0.5 ? (sd > 0.5 ? 0.75 : 0.25) : (sd > 0.5 ? 0.5 : 0.0);
        float ws = 0.3; float Aw = 0.13 * uLWL;
        float cadw = 3.14159 * (1.0 - ws) * aSpd / Aw;
        float p = fract((uWT * cadw + float(gl_InstanceID) * 2.399) / 6.28318 + off);
        float zd = p < ws ? (-1.0 + 2.0 * smoothstep(0.0, 1.0, p / ws)) : (1.0 - 2.0 * (p - ws) / (1.0 - ws));
        float lift = p < ws ? sin(3.14159 * p / ws) : 0.0;
        transformed.x += uLDir * zd * 0.13 * uLExt * legw;
        transformed.y += lift * 0.07 * uLExt * footw;
      }`
      );
  };
  m.customProgramCacheKey = () => "silklegs";
}

function walkPatch(m, geo, worldH) {
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const H = bb.max.y - bb.min.y;
  const cx = (bb.max.x + bb.min.x) / 2;
  const Y0 = bb.min.y;
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh) => {
    prev(sh);
    sh.uniforms.uWT = walkU.time;
    sh.uniforms.uWH = { value: H };
    sh.uniforms.uWY0 = { value: Y0 };
    sh.uniforms.uWCx = { value: cx };
    sh.uniforms.uSG = walkU.sg;
    sh.uniforms.uWHW = { value: worldH || 1.7 };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uWT,uWH,uWY0,uWCx,uSG,uWHW;\nattribute float aSpd;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
      {
        float wph = float(gl_InstanceID) * 2.399;
        float rel = (position.y - uWY0) / uWH;
        float leg = 1.0 - smoothstep(0.05, 0.48, rel);
        float side = position.x >= uWCx ? 1.0 : -1.0;
        float cad = 8.5 * (0.78 + 0.44 * fract(float(gl_InstanceID) * 0.618));
        float amp = 0.17 * (0.75 + 0.5 * fract(float(gl_InstanceID) * 0.371));
        float bobF = 8.5; float bobA = 0.012;
        if (uSG > 0.5) {
          bool moving = aSpd > 0.04; float ws = 0.4;
          float cadw = 3.14159 * (1.0 - ws) * aSpd / (0.17 * uWHW);
          float cyc = (uWT * cadw + wph) / 6.28318;
          float p = fract(cyc + (side > 0.0 ? 0.0 : 0.5));
          float zd = p < ws ? (-1.0 + 2.0 * smoothstep(0.0, 1.0, p / ws)) : (1.0 - 2.0 * (p - ws) / (1.0 - ws));
          float lift = p < ws ? sin(3.14159 * p / ws) : 0.0;
          float pb = fract(cyc);
          transformed.z += moving ? zd * 0.17 * uWH * leg : 0.0;
          transformed.y += moving ? lift * 0.07 * uWH * (1.0 - smoothstep(0.0, 0.30, rel)) + (0.5 + 0.5 * cos(12.56637 * (pb - 0.2))) * 0.016 * uWH : 0.0;
        } else {
          float sw = sin(uWT * cad + wph + (side > 0.0 ? 0.0 : 3.14159));
          transformed.z += sw * amp * uWH * leg;
          transformed.y += max(0.0, -sw * side * 0.0) + (1.0 - leg) * 0.0 + abs(sin(uWT * bobF + wph)) * bobA * uWH;
        }
      }`
      );
  };
  m.customProgramCacheKey = () => "silkwalk";
}

function boatFoldPatch(m, norm, mw) {
  const toNorm = new THREE.Matrix4().multiplyMatrices(norm, mw);
  const toLocal = toNorm.clone().invert();
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh) => {
    prev(sh);
    sh.uniforms.uMastFoldRad = boatFoldU.rad;
    sh.uniforms.uMastHingeY = boatFoldU.hingeY;
    sh.uniforms.uBoatNorm = { value: toNorm };
    sh.uniforms.uBoatNormInv = { value: toLocal };
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uMastFoldRad, uMastHingeY;\nuniform mat4 uBoatNorm, uBoatNormInv;\nattribute float aIsHero;"
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
      if (aIsHero > 0.5 && uMastFoldRad > 0.001) {
        vec3 bp = (uBoatNorm * vec4(transformed, 1.0)).xyz;
        if (bp.y > uMastHingeY - 0.15) {
          float hh = max(0.0, bp.y - uMastHingeY);
          float bl = smoothstep(uMastHingeY - 0.15, uMastHingeY + 0.15, bp.y);
          float ang = uMastFoldRad * bl;
          bp.x += hh * sin(ang);
          if (bp.y > uMastHingeY) bp.y = uMastHingeY + hh * cos(ang);
          transformed = (uBoatNormInv * vec4(bp, 1.0)).xyz;
        }
      }`
      );
  };
  m.customProgramCacheKey = () => "silkboatfold";
}

async function loadAsset(name) {
  const [file, axis, size, face] = KIT[name];
  let g;
  try {
    g = await loader.loadAsync(`./${KIT_DIR}/${file}.glb`);
  } catch {
    return null;
  }
  const root = g.scene;
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const sz = box.getSize(new THREE.Vector3());
  const ctr = box.getCenter(new THREE.Vector3());
  const s = size / (axis === "y" ? sz.y : axis === "z" ? sz.z : sz.x);
  const norm = new THREE.Matrix4()
    .makeRotationY(THREE.MathUtils.degToRad(face))
    .multiply(new THREE.Matrix4().makeScale(s, s, s))
    .multiply(new THREE.Matrix4().makeTranslation(-ctr.x, -box.min.y, -ctr.z));
  const parts = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material.clone();
    if (m.map) m.map = shrink(m.map, HUMANS.includes(name) ? 2048 : 1024);
    if (name === "bridge") {
      m.color.setRGB(1.5, 1.4, 1.25);
      m.side = THREE.FrontSide;
    }
    m.normalMap = null;
    m.metalnessMap = null;
    m.roughnessMap = null;
    m.metalness = 0;
    m.roughness = 0.9;
    m.envMapIntensity = 0;
    if (m.emissiveMap) m.emissiveMap = null;
    if (name === "willow") m.color.setRGB(1.0, 1.45, 0.62);
    if (name === "pine") m.color.setRGB(0.86, 0.98, 0.84);
    silk(m, 1, name);
    const mw = o.matrixWorld.clone();
    if (HUMANS.includes(name)) walkPatch(m, o.geometry, KIT[name][2]);
    else if (name === "camel" || name === "donkey") legPatch(m, o.geometry, KIT[name][2], name === "donkey" ? -1 : 1);
    else if (name === "boat") boatFoldPatch(m, norm, mw);
    parts.push({ geo: o.geometry, mat: m, mw });
  });
  let keel = 0;
  if (name === "boat") {
    const rc = new THREE.Raycaster();
    let lo = Infinity;
    for (let k = -3; k <= 3; k++) {
      rc.set(new THREE.Vector3(ctr.x + k * sz.x * 0.07, box.min.y - 5, ctr.z), new THREE.Vector3(0, 1, 0));
      const h = rc.intersectObject(root, true);
      if (h.length) lo = Math.min(lo, h[0].point.y);
    }
    keel = Number.isFinite(lo) ? (lo - box.min.y) * s : null;
    boatFoldU.hingeY.value = _clamp(sz.y * s * 0.4627, 0.5, 4.2);
  }
  return { name, norm, parts, h: sz.y * s, w: sz.x * s, d: sz.z * s, keel };
}

const ASSETS = {};
window.__dims = () =>
  Object.fromEntries(Object.entries(ASSETS).map(([k, a]) => [k, a && [a.w.toFixed(1), a.h.toFixed(1), a.d.toFixed(1)]]));

{
  const names = Object.keys(KIT);
  let done = 0;
  ui.setLoadProgress(0, names.length);
  await Promise.all(
    names.map(async (n) => {
      ASSETS[n] = await loadAsset(n);
      done++;
      ui.setLoadProgress(done, names.length);
    })
  );
}

/* ---------- instances: static chunks + dynamic entities ---------- */
const dyn = [];
const staticBuf = {};
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const place = (x, y, z, ry, s, rx = 0, rz = 0) =>
  _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(s, s, s)).clone();

const HUMAN_W = {
  porter: 0.17,
  scholar: 0.14,
  elder: 0.12,
  woman: 0.15,
  child: 0.07,
  soldier: 0.10,
  merchant: 0.15,
  monk: 0.07,
};
function pickHuman() {
  const names = Object.keys(HUMAN_W).filter((n) => ASSETS[n]);
  let tot = 0;
  for (const n of names) tot += HUMAN_W[n];
  let r = rnd() * tot;
  for (const n of names) {
    r -= HUMAN_W[n];
    if (r <= 0) return n;
  }
  return names[0] || "porter";
}

const STATICS = [];
function addStatic(name, x, z, ryDeg = 0, s = 1, y = null) {
  if (!ASSETS[name]) return;
  STATICS.push({ name, x, z, ry: ryDeg, s });
  const yy = (y ?? hAt(x, z)) - (name === "willow" || name === "pine" ? 0.42 * s : 0);
  ((staticBuf[name] ??= {})[Math.floor(x / 22)] ??= []).push(place(x, yy, z, THREE.MathUtils.degToRad(ryDeg), s));
}

function addDyn(name, fn) {
  if (!ASSETS[name]) return null;
  const entry = { name, fn, objs: [] };
  dyn.push(entry);
  return entry;
}

/* ===== layout: x runs +70 (country) -> -70 (city); river along z in [-6,6]; street on the north bank ===== */
for (let i = 0; i < 18; i++) {
  const nz = rnd() < 0.75;
  addStatic("pine", R(34, 76), nz ? -R(14, 40) : R(36, 52), R(0, 360), R(0.8, 1.25));
}
for (let i = 0; i < 16; i++) {
  addStatic("willow", R(30, 76), rnd() < 0.5 ? R(RIVER + 0.3, RIVER + 0.9) : -R(RIVER + 9, RIVER + 14), R(0, 360), R(0.8, 1.2));
}
[[66, -23], [58, -28], [49, -24], [41, -29]].forEach(([x, z]) =>
  addStatic("house", x, z, R(-25, 25) + (z < 0 ? 0 : 180), R(0.9, 1.15))
);
R(-25, 25); R(0.9, 1.15); // preserve exact deterministic PRNG sequence for downstream tree placement
for (let i = 0; i < 8; i++) addStatic("willow", R(8, 34), RIVER + R(0.3, 0.9), R(0, 360), R(0.75, 1));
[[26, -17.5], [18, -18], [12, -19]].forEach(([x, z]) => addStatic("shophouse", x, z, 0, R(0.95, 1.05)));
addStatic("pavilion", 30, -14, 0, 1);

// rainbow bridge at x=0
if (!Q.has("nobridge")) addStatic("bridge", 0, 0, 0, 1, 0.0);

for (const x of [-16.5]) addStatic("shophouse", x + R(-0.4, 0.4), -18.6, 0, R(0.97, 1.05));
for (let x = -7; x > -17; x -= 9.5) addStatic("house", x + R(-1, 1), -27, 0, R(0.9, 1.1));
for (let i = 0; i < 5; i++) addStatic("willow", -R(5, 27), RIVER + R(0.3, 0.9), R(0, 360), R(0.7, 0.95));
for (let i = 0; i < 6; i++) addStatic("pine", -R(6, 30), R(34, 48), R(0, 360), R(0.8, 1.1));

addStatic("gate", -26.5, -21.5, 0, 1);
for (const x of [-37.2, -43.4, -49.6]) addStatic("wall", x, -23.5, 0, 1);
for (const x of [-15.5]) addStatic("wall", x, -28, 0, 1);

addStatic("tavern", -50, -19.8, 0, 1.0);
addStatic("caililou", -50, -13.4, 0, 1.0);
addStatic("shophouse", -59, -17.8, 0, 1.05);
addStatic("shophouse", -67, -17.8, 0, 1.0);
addStatic("house", -74, -18, 0, 1.05);
addStatic("willow", -55, 6.8, 0, 0.8);
addStatic("willow", -63, 6.9, 0, 0.85);
for (let x = -45; x > -78; x -= 8.5) addStatic("house", x + R(-1, 1), -29, 0, R(0.9, 1.1));

for (let i = 0; i < 6; i++) {
  let px = R(-44, 72);
  if (Math.abs(px) < 14) px += 28;
  addStatic("pine", px, R(13, 16), R(0, 360), R(0.7, 0.95));
}
for (let i = 0; i < 6; i++) addStatic("willow", R(-40, 70), R(RIVER + 0.6, RIVER + 1.8), R(0, 360), R(0.7, 0.95));

/* ===== animated entities ===== */
const bobY = (t, ph, a = 0.03) => Math.abs(Math.sin(t * 2.2 + ph)) * a * bobK;
const BOAT_DRAFT = 0.85;
const boatY = (sc, bob) => curWaterY - (ASSETS.boat?.keel ?? 0.4813) * sc - BOAT_DRAFT + bob;

const QUEUE_X = 10.8;
const SLOT = 14;
const LANES = [
  { z: -4.35, v: 0.50, east: [35, 55, 75, 95], west: [-16, -40, -64] },
  { z: 4.35, v: 0.38, east: [46, 70, 94], west: [-28, -54] },
];
for (const L of LANES) {
  L.east.forEach((x0, i) =>
    addDyn("boat", (t) => ({
      x: Math.max(x0 - L.v * t, QUEUE_X + SLOT * i),
      y: boatY(1, Math.sin(t * 0.9 + i + L.z) * 0.05),
      z: L.z + Math.sin(t * 0.31 + i) * 0.05,
      ry: Math.sin(t * 0.4 + i) * 0.02,
      s: 1,
    }))
  );
  L.west.forEach((x0, i) =>
    addDyn("boat", (t) => ({
      x: x0 - L.v * t,
      y: boatY(1, Math.sin(t * 0.9 + i + L.z) * 0.05),
      z: L.z + Math.sin(t * 0.31 + i) * 0.05,
      ry: Math.sin(t * 0.4 + i) * 0.02,
      s: 1,
    }))
  );
}

oppBoatDyn = addDyn("boat", (t) => {
  const k = THREE.MathUtils.smoothstep(t, 20, 46.5);
  const hx = heroStall();
  const stop = hx - 10.5 - 0.8;
  return { x: -46 + (stop + 46) * k, y: boatY(1, Math.sin(t * 1.1 + 2) * 0.05), z: Math.sin(t * 0.5) * 0.04, ry: Math.PI, s: 1 };
});

heroBoatDyn = addDyn("boat", (t) => {
  const k = THREE.MathUtils.smoothstep(t, 20, 49);
  return { x: heroStall() + (34 - heroStall()) * (1 - k), y: boatY(1.0, Math.sin(t * 1.3) * 0.06), z: 0.0 + Math.sin(t * 0.6) * 0.05, ry: (1 - k) * 0.03, s: 1.0 };
});

// Freeze the lab's neutral-water, upright-mast result for the 90 s tour.
const bridgeMeshes = [];
let tourStallX = 4.5;
function heroStall() {
  return tourStallX;
}
window.__heroStall = () => heroStall();

let _deck = null;
const DX0 = -2.6, DDX = 0.4, NDX = 14, DZ0 = -11.4, DDZ = 0.25, NDZ = 92;
function deckTable() {
  if (_deck) return _deck;
  _deck = new Float32Array(NDX * NDZ).fill(-1e9);
  const rc = new THREE.Raycaster();
  const o = new THREE.Vector3();
  const d = new THREE.Vector3(0, -1, 0);
  for (let i = 0; i < NDX; i++) {
    for (let j = 0; j < NDZ; j++) {
      rc.set(o.set(DX0 + i * DDX, 60, DZ0 + j * DDZ), d);
      const h = rc.intersectObjects(bridgeMeshes, false);
      if (h.length) _deck[i * NDZ + j] = h[0].point.y;
    }
  }
  return _deck;
}
const surf = (x, z) => {
  const g = hAt(x, z);
  if (Math.abs(x) > 2.7 || z < DZ0 || z > DZ0 + DDZ * (NDZ - 1)) return g;
  const Tbl = deckTable();
  const i = Math.min(NDX - 1, Math.max(0, Math.round((x - DX0) / DDX)));
  const j = Math.min(NDZ - 1, Math.max(0, Math.round((z - DZ0) / DDZ)));
  return Math.max(g, Tbl[i * NDZ + j]);
};
window.__surf = surf;

const detour = (x, z, w) => z - w * (1 - THREE.MathUtils.smoothstep(Math.abs(x), 3.6, 9.0));
const detourS = (x, z, w) => z + w * (1 - THREE.MathUtils.smoothstep(Math.abs(x), 3.6, 9.0));
const wrap = (x, lo, span) => ((((x - lo) % span) + span) % span) + lo;

for (let i = 0; i < 5; i++) {
  addDyn("camel", (t) => {
    const u = (((t * 0.8 + i * 4.4) % 44) + 44) % 44;
    const x = -28 + u;
    const z = detour(x, -13.6, 3.6);
    return { x, y: hAt(x, z) + 0.02 + bobY(t, i, 0.04), z, ry: 0, s: 1 };
  });
}
addDyn("cart", () => ({ x: -56, y: hAt(-56, -12.4), z: -12.4, ry: Math.PI / 2 + 0.1, s: 1 }));

const NLANES = [
  { z: -9.0, v: -0.45, n: 30 },
  { z: -10.1, v: -0.60, n: 30 },
  { z: -11.2, v: 0.50, n: 30 },
];
for (const L of NLANES) {
  for (let i = 0; i < L.n; i++) {
    const x0 = -75 + i * (150 / L.n);
    const ph = R(0, 6.28);
    const nm = pickHuman();
    addDyn(nm, (t) => {
      const x = wrap(x0 + L.v * t, -75, 150);
      const z = detour(x, L.z + Math.sin(t * 0.3 + ph) * 0.03, 3.6) - 3.4 * (1 - THREE.MathUtils.smoothstep(Math.abs(x + 38.5), 2.6, 7.4));
      const gait = Math.sin(t * gaitK * Math.abs(L.v) + ph);
      return { x, y: hAt(x, z) + Math.abs(gait) * 0.06 * bobK, z, ry: (L.v < 0 ? -Math.PI / 2 : Math.PI / 2) + gait * 0.06, s: 1, rz: gait * 0.05 };
    });
  }
}

for (let i = 0; i < 14; i++) {
  const x0 = -60 + i * (130 / 14);
  const ph = R(0, 6.28);
  const nm = pickHuman();
  addDyn(nm, (t) => {
    const x = wrap(x0 - 0.35 * t, -60, 130);
    const zz = detourS(x, 9.4, 4.0);
    return { x, y: hAt(x, zz) + bobY(t, ph, 0.05), z: zz, ry: -Math.PI / 2, s: 1 };
  });
}
for (let i = 0; i < 4; i++) {
  addDyn("donkey", (t) => {
    const x = wrap(-60 + i * 32.5 - 0.3 * t, -60, 130);
    const zz = detourS(x, 11.6, 4.0);
    return { x, y: hAt(x, zz) + bobY(t, i, 0.04), z: zz, ry: 0, s: 1 };
  });
}

const ring = (cx, cz, n, r) => {
  addDyn("scholar", (t) => ({ x: cx, y: hAt(cx, cz) + 0.62 + Math.abs(Math.sin(t * 2.2)) * 0.03, z: cz, ry: Math.PI + Math.sin(t * 0.8) * 1.3, s: 1.04, rz: Math.sin(t * 2.6) * 0.1 }));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.3;
    const jr = r + (i % 2 ? 0.25 : -0.1);
    const fx = cx + Math.cos(a) * jr;
    const fz = cz + Math.sin(a) * jr;
    const ph = R(0, 6.28);
    const nm = pickHuman();
    const yaw = Math.atan2(cx - fx, cz - fz);
    addDyn(nm, (t) => ({ x: fx, y: hAt(fx, fz) + bobY(t, ph, 0.03), z: fz, ry: yaw + Math.sin(t * 0.6 + ph) * 0.12, s: 1 }));
  }
};

const crowd = (cx, cz, n, r, teller = false) => {
  const pts = teller ? [[cx, cz]] : [];
  if (teller) {
    addDyn("scholar", (t) => ({ x: cx, y: hAt(cx, cz) + 0.62 + Math.abs(Math.sin(t * 2.2)) * 0.03, z: cz, ry: Math.PI + Math.sin(t * 0.8) * 1.3, s: 1.04, rz: Math.sin(t * 2.6) * 0.1 }));
  }
  for (let k = 0; k < 400 && pts.length < n; k++) {
    const a = R(0, 6.28);
    const d = R(0, r);
    const fx = cx + Math.cos(a) * d;
    const fz = cz + Math.sin(a) * d;
    if (pts.every(([x, z]) => Math.hypot(x - fx, z - fz) > 0.85) && hAt(fx, fz) > WATER_Y + 0.35) pts.push([fx, fz]);
  }
  for (const [fx, fz] of teller ? pts.slice(1) : pts) {
    const ph = R(0, 6.28);
    const nm = pickHuman();
    const yaw = Math.atan2(cx - fx, cz - fz);
    addDyn(nm, (t) => ({ x: fx, y: hAt(fx, fz) + bobY(t, ph, 0.04), z: fz, ry: yaw + Math.sin(t * 0.7 + ph) * 0.1, s: 1 }));
  }
};

const CZ_RIVER = -7.2;
crowd(-50, CZ_RIVER, 8, 0.85);
crowd(-44, CZ_RIVER, 7, 0.85);
ring(-38.5, -9.0, 11, 1.9);
crowd(-59, -12.9, 7, 1.0);

const _brc = new THREE.Raycaster();
const _bo = new THREE.Vector3();
const _bd = new THREE.Vector3(0, -1, 0);
const deckY = (x, z) => {
  _brc.set(_bo.set(x, 60, z), _bd);
  const h = _brc.intersectObjects(bridgeMeshes, false);
  return h.length ? h[0].point.y : null;
};

// Bridge walkers dynamically hide during walk mode so runtime toggling stays clean
for (const C of [{ x: -1.2, v: 0.55, n: 5 }, { x: 1.2, v: -0.5, n: 5 }]) {
  for (let i = 0; i < C.n; i++) {
    const span = 16.4;
    const z0 = -8.2 + i * (span / C.n);
    const ph = R(0, 6.28);
    const nm = pickHuman();
    addDyn(nm, (t) => {
      if (cam.mode === "walk") return { x: C.x, y: -90, z: 0, ry: 0, s: 0.001 };
      const u = (((z0 + 8.2 + C.v * t) % span) + span) % span;
      const z = -8.2 + u;
      const gait = Math.sin(t * gaitK * Math.abs(C.v) + ph);
      const scVal = THREE.MathUtils.smoothstep(u, 0, 1.2) * (1 - THREE.MathUtils.smoothstep(u, span - 1.2, span));
      return { x: C.x, y: surf(C.x, z) + Math.abs(gait) * 0.05 * bobK - (1 - scVal) * 3, z, ry: C.v > 0 ? 0 : Math.PI, s: Math.max(0.01, scVal), rz: gait * 0.04 };
    });
  }
}

for (let i = 0; i < 16; i++) {
  const side = i % 2 ? 1 : -1;
  const ph = R(0, 6.28);
  const xx = side * 1.55;
  const zz = -6.4 + Math.floor(i / 2) * 1.82;
  const nm = pickHuman();
  let by;
  addDyn(nm, (t) => {
    if (by === undefined) by = deckY(xx, zz);
    const lean = Math.sin(t * 1.3 + ph) * 0.04;
    return { x: xx, y: (by ?? -80) + bobY(t, ph, 0.02), z: zz, ry: (side * Math.PI) / 2, s: 1, rz: lean };
  });
}

for (let i = 0; i < 6; i++) {
  const ph = R(0, 6.28);
  const xx = R(-0.9, 0.9);
  const zz = R(-7.4, 7.4);
  const nm = pickHuman();
  let by;
  addDyn(nm, (t) => {
    if (cam.mode === "walk") return { x: xx, y: -90, z: zz, ry: 0, s: 0.001 };
    if (by === undefined) by = deckY(xx, zz);
    return { x: xx, y: (by ?? -80) + bobY(t, ph, 0.03), z: zz, ry: (Math.PI / 2) * (i % 2 ? 1 : -1), s: 1 };
  });
}

/* ---- shop signs with Song calligraphy ---- */
function makeSign(text, w, h, vertical) {
  // Separate stream so sign artwork never shifts crowd or smoke seeds.
  let seed = 0x51a72 ^ text.codePointAt(0);
  const signRandom = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const c = document.createElement("canvas");
  c.width = vertical ? 256 : 1024;
  c.height = vertical ? 1024 : 256;
  const g = c.getContext("2d");
  g.fillStyle = "#c9b47d";
  g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(90,60,30,${signRandom() * 0.08})`;
    g.fillRect(signRandom() * c.width, signRandom() * c.height, 2 + signRandom() * 14, 1);
  }
  g.strokeStyle = "#5a2a18";
  g.lineWidth = 14;
  g.strokeRect(7, 7, c.width - 14, c.height - 14);
  g.fillStyle = "#2a1408";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = (vertical ? 190 : 200) + 'px "Kaiti SC","STKaiti","KaiTi","Songti SC",serif';
  const ch = [...text];
  if (vertical) ch.forEach((t, i) => g.fillText(t, c.width / 2, (i + 0.5) * (c.height / ch.length)));
  else ch.forEach((t, i) => g.fillText(t, (i + 0.5) * (c.width / ch.length), c.height / 2 + 6));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 1, side: THREE.DoubleSide }));
  silk(m.material, 3);
  m.castShadow = false;
  return m;
}
{
  const st = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.55, 1.4), new THREE.MeshStandardMaterial({ color: 0x8a6a42, roughness: 1 }));
  silk(st.material, 3);
  st.position.set(-38.5, hAt(-38.5, -9.0) + 0.275, -9.0);
  st.castShadow = true;
  st.receiveShadow = true;
  scene.add(st);
  const fl = makeSign("说书", 1.0, 2.4, true);
  fl.rotation.y = Math.PI / 2;
  fl.position.set(-36.4, hAt(-38.5, -9.0) + 3.9, -9.0);
  scene.add(fl);
  const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.6, 6), new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 1 }));
  silk(fp.material, 3);
  fp.position.set(-36.4, hAt(-38.5, -9.0) + 2.3, -9.0);
  scene.add(fp);
}
{
  const a = makeSign("孙羊正店", 1.15, 4.4, true);
  a.position.set(-54.4, 4.6, -12.1);
  scene.add(a);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 7, 6), new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 1 }));
  pole.position.set(-54.4, 3.5, -12.1);
  silk(pole.material, 3);
  scene.add(pole);
  const b = makeSign("赵太丞家", 3.6, 0.95, false);
  b.position.set(-59, 4.9, -13.95);
  scene.add(b);
}

/* ---- build InstancedMeshes ---- */
for (const [name, chunks] of Object.entries(staticBuf)) {
  const A = ASSETS[name];
  for (const mats of Object.values(chunks)) {
    for (const part of A.parts) {
      const im = new THREE.InstancedMesh(part.geo, part.mat, mats.length);
      im.castShadow = true;
      im.receiveShadow = true;
      if (name === "bridge") bridgeMeshes.push(im);
      mats.forEach((pm, i) =>
        im.setMatrixAt(i, new THREE.Matrix4().multiplyMatrices(pm, new THREE.Matrix4().multiplyMatrices(A.norm, part.mw)))
      );
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      scene.add(im);
    }
  }
}

const byName = {};
dyn.forEach((d) => (byName[d.name] ??= []).push(d));
for (const [name, list] of Object.entries(byName)) {
  const A = ASSETS[name];
  if (HUMANS.includes(name) || name === "camel" || name === "donkey") {
    const spd = new Float32Array(list.length);
    list.forEach((d, i) => {
      let v = 0;
      for (const t0 of [30, 31.3, 47.9]) {
        const a = d.fn(t0);
        const b = d.fn(t0 + 0.1);
        const w = Math.hypot(b.x - a.x, b.z - a.z) / 0.1;
        if (w < 2) {
          v = w;
          break;
        }
      }
      spd[i] = v < 0.05 ? 0 : v;
    });
    A.parts.forEach((part) => part.geo.setAttribute("aSpd", new THREE.InstancedBufferAttribute(spd, 1)));
  } else if (name === "boat") {
    const isHero = new Float32Array(list.length);
    list.forEach((d, i) => {
      if (d === heroBoatDyn) isHero[i] = 1.0;
    });
    A.parts.forEach((part) => part.geo.setAttribute("aIsHero", new THREE.InstancedBufferAttribute(isHero, 1)));
  }
  A.parts.forEach((part) => {
    const im = new THREE.InstancedMesh(part.geo, part.mat, list.length);
    im.castShadow = true;
    im.receiveShadow = false;
    im.frustumCulled = false;
    im.userData.mw = part.mw;
    scene.add(im);
    list.forEach((d, i) => d.objs.push([im, i]));
  });
}

/* ---------- initialize Rainbow Bridge Physics Lab ---------- */
bridgeLab = createBridgeLab({
  THREE,
  scene,
  getBoatAsset: () => ASSETS.boat,
  getBridgeMeshes: () => bridgeMeshes,
  waterBaseY: WATER_Y,
  boatDraft: BOAT_DRAFT,
});
const tourPassage = bridgeLab.init();
const labGauge = scene.getObjectByName("bridgeLabGauge");
const gaugeLabels = labGauge.children.filter(o => o.isSprite).map(o => [o, o.scale.clone()]);
// Frame the arch above the controls. Leave deterministic and custom cameras alone.
function frameLabControls(active) {
  if (active) {
    // Fit the entire water range (-0.8 … +1 m) above the 34vh sheet.
    // Center the pair of outward-facing labels on narrow phone screens.
    const offsetX = (camera.aspect < 0.8 ? innerHeight * 0.052 : 0) - innerWidth * 0.08;
    camera.setViewOffset(innerWidth, innerHeight, offsetX, innerHeight * 0.053, innerWidth * 1.16, innerHeight * 1.16);
  } else if (camera.view?.enabled) camera.clearViewOffset();
  for (const [sprite, scale] of gaugeLabels) {
    sprite.scale.copy(scale).multiplyScalar(active ? Math.min(1.16, camera.aspect * 1.9) : 1);
  }
}
addEventListener("resize", () => {
  if (camera.view?.enabled) frameLabControls(true);
});
tourStallX = tourPassage.heroStallX ?? tourStallX;
ui.updateBridgeMetrics(tourPassage);

const tmp = new THREE.Matrix4();
const tmpNormMw = new THREE.Matrix4();
const camNow = new THREE.Vector3();

function updateDyn(t, labFrame = null, labEngaged = false, labReplay = false) {
  let bi = 0;
  let activeHeroX = null;
  if (labEngaged && heroBoatDyn) {
    activeHeroX = labFrame && labFrame.boatXOverride !== null ? labFrame.boatXOverride : heroBoatDyn.fn(t).x;
  }

  for (const d of dyn) {
    const A = ASSETS[d.name];
    const r = d.fn(t);
    if (d.name === "monk") r.y -= 0.05;

    if (d === heroBoatDyn) {
      if (labEngaged && labFrame) {
        if (labFrame.boatXOverride !== null) r.x = labFrame.boatXOverride;
        // Keep the visual mast and waterline on the same datum as the gauge.
        r.y = labFrame.boatBaseY;
        r.z = r.ry = 0;
        r.rz = labFrame.boatPitchRad;
      } else if (cam.mode === "scroll") {
        // Give overhead handscroll view clean visual clearance east of the Rainbow Bridge deck edge
        r.x = Math.max(r.x, 8.2);
      }
      heroBoatPos.set(r.x, r.y, r.z);
    } else if (d === oppBoatDyn) {
      if (labEngaged && activeHeroX !== null) {
        if (r.x > activeHeroX - 11.8) r.x = activeHeroX - 11.8;
      } else if (cam.mode === "scroll") {
        // Give overhead handscroll view clean visual clearance west of the Rainbow Bridge deck edge
        r.x = Math.min(r.x, -9.2);
      }
    }

    if (r.s > 0.05 && r.y > -50) {
      if (cam.mode === "walk") {
        if (!/boat/.test(d.name)) {
          const R1 = /camel|donkey|cart/.test(d.name) ? 1.3 : 0.85;
          const dx = r.x - camNow.x;
          const dz = r.z - camNow.z;
          const dd = Math.hypot(dx, dz);
          if (dd < R1 && Math.abs(r.y - camNow.y) < 3) {
            const k = (R1 - dd) / Math.max(dd, 1e-3);
            const nx = r.x + dx * k;
            const nz = r.z + dz * k;
            const g0 = hAt(r.x, r.z);
            if (Math.abs(r.y - g0) < 0.5 && hAt(nx, nz) > WATER_Y + 0.4) {
              r.y += hAt(nx, nz) - g0;
              r.x = nx;
              r.z = nz;
            }
          }
        }
      } else if (cam.mode === "tour") {
        const dx = r.x - camNow.x;
        const dz = r.z - camNow.z;
        const dd = Math.hypot(dx, dz);
        const R0 = 2.4;
        if (dd < R0 && Math.abs(r.y - camNow.y) < 6 && d.name !== "boat") {
          const k = dd < 1e-3 ? 1 : (R0 - dd) / dd;
          r.x += (dd < 1e-3 ? 1 : dx) * k;
          r.z += (dd < 1e-3 ? 0 : dz) * k;
        }
      }
    }

    if (d.name === "boat" && bi < MAX_BOATS) {
      let spd = 0;
      if (labEngaged && d === heroBoatDyn && labFrame && labFrame.boatXOverride !== null) {
        spd = labReplay ? 0.85 : 0.08;
      } else {
        const r1 = d.fn(t + 0.1);
        spd = Math.min(1, Math.abs(r1.x - r.x) / 0.045);
      }
      waterU.uBoats.value[bi++].set(r.x, r.z, Math.abs(r.ry) > 1.5 ? 1 : -1, spd);
    }

    const pm = place(r.x, r.y, r.z, r.ry, r.s, 0, r.rz || 0);
    for (const [im, i] of d.objs) {
      tmpNormMw.multiplyMatrices(A.norm, im.userData.mw);
      tmp.multiplyMatrices(pm, tmpNormMw);
      im.setMatrixAt(i, tmp);
    }
  }
  waterU.uBoatCount.value = bi;
  for (const l of Object.values(byName)) l[0].objs.forEach(([im]) => (im.instanceMatrix.needsUpdate = true));
}

/* ---------- 炊烟 / smoke plumes ---------- */
const smokeTex = (() => {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const r = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  r.addColorStop(0, "rgba(235,228,210,.9)");
  r.addColorStop(1, "rgba(235,228,210,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const SMOKE = [
  [-16.5, -17, 8.4], [-50, -20, 11.5], [-59, -18, 8.2], [-67, -18, 8.2],
  [26, -17.5, 8.2], [18, -18, 8.2], [12, -19, 8.2], [50, -17, 7],
  [41, -23, 7], [58, -22, 7], [-22, -24, 7.2], [-74, -13, 7.2],
];
const SN = 16;
const smokeAll = [];
for (const [sx, sz, sy] of SMOKE) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(SN * 3);
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ map: smokeTex, size: 3.2, transparent: true, opacity: 0.38, depthWrite: false, color: 0xd8d0bd, sizeAttenuation: true });
  const pts = new THREE.Points(geo, m);
  pts.frustumCulled = false;
  scene.add(pts);
  smokeAll.push({ pts, pos, sx, sz, sy, ph: R(0, 10) });
}
function updateSmoke(t) {
  for (const o of smokeAll) {
    for (let i = 0; i < SN; i++) {
      const a = (t * 0.22 + i / SN + o.ph) % 1;
      o.pos[i * 3] = o.sx + 1.2 + a * 5.5 + Math.sin(a * 6 + i) * 0.5;
      o.pos[i * 3 + 1] = o.sy + a * 9;
      o.pos[i * 3 + 2] = o.sz + Math.cos(a * 5 + i) * 0.5;
    }
    o.pts.geometry.attributes.position.needsUpdate = true;
  }
}

/* ---------- catkin / mist particles ---------- */
const NP = budget.particles;
const pp = new Float32Array(NP * 3);
const pv = [];
for (let i = 0; i < NP; i++) {
  pp[i * 3] = R(-70, 75);
  pp[i * 3 + 1] = R(0.5, 10);
  pp[i * 3 + 2] = R(-26, 26);
  pv.push([R(-0.3, 0.1), R(-0.08, 0.02), R(-0.1, 0.1)]);
}
const initialParticles = pp.slice();
const pg = new THREE.BufferGeometry();
pg.setAttribute("position", new THREE.BufferAttribute(pp, 3));
const parts = new THREE.Points(pg, new THREE.PointsMaterial({ map: smokeTex, color: 0xfff6e0, size: 0.16, transparent: true, opacity: 0.55, depthWrite: false, sizeAttenuation: true }));
parts.frustumCulled = false;
scene.add(parts);

/* ---------- walk collision & movement ---------- */
function walkBoxes() {
  if (wk.boxes) return wk.boxes;
  wk.boxes = [];
  for (const q of STATICS) {
    const A = ASSETS[q.name];
    if (!A || q.name === "bridge") continue;
    if (q.name === "willow" || q.name === "pine") {
      wk.boxes.push({ x: q.x, z: q.z, hw: 0.45, hd: 0.45, c: 1, si: 0 });
      continue;
    }
    wk.boxes.push({
      x: q.x,
      z: q.z,
      hw: (A.w * q.s) / 2 - 0.1,
      hd: (A.d * q.s) / 2 - 0.1,
      c: Math.cos((-q.ry * Math.PI) / 180),
      si: Math.sin((-q.ry * Math.PI) / 180),
    });
  }
  return wk.boxes;
}

function walkBlocked(x, z) {
  if (Math.abs(x) > 74 || Math.abs(z) > 46) return true;
  const g = hAt(x, z);
  const s = surf(x, z);
  if (g < WATER_Y + 0.25 && s - g < 0.3) return true;
  if (s - wk.base > 0.6) return true;
  for (const b of walkBoxes()) {
    const dx = x - b.x;
    const dz = z - b.z;
    const lx = dx * b.c - dz * b.si;
    const lz = dx * b.si + dz * b.c;
    if (Math.abs(lx) < b.hw + WR && Math.abs(lz) < b.hd + WR) return true;
  }
  const tNow = Number.isFinite(wk.t) ? wk.t : cam.wt;
  for (const d of dyn) {
    const r = d.fn(tNow);
    if (r.s < 0.05 || r.y < -50) continue;
    const n = d.name;
    if (n === "boat") {
      const hw = (10.5 * r.s) / 2 + WR;
      const hd = (3.9 * r.s) / 2 + WR;
      if (Math.abs(x - r.x) < hw && Math.abs(z - r.z) < hd && !(Math.abs(wk.x - r.x) < hw && Math.abs(wk.z - r.z) < hd)) return true;
      continue;
    }
    const rad = /camel|donkey|cart/.test(n) ? 0.9 : 0.3;
    const dn = Math.hypot(x - r.x, z - r.z);
    if (dn < rad && dn < Math.hypot(wk.x - r.x, wk.z - r.z)) return true;
  }
  return false;
}

function walkStep(dt) {
  let kbF = 0;
  let kbR = 0;
  const K = wk.keys;
  if (K.has("w") || K.has("arrowup")) kbF += 1;
  if (K.has("s") || K.has("arrowdown")) kbF -= 1;
  if (K.has("d") || K.has("arrowright")) kbR += 1;
  if (K.has("a") || K.has("arrowleft")) kbR -= 1;

  const kbLen = Math.hypot(kbF, kbR);
  if (kbLen > 1e-4) {
    kbF /= kbLen;
    kbR /= kbLen;
  }

  const m = mobileControls.getMoveVector();
  let f = kbF + m.forward;
  let r = kbR + m.right;
  const mag = Math.min(1, Math.hypot(f, r));
  const sprinting = K.has("shift") || m.sprint;

  if (mag > 1e-3) {
    const inv = 1 / Math.hypot(f, r);
    const nf = f * inv;
    const nr = r * inv;
    const sp = (sprinting ? 5.5 : 2.6) * dt * mag;
    const sy = Math.sin(wk.yaw);
    const cy = Math.cos(wk.yaw);
    const dx = (sy * nf - cy * nr) * sp;
    const dz = (cy * nf + sy * nr) * sp;

    if (!walkBlocked(wk.x + dx, wk.z + dz)) {
      wk.x += dx;
      wk.z += dz;
    } else if (!walkBlocked(wk.x + dx, wk.z)) {
      wk.x += dx;
    } else if (!walkBlocked(wk.x, wk.z + dz)) {
      wk.z += dz;
    } else {
      for (const a of [0.6, -0.6, 1.1, -1.1]) {
        const c = Math.cos(a);
        const sn = Math.sin(a);
        const ex = (dx * c - dz * sn) * 0.7;
        const ez = (dx * sn + dz * c) * 0.7;
        if (!walkBlocked(wk.x + ex, wk.z + ez)) {
          wk.x += ex;
          wk.z += ez;
          break;
        }
      }
    }
    wk.base = surf(wk.x, wk.z);
  }
  const bob = mag > 0.05 ? Math.sin((performance.now() / 1000) * (sprinting ? 11 : 7)) * 0.035 * mag : 0;
  wk.eye += (wk.base + WEYE + bob - wk.eye) * Math.min(1, dt * 12);
}

function walkReset() {
  const k = camAt(73.6);
  wk.x = k[0];
  wk.z = k[2];
  wk.base = surf(wk.x, wk.z);
  wk.eye = wk.base + WEYE;
  wk.yaw = Math.atan2(k[3] - k[0], k[5] - k[2]);
  wk.pit = -0.04;
}

/* ---------- time-of-day atmosphere (卯时晨雾 -> 午时晴光 -> 酉时暮色) ---------- */
const SUN_DIST = 50;
const TOD = {
  dawn: {
    skyTop: [0.46, 0.56, 0.62], skyBot: [0.84, 0.83, 0.76], fogColor: [0.76, 0.78, 0.73],
    fogDensity: 0.0148, sunElevDeg: 14, sunAzimDeg: 37,
    sunColor: [1.00, 0.89, 0.78], sunIntensity: 1.35, hemiIntensity: 1.00,
    hemiSky: [0.86, 0.91, 0.89], hemiGround: [0.42, 0.42, 0.35], shadowBias: -0.0009,
  },
  noon: {
    skyTop: [0.62, 0.72, 0.78], skyBot: [0.90, 0.88, 0.78], fogColor: [0.84, 0.82, 0.72],
    fogDensity: 0.0062, sunElevDeg: 58, sunAzimDeg: 90,
    sunColor: [1.00, 0.97, 0.90], sunIntensity: 2.55, hemiIntensity: 1.42,
    hemiSky: [1.00, 0.96, 0.89], hemiGround: [0.48, 0.41, 0.29], shadowBias: -0.0004,
  },
  dusk: {
    skyTop: [0.22, 0.26, 0.42], skyBot: [0.98, 0.66, 0.34], fogColor: [0.84, 0.56, 0.36],
    fogDensity: 0.0082, sunElevDeg: 14, sunAzimDeg: 142,
    sunColor: [1.00, 0.68, 0.32], sunIntensity: 2.25, hemiIntensity: 0.92,
    hemiSky: [0.74, 0.62, 0.68], hemiGround: [0.34, 0.24, 0.16], shadowBias: -0.0009,
  },
};
const _setLerpRGB = (dst, a, b, f) => dst.setRGB(_lerp(a[0], b[0], f), _lerp(a[1], b[1], f), _lerp(a[2], b[2], f));

function applyTimeOfDay(u, lookAt) {
  const cu = _clamp(u, 0, 1);
  const first = cu <= 0.5;
  const A = first ? TOD.dawn : TOD.noon;
  const B = first ? TOD.noon : TOD.dusk;
  const f = _ss01(first ? cu * 2.0 : cu * 2.0 - 1.0);

  _setLerpRGB(skyU.top.value, A.skyTop, B.skyTop, f);
  _setLerpRGB(skyU.bot.value, A.skyBot, B.skyBot, f);
  _setLerpRGB(scene.fog.color, A.fogColor, B.fogColor, f);
  FOG.copy(scene.fog.color);
  const rawDens = _lerp(A.fogDensity, B.fogDensity, f);
  scene.fog.density = cam.mode === "scroll" ? rawDens * 0.68 : rawDens;
  waterU.fogD.value = scene.fog.density;

  _setLerpRGB(hemi.color, A.hemiSky, B.hemiSky, f);
  _setLerpRGB(hemi.groundColor, A.hemiGround, B.hemiGround, f);
  hemi.intensity = _lerp(A.hemiIntensity, B.hemiIntensity, f);

  _setLerpRGB(sun.color, A.sunColor, B.sunColor, f);
  sun.intensity = _lerp(A.sunIntensity, B.sunIntensity, f);
  sun.shadow.bias = _lerp(A.shadowBias, B.shadowBias, f);

  const elev = THREE.MathUtils.degToRad(_lerp(A.sunElevDeg, B.sunElevDeg, f));
  const azim = THREE.MathUtils.degToRad(_lerp(A.sunAzimDeg, B.sunAzimDeg, f));
  const horiz = SUN_DIST * Math.cos(elev);
  sun.position.set(
    lookAt.x + horiz * Math.cos(azim),
    lookAt.y + SUN_DIST * Math.sin(elev),
    lookAt.z + horiz * Math.sin(azim)
  );
  sun.target.position.copy(lookAt);
  sun.target.updateMatrixWorld();
}

/* ---------- unified desktop mouse, wheel, pointer-lock & keyboard input ---------- */
const mouseDrag = { on: false, id: null, x: 0, y: 0, startX: 0, startY: 0, moved: false };

cv.addEventListener("pointerdown", (e) => {
  if (!started || DET || e.pointerType !== "mouse" || e.button !== 0) return;
  mouseDrag.on = true;
  mouseDrag.id = e.pointerId;
  mouseDrag.x = e.clientX;
  mouseDrag.y = e.clientY;
  mouseDrag.startX = e.clientX;
  mouseDrag.startY = e.clientY;
  mouseDrag.moved = false;
  try { cv.setPointerCapture?.(e.pointerId); } catch { /* ignore */ }
});

addEventListener("pointermove", (e) => {
  if (!mouseDrag.on || e.pointerId !== mouseDrag.id) return;
  const dx = e.clientX - mouseDrag.x;
  const dy = e.clientY - mouseDrag.y;
  mouseDrag.x = e.clientX;
  mouseDrag.y = e.clientY;
  if (!mouseDrag.moved && Math.hypot(e.clientX - mouseDrag.startX, e.clientY - mouseDrag.startY) > 3) {
    mouseDrag.moved = true;
  }
  if (mouseDrag.moved && (dx !== 0 || dy !== 0)) {
    applyLookDelta(dx, dy);
  }
});

function endMouseDrag(e) {
  if (!mouseDrag.on || e.pointerId !== mouseDrag.id) return;
  const wasClick = e.type === "pointerup" && !mouseDrag.moved;
  mouseDrag.on = false;
  mouseDrag.id = null;
  try {
    if (cv.hasPointerCapture?.(e.pointerId)) cv.releasePointerCapture(e.pointerId);
  } catch { /* ignore */ }
  if (wasClick && cam.mode === "walk" && wk.on && !wk.locked && e.target === cv) {
    try {
      const pr = cv.requestPointerLock();
      if (pr && pr.catch) pr.catch(() => {});
    } catch { /* ignore */ }
  }
}
addEventListener("pointerup", endMouseDrag);
addEventListener("pointercancel", endMouseDrag);
cv.addEventListener("lostpointercapture", endMouseDrag);

document.addEventListener("pointerlockchange", () => {
  wk.locked = document.pointerLockElement === cv;
});

addEventListener("mousemove", (e) => {
  if (cam.mode === "walk" && wk.on && wk.locked) {
    wk.yaw -= e.movementX * 0.0024;
    wk.pit = _clamp(wk.pit - e.movementY * 0.0024, -1.2, 1.2);
  }
});

cv.addEventListener(
  "wheel",
  (e) => {
    if (!started || DET) return;
    if (cam.mode === "walk") return;
    if (cam.mode === "scroll") {
      if (e.ctrlKey || e.metaKey) {
        applyDollyFactor(1 + e.deltaY * 0.002);
      } else {
        cam.fly = null;
        const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        cam.scroll.targetX = _clamp(cam.scroll.targetX - delta * 0.055 * cam.scroll.zoom, -65, 65);
      }
      return;
    }
    applyDollyFactor(1 + e.deltaY * 0.001);
  },
  { passive: true }
);

addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const target = e.target;
  const tag = target?.tagName;
  if (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target?.isContentEditable ||
    target?.getAttribute?.("role") === "slider" ||
    target?.closest?.('[contenteditable="true"], [role="slider"]')
  ) {
    return;
  }
  const k = e.key.toLowerCase();
  if (k === "r") {
    if (!e.repeat && started && !bridgeLab?.getState().active) resetView();
    return;
  }
  if (cam.mode === "walk" || cam.mode === "scroll") {
    wk.keys.add(k);
    if (k.startsWith("arrow")) e.preventDefault();
  }
});
addEventListener("keyup", (e) => wk.keys.delete(e.key.toLowerCase()));
addEventListener("blur", () => {
  wk.keys.clear();
  mouseDrag.on = false;
});

/* ---------- 3D landmark 朱印 projection ---------- */
const _projV = new THREE.Vector3();
const projectedPins = LANDMARKS.map((lm) => ({
  id: lm.id,
  shortName: lm.shortName,
  seal: lm.seal,
  x: 0,
  y: 0,
  visible: false,
  active: false,
}));

function projectLandmarks() {
  if (!pinsVisible || (NOUI && !STORY) || !started) return;
  const w = innerWidth;
  const h = innerHeight;
  camera.updateMatrixWorld();
  for (let i = 0; i < LANDMARKS.length; i++) {
    const lm = LANDMARKS[i];
    const out = projectedPins[i];
    _projV.set(lm.pin[0], lm.pin[1], lm.pin[2]).applyMatrix4(camera.matrixWorldInverse);
    const inFront = _projV.z < -camera.near && _projV.z > -camera.far;
    if (inFront) {
      _projV.applyMatrix4(camera.projectionMatrix);
      const sx = (_projV.x * 0.5 + 0.5) * w;
      const sy = (-_projV.y * 0.5 + 0.5) * h;
      out.x = sx;
      out.y = sy;
      out.visible = sx >= 0 && sx <= w && sy >= 0 && sy <= h;
    } else {
      out.visible = false;
    }
    out.active = activeLandmarkId === lm.id;
  }
  ui.updatePins(projectedPins);
}

/* ---------- main render loop ---------- */
let T = SEEK ?? 0;
let last = performance.now();
let lastUiPush = 0;
const _lk = new THREE.Vector3();
const _cp = new THREE.Vector3();

function computeTourActiveLandmark(t) {
  let best = LANDMARKS[0]?.id ?? null;
  for (const lm of LANDMARKS) {
    if (t >= lm.tourTime - 2.5) best = lm.id;
  }
  return best;
}

let previousCue = null;
function updateImpact(t, labEngaged, labFrame) {
  // In the tour the hero slows to a halt at t=49. Lab time is independent of world time.
  const tourBrake = cam.mode === "tour" && t >= 48.5 && t < 51.1;
  const event = labEngaged ? labFrame.impactEvent : tourBrake
    ? { type: "brake", age: t - 48.5, severity: 1, boatX: heroBoatDyn?.fn(48.5).x ?? heroStall() }
    : null;
  const cue = event ? (labEngaged ? "lab-" : "tour-") + event.type : null;
  waterU.uImpactTime.value = event?.type === "brake" ? event.age : -1;
  if (event?.type === "brake") {
    waterU.uImpactPos.value.set(event.boatX - (ASSETS.boat?.w ?? 10.5) * 0.5, 0);
  }
  if (cue && cue !== previousCue && started && !DET) {
    if (event.type === "brake") ambientAudio.playBrakeImpact(event.severity);
    else ambientAudio.playSafePass();
  }
  previousCue = cue;
}

function frame(now, stepDt) {
  const stepped = stepDt !== undefined;
  const deterministic = DET || stepped;
  const dt = deterministic ? stepDt ?? 0 : Math.min(0.1, Math.max(0, (now - last) / 1000));
  if (!stepped) last = now;
  if (deterministic) {
    now = T * 1000;
    document.documentElement.style.setProperty("--bj-grain-delay", "-" + (T % 1.2) + "s");
  }

  const manual = !deterministic && SEEK == null && !Q.has("cam");

  // 1) Advance tour & world clocks cleanly (never jump wt to wall-clock!)
  if (deterministic || SEEK != null) {
    cam.tourT = T;
    cam.wt = T;
  } else if (!started) {
    cam.wt += dt;
  } else if (cam.mode === "tour" && cam.playing && !cam.orbitActive && !cam.fly) {
    cam.tourT = Math.min(TOTAL, cam.tourT + dt);
    T = cam.tourT;
    cam.wt = cam.tourT;
    if (cam.tourT >= TOTAL) {
      cam.playing = false;
      ui.updateState({ playing: false, tourTime: TOTAL });
    }
  } else {
    cam.wt += dt;
  }

  const t = cam.mode === "walk" && !deterministic ? 40 : Math.min(cam.tourT, TOTAL);

  // 2) Compute camera pose in strict priority order
  const flying = !director.camera && stepFly(dt);
  if (!flying) {
    if (director.camera) {
      const a = director.camera;
      _cp.fromArray(a);
      _lk.fromArray(a, 3);
      if (camera.fov !== a[6]) {
        camera.fov = a[6];
        camera.updateProjectionMatrix();
      }
    } else if (Q.has("cam")) {
      const c = Q.get("cam").split(",").map(Number);
      _cp.set(c[0], c[1], c[2]);
      _lk.set(c[3], c[4], c[5]);
      if (c[6]) {
        camera.fov = c[6];
        camera.updateProjectionMatrix();
      }
    } else if (cam.mode === "walk") {
      if (wk.on && started) walkStep(dt);
      const cp = Math.cos(wk.pit);
      _cp.set(wk.x, wk.eye, wk.z);
      _lk.set(wk.x + Math.sin(wk.yaw) * cp * 10, wk.eye + Math.sin(wk.pit) * 10, wk.z + Math.cos(wk.yaw) * cp * 10);
    } else if (cam.mode === "scroll") {
      if (wk.keys.has("a") || wk.keys.has("arrowleft")) cam.scroll.targetX = _clamp(cam.scroll.targetX - 20 * dt, -65, 65);
      if (wk.keys.has("d") || wk.keys.has("arrowright")) cam.scroll.targetX = _clamp(cam.scroll.targetX + 20 * dt, -65, 65);
      cam.scroll.x += (cam.scroll.targetX - cam.scroll.x) * Math.min(1, dt * 8);
      cam.scroll.zoom += (cam.scroll.targetZoom - cam.scroll.zoom) * Math.min(1, dt * 8);
      const z = cam.scroll.zoom;
      _cp.set(cam.scroll.x, 24 * z, -9 + 57 * z);
      _lk.set(cam.scroll.x, 2.5, -9.0);
    } else if (cam.orbitActive) {
      const o = cam.orbit;
      const sp = Math.sin(o.phi);
      _lk.copy(o.pivot);
      _cp.set(
        o.pivot.x + o.r * sp * Math.sin(o.theta),
        o.pivot.y + o.r * Math.cos(o.phi),
        o.pivot.z + o.r * sp * Math.cos(o.theta)
      );
      _cp.y = Math.max(_cp.y, surf(_cp.x, _cp.z) + 0.6);
    } else {
      const k = camAt(t);
      _cp.set(k[0], k[1], k[2]);
      _lk.set(k[3], k[4], k[5]);
      if (!deterministic) _cp.y += Math.sin((now / 1000) * 0.7) * 0.05;
    }
  }

  cam.pos.copy(_cp);
  cam.look.copy(_lk);
  camera.position.copy(_cp);
  camera.lookAt(_lk);
  sky.position.copy(_cp);
  camNow.copy(_cp);

  if (!director.camera && !flying && !Q.has("cam")) {
    const SS = THREE.MathUtils.smoothstep;
    const targetFov =
      cam.mode === "walk"
        ? 52
        : cam.mode === "scroll"
          ? 38
          : cam.orbitActive
            ? camera.fov
            : 48 + 6 * SS(t, 6, 10) - 14 * SS(t, 82, 86);
    if (Math.abs(camera.fov - targetFov) > (deterministic ? 0 : 0.01)) {
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
    }
  }

  // 3) Sky, fog, sun & water atmosphere
  if (timeOverride !== null) {
    applyTimeOfDay(timeOverride, _lk);
  } else if (cam.mode === "scroll") {
    const warm = 0.72;
    skyU.top.value.setRGB(_lerp(0.55, 0.74, warm), _lerp(0.63, 0.68, warm), _lerp(0.62, 0.55, warm));
    skyU.bot.value.setRGB(_lerp(0.84, 0.93, warm), _lerp(0.82, 0.82, warm), _lerp(0.72, 0.62, warm));
    scene.fog.color.setRGB(_lerp(0.78, 0.86, warm), _lerp(0.76, 0.78, warm), _lerp(0.66, 0.6, warm));
    FOG.copy(scene.fog.color);
    scene.fog.density = 0.0040;
    waterU.fogD.value = scene.fog.density;
    hemi.color.setHex(0xfff0d0);
    hemi.groundColor.setHex(0x6a5a40);
    sun.shadow.bias = -0.0004;
    hemi.intensity = _lerp(1.05, 1.35, warm);
    sun.intensity = _lerp(1.5, 2.4, warm);
    sun.color.setRGB(1, _lerp(0.93, 0.88, warm), _lerp(0.88, 0.72, warm));
    sun.position.set(_lk.x + 40, 36 - 6 * warm, _lk.z + 30);
    sun.target.position.copy(_lk);
    sun.target.updateMatrixWorld();
  } else {
    const warm = THREE.MathUtils.smoothstep(t, 10, 60);
    skyU.top.value.setRGB(_lerp(0.55, 0.74, warm), _lerp(0.63, 0.68, warm), _lerp(0.62, 0.55, warm));
    skyU.bot.value.setRGB(_lerp(0.84, 0.93, warm), _lerp(0.82, 0.82, warm), _lerp(0.72, 0.62, warm));
    scene.fog.color.setRGB(_lerp(0.78, 0.86, warm), _lerp(0.76, 0.78, warm), _lerp(0.66, 0.6, warm));
    FOG.copy(scene.fog.color);
    scene.fog.density =
      t < 5
        ? 0.0034
        : t < 10
          ? 0.0034 + ((t - 5) / 5) * 0.0048
          : t < 32
            ? 0.0115 - Math.min(0.0045, ((t - 10) / 60) * 0.009)
            : 0.0066;
    waterU.fogD.value = scene.fog.density;
    hemi.color.setHex(0xfff0d0);
    hemi.groundColor.setHex(0x6a5a40);
    sun.shadow.bias = -0.0004;
    hemi.intensity = _lerp(1.05, 1.35, warm);
    sun.intensity = _lerp(1.5, 2.4, warm);
    {
      const cl = 0.5 + 0.5 * Math.sin(t * 0.42) * Math.sin(t * 0.17 + 1);
      sun.intensity *= 0.84 + 0.2 * cl;
      hemi.intensity *= 0.94 + 0.1 * cl;
    }
    sun.color.setRGB(1, _lerp(0.93, 0.88, warm), _lerp(0.88, 0.72, warm));
    sun.position.set(_lk.x + 40, 36 - 6 * warm, _lk.z + 30);
    sun.target.position.copy(_lk);
    sun.target.updateMatrixWorld();
  }

  waterU.sunDir.value.copy(sun.position).sub(sun.target.position).normalize();
  waterU.sunInt.value = sun.intensity;
  waterU.time.value = now / 1000;

  const wt = deterministic || SEEK == null ? cam.wt : t;
  // 4) Rainbow Bridge Physics Lab update
  let labFrame = null;
  let labEngaged = false;
  if (bridgeLab) {
    const labState = bridgeLab.getState();
    labEngaged = Boolean(labState.active || labState.replayActive);
    if (labEngaged) {
      const boat = heroBoatDyn?.fn(wt) ?? heroBoatPos;
      labFrame = bridgeLab.update(dt, boat, director.replayElapsed, deterministic ? wt : undefined);
      curWaterY = labFrame.waterY;
      if (waterMesh) waterMesh.position.y = curWaterY;
      boatFoldU.rad.value = THREE.MathUtils.degToRad(labState.mastFoldDeg);
    } else {
      curWaterY = WATER_Y;
      if (waterMesh) waterMesh.position.y = WATER_Y;
      boatFoldU.rad.value = 0;
    }
  }

  // 5) Update animated entities, smoke & mist
  wk.t = wt;
  updateDyn(wt, labFrame, labEngaged, !!labFrame?.replayActive);
  updateImpact(wt, labEngaged, labFrame);
  updateSmoke(wt);
  walkU.time.value = wt;

  for (let i = 0; i < NP; i++) {
    // Analytic drift and integrated sway: direct seeks, repeats and 30/60 fps agree.
    const ix = i * 3;
    const x = initialParticles[ix] + pv[i][0] * wt;
    const y = initialParticles[ix + 1] + pv[i][1] * wt + 0.081 * (Math.cos(i) - Math.cos(wt / 0.9 + i));
    pp[ix] = x < -72 ? wrap(x, -72, 148) : x;
    pp[ix + 1] = y < 0.3 ? wrap(y, 0.3, 9.7) : y;
    pp[ix + 2] = initialParticles[ix + 2] + pv[i][2] * wt;
  }
  pg.attributes.position.needsUpdate = true;

  // 6) Letterbox, fade, captions, spatial audio, 3D pins & UI sync
  const showWide = manual
    ? started && cam.mode === "tour" && !cam.orbitActive && !cam.fly && (t < 7.5 || t > 83.5)
    : cam.mode === "tour" && (t < 7.5 || t > 83.5);
  document.body.classList.toggle("wide", showWide && !STORY);

  const fade = el("fade");
  if (fade) {
    fade.style.opacity =
      STORY || SEEK != null || !started || cam.mode !== "tour" || cam.orbitActive
        ? 0
        : t < 0.18
          ? 1 - t / 0.18
          : 0;
  }

  if (STORY) {
    clearCaptions();
  } else if (started && cam.mode === "tour" && (!manual || (!cam.orbitActive && !cam.fly))) {
    captions(t);
  } else if (DET && cam.mode === "tour") {
    captions(t);
  } else {
    clearCaptions();
  }

  if (started && DET && (STORY || document.body.classList.contains("bj-pins"))) projectLandmarks();
  if (started && !DET) {
    const audioTod = timeOverride !== null ? timeOverride : _clamp(0.18 + (t / TOTAL) * 0.62, 0, 1);
    ambientAudio.update(_cp.x, audioTod);
    projectLandmarks();

    if (now - lastUiPush > 100) {
      lastUiPush = now;
      if (cam.mode === "tour" && cam.playing && !cam.orbitActive && !cam.fly) {
        activeLandmarkId = computeTourActiveLandmark(cam.tourT);
      }
      ui.updateState({
        tourTime: cam.tourT,
        totalTime: TOTAL,
        activeLandmarkId,
        playing: cam.playing,
      });
      if (labEngaged && bridgeLab) {
        ui.updateBridgeMetrics(bridgeLab.getState());
      }
    }
  }

  // 7) Two-pass render (MSAA scene -> Song ink / ACES split-compare post-process)
  postU.time.value = now / 1000;
  postU.ink.value = Q.has("noink") ? 0 : 1;
  postU.uExposure.value = renderer.toneMappingExposure;

  const frameControls = labEngaged && !deterministic && !STORY && !NOUI && !director.camera && !Q.has("cam");
  if (frameControls !== !!camera.view?.enabled) frameLabControls(frameControls);
  // The world-space sprites, ring and contact marker would disclose the answer.
  if (ui.concealGauge && !deterministic) labGauge.visible = false;
  renderer.setRenderTarget(rt);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(postScene, postCam);
  if (labEngaged && !deterministic) ui.onBridgeFrame(cv, labFrame);

  if (!deterministic) requestAnimationFrame(frame);
}

/* ---------- startup & auto/deterministic modes ---------- */
assetsReady = true;
ui.setReady();

if (AUTO || DET || STORY) {
  started = true;
  ui.hideStart();
  if (!DET && !STORY && SEEK == null) ambientAudio.start();
  if (FORCE_WALK) {
    walkReset();
    wk.on = true;
    cam.mode = "walk";
    walkU.sg.value = 1;
    gaitK = 6.45;
    bobK = 0;
    mobileControls.setWalkVisible(true);
  } else {
    cam.playing = SEEK == null && !DET;
  }
  syncUIAll();
  if (DET) {
    frame(T * 1000);
  } else {
    requestAnimationFrame(frame);
  }
  document.title = "ready";
} else {
  requestAnimationFrame(frame);
}

/* ---------- verification, render & QA hooks ---------- */
window.__setT = (v) => {
  T = v;
  cam.tourT = v;
};
window.__dynList = () => dyn;
window.__statics = () => STATICS;
window.__assets = () => ASSETS;
window.__deckY = (x, z) => deckY(x, z);
window.__hAt = hAt;
window.__dynCheck = (t) => {
  const rc = new THREE.Raycaster();
  const out = [];
  for (const d of dyn) {
    const r = d.fn(t);
    rc.set(new THREE.Vector3(r.x, 40, r.z), new THREE.Vector3(0, -1, 0));
    const h = rc.intersectObject(groundMesh, false);
    if (h.length && !/boat/.test(d.name)) out.push([d.name, +(r.y - h[0].point.y).toFixed(2), +r.x.toFixed(1), +r.z.toFixed(1)]);
  }
  return out;
};
window.__collide = () => {
  const out = {};
  const fp = (st) => {
    const A = ASSETS[st.name];
    const sw = [A.w, A.d];
    return {
      hw: (sw[0] * st.s) / 2,
      hd: (sw[1] * st.s) / 2,
      c: Math.cos((-st.ry * Math.PI) / 180),
      si: Math.sin((-st.ry * Math.PI) / 180),
    };
  };
  const solid = STATICS.filter((q) => !["willow", "pine"].includes(q.name)).map((q) => ({ q, f: fp(q) }));
  for (let t = 0; t <= 90; t += 0.5) {
    for (const d of dyn) {
      if (d.name === "boat") continue;
      const r = d.fn(t);
      if (r.s < 0.05 || r.y < -50) continue;
      if (Math.abs(r.x) <= 1.65 && Math.abs(r.z) <= 8.6) continue;
      for (const { q, f } of solid) {
        const dx = r.x - q.x;
        const dz = r.z - q.z;
        const lx = dx * f.c - dz * f.si;
        const lz = dx * f.si + dz * f.c;
        if (Math.abs(lx) < f.hw - 0.15 && Math.abs(lz) < f.hd - 0.15) {
          const k = d.name + " in " + q.name + "@" + q.x.toFixed(0) + "," + q.z.toFixed(0);
          out[k] = (out[k] || 0) + 1;
        }
      }
    }
  }
  const boats = dyn.filter((d) => d.name === "boat");
  for (let t = 0; t <= 90; t += 0.5) {
    const rs = boats.map((d) => d.fn(t));
    for (let i = 0; i < rs.length; i++) {
      for (let j = i + 1; j < rs.length; j++) {
        const a = rs[i];
        const b = rs[j];
        if (Math.abs(a.x - b.x) < (10.5 * a.s + 10.5 * b.s) / 2 + 0.5 && Math.abs(a.z - b.z) < (3.9 * a.s + 3.9 * b.s) / 2 + 0.3) {
          const k = "boat " + i + " x boat " + j;
          out[k] = (out[k] || 0) + 1;
        }
      }
    }
  }
  for (let t = 0; t <= 90; t += 0.5) {
    for (const d of boats) {
      const r = d.fn(t);
      if (d !== boats[boats.length - 1] && d !== boats[boats.length - 2] && Math.abs(r.x) < (10.5 + 5.2) / 2 - 0.2) {
        const k = "boat in bridge footprint";
        out[k] = (out[k] || 0) + 1;
      }
    }
  }
  {
    const hum = dyn.filter((d) => d.name === "porter" || d.name === "scholar" || d.name === "camel" || d.name === "donkey");
    let pairs = 0;
    const seen = new Set();
    for (let t = 0; t <= 90; t += 1) {
      const rs = hum.map((d) => d.fn(t));
      for (let i = 0; i < rs.length; i++) {
        for (let j = i + 1; j < rs.length; j++) {
          const a = rs[i];
          const b = rs[j];
          if (a.y > 2 || b.y > 2 || a.s < 0.05 || b.s < 0.05 || a.y < -50 || b.y < -50) continue;
          const big = hum[i].name === "camel" || hum[j].name === "camel" || hum[i].name === "donkey" || hum[j].name === "donkey";
          if (Math.hypot(a.x - b.x, a.z - b.z) < (big ? 1.5 : 0.75)) {
            pairs++;
            seen.add(i + "-" + j);
            const kk = "  pair " + hum[i].name + "/" + hum[j].name + " z" + a.z.toFixed(0) + "/" + b.z.toFixed(0);
            out[kk] = (out[kk] || 0) + 1;
          }
        }
      }
    }
    out["person/animal overlaps (samples)"] = pairs;
    out["person/animal overlapping pairs"] = seen.size;
  }
  const trunks = STATICS.filter((q) => ["willow", "pine"].includes(q.name));
  for (let t = 0; t <= 90; t += 0.5) {
    for (const d of dyn) {
      if (d.name === "boat") continue;
      const r = d.fn(t);
      if (r.y > 2 || r.s < 0.05 || r.y < -50) continue;
      for (const q of trunks) {
        if (Math.hypot(r.x - q.x, r.z - q.z) < 0.7 * q.s) {
          const k = d.name + " in TRUNK " + q.name + "@" + q.x.toFixed(0) + "," + q.z.toFixed(0);
          out[k] = (out[k] || 0) + 1;
        }
      }
    }
  }
  return out;
};
window.__lights = () => ({
  hemi: hemi.intensity,
  sun: sun.intensity,
  fog: scene.fog && scene.fog.density,
  exposure: renderer.toneMappingExposure,
});
window.__sky = sky;
window.__hemi = hemi;
window.__sun = sun;
window.__bridgeMeshes = bridgeMeshes;
window.__scene = scene;
window.__dyn = dyn;
window.__updateDyn = updateDyn;
window.__dims2 = () => ({ boatKeel: ASSETS.boat && ASSETS.boat.keel });
window.__step = (sec, stepDt) => {
  if (!Number.isFinite(sec)) throw new TypeError("Expected world time in seconds");
  lastStepDt = Math.max(0, Number.isFinite(stepDt) ? stepDt : sec - lastStepSec);
  lastStepSec = sec;
  T = cam.tourT = sec;
  if (!STORY) {
    cam.orbitActive = false;
    cam.fly = null;
  }
  frame(sec * 1000, lastStepDt);
};

addEventListener("pagehide", () => {
  ambientAudio.dispose();
  mobileControls.dispose();
  bridgeLab?.dispose();
  rt.dispose();
  renderer.dispose();
});

window.__bj = {
  setMode: (mode, opts) => {
    if (!started) {
      started = true;
      ui.hideStart();
    }
    setMode(mode, opts);
  },
  selectLandmark: (id, opts = {}) => {
    if (!started) {
      started = true;
      ui.hideStart();
    }
    selectLandmark(id, opts);
    if (opts.openCard !== false) {
      openUiLandmarkCard(id, { forceBridgeLab: Boolean(opts.forceBridgeLab) });
    }
  },
  setSplit: (enabled, splitX) => setSplitCompare(enabled, splitX),
  setTimeOfDay: (val) => setTimeOfDay(val),
  setBridgeLab: (active, params, opts = {}) => {
    if (!started) {
      started = true;
      ui.hideStart();
    }
    const effectiveOpts = {
      ...opts,
      instant: opts.instant ?? Boolean(params && params.instant),
    };
    if (params && bridgeLab) {
      bridgeLab.setParams(params);
    }
    setBridgeLabActive(active, effectiveOpts);
    if (active && effectiveOpts.openCard !== false) {
      openUiLandmarkCard("bridge", { forceBridgeLab: true });
    }
    if (bridgeLab) ui.updateBridgeMetrics(bridgeLab.getState());
  },
  triggerBridgeReplay: (opts = {}) => {
    if (!started) {
      started = true;
      ui.hideStart();
    }
    triggerBridgeLabReplay(opts);
  },
  togglePins: (enabled) => setPinsVisible(enabled),
  setScrollX: (x) => {
    cam.scroll.targetX = _clamp(x, -65, 65);
  },
  solveChallenge: (params) => bridgeLab.solveChallenge(params),
  getState: () => ({
    started,
    quality,
    worldT: cam.wt,
    fov: camera.fov,
    mode: cam.mode,
    playing: cam.playing,
    orbitActive: cam.orbitActive,
    tourTime: cam.tourT,
    totalTime: TOTAL,
    scrollX: cam.scroll.x,
    scrollZoom: cam.scroll.zoom,
    activeLandmarkId,
    splitEnabled: splitState.enabled,
    splitX: splitState.splitX,
    timeOverride,
    pinsVisible,
    muted: ambientAudio.isMuted,
    bridgeLab: bridgeLab ? bridgeLab.getState() : null,
    camPos: [cam.pos.x, cam.pos.y, cam.pos.z],
    camLook: [cam.look.x, cam.look.y, cam.look.z],
  }),
};

// Frame patches render synchronously. Omitted fields persist. null releases the
// custom camera, time override or absolute replay and returns control to the tour.
function setFrameState(patch = {}) {
  if (!started) {
    started = true;
    ui.hideStart();
  }
  if (patch.cam !== undefined) {
    const c = patch.cam;
    if (c === null) director.camera = null;
    else {
      const pose = Array.isArray(c) ? c : [
        ...(c.pos ?? c.position ?? []), ...(c.look ?? c.target ?? c.lookAt ?? []), c.fov,
      ];
      if (pose.length < 6 || !pose.slice(0, 6).every(Number.isFinite) || !Number.isFinite(pose[6] ?? 48)) {
        throw new TypeError("Invalid camera pose");
      }
      director.camera = [...pose.slice(0, 6), _clamp(pose[6] ?? 48, 1, 175)];
    }
    cam.orbitActive = false;
    cam.fly = null;
  }
  if (patch.split !== undefined) {
    const split = patch.split;
    if (Number.isFinite(split)) {
      splitState.splitX = _clamp(split, 0, 1);
      splitState.enabled = splitState.splitX < 1;
      applySplitUniform(splitState.splitX);
      ui.updateState({ splitEnabled: splitState.enabled, splitX: splitState.splitX });
    } else setSplitCompare(split?.enabled ?? !!split, split?.splitX);
  }
  if (patch.timeOfDay !== undefined) {
    const preset = TIME_PRESETS.find(p => p.id === patch.timeOfDay);
    setTimeOfDay(preset?.value ?? patch.timeOfDay);
  }
  if (patch.showPins !== undefined) setPinsVisible(patch.showPins);
  if (patch.showStoryLayer !== undefined) director.showStoryLayer = !!patch.showStoryLayer;
  if (STORY || patch.showStoryLayer !== undefined) syncStoryLayer();
  const lab = patch.bridgeLab;
  if (lab !== undefined) {
    const on = typeof lab === "object" && lab !== null ? lab.active ?? lab.enabled ?? true : !!lab;
    if (typeof lab === "object" && lab) bridgeLab.setParams(lab);
    if (on !== bridgeLab.getState().active) bridgeLab.setActive(on);
    if (!on) director.replayElapsed = undefined;
  }
  if (patch.replayElapsed !== undefined) {
    if (patch.replayElapsed == null) {
      director.replayElapsed = undefined;
      bridgeLab.sampleReplayAt(null);
    } else if (Number.isFinite(patch.replayElapsed)) {
      if (lab === undefined && !bridgeLab.getState().active) bridgeLab.setActive(true);
      if (bridgeLab.getState().active) director.replayElapsed = Math.max(0, patch.replayElapsed);
    }
  }
  window.__step(patch.worldT ?? cam.wt, patch.stepDt);
  return window.__bjDirector.getState();
}

window.__bjDirector = {
  setFrameState,
  setStoryOverlay: spec => setStoryOverlay(spec, bridgeLab.getState()),
  solveChallenge: window.__bj.solveChallenge,
  getState: () => ({
    ...window.__bj.getState(),
    stepDt: lastStepDt,
    split: postU.uSplit.value,
    timeOfDay: timeOverride,
    showStoryLayer: director.showStoryLayer,
    showPins: pinsVisible,
    qualitySettings: { ...budget, samples: rtSamples, pixelRatio: renderer.getPixelRatio() },
  }),
};
