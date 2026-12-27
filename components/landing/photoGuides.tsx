import type { ReactNode } from "react";
import type { PhotoAngle } from "@/lib/clinicRecords";

/** Line guides for how to hold the phone. The dashed part is the area the doctor reads. */
export const GUIDES: Record<PhotoAngle, ReactNode> = {
  front: <><path d="M30 50c0-19 13-31 30-31s30 12 30 31v14c0 20-14 35-30 35S30 84 30 64Z" /><path d="M43 62h9M68 62h9M60 64v10M52 84h16" /><path strokeDasharray="4 4" d="M31 46c5-10 12-12 18-9 8 3 15 3 22 0 6-3 13-1 18 9" /></>,
  top: <><ellipse cx="60" cy="60" rx="30" ry="39" /><path d="M54 21l6-7 6 7M30 58c-5 0-6 10-1 13M90 58c5 0 6 10 1 13" /><ellipse strokeDasharray="4 4" cx="60" cy="62" rx="17" ry="24" /></>,
  left: <path d="M78 101V86c10-7 14-17 14-29 0-22-14-37-34-37-18 0-29 11-30 28l-7 15 7 3v9c0 7 4 10 12 9v17M62 56c6-3 11 1 10 7-1 5-5 8-8 8" />,
  right: <path d="M42 101V86C32 79 28 69 28 57c0-22 14-37 34-37 18 0 29 11 30 28l7 15-7 3v9c0 7-4 10-12 9v17M58 56c-6-3-11 1-10 7 1 5 5 8 8 8" />,
  donor: <><path d="M45 101V90C34 83 29 71 29 56c0-22 13-36 31-36s31 14 31 36c0 15-5 27-16 34v11" /><path d="M29 54c-6-2-7 11 0 13M91 54c6-2 7 11 0 13" /><path strokeDasharray="4 4" d="M36 58h48c0 13-7 22-13 25H49c-6-3-13-12-13-25Z" /></>,
};
