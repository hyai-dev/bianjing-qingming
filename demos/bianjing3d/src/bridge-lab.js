/**
 * Rainbow Bridge clearance physics lab (《虹桥过船 · 净空物理实验》).
 *
 * Measures the real Rainbow Bridge underside mesh via raycasting (both center
 * soffit at x=0, z=0 and governing lowest wooden arch rib) and the loaded boat
 * asset's mast apex / keel height. Models water-level changes, mast folding
 * via cos(rad) affine shear-fold, stall collision detection, replay kinematics,
 * and a toggleable ink/gold/vermilion 3D gauge rendered only when active.
 */

const DELTA_WATER_MIN = -0.8;
const DELTA_WATER_MAX = 1.0;
const MAST_FOLD_MIN = 0;
const MAST_FOLD_MAX = 75;
const TIGHT_MARGIN_CM = 40;
const REPLAY_TOUR_TIME = 45.0;
const REPLAY_START_X = 16.0;
const REPLAY_PASS_END_X = -11.0;
const BRAKE_TIME = 2.7;
const STOP_TIME = 3.2;
const REPLAY_COLLISION_DURATION = 5.4;
const REPLAY_PASS_DURATION = 6.2;
const HERO_S = 1.0;
const MAX_CACHE_ENTRIES = 64;
const HINGE_BLEND = 0.15;
const STALL_SAFETY_OFFSET = 0.6;

// Fallback metrics derived from boat.glb & bridgeC.glb before assets finish loading.
const FALLBACK_KEEL = 0.4813;
const FALLBACK_MAST_TOP_Y = 9.0772;
const FALLBACK_MAST_APEX_X = -1.825;
const FALLBACK_MAST_APEX_Z = -0.076;
const FALLBACK_ARCH_CROWN_Y = 6.0673;
const FALLBACK_ARCH_RIB_Y = 4.6800;
const FALLBACK_ARCH_RIB_X = -2.2;
const FALLBACK_ARCH_RIB_Z = 0.25;

// Sampling grid covering the bridge span width and boat hull envelope.
const PROFILE_XS = [-2.5, -2.2, -1.8, -1.5, -1.2, -0.8, -0.5, -0.2, 0.0, 0.2, 0.5, 0.8, 1.2, 1.5, 1.8, 2.2, 2.5];
const PROFILE_ZS = [];
for (let z = -2.5; z <= 2.5001; z += 0.25) PROFILE_ZS.push(Number(z.toFixed(2)));
const PROFILE_Z_MIN = -2.5;
const PROFILE_Z_STEP = 0.25;

// Palette slightly brightened to stay legible after main.js ink-wash desaturation.
const COL_SAFE = 0x2ea062;
const COL_TIGHT = 0xe8a428;
const COL_COLLISION = 0xf02b1a;
const COL_GOLD = 0xdcb45c;
const COL_WATER = 0x6ea09e;

function toFinite(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function clamp(value, lo, hi, fallback = lo) {
  const n = toFinite(value, fallback);
  return Math.max(lo, Math.min(hi, n));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1, 0);
  return t * t * (3 - 2 * t);
}

function nearestIndex(arr, value) {
  let best = 0;
  let bestDist = Math.abs(arr[0] - value);
  for (let i = 1; i < arr.length; i++) {
    const d = Math.abs(arr[i] - value);
    if (d < bestDist) {
      best = i;
      bestDist = d;
    }
  }
  return best;
}

function readBoatPosX(boatWorldPos) {
  if (!boatWorldPos) return null;
  if (Array.isArray(boatWorldPos) && Number.isFinite(boatWorldPos[0])) return boatWorldPos[0];
  if (Number.isFinite(boatWorldPos.x)) return boatWorldPos.x;
  return null;
}

