/* eslint-disable @next/next/no-img-element */

/** Uploads are already resized client-side, so a plain <img> is enough here. */

const PALETTE = [
  "bg-rose-100 text-rose-700",
  "bg-amber-100 text-amber-700",
  "bg-emerald-100 text-emerald-700",
  "bg-sky-100 text-sky-700",
  "bg-violet-100 text-violet-700",
  "bg-teal-100 text-teal-700",
];

/** Stable colour per product so the same item always looks the same. */
function toneFor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

export function imageUrl(image: string | null | undefined): string | null {
  return image ? `/api/uploads/${image}` : null;
}

export function ProductImage({
  src,
  name,
  className = "",
  rounded = "rounded-lg",
}: {
  src: string | null | undefined;
  name: string;
  /** Sizing classes, e.g. "h-12 w-12" or "aspect-square w-full". */
  className?: string;
  rounded?: string;
}) {
  const url = imageUrl(src);

  if (url) {
    return (
      <img
        src={url}
        alt={name}
        loading="lazy"
        className={`bg-slate-100 object-cover ${rounded} ${className}`}
      />
    );
  }

  return (
    <div
      aria-hidden
      className={`grid place-items-center font-bold ${toneFor(name)} ${rounded} ${className}`}
    >
      <span className="text-[1.4em] leading-none opacity-80">{name.trim().charAt(0) || "?"}</span>
    </div>
  );
}
