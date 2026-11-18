import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

/* ====== 《清明上河图》汴京三维：Lux3D 文生 3D 资产 + three.js 场景 ====== */
const Q = new URLSearchParams(location.search);
const SEEK = Q.has("t") ? +Q.get("t") : null;
const AUTO = Q.has("auto") || SEEK != null;
const WALK = Q.has("walk") || (typeof __FORCE_WALK__ !== "undefined");   // __FORCE_WALK__ can be injected at build time (vite `define`) to make a walk-only build, e.g. for the online page   // ?walk=1 : free first-person walk mode (WASD + mouse); film/render paths are untouched
const KIT_DIR = Q.get("kit") || "kit";   // where the *.glb files live (default ./kit/); ?kit=kit_opt etc. for testing
const DET = Q.has("det");   // deterministic frame-by-frame mode: time is driven only by window.__step(t)
const TOTAL = 90;
const rnd = (() => { let s = 20261116; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();
const R = (a, b) => a + (b - a) * rnd();

/* ---------- renderer / scene ---------- */
const cv = document.getElementById("gl");
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: SEEK != null || DET });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const FOG = new THREE.Color(0xcdbf98);
scene.fog = new THREE.FogExp2(FOG, 0.0105);
const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 600);
addEventListener("resize", () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); if (typeof resizePost === "function") resizePost(); });

// sky: vertical gradient dome, cool dawn -> warm gold (colours driven in frame())
const skyU = { top: { value: new THREE.Color(0x9fb0a8) }, bot: { value: new THREE.Color(0xe6d7ae) } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 12), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: "varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
  fragmentShader: "uniform vec3 top,bot; varying vec3 vP; void main(){ float h=clamp(normalize(vP).y*1.6+.1,0.,1.); gl_FragColor=vec4(pow(mix(bot,top,pow(h,.7)),vec3(2.2)),1.); }" }));
scene.add(sky);
const hemi = new THREE.HemisphereLight(0xfff0d0, 0x6a5a40, 1.25); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d8, 2.1); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -42; sc.right = 42; sc.top = 32; sc.bottom = -32; sc.near = 1; sc.far = 160; sun.shadow.bias = -0.0004;
scene.add(sun, sun.target);

/* silk-tone grading patched into every standard material, so all Lux3D assets share one painted palette */
function silk(mat, k = 1) {
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace("#include <tonemapping_fragment>",
      `#include <tonemapping_fragment>
       { float l=dot(gl_FragColor.rgb,vec3(.299,.587,.114)); gl_FragColor.rgb=mix(vec3(l),gl_FragColor.rgb,.66)*vec3(1.07,1.0,.84); }`);
  };
  mat.customProgramCacheKey = () => "silk" + k;
}

/* ---------- terrain + river ---------- */
const RIVER = 6.2, WATER_Y = -0.9;
let groundMesh = null;
const GX = -10;   // ground mesh offset: terrain vertices are sampled at world x = local x + GX
const hAt = (x, z) => { const a = Math.abs(z); const bank = THREE.MathUtils.smoothstep(a, RIVER - 1.5, RIVER + 1.8); return -1.6 * (1 - bank) + 0.10 * Math.sin(x * .21) * bank + 0.12 * Math.sin(x * .07 + z * .11) * bank + (x > 28 ? 0.25 * Math.sin(x * .13 + z * .2) * bank : 0); };
{
  const g = new THREE.PlaneGeometry(900, 500, 600, 334); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, hAt(p.getX(i) + GX, p.getZ(i)));
  g.computeVertexNormals();
  { const col = new Float32Array(p.count * 3), hn = (x, z) => { const a = Math.sin(x * .071 + Math.cos(z * .09) * 2.1) * .5 + Math.sin(z * .113 - x * .037) * .5; return a * .5 + .5; };
    const c1 = new THREE.Color(0xb6a370), c2 = new THREE.Color(0x8c9560), c3 = new THREE.Color(0x6f6a45), c4 = new THREE.Color(0xc4b27c), tc = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) - 10, z = p.getZ(i), n = hn(x, z), a = Math.abs(z);
      tc.copy(c1).lerp(c2, THREE.MathUtils.smoothstep(n, .35, .75) * (a > 10 ? 1 : .35));
      tc.lerp(c3, THREE.MathUtils.smoothstep(RIVER + 1.2, RIVER - .4, a) * .8);                // damp river bank
      if (z < -7.4 && z > -10.2) tc.lerp(c4, .65);                                               // street
      col[i * 3] = tc.r; col[i * 3 + 1] = tc.g; col[i * 3 + 2] = tc.b; }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3)); }
  const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d");
  x.fillStyle = "#d8ceb0"; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) { x.fillStyle = `rgba(${90 + rnd() * 60},${75 + rnd() * 50},${40 + rnd() * 40},${rnd() * .22})`; x.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 3, 1 + rnd() * 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(180, 100); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 1, metalness: 0 }); silk(m, 2);
  const ground = new THREE.Mesh(g, m); ground.receiveShadow = true; ground.position.x = GX; scene.add(ground); groundMesh = ground;
}
const waterU = { time: { value: 0 }, fogC: { value: FOG }, fogD: { value: 0.0105 } };
{
  const w = new THREE.Mesh(new THREE.PlaneGeometry(300, RIVER * 2 + 1, 150, 8).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: waterU, transparent: true,
    vertexShader: "varying vec3 vW; varying float vFog; void main(){ vec4 wp=modelMatrix*vec4(position,1.); vW=wp.xyz; vec4 mv=viewMatrix*wp; vFog=length(mv.xyz); gl_Position=projectionMatrix*mv; }",
    fragmentShader: `uniform float time,fogD; uniform vec3 fogC; varying vec3 vW; varying float vFog;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
      void main(){ vec2 p=vW.xz*vec2(.22,.5); float a=n(p+vec2(time*.35,0.)), b=n(p*2.3-vec2(time*.5,-time*.2));
        float ripple=a*.6+b*.4; vec3 deep=vec3(.30,.36,.30), shallow=vec3(.52,.55,.42);
        vec3 c=mix(deep,shallow,ripple); c+=smoothstep(.78,.95,ripple)*vec3(.55,.5,.38);
        float edge=smoothstep(${(RIVER).toFixed(1)}+.9,${(RIVER).toFixed(1)}-.6,abs(vW.z)); 
        float f=1.-exp(-fogD*fogD*vFog*vFog); c=mix(c,fogC,f); gl_FragColor=vec4(pow(c,vec3(2.2)),edge>.98?1.:edge); }` }));
  w.position.set(-30, WATER_Y, 0); scene.add(w);
}