// Only the readout rounds. Keep sub-centimetre signs and the 40 cm boundary visible.
function formatClearance(meters) {
  const cm = meters * 100;
  if (!cm) return "0 cm";
  const sign = cm < 0 ? "-" : "+";
  const abs = Math.abs(cm);
  if (abs < 0.05) return sign + Number(abs.toPrecision(1)) + " cm";
  if (abs < 1) return sign + abs.toFixed(1) + " cm";
  if (cm < TIGHT_MARGIN_CM && Math.round(cm) === TIGHT_MARGIN_CM) {
    return sign + (Math.floor(cm * 10) / 10).toFixed(1) + " cm";
  }
  return sign + Math.round(abs) + " cm";
}

export function evaluatePassage(metrics, collision = {}) {
  const clearanceM = metrics.archRibY - metrics.mastTipY;
  const status = collision.collides || clearanceM < 0 ? "collision"
    : clearanceM < TIGHT_MARGIN_CM / 100 ? "tight" : "safe";
  return {
    clearanceM,
    clearanceCm: Math.round(clearanceM * 100) || 0,
    clearanceDisplay: formatClearance(clearanceM),
    status,
    statusLabel: { collision: "桅杆撞拱", tight: "惊险贴拱", safe: "安全通行" }[status],
  };
}

