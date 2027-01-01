// Exercise the release directory under a real nested URL, without Vite's SPA fallback.
import assert from "node:assert/strict";
import { once } from "node:events";
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const out = fileURLToPath(new URL("../out/", import.meta.url));
const dir = join(out, "bilibili-toy");
const qa = join(out, "qa-toy");
const mount = "/toy/bianjing/";
const chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const report = { passed: false, mount, tests: [], consoleErrors: [], pageErrors: [], httpErrors: [], failedRequests: [] };
const mime = { ".js": "text/javascript", ".html": "text/html", ".css": "text/css", ".glb": "model/gltf-binary" };
const levels = ["V4-W000-S00", "V4-W050-S00", "V4-W100-S40", "V4-W000-P45"];
const server = createServer(async (req, res) => {
  const path = req.url.split("?")[0];
  const file = path.startsWith(mount) ? path.slice(mount.length) || "index.html" : "";
  if (/^(?:index\.html|assets\/[\w.-]+\.(?:js|css)|kit\/[\w-]+\.glb)$/.test(file)) {
    try {
      const data = await readFile(join(dir, file));
      res.writeHead(200, { "Content-Type": mime[extname(file)], "Cache-Control": "no-store" });
      res.end(data);
      return;
    } catch (err) {
      if (err.code !== "ENOENT") return res.writeHead(500).end();
    }
  }
  res.writeHead(404).end();
});

let browser;
function assertClean() {
  for (const key of ["consoleErrors", "pageErrors", "httpErrors", "failedRequests"]) {
    assert.deepEqual(report[key], [], key);
  }
}
async function test(name, run) {
  const step = { name, passed: false };
  report.tests.push(step);
  await run(step);
  assertClean();
  step.passed = true;
  console.log("[toy:qa] PASS", name);
}
async function open(page, step) {
  const models = new Set();
  page.on("console", msg => {
    if (msg.type() === "error") report.consoleErrors.push(msg.text());
  });
  page.on("pageerror", err => report.pageErrors.push(err.message));
  page.on("requestfailed", req => report.failedRequests.push([req.url(), req.failure()?.errorText]));
  page.on("response", res => {
    if (res.status() >= 400) report.httpErrors.push([res.status(), res.url()]);
    if (res.ok() && res.url().endsWith(".glb")) models.add(new URL(res.url()).pathname);
  });
  const url = `http://127.0.0.1:${server.address().port}${mount}index.html`;
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 180_000 });
  await page.waitForFunction(() => window.__bj && window.__assets &&
    document.querySelector("#bj-start-challenge:enabled"), null, { timeout: 180_000 });
  step.models = await page.evaluate(() => Object.entries(window.__assets())
    .filter(([, a]) => a?.parts?.length && a.parts.every(p => p.geo.attributes.position.count > 0))
    .map(([name]) => name).sort());
  const files = readdirSync(join(dir, "kit")).filter(f => f.endsWith(".glb")).sort();
  assert.equal(files.length, 22);
  assert.deepEqual([...models].sort(), files.map(f => mount + "kit/" + f));
  assert.deepEqual(step.models, files.map(f => f === "bridgeC.glb" ? "bridge" : f.slice(0, -4)).sort());
  await page.evaluate(() => document.fonts.ready.then(() => true));
  assertClean();
}

async function screenshot(page, step, file) {
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await page.screenshot({ path: join(qa, file), animations: "disabled" });
  step.screenshot = file;
}
async function setMast(page, angle) {
  await page.locator("#bj-lab-mast-range:enabled").fill(String(angle));
  assert.equal(await page.evaluate(() => window.__bj.getState().bridgeLab.mastFoldDeg), angle);
}
async function stage(page, index) {
  await page.locator(`#bj-challenge[data-level="${index + 1}"][data-code="${levels[index]}"]`).waitFor();
}
async function replay(page, passed) {
  await page.locator("#bj-lab-replay-btn").click();
  await page.locator('#bj-bridge-lab[data-phase="replay"]').waitFor();
  await page.locator("#bj-result[open]").waitFor({ timeout: 120_000 });
  await page.locator(`#bj-result[data-passed="${passed}"]`).waitFor();
  assertClean();
}

