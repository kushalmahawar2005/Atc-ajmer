import { NextResponse } from "next/server";
import { db } from "@/db";
import { media } from "@/db/schema";
import { getSession } from "@/lib/admin/session";
import { ensureContent } from "@/lib/content/bootstrap";

const LIMITS: Record<string, number> = {
  "image/png": 8,
  "image/jpeg": 8,
  "image/webp": 8,
  "image/gif": 8,
  "image/avif": 8,
  "application/pdf": 40,
};

/** Admin-only upload. Returns the public URL the file is served from. */
export async function POST(request: Request) {
  if (!(await getSession())) {
    return NextResponse.json({ error: "Please log in again." }, { status: 401 });
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file received." }, { status: 400 });
  }

  const limitMb = LIMITS[file.type];
  if (!limitMb) {
    return NextResponse.json({ error: "Only images (PNG, JPG, WebP) and PDFs are allowed." }, { status: 415 });
  }
  if (file.size > limitMb * 1024 * 1024) {
    return NextResponse.json({ error: `File is larger than ${limitMb} MB.` }, { status: 413 });
  }

  await ensureContent();
  const data = Buffer.from(await file.arrayBuffer());
  const filename = file.name.replace(/[^\w.\- ]+/g, "").slice(0, 200) || "upload";
  const [row] = await db
    .insert(media)
    .values({ filename, contentType: file.type, size: file.size, data })
    .returning({ id: media.id });

  const ext = filename.includes(".") ? filename.slice(filename.lastIndexOf(".")) : "";
  return NextResponse.json({ url: `/api/media/${row.id}${ext.toLowerCase()}` });
}
