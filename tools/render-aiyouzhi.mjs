// npm run ai:contact [-- --shot S01-hook-45deg]
// npm run ai:render -- [--shot ID] [--fps 30|60] [--width 1920 --height 1080] [--voice track.m4a]
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { chromium } from "playwright-core";
import sharp from "sharp";
import { createServer } from "vite";
import { PROVENANCE_ORDER } from "../demos/bianjing3d/src/knowledge-data.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const output = join(root, "out/aiyouzhi");
const film = JSON.parse(readFileSync(new URL("./shots-aiyouzhi.json", import.meta.url), "utf8"));
const chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const mix = (a, b, u) => a + (b - a) * u;
const sample = (track, u) => Array.isArray(track) ? mix(track[0], track[1], u) : track;
const smooth = u => u * u * (3 - 2 * u);

function validate() {
  assert.equal(film.duration, 165);
  assert.equal(film.shots.length, 9);
  const ids = new Set();
  let next = 0;
  function track(v, lo, hi) {
    if (Array.isArray(v) && v.length !== 2) return false;
    return [v].flat().every(n => Number.isFinite(n) && n >= lo && n <= hi);
  }
  for (const { id, start, end, cuts } of film.shots) {
    assert(/^S\d{2}[a-z]?-[a-z0-9-]+$/.test(id) && !ids.has(id), `Invalid or duplicate shot ${id}`);
    ids.add(id);
    assert(start === next && Number.isInteger(end) && end > start, `Timeline gap or overlap at ${id}`);
    assert(cuts.length && cuts[0].at === start, `Missing initial cut for ${id}`);
    for (const [i, cut] of cuts.entries()) {
      const stop = cuts[i + 1]?.at ?? end;
      const label = `${id} @ ${cut.at}s`;
      assert(Number.isFinite(cut.at) && cut.at < stop, label);
      for (const pose of [cut.cam, cut.to ?? cut.cam]) {
        assert(pose.length === 7 && pose.every(Number.isFinite) && pose[6] > 0 && pose[6] < 175, label);
      }
      assert(track(cut.worldT, 0, 90) && track(cut.timeOfDay, 0, 1), label);
      if (cut.sweep) {
        const [a, b] = cut.sweep;
        assert(a >= cut.at && b <= stop && b - a === 3, label);
      }
      const lab = cut.bridgeLab;
      if (lab) {
        assert(Number.isFinite(lab.deltaWater) && lab.deltaWater >= -0.8 && lab.deltaWater <= 1, label);
        assert(Number.isInteger(lab.mastFoldDeg) && lab.mastFoldDeg >= 0 && lab.mastFoldDeg <= 75, label);
        assert(track(cut.replayElapsed, 0, 6.2), label);
      } else assert(cut.replayElapsed == null && !cut.expect && !cut.overlay?.compare, label);
      if (cut.overlay?.provenance) assert(PROVENANCE_ORDER.includes(cut.overlay.provenance), label);
    }
    next = end;
  }
  assert.equal(next, film.duration);
}

// All tracks use absolute film time. A cut can retime the world or freeze it,
// while the independently sampled lab clock controls the hull and collision.
export function frameAt(shot, frame, fps) {
  const t = frame / fps;
  assert(t >= shot.start && t < shot.end, `Frame ${frame} outside ${shot.id}`);
  const index = shot.cuts.findLastIndex(c => c.at <= t);
  const cut = shot.cuts[index];
  const end = shot.cuts[index + 1]?.at ?? shot.end;
  const u = (t - cut.at) / (end - cut.at);
  const ease = smooth(u);
  let split = 1;
  if (cut.sweep) {
    const [a, b] = cut.sweep;
    split = smooth(Math.min(1, Math.max(0, (t - a) / (b - a))));
  }
  return {
    state: {
      worldT: sample(cut.worldT, u), stepDt: 1 / fps,
      cam: cut.to ? cut.cam.map((v, i) => mix(v, cut.to[i], ease)) : cut.cam,
      split, timeOfDay: sample(cut.timeOfDay, ease),
      bridgeLab: { active: !!cut.bridgeLab, deltaWater: 0, mastFoldDeg: 0, ...cut.bridgeLab },
      replayElapsed: sample(cut.replayElapsed, u) ?? null,
      showPins: false, showStoryLayer: true,
    },
    overlay: cut.overlay ?? null, expect: cut.expect,
  };
}

function probe(file) {
  const data = execFileSync("ffprobe", ["-v", "error", "-show_streams", "-show_format",
    "-of", "json", file], { encoding: "utf8" });
  return JSON.parse(data);
}