// The challenge conceals the answer. Sample the actual camera (including its
// asymmetric viewport) and project the rod and label without revealing either.
async function checkMobile(page, step, tab) {
  const bounds = await page.evaluate(async () => {
    const scene = window.__scene;
    const original = scene.onBeforeRender;
    let camera;
    scene.onBeforeRender = function (...args) {
      camera = args[2];
      original.apply(this, args);
    };
    try {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    } finally {
      scene.onBeforeRender = original;
    }
    const group = scene.getObjectByName("bridgeLabGauge");
    const label = group.children.find(o => o.isSprite && o.name.includes("控高木肋"));
    const rod = group.getObjectByName("bridgeLabRibRod");
    const canvas = document.querySelector("#gl").getBoundingClientRect();
    const projectY = p => canvas.top + (1 - p.project(camera).y) * canvas.height / 2;
    const center = label.getWorldPosition(label.position.clone());
    const h = label.scale.y * camera.projectionMatrix.elements[5] * canvas.height / 2;
    const labelBottom = projectY(center) + label.center.y * h;
    const foot = rod.localToWorld(rod.position.clone().set(0, -0.5, 0));
    const panel = document.querySelector("#bj-bridge-lab").getBoundingClientRect();
    return {
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: Math.max(document.body.scrollWidth, document.documentElement.scrollWidth),
      panelTop: panel.top, labelBottom, rodBottom: projectY(foot), visible: group.visible,
    };
  });
  step[tab] = bounds;
  assert.equal(bounds.clientWidth, 390);
  assert(bounds.scrollWidth <= bounds.clientWidth, `Horizontal overflow in ${tab}`);
  assert(bounds.panelTop < 844 && bounds.labelBottom > 0 && bounds.rodBottom > 0 &&
    Math.max(bounds.labelBottom, bounds.rodBottom) <= bounds.panelTop, `Rib gauge obscured in ${tab}`);
  if (tab === "free") assert(bounds.visible, "Missing visible rib gauge");
}

