// 知乎 AI Works 静态部署包构建流水线：
// 1. 确保 out/kit_lite 已生成全部 22 个轻量化 GLB（缺失或传 --rebuild-kit 时自动调用 optimize-kit.mjs --lite）
// 2. 运行 vite build demos/bianjing3d（base: "./"，全相对路径）
// 3. 组装干净的 out/zhihu-ai-works/（dist 产物 + kit/*.glb + _tmp/frontend.deploy.json，剔除 .gitkeep / audio 404 / node_modules）
// 4. 严格校验：零 /aholo/ 残留、零根路径 /assets/ 引用、22 个 GLB 齐全
// 5. 打包为 out/bianjing-qingming-zhihu-works.zip（保留顶层目录 bianjing-qingming/）并打印体积与文件清单
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DEMO_DIR = path.join(ROOT, "demos", "bianjing3d");
const SRC_KIT_DIR = path.join(DEMO_DIR, "public", "kit");
const DIST_DIR = path.join(DEMO_DIR, "dist");
const LITE_KIT_DIR = path.join(ROOT, "out", "kit_lite");
const PKG_DIR = path.join(ROOT, "out", "zhihu-ai-works");
const ZIP_PATH = path.join(ROOT, "out", "bianjing-qingming-zhihu-works.zip");
const TOP_FOLDER = "bianjing-qingming";

const args = new Set(process.argv.slice(2));
const rebuildKit = args.has("--rebuild-kit");
const allowAholo = args.has("--allow-aholo");

const expectedGlbs = readdirSync(SRC_KIT_DIR)
  .filter((f) => f.endsWith(".glb"))
  .sort();

if (expectedGlbs.length === 0) {
  throw new Error(`No .glb files found in ${SRC_KIT_DIR}`);
}

const hasAllLiteGlbs =
  !rebuildKit &&
  existsSync(LITE_KIT_DIR) &&
  expectedGlbs.every((f) => {
    const p = path.join(LITE_KIT_DIR, f);
    return existsSync(p) && statSync(p).size > 0;
  });

if (!hasAllLiteGlbs) {
  console.log("[zhihu:build] Generating lite GLB kit in out/kit_lite ...");
  execFileSync(
    process.execPath,
    [path.join(ROOT, "tools", "optimize-kit.mjs"), SRC_KIT_DIR, LITE_KIT_DIR, "--lite"],
    { cwd: ROOT, stdio: "inherit" },
  );
} else {
  console.log(`[zhihu:build] Reusing existing lite kit (${expectedGlbs.length} GLBs in out/kit_lite)`);
}

console.log("[zhihu:build] Running vite build demos/bianjing3d ...");
const viteBin = path.join(ROOT, "node_modules", "vite", "bin", "vite.js");
execFileSync(process.execPath, [viteBin, "build", "demos/bianjing3d"], {
  cwd: ROOT,
  stdio: "inherit",
  env: { ...process.env, ZHIHU_BUILD: "1" },
});

console.log("[zhihu:build] Assembling out/zhihu-ai-works ...");
rmSync(PKG_DIR, { recursive: true, force: true });
mkdirSync(PKG_DIR, { recursive: true });

const FORBIDDEN_NAMES = new Set([".gitkeep", ".DS_Store", "node_modules", "kit", "audio"]);

function copyDistFiltered(srcDir, destDir) {
  mkdirSync(destDir, { recursive: true });
  for (const entry of readdirSync(srcDir, { withFileTypes: true })) {
    if (FORBIDDEN_NAMES.has(entry.name) || entry.name.startsWith("._") || entry.name.endsWith(".map")) {
      continue;
    }
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDistFiltered(srcPath, destPath);
    } else if (entry.isFile()) {
      cpSync(srcPath, destPath);
    }
  }
}

copyDistFiltered(DIST_DIR, PKG_DIR);

const pkgKitDir = path.join(PKG_DIR, "kit");
mkdirSync(pkgKitDir, { recursive: true });
for (const glb of expectedGlbs) {
  cpSync(path.join(LITE_KIT_DIR, glb), path.join(pkgKitDir, glb));
}

// Write official Zhihu AI Works / CloudBase static frontend deployment descriptors
const deployDescriptor = {
  SchemaVersion: "1.1.0",
  Env: [],
  Framework: "other",
  NodeVersion: "20",
  BuildCmd: "",
  InstallCmd: "",
  DeployCmd: "tcb hosting deploy . /",
  BuildPath: `./${TOP_FOLDER}`,
};
const deployPlan = {
  SchemaVersion: "tcb.deploy/v1alpha1",
  Kind: "deploy-plan",
  Status: "ready",
  ProjectType: "frontend-static",
  PackageManager: {
    Name: "none",
    Lockfile: null,
  },
  Components: [
    {
      Unit: "frontend",
      Directory: ".",
      Framework: "other",
      NodeVersion: "20",
      BuildCommand: null,
      BuildRecipe: [],
      BuildArtifacts: [],
      OutputPath: ".",
      Entry: "index.html",
      DeliveryMode: "static-files",
      Evidence: ["index.html"],
    },
  ],
  Routes: {
    BackendPrefixes: [],
    PreservePath: true,
  },
  Capabilities: {
    SSE: false,
    WebSocket: false,
  },
  Findings: [],
};
const tmpDir = path.join(PKG_DIR, "_tmp");
mkdirSync(tmpDir, { recursive: true });
writeFileSync(
  path.join(tmpDir, "frontend.deploy.json"),
  JSON.stringify(deployDescriptor, null, 2) + "\n",
  "utf8",
);
writeFileSync(
  path.join(tmpDir, "deploy-plan.json"),
  JSON.stringify(deployPlan, null, 2) + "\n",
  "utf8",
);

