import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { UPLOADS_DIR } from "@/lib/sharedStore";

const EXT_MIME_MAP: Record<string, string> = {
  ".webm": "audio/webm",
  ".m4a": "audio/mp4",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".pdf": "application/pdf",
};

function resolveMimeType(rawType: string | null, fileName: string): string {
  if (rawType && rawType !== "application/octet-stream") {
    return rawType;
  }
  const ext = path.extname(fileName).toLowerCase();
  return EXT_MIME_MAP[ext] || rawType || "application/octet-stream";
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ fileId: string }> }
) {
  const { fileId } = await context.params;
  const safeId = path.basename(decodeURIComponent(fileId));
  const diskPath = path.join(UPLOADS_DIR, safeId);

  if (!fs.existsSync(diskPath)) {
    return new NextResponse("Not found", { status: 404 });
  }

  const stat = fs.statSync(diskPath);
  const fileSize = stat.size;
  const fileName = request.nextUrl.searchParams.get("name") || safeId;
  const mimeType = resolveMimeType(
    request.nextUrl.searchParams.get("type"),
    fileName
  );
  const safeDispositionName = fileName.replace(/"/g, "");
  const rangeHeader = request.headers.get("range");

  if (rangeHeader && fileSize > 0) {
    const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
    if (match) {
      const start = match[1] ? Number.parseInt(match[1], 10) : 0;
      const end = match[2]
        ? Math.min(Number.parseInt(match[2], 10), fileSize - 1)
        : fileSize - 1;

      if (Number.isFinite(start) && Number.isFinite(end) && start <= end && start < fileSize) {
        const chunkSize = end - start + 1;
        const fd = fs.openSync(diskPath, "r");
        try {
          const chunk = Buffer.alloc(chunkSize);
          fs.readSync(fd, chunk, 0, chunkSize, start);
          return new NextResponse(chunk, {
            status: 206,
            headers: {
              "Content-Type": mimeType,
              "Content-Range": `bytes ${start}-${end}/${fileSize}`,
              "Accept-Ranges": "bytes",
              "Content-Length": String(chunkSize),
              "Content-Disposition": `inline; filename="${safeDispositionName}"`,
              "Cache-Control": "public, max-age=31536000, immutable",
            },
          });
        } finally {
          fs.closeSync(fd);
        }
      }
    }
  }

  const buffer = fs.readFileSync(diskPath);
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": mimeType,
      "Accept-Ranges": "bytes",
      "Content-Length": String(fileSize),
      "Content-Disposition": `inline; filename="${safeDispositionName}"`,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
