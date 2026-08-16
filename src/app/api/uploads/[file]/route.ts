import { readUpload } from "@/lib/uploads";
import { getCurrentUser } from "@/lib/auth";

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  // Photos are read from the caller's own shop folder, so a filename guessed
  // from another shop simply isn't there. <img> requests carry the session
  // cookie automatically, so this stays transparent to the pages.
  const user = await getCurrentUser();
  if (!user?.shop) return new Response("Unauthorized", { status: 401 });

  const { file } = await params;
  const image = await readUpload(user.shop.id, file);
  if (!image) return new Response("Not found", { status: 404 });

  return new Response(new Uint8Array(image.bytes), {
    headers: {
      "Content-Type": image.contentType,
      // Filenames are random and never reused, so these are safe to cache hard.
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
