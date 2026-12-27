/** Longest side of a stored photo. Enough to read a hairline, small enough for a phone connection. */
const LONG_SIDE = 1200;

/** Redraws a photo as a small JPEG in the browser. This also drops its location and camera data. */
export async function shrinkPhoto(file: File): Promise<{ url: string; base64: string }> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  for (const [side, quality] of [[LONG_SIDE, 0.82], [900, 0.72], [700, 0.6]]) {
    const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) break;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL("image/jpeg", quality);
    const base64 = url.slice(url.indexOf(",") + 1);
    if (url.startsWith("data:image/jpeg") && base64.length < 680_000) {
      bitmap.close();
      return { url, base64 };
    }
  }
  bitmap.close();
  throw new Error("Could not read the photo.");
}