/* ---------- asset kit ---------- */
// [file, axis, target size (m), facing offset (deg), max texture px]
const KIT = {
  bridge:   ["bridgeC", "z", 22, 0],
  boat:     ["boat", "x", 10.5, 0],
  gate:     ["gate", "x", 15, 0],
  caililou: ["caililou", "x", 7.5, 0],
  shophouse:["shophouse", "x", 9, 0],
  tavern:   ["tavern", "x", 11.5, 0],
  willow:   ["willow", "y", 9.5, 0],
  camel:    ["camel", "x", 3.1, 0],
  porter:   ["porter", "y", 1.72, 0],
  scholar:  ["scholar", "y", 1.72, 0],
  elder:    ["elder", "y", 1.62, 0],
  woman:    ["woman", "y", 1.60, 0],
  child:    ["child", "y", 1.10, 0],
  soldier:  ["soldier", "y", 1.80, 0],
  merchant: ["merchant", "y", 1.68, 0],
  monk:     ["monk", "y", 1.70, 0],
  donkey:   ["donkey", "x", 1.7, 0],
  cart:     ["cart", "y", 2.8, 0],
  pine:     ["pine", "y", 8.5, 0],
  wall:     ["wall", "y", 6.2, 0],
  house:    ["house", "x", 7, 0],
  pavilion: ["pavilion", "x", 5.2, 0],
};
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);   // optimized kits (tools/optimize-kit.mjs) use EXT_meshopt_compression + WebP textures
function shrink(tex, px) {
  const im = tex.image; if (!im || !im.width || im.width <= px) return tex;
  const c = document.createElement("canvas"); const s = px / Math.max(im.width, im.height); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
  c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = tex.colorSpace; t.flipY = tex.flipY; t.anisotropy = 4; return t;
}
async function loadAsset(name) {
  const [file, axis, size, face] = KIT[name];
  let g; try { g = await loader.loadAsync(`./${KIT_DIR}/${file}.glb`); } catch { return null; }
  const root = g.scene; root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root), sz = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  const s = size / (axis === "y" ? sz.y : axis === "z" ? sz.z : sz.x);
  const norm = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(face))
    .multiply(new THREE.Matrix4().makeScale(s, s, s)).multiply(new THREE.Matrix4().makeTranslation(-ctr.x, -box.min.y, -ctr.z));
  const parts = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material.clone(); if (m.map) m.map = shrink(m.map, HUMANS.includes(name) ? 2048 : 1024); if (name === "bridge") { m.color.setRGB(1.5, 1.4, 1.25); m.side = THREE.FrontSide; }   // double-sided bridge material darkens the whole frame
    m.normalMap = null; m.metalnessMap = null; m.roughnessMap = null; m.metalness = 0; m.roughness = 0.9; m.envMapIntensity = 0;
    if (m.emissiveMap) m.emissiveMap = null; if (name === "willow") m.color.setRGB(1.0, 1.45, 0.62); if (name === "pine") m.color.setRGB(.86, .98, .84); silk(m, 1); if (HUMANS.includes(name)) walkPatch(m, o.geometry, KIT[name][2]); else if (name === "camel" || name === "donkey") legPatch(m, o.geometry, KIT[name][2], name === "donkey" ? -1 : 1);
    parts.push({ geo: o.geometry, mat: m, mw: o.matrixWorld.clone() });
  });
  let keel = 0;
  if (name === "boat") { const rc = new THREE.Raycaster(); let lo = 1e9;
    for (let k = -3; k <= 3; k++) { rc.set(new THREE.Vector3(ctr.x + k * sz.x * 0.07, box.min.y - 5, ctr.z), new THREE.Vector3(0, 1, 0)); const h = rc.intersectObject(root, true); if (h.length) lo = Math.min(lo, h[0].point.y); }
    keel = (lo - box.min.y) * s; }
  return { name, norm, parts, h: sz.y * s, w: sz.x * s, d: sz.z * s, keel };
}
const walkU = { time: { value: 0 } };
// camels / donkeys: in walk mode their legs run a real walking cycle (lateral sequence: hind-left, front-left, hind-right, front-right)
function legPatch(m, geo, worldLen, dir) {
  geo.computeBoundingBox(); const bb = geo.boundingBox, H = bb.max.y - bb.min.y, ext = bb.max.x - bb.min.x, cx = (bb.max.x + bb.min.x) / 2, cz = (bb.max.z + bb.min.z) / 2;
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh) => {
    prev(sh); sh.uniforms.uWT = walkU.time; sh.uniforms.uLH = { value: H }; sh.uniforms.uLY0 = { value: bb.min.y }; sh.uniforms.uLExt = { value: ext }; sh.uniforms.uLCx = { value: cx }; sh.uniforms.uLCz = { value: cz };
    sh.uniforms.uLDir = { value: dir }; sh.uniforms.uSG = { value: WALK ? 1 : 0 }; sh.uniforms.uLWL = { value: worldLen };
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uWT,uLH,uLY0,uLExt,uLCx,uLCz,uLDir,uSG,uLWL;\nattribute float aSpd;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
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
      }`);
  };
  m.customProgramCacheKey = () => "silklegs";
}

function walkPatch(m, geo, worldH) {
  geo.computeBoundingBox(); const bb = geo.boundingBox, H = bb.max.y - bb.min.y, cx = (bb.max.x + bb.min.x) / 2, Y0 = bb.min.y;
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh) => {
    prev(sh); sh.uniforms.uWT = walkU.time; sh.uniforms.uWH = { value: H }; sh.uniforms.uWY0 = { value: Y0 }; sh.uniforms.uWCx = { value: cx }; sh.uniforms.uSG = { value: WALK ? 1 : 0 }; sh.uniforms.uWHW = { value: worldH || 1.7 };
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uWT,uWH,uWY0,uWCx,uSG,uWHW;\nattribute float aSpd;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
      {
        float wph = float(gl_InstanceID) * 2.399;
        float rel = (position.y - uWY0) / uWH;
        float leg = 1.0 - smoothstep(0.05, 0.48, rel);
        float side = position.x >= uWCx ? 1.0 : -1.0;
        float cad = 8.5 * (0.78 + 0.44 * fract(float(gl_InstanceID) * 0.618));
        float amp = 0.17 * (0.75 + 0.5 * fract(float(gl_InstanceID) * 0.371));
        float bobF = 8.5; float bobA = 0.012;
        if (uSG > 0.5) {   // walk mode: a real foot cycle driven by the person's actual speed (planted stance foot, lifted swing foot, body bob in phase); standing people stand still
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
      }`);
  };
  m.customProgramCacheKey = () => "silkwalk";
}
const HUMANS = ["porter", "scholar", "elder", "woman", "child", "soldier", "merchant", "monk"];
const ASSETS = {}; window.__dims = () => Object.fromEntries(Object.entries(ASSETS).map(([k, a]) => [k, a && [a.w.toFixed(1), a.h.toFixed(1), a.d.toFixed(1)]]));
{ const names = Object.keys(KIT); let done = 0; const st = document.getElementById("stxt"); if (st) st.textContent = `载入画卷… 0 / ${names.length}`;
  await Promise.all(names.map(async (n) => { ASSETS[n] = await loadAsset(n); done++; if (st) st.textContent = `载入画卷… ${done} / ${names.length}`; })); }

/* instances: static ones are chunked by x so frustum culling works; dynamic ones update every frame */
const dyn = [];            // {asset, fn(t)->{x,y,z,ry,s}, objs:[{im,idx}]}
const staticBuf = {};      // name -> chunkKey -> [Matrix4]
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const place = (x, y, z, ry, s, rx = 0, rz = 0) => _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(s, s, s)).clone();
const HUMAN_W = { porter: 0.17, scholar: 0.14, elder: 0.12, woman: 0.15, child: 0.07, soldier: 0.10, merchant: 0.15, monk: 0.07 };
function pickHuman() { const names = Object.keys(HUMAN_W).filter((n) => ASSETS[n]); let tot = 0; for (const n of names) tot += HUMAN_W[n]; let r = rnd() * tot; for (const n of names) { r -= HUMAN_W[n]; if (r <= 0) return n; } return names[0] || "porter"; }
const STATICS = [];
function addStatic(name, x, z, ryDeg = 0, s = 1, y = null) {
  if (!ASSETS[name]) return;
  STATICS.push({ name, x, z, ry: ryDeg, s });
  const yy = (y ?? hAt(x, z)) - (name === "willow" || name === "pine" ? 0.42 * s : 0);
  ((staticBuf[name] ??= {})[Math.floor(x / 22)] ??= []).push(place(x, yy, z, THREE.MathUtils.degToRad(ryDeg), s));
}
function addDyn(name, fn) { if (ASSETS[name]) dyn.push({ name, fn, objs: [] }); }
const south = 180, north = 0;   // facing: +z is south (towards river from the north bank) — buildings on the north bank face +z

/* ===== layout: x runs +70 (country) -> -70 (city); river along z in [-6,6]; street on the north bank ===== */
// countryside (x 70..32)
for (let i = 0; i < 18; i++) { const nz = rnd() < .75; addStatic("pine", R(34, 76), nz ? -R(14, 40) : R(36, 52), R(0, 360), R(.8, 1.25)); }
for (let i = 0; i < 16; i++) addStatic("willow", R(30, 76), rnd() < .5 ? R(RIVER + .3, RIVER + .9) : -R(RIVER + 9, RIVER + 14), R(0, 360), R(.8, 1.2));
[[66, -23], [58, -28], [49, -24], [41, -29], []].forEach(([x, z]) => addStatic("house", x, z, R(-25, 25) + (z < 0 ? 0 : 180), R(.9, 1.15)));
// canal wharf (x 32..8): willows both banks, a few wharf houses
for (let i = 0; i < 8; i++) addStatic("willow", R(8, 34), RIVER + R(.3, .9), R(0, 360), R(.75, 1));
[[26, -17.5], [18, -18], [12, -19]].forEach(([x, z]) => addStatic("shophouse", x, z, 0, R(.95, 1.05)));
addStatic("pavilion", 30, -14, 0, 1);
// rainbow bridge at x=0: span runs along z across the river
if (!Q.has("nobridge")) addStatic("bridge", 0, 0, 0, 1, 0.0);
// north-bank street east of the bridge (x -8..-17)
for (const x of [-16.5]) addStatic("shophouse", x + R(-.4, .4), -18.6, 0, R(.97, 1.05));
for (let x = -7; x > -17; x -= 9.5) addStatic("house", x + R(-1, 1), -27, 0, R(.9, 1.1));
for (let i = 0; i < 5; i++) addStatic("willow", -R(5, 27), RIVER + R(.3, .9), R(0, 360), R(.7, .95));
// south bank
for (let i = 0; i < 6; i++) addStatic("pine", -R(6, 30), R(34, 48), R(0, 360), R(.8, 1.1));
// city wall blocks + gate tower (x -26.5)
addStatic("gate", -26.5, -21.5, 0, 1);
for (const x of [-37.2, -43.4, -49.6]) addStatic("wall", x, -23.5, 0, 1);
for (const x of [-15.5]) addStatic("wall", x, -28, 0, 1);
// 孙羊店 quarter + 彩楼欢门 + 赵太丞家 (x -48..-72)
addStatic("tavern", -50, -19.8, 0, 1.0);
addStatic("caililou", -50, -13.4, 0, 1.0);
addStatic("shophouse", -59, -17.8, 0, 1.05);
addStatic("shophouse", -67, -17.8, 0, 1.0);
addStatic("house", -74, -18, 0, 1.05);
addStatic("willow", -55, 6.8, 0, .8); addStatic("willow", -63, 6.9, 0, .85);
for (let x = -45; x > -78; x -= 8.5) addStatic("house", x + R(-1, 1), -29, 0, R(.9, 1.1));

