import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/cloudDb";

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export async function GET(request: NextRequest, context: { params: Promise<{ fileId: string }> }) {
  const { fileId } = await context.params;
  const safeId = decodeURIComponent(fileId).split("/").pop() ?? "";
  const db = await getDb();
  const meta = await db.prepare("SELECT name, mime_type, size FROM files WHERE id = ?").bind(safeId).first<{ name: string; mime_type: string; size: number }>();
  if (!meta) return new NextResponse("Not found", { status: 404 });
  const { results } = await db.prepare("SELECT data FROM file_chunks WHERE file_id = ? ORDER BY chunk_index ASC").bind(safeId).all<{ data: string }>();
  const chunks = (results ?? []).map((row) => fromBase64(row.data));
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  const fileName = request.nextUrl.searchParams.get("name") || meta.name || safeId;
  const mimeType = request.nextUrl.searchParams.get("type") || meta.mime_type || "application/octet-stream";
  const range = request.headers.get("range");
  const headers: Record<string, string> = {
    "Content-Type": mimeType,
    "Accept-Ranges": "bytes",
    "Content-Disposition": `inline; filename="${fileName.replace(/"/g, "")}"`,
    "Cache-Control": "public, max-age=31536000, immutable",
  };
  if (range && total > 0) {
    const match = /bytes=(\d*)-(\d*)/.exec(range);
    if (match) {
      const start = match[1] ? Number.parseInt(match[1], 10) : 0;
      const end = match[2] ? Math.min(Number.parseInt(match[2], 10), total - 1) : total - 1;
      if (Number.isFinite(start) && Number.isFinite(end) && start <= end && start < total) {
        const slice = bytes.subarray(start, end + 1);
        return new NextResponse(slice, { status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${total}`, "Content-Length": String(slice.length) } });
      }
    }
  }
  return new NextResponse(bytes, { status: 200, headers: { ...headers, "Content-Length": String(total) } });
}
