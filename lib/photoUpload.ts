import { z } from "zod";
import { PHOTO_ANGLES } from "@/lib/clinicRecords";

/** The browser shrinks every photo before sending, so anything larger is not ours. */
const MAX_BASE64 = 700_000;

/** Base64 of a JPEG: the first bytes are checked, not only the label. */
export const jpegSchema = z
  .string()
  .max(MAX_BASE64, "The photo is too large.")
  .regex(/^\/9j\/[A-Za-z0-9+/]+={0,2}$/, "The photo must be a JPEG.");

export const angleSchema = z.enum(PHOTO_ANGLES);
