import { eq } from "drizzle-orm";
import { db } from "@/db";
import { media } from "@/db/schema";

/**
 * Serves files uploaded from the admin panel. The URL may carry the original
 * extension (/api/media/12.pdf) so downloads keep a sensible name; only the
 * number matters. Uploads are never edited in place, so they cache forever.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const numericId = Number.parseInt(id, 10);
  if (!Number.isFinite(numericId) || numericId <= 0) return new Response("Not found", { status: 404 });

  const [row] = await db.select().from(media).where(eq(media.id, numericId)).limit(1);
  if (!row) return new Response("Not found", { status: 404 });

  return new Response(new Uint8Array(row.data), {
    headers: {
      "Content-Type": row.contentType,
      "Content-Length": String(row.data.length),
      "Content-Disposition": `inline; filename="${row.filename.replace(/"/g, "")}"`,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
