// Deterministic frame-by-frame render of the 3D ink film (true 30 fps, no dropped frames) + soundtrack mux.
// usage: node tools/render-frames.mjs <vitePort> <out.mp4> [fps=30] [seconds=90] [width=1920] [height=1080]
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
const [,, port = "8620", out = "out/qingming-v5-det.mp4", fps = "30", secs = "90", W = "1920", H = "1080"] = process.argv;
const N = Math.round(+secs * +fps);
const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", fps, "-c:v", "mjpeg", "-i", "-",
  "-i", new URL("../demos/bianjing3d/public/audio/soundtrack.mp3", import.meta.url).pathname,
  "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-c:a", "aac", "-shortest", out], { stdio: ["pipe", "inherit", "inherit"] });
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", args: ["--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: +W, height: +H } });
await p.goto(`http://127.0.0.1:${port}/?auto=1&det=1`); await p.waitForFunction(() => document.title === "ready", null, { timeout: 180000 });
await p.evaluate(() => window.__step(0)); await p.waitForTimeout(1500);
const t0 = Date.now();
for (let i = 0; i < N; i++) {
  await p.evaluate((t) => window.__step(t), i / +fps);
  const buf = await p.screenshot({ type: "jpeg", quality: 93 });
  if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
  if (i % 150 === 0) console.log(`frame ${i}/${N}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
ff.stdin.end(); await new Promise((r) => ff.on("close", r)); await b.close(); console.log("done", out);
