// 压缩模型包给网页用：丢掉场景里用不到的法线/金属度/粗糙度/自发光贴图，底色贴图缩小并转 WebP，几何用 meshopt 压缩。
// 默认模式（向后兼容）：人物 2048 WebP q85，其余 1024 WebP q85，meshopt medium（230MB -> 约 20MB）。
// 轻量模式（--lite）：人物+主角模型 1024 WebP q80，其余非主角 512 WebP q78，meshopt high（20MB -> 约 10MB）。
// 用法：
//   node tools/optimize-kit.mjs <原 GLB 目录> <输出目录> [--lite]
//   例：node tools/optimize-kit.mjs demos/bianjing3d/public/kit out/kit_lite --lite
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { prune, dedup, textureCompress, meshopt } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptDecoder } from "meshoptimizer";
import sharp from "sharp";
import { readdirSync, statSync, mkdirSync } from "node:fs";

const rawArgs = process.argv.slice(2);
const isLite = rawArgs.includes("--lite") || rawArgs.includes("--preset=zhihu-lite");
const posArgs = rawArgs.filter((a) => !a.startsWith("-"));
const [inDir, outDir] = posArgs;

if (!inDir || !outDir) {
  console.error("Usage: node tools/optimize-kit.mjs <inDir> <outDir> [--lite]");
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });

const HUMANS = ["porter", "scholar", "elder", "woman", "child", "soldier", "merchant", "monk"];
const HEROES = ["bridgeC", "boat", "gate", "tavern", "caililou"];

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    "meshopt.encoder": MeshoptEncoder,
    "meshopt.decoder": MeshoptDecoder,
  });

const files = readdirSync(inDir)
  .filter((x) => x.endsWith(".glb"))
  .sort();

console.log(
  `[optimize-kit] mode=${isLite ? "lite (hero/human 1024@q80, other 512@q78, meshopt=high)" : "default (human 2048@q85, other 1024@q85, meshopt=medium)"} files=${files.length}`,
);

let tin = 0;
let tout = 0;

for (const f of files) {
  const name = f.replace(/\.glb$/, "");
  const doc = await io.read(`${inDir}/${f}`);

  for (const m of doc.getRoot().listMaterials()) {
    m.setNormalTexture(null);
    m.setMetallicRoughnessTexture(null);
    m.setEmissiveTexture(null);
    m.setOcclusionTexture(null);
  }

  const isHi = isLite
    ? HUMANS.includes(name) || HEROES.includes(name)
    : HUMANS.includes(name);
  const resize = isLite
    ? (isHi ? [1024, 1024] : [512, 512])
    : (isHi ? [2048, 2048] : [1024, 1024]);
  const quality = isLite ? (isHi ? 80 : 78) : 85;
  const meshoptLevel = isLite ? "high" : "medium";

  await doc.transform(
    prune(),
    dedup(),
    textureCompress({
      encoder: sharp,
      targetFormat: "webp",
      resize,
      quality,
    }),
    prune(),
    meshopt({ encoder: MeshoptEncoder, level: meshoptLevel }),
  );

  await io.write(`${outDir}/${f}`, doc);

  const a = statSync(`${inDir}/${f}`).size;
  const b = statSync(`${outDir}/${f}`).size;
  tin += a;
  tout += b;
  console.log(
    name.padEnd(10),
    (a / 1048576).toFixed(2).padStart(6),
    "->",
    (b / 1048576).toFixed(2).padStart(6),
    "MB",
  );
}

console.log(
  "TOTAL".padEnd(10),
  (tin / 1048576).toFixed(2).padStart(6),
  "->",
  (tout / 1048576).toFixed(2).padStart(6),
  `MB (${tin} -> ${tout} bytes, -${(((tin - tout) / tin) * 100).toFixed(1)}%)`,
);
