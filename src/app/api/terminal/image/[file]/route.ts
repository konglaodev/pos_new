import { requireApiShop } from "@/lib/auth";
import { contentTypeFor, readUpload } from "@/lib/uploads";
import { preflight, withCors } from "@/lib/cors";
import { fail } from "@/lib/api";

export const dynamic = "force-dynamic";

export const OPTIONS = preflight;

/**
 * Product photo for the till. Bearer-authenticated, so the tablet fetches it
 * with fetch() and turns it into a blob URL rather than putting it in an <img
 * src> — that keeps the session token out of URLs and server logs entirely.
 */
export async function GET(req: Request, { params }: { params: Promise<{ file: string }> }) {
  try {
    const user = await requireApiShop("sell");
    const bytes = readUpload(user.shop.code, (await params).file);
    if (!bytes) return withCors(new Response("Not found", { status: 404 }), req);

    return withCors(
      new Response(new Uint8Array(bytes), {
        headers: {
          "Content-Type": contentTypeFor((await params).file),
          "Cache-Control": "private, max-age=31536000, immutable",
        },
      }),
      req,
    );
  } catch (err) {
    return withCors(fail(err), req);
  }
}
