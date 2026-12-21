import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import {
  UPLOADS_DIR,
  ensureUploadsDir,
  type SharedAttachment,
} from "@/lib/sharedStore";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const files = formData.getAll("files");
    if (!files || files.length === 0) {
      return NextResponse.json({ attachments: [] });
    }

    ensureUploadsDir();
    const attachments: SharedAttachment[] = [];

    for (const entry of files) {
      if (!(entry instanceof File)) continue;
      const bytes = Buffer.from(await entry.arrayBuffer());
      const safeName = entry.name.replace(/[^a-zA-Z0-9._-]/g, "_") || "file";
      const fileId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}`;
      const diskPath = path.join(UPLOADS_DIR, fileId);
      fs.writeFileSync(diskPath, bytes);

      attachments.push({
        id: fileId,
        name: entry.name,
        mimeType: entry.type || "application/octet-stream",
        size: entry.size,
        url: `/api/messaging/files/${encodeURIComponent(fileId)}?name=${encodeURIComponent(entry.name)}&type=${encodeURIComponent(entry.type || "application/octet-stream")}`,
      });
    }

    return NextResponse.json({ attachments });
  } catch {
    return NextResponse.json(
      { error: "Errore durante il caricamento degli allegati." },
      { status: 500 }
    );
  }
}
