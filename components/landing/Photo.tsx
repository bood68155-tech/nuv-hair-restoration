"use client";

import Image, { type ImageLoaderProps, type ImageProps } from "next/image";
import { PHOTOS, type PhotoName } from "@/lib/photos";

/** Pexels resizes on its own servers, so the browser asks it directly for the width it needs. */
function pexelsLoader({ src, width }: ImageLoaderProps): string {
  return `${src}?auto=compress&cs=tinysrgb&w=${width}`;
}

export function Photo({ name, alt, ...props }: Omit<ImageProps, "src" | "loader"> & { name: PhotoName }) {
  const src: string = PHOTOS[name].src;
  return <Image {...props} src={src} alt={alt} loader={src.startsWith("https://images.pexels.com/") ? pexelsLoader : undefined} />;
}