function voiceInput(path, start, end) {
  const file = resolve(path);
  const { streams, format } = probe(file);
  const audio = streams.find(s => s.codec_type === "audio");
  assert(audio, `No voice stream in ${file}`);
  // A full-length narration stays in sync when re-rendering just one shot.
  // A shorter, separately recorded take starts at its own first sample.
  const length = Number(audio.duration) || Number(format.duration);
  const offset = length >= end ? start : 0;
  console.log(`[voice] ${audio.codec_name} ${audio.sample_rate} Hz · offset ${offset}s`);
  return ["-ss", String(offset), "-i", file];
}

export async function encodeVideo(file, frames, { fps, width, height, start, end, voice }) {
  assert(!voice || resolve(voice) !== resolve(file), "Voice input and video output must be different files");
  const tmp = file + `.${process.pid}.part.mp4`;
  const duration = end - start;
  const args = [
    "-hide_banner", "-loglevel", "error", "-y",
    "-f", "image2pipe", "-framerate", String(fps), "-c:v", "png", "-i", "pipe:0",
    ...(voice ? voiceInput(voice, start, end) : []),
    // Set frame metadata too. Some FFmpeg versions drop stream-only color tags for PNG inputs.
    "-map", "0:v:0", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p," +
      "setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709",
    "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p",
    "-color_range", "tv", "-colorspace", "bt709", "-color_trc", "bt709", "-color_primaries", "bt709",
    ...(voice ? ["-map", "1:a:0", "-af", "apad", "-c:a", "aac", "-ar", "48000", "-b:a", "192k"] : ["-an"]),
    "-t", String(duration), "-movflags", "+faststart", tmp,
  ];
  const ff = spawn("ffmpeg", args, { stdio: ["pipe", "inherit", "inherit"] });
  let spawnError;
  const closed = new Promise(resolveClose => {
    ff.once("error", err => { spawnError = err; });
    ff.once("close", (code, signal) => resolveClose({ code, signal }));
  });
  try {
    // pipeline handles backpressure and EPIPE even if the encoder dies mid-frame.
    let pipeError;
    try {
      await pipeline(frames, ff.stdin);
    } catch (err) {
      pipeError = err;
      if (ff.exitCode === null && err.code !== "EPIPE") ff.kill();
    }
    const { code, signal } = await closed;
    if (spawnError) throw spawnError;
    if (code !== 0) throw new Error(`FFmpeg failed (${signal || code})`, { cause: pipeError });
    if (pipeError) throw pipeError;
    const { streams } = probe(tmp);
    const video = streams.find(s => s.codec_type === "video");
    assert(video, "Missing video stream");
    for (const [key, value] of Object.entries({ codec_name: "h264", pix_fmt: "yuv420p", color_space: "bt709",
      color_transfer: "bt709", color_primaries: "bt709", color_range: "tv" })) {
      assert.equal(video[key], value, `Unexpected video ${key}`);
    }
    assert(video.width === width && video.height === height && video.avg_frame_rate === fps + "/1" &&
      Number(video.nb_frames) === duration * fps && Math.abs(Number(video.duration) - duration) < 1 / fps,
      "Encoded dimensions, frame count, fps or duration mismatch");
    if (voice) {
      const audio = streams.find(s => s.codec_type === "audio");
      assert(audio?.codec_name === "aac" && Math.abs(Number(audio.duration) - duration) < 0.1,
        "Missing or truncated voice track");
    }
    renameSync(tmp, file);
  } finally {
    rmSync(tmp, { force: true });
  }
}

async function capture(page, shot, frame, fps) {
  const packet = frameAt(shot, frame, fps);
  await page.evaluate(({ state, overlay, expect }) => {
    const director = window.__bjDirector;
    const actual = director.setFrameState(state);
    const lab = actual.bridgeLab;
    if (state.bridgeLab.active && (lab.measurementSource !== "measured" ||
      (expect?.crown != null && lab.crownClearanceCm !== expect.crown) ||
      (expect?.rib != null && lab.clearanceCm !== expect.rib))) {
      throw Error(`Unexpected ${lab.mastFoldDeg}° reading: ${lab.crownClearanceCm} / ${lab.clearanceCm} cm`);
    }
    director.setStoryOverlay(overlay);
  }, packet);
  return page.screenshot({ type: "png", scale: "css" });
}

export function samples(shot, fps) {
  const start = shot.start * fps;
  const count = (shot.end - shot.start) * fps;
  return [0, 0.25, 0.5, 0.75, 1].map(p => start + Math.min(count - 1, Math.floor(p * count)));
}