async function run() {
  assert(existsSync(join(dir, "index.html")), "Missing Toy build. Run npm run toy:build first.");
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || (existsSync(chrome) ? chrome : undefined),
    args: ["--ignore-gpu-blocklist", "--mute-audio"],
  });
  report.browser = browser.version();
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  let solutions;
  await test("01-desktop-splash", async step => {
    await open(desktop, step);
    assert.match(await desktop.locator("#bj-load-label").textContent(), /22\/22/);
    await screenshot(desktop, step, "01-desktop-splash.png");
  });
  await test("02-desktop-45deg-dual-gauge", async step => {
    await desktop.locator("#bj-start-challenge").click();
    await stage(desktop, 0);
    solutions = await desktop.evaluate(() => [[0, 0], [0.5, 0], [1, 40]].map(([deltaWater, targetClearanceCm]) =>
      window.__bj.solveChallenge({ deltaWater, targetClearanceCm })?.mastFoldDeg));
    step.solutions = solutions;
    assert.deepEqual(step.solutions, [57, 64, 75]);
    await desktop.locator('[data-lab-tab="free"]').click();
    await setMast(desktop, 44);
    await setMast(desktop, 45);
    const lab = await desktop.evaluate(() => window.__bj.getState().bridgeLab);
    assert.equal(lab.measurementSource, "measured");
    step.crownClearanceCm = lab.crownClearanceCm;
    step.clearanceCm = lab.clearanceCm;
    assert.equal(step.crownClearanceCm, 65);
    assert.equal(step.clearanceCm, -74);
    assert.equal(await desktop.locator("#bj-lab-crown").innerText(), lab.crownClearanceDisplay);
    assert.equal(await desktop.locator("#bj-lab-clearance").innerText(), lab.clearanceDisplay);
    await screenshot(desktop, step, "02-desktop-45deg-dual-gauge.png");
    await desktop.locator('[data-lab-tab="challenge"]').click();
    step.levels = [];
    for (const [i, angle] of solutions.entries()) {
      await stage(desktop, i);
      await setMast(desktop, angle);
      await replay(desktop, true);
      step.levels.push(levels[i]);
      await desktop.locator("#bj-next").click();
    }
    await stage(desktop, 3);
    const hidden = await desktop.evaluate(() => window.__bj.getState().bridgeLab);
    assert.deepEqual([hidden.mastFoldDeg, hidden.crownClearanceCm, hidden.clearanceCm], [45, 65, -74]);
    await desktop.locator('[data-prediction="passed"]').click();
    await replay(desktop, false);
    await desktop.locator("#bj-retry").click();
    await desktop.locator('[data-prediction="stopped"]').click();
    await replay(desktop, true);
    assert.equal(await desktop.evaluate(() => window.__bj.getState().bridgeLab.replayPhase), "stopped");
    step.levels.push(levels[3]);
    await desktop.locator("#bj-next").click();
  });
  await test("03-desktop-ink-split", async step => {
    // The lab intentionally hides the normal split handle and labels.
    await desktop.locator("#bj-lab-close").click();
    await desktop.evaluate(() => window.__bj.setSplit(true, 0.5));
    const state = await desktop.evaluate(() => window.__bj.getState());
    assert(state.splitEnabled && state.splitX === 0.5);
    await desktop.locator('#bj-split-overlay[aria-hidden="false"]').waitFor();
    await screenshot(desktop, step, "03-desktop-ink-split.png");
    await desktop.evaluate(() => window.__bj.setSplit(false, 0.5));
  });
  await test("04-share-poster", async step => {
    await desktop.locator("#bj-workshop-btn").click();
    await desktop.locator("#bj-drawer-bridge-btn").click();
    await desktop.locator('[data-lab-tab="challenge"]').click();
    await stage(desktop, 0);
    await setMast(desktop, solutions[0]);
    await replay(desktop, true);
    await desktop.locator("#bj-share").click();
    await desktop.locator('#bj-download[href^="data:image/png;base64,"]').waitFor();
    const url = await desktop.locator("#bj-poster-image").evaluate(async img => {
      await img.decode();
      if (img.naturalWidth !== 1080 || img.naturalHeight !== 1620 ||
          img.src !== document.querySelector("#bj-download").href) throw Error("Invalid poster");
      const ctx = document.createElement("canvas").getContext("2d");
      ctx.drawImage(img, 0, 0, 30, 45);
      if (new Set(ctx.getImageData(0, 0, 30, 45).data).size < 16) throw Error("Blank poster");
      return img.src;
    });
    const png = Buffer.from(url.split(",")[1], "base64");
    assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    step.bytes = png.length;
    step.screenshot = "04-share-poster.png";
    writeFileSync(join(qa, step.screenshot), png);
  });
  await desktop.close();
  await test("05-mobile-390x844-challenge", async step => {
    const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await open(mobile, step);
    await mobile.locator("#bj-start-challenge").tap();
    await stage(mobile, 0);
    await screenshot(mobile, step, "05-mobile-390x844-challenge.png");
    await checkMobile(mobile, step, "challenge");
    await mobile.locator('[data-lab-tab="free"]').tap();
    await mobile.locator("#bj-lab-free").waitFor();
    await checkMobile(mobile, step, "free");
  });
  assertClean();
}

mkdirSync(qa, { recursive: true });
try {
  await run();
  report.passed = true;
} catch (err) {
  report.error = err.stack;
  console.error(err);
  process.exitCode = 1;
} finally {
  writeFileSync(join(qa, "report.json"), JSON.stringify(report, null, 2) + "\n");
  server.close();
  server.closeAllConnections();
  await browser?.close();
}
