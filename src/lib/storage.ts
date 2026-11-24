import "server-only";
import path from "node:path";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { del, get, put } from "@vercel/blob";

/**
 * Audio storage with two backends:
 *  - Vercel Blob (PRIVATE store) when BLOB_READ_WRITE_TOKEN is set — required on Vercel,
 *    whose filesystem doesn't persist. Files are never public: they're served through our
 *    API routes, which check ownership first.
 *  - Local disk (DATA_DIR) otherwise — development and Docker/Coolify with a volume.
 */
const useBlob = () => !!process.env.BLOB_READ_WRITE_TOKEN;

export const clipKey = (id: string, ext: "wav" | "mp3") => `clips/${id}.${ext}`;
export const sampleKey = (name: string) => `samples/${name}.mp3`;

// Runtime data folder (a mounted volume) — not part of the build output.
const local = (key: string) => path.join(path.resolve(/*turbopackIgnore: true*/ process.env.DATA_DIR || "./data"), key);

function assertWritableHost() {
  if (process.env.VERCEL && !useBlob()) {
    throw new Error("BLOB_READ_WRITE_TOKEN is not set. On Vercel, connect a Blob store (private) to this project.");
  }
}

export async function save(key: string, data: Uint8Array, contentType: string) {
  assertWritableHost();
  if (useBlob()) {
    await put(key, Buffer.from(data), { access: "private", contentType, addRandomSuffix: false, allowOverwrite: true });
    return;
  }
  const file = local(key);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, data);
}

export async function read(key: string): Promise<Buffer | null> {
  if (useBlob()) {
    try {
      const res = await get(key, { access: "private" });
      if (!res || res.statusCode !== 200 || !res.stream) return null;
      return Buffer.from(await new Response(res.stream).arrayBuffer());
    } catch (e) {
      if (e instanceof Error && /not.?found/i.test(e.message)) return null;
      throw e;
    }
  }
  try {
    return await readFile(local(key));
  } catch {
    return null;
  }
}

export async function exists(key: string) {
  if (useBlob()) return (await read(key)) !== null;
  try {
    return (await stat(local(key))).isFile();
  } catch {
    return false;
  }
}

export async function remove(...keys: string[]) {
  if (!keys.length) return;
  if (useBlob()) {
    await del(keys).catch((e) => console.error("[storage:del]", e));
    return;
  }
  await Promise.all(keys.map((k) => rm(local(k), { force: true })));
}

/**
 * Serves stored audio with HTTP Range support, so the player can seek
 * (and mobile browsers, which require ranges for <audio>, can play it).
 */
export async function serveAudio(
  req: Request,
  key: string,
  type: string,
  opts: { downloadName?: string; cache?: string; data?: Buffer } = {},
): Promise<Response> {
  const data = opts.data ?? (await read(key));
  if (!data) return new Response("Not found", { status: 404 });
  const size = data.length;
  const headers: Record<string, string> = {
    "Content-Type": type,
    "Accept-Ranges": "bytes",
    "Cache-Control": opts.cache ?? "private, max-age=3600",
  };
  if (opts.downloadName) headers["Content-Disposition"] = `attachment; filename="${opts.downloadName}"`;

  const m = req.headers.get("range")?.match(/bytes=(\d*)-(\d*)/);
  if (m) {
    let start = m[1] ? parseInt(m[1], 10) : 0;
    let end = m[2] ? parseInt(m[2], 10) : size - 1;
    if (!m[1] && m[2]) {
      start = Math.max(0, size - parseInt(m[2], 10));
      end = size - 1;
    }
    if (start >= size || end < start) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    end = Math.min(end, size - 1);
    const chunk = data.subarray(start, end + 1);
    return new Response(new Uint8Array(chunk), {
      status: 206,
      headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(chunk.length) },
    });
  }
  return new Response(new Uint8Array(data), { status: 200, headers: { ...headers, "Content-Length": String(size) } });
}