async function contactSheet(shots, grab, { width, height, fps, shot }) {
  const dir = join(output, "contact");
  mkdirSync(dir, { recursive: true });
  const w = 384, h = Math.round(w * height / width), row = h + 30;
  const tiles = [];
  for (const [i, item] of shots.entries()) {
    for (const [j, frame] of samples(item, fps).entries()) {
      const buf = await grab(item, frame);
      const name = `${item.id}-${["00", "25", "50", "75", "last"][j]}`;
      writeFileSync(join(dir, name + ".png"), buf);
      const input = await sharp(buf).resize(w, h).png().toBuffer();
      const caption = Buffer.from(`<svg width="${w}" height="30" xmlns="http://www.w3.org/2000/svg">
        <text x="9" y="20" fill="#f8e4bc" font-family="monospace" font-size="14">${item.id}  ${(frame / fps).toFixed(3)}s</text></svg>`);
      tiles.push({ input, left: j * w, top: i * row },
        { input: caption, left: j * w, top: i * row + h });
    }
    console.log("[contact]", item.id, "5 PNG");
  }
  const file = join(output, (shot ? shot + "-" : "") + "contact-sheet.png");
  await sharp({ create: { width: w * 5, height: row * shots.length, channels: 3, background: "#211b15" } })
    .composite(tiles).png().toFile(file);
  console.log(file);
}

async function main() {
  const { values } = parseArgs({ options: {
    shot: { type: "string" }, "contact-sheet": { type: "boolean" }, voice: { type: "string" },
    fps: { type: "string", default: "60" }, width: { type: "string", default: "1920" },
    height: { type: "string", default: "1080" }, validate: { type: "boolean" },
  } });
  validate();
  const fps = Number(values.fps), width = Number(values.width), height = Number(values.height);
  assert([30, 60].includes(fps), "--fps must be 30 or 60");
  assert([width, height].every(n => Number.isSafeInteger(n) && n > 0 && n % 2 === 0),
    "--width and --height must be positive even integers");
  const shots = film.shots.filter(s => values.shot === undefined || s.id === values.shot);
  assert(shots.length, `Unknown --shot. Choose ${film.shots.map(s => s.id).join(", ")}`);
  const start = shots[0].start, end = shots.at(-1).end, total = (end - start) * fps;
  const options = { ...values, fps, width, height, start, end };
  console.log(`[ai] ${shots.length} shots · ${start}–${end}s · ${width}×${height} @ ${fps} · ${total} frames`);
  if (values.validate) return;
  assert(!(values.voice && values["contact-sheet"]), "--voice requires video output");
  mkdirSync(output, { recursive: true });
  // Use the original kit and an ephemeral local Vite server, independent of toy:build.
  const vite = await createServer({
    root: join(root, "demos/bianjing3d"), publicDir: "public", logLevel: "error",
    server: { host: "127.0.0.1", port: 0, hmr: false, watch: null },
  });
  let browser;
  try {
    await vite.listen();
    browser = await chromium.launch({
      executablePath: process.env.CHROME_PATH || (existsSync(chrome) ? chrome : undefined),
      args: ["--ignore-gpu-blocklist", "--mute-audio"],
    });
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    const errors = [];
    page.on("pageerror", err => errors.push(err.message));
    page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });
    page.on("response", res => { if (res.status() >= 400) errors.push(`${res.status()} ${res.url()}`); });
    const url = `http://127.0.0.1:${vite.httpServer.address().port}/?det=1&story=1&quality=high`;
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 180_000 });
    await page.waitForFunction(() => document.title === "ready" && !!window.__bjDirector, null, { timeout: 180_000 });
    const loaded = await page.evaluate(async () => {
      await document.fonts.ready;
      return Object.values(window.__assets()).filter(m => m?.parts?.length).length;
    });
    assert.equal(loaded, 22, "Incomplete film models");
    const grab = async (s, f) => {
      const png = await capture(page, s, f, fps);
      if (errors.length) throw Error(errors.join("\n"));
      return png;
    };
    if (values["contact-sheet"]) return await contactSheet(shots, grab, options);
    async function* frames() {
      for (const shot of shots) {
        for (let f = shot.start * fps; f < shot.end * fps; f++) {
          if ((f - start * fps) % (5 * fps) === 0) console.log(shot.id, f - start * fps, "/", total);
          yield await grab(shot, f);
        }
      }
    }
    const file = join(output, `${values.shot || "bianjing-aiyouzhi"}-${width}x${height}-${fps}fps.mp4`);
    await encodeVideo(file, frames(), options);
    console.log("[ai] verified", file);
  } finally {
    try { await browser?.close(); } finally { await vite.close(); }
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) await main();