// south bank foreground: sparse pines, a tow-path with walkers and pack donkeys
for (let i = 0; i < 6; i++) { let px = R(-44, 72); if (Math.abs(px) < 14) px += 28; addStatic("pine", px, R(13, 16), R(0, 360), R(.7, .95)); }
for (let i = 0; i < 6; i++) addStatic("willow", R(-40, 70), R(RIVER + .6, RIVER + 1.8), R(0, 360), R(.7, .95));
/* ===== animated: boats on the canal, caravan, porters, cart, crowds ===== */
const GAIT_K = WALK ? 6.45 : 5.2 / .3, BOB_K = WALK ? 0 : 1;   // walk mode: body cadence matches the legs (see walkPatch)
const bobY = (t, ph, a = .03) => Math.abs(Math.sin(t * 2.2 + ph)) * a * BOB_K;
// cargo boats: height from the MEASURED keel so the hull sits in the water (not hovering, not sunk)
const BOAT_DRAFT = 0.85;
const wrapB = (x) => ((((x + 75) % 150) + 150) % 150) - 75;
const boatY = (sc, bob) => WATER_Y - (ASSETS.boat ? ASSETS.boat.keel : 0.5) * sc - BOAT_DRAFT + bob;   // keel sits BOAT_DRAFT below the surface
// boats lie ALONG the river (ry=0: bow towards -x, stern oar towards +x). Two side lanes, one boat-length apart; east of the bridge they queue (stop at x>=9) so no 9 m mast ever cuts through the arch; only the hero boat (middle lane) goes under it
const QUEUE_X = 10.8, SLOT = 14;
const LANES = [{ z: -4.35, v: 0.50, east: [35, 55, 75, 95], west: [-16, -40, -64] }, { z: 4.35, v: 0.38, east: [46, 70, 94], west: [-28, -54] }];
for (const L of LANES) {
  L.east.forEach((x0, i) => addDyn("boat", (t) => ({ x: Math.max(x0 - L.v * t, QUEUE_X + SLOT * i), y: boatY(1, Math.sin(t * .9 + i + L.z) * .05), z: L.z + Math.sin(t * .31 + i) * .05, ry: Math.sin(t * .4 + i) * .02, s: 1 })));
  L.west.forEach((x0, i) => addDyn("boat", (t) => ({ x: x0 - L.v * t, y: boatY(1, Math.sin(t * .9 + i + L.z) * .05), z: L.z + Math.sin(t * .31 + i) * .05, ry: Math.sin(t * .4 + i) * .02, s: 1 })));
}
// the opposite vessel: comes up from downstream (ry=pi: bow towards +x) and stops bow-to-bow with the hero boat, 0.8 m apart, under the arch
addDyn("boat", (t) => { const k = THREE.MathUtils.smoothstep(t, 20, 46.5); const hx = heroStall(); const stop = hx - 10.5 - 0.8; return { x: -46 + (stop + 46) * k, y: boatY(1, Math.sin(t * 1.1 + 2) * .05), z: Math.sin(t * .5) * .04, ry: Math.PI, s: 1 }; });
addDyn("boat", (t) => { const k = THREE.MathUtils.smoothstep(t, 20, 49); return { x: 34 - (34 - heroStall()) * k, y: boatY(1.0, Math.sin(t * 1.3) * .06), z: 0.0 + Math.sin(t * .6) * .05, ry: (1 - k) * .03, s: 1.0 }; });
// ---- where can the hero boat stop? sample its real vertices and test them against the measured underside of the arch ----
const HERO_S = 1.0; let _stall = null;
function heroStall() {
  if (_stall !== null) return _stall;
  const A = ASSETS.boat, pts = [], v = new THREE.Vector3();
  for (const part of A.parts) { const pos = part.geo.attributes.position, m = new THREE.Matrix4().multiplyMatrices(A.norm, part.mw); for (let i = 0; i < pos.count; i += 5) pts.push(v.fromBufferAttribute(pos, i).applyMatrix4(m).clone()); }
  const rc = new THREE.Raycaster(), XS = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5], ZS = []; for (let z = -11; z <= 11; z += 0.25) ZS.push(z);
  const under = XS.map((x) => ZS.map((z) => { rc.set(new THREE.Vector3(x, -3, z), new THREE.Vector3(0, 1, 0)); const h = rc.intersectObjects(bridgeMeshes, false); return h.length ? h[0].point.y : Infinity; }));
  const y0 = WATER_Y - A.keel * HERO_S - BOAT_DRAFT;
  const hits = (xc) => { for (const q of pts) { const wx = xc + q.x * HERO_S, wy = y0 + q.y * HERO_S, wz = q.z * HERO_S; if (Math.abs(wx) > 2.7 || Math.abs(wz) > 11) continue; const xi = Math.min(5, Math.max(0, Math.round((wx + 2.5)))), zi = Math.min(ZS.length - 1, Math.max(0, Math.round((wz + 11) / 0.25))); if (wy > under[xi][zi] - 0.05) return true; } return false; };
  let xc = 16; while (xc > -2 && !hits(xc)) xc -= 0.1;
  _stall = xc + 0.6;   // stop 0.6 m before the first contact
  return _stall;
}
window.__heroStall = () => heroStall();
// ---- walkable surface: ground, or the bridge deck where there is one (table of ray-cast deck heights, built once) ----
let _deck = null; const DX0 = -2.6, DDX = 0.4, NDX = 14, DZ0 = -11.4, DDZ = 0.25, NDZ = 92;
function deckTable() {
  if (_deck) return _deck; _deck = new Float32Array(NDX * NDZ).fill(-1e9); const rc = new THREE.Raycaster(), o = new THREE.Vector3(), d = new THREE.Vector3(0, -1, 0);
  for (let i = 0; i < NDX; i++) for (let j = 0; j < NDZ; j++) { rc.set(o.set(DX0 + i * DDX, 60, DZ0 + j * DDZ), d); const h = rc.intersectObjects(bridgeMeshes, false); if (h.length) _deck[i * NDZ + j] = h[0].point.y; }
  return _deck;
}
const surf = (x, z) => { const g = hAt(x, z); if (Math.abs(x) > 2.7 || z < DZ0 || z > DZ0 + DDZ * (NDZ - 1)) return g; const T = deckTable(), i = Math.min(NDX - 1, Math.max(0, Math.round((x - DX0) / DDX))), j = Math.min(NDZ - 1, Math.max(0, Math.round((z - DZ0) / DDZ))); return Math.max(g, T[i * NDZ + j]); };
window.__surf = surf;
// walkers go round the bridge abutment (it fills x in +-2.7, z down to -9.5) instead of through it
const detour = (x, z, w) => z - w * (1 - THREE.MathUtils.smoothstep(Math.abs(x), 3.6, 9.0));
const detourS = (x, z, w) => z + w * (1 - THREE.MathUtils.smoothstep(Math.abs(x), 3.6, 9.0));
const wrap = (x, lo, span) => ((((x - lo) % span) + span) % span) + lo;
for (let i = 0; i < 5; i++) addDyn("camel", (t) => { const u = (((t * 0.8 + i * 4.4) % 44) + 44) % 44; const x = -28 + u, z = detour(x, -13.6, 3.6); return { x, y: hAt(x, z) + .02 + bobY(t, i, .04), z, ry: 0, s: 1 }; });
addDyn("cart", (t) => ({ x: -56, y: hAt(-56, -12.4), z: -12.4, ry: Math.PI / 2 + .1, s: 1 }));
// ---- people: lanes by direction, one speed per lane, even spacing => nobody overtakes or passes through anybody ----
const NLANES = [{ z: -9.0, v: -0.45, n: 30 }, { z: -10.1, v: -0.60, n: 30 }, { z: -11.2, v: 0.50, n: 30 }];
for (const L of NLANES) for (let i = 0; i < L.n; i++) {
  const x0 = -75 + i * (150 / L.n), ph = R(0, 6.28), nm = pickHuman();
  addDyn(nm, (t) => { const x = wrap(x0 + L.v * t, -75, 150), z = detour(x, L.z + Math.sin(t * .3 + ph) * .03, 3.6) - 3.4 * (1 - THREE.MathUtils.smoothstep(Math.abs(x + 38.5), 2.6, 7.4)), gait = Math.sin(t * GAIT_K * Math.abs(L.v) + ph);
    return { x, y: hAt(x, z) + Math.abs(gait) * .06 * BOB_K, z, ry: (L.v < 0 ? -Math.PI / 2 : Math.PI / 2) + gait * .06, s: 1, rz: gait * .05 }; });
}
// south-bank tow-path: walkers (z 8.4) and pack donkeys (z 9.5), both westbound, spaced evenly
for (let i = 0; i < 14; i++) { const x0 = -60 + i * (130 / 14), ph = R(0, 6.28), nm = pickHuman();
  addDyn(nm, (t) => { const x = wrap(x0 - 0.35 * t, -60, 130), zz = detourS(x, 9.4, 4.0); return { x, y: hAt(x, zz) + bobY(t, ph, .05), z: zz, ry: -Math.PI / 2, s: 1 }; }); }
