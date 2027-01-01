/**
 * Mobile-first touch controls & Song ink-paper virtual joystick for 《汴京 · 清明》.
 * Zero-dependency ES module implementing MODULE_CONTRACT.md Section 3.
 */

const STYLE_ID = "mc-styles";
const DEADZONE = 0.12;
const SPRINT_ON = 0.88;
const SPRINT_OFF = 0.80;
const DELTA_CLAMP = 120;
const PINCH_MIN_DIST = 8;
const PINCH_HANDOFF_MS = 80;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function detectTouchDevice() {
  if (typeof window === "undefined") return false;
  const coarse = typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
  const touchPoints = typeof navigator !== "undefined" && (navigator.maxTouchPoints || 0) > 0;
  const onTouch = "ontouchstart" in window;
  return Boolean(coarse || touchPoints || onTouch);
}

const CSS_TEXT = `
.mc-root {
  position: fixed;
  inset: 0;
  z-index: 23;
  pointer-events: none;
  overflow: hidden;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  font-family: "Kaiti SC", "STKaiti", "KaiTi", "Songti SC", serif;
}

.mc-stick-zone {
  position: fixed;
  left: max(18px, calc(env(safe-area-inset-left, 0px) + 14px));
  bottom: calc(max(var(--bj-edge-y, 12px), env(safe-area-inset-bottom, 0px)) + var(--bj-dock-h, 46px) + var(--mc-bottom-offset, 14px));
  width: clamp(124px, 33vw, 142px);
  height: clamp(124px, 33vw, 142px);
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  opacity: 0;
  transform: scale(0.92);
  transition: opacity 220ms ease, transform 220ms ease;
  touch-action: none;
}

.mc-root[data-visible="true"] .mc-stick-zone {
  pointer-events: auto;
  opacity: 0.86;
  transform: scale(1);
}

.mc-root[data-visible="true"] .mc-stick-zone.is-active {
  opacity: 1;
}

.mc-stick-base {
  position: relative;
  width: clamp(106px, 28vw, 122px);
  height: clamp(106px, 28vw, 122px);
  border-radius: 50%;
  background: radial-gradient(
    circle at 50% 45%,
    rgba(233, 220, 184, 0.16) 0%,
    rgba(43, 32, 19, 0.42) 56%,
    rgba(13, 10, 6, 0.76) 100%
  );
  backdrop-filter: blur(10px) saturate(1.08);
  -webkit-backdrop-filter: blur(10px) saturate(1.08);
  box-shadow:
    inset 0 0 0 1px rgba(217, 199, 154, 0.48),
    inset 0 1px 0 rgba(246, 235, 208, 0.18),
    0 8px 26px rgba(5, 3, 1, 0.56);
  pointer-events: none;
  touch-action: none;
}

.mc-stick-ring {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}

.mc-ring-outer {
  fill: none;
  stroke: rgba(217, 199, 154, 0.58);
  stroke-width: 1.4;
}

.mc-ring-sprint {
  fill: none;
  stroke: rgba(217, 199, 154, 0.36);
  stroke-width: 1.1;
  stroke-dasharray: 3 4;
  transition: stroke 160ms ease, stroke-width 160ms ease;
}

.mc-stick-zone.is-sprint .mc-ring-sprint {
  stroke: rgba(179, 52, 42, 0.96);
  stroke-width: 2;
}

.mc-tick {
  stroke: rgba(236, 220, 176, 0.68);
  stroke-width: 1.4;
  stroke-linecap: round;
}

.mc-cardinal {
  position: absolute;
  font-size: 10.5px;
  line-height: 1;
  color: rgba(241, 228, 189, 0.78);
  text-shadow: 0 1px 3px rgba(13, 10, 6, 0.9);
  pointer-events: none;
}
.mc-n { top: 12px; left: 50%; transform: translateX(-50%); }
.mc-s { bottom: 12px; left: 50%; transform: translateX(-50%); }
.mc-w { left: 12px; top: 50%; transform: translateY(-50%); }
.mc-e { right: 12px; top: 50%; transform: translateY(-50%); }

.mc-sprint-tag {
  position: absolute;
  bottom: calc(100% + 16px);
  left: 50%;
  transform: translateX(-50%);
  padding: 2px 7px;
  border-radius: 3px;
  background: var(--seal, #b3342a);
  box-shadow: inset 0 0 0 1px rgba(246, 231, 200, 0.36), 0 2px 8px rgba(8, 4, 2, 0.5);
  color: #f6e7c8;
  font-size: 10px;
  line-height: 1.2;
  letter-spacing: 0.14em;
  text-indent: 0.14em;
  opacity: 0;
  transition: opacity 150ms ease;
  pointer-events: none;
  white-space: nowrap;
  z-index: 2;
}

.mc-stick-zone.is-sprint .mc-sprint-tag {
  opacity: 1;
}

.mc-stick-knob {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 44px;
  height: 44px;
  margin-left: -22px;
  margin-top: -22px;
  border-radius: 50%;
  background: radial-gradient(circle at 38% 32%, #f6ebd0 0%, #d9c79a 62%, #9a8254 100%);
  border: 1.5px solid rgba(43, 32, 19, 0.85);
  box-shadow:
    inset 0 1px 2px rgba(255, 250, 236, 0.72),
    0 0 0 1px rgba(217, 199, 154, 0.42),
    0 4px 12px rgba(13, 10, 6, 0.6);
  will-change: transform;
  transform: translate3d(0, 0, 0);
  transition: transform 140ms cubic-bezier(0.22, 1, 0.36, 1), border-color 140ms ease, box-shadow 140ms ease;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  touch-action: none;
}

.mc-stick-zone.is-active .mc-stick-knob {
  transition: border-color 140ms ease, box-shadow 140ms ease;
}

.mc-stick-zone.is-sprint .mc-stick-knob {
  border-color: var(--seal, #b3342a);
  box-shadow:
    0 0 0 2px rgba(179, 52, 42, 0.45),
    0 4px 14px rgba(13, 10, 6, 0.65);
}

.mc-knob-core {
  width: 13px;
  height: 13px;
  border-radius: 50%;
  border: 1px solid rgba(43, 32, 19, 0.4);
  background: rgba(43, 32, 19, 0.12);
}

@media (prefers-reduced-motion: reduce) {
  .mc-stick-zone,
  .mc-stick-knob,
  .mc-ring-sprint,
  .mc-sprint-tag {
    transition: none;
  }
}
`;