// Verification gates
function walkFiles(dir, prefix = "") {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, rel));
    } else if (entry.isFile()) {
      out.push({ rel, full, size: statSync(full).size });
    }
  }
  return out.sort((a, b) => a.rel.localeCompare(b.rel));
}

const packagedFiles = walkFiles(PKG_DIR);
const indexHtmlPath = path.join(PKG_DIR, "index.html");
if (!existsSync(indexHtmlPath)) {
  throw new Error("Missing index.html in out/zhihu-ai-works");
}

const indexHtml = readFileSync(indexHtmlPath, "utf8");
if (/(?:src|href)=["']\/(?!\/)/.test(indexHtml)) {
  throw new Error("Root-relative asset URL detected in out/zhihu-ai-works/index.html; expected ./ relative paths");
}
if (!/(?:src|href)=["']\.\/assets\//.test(indexHtml)) {
  throw new Error("Expected ./assets/ relative bundle reference in out/zhihu-ai-works/index.html");
}

const aholoHits = [];
for (const file of packagedFiles) {
  if (/\.(?:html|js|mjs|css)$/i.test(file.rel)) {
    const content = readFileSync(file.full, "utf8");
    if (content.includes("/aholo/")) {
      aholoHits.push(file.rel);
    }
  }
  if (
    file.rel.endsWith(".gitkeep") ||
    file.rel.endsWith(".DS_Store") ||
    file.rel.includes("node_modules/") ||
    file.rel.startsWith("audio/")
  ) {
    throw new Error(`Forbidden file included in package: ${file.rel}`);
  }
}

if (aholoHits.length > 0) {
  const msg = `Detected forbidden "/aholo/" string(s) in built files: ${aholoHits.join(", ")}`;
  if (!allowAholo) {
    throw new Error(`${msg} (clean demos/bianjing3d/main.js & index.html before packaging)`);
  }
  console.warn(`[zhihu:build] WARNING (--allow-aholo): ${msg}`);
}

const packagedGlbs = packagedFiles.filter((f) => f.rel.startsWith("kit/") && f.rel.endsWith(".glb"));
if (packagedGlbs.length !== expectedGlbs.length) {
  throw new Error(`Expected ${expectedGlbs.length} GLBs in kit/, found ${packagedGlbs.length}`);
}

// Create deterministic ZIP with top-level folder `bianjing-qingming/`
rmSync(ZIP_PATH, { force: true });
const pyZipScript = `
import os, stat, sys, zipfile

pkg_dir, zip_path, top_folder = sys.argv[1], sys.argv[2], sys.argv[3]
fixed_time = (2026, 1, 1, 0, 0, 0)
entries = []

for root, dirs, files in os.walk(pkg_dir):
    dirs.sort()
    for name in sorted(files):
        full = os.path.join(root, name)
        rel = os.path.relpath(full, pkg_dir).replace(os.sep, "/")
        entries.append((rel, full))

entries.sort(key=lambda item: item[0])

with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
    for rel, full in entries:
        arcname = f"{top_folder}/{rel}"
        info = zipfile.ZipInfo(arcname, fixed_time)
        info.create_system = 3
        info.external_attr = (stat.S_IFREG | 0o644) << 16
        info.compress_type = zipfile.ZIP_DEFLATED
        with open(full, "rb") as fh:
            zf.writestr(info, fh.read(), compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)

with zipfile.ZipFile(zip_path, "r") as zf:
    bad = zf.testzip()
    if bad is not None:
        raise RuntimeError(f"CRC check failed on {bad}")
`;

execFileSync("python3", ["-c", pyZipScript, PKG_DIR, ZIP_PATH, TOP_FOLDER], {
  cwd: ROOT,
  stdio: "inherit",
});

const totalRawBytes = packagedFiles.reduce((acc, f) => acc + f.size, 0);
const zipBytes = statSync(ZIP_PATH).size;
const sha256 = createHash("sha256").update(readFileSync(ZIP_PATH)).digest("hex");

console.log("\n=== Zhihu AI Works Package Inventory ===");
for (const file of packagedFiles) {
  const kb = (file.size / 1024).toFixed(1).padStart(8);
  console.log(`  ${TOP_FOLDER}/${file.rel.padEnd(36)} ${kb} KB`);
}
console.log("----------------------------------------");
console.log(`Files count      : ${packagedFiles.length} (${packagedGlbs.length} GLBs)`);
console.log(`Uncompressed size: ${(totalRawBytes / 1048576).toFixed(2)} MB (${totalRawBytes} bytes)`);
console.log(`ZIP archive path : ${path.relative(ROOT, ZIP_PATH)}`);
console.log(`ZIP archive size : ${(zipBytes / 1048576).toFixed(2)} MB (${zipBytes} bytes)`);
console.log(`ZIP SHA-256      : ${sha256}`);
console.log(`Zero /aholo/     : ${aholoHits.length === 0 ? "PASS (0 hits)" : `WARN (${aholoHits.length} file(s))`}`);