export function createBridgeLab(options = {}) {
  const {
    THREE,
    scene,
    getBoatAsset = () => null,
    getBridgeMeshes = () => [],
  } = options;

  const waterBaseY = toFinite(options.waterBaseY, -0.9);
  const boatDraft = Math.max(0, toFinite(options.boatDraft, 0.85));

  // Mutable simulation state
  let deltaWater = 0;
  let mastFoldDeg = 0;
  let active = false;
  let disposed = false;

  // Measurement state
  let archMeasured = false;
  let boatMeasured = false;
  let archCrownY = FALLBACK_ARCH_CROWN_Y;
  let archRibY = FALLBACK_ARCH_RIB_Y;
  let archRibAtX = FALLBACK_ARCH_RIB_X;
  let archRibAtZ = FALLBACK_ARCH_RIB_Z;
  let minUnderY = -Infinity;
  let underGrid = null; // Array[PROFILE_XS.length][PROFILE_ZS.length]

  let boatKeel = FALLBACK_KEEL;
  let mastTopY = FALLBACK_MAST_TOP_Y;
  let mastApexX = FALLBACK_MAST_APEX_X;
  let mastApexZ = FALLBACK_MAST_APEX_Z;
  let mastHingeY = FALLBACK_MAST_TOP_Y * 0.4627; // ~4.20 m on the 9.077 m boat.glb
  let boatVertices = null; // Compact Float32Array of [x, y, z, ...] in normalized boat space

  const stallCache = new Map();

  // Replay animation state
  let replayElapsed = null; // null = no replay, elapsed >= duration = hold final pose
  let animClock = 0;
  let lastBoatX = REPLAY_START_X;

  // Scratch objects reused across init/update to avoid allocations.
  const _rayOrigin = THREE ? new THREE.Vector3() : null;
  const _rayDir = THREE ? new THREE.Vector3(0, 1, 0) : null;
  const _raycaster = THREE ? new THREE.Raycaster() : null;
  const _vec = THREE ? new THREE.Vector3() : null;
  const _mat = THREE ? new THREE.Matrix4() : null;

  // 3D indicator handles (created once, toggled via gaugeGroup.visible)
  let gauge = null;

  function castArchUp(meshes, x, z) {
    if (!_raycaster || !_rayOrigin || !_rayDir || !meshes || !meshes.length) return Infinity;
    _rayOrigin.set(x, -3, z);
    _raycaster.set(_rayOrigin, _rayDir);
    const hits = _raycaster.intersectObjects(meshes, false);
    if (!hits.length) return Infinity;
    const y = hits[0].point && hits[0].point.y;
    return Number.isFinite(y) ? y : Infinity;
  }

  function measureBridge() {
    const rawMeshes = typeof getBridgeMeshes === "function" ? getBridgeMeshes() : [];
    const meshes = Array.isArray(rawMeshes) ? rawMeshes.filter(Boolean) : [];
    if (!THREE || !meshes.length) return false;

    for (let i = 0; i < meshes.length; i++) {
      if (typeof meshes[i].updateMatrixWorld === "function") meshes[i].updateMatrixWorld(true);
    }

    // Exact center soffit raycast at x = 0, z = 0.
    const centerHitY = castArchUp(meshes, 0, 0);
    if (!Number.isFinite(centerHitY)) return false;

    // Build underside height grid covering the boat envelope and wooden arch ribs.
    const grid = [];
    let minRibY = Infinity;
    let minRibX = 0;
    let minRibZ = 0;

    for (let xi = 0; xi < PROFILE_XS.length; xi++) {
      const x = PROFILE_XS[xi];
      const row = new Float64Array(PROFILE_ZS.length);
      for (let zi = 0; zi < PROFILE_ZS.length; zi++) {
        const z = PROFILE_ZS[zi];
        const y = castArchUp(meshes, x, z);
        row[zi] = y;
        // Governing clearance across the mast sweep zone (|z| <= 0.25 covers apex offset).
        if (Math.abs(z) <= 0.25 && y < minRibY) {
          minRibY = y;
          minRibX = x;
          minRibZ = z;
        }
      }
      grid.push(row);
    }

    // Refine rib minimum along z = 0 so narrower wooden ribs are not missed.
    for (let x = -2.5; x <= 2.5001; x += 0.05) {
      const y = castArchUp(meshes, x, 0);
      if (y < minRibY) {
        minRibY = y;
        minRibX = Number(x.toFixed(2));
        minRibZ = 0;
      }
    }

    if (!Number.isFinite(minRibY)) return false;

    underGrid = grid;
    minUnderY = Math.min(...grid.map(row => Math.min(...row)));
    archCrownY = centerHitY;
    archRibY = minRibY;
    archRibAtX = minRibX;
    archRibAtZ = minRibZ;
    archMeasured = true;
    stallCache.clear();
    return true;
  }

  function measureBoat() {
    const asset = typeof getBoatAsset === "function" ? getBoatAsset() : null;
    if (!THREE || !asset || !Array.isArray(asset.parts) || !asset.parts.length || !asset.norm) {
      return false;
    }

    let maxY = -Infinity;
    let apexX = 0;
    let apexZ = 0;
    let minY = Infinity;
    const sampled = [];

    for (let p = 0; p < asset.parts.length; p++) {
      const part = asset.parts[p];
      const pos = part && part.geo && part.geo.attributes && part.geo.attributes.position;
      if (!pos || !pos.count) continue;
      if (part.mw) _mat.multiplyMatrices(asset.norm, part.mw);
      else _mat.copy(asset.norm);

      for (let i = 0; i < pos.count; i++) {
        _vec.fromBufferAttribute(pos, i).applyMatrix4(_mat);
        if (!Number.isFinite(_vec.x) || !Number.isFinite(_vec.y) || !Number.isFinite(_vec.z)) continue;
        if (_vec.y < minY) minY = _vec.y;
        if (_vec.y > maxY) {
          maxY = _vec.y;
          apexX = _vec.x;
          apexZ = _vec.z;
        }
        if (i % 5 === 0) sampled.push(_vec.x, _vec.y, _vec.z);
      }
    }

    if (!Number.isFinite(maxY) || maxY <= minY) return false;

    // Guarantee exact mast apex is included regardless of stride sampling.
    sampled.push(apexX, maxY, apexZ);

    boatKeel = Number.isFinite(asset.keel) ? asset.keel : FALLBACK_KEEL;
    mastTopY = maxY;
    mastApexX = apexX;
    mastApexZ = apexZ;
    // Hinge sits right above the deck cabin roof ridge (~4.20 m on the 9.077 m boat).
    mastHingeY = clamp(maxY * 0.4627, Math.min(0.5, maxY * 0.5), Math.min(4.2, maxY * 0.9), FALLBACK_MAST_TOP_Y * 0.4627);
    boatVertices = new Float32Array(sampled);
    boatMeasured = Number.isFinite(asset.keel);
    stallCache.clear();
    return boatMeasured;
  }

  function ensureMeasurements() {
    if (!archMeasured) measureBridge();
    if (!boatMeasured && (!boatVertices || Number.isFinite(getBoatAsset()?.keel))) measureBoat();
  }

  function computeMetrics(dw, foldDeg) {
    const waterLevelY = waterBaseY + dw;
    const boatBaseY = waterLevelY - boatKeel * HERO_S - boatDraft;
    const rad = (foldDeg * Math.PI) / 180;
    const mastAboveHinge = Math.max(0, mastTopY - mastHingeY);
    const mastTipY = boatBaseY + mastHingeY + mastAboveHinge * Math.cos(rad);
    const mastTipX = mastApexX + mastAboveHinge * Math.sin(rad);
    const crownClearanceCm = Math.round((archCrownY - mastTipY) * 100);
    const airDraftM = mastTipY - waterLevelY;

    const foldForClearance = (targetClearanceM) => {
      if (mastAboveHinge <= 1e-4) return 0;
      const ratio = clamp((archRibY - targetClearanceM - boatBaseY - mastHingeY) / mastAboveHinge, -1, 1, 1);
      const deg = (Math.acos(ratio) * 180) / Math.PI;
      return Math.round(clamp(deg, 0, 90, 0) * 10) / 10;
    };

    const criticalFoldDeg = foldForClearance(0);
    const safeFoldDeg = foldForClearance(TIGHT_MARGIN_CM / 100);

    return {
      waterLevelY, boatBaseY, mastTipX, mastTipY, mastScaleY: Math.cos(rad),
      archRibY, archClearanceY: archRibY, crownClearanceCm,
      crownClearanceDisplay: formatClearance(archCrownY - mastTipY),
      criticalFoldDeg, safeFoldDeg, airDraftM,
    };
  }

  // Fold once per vertex. Reject points below every sampled soffit before sweeping
  // the same 0.1 m boat stations east to west, preserving vertex order at ties.
  function computeCollision(metrics, foldDeg) {
    const candidates = [];
    if (boatVertices && underGrid) {
      const rad = foldDeg * Math.PI / 180;
      const sinT = Math.sin(rad), cosT = Math.cos(rad);
      for (let i = 0; i < boatVertices.length; i += 3) {
        const vx = boatVertices[i], vy = boatVertices[i + 1], z = boatVertices[i + 2] * HERO_S;
        if (Math.abs(z) > 2.6 || metrics.boatBaseY + vy * HERO_S <= minUnderY) continue;
        const h = Math.max(0, vy - mastHingeY);
        const blend = smoothstep(mastHingeY - HINGE_BLEND, mastHingeY + HINGE_BLEND, vy);
        const x = (vx + h * (blend === 1 ? sinT : Math.sin(rad * blend))) * HERO_S;
        const y = metrics.boatBaseY + (vy - h * (1 - (blend === 1 ? cosT : Math.cos(rad * blend)))) * HERO_S;
        if (y <= minUnderY) continue;
        const zi = clamp(Math.round((z - PROFILE_Z_MIN) / PROFILE_Z_STEP), 0, PROFILE_ZS.length - 1);
        candidates.push({ x, y, z, zi });
      }
    }
    for (let step = 0; candidates.length && step <= (REPLAY_START_X + 8) * 10; step++) {
      const xc = REPLAY_START_X - step / 10;
      for (const p of candidates) {
        const x = xc + p.x;
        if (Math.abs(x) > 2.7) continue;
        const y = underGrid[nearestIndex(PROFILE_XS, x)][p.zi];
        if (p.y > y) {
          return { collides: true, hit: { x, y, z: p.z }, stallX: Number((xc + STALL_SAFETY_OFFSET).toFixed(2)) };
        }
      }
    }
    return { collides: false, hit: null, stallX: null };
  }

  function passage(dw = deltaWater, deg = mastFoldDeg) {
    // Never quantize the cache key: even a millimetre can change the verdict.
    const key = dw + ":" + deg;
    if (stallCache.has(key)) return stallCache.get(key);
    const metrics = computeMetrics(dw, deg);
    const collision = computeCollision(metrics, deg);
    Object.assign(metrics, evaluatePassage(metrics, collision));
    if (metrics.status === "collision" && !collision.hit) {
      // The refined rib can lie between grid samples. Its limiting point still governs.
      collision.hit = { x: archRibAtX, y: archRibY, z: archRibAtZ };
      collision.stallX = archRibAtX - metrics.mastTipX + STALL_SAFETY_OFFSET;
    }
    const result = { metrics, collision };
    if (stallCache.size >= MAX_CACHE_ENTRIES) stallCache.delete(stallCache.keys().next().value);
    stallCache.set(key, result);
    return result;
  }

  // Search in integer degrees without moving the sliders or disturbing a replay.
  function solveChallenge({ deltaWater: water = deltaWater, targetClearanceCm = 0 } = {}) {
    ensureMeasurements();
    const dw = clamp(water, DELTA_WATER_MIN, DELTA_WATER_MAX, deltaWater);
    const target = Math.max(0, toFinite(targetClearanceCm, 0)) / 100;
    for (let deg = MAST_FOLD_MIN; deg <= MAST_FOLD_MAX; deg++) {
      const m = computeMetrics(dw, deg);
      if (m.archRibY - m.mastTipY < target) continue;
      const { metrics } = passage(dw, deg);
      if (metrics.status !== "collision" && metrics.clearanceM >= target) {
        return { deltaWater: dw, mastFoldDeg: deg, ...metrics, measurementSource: measurementSource() };
      }
    }
    return null;
  }

  function measurementSource() {
    return archMeasured && boatMeasured ? "measured" : "fallback";
  }

  function statusColor(status) {
    if (status === "collision") return COL_COLLISION;
    if (status === "tight") return COL_TIGHT;
    return COL_SAFE;
  }

  // Canvas sprites stay readable along the sightline, independently of the old HUD.
  function gaugeLabel(color, anchor) {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 160;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map, fog: false, depthTest: false, depthWrite: false, sizeAttenuation: false,
    }));
    sprite.scale.set(0.184, 0.0575, 1);
    sprite.center.set(anchor, 0.5);
    sprite.renderOrder = 9;
    sprite.userData.setText = (name, value) => {
      if (sprite.name === name + value) return;
      sprite.name = name + value;
      ctx.clearRect(0, 0, 512, 160);
      ctx.fillStyle = "rgba(39,29,19,.91)";
      ctx.fillRect(0, 0, 512, 160);
      ctx.fillStyle = color;
      ctx.fillRect(anchor === 0 ? 0 : 502, 0, 10, 160);
      ctx.textAlign = "center";
      ctx.font = 'bold 46px "Songti SC", serif';
      ctx.fillText(name, 256, 57);
      ctx.font = 'bold 74px serif';
      ctx.fillText(value, 256, 136);
      map.needsUpdate = true;
    };
    return sprite;
  }

  function buildGauge() {
    if (gauge || !THREE || !scene) return;
    const group = new THREE.Group();
    group.name = "bridgeLabGauge";
    group.visible = false;
    const overlay = { transparent: true, depthWrite: false, depthTest: false, fog: false };
    function add(obj, name, order = 3) {
      obj.name = "bridgeLab" + name;
      obj.renderOrder = order;
      group.add(obj);
      return obj;
    }
    function mesh(geometry, color, opacity, name, extra) {
      return add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
        ...overlay, color, opacity, ...extra,
      })), name);
    }
    function ruler(name, color, labelColor, anchor) {
      const rod = mesh(new THREE.CylinderGeometry(0.013, 0.013, 1, 8), color, 0.58, name + "Rod");
      const bar = mesh(new THREE.CylinderGeometry(0.046, 0.046, 1, 12), color, 0.96, name + "Bar");
      const cap = mesh(new THREE.BoxGeometry(0.46, 0.045, 0.26), color, 1, name + "Tick");
      const link = add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(), new THREE.Vector3(),
      ]), new THREE.LineBasicMaterial({ ...overlay, color, opacity: 0.7 })), name + "Link");
      link.frustumCulled = false;
      const label = gaugeLabel(labelColor, anchor);
      if (label) group.add(label);
      return { rod, bar, cap, link, label };
    }
    const crown = ruler("Crown", COL_GOLD, "#ffe2a1", 1);
    const rib = ruler("Rib", COL_COLLISION, "#ff8264", 0);
    const mastRing = mesh(new THREE.RingGeometry(0.17, 0.245, 36), COL_GOLD, 0.96, "MastRing", { side: THREE.DoubleSide });
    const hitRing = mesh(new THREE.RingGeometry(0.32, 0.425, 44), COL_COLLISION, 0.92, "HitRing", { side: THREE.DoubleSide });
    mastRing.rotation.y = hitRing.rotation.y = -0.86;
    mastRing.renderOrder = hitRing.renderOrder = 6;
    const arcGeo = new THREE.BufferGeometry();
    arcGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(61 * 3), 3));
    arcGeo.setAttribute("lineDistance", new THREE.BufferAttribute(new Float32Array(61), 1));
    const arc = add(new THREE.Line(arcGeo, new THREE.LineDashedMaterial({
      ...overlay, color: COL_GOLD, opacity: 0.95, dashSize: 0.155, gapSize: 0.105,
    })), "MastArc", 5);
    arc.frustumCulled = false;
    const waterRibbon = mesh(new THREE.PlaneGeometry(7.2, 8.8).rotateX(-Math.PI / 2),
      COL_WATER, 0.16, "WaterRibbon", { side: THREE.DoubleSide, depthTest: true });
    const waterBorder = add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-3.6, 0, -4.4), new THREE.Vector3(3.6, 0, -4.4),
      new THREE.Vector3(3.6, 0, 4.4), new THREE.Vector3(-3.6, 0, 4.4),
    ]), new THREE.LineBasicMaterial({ ...overlay, depthTest: true, color: COL_GOLD, opacity: 0.65 })), "WaterBorder", 2);
    scene.add(group);
    gauge = { group, crown, rib, mastRing, hitRing, arc, waterRibbon, waterBorder };
  }

  function updateGaugeVisual(metrics, collision, pose) {
    if (!gauge) return;
    gauge.group.visible = active && !disposed;
    if (!gauge.group.visible) return;

    // Follow the rendered boat transform, including the transient bow pitch.
    // The two static clearance readings always use the level hull, as does the solver.
    const boatX = pose.boatXOverride ?? lastBoatX;
    const c = Math.cos(pose.boatPitchRad), s = Math.sin(pose.boatPitchRad);
    const tipHeight = metrics.mastTipY - metrics.boatBaseY;
    const tx = boatX + metrics.mastTipX * c - tipHeight * s;
    const ty = metrics.boatBaseY + metrics.mastTipX * s + tipHeight * c;
    const tip = gauge.mastRing.position.set(tx, ty, mastApexZ);
    gauge.mastRing.material.color.setHex(statusColor(metrics.status));
    gauge.mastRing.scale.setScalar(1 + 0.09 * Math.sin(animClock * 6));

    const { position, lineDistance } = gauge.arc.geometry.attributes;
    const radius = mastTopY - mastHingeY;
    // At 0° preview the full travel. Once lowered, end the trail exactly at the tip.
    const sweep = (mastFoldDeg || MAST_FOLD_MAX) * Math.PI / 180;
    for (let i = 0; i < position.count; i++) {
      const a = sweep * i / (position.count - 1);
      const x = mastApexX + radius * Math.sin(a), y = mastHingeY + radius * Math.cos(a);
      position.setXYZ(i, boatX + x * c - y * s, metrics.boatBaseY + x * s + y * c, mastApexZ);
      lineDistance.setX(i, radius * a);
    }
    position.needsUpdate = lineDistance.needsUpdate = true;

    function drawRuler(r, name, x, y, z, display) {
      const top = Math.max(y, metrics.mastTipY);
      r.rod.position.set(x, (metrics.waterLevelY + top) / 2, z);
      r.rod.scale.y = top - metrics.waterLevelY;
      r.bar.position.set(x, (y + metrics.mastTipY) / 2, z);
      r.bar.scale.y = Math.max(0.012, Math.abs(y - metrics.mastTipY));
      r.cap.position.set(x, y, z);
      const points = r.link.geometry.attributes.position;
      points.setXYZ(0, x, metrics.mastTipY, z);
      points.setXYZ(1, tip.x, tip.y, tip.z);
      points.needsUpdate = true;
      if (r.label) {
        r.label.position.copy(r.cap.position);
        r.label.userData.setText(name + " " + y.toFixed(2) + " m", display);
      }
    }
    const prefix = measurementSource() === "fallback" ? "估算" : "";
    drawRuler(gauge.crown, prefix + "桥心板底", 0, archCrownY, 0, metrics.crownClearanceDisplay);
    drawRuler(gauge.rib, prefix + "控高木肋", archRibAtX, archRibY, archRibAtZ, metrics.clearanceDisplay);

    const hit = collision.hit;
    gauge.hitRing.visible = !!hit;
    if (hit) {
      gauge.hitRing.position.set(hit.x, hit.y, hit.z);
      gauge.hitRing.scale.setScalar(1.1 + 0.1 * Math.sin(animClock * 7));
    }
    gauge.waterRibbon.position.y = metrics.waterLevelY + 0.03;
    gauge.waterBorder.position.y = metrics.waterLevelY + 0.05;
  }

  function replayPose(elapsed, { metrics, collision }) {
    const pass = metrics.status !== "collision";
    const duration = pass ? REPLAY_PASS_DURATION : REPLAY_COLLISION_DURATION;
    const idle = elapsed === null;
    const t = clamp(elapsed, 0, duration, 0);
    const running = !idle && t < duration;
    const eventTime = pass ? duration : BRAKE_TIME;
    const approachX = seconds => {
      const remaining = Math.max(0, 1 - seconds / STOP_TIME);
      return collision.stallX + (REPLAY_START_X - collision.stallX) * remaining ** 3;
    };
    const event = t < eventTime ? null : {
      type: pass ? "pass" : "brake", time: eventTime, age: t - eventTime,
      severity: pass ? 0 : clamp(-metrics.clearanceM / 2, 0.2, 1),
      boatX: pass ? REPLAY_PASS_END_X : approachX(BRAKE_TIME),
    };
    let x = null, pitch = 0, phase = "idle";
    if (!idle && pass) {
      const u = smoothstep(0, duration, t);
      x = REPLAY_START_X + (REPLAY_PASS_END_X - REPLAY_START_X) * u;
      phase = running ? "passing" : "passed";
    } else if (!idle) {
      x = approachX(t);
      phase = !running ? "stopped" : event ? "braking" : "approach";
      if (event && running) {
        pitch = -0.068 * Math.exp(-2.1 * event.age) * Math.sin(5.2 * event.age);
      }
    }
    return {
      boatXOverride: x, boatPitchRad: pitch, waterY: metrics.waterLevelY,
      boatBaseY: metrics.boatBaseY, mastScaleY: metrics.mastScaleY,
      replayActive: running, replayElapsed: idle ? null : t, replayDuration: duration,
      replayPhase: phase, impactEvent: event,
    };
  }

  function refreshGauge() {
    const result = passage();
    const pose = replayPose(replayElapsed, result);
    if (active && !disposed) {
      buildGauge();
      updateGaugeVisual(result.metrics, result.collision, pose);
    }
    return pose;
  }

  function init() {
    if (!disposed) {
      measureBridge();
      measureBoat();
      buildGauge();
      refreshGauge();
    }
    return getState();
  }

  function setParams(patch = {}) {
    if (disposed) return getState();
    ensureMeasurements();
    const dw = clamp(patch?.deltaWater, DELTA_WATER_MIN, DELTA_WATER_MAX, deltaWater);
    const deg = clamp(patch?.mastFoldDeg, MAST_FOLD_MIN, MAST_FOLD_MAX, mastFoldDeg);
    if (dw !== deltaWater || deg !== mastFoldDeg) {
      if (replayElapsed !== null && !replayPose(replayElapsed, passage()).replayActive) replayElapsed = null;
      deltaWater = dw;
      mastFoldDeg = deg;
      refreshGauge();
    }
    return getState();
  }

  function getState() {
    if (!disposed) ensureMeasurements();
    const result = passage();
    const { metrics, collision } = result;
    const source = measurementSource();
    const detail = metrics.status === "collision"
      ? (metrics.clearanceM < 0 ? "桅顶超过木肋，需继续落桅。" : "船体采样点与桥拱相交，无法通过。")
      : metrics.status === "tight" ? "满足通行条件，余量不足 40 cm。" : "达到实验设定的 40 cm 安全余量。";
    return {
      deltaWater, mastFoldDeg, active, ...metrics, ...replayPose(replayElapsed, result),
      explanation: (source === "fallback" ? "估算值。 " : "") +
        "桥心净空 " + metrics.crownClearanceDisplay + "，控高木肋净空 " + metrics.clearanceDisplay + "。" + detail,
      heroStallX: collision.stallX,
      predictedHit: collision.hit ? { ...collision.hit } : null,
      collides: collision.collides,
      archCrownY, archRibAtX, archRibAtZ,
      archCrownPoint: { x: 0, y: archCrownY, z: 0 },
      archRibPoint: { x: archRibAtX, y: archRibY, z: archRibAtZ },
      archMeasured, boatMeasured, measurementSource: source,
    };
  }

  function setActive(bool) {
    if (disposed) return false;
    active = !!bool;
    if (active) {
      ensureMeasurements();
      refreshGauge();
    } else {
      replayElapsed = null;
      if (gauge) gauge.group.visible = false;
    }
    return active;
  }

  function triggerReplay() {
    if (!disposed) sampleReplayAt(0);
    return REPLAY_TOUR_TIME;
  }

  // Absolute seek, including rewinds and holds. null explicitly leaves replay mode.
  // The outcome is determined by geometry, never by an externally forced verdict.
  function sampleReplayAt(seconds) {
    if (!disposed) {
      ensureMeasurements();
      replayElapsed = seconds == null ? null : Math.max(0, toFinite(seconds, 0));
      animClock = replayElapsed ?? 0;
    }
    return refreshGauge();
  }

  function update(dt, boatWorldPos, absoluteElapsed, worldT) {
    if (disposed) return replayPose(null, passage());
    ensureMeasurements();
    lastBoatX = readBoatPosX(boatWorldPos) ?? lastBoatX;
    if (absoluteElapsed !== undefined) return sampleReplayAt(absoluteElapsed);
    const step = Math.max(0, toFinite(dt, 0));
    if (replayElapsed !== null) replayElapsed += step;
    animClock = replayElapsed ?? (Number.isFinite(worldT) ? worldT : animClock + step);
    return refreshGauge();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    active = false;
    replayElapsed = null;
    stallCache.clear();
    boatVertices = null;
    underGrid = null;

    if (gauge) {
      for (const obj of gauge.group.children) {
        if (!obj.isSprite) obj.geometry.dispose();
        obj.material.map?.dispose();
        obj.material.dispose();
      }
      if (gauge.group.parent) gauge.group.parent.remove(gauge.group);
      else if (scene && typeof scene.remove === "function") scene.remove(gauge.group);
      gauge = null;
    }
  }

  return {
    init,
    setParams,
    getState,
    setActive,
    triggerReplay,
    sampleReplayAt,
    solveChallenge,
    update,
    dispose,
  };
}

export default createBridgeLab;
