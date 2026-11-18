// Minimal Aholo open-platform client: OUS image upload + Lux3D generation tasks.
// Docs: https://labs.aholo3d.cn/api-docs/openapi.json
import { createHash } from "node:crypto";

const BASE = process.env.AHOLO_BASE_URL || "https://api.aholo3d.cn";

function key(): string {
  const k = process.env.AHOLO_API_KEY;
  if (!k) throw new Error("AHOLO_API_KEY 未配置");
  return k;
}

interface Envelope<T> {
  c: string | null;
  m: string | null;
  d: T | null;
  f: unknown;
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(BASE + path, {
    ...init,
    headers: {
      Authorization: key(), // no "Bearer " prefix
      "content-type": "application/json",
      ...(init.headers || {}),
    },
    signal: AbortSignal.timeout(30_000),
  });
  const body = (await res.json().catch(() => null)) as Envelope<T> | null;
  if (!res.ok || !body) throw new AholoError(`HTTP ${res.status}`, String(res.status));
  if (body.c !== "0") throw new AholoError(body.m || "Aholo 请求失败", body.c || "unknown");
  return body.d as T;
}

export class AholoError extends Error {
  constructor(message: string, public code: string) {
    super(message);
  }
}

/** Upload a small image (≤ OUS blockSize) and return its public URL. */
export async function uploadImage(buf: Buffer, mime: string): Promise<string> {
  const res = await fetch(BASE + "/asset/v1/token", {
    headers: { Authorization: key() },
    signal: AbortSignal.timeout(15_000),
  });
  const tok = (await res.json()) as { ousToken: string; globalDomain: string; blockSize: number };
  if (!tok?.ousToken) throw new AholoError("获取上传凭证失败", "upload_token");
  if (buf.length > tok.blockSize) throw new AholoError("图片过大，请压缩后再试", "too_large");

  const md5 = createHash("md5").update(buf).digest("hex");
  const form = new FormData();
  form.append("md5", md5);
  const ext = mime === "image/png" ? "png" : "jpg";
  form.append("file", new Blob([new Uint8Array(buf)], { type: "application/octet-stream" }), `photo.${ext}`);
  const up = await fetch(tok.globalDomain + "/ous/api/v2/single/upload", {
    method: "POST",
    headers: { "ous-token-v2": tok.ousToken },
    body: form,
    signal: AbortSignal.timeout(30_000),
  });
  const upBody = (await up.json()) as Envelope<{ taskId: string }>;
  if (upBody.c !== "0") throw new AholoError(upBody.m || "上传失败", "upload");

  for (let i = 0; i < 40; i++) {
    await sleep(300);
    const st = await fetch(tok.globalDomain + "/ous/api/v2/upload/status", {
      headers: { "ous-token-v2": tok.ousToken },
      signal: AbortSignal.timeout(10_000),
    });
    const sb = (await st.json()) as Envelope<{ status: number; url?: string; errorMsg?: string }>;
    if (sb.d?.status === 5 && sb.d.url) return sb.d.url;
    if (sb.d?.errorMsg) throw new AholoError(sb.d.errorMsg, "upload");
  }
  throw new AholoError("上传超时", "upload_timeout");
}

const GEN_OPTS = { version: "G1-Turbo", outputFormat: ["glb"], faceCount: 30000, enablePbr: true };

export async function createImgTo3d(img: string): Promise<number> {
  return call<number>("/lux3d/v1/generate/img-to-3d/task/create", {
    method: "POST",
    body: JSON.stringify({ img, ...GEN_OPTS }),
  });
}

export async function createTextTo3d(prompt: string, faceCount = 30000): Promise<number> {
  return call<number>("/lux3d/v1/generate/text-to-3d/task/create", {
    method: "POST",
    body: JSON.stringify({ prompt, style: "photorealistic", ...GEN_OPTS, faceCount }),
  });
}

export interface TaskResult {
  status: number; // 0 init, 1 running, 3 ok, 4 failed, 6 cancelled
  outputs?: { content: string | null }[];
}

export async function getTask(taskid: number): Promise<TaskResult> {
  return call<TaskResult>(`/lux3d/v1/generate/task/get?taskid=${taskid}`);
}

/** Download a result file returned by Aholo (URLs expire after ~2h). */
export async function download(url: string, maxBytes = 80 * 1024 * 1024): Promise<Buffer> {
  const u = new URL(url);
  if (u.protocol !== "https:") throw new Error("只接受 https 结果地址");
  const res = await fetch(u, { redirect: "follow", signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new Error(`下载失败 HTTP ${res.status}`);
  const len = Number(res.headers.get("content-length") || 0);
  if (len > maxBytes) throw new Error("结果文件过大");
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > maxBytes) throw new Error("结果文件过大");
  return buf;
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