for (let i = 0; i < 4; i++) addDyn("donkey", (t) => { const x = wrap(-60 + i * 32.5 - 0.3 * t, -60, 130), zz = detourS(x, 11.6, 4.0); return { x, y: hAt(x, zz) + bobY(t, i, .04), z: zz, ry: 0, s: 1 }; });
// gatherings: placed off the lanes (river side / shop side), with rejection sampling so nobody stands inside anybody
const ring = (cx, cz, n, r) => {
  addDyn("scholar", (t) => ({ x: cx, y: hAt(cx, cz) + 0.62 + Math.abs(Math.sin(t * 2.2)) * .03, z: cz, ry: Math.PI + Math.sin(t * .8) * 1.3, s: 1.04, rz: Math.sin(t * 2.6) * .1 }));
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.3, jr = r + (i % 2 ? 0.25 : -0.1), fx = cx + Math.cos(a) * jr, fz = cz + Math.sin(a) * jr, ph = R(0, 6.28), nm = pickHuman(), yaw = Math.atan2(cx - fx, cz - fz);
    addDyn(nm, (t) => ({ x: fx, y: hAt(fx, fz) + bobY(t, ph, .03), z: fz, ry: yaw + Math.sin(t * .6 + ph) * .12, s: 1 })); }
};
const crowd = (cx, cz, n, r, teller = false) => { const pts = teller ? [[cx, cz]] : [];
  if (teller) addDyn("scholar", (t) => ({ x: cx, y: hAt(cx, cz) + 0.62 + Math.abs(Math.sin(t * 2.2)) * .03, z: cz, ry: Math.PI + Math.sin(t * .8) * 1.3, s: 1.04, rz: Math.sin(t * 2.6) * .1 }));
  // (walk mode: nobody stands on the waterline — see the hAt test below)
  for (let k = 0; k < 400 && pts.length < n; k++) { const a = R(0, 6.28), d = R(0, r), fx = cx + Math.cos(a) * d, fz = cz + Math.sin(a) * d; if (pts.every(([x, z]) => Math.hypot(x - fx, z - fz) > 0.85) && (!WALK || hAt(fx, fz) > WATER_Y + 0.4)) pts.push([fx, fz]); }
  for (const [fx, fz] of (teller ? pts.slice(1) : pts)) { const ph = R(0, 6.28), nm = pickHuman(), yaw = Math.atan2(cx - fx, cz - fz); addDyn(nm, (t) => ({ x: fx, y: hAt(fx, fz) + bobY(t, ph, .04), z: fz, ry: yaw + Math.sin(t * .7 + ph) * .1, s: 1 })); } };
const CZ_RIVER = WALK ? -7.6 : -7.0;   // walk mode: keep the two river-side crowds between the waterline and the street lanes
crowd(-50, CZ_RIVER, 8, 0.85); crowd(-44, CZ_RIVER, 7, 0.85); ring(-38.5, -9.0, 11, 1.9); crowd(-59, -12.9, 7, 1.0);
// people on the bridge deck: height ray-cast from the real bridge mesh
const bridgeMeshes = [], _brc = new THREE.Raycaster(), _bo = new THREE.Vector3(), _bd = new THREE.Vector3(0, -1, 0);
const deckY = (x, z) => { _brc.set(_bo.set(x, 60, z), _bd); const h = _brc.intersectObjects(bridgeMeshes, false); return h.length ? h[0].point.y : null; };
// people actually crossing the bridge: north foot <-> south foot, one lane per direction, evenly spaced
// walk mode: these walkers shrink/sink into the deck at the bridge ends (fine from the film camera, not up close), so they are omitted; the rail crowd below stays
for (const C of [{ x: WALK ? -0.8 : -1.2, v: 0.55, n: 5 }, { x: WALK ? 0.8 : 1.2, v: -0.5, n: 5 }]) for (let i = 0; i < C.n; i++) { const span = 16.4, z0 = -8.2 + i * (span / C.n), ph = R(0, 6.28), nm = pickHuman();
  if (!WALK) addDyn(nm, (t) => { const u = ((((z0 + 8.2 + C.v * t) % span) + span) % span), z = -8.2 + u, gait = Math.sin(t * GAIT_K * Math.abs(C.v) + ph), sc = THREE.MathUtils.smoothstep(u, 0, 1.2) * (1 - THREE.MathUtils.smoothstep(u, span - 1.2, span));
    return { x: C.x, y: surf(C.x, z) + Math.abs(gait) * .05 * BOB_K - (1 - sc) * 3, z, ry: C.v > 0 ? 0 : Math.PI, s: Math.max(0.01, sc), rz: gait * .04 }; }); }
for (let i = 0; i < 16; i++) { const side = i % 2 ? 1 : -1, ph = R(0, 6.28), xx = side * (WALK ? 1.7 : 1.45), zr = R(-4.2, 4.2), zz = WALK ? -6.9 + Math.floor(i / 2) * 1.95 : zr, nm = pickHuman(); let by;   // walk mode: evenly spaced along the rails, clear of the walking lanes
  addDyn(nm, (t) => { if (by === undefined) by = deckY(xx, zz); const lean = Math.sin(t * 1.3 + ph) * .04; return { x: xx, y: (by ?? -80) + bobY(t, ph, .02), z: zz, ry: side * Math.PI / 2, s: 1, rz: lean }; }); }
for (let i = 0; i < 6; i++) { const ph = R(0, 6.28), xx = R(-.9, .9), zz = R(-7.4, 7.4), nm = pickHuman(); let by;
  if (!WALK) addDyn(nm, (t) => { if (by === undefined) by = deckY(xx, zz); return { x: xx, y: (by ?? -80) + bobY(t, ph, .03), z: zz, ry: Math.PI / 2 * (i % 2 ? 1 : -1), s: 1 }; }); }   // walk mode: nobody stands in the walking lanes

