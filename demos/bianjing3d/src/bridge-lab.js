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
const FALLBACK_ARCH_RIB_Y = 4.6885;
const FALLBACK_ARCH_RIB_X = 2.2;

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
const COL_INK = 0x261d14;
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
  let underGrid = null; // Array[PROFILE_XS.length][PROFILE_ZS.length]

  let boatKeel = FALLBACK_KEEL;
  let mastTopY = FALLBACK_MAST_TOP_Y;
  let mastApexX = FALLBACK_MAST_APEX_X;
  let mastApexZ = FALLBACK_MAST_APEX_Z;
  let mastHingeY = FALLBACK_MAST_TOP_Y * 0.4627; // ~4.20 m on the 9.077 m boat.glb
  let boatVertices = null; // Compact Float32Array of [x, y, z, ...] in normalized boat space

  const stallCache = new Map();

  // Replay animation state
  let replayActive = false;
  let replayElapsed = 0;
  let replayDuration = REPLAY_COLLISION_DURATION;
  let replayWillPass = false;
  let replayStopX = 4.5;
  let holdFinalX = null;
  let lastPitchRad = 0;
  let animClock = 0;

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
    if (Number.isFinite(centerHitY)) archCrownY = centerHitY;

    // Build underside height grid covering the boat envelope and wooden arch ribs.
    const grid = [];
    let minRibY = Infinity;
    let minRibX = 0;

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
      }
    }

    if (!Number.isFinite(centerHitY) && !Number.isFinite(minRibY)) return false;

    underGrid = grid;
    archRibY = Number.isFinite(minRibY) ? minRibY : archCrownY;
    archRibAtX = Number.isFinite(minRibX) ? minRibX : 0;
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
    boatMeasured = true;
    stallCache.clear();
    return true;
  }

  function ensureMeasurements() {
    if (!archMeasured) measureBridge();
    if (!boatMeasured) measureBoat();
  }

  function computeMetrics(dw, foldDeg) {
    const waterLevelY = waterBaseY + dw;
    const boatBaseY = waterLevelY - boatKeel * HERO_S - boatDraft;
    const rad = (foldDeg * Math.PI) / 180;
    const mastAboveHinge = Math.max(0, mastTopY - mastHingeY);
    const mastTipY = boatBaseY + mastHingeY + mastAboveHinge * Math.cos(rad);
    const archClearanceY = archRibY;
    const clearanceM = archClearanceY - mastTipY;
    const clearanceCm = Math.round(clearanceM * 100);
    const crownClearanceCm = Math.round((archCrownY - mastTipY) * 100);
    const airDraftM = mastTipY - waterLevelY;

    const foldForClearance = (targetClearanceM) => {
      if (mastAboveHinge <= 1e-4) return 0;
      const ratio = clamp((archClearanceY - targetClearanceM - boatBaseY - mastHingeY) / mastAboveHinge, -1, 1, 1);
      const deg = (Math.acos(ratio) * 180) / Math.PI;
      return Math.round(clamp(deg, 0, 90, 0) * 10) / 10;
    };

    const criticalFoldDeg = foldForClearance(0);
    const safeFoldDeg = foldForClearance(TIGHT_MARGIN_CM / 100);

    let status = "safe";
    let statusLabel = "安全通行";
    let explanation = "";

    if (clearanceCm < 0) {
      status = "collision";
      statusLabel = "桅杆撞拱";
      explanation = `控高木肋底 ${archClearanceY.toFixed(2)} m（中轴板底 ${archCrownY.toFixed(2)} m），桅顶仍高出 ${Math.abs(clearanceCm)} cm；须至少落桅至 ${criticalFoldDeg.toFixed(1)}° 方可避免撞拱。`;
    } else if (clearanceCm < TIGHT_MARGIN_CM) {
      status = "tight";
      statusLabel = "惊险贴拱";
      explanation = `距控高木肋仅余 ${clearanceCm} cm（中轴余 ${crownClearanceCm} cm），波涌颠簸即有擦拱之虞；落桅至 ${safeFoldDeg.toFixed(1)}° 可达安全余量。`;
    } else {
      status = "safe";
      statusLabel = "安全通行";
      explanation = `桅顶低于控高木肋 ${clearanceCm} cm（水面以上船高 ${airDraftM.toFixed(2)} m），漕船可平稳穿虹桥而过。`;
    }

    return {
      waterLevelY,
      boatBaseY,
      mastTipY,
      mastScaleY: Math.cos(rad),
      archClearanceY,
      clearanceM,
      clearanceCm,
      crownClearanceCm,
      criticalFoldDeg,
      safeFoldDeg,
      airDraftM,
      status,
      statusLabel,
      explanation,
    };
  }

  function computeCollision(dw, foldDeg) {
    const key = `${Math.round(dw * 100)}:${Math.round(foldDeg * 2)}`;
    const cached = stallCache.get(key);
    if (cached) return cached;

    const metrics = computeMetrics(dw, foldDeg);
    const rad = (foldDeg * Math.PI) / 180;
    const result = { stallX: null, hit: null };

    // Fast path: if governing arch rib is cleared by apex and we lack mesh vertices, report pass.
    if (!boatVertices || !underGrid) {
      if (metrics.clearanceCm < 0) {
        const roughStop = clamp(archRibAtX - mastApexX * HERO_S + STALL_SAFETY_OFFSET + 0.5, -2, 16, 4.5);
        result.stallX = Number(roughStop.toFixed(2));
        result.hit = {
          x: archRibAtX,
          y: Math.min(metrics.mastTipY, archRibY),
          z: mastApexZ * HERO_S,
        };
      }
    } else {
      const y0 = metrics.boatBaseY;
      const n = boatVertices.length;
      const maxXIdx = PROFILE_XS.length - 1;
      const maxZIdx = PROFILE_ZS.length - 1;
      const sinT = Math.sin(rad);
      const cosT = Math.cos(rad);
      const hasFold = foldDeg > 0.01;

      const testBoatAtX = (xc) => {
        for (let i = 0; i < n; i += 3) {
          const vx = boatVertices[i];
          const vy = boatVertices[i + 1];
          const vz = boatVertices[i + 2];

          let lx = vx;
          let ly = vy;
          if (hasFold && vy > mastHingeY - HINGE_BLEND) {
            const h = Math.max(0, vy - mastHingeY);
            const blend = smoothstep(mastHingeY - HINGE_BLEND, mastHingeY + HINGE_BLEND, vy);
            const effSin = blend >= 0.999 ? sinT : Math.sin(rad * blend);
            const effCos = blend >= 0.999 ? cosT : Math.cos(rad * blend);
            lx = vx + h * effSin;
            ly = vy > mastHingeY ? mastHingeY + h * effCos : vy;
          }

          const wx = xc + lx * HERO_S;
          if (wx < -2.7 || wx > 2.7) continue;
          const wz = vz * HERO_S;
          if (wz < -2.6 || wz > 2.6) continue;
          const wy = y0 + ly * HERO_S;

          const xi = nearestIndex(PROFILE_XS, wx);
          const zi = clamp(Math.round((wz - PROFILE_Z_MIN) / PROFILE_Z_STEP), 0, maxZIdx, 0);
          const soffitY = underGrid[Math.min(maxXIdx, xi)][zi];

          // Match governing clearance comparison directly against raycasted arch soffit.
          if (wy > soffitY) {
            return { x: wx, y: Math.min(wy, soffitY), z: wz };
          }
        }
        return null;
      };

      // Step east -> west; also catch the apex crossing archRibAtX when clearanceCm < 0.
      let firstHit = null;
      let hitXc = null;
      for (let xc = REPLAY_START_X; xc >= -8.0; xc -= 0.1) {
        const hit = testBoatAtX(xc);
        if (hit) {
          firstHit = hit;
          hitXc = xc;
          break;
        }
      }

      if (firstHit !== null && hitXc !== null) {
        result.stallX = Number((hitXc + STALL_SAFETY_OFFSET).toFixed(2));
        result.hit = firstHit;
      } else if (metrics.clearanceCm < 0) {
        // Fallback ensures collision state always has a finite halt coordinate.
        const apexOffset = mastApexX * HERO_S + Math.max(0, mastTopY - mastHingeY) * Math.sin(rad) * HERO_S;
        result.stallX = Number(clamp(archRibAtX - apexOffset + STALL_SAFETY_OFFSET, -2, 16, 4.5).toFixed(2));
        result.hit = { x: archRibAtX, y: archRibY, z: mastApexZ * HERO_S };
      }
    }

    if (stallCache.size >= MAX_CACHE_ENTRIES) {
      const oldest = stallCache.keys().next().value;
      if (oldest !== undefined) stallCache.delete(oldest);
    }
    stallCache.set(key, result);
    return result;
  }

  function statusColor(status) {
    if (status === "collision") return COL_COLLISION;
    if (status === "tight") return COL_TIGHT;
    return COL_SAFE;
  }

  function disposeObject(obj) {
    if (!obj) return;
    if (obj.geometry && typeof obj.geometry.dispose === "function") obj.geometry.dispose();
    if (obj.material) {
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => { if (m && typeof m.dispose === "function") m.dispose(); });
      } else if (typeof obj.material.dispose === "function") {
        obj.material.dispose();
      }
    }
  }

  function buildGauge() {
    if (gauge || !THREE || !scene) return;

    const group = new THREE.Group();
    group.name = "bridgeLabGauge";
    group.visible = false;

    const makeBasicMat = (color, opacity = 1, extra = {}) =>
      new THREE.MeshBasicMaterial({
        color,
        transparent: opacity < 1,
        opacity,
        fog: false,
        depthWrite: false,
        ...extra,
      });

    // Subtle full-span ink datum rod from water level up past arch soffit.
    const datumRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 1, 8),
      makeBasicMat(COL_INK, 0.42)
    );
    datumRod.name = "bridgeLabDatumRod";

    // Main vertical clearance bar between mast tip height and governing arch soffit.
    const clearanceBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.052, 1, 12),
      makeBasicMat(COL_COLLISION, 0.92)
    );
    clearanceBar.name = "bridgeLabClearanceBar";

    // Gold horizontal bracket connecting the gauge rod to the lowest wooden rib soffit.
    const archCap = new THREE.Mesh(
      new THREE.BoxGeometry(1, 0.065, 0.28),
      makeBasicMat(COL_GOLD, 0.95)
    );
    archCap.name = "bridgeLabArchCap";

    // Small gold marker showing exact x=0, z=0 soffit when it differs from governing rib.
    const crownTick = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.05, 0.42),
      makeBasicMat(COL_GOLD, 0.72)
    );
    crownTick.name = "bridgeLabCrownTick";

    // Mast tip horizontal cap + halo ring.
    const mastCap = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.055, 0.24),
      makeBasicMat(COL_COLLISION, 0.95)
    );
    mastCap.name = "bridgeLabMastCap";

    const mastRing = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.27, 28),
      makeBasicMat(COL_COLLISION, 0.85, { side: THREE.DoubleSide })
    );
    mastRing.name = "bridgeLabMastRing";

    // Cinnabar warning ring shown right at the measured impact point on collision.
    const hitRing = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.46, 32),
      makeBasicMat(COL_COLLISION, 0.88, { side: THREE.DoubleSide })
    );
    hitRing.name = "bridgeLabHitRing";

    // Translucent water-plane datum ribbon under the arch span + thin gold rim.
    const waterRibbonGeo = new THREE.PlaneGeometry(7.2, 8.8);
    waterRibbonGeo.rotateX(-Math.PI / 2);
    const waterRibbon = new THREE.Mesh(
      waterRibbonGeo,
      makeBasicMat(COL_WATER, 0.16, { side: THREE.DoubleSide })
    );
    waterRibbon.name = "bridgeLabWaterRibbon";

    const borderPoints = [
      new THREE.Vector3(-3.6, 0, -4.4),
      new THREE.Vector3(3.6, 0, -4.4),
      new THREE.Vector3(3.6, 0, 4.4),
      new THREE.Vector3(-3.6, 0, 4.4),
    ];
    const waterBorder = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(borderPoints),
      new THREE.LineBasicMaterial({ color: COL_GOLD, transparent: true, opacity: 0.65, fog: false, depthWrite: false })
    );
    waterBorder.name = "bridgeLabWaterBorder";

    const objects = [datumRod, clearanceBar, archCap, crownTick, mastCap, mastRing, hitRing, waterRibbon, waterBorder];
    for (let i = 0; i < objects.length; i++) {
      objects[i].castShadow = false;
      objects[i].receiveShadow = false;
      objects[i].renderOrder = 2;
      group.add(objects[i]);
    }

    scene.add(group);
    gauge = {
      group,
      datumRod,
      clearanceBar,
      archCap,
      crownTick,
      mastCap,
      mastRing,
      hitRing,
      waterRibbon,
      waterBorder,
      objects,
    };
  }

  function updateGaugeVisual(metrics, collision) {
    if (!gauge) return;
    gauge.group.visible = active && !disposed;
    if (!gauge.group.visible) return;

    const col = statusColor(metrics.status);
    const gaugeX = archRibAtX + 0.58; // Just east of arch timber so gauge is never occluded.
    const gaugeZ = -0.05;
    const archY = metrics.archClearanceY;
    const tipY = metrics.mastTipY;
    const waterY = metrics.waterLevelY;

    // Datum rod spans water level to slightly above the higher of arch or mast tip.
    const rodTop = Math.max(archY, tipY) + 0.55;
    const rodHeight = Math.max(0.2, rodTop - waterY);
    gauge.datumRod.position.set(gaugeX, waterY + rodHeight * 0.5, gaugeZ);
    gauge.datumRod.scale.set(1, rodHeight, 1);

    // Clearance bar occupies exact interval between arch soffit and mast tip.
    const barHeight = Math.max(0.06, Math.abs(archY - tipY));
    gauge.clearanceBar.position.set(gaugeX, (archY + tipY) * 0.5, gaugeZ);
    gauge.clearanceBar.scale.set(1, barHeight, 1);
    gauge.clearanceBar.material.color.setHex(col);

    // Arch soffit bracket reaches cleanly from gaugeX inward to archRibAtX.
    const capWidth = Math.max(0.45, Math.abs(gaugeX - archRibAtX) + 0.35);
    gauge.archCap.position.set((gaugeX + archRibAtX) * 0.5, archY, gaugeZ);
    gauge.archCap.scale.set(capWidth, 1, 1);

    // Show center (x=0, z=0) soffit tick whenever distinct from governing rib.
    const showCrown = Math.abs(archCrownY - archY) > 0.15;
    gauge.crownTick.visible = showCrown;
    if (showCrown) gauge.crownTick.position.set(0, archCrownY, 0);

    // Mast tip cap & breathing halo ring.
    const pulse = metrics.status === "collision" || replayActive
      ? 1 + 0.16 * Math.sin(animClock * 6.0)
      : 1 + 0.04 * Math.sin(animClock * 2.4);
    gauge.mastCap.position.set(gaugeX, tipY, gaugeZ);
    gauge.mastCap.material.color.setHex(col);

    gauge.mastRing.position.set(gaugeX, tipY, gaugeZ);
    gauge.mastRing.scale.set(pulse, pulse, 1);
    gauge.mastRing.material.color.setHex(col);

    // Impact ring highlights measured contact point only when colliding.
    const isCollision = metrics.status === "collision";
    gauge.hitRing.visible = isCollision;
    if (isCollision) {
      const hx = collision && collision.hit ? collision.hit.x : archRibAtX;
      const hy = collision && collision.hit ? collision.hit.y : Math.min(archY, tipY);
      const hz = collision && collision.hit ? collision.hit.z : 0;
      const hitPulse = 1 + 0.22 * (0.5 + 0.5 * Math.sin(animClock * 7.0));
      gauge.hitRing.position.set(hx, hy, hz - 0.12);
      gauge.hitRing.scale.set(hitPulse, hitPulse, 1);
    }

    // Water datum ribbon moves strictly with deltaWater.
    gauge.waterRibbon.position.set(0, waterY + 0.03, 0);
    gauge.waterBorder.position.set(0, waterY + 0.05, 0);
  }

  function init() {
    if (disposed) return getState();
    measureBridge();
    measureBoat();
    buildGauge();
    const metrics = computeMetrics(deltaWater, mastFoldDeg);
    const collision = computeCollision(deltaWater, mastFoldDeg);
    updateGaugeVisual(metrics, collision);
    return getState();
  }

  function setParams(patch = {}) {
    if (disposed) return getState();
    ensureMeasurements();
    const safePatch = patch && typeof patch === "object" ? patch : {};
    if (safePatch.deltaWater !== undefined) {
      deltaWater = clamp(safePatch.deltaWater, DELTA_WATER_MIN, DELTA_WATER_MAX, deltaWater);
    }
    if (safePatch.mastFoldDeg !== undefined) {
      mastFoldDeg = clamp(safePatch.mastFoldDeg, MAST_FOLD_MIN, MAST_FOLD_MAX, mastFoldDeg);
    }

    const metrics = computeMetrics(deltaWater, mastFoldDeg);
    const collision = computeCollision(deltaWater, mastFoldDeg);

    // Keep an active replay synchronized with live slider adjustments.
    if (replayActive) {
      replayWillPass = metrics.clearanceCm >= 0;
      replayDuration = replayWillPass ? REPLAY_PASS_DURATION : REPLAY_COLLISION_DURATION;
      replayStopX = collision.stallX !== null ? collision.stallX : 4.5;
    } else if (holdFinalX !== null && metrics.clearanceCm < 0) {
      // Release parked post-pass boat if user changes parameters back into collision.
      holdFinalX = null;
    }

    updateGaugeVisual(metrics, collision);
    return getState();
  }

  function getState() {
    ensureMeasurements();
    const metrics = computeMetrics(deltaWater, mastFoldDeg);
    const collision = computeCollision(deltaWater, mastFoldDeg);
    return {
      deltaWater,
      mastFoldDeg,
      active,
      archClearanceY: metrics.archClearanceY,
      waterLevelY: metrics.waterLevelY,
      mastTipY: metrics.mastTipY,
      clearanceCm: metrics.clearanceCm,
      status: metrics.status,
      statusLabel: metrics.statusLabel,
      explanation: metrics.explanation,
      heroStallX: metrics.clearanceCm < 0 ? collision.stallX : null,
      replayActive,
      // Additional non-breaking physics telemetry for UI / inspection
      archCrownY,
      archRibAtX,
      crownClearanceCm: metrics.crownClearanceCm,
      criticalFoldDeg: metrics.criticalFoldDeg,
      safeFoldDeg: metrics.safeFoldDeg,
      airDraftM: metrics.airDraftM,
      archMeasured,
      boatMeasured,
    };
  }

  function setActive(bool) {
    if (disposed) return false;
    active = !!bool;
    if (active) {
      ensureMeasurements();
      buildGauge();
      const metrics = computeMetrics(deltaWater, mastFoldDeg);
      const collision = computeCollision(deltaWater, mastFoldDeg);
      updateGaugeVisual(metrics, collision);
    } else {
      replayActive = false;
      replayElapsed = 0;
      holdFinalX = null;
      lastPitchRad = 0;
      if (gauge) gauge.group.visible = false;
    }
    return active;
  }

  function triggerReplay() {
    if (disposed) return REPLAY_TOUR_TIME;
    ensureMeasurements();
    const metrics = computeMetrics(deltaWater, mastFoldDeg);
    const collision = computeCollision(deltaWater, mastFoldDeg);

    replayWillPass = metrics.clearanceCm >= 0;
    replayDuration = replayWillPass ? REPLAY_PASS_DURATION : REPLAY_COLLISION_DURATION;
    replayStopX = collision.stallX !== null ? collision.stallX : 4.5;
    replayElapsed = 0;
    replayActive = true;
    holdFinalX = null;
    lastPitchRad = 0;

    updateGaugeVisual(metrics, collision);
    return REPLAY_TOUR_TIME;
  }

  function update(dt, boatWorldPos) {
    const safeDt = clamp(dt, 0, 0.1, 0);
    animClock += safeDt;

    if (!disposed) ensureMeasurements();

    const metrics = computeMetrics(deltaWater, mastFoldDeg);
    const collision = computeCollision(deltaWater, mastFoldDeg);

    let boatXOverride = null;
    let boatPitchRad = 0;

    if (replayActive && !disposed) {
      replayElapsed += safeDt;

      if (replayWillPass) {
        const u = clamp(replayElapsed / Math.max(0.1, replayDuration), 0, 1, 1);
        const eased = u * u * (3 - 2 * u);
        boatXOverride = REPLAY_START_X + (REPLAY_PASS_END_X - REPLAY_START_X) * eased;
        boatPitchRad = 0.012 * Math.sin(replayElapsed * 1.5);
        if (u >= 1) {
          replayActive = false;
          holdFinalX = active ? REPLAY_PASS_END_X : null;
          lastPitchRad = 0;
        } else {
          lastPitchRad = boatPitchRad;
        }
      } else {
        const approachDur = 3.2;
        const u = clamp(replayElapsed / approachDur, 0, 1, 1);
        const eased = 1 - (1 - u) * (1 - u) * (1 - u); // Decisive approach -> sharp halt
        boatXOverride = REPLAY_START_X + (replayStopX - REPLAY_START_X) * eased;

        if (replayElapsed < 2.7) {
          boatPitchRad = 0.008 * Math.sin(replayElapsed * 1.8);
        } else {
          // Negative rz lifts the bow (which points along -x) under emergency braking.
          const tau = replayElapsed - 2.7;
          boatPitchRad = -0.068 * Math.exp(-2.1 * tau) * Math.sin(5.2 * tau) - 0.015 * Math.exp(-0.9 * tau);
        }

        if (replayElapsed >= replayDuration) {
          replayActive = false;
          holdFinalX = active ? replayStopX : null;
          lastPitchRad = 0;
        } else {
          lastPitchRad = boatPitchRad;
        }
      }
    } else if (active && holdFinalX !== null && !disposed) {
      boatXOverride = holdFinalX;
      // Gently relax any residual pitch back toward level.
      lastPitchRad *= Math.exp(-6.0 * safeDt);
      boatPitchRad = Math.abs(lastPitchRad) < 1e-4 ? 0 : lastPitchRad;
    }

    // Track optional caller boatWorldPos safely (unused when gauge is anchored at the arch).
    const _boatX = readBoatPosX(boatWorldPos);
    void _boatX;

    if (active && !disposed) {
      if (!gauge) buildGauge();
      updateGaugeVisual(metrics, collision);
    }

    return {
      boatXOverride: boatXOverride !== null && Number.isFinite(boatXOverride) ? boatXOverride : null,
      boatPitchRad: Number.isFinite(boatPitchRad) ? boatPitchRad : 0,
      waterY: metrics.waterLevelY,
      mastScaleY: clamp(metrics.mastScaleY, 0.05, 1.0, 1.0),
    };
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    active = false;
    replayActive = false;
    holdFinalX = null;
    stallCache.clear();
    boatVertices = null;
    underGrid = null;

    if (gauge) {
      for (let i = 0; i < gauge.objects.length; i++) disposeObject(gauge.objects[i]);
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
    update,
    dispose,
  };
}

export default createBridgeLab;
