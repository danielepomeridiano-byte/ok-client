import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/cloudDb";
import type { SharedAttachment } from "@/lib/sharedStore";

const CHUNK_SIZE = 400_000;
const MAX_FILE_SIZE = 25 * 1024 * 1024;

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const files = formData.getAll("files");
    if (!files || files.length === 0) return NextResponse.json({ attachments: [] });
    const db = await getDb();
    const attachments: SharedAttachment[] = [];
    for (const entry of files) {
      if (!(entry instanceof File)) continue;
      if (entry.size > MAX_FILE_SIZE) {
        return NextResponse.json({ error: `File troppo grande: ${entry.name} (max 25 MB).` }, { status: 413 });
      }
      const bytes = new Uint8Array(await entry.arrayBuffer());
      const safeName = entry.name.replace(/[^a-zA-Z0-9._-]/g, "_") || "file";
      const fileId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}`;
      const mimeType = entry.type || "application/octet-stream";
      const statements = [
        db.prepare("INSERT INTO files (id, name, mime_type, size) VALUES (?, ?, ?, ?)").bind(fileId, entry.name, mimeType, entry.size),
      ];
      for (let offset = 0, index = 0; offset < bytes.length || index === 0; offset += CHUNK_SIZE, index += 1) {
        statements.push(db.prepare("INSERT INTO file_chunks (file_id, chunk_index, data) VALUES (?, ?, ?)").bind(fileId, index, toBase64(bytes.subarray(offset, offset + CHUNK_SIZE))));
        if (bytes.length === 0) break;
      }
      await db.batch(statements);
      attachments.push({ id: fileId, name: entry.name, mimeType, size: entry.size, url: `/api/messaging/files/${encodeURIComponent(fileId)}?name=${encodeURIComponent(entry.name)}&type=${encodeURIComponent(mimeType)}` });
    }
    return NextResponse.json({ attachments });
  } catch (error) {
    console.error("upload error", error);
    return NextResponse.json({ error: "Errore durante il caricamento degli allegati." }, { status: 500 });
  }
}