let styleRefCount = 0;

function retainStyles() {
  if (typeof document === "undefined") return;
  styleRefCount++;
  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = CSS_TEXT;
    (document.head || document.documentElement).appendChild(style);
  }
}

function releaseStyles() {
  styleRefCount = Math.max(0, styleRefCount - 1);
  if (styleRefCount === 0 && typeof document !== "undefined") {
    document.getElementById(STYLE_ID)?.remove();
  }
}

function buildDom() {
  const root = document.createElement("div");
  root.id = "mc-root";
  root.className = "mc-root";
  root.dataset.visible = "false";
  root.setAttribute("aria-hidden", "true");

  const stickZone = document.createElement("div");
  stickZone.id = "mc-stick-zone";
  stickZone.className = "mc-stick-zone";
  stickZone.setAttribute("role", "application");
  stickZone.setAttribute("aria-label", "虚拟摇杆：拖动移动，推至朱印外圈疾行");

  stickZone.innerHTML = `
    <div id="mc-stick-base" class="mc-stick-base">
      <svg class="mc-stick-ring" viewBox="0 0 120 120" aria-hidden="true">
        <circle class="mc-ring-outer" cx="60" cy="60" r="57" />
        <circle class="mc-ring-sprint" cx="60" cy="60" r="44.35" />
        <path class="mc-tick" d="M60 6v6 M60 108v6 M6 60h6 M108 60h6" />
      </svg>
      <span class="mc-cardinal mc-n" aria-hidden="true">前</span>
      <span class="mc-cardinal mc-s" aria-hidden="true">退</span>
      <span class="mc-cardinal mc-w" aria-hidden="true">左</span>
      <span class="mc-cardinal mc-e" aria-hidden="true">右</span>
      <span class="mc-sprint-tag" aria-hidden="true">疾行</span>
      <div id="mc-stick-knob" class="mc-stick-knob">
        <span class="mc-knob-core" aria-hidden="true"></span>
      </div>
    </div>
  `;

  root.appendChild(stickZone);
  return {
    root,
    stickZone,
    stickBase: stickZone.querySelector("#mc-stick-base"),
    stickKnob: stickZone.querySelector("#mc-stick-knob"),
  };
}

/**
 * Create mobile touch controls (virtual joystick + multi-touch look & pinch-dolly).
 * @param {{
 *   canvas: HTMLCanvasElement,
 *   onLookDelta?: (dx: number, dy: number) => void,
 *   onDollyDelta?: (factor: number) => void,
 *   getMode?: () => "tour" | "walk" | "scroll",
 *   forced?: boolean,
 * }} options
 */
