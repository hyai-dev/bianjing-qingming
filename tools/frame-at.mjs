// Render single frames with the same deterministic pipeline as the film. usage: node tools/frame-at.mjs <port> <outPrefix> t1 t2 ...
import { chromium } from "playwright-core";
const [,, port, pre, ...ts] = process.argv;
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", args: ["--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await p.goto(`http://127.0.0.1:${port}/?auto=1&det=1`); await p.waitForFunction(() => document.title === "ready", null, { timeout: 180000 });
await p.evaluate(() => window.__step(0)); await p.waitForTimeout(1200);
for (const t of ts) { await p.evaluate((t) => window.__step(t), +t); await p.screenshot({ path: `${pre}${t}.png` }); }
await b.close();
