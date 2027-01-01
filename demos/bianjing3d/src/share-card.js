// Only sample the WebGL surface in the render callback, before buffer discard.
// Keep the arch and boat in frame on both portrait and landscape screens.
export function captureBridgeFrame(source) {
  const frame = document.createElement("canvas");
  // A wide crop of a phone screen would cut off both the arch and the hull.
  const portrait = source.width < source.height;
  frame.width = portrait ? Math.round(560 * source.width / (source.height * 0.72)) : 900;
  frame.height = 560;
  const ctx = frame.getContext("2d");
  const scale = Math.max(frame.width / source.width, frame.height / source.height);
  const w = frame.width / scale, h = frame.height / scale;
  ctx.drawImage(source, (source.width - w) / 2, (source.height - h) * 0.16, w, h, 0, 0, frame.width, frame.height);
  return frame;
}

const SONG = '"Songti SC", "STSong", "SimSun", "Noto Serif CJK SC", serif';
const KAI = '"Kaiti SC", "STKaiti", "KaiTi", ' + SONG;
const RED = "#a53222", INK = "#302210", TEA = "#755532";

function silk(ctx, width, height) {
  const shade = ctx.createRadialGradient(520, 720, 100, 520, 750, 1060);
  shade.addColorStop(0, "#fff3d4");
  shade.addColorStop(0.74, "#eedbb1");
  shade.addColorStop(1, "#d6b47e");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);
  // Fixed seed for reproducible linen grain, without a texture asset.
  let seed = 117;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  ctx.fillStyle = "rgba(110,73,34,.06)";
  for (let x = 0; x < width; x += 4) ctx.fillRect(x, 0, 1, height);
  for (let y = 0; y < height; y += 3) ctx.fillRect(0, y, width, 1);
  for (let i = 0; i < 26000; i++) {
    ctx.fillRect(width * rand(), height * rand(), 2 + rand() * 10, 1 + rand());
  }
}

export function createShareCard({ frame, level, metrics, attempts, stars, passed, title, verdict }) {
  const paper = document.createElement("canvas");
  paper.width = 1080;
  paper.height = 1620;
  const ctx = paper.getContext("2d");
  if (!ctx || !frame) throw new Error("缺少画面");
  silk(ctx, paper.width, paper.height);
  const text = (str, x, y, size, color = INK, font = SONG, max = 900) => {
    ctx.fillStyle = color;
    ctx.font = `bold ${size}px ${font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(str, x, y, max);
  };
  const border = (x, y, w, h, weight, color = RED) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.strokeRect(x, y, w, h);
  };
  const rule = (y) => {
    ctx.fillStyle = "#a47c4e";
    ctx.fillRect(90, y, 900, 2);
  };
  border(36, 36, 1008, 1548, 7);
  border(49, 49, 982, 1522, 2);
  for (const x of [61, 981]) for (const y of [61, 1521]) {
    border(x, y, 38, 38, 4);
    border(x + 8, y + 8, 22, 22, 3);
  }
  text("汴 京  ·  汴 河 漕 运", 540, 109, 32, TEA);
  text("虹桥通航文牒", 540, 201, 98, INK, KAI);
  border(82, 288, 916, 576, 4, TEA);
  const inset = (900 - frame.width) / 2;
  ctx.drawImage(frame, 90 + inset, 296, frame.width, 560);
  if (inset > 0) {
    border(90 + inset, 296, frame.width, 560, 2, TEA);
    ["虹桥一桅低", "汴水千帆过"].forEach((line, i) => {
      const x = i ? 990 - inset / 2 : 90 + inset / 2;
      [...line].forEach((ch, j) => text(ch, x, 392 + j * 92, Math.min(55, inset * 0.7), TEA, KAI));
    });
  }
  text(`${level.name}   ·   ${verdict}`, 540, 916, 38, RED);
  text(title, 540, 1016, 76, INK, KAI, 590);
  text("★".repeat(stars) + "☆".repeat(3 - stars), 540, 1090, 46, RED);
  // The hidden round rewards a correct prediction even when the boat stops.
  // Only stamp a passage when both the voyage and the challenge succeeded.
  ctx.save();
  ctx.translate(870, 1038);
  ctx.rotate(-0.12);
  border(-85, -58, 170, 116, 8);
  border(-75, -48, 150, 96, 3);
  text(metrics.replayPhase === "passed" && passed ? "通航" : passed ? "明鉴" : "复验", 0, 4, 64, RED, KAI);
  ctx.restore();
  rule(1150);
  const water = (metrics.deltaWater > 0 ? "+" : "") + metrics.deltaWater.toFixed(2) + " m";
  const cells = [
    ["汴河水位", water], ["落桅角", metrics.mastFoldDeg + "°"],
    ["木肋净空", metrics.clearanceDisplay], ["挑战次数", attempts + " 次"],
  ];
  cells.forEach(([label, value], i) => {
    const x = 202.5 + 225 * i;
    text(label, x, 1204, 32, TEA);
    text(value, x, 1275, 46, INK, SONG, 206);
  });
  rule(1330);
  text("挑战码   " + level.code, 540, 1404, 43, INK);
  text("三维模型实验 · 汴京清明 v4", 540, 1500, 33, TEA);
  return paper.toDataURL("image/png");
}