export function createMobileControls({
  canvas,
  onLookDelta,
  onDollyDelta,
  getMode,
  forced: initialForced = false,
} = {}) {
  const initialTouch = detectTouchDevice();
  let seenTouch = false;
  let forced = Boolean(initialForced);
  let walkRequested = false;
  let disposed = false;

  // Virtual joystick state
  let dom = null;
  let mountedContainer = null;
  let stylesRetained = false;
  let stickPointerId = null;
  let stickGeom = { cx: 0, cy: 0, maxR: 46 };
  const move = { forward: 0, right: 0, sprint: false };

  // Canvas multi-touch look & pinch state (tracked independently from stickPointerId)
  const canvasTouches = new Map(); // pointerId -> { x, y }
  let lookPointerId = null;
  let prevPinchDist = null;
  let handoffUntil = 0;

  const isTouch = () => initialTouch || seenTouch;
  const isVisible = () => !disposed && walkRequested && (isTouch() || forced);
  const currentMode = () => (typeof getMode === "function" ? getMode() : "tour");

  const prevCanvasTouchAction = canvas ? canvas.style.touchAction : "";
  if (canvas) {
    canvas.style.touchAction = "none";
  }

  function syncDomVisibility() {
    if (!dom) return;
    const vis = isVisible();
    dom.root.dataset.visible = vis ? "true" : "false";
    dom.root.dataset.touch = isTouch() ? "true" : "false";
    dom.root.setAttribute("aria-hidden", vis ? "false" : "true");
    if (!vis) resetStick();
  }

  function markTouchSeen() {
    if (seenTouch) return;
    seenTouch = true;
    syncDomVisibility();
  }

  function updateStickKnob(vx, vy) {
    if (!dom) return;
    dom.stickKnob.style.transform = `translate3d(${vx.toFixed(1)}px, ${vy.toFixed(1)}px, 0)`;
    dom.stickZone.classList.toggle("is-active", stickPointerId !== null);
    dom.stickZone.classList.toggle("is-sprint", move.sprint);
  }

  function resetStick() {
    stickPointerId = null;
    move.forward = 0;
    move.right = 0;
    move.sprint = false;
    updateStickKnob(0, 0);
  }

  function clearCanvasTouches() {
    canvasTouches.clear();
    lookPointerId = null;
    prevPinchDist = null;
    handoffUntil = 0;
  }

  function resetAllInputs() {
    resetStick();
    clearCanvasTouches();
  }

  function applyStickPoint(clientX, clientY) {
    const dx = clientX - stickGeom.cx;
    const dy = clientY - stickGeom.cy;
    const dist = Math.hypot(dx, dy);
    const maxR = stickGeom.maxR;
    const clamped = Math.min(dist, maxR);
    const vx = dist > 1e-4 ? (dx / dist) * clamped : 0;
    const vy = dist > 1e-4 ? (dy / dist) * clamped : 0;

    const norm = clamp(dist / maxR, 0, 1);
    if (norm <= DEADZONE || dist <= 1e-4) {
      move.forward = 0;
      move.right = 0;
      move.sprint = false;
    } else {
      const scaled = (norm - DEADZONE) / (1 - DEADZONE);
      const curved = Math.pow(scaled, 1.35);
      const ux = dx / dist;
      const uy = dy / dist;
      move.right = clamp(ux * curved, -1, 1);
      move.forward = clamp(-uy * curved, -1, 1);
      if (norm > SPRINT_ON) move.sprint = true;
      else if (norm < SPRINT_OFF) move.sprint = false;
    }

    updateStickKnob(vx, vy);
  }

  // ---------- Joystick pointer handlers ----------
  function onStickPointerDown(e) {
    if (disposed || !isVisible()) return;
    if (e.pointerType === "touch") markTouchSeen();
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (stickPointerId !== null) return;

    e.stopPropagation();
    e.preventDefault();

    stickPointerId = e.pointerId;
    const rect = dom.stickBase.getBoundingClientRect();
    const width = rect.width > 0 ? rect.width : 110;
    const height = rect.height > 0 ? rect.height : 110;
    stickGeom = {
      cx: rect.left + width * 0.5,
      cy: rect.top + height * 0.5,
      maxR: Math.max(24, width * 0.42),
    };

    try {
      dom.stickZone.setPointerCapture?.(e.pointerId);
    } catch {
      /* synthetic / unsupported environments */
    }
    applyStickPoint(e.clientX, e.clientY);
  }

  function onStickPointerMove(e) {
    if (disposed || e.pointerId !== stickPointerId) return;
    e.stopPropagation();
    e.preventDefault();
    applyStickPoint(e.clientX, e.clientY);
  }

  function onStickPointerEnd(e) {
    if (e.pointerId !== stickPointerId) return;
    try {
      if (dom?.stickZone.hasPointerCapture?.(e.pointerId)) {
        dom.stickZone.releasePointerCapture(e.pointerId);
      }
    } catch {
      /* ignore */
    }
    resetStick();
  }

  function onStickTouchMove(e) {
    if (isVisible()) e.preventDefault();
  }

  // ---------- Canvas multi-touch look & pinch handlers ----------
  function getTwoTouchDistance() {
    if (canvasTouches.size < 2) return 0;
    const iter = canvasTouches.values();
    const p1 = iter.next().value;
    const p2 = iter.next().value;
    return Math.hypot(p1.x - p2.x, p1.y - p2.y);
  }

  function onCanvasPointerDown(e) {
    if (disposed || !canvas) return;
    // Never hijack UI buttons/drawers or desktop mouse / PointerLock
    if (e.target !== canvas) return;
    if (e.pointerType === "mouse") return;
    if (typeof document !== "undefined" && document.pointerLockElement === canvas) return;
    if (e.pointerId === stickPointerId) return;

    if (e.pointerType === "touch") markTouchSeen();

    canvasTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      canvas.setPointerCapture?.(e.pointerId);
    } catch {
      /* synthetic / unsupported environments */
    }

    const mode = currentMode();
    if (mode === "walk") {
      if (lookPointerId === null) {
        lookPointerId = e.pointerId;
      }
      prevPinchDist = null;
    } else if (canvasTouches.size === 2) {
      prevPinchDist = getTwoTouchDistance();
    } else if (canvasTouches.size === 1) {
      lookPointerId = e.pointerId;
      prevPinchDist = null;
    }
  }

  function onWindowPointerMove(e) {
    if (disposed || !canvasTouches.has(e.pointerId)) return;
    if (typeof document !== "undefined" && document.pointerLockElement === canvas) {
      clearCanvasTouches();
      return;
    }

    const prev = canvasTouches.get(e.pointerId);
    const rawDx = clamp(e.clientX - prev.x, -DELTA_CLAMP, DELTA_CLAMP);
    const rawDy = clamp(e.clientY - prev.y, -DELTA_CLAMP, DELTA_CLAMP);
    prev.x = e.clientX;
    prev.y = e.clientY;

    const mode = currentMode();
    if (mode === "walk") {
      if (e.pointerId === lookPointerId && (rawDx !== 0 || rawDy !== 0)) {
        onLookDelta?.(rawDx, rawDy);
      }
      return;
    }

    if (canvasTouches.size === 2) {
      const dist = getTwoTouchDistance();
      if (prevPinchDist !== null && prevPinchDist > PINCH_MIN_DIST && dist > PINCH_MIN_DIST) {
        const factor = clamp(prevPinchDist / dist, 0.75, 1.35);
        if (Math.abs(factor - 1) > 1e-4) {
          onDollyDelta?.(factor);
        }
        prevPinchDist = dist;
      } else if (dist > PINCH_MIN_DIST) {
        prevPinchDist = dist;
      }
      return;
    }

    if (canvasTouches.size === 1) {
      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      if (now >= handoffUntil && (rawDx !== 0 || rawDy !== 0)) {
        onLookDelta?.(rawDx, rawDy);
      }
    }
  }

  function onWindowPointerEnd(e) {
    if (e.pointerId === stickPointerId) onStickPointerEnd(e);
    if (!canvasTouches.has(e.pointerId)) return;
    const wasPinch = canvasTouches.size >= 2;
    canvasTouches.delete(e.pointerId);

    try {
      if (canvas?.hasPointerCapture?.(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
    } catch {
      /* ignore */
    }

    if (e.pointerId === lookPointerId) {
      lookPointerId = null;
    }

    if (currentMode() !== "walk") {
      if (canvasTouches.size < 2) {
        prevPinchDist = null;
      }
      if (wasPinch && canvasTouches.size === 1) {
        const now = typeof performance !== "undefined" ? performance.now() : Date.now();
        handoffUntil = now + PINCH_HANDOFF_MS;
        lookPointerId = canvasTouches.keys().next().value ?? null;
      }
    }
  }

  function onCanvasLostPointerCapture(e) {
    if (canvasTouches.has(e.pointerId)) {
      onWindowPointerEnd(e);
    }
  }

  function onCanvasTouchMove(e) {
    if (e.target === canvas) e.preventDefault();
  }

  function onPreventGesture(e) {
    if (e.target === canvas) e.preventDefault();
  }

  function onVisibilityChange() {
    if (typeof document !== "undefined" && document.hidden) {
      resetAllInputs();
    }
  }

  function onPointerLockChange() {
    if (typeof document !== "undefined" && document.pointerLockElement === canvas) {
      clearCanvasTouches();
    }
  }

  if (canvas) {
    canvas.addEventListener("pointerdown", onCanvasPointerDown);
    canvas.addEventListener("lostpointercapture", onCanvasLostPointerCapture);
    canvas.addEventListener("touchmove", onCanvasTouchMove, { passive: false });
    canvas.addEventListener("gesturestart", onPreventGesture, { passive: false });
    canvas.addEventListener("gesturechange", onPreventGesture, { passive: false });
    canvas.addEventListener("gestureend", onPreventGesture, { passive: false });
  }

  if (typeof window !== "undefined") {
    window.addEventListener("pointermove", onWindowPointerMove);
    window.addEventListener("pointerup", onWindowPointerEnd, true);
    window.addEventListener("pointercancel", onWindowPointerEnd, true);
    window.addEventListener("blur", resetAllInputs);
    window.addEventListener("orientationchange", resetAllInputs);
  }

  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", onVisibilityChange);
    document.addEventListener("pointerlockchange", onPointerLockChange);
  }

  function attachStickListeners() {
    if (!dom) return;
    const z = dom.stickZone;
    z.addEventListener("pointerdown", onStickPointerDown);
    z.addEventListener("pointermove", onStickPointerMove);
    z.addEventListener("pointerup", onStickPointerEnd);
    z.addEventListener("pointercancel", onStickPointerEnd);
    z.addEventListener("lostpointercapture", onStickPointerEnd);
    z.addEventListener("touchmove", onStickTouchMove, { passive: false });
  }

  function detachStickListeners() {
    if (!dom) return;
    const z = dom.stickZone;
    z.removeEventListener("pointerdown", onStickPointerDown);
    z.removeEventListener("pointermove", onStickPointerMove);
    z.removeEventListener("pointerup", onStickPointerEnd);
    z.removeEventListener("pointercancel", onStickPointerEnd);
    z.removeEventListener("lostpointercapture", onStickPointerEnd);
    z.removeEventListener("touchmove", onStickTouchMove);
  }

  function mount(container) {
    if (disposed || typeof document === "undefined") return;
    const target = container || document.body;
    if (!target) return;

    if (!stylesRetained) {
      retainStyles();
      stylesRetained = true;
    }

    if (!dom) {
      dom = buildDom();
      attachStickListeners();
    }

    if (mountedContainer !== target || dom.root.parentNode !== target) {
      target.appendChild(dom.root);
      mountedContainer = target;
    }

    syncDomVisibility();
  }

  function setWalkVisible(bool, forceShow) {
    if (disposed) return;
    walkRequested = Boolean(bool);
    if (typeof forceShow === "boolean") forced = forceShow;
    syncDomVisibility();
  }

  function getMoveVector() {
    if (!isVisible()) {
      return { forward: 0, right: 0, sprint: false };
    }
    return {
      forward: move.forward,
      right: move.right,
      sprint: move.sprint,
    };
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    resetAllInputs();

    if (canvas) {
      canvas.removeEventListener("pointerdown", onCanvasPointerDown);
      canvas.removeEventListener("lostpointercapture", onCanvasLostPointerCapture);
      canvas.removeEventListener("touchmove", onCanvasTouchMove);
      canvas.removeEventListener("gesturestart", onPreventGesture);
      canvas.removeEventListener("gesturechange", onPreventGesture);
      canvas.removeEventListener("gestureend", onPreventGesture);
      canvas.style.touchAction = prevCanvasTouchAction;
    }

    if (typeof window !== "undefined") {
      window.removeEventListener("pointermove", onWindowPointerMove);
      window.removeEventListener("pointerup", onWindowPointerEnd, true);
      window.removeEventListener("pointercancel", onWindowPointerEnd, true);
      window.removeEventListener("blur", resetAllInputs);
      window.removeEventListener("orientationchange", resetAllInputs);
    }

    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      document.removeEventListener("pointerlockchange", onPointerLockChange);
    }

    detachStickListeners();
    dom?.root.remove();
    dom = null;
    mountedContainer = null;

    if (stylesRetained) {
      releaseStyles();
      stylesRetained = false;
    }
  }

  return {
    mount,
    setWalkVisible,
    getMoveVector,
    get isTouchDevice() {
      return isTouch();
    },
    dispose,
  };
}
