import type { Lang } from "@/lib/i18n";
import type { Doctor } from "@/types/clinic";

/**
 * Invented doctors for the demo. The portraits are Pexels stock models, so the page
 * labels them as demo profiles. Replace them in the Doctors tab before real use.
 */
export const DEMO_TEAM = [
  {
    license: "NUV-DEMO-01",
    replaces: "SCFHS-2012-4472",
    oldName: "د. ليان الحربي",
    photo: 5214958,
    ar: { name: "د. إيما ليندن", specialty: "زراعة الشعر وتصميم خط الشعر" },
    en: { name: "Dr. Emma Linden", specialty: "Hair transplant and hairline design" },
    years: 14,
    skills: ["تصميم خط الشعر", "DHI Sapphire", "ترميم الصدغين"],
    bio: "تقود د. إيما تصميم خط الشعر في نوف، وتقرأ اتجاه النمو قبل أي تدخل.",
  },
  {
    license: "NUV-DEMO-02",
    replaces: "SCFHS-2015-2089",
    oldName: "د. عمر الشمري",
    photo: 7108250,
    ar: { name: "د. لوكاس بيرغ", specialty: "الاستخراج الدقيق وترميم الشعر" },
    en: { name: "Dr. Lucas Berg", specialty: "Micro extraction and hair restoration" },
    years: 11,
    skills: ["FUE Micro", "إدارة المنطقة المانحة", "تغطية التاج"],
    bio: "يركّز د. لوكاس على الاستخراج الدقيق والحفاظ على كثافة المنطقة المانحة.",
  },
  {
    license: "NUV-DEMO-03",
    replaces: "SCFHS-2018-6631",
    oldName: "د. سارة العتيبي",
    photo: 7598696,
    ar: { name: "د. صوفي هارتلي", specialty: "علاجات البلازما وتساقط الشعر" },
    en: { name: "Dr. Sophie Hartley", specialty: "Plasma treatments and hair loss" },
    years: 8,
    skills: ["PRP Boost", "فحص فروة الرأس", "متابعة ما بعد العملية"],
    bio: "تشرف د. صوفي على برامج البلازما وتتابع التعافي حتى الشهر الثاني عشر.",
  },
  {
    license: "NUV-DEMO-04",
    replaces: null,
    oldName: null,
    photo: 7108279,
    ar: { name: "د. آنا فالك", specialty: "زراعة شعر النساء والحواجب" },
    en: { name: "Dr. Anna Falk", specialty: "Women’s hair and eyebrow transplant" },
    years: 9,
    skills: ["زراعة شعر النساء", "الحواجب", "الترقق المنتشر"],
    bio: "تهتم د. آنا بحالات الترقق لدى النساء وزراعة الحواجب.",
  },
] as const;

/** Where the face sits in the 4:5 crop of each portrait, and how far an avatar zooms in. */
const FACES: Record<string, { x: number; y: number; zoom: number }> = {
  "5214958": { x: 0.53, y: 0.22, zoom: 2.3 },
  "7108250": { x: 0.53, y: 0.28, zoom: 2.1 },
  "7598696": { x: 0.24, y: 0.27, zoom: 2 },
  "7108279": { x: 0.47, y: 0.13, zoom: 1.7 },
};

export function pexelsPortrait(id: number | string): string {
  return `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg`;
}

export function portraitFace(url: string) {
  const id = url.match(/pexels\.com\/photos\/(\d+)/)?.[1];
  return (id && FACES[id]) || { x: 0.5, y: 0.3, zoom: 1.2 };
}

/** Doctors are stored in Arabic; the demo team also has English names. */
export function doctorName(name: string, lang: Lang): string {
  return lang === "en" ? (DEMO_TEAM.find((item) => item.ar.name === name)?.en.name ?? name) : name;
}

export function localizeDoctor(doctor: Doctor, lang: Lang): Doctor {
  const match = DEMO_TEAM.find((item) => item.license === doctor.license_number && item.ar.name === doctor.full_name);
  if (lang === "ar" || !match) return doctor;
  return { ...doctor, full_name: match.en.name, specialty: doctor.specialty === match.ar.specialty ? match.en.specialty : doctor.specialty };
}

export function isDemoDoctor(doctor: Pick<Doctor, "license_number">): boolean {
  return doctor.license_number.startsWith("NUV-DEMO-");
}
