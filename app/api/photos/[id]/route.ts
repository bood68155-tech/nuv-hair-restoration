import { ApiException, handleRouteError, parseWith } from "@/lib/api";
import { getSql } from "@/lib/db";
import { idQuerySchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** GET /api/photos/:id — the image itself, for signed-in staff only (see proxy.ts). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = parseWith(idQuerySchema, await params);
    const rows = await getSql()`SELECT encode(image, 'base64') AS image FROM clinic_photos WHERE id = ${id}`;
    if (rows.length === 0) throw new ApiException(404, "Photo not found.");
    return new Response(Buffer.from(String(rows[0].image), "base64"), {
      headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