/* ---- shop signs with real glyphs (the generated models carry blank boards) ---- */
function makeSign(text, w, h, vertical) {
  const c = document.createElement("canvas"); c.width = vertical ? 256 : 1024; c.height = vertical ? 1024 : 256; const g = c.getContext("2d");
  g.fillStyle = "#c9b47d"; g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(90,60,30,${Math.random() * .08})`; g.fillRect(Math.random() * c.width, Math.random() * c.height, 2 + Math.random() * 14, 1); }
  g.strokeStyle = "#5a2a18"; g.lineWidth = 14; g.strokeRect(7, 7, c.width - 14, c.height - 14);
  g.fillStyle = "#2a1408"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = (vertical ? 190 : 200) + 'px "Kaiti SC","STKaiti","KaiTi","Songti SC",serif';
  const ch = [...text];
  if (vertical) ch.forEach((t, i) => g.fillText(t, c.width / 2, (i + .5) * (c.height / ch.length))); else ch.forEach((t, i) => g.fillText(t, (i + .5) * (c.width / ch.length), c.height / 2 + 6));
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 1, side: THREE.DoubleSide })); silk(m.material, 3); m.castShadow = false; return m;
}
{ const st = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.55, 1.4), new THREE.MeshStandardMaterial({ color: 0x8a6a42, roughness: 1 })); silk(st.material, 3); st.position.set(-38.5, hAt(-38.5, -9.0) + 0.275, -9.0); st.castShadow = true; st.receiveShadow = true; scene.add(st);
  const fl = makeSign("说书", 1.0, 2.4, true); fl.rotation.y = Math.PI / 2; fl.position.set(-36.4, hAt(-38.5, -9.0) + 3.9, -9.0); scene.add(fl);
  const fp = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 4.6, 6), new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 1 })); silk(fp.material, 3); fp.position.set(-36.4, hAt(-38.5, -9.0) + 2.3, -9.0); scene.add(fp); }
{ const a = makeSign("孙羊正店", 1.15, 4.4, true); a.position.set(-54.4, 4.6, -12.1); scene.add(a);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 7, 6), new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 1 })); pole.position.set(-54.4, 3.5, -12.1); silk(pole.material, 3); scene.add(pole);
  const b = makeSign("赵太丞家", 3.6, 0.95, false); b.position.set(-59, 4.9, -13.95); scene.add(b); }
/* ---- build InstancedMeshes ---- */
for (const [name, chunks] of Object.entries(staticBuf)) {
  const A = ASSETS[name];
  for (const mats of Object.values(chunks)) for (const part of A.parts) {
    const im = new THREE.InstancedMesh(part.geo, part.mat, mats.length); im.castShadow = true; im.receiveShadow = true; if (name === "bridge") bridgeMeshes.push(im);
    mats.forEach((pm, i) => im.setMatrixAt(i, new THREE.Matrix4().multiplyMatrices(pm, new THREE.Matrix4().multiplyMatrices(A.norm, part.mw))));
    im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); scene.add(im);
  }
}
const byName = {}; dyn.forEach((d) => (byName[d.name] ??= []).push(d));
for (const [name, list] of Object.entries(byName)) {
  const A = ASSETS[name];
  if (HUMANS.includes(name) || name === "camel" || name === "donkey") { const spd = new Float32Array(list.length); list.forEach((d, i) => { let v = 0; for (const t0 of [30, 31.3, 47.9]) { const a = d.fn(t0), b = d.fn(t0 + 0.1); const w = Math.hypot(b.x - a.x, b.z - a.z) / 0.1; if (w < 2) { v = w; break; } } spd[i] = v < 0.05 ? 0 : v; });
    A.parts.forEach((part) => part.geo.setAttribute("aSpd", new THREE.InstancedBufferAttribute(spd, 1))); }
  A.parts.forEach((part) => { const im = new THREE.InstancedMesh(part.geo, part.mat, list.length); im.castShadow = true; im.receiveShadow = false; im.frustumCulled = false; im.userData.mw = part.mw; scene.add(im); list.forEach((d, i) => d.objs.push([im, i])); });
}
const tmp = new THREE.Matrix4();
const camNow = new THREE.Vector3();
function updateDyn(t) {
  for (const d of dyn) { const A = ASSETS[d.name], r = d.fn(t); if (d.name === "monk") r.y -= 0.05;
    if (WALK) {   // personal space: people sidestep a little (never shoved across the street, into the river or through each other)
      if (!/boat/.test(d.name)) { const R1 = /camel|donkey|cart/.test(d.name) ? 1.3 : 0.85, dx = r.x - camNow.x, dz = r.z - camNow.z, dd = Math.hypot(dx, dz);
        if (dd < R1 && Math.abs(r.y - camNow.y) < 3) { const k = (R1 - dd) / Math.max(dd, 1e-3), nx = r.x + dx * k, nz = r.z + dz * k, g0 = hAt(r.x, r.z);
          if (Math.abs(r.y - g0) < 0.5 && hAt(nx, nz) > WATER_Y + 0.4) { r.y += hAt(nx, nz) - g0; r.x = nx; r.z = nz; } } }
    } else { const dx = r.x - camNow.x, dz = r.z - camNow.z, dd = Math.hypot(dx, dz), R0 = 2.4; if (dd < R0 && Math.abs(r.y - camNow.y) < 6) { const k = dd < 1e-3 ? 1 : (R0 - dd) / dd; r.x += (dd < 1e-3 ? 1 : dx) * k; r.z += (dd < 1e-3 ? 0 : dz) * k; } } const pm = place(r.x, r.y, r.z, r.ry, r.s, 0, r.rz || 0);
    for (const [im, i] of d.objs) { tmp.multiplyMatrices(pm, new THREE.Matrix4().multiplyMatrices(A.norm, im.userData.mw)); im.setMatrixAt(i, tmp); } }
  for (const l of Object.values(byName)) l[0].objs.forEach(([im]) => (im.instanceMatrix.needsUpdate = true));
}

/* ---------- 炊烟 / smoke plumes ---------- */
const smokeTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"); const r = g.createRadialGradient(32, 32, 2, 32, 32, 30); r.addColorStop(0, "rgba(235,228,210,.9)"); r.addColorStop(1, "rgba(235,228,210,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const SMOKE = [[-16.5, -17, 8.4], [-50, -20, 11.5], [-59, -18, 8.2], [-67, -18, 8.2], [26, -17.5, 8.2], [18, -18, 8.2], [12, -19, 8.2], [50, -17, 7], [41, -23, 7], [58, -22, 7], [-22, -24, 7.2], [-74, -13, 7.2]];
const SN = 16, smokeAll = [];
for (const [sx, sz, sy] of SMOKE) {
  const geo = new THREE.BufferGeometry(); const pos = new Float32Array(SN * 3); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ map: smokeTex, size: 3.2, transparent: true, opacity: .38, depthWrite: false, color: 0xd8d0bd, sizeAttenuation: true });
  const pts = new THREE.Points(geo, m); pts.frustumCulled = false; scene.add(pts); smokeAll.push({ pts, pos, sx, sz, sy, ph: R(0, 10) });
}
function updateSmoke(t) { for (const o of smokeAll) { for (let i = 0; i < SN; i++) { const a = ((t * .22 + i / SN + o.ph) % 1); o.pos[i * 3] = o.sx + 1.2 + a * 5.5 + Math.sin(a * 6 + i) * .5; o.pos[i * 3 + 1] = o.sy + a * 9; o.pos[i * 3 + 2] = o.sz + Math.cos(a * 5 + i) * .5; } o.pts.geometry.attributes.position.needsUpdate = true; } }

/* ---------- catkin / mist particles ---------- */
const NP = 700, pp = new Float32Array(NP * 3), pv = [];
for (let i = 0; i < NP; i++) { pp[i * 3] = R(-70, 75); pp[i * 3 + 1] = R(.5, 10); pp[i * 3 + 2] = R(-26, 26); pv.push([R(-.3, .1), R(-.08, .02), R(-.1, .1)]); }
const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(pp, 3));
const parts = new THREE.Points(pg, new THREE.PointsMaterial({ map: smokeTex, color: 0xfff6e0, size: 0.16, transparent: true, opacity: 0.55, depthWrite: false, sizeAttenuation: true })); parts.frustumCulled = false; scene.add(parts);


/* ---------- 水墨后期：深度/明度描边 + 绢本纸纹 + 淡设色 ---------- */
const _db = new THREE.Vector2(); renderer.getDrawingBufferSize(_db);
const rt = new THREE.WebGLRenderTarget(_db.x, _db.y, { samples: 4, depthTexture: new THREE.DepthTexture(_db.x, _db.y) });
const postU = { tC: { value: rt.texture }, tD: { value: rt.depthTexture }, res: { value: new THREE.Vector2(_db.x, _db.y) }, near: { value: camera.near }, far: { value: camera.far }, time: { value: 0 }, ink: { value: 1 } };
const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: postU, depthTest: false, depthWrite: false,
  vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }",
  fragmentShader: `uniform sampler2D tC,tD; uniform vec2 res; uniform float near,far,time,ink; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
    float lin(float d){ float z=d*2.-1.; return (2.*near*far)/(far+near-z*(far-near)); }
    float L(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
    void main(){
      vec2 px=1./res; vec2 w=(vec2(n(vUv*res*.045),n(vUv*res*.045+9.))-.5)*px*3.2;   // hand-drawn wobble
      vec2 uv=vUv+w; vec3 c0=texture2D(tC,vUv).rgb; vec3 cb=(texture2D(tC,vUv+vec2(px.x*2.,0.)).rgb+texture2D(tC,vUv-vec2(px.x*2.,0.)).rgb+texture2D(tC,vUv+vec2(0.,px.y*2.)).rgb+texture2D(tC,vUv-vec2(0.,px.y*2.)).rgb)*.25; vec3 cw=(texture2D(tC,vUv+vec2(px.x*5.,px.y*3.)).rgb+texture2D(tC,vUv-vec2(px.x*5.,px.y*3.)).rgb+texture2D(tC,vUv+vec2(-px.x*3.,px.y*5.)).rgb+texture2D(tC,vUv+vec2(px.x*3.,-px.y*5.)).rgb)*.25; float nearF=smoothstep(3.,26.,lin(texture2D(tD,vUv).r)); vec3 c=mix(c0,mix(mix(c0,cb,.6),cw,.45),mix(.10,1.,nearF));
      float d0=lin(texture2D(tD,uv).r);
      float dl=lin(texture2D(tD,uv-vec2(px.x*1.3,0.)).r), dr=lin(texture2D(tD,uv+vec2(px.x*1.3,0.)).r), du=lin(texture2D(tD,uv+vec2(0.,px.y*1.3)).r), dd=lin(texture2D(tD,uv-vec2(0.,px.y*1.3)).r);
      float e=(abs(dl-d0)+abs(dr-d0)+abs(du-d0)+abs(dd-d0))/max(d0,2.);
      float edgeD=smoothstep(.035,.16,e);
      float l0=L(texture2D(tC,uv).rgb), ll=L(texture2D(tC,uv-vec2(px.x,0.)).rgb), lr=L(texture2D(tC,uv+vec2(px.x,0.)).rgb), lu=L(texture2D(tC,uv+vec2(0.,px.y)).rgb), ld=L(texture2D(tC,uv-vec2(0.,px.y)).rgb);
      float edgeL=smoothstep(.07,.26,abs(ll-l0)+abs(lr-l0)+abs(lu-l0)+abs(ld-l0))*.55;
      float broken=smoothstep(.28,.62,n(vUv*res*.022+3.)*.6+n(vUv*res*.09)*.4);
      float edge=clamp(edgeD*.85+edgeL*.7,0.,1.)*ink*(1.-smoothstep(30.,85.,d0))*mix(.35,1.,broken);
      c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2));   // filmic + sRGB
      float l=L(c); c=mix(vec3(l),c,.44); float stroke=n(vec2(vUv.x*res.x*.018,vUv.y*res.y*.30))*.6+n(vUv*res*.05)*.4; c*=.93+.14*stroke; c*=vec3(1.03,1.012,.94); c=c*.80+vec3(.15,.14,.12); vec3 paper=vec3(.94,.915,.84); c=mix(c,paper,smoothstep(30.,110.,d0)*.4);
      
      float fib=n(vec2(vUv.x*res.x*.012,vUv.y*res.y*.5))*.5+n(vUv*res*.7)*.5;          // silk fibres + grain
      c*=.93+.10*fib;
      c=mix(c,vec3(.24,.20,.16),edge*.70);
      vec2 q=vUv-.5; c*=1.-dot(q,q)*.55;
      gl_FragColor=vec4(c,1.);
    }` })));
function resizePost() { renderer.getDrawingBufferSize(_db); rt.setSize(_db.x, _db.y); postU.res.value.set(_db.x, _db.y); }

/* ---------- camera path ---------- */
// [t, camX, camY, camZ, lookX, lookY, lookZ]
const KEYS = [
  // 0-9s: whole-river aerial, then a descent to eye level at the countryside road
  [0,    -2, 50, 125,  -2, 2, -8],
  [4.5,   0, 42, 108,   0, 2, -8],
  [6.3,  44, 26, 36,   50, 3.0, -9.0],
  [8,    66, 4.4, -9.2,  54, 2.8, -9.0],
  [10.5, 61, 2.4, -9.2,  50, 2.6, -8.0],
  // 9-44s: walking west along the north-bank road at eye height, looking across the canal
  [14,   56, 2.0, -9.2,  46, 2.6, -6],
  [19,   47, 2.8, -9.2,  29, 3.0, -4],
  [27,   34, 2.8, -9.2,  14, 3.2, -3],
  [31,   26, 14, -14,   6, 2.0, -2],
  [34,   22, 8, -11,    4, 3.2, -2],
  [36,   19, 2.8, -9.2,  3, 4.5, -2],
  [43,   13.0, 5.2, -9.2,  2.0, 3.0, 0],
  [46,   10.6, 5.4, -8.8,  0.8, 2.8, 0],
  [49.3, 9.6,  4.8, -8.8,  0.4, 2.6, 0],
  [51.5, 8.0, 2.4, -12.2, -4, 3.5, -11],
  [54,   2.0, 2.3, -13.0, -12, 3.4, -11.5],
  [56,  -4.0, 2.1, -12.2, -13, 2.8, -11],
  [58.5, -9, 12, -2,    -22, 3, -12],
  [61.5, -17, 30, 32,   -30, 2, -12],
  [64.5, -14, 12, 0,    -24, 3, -12],
  [66.2, -11.5, 2.6, -7.8, -23, 6.0, -16],
  [68.5, -11.5, 2.4, -7.6, -25, 9.0, -19],
  [72.8, -13, 2.0, -7.4, -26.5, 11, -19.5],
  // 74-82s: 孙羊店 + 彩楼欢门, then 赵太丞家医铺 — seen from the river edge, diagonally
  [73.6, -28, 2.6, -12.0,  -38.5, 1.7, -9.0],
  [75.0, -32.5, 3.8, -13.0,  -38.5, 1.0, -9.0],
  [76.4, -35.5, 3.4, -12.8,  -39.5, 1.0, -9.0],
  [77.6, -41, 2.2, -10.8,  -50, 4.5, -16.5],
  [78.4, -46, 2.2, -6.9,  -58.5, 4.8, -17.8],
  [81.5, -52, 2.4, -6.9,  -66, 4.8, -17.8],
  [83.2, -55, 5.5, -2.0,  -66, 5.0, -14.0],
  // 82-90s: rise and pull back over the whole river
  [86.4, -42, 34, 52,  -22, 0, -8],
  [90,   -22, 85, 90,  -22, 0, -8],
];
function camAt(t) {
  t = Math.max(0, Math.min(TOTAL, t)); let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++;
  const a = KEYS[i], b = KEYS[i + 1], p0 = KEYS[Math.max(0, i - 1)], p3 = KEYS[Math.min(KEYS.length - 1, i + 2)];
  const u = (t - a[0]) / (b[0] - a[0]), dt = b[0] - a[0]; const out = [];
  for (let k = 1; k <= 6; k++) {
    const m1 = (b[k] - p0[k]) / Math.max(1e-3, b[0] - p0[0]) * dt * (i ? 1 : 0), m2 = (p3[k] - a[k]) / Math.max(1e-3, p3[0] - a[0]) * dt * (i < KEYS.length - 2 ? 1 : 0);
    const u2 = u * u, u3 = u2 * u; out.push((2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * b[k] + (u3 - u2) * m2);
  } return out;
}
window.__cam = (v) => camAt(v);

/* ---------- captions (shared story with the painted version) ---------- */
const CAPS = [
  { a: 0.05, b: 5.6, title: "清明上河图", sub: "北宋 · 张择端 · 汴京三维" },
  { a: 18.5, b: 25.5, chap: "郊野", line: "汴京城外，清明时节。<br>柳未青，雾未散，<br>扫墓的人已在路上。" },
  { a: 27, b: 36.5, chap: "汴河", line: "漕运咽喉。<br>南北货物，皆由此入京。" },
  { a: 45.0, b: 49, chap: "虹桥", line: "无柱木拱，横跨汴河。<br>船桅未落，桥上众人屏息。" },
  { a: 49.4, b: 56.4, bl: true, chap: "", line: "一船将撞未撞，<br>呼喊声里，太平与险，只隔一桅。" },
  { a: 66.2, b: 69.8, chap: "入城", line: "驼队出城，城防松弛，<br>兵卒饮酒——繁华之下，已有隐忧。" },
  { a: 70.3, b: 72.8, chap: "城楼", line: "城楼巍然，<br>台阶之下，驼铃与行人络绎。" },
  { a: 74.6, b: 77.2, chap: "街市", line: "孙羊店前，彩楼欢门，<br>买卖、吆喝、闲谈，各有营生。" },
  { a: 78.4, b: 81, chap: "医铺", line: "「赵太丞家」招牌之下，<br>问诊抓药，生老病死也在画里。" },
  { a: 82.8, b: 86.2, line: "一卷长图，一座城的一天。" },
  { a: 86.4, b: 90.5, seal: "汴京 · 清明", credit: "原画：北宋 张择端《清明上河图》（北京故宫博物院藏，公有领域）<br>以 Lux3D 文生 3D · Three.js 重建汴京" },
];
const el = (id) => document.getElementById(id);
function setCap(id, html, on) { const e = el(id); if (on && html != null && e.innerHTML !== html) e.innerHTML = html; e.classList.toggle("on", !!on); }
function captions(t) {
  const c = CAPS.find((x) => t >= x.a && t < x.b) || {};
  setCap("title", c.title, !!c.title); setCap("sub", c.sub, !!c.sub);
  setCap("chap", c.chap, !!c.chap); setCap("line", c.line, !!c.line); el("line").classList.toggle("bl", !!c.bl);
  setCap("seal", c.seal, !!c.seal); setCap("credit", c.credit, !!c.credit);
  if (DET) {   // frame-exact mode: fades are driven by video time (CSS transitions run on wall-clock time and would drift)
    document.body.classList.add("det");
    const al = c.a === undefined ? 0 : Math.max(0, Math.min(1, Math.min((t - c.a) / 1.0, (c.b - t) / 1.0)));
    for (const id of ["title", "sub", "chap", "line", "seal", "credit"]) { const on = !!({ title: c.title, sub: c.sub, chap: c.chap, line: c.line, seal: c.seal, credit: c.credit })[id]; el(id).style.opacity = on ? al : 0; }
  }
}


/* ---------- ?walk=1 : free first-person walk ---------- */
const wk = { x: 0, z: 0, yaw: 0, pit: 0, eye: 2, base: 0, keys: new Set(), locked: false, boxes: null, on: false };
window.__wk = wk; window.__dynList = () => dyn; window.__statics = () => STATICS; window.__assets = () => ASSETS; window.__deckY = (x, z) => deckY(x, z); window.__hAt = hAt;
const WR = 0.35, WEYE = 1.65;
function walkBoxes() {
  if (wk.boxes) return wk.boxes;
  wk.boxes = [];
  for (const q of STATICS) { const A = ASSETS[q.name]; if (!A || q.name === "bridge") continue;   // the bridge is walkable: its height comes from surf()
    if (q.name === "willow" || q.name === "pine") { wk.boxes.push({ x: q.x, z: q.z, hw: .45, hd: .45, c: 1, si: 0 }); continue; }
    wk.boxes.push({ x: q.x, z: q.z, hw: A.w * q.s / 2 - .1, hd: A.d * q.s / 2 - .1, c: Math.cos(-q.ry * Math.PI / 180), si: Math.sin(-q.ry * Math.PI / 180) }); }
  return wk.boxes;
}
function walkBlocked(x, z) {
  if (Math.abs(x) > 74 || Math.abs(z) > 46) return true;
  const g = hAt(x, z), s = surf(x, z);
  if (g < WATER_Y + 0.25 && s - g < 0.3) return true;          // open river (the bridge deck is fine)
  if (s - wk.base > 0.6) return true;                           // too steep to climb (abutment walls, etc.)
  for (const b of walkBoxes()) { const dx = x - b.x, dz = z - b.z, lx = dx * b.c - dz * b.si, lz = dx * b.si + dz * b.c;
    if (Math.abs(lx) < b.hw + WR && Math.abs(lz) < b.hd + WR) return true; }
  // moving things (boats, people, animals, carts): block only if the step brings us closer / inside, so a crowd drifting into us never traps us
  for (const d of dyn) { const r = d.fn(wk.t), n = d.name;
    if (n === "boat") { const hw = 10.5 * r.s / 2 + WR, hd = 3.9 * r.s / 2 + WR;
      if (Math.abs(x - r.x) < hw && Math.abs(z - r.z) < hd && !(Math.abs(wk.x - r.x) < hw && Math.abs(wk.z - r.z) < hd)) return true; continue; }
    const R = /camel|donkey|cart/.test(n) ? 0.9 : 0.3, dn = Math.hypot(x - r.x, z - r.z);
    if (dn < R && dn < Math.hypot(wk.x - r.x, wk.z - r.z)) return true; }
  return false;
}
function walkStep(dt) {
  let f = 0, r = 0; const K = wk.keys;
  if (K.has("w") || K.has("arrowup")) f += 1; if (K.has("s") || K.has("arrowdown")) f -= 1;
  if (K.has("d") || K.has("arrowright")) r += 1; if (K.has("a") || K.has("arrowleft")) r -= 1;
  if (f || r) {
    const sp = (K.has("shift") ? 5.5 : 2.6) * dt / Math.hypot(f, r), sy = Math.sin(wk.yaw), cy = Math.cos(wk.yaw);
    const dx = (sy * f - cy * r) * sp, dz = (cy * f + sy * r) * sp;
    if (!walkBlocked(wk.x + dx, wk.z + dz)) { wk.x += dx; wk.z += dz; }
    else if (!walkBlocked(wk.x + dx, wk.z)) wk.x += dx;
    else if (!walkBlocked(wk.x, wk.z + dz)) wk.z += dz;
    else for (const a of [.6, -.6, 1.1, -1.1]) { const c = Math.cos(a), sn = Math.sin(a), ex = (dx * c - dz * sn) * .7, ez = (dx * sn + dz * c) * .7;   // edge round an obstacle / person
      if (!walkBlocked(wk.x + ex, wk.z + ez)) { wk.x += ex; wk.z += ez; break; } }
    wk.base = surf(wk.x, wk.z);
  }
  const bob = (f || r) ? Math.sin(performance.now() / 1000 * (K.has("shift") ? 11 : 7)) * .035 : 0;
  wk.eye += (wk.base + WEYE + bob - wk.eye) * Math.min(1, dt * 12);
}
function walkReset() {
  const k = camAt(73.6); wk.x = k[0]; wk.z = k[2]; wk.base = surf(wk.x, wk.z); wk.eye = wk.base + WEYE;
  wk.yaw = Math.atan2(k[3] - k[0], k[5] - k[2]); wk.pit = -0.04;
}
if (WALK) {
  const hud = document.createElement("div");
  hud.style.cssText = "position:fixed;left:2vw;bottom:2.4vh;z-index:20;color:#f4ecd6;font:14px/1.9 'Songti SC',serif;letter-spacing:.12em;text-shadow:0 1px 4px #000a;background:#0006;padding:10px 16px;border-radius:6px;pointer-events:none;display:none";
  hud.innerHTML = "WASD / 方向键 行走 · 鼠标环顾 · Shift 疾行<br>R 回到起点 · Esc 释放鼠标" + (location.pathname.startsWith("/aholo/") ? "<br><a href=\"/aholo/\" style=\"color:#d89a63;pointer-events:auto\">← 返回展示页</a>" : "");
  document.body.appendChild(hud); wk.hud = hud;
  addEventListener("keydown", (e) => { const k = e.key.toLowerCase(); if (k === "r") walkReset(); wk.keys.add(k); if (k.startsWith("arrow") || k === " ") e.preventDefault(); });
  addEventListener("keyup", (e) => wk.keys.delete(e.key.toLowerCase()));
  addEventListener("blur", () => wk.keys.clear());
  document.addEventListener("pointerlockchange", () => { wk.locked = document.pointerLockElement === cv; });
  addEventListener("mousemove", (e) => { if (wk.on && (wk.locked || drag.on)) { wk.yaw -= e.movementX * .0024; wk.pit = THREE.MathUtils.clamp(wk.pit - e.movementY * .0024, -1.2, 1.2); } });
  cv.addEventListener("click", () => { if (wk.on && !wk.locked) { try { const pr = cv.requestPointerLock(); if (pr && pr.catch) pr.catch(() => {}); } catch {} } });
}

/* ---------- loop ---------- */
let T = SEEK ?? 0, playing = false, last = performance.now(), audio = null, free = false;
const mouse = { x: 0, y: 0 }, drag = { on: false, yaw: 0, pit: 0, dolly: 1 };
cv.addEventListener("pointerdown", () => { drag.on = true; free = true; }); addEventListener("pointerup", () => (drag.on = false));
addEventListener("pointermove", (e) => { if (drag.on) { drag.yaw -= e.movementX * .004; drag.pit = THREE.MathUtils.clamp(drag.pit + e.movementY * .003, -.6, .6); } });
cv.addEventListener("wheel", (e) => { free = true; drag.dolly = THREE.MathUtils.clamp(drag.dolly * (1 + e.deltaY * .001), .3, 3); }, { passive: true });
addEventListener("keydown", (e) => { if (e.key === "r" || e.key === "R") { T = 0; free = false; drag.yaw = drag.pit = 0; drag.dolly = 1; if (audio) { audio.currentTime = 0; audio.play().catch(() => {}); } playing = true; } });
const _lk = new THREE.Vector3(), _cp = new THREE.Vector3();
function frame(now) {
  if (DET) now = T * 1000;
  const dt = DET ? 1 / 30 : Math.min(0.1, (now - last) / 1000); last = now;
  if (playing && !free && SEEK == null) { T += dt; if (T >= TOTAL) { free = true; } }
  const t = WALK ? 40 : Math.min(T, TOTAL), k = camAt(free ? TOTAL - 0.01 : t);
  _cp.set(k[0], k[1], k[2]); _lk.set(k[3], k[4], k[5]);
  if (Q.has("cam")) { const c = Q.get("cam").split(",").map(Number); _cp.set(c[0], c[1], c[2]); _lk.set(c[3], c[4], c[5]); if (c[6]) { camera.fov = c[6]; camera.updateProjectionMatrix(); } }
  if (WALK) { if (wk.on) walkStep(dt); const cp = Math.cos(wk.pit); _cp.set(wk.x, wk.eye, wk.z); _lk.set(wk.x + Math.sin(wk.yaw) * cp * 10, wk.eye + Math.sin(wk.pit) * 10, wk.z + Math.cos(wk.yaw) * cp * 10); }
  else if (free) { const off = _cp.clone().sub(_lk).multiplyScalar(drag.dolly); const e = new THREE.Euler(drag.pit, drag.yaw, 0, "YXZ"); off.applyEuler(e); _cp.copy(_lk).add(off); }
  else { const sway = Math.sin(now / 1000 * .7) * 0.05; _cp.y += sway; }
  camera.position.copy(_cp); camera.lookAt(_lk); sky.position.copy(_cp); camNow.copy(_cp);
  { const SS = THREE.MathUtils.smoothstep; const fv = Q.has("cam") ? camera.fov : 48 + 6 * SS(t, 6, 10) - 14 * SS(t, 82, 86); if (Math.abs(camera.fov - fv) > .01) { camera.fov = fv; camera.updateProjectionMatrix(); } }
  const ty = Math.min(1, t / 88), warm = THREE.MathUtils.smoothstep(t, 10, 60);
  skyU.top.value.setRGB(THREE.MathUtils.lerp(.55, .74, warm), THREE.MathUtils.lerp(.63, .68, warm), THREE.MathUtils.lerp(.62, .55, warm));
  skyU.bot.value.setRGB(THREE.MathUtils.lerp(.84, .93, warm), THREE.MathUtils.lerp(.82, .82, warm), THREE.MathUtils.lerp(.72, .62, warm));
  scene.fog.color.setRGB(THREE.MathUtils.lerp(.78, .86, warm), THREE.MathUtils.lerp(.76, .78, warm), THREE.MathUtils.lerp(.66, .6, warm)); FOG.copy(scene.fog.color);
  scene.fog.density = t < 5 ? 0.0034 : t < 10 ? 0.0034 + (t - 5) / 5 * 0.0051 : t < 32 ? 0.0135 - Math.min(.005, (t - 10) / 60 * .01) : 0.0078;
  waterU.fogD.value = scene.fog.density;
  hemi.intensity = THREE.MathUtils.lerp(1.05, 1.35, warm); sun.intensity = THREE.MathUtils.lerp(1.5, 2.4, warm);
  { const cl = .5 + .5 * Math.sin(t * .42) * Math.sin(t * .17 + 1); sun.intensity *= .84 + .2 * cl; hemi.intensity *= .94 + .1 * cl; }
  sun.color.setRGB(1, THREE.MathUtils.lerp(.93, .88, warm), THREE.MathUtils.lerp(.88, .72, warm));
  sun.position.set(_lk.x + 40, 36 - 6 * warm, _lk.z + 30); sun.target.position.copy(_lk);
  waterU.time.value = now / 1000;
  const wt = WALK ? 20 + now / 1000 : free ? now / 1000 : t; wk.t = wt; updateDyn(wt); updateSmoke(wt); walkU.time.value = wt;
  for (let i = 0; i < NP; i++) { pp[i * 3] += pv[i][0] * dt; pp[i * 3 + 1] += pv[i][1] * dt + Math.sin(now / 900 + i) * .003; pp[i * 3 + 2] += pv[i][2] * dt; if (pp[i * 3] < -72) pp[i * 3] = 76; if (pp[i * 3 + 1] < .3) pp[i * 3 + 1] = 10; }
  pg.attributes.position.needsUpdate = true;
  document.body.classList.toggle("wide", !free && (t < 7.5 || t > 83.5));
  const fade = el("fade"); fade.style.opacity = SEEK != null ? 0 : t < 0.18 ? 1 - t / 0.18 : 0;
  if (!WALK) captions(t);
  postU.time.value = now / 1000; postU.ink.value = Q.has("noink") ? 0 : 1;
  renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(postScene, postCam); if (!DET) requestAnimationFrame(frame);
}
const startEl = el("start"), stxt = el("stxt");
async function begin() {
  startEl.style.opacity = 0; setTimeout(() => (startEl.style.display = "none"), 1300);
  try { audio = new Audio("./audio/soundtrack.mp3"); audio.volume = 0.9; await audio.play(); } catch { /* optional */ }
  last = performance.now(); T = 0; playing = true;
}
stxt.textContent = "点击入画";
function beginWalk() { startEl.style.opacity = 0; setTimeout(() => (startEl.style.display = "none"), 900); walkReset(); wk.on = true; wk.hud.style.display = "block"; try { const pr = cv.requestPointerLock(); if (pr && pr.catch) pr.catch(() => {}); } catch {} wk.hud.style.transition = "opacity 2s"; setTimeout(() => (wk.hud.style.opacity = .0), 14000); wk.hud.style.transition = "opacity 2s"; }
if (WALK) {
  if (matchMedia("(pointer: coarse)").matches && !matchMedia("(pointer: fine)").matches) {   // phones / tablets: no keyboard + mouse
    stxt.innerHTML = "自由漫游需要电脑的键盘和鼠标<br><br><a href=\"/aholo/video/\" style=\"color:#d89a63\">先去看 90 秒成片</a>"; stxt.style.animation = "none"; stxt.style.lineHeight = "2";
  } else {
    stxt.innerHTML = "点击入画 · 自由漫游<br><span style=\"font-size:.8em;letter-spacing:.3em;color:#8d7f58\">W A S D 行走 · 鼠标环顾 · Shift 疾行</span>"; stxt.style.lineHeight = "2.2";
    startEl.addEventListener("click", beginWalk, { once: true });
  }
}
else if (AUTO) { startEl.style.display = "none"; playing = SEEK == null && !DET; document.title = "ready"; } else startEl.addEventListener("click", begin, { once: true });
requestAnimationFrame(frame);
window.__setT = (v) => { T = v; };
window.__dynCheck = (t) => { const rc = new THREE.Raycaster(), out = []; for (const d of dyn) { const r = d.fn(t); rc.set(new THREE.Vector3(r.x, 40, r.z), new THREE.Vector3(0, -1, 0)); const h = rc.intersectObject(groundMesh, false); if (h.length && !/boat/.test(d.name)) out.push([d.name, +(r.y - h[0].point.y).toFixed(2), +r.x.toFixed(1), +r.z.toFixed(1)]); } return out; };
window.__collide = () => {
  const out = {};
  const fp = (st) => { const A = ASSETS[st.name]; const sw = [A.w, A.d]; return { hw: sw[0] * st.s / 2, hd: sw[1] * st.s / 2, c: Math.cos(-st.ry * Math.PI / 180), si: Math.sin(-st.ry * Math.PI / 180) }; };
  const solid = STATICS.filter((q) => !["willow", "pine"].includes(q.name)).map((q) => ({ q, f: fp(q) }));
  for (let t = 0; t <= 90; t += 0.5) for (const d of dyn) {
    if (d.name === "boat") continue; const r = d.fn(t); if (Math.abs(r.x) <= 1.5 && Math.abs(r.z) <= 8.6) continue;   // bridge-deck people
    for (const { q, f } of solid) { const dx = r.x - q.x, dz = r.z - q.z, lx = dx * f.c - dz * f.si, lz = dx * f.si + dz * f.c;
      if (Math.abs(lx) < f.hw - 0.15 && Math.abs(lz) < f.hd - 0.15) { const k = d.name + " in " + q.name + "@" + q.x.toFixed(0) + "," + q.z.toFixed(0); out[k] = (out[k] || 0) + 1; } } }
  const boats = dyn.filter((d) => d.name === "boat");
  for (let t = 0; t <= 90; t += 0.5) { const rs = boats.map((d) => d.fn(t)); for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) { const a = rs[i], b = rs[j]; if (Math.abs(a.x - b.x) < (10.5 * a.s + 10.5 * b.s) / 2 + 0.5 && Math.abs(a.z - b.z) < (3.9 * a.s + 3.9 * b.s) / 2 + 0.3) { const k = "boat " + i + " x boat " + j; out[k] = (out[k] || 0) + 1; } } }
  for (let t = 0; t <= 90; t += 0.5) for (const d of boats) { const r = d.fn(t); if (d !== boats[boats.length - 1] && d !== boats[boats.length - 2] && Math.abs(r.x) < (10.5 + 5.2) / 2 - 0.2) { const k = "boat in bridge footprint"; out[k] = (out[k] || 0) + 1; } }
  { const hum = dyn.filter((d) => d.name === "porter" || d.name === "scholar" || d.name === "camel" || d.name === "donkey"); let pairs = 0; const seen = new Set();
    for (let t = 0; t <= 90; t += 1) { const rs = hum.map((d) => d.fn(t)); for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) { const a = rs[i], b = rs[j]; if (a.y > 2 || b.y > 2) continue; const big = hum[i].name === "camel" || hum[j].name === "camel" || hum[i].name === "donkey" || hum[j].name === "donkey"; if (Math.hypot(a.x - b.x, a.z - b.z) < (big ? 1.5 : 0.75)) { pairs++; seen.add(i + "-" + j); const kk = "  pair " + hum[i].name + "/" + hum[j].name + " z" + a.z.toFixed(0) + "/" + b.z.toFixed(0); out[kk] = (out[kk] || 0) + 1; } } }
    out["person/animal overlaps (samples)"] = pairs; out["person/animal overlapping pairs"] = seen.size; }
  const trunks = STATICS.filter((q) => ["willow", "pine"].includes(q.name));
  for (let t = 0; t <= 90; t += 0.5) for (const d of dyn) { if (d.name === "boat") continue; const r = d.fn(t); if (r.y > 2) continue;
    for (const q of trunks) if (Math.hypot(r.x - q.x, r.z - q.z) < 0.7 * q.s) { const k = d.name + " in TRUNK " + q.name + "@" + q.x.toFixed(0) + "," + q.z.toFixed(0); out[k] = (out[k] || 0) + 1; } }
  return out; };
window.__lights = () => ({ hemi: hemi.intensity, sun: sun.intensity, fog: scene.fog && scene.fog.density, exposure: renderer.toneMappingExposure }); window.__sky = sky; window.__hemi = hemi; window.__sun = sun; window.__bridgeMeshes = bridgeMeshes; window.__scene = scene; window.__dyn = dyn; window.__updateDyn = updateDyn;
window.__dims2 = () => ({ boatKeel: ASSETS.boat && ASSETS.boat.keel });
window.__step = (v) => { T = v; frame(v * 1000); };
