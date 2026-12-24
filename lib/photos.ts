/**
 * Real photos for the public page, served by Pexels (free licence, no credit required).
 * The licence does not allow presenting the people in them as patients or endorsers of the
 * clinic, so captions describe the scene only. `page` is where each photo can be checked.
 * To use your own photo, put it in public/images and set `src` to "/images/your-file.jpg".
 */
export const PHOTOS = {
  focus: { src: pexels(12474260), page: "https://www.pexels.com/photo/a-close-up-shot-of-a-man-touching-his-head-12474260/" },
  examine: { src: pexels(29648642), page: "https://www.pexels.com/photo/dermatology-treatment-session-in-clinic-29648642/" },
  donor: { src: pexels(6487911), page: "https://www.pexels.com/photo/mans-close-crop-hairstyle-6487911/" },
  written: { src: pexels(39192334), page: "https://www.pexels.com/photo/doctor-discussing-medical-report-with-patient-39192334/" },
  dhi: { src: pexels(21810006), page: "https://www.pexels.com/photo/surgeon-operating-on-a-patient-head-21810006/" },
  fue: { src: pexels(27138343), page: "https://www.pexels.com/photo/a-person-in-gloves-is-cutting-a-piece-of-bread-27138343/" },
  prp: { src: pexels(38068749), page: "https://www.pexels.com/photo/laboratory-test-tubes-with-blood-samples-in-holder-38068749/" },
  density: { src: pexels(37825462), page: "https://www.pexels.com/photo/side-profile-of-thoughtful-man-in-white-shirt-37825462/" },
  theatre: { src: pexels(20845681), page: "https://www.pexels.com/photo/photo-of-a-man-getting-a-hair-transplant-surgery-20845681/" },
} as const;

/** One published before/after pair in a single file. CC BY-SA asks for the credit shown under it. */
export const RESULT_PHOTO = {
  src: "https://upload.wikimedia.org/wikipedia/commons/9/9b/H%C3%A5rtransplantation.jpg",
  width: 800,
  height: 398,
  author: "Akaciamedical",
  page: "https://commons.wikimedia.org/wiki/File:H%C3%A5rtransplantation.jpg",
  license: "CC BY-SA 4.0",
  licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
} as const;

export type PhotoName = keyof typeof PHOTOS;

function pexels(id: number): string {
  return `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg`;
}
