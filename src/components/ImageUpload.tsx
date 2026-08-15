"use client";

import { useRef, useState } from "react";
import { Button } from "./ui";
import { ProductImage } from "./ProductImage";

const MAX_EDGE = 800;

/**
 * Shrink on the client before uploading — a phone photo goes from several MB
 * to ~100KB, which keeps the data folder small and the product grid fast.
 */
async function shrink(file: File): Promise<Blob> {
  if (file.type === "image/gif") return file; // resizing would drop the animation

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;

  // Flatten onto white so transparent PNGs don't turn black as JPEG.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.85),
  );
  return blob ?? file;
}

export function ImageUpload({
  value,
  name,
  onChange,
  onError,
}: {
  value: string | null;
  /** Product name — drives the placeholder when there is no photo yet. */
  name: string;
  onChange: (image: string | null) => void;
  onError: (message: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return onError("ກະລຸນາເລືອກໄຟລ໌ຮູບ");

    setBusy(true);
    try {
      const blob = await shrink(file);
      const body = new FormData();
      body.append("file", blob, blob.type === "image/gif" ? "photo.gif" : "photo.jpg");

      const res = await fetch("/api/uploads", { method: "POST", body });
      const data = (await res.json().catch(() => null)) as
        | { image?: string; error?: string }
        | null;

      if (!res.ok || !data?.image) throw new Error(data?.error ?? "ອັບໂຫຼດຮູບບໍ່ສຳເລັດ");
      onChange(data.image);
    } catch (err) {
      onError((err as Error).message);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
      if (cameraRef.current) cameraRef.current.value = "";
    }
  }

  return (
    <div className="flex items-start gap-3">
      <ProductImage
        src={value}
        name={name || "?"}
        className="h-24 w-24 shrink-0 border border-slate-200 text-2xl"
        rounded="rounded-xl"
      />

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium text-slate-700">ຮູບສິນຄ້າ</span>

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
          >
            {busy ? "ກຳລັງອັບໂຫຼດ..." : value ? "ປ່ຽນຮູບ" : "🖼️ ເລືອກຮູບ"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={() => cameraRef.current?.click()}
          >
            📷 ຖ່າຍຮູບ
          </Button>
          {value && (
            <Button type="button" variant="danger" disabled={busy} onClick={() => onChange(null)}>
              ລຶບຮູບ
            </Button>
          )}
        </div>

        <span className="text-xs text-slate-500">JPG, PNG ຫຼື WEBP · ຫຍໍ້ຂະໜາດໃຫ້ອັດຕະໂນມັດ</span>
      </div>
    </div>
  );
}
