// 压缩模型包给网页用：丢掉场景里用不到的法线/金属度/粗糙度/自发光贴图，底色贴图缩小并转 WebP，几何用 meshopt 压缩。
// 场景代码本来就只用底色贴图（且运行时缩到 1024 / 人物 2048），所以画面几乎不变；230MB -> 约 22MB。
// 用法：node tools/optimize-kit.mjs <原 GLB 目录> <输出目录>      例：node tools/optimize-kit.mjs demos/bianjing3d/public/kit out/kit_opt
// 依赖（devDependencies）：@gltf-transform/core @gltf-transform/extensions @gltf-transform/functions sharp meshoptimizer
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { prune, dedup, textureCompress, meshopt } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";
import { readdirSync, statSync, mkdirSync } from "node:fs";
const [,, inDir, outDir] = process.argv; mkdirSync(outDir, { recursive: true });
const HUMANS = ["porter","scholar","elder","woman","child","soldier","merchant","monk"];
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
let tin = 0, tout = 0;
for (const f of readdirSync(inDir).filter((x) => x.endsWith(".glb"))) {
  const name = f.replace(".glb", ""); const doc = await io.read(`${inDir}/${f}`);
  for (const m of doc.getRoot().listMaterials()) { m.setNormalTexture(null); m.setMetallicRoughnessTexture(null); m.setEmissiveTexture(null); m.setOcclusionTexture(null); }
  await doc.transform(prune(), dedup(), textureCompress({ encoder: sharp, targetFormat: "webp", resize: HUMANS.includes(name) ? [2048, 2048] : [1024, 1024], quality: 85 }), prune(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  await io.write(`${outDir}/${f}`, doc);
  const a = statSync(`${inDir}/${f}`).size, b = statSync(`${outDir}/${f}`).size; tin += a; tout += b;
  console.log(name.padEnd(10), (a/1048576).toFixed(1).padStart(6), "->", (b/1048576).toFixed(2).padStart(6), "MB");
}
console.log("TOTAL", (tin/1048576).toFixed(0), "->", (tout/1048576).toFixed(1), "MB");
