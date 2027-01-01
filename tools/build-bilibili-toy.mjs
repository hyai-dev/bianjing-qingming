// Only Vite's client bundle and the lite models belong in the Toy archive.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync,
  renameSync, rmSync, statSync,
} from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const root = fileURLToPath(new URL("../", import.meta.url));
const demo = join(root, "demos/bianjing3d");
const sourceKit = join(demo, "public/kit");
const out = join(root, "out");
const lite = join(out, "kit_lite");
const dest = join(out, "bilibili-toy");
const zip = join(out, "bianjing-qingming-bilibili-toy-v4.zip");
const maxBytes = 10_000_000;
const forbidden = /知乎|zhihu|ai[\s_-]*works|event[\s_-]*tracking|_tmp\b|package\.json/i;

function checkClient(file) {
  const text = readFileSync(file, "utf8").replaceAll("\\/", "/");
  // Inline SVG namespaces, Three.js license comments and diagnostic links are inert.
  for (const pattern of [
    forbidden,
    /(?:fonts\.(?:googleapis|gstatic|bunny)|use\.typekit|unpkg|jsdelivr|cdnjs|(?:^|[./-])cdn\d*)\./i,
    /(?:https?:)?\/\/[\w.-]+[^\s"'`<>]*\.(?:woff2?|ttf|otf|eot)\b/i,
    /(?:\b(?:src|href)\s*=|url\(|@import\s+|\b(?:fetch|import)\()\s*["'`]?\s*(?:https?:)?\/\//i,
    /["'`]\/(?:assets|kit|aholo)\//i,
  ]) {
    const match = text.match(pattern);
    assert(!match, `${relative(root, file)}: forbidden reference ${match?.[0]}`);
  }
  if (file.endsWith(".html")) {
    assert(!/(?:src|href)\s*=\s*["']\//i.test(text), "Root-relative HTML reference");
  }
}

function validGlb(file) {
  if (!existsSync(file) || !statSync(file).isFile()) return false;
  const data = readFileSync(file);
  return data.length > 20 && data.toString("ascii", 0, 4) === "glTF" &&
    data.readUInt32LE(4) === 2 && data.readUInt32LE(8) === data.length;
}

// Skip public/ altogether, including any audio and platform-specific descriptors.
await build({ root: demo, base: "./", publicDir: false });
const dist = join(demo, "dist");
for (const file of ["index.html", "main.js", ...readdirSync(join(demo, "src"), { recursive: true })
  .filter(name => /\.(?:[cm]?js|ts|css|html)$/i.test(name)).map(name => join("src", name))]) {
  checkClient(join(demo, file));
}
const models = readdirSync(sourceKit).filter(name => name.endsWith(".glb")).sort();
assert.equal(models.length, 22, "Expected 22 original models");
if (!models.every(name => validGlb(join(lite, name)))) {
  execFileSync(process.execPath, [join(root, "tools/optimize-kit.mjs"), sourceKit, lite, "--lite"],
    { cwd: root, stdio: "inherit" });
}
const assets = readdirSync(join(dist, "assets")).sort();
assert(assets.some(name => name.endsWith(".js")), "Missing Vite JS bundle");
for (const name of assets) {
  assert(/^[\w.-]+\.(?:js|css)$/.test(name) && !forbidden.test(name), `Unexpected asset: ${name}`);
  checkClient(join(dist, "assets", name));
}
checkClient(join(dist, "index.html"));
const html = readFileSync(join(dist, "index.html"), "utf8");
assert(html.includes('src="./assets/'), "Expected relative Vite entry");
for (const [, name] of html.matchAll(/(?:src|href)="\.\/assets\/([^"]+)"/g)) {
  assert(assets.includes(name), `Missing asset: ${name}`);
}

const stage = mkdtempSync(join(out, ".toy-"));
try {
  const pkg = join(stage, "bilibili-toy");
  const archive = join(stage, "toy.zip");
  mkdirSync(join(pkg, "assets"), { recursive: true });
  mkdirSync(join(pkg, "kit"));
  const entries = ["index.html", ...assets.map(name => "assets/" + name)];
  for (const entry of entries) copyFileSync(join(dist, entry), join(pkg, entry));
  for (const name of models) {
    assert(/^[\w-]+\.glb$/.test(name) && !forbidden.test(name) && validGlb(join(lite, name)),
      `Invalid lite model: ${name}`);
    copyFileSync(join(lite, name), join(pkg, "kit", name));
    entries.push("kit/" + name);
  }

  execFileSync("python3", ["-c", `
from pathlib import Path
import sys, zipfile
folder, archive, *entries = sys.argv[1:]
with zipfile.ZipFile(archive, "w") as z:
    for name in entries:
        info = zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0))
        info.external_attr = 0o100644 << 16
        z.writestr(info, (Path(folder) / name).read_bytes(), zipfile.ZIP_DEFLATED, 9)
with zipfile.ZipFile(archive) as z:
    if z.namelist() != entries or "index.html" not in z.namelist() or z.testzip():
        raise RuntimeError("ZIP inventory or CRC mismatch")
`, pkg, archive, ...entries], { stdio: "inherit" });
  const bytes = statSync(archive).size;
  assert(bytes <= maxBytes, `Toy ZIP exceeds limit: ${bytes} > ${maxBytes} bytes`);
  rmSync(dest, { recursive: true, force: true });
  renameSync(pkg, dest);
  renameSync(archive, zip);
  console.log(`[toy:build] PASS · index.html + ${assets.length} assets + 22 GLBs · client checks + ZIP CRC`);
  console.log(`${relative(root, dest)}/\n${relative(root, zip)} (${bytes} / ${maxBytes} bytes)`);
} finally {
  rmSync(stage, { recursive: true, force: true });
}
