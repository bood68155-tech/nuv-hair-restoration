import type { Lang } from "@/lib/i18n";

/** Copy for the workspace gate and the doctor tools. */
const en = {
  groups: { clinic: "Clinic", doctor: "Doctor tools", manage: "Management" },
  tabs: { operations: "Graft counter", planner: "Graft planner", followups: "Follow-up", supplies: "Sessions & stock", leads: "Leads", accounts: "Payments", photos: "Photo record" },
  gate: {
    tag: "Clinic and doctor workspace", title: ["Your clinic day,", "at a glance."],
    lead: "Schedule, patient files, live graft counting, donor planning and stock in one place. One click to enter, no password.",
    enterAs: "Enter as", enter: "Enter as", note: "Demo profiles and data", loading: "Loading the team", stats: ["visits today", "follow-ups due", "items to reorder"],
    back: "Back to website", points: ["Today’s schedule", "Live graft counter", "Donor planning"], line: "A calmer way to run the clinic day.",
  },
  demoNote: "This is your own copy. Change anything you like: nobody else sees it, and the original data comes back when you end the demo. Doctors and patients are invented.",
  reset: "Start over", resetAsk: "Undo everything you changed and bring the original data back?", end: "End demo", endAsk: "End the demo? Your changes go and the original data comes back.",
  exit: "Switch doctor", signedIn: "Demo access", newBooking: "New booking",
  save: "Save", add: "Add", cancel: "Cancel", remove: "Delete", removeAsk: "Delete this record?", saving: "Saving", saved: "Saved", error: "Could not save. Try again.",
  patient: "Patient", choosePatient: "Choose a patient", doctor: "Doctor", date: "Date", notes: "Notes",
  zones: { hairline: "Front hairline", "mid-scalp": "Mid-scalp", crown: "Crown" },
  op: {
    lead: "Count grafts as they come out and go in. Every tap is saved.", list: "Sessions", start: "New session", target: "Target grafts", technique: "Technique", empty: "No sessions yet.",
    stages: { prep: "Preparation", extraction: "Extraction", sorting: "Sorting", placement: "Placement", done: "Finished" },
    types: ["Single", "Double", "Triple", "Quad"], hair: ["1 hair", "2 hairs", "3 hairs", "4+ hairs"], extracted: "Extracted", placed: "Placed", waiting: "Waiting outside the body",
    hairs: "Total hairs", ratio: "Hairs per graft", transected: "Transected follicles", transection: "Transection rate", placedByZone: "Placed by zone",
    of: "of", timer: "Session time", startTimer: "Start timer", stopTimer: "Stop timer", minus: "Remove one", plusTen: "Add ten", plusOne: "Add one",
  },
  plan: {
    lead: "Compare what the donor area can give with what each zone needs before you promise a number.", donor: "Donor area", area: "Area (cm²)", density: "Density (grafts/cm²)", safe: "Extraction limit",
    used: "Grafts already taken", need: "Recipient zones", capacity: "Donor capacity", available: "Still available", total: "Grafts needed", enough: "The plan fits the donor area.",
    short: (n: string) => `The plan needs ${n} more grafts than the limit allows. Reduce the area or density, or split it into two sessions.`, spare: (n: string) => `${n} grafts stay in reserve.`,
    disclaimer: "A calculator, not a medical decision. You set the limit after examining the patient.", none: "Choose a patient to start a plan.", create: "Start a plan", map: "Planned grafts by zone, seen from above", front: "Front",
  },
  follow: {
    lead: "Six checkpoints after every transplant. Late ones come first.", start: "Track a patient", opDate: "Transplant date", points: { d1: "Day 1", d10: "Day 10", m1: "Month 1", m3: "Month 3", m6: "Month 6", m12: "Month 12" },
    late: "Late", due: "Due this week", next: "Next", finished: "All checkpoints done", whatsapp: "WhatsApp", empty: "Nobody is being tracked yet.", markDone: "Mark as done", undo: "Undo",
    message: (name: string, point: string) => `Hello ${name}, this is NUV Hair Restoration. It is time for your ${point} check after the transplant. When would suit you?`,
  },
  supply: {
    sessions: "Session courses", stock: "Stock", lead: "Track plasma courses and the supplies that run out.", left: "left", used: "used", log: "Log session", undo: "Undo one", complete: "Complete", nextDate: "Next session",
    newCourse: "New course", courseName: "Course name", total: "Sessions", newItem: "New item", name: "Item name", category: "Category", quantity: "Quantity", reorderAt: "Reorder at", expires: "Expires", low: "Reorder", expiring: "Expires soon", ok: "In stock", all: "All",
    categories: { tools: "Extraction tools", implanters: "Implanters", plasma: "Plasma", aftercare: "Aftercare", consumables: "Consumables" }, emptyCourses: "No courses yet.", emptyStock: "No items here.",
  },
  stats: { follow: "Follow-ups due", followNote: "Late or due this week", stock: "Items to reorder", stockNote: "Open Sessions & stock", stockOk: "Everything is stocked" },
  demoTeam: "Demo profiles with stock photos",
};

const ar: typeof en = {
  groups: { clinic: "العيادة", doctor: "أدوات الطبيب", manage: "الإدارة" },
  tabs: { operations: "عدّاد البصيلات", planner: "مخطّط الزراعة", followups: "المتابعة", supplies: "الجلسات والمخزون", leads: "الطلبات", accounts: "الدفعات", photos: "سجل الصور" },
  gate: {
    tag: "نظام العيادة والطبيب", title: ["يوم عيادتك", "بنظرة واحدة."],
    lead: "الجدول وملفات المرضى وعدّ البصيلات المباشر وتخطيط المنطقة المانحة والمخزون في مكان واحد. دخول بضغطة، بدون كلمة مرور.",
    enterAs: "ادخل باسم", enter: "ادخل باسم", note: "أطباء وبيانات للعرض فقط", loading: "جارٍ تحميل الفريق", stats: ["زيارات اليوم", "متابعات مستحقة", "أصناف للطلب"],
    back: "العودة إلى الموقع", points: ["جدول اليوم", "عدّاد بصيلات مباشر", "تخطيط المنطقة المانحة"], line: "إدارة أهدأ ليوم العيادة.",
  },
  demoNote: "هذه نسختك الخاصة. عدّل ما تشاء، فلن يراها غيرك، وتعود البيانات الأصلية عند إنهاء التجربة. الأطباء والمرضى غير حقيقيين.",
  reset: "ابدأ من جديد", resetAsk: "التراجع عن كل ما غيّرته وإرجاع البيانات الأصلية؟", end: "إنهاء التجربة", endAsk: "إنهاء التجربة؟ تُمحى تغييراتك وتعود البيانات الأصلية.",
  exit: "تبديل الطبيب", signedIn: "دخول تجريبي", newBooking: "حجز جديد",
  save: "حفظ", add: "إضافة", cancel: "إلغاء", remove: "حذف", removeAsk: "حذف هذا السجل؟", saving: "جارٍ الحفظ", saved: "محفوظ", error: "تعذّر الحفظ. حاول مرة أخرى.",
  patient: "المريض", choosePatient: "اختر مريضاً", doctor: "الطبيب", date: "التاريخ", notes: "ملاحظات",
  zones: { hairline: "الخط الأمامي", "mid-scalp": "المنطقة الوسطى", crown: "التاج" },
  op: {
    lead: "عدّ البصيلات وهي تخرج وتُزرع. كل ضغطة تُحفظ.", list: "الجلسات", start: "جلسة جديدة", target: "العدد المستهدف", technique: "التقنية", empty: "لا جلسات بعد.",
    stages: { prep: "التحضير", extraction: "الاستخراج", sorting: "الفرز", placement: "الزراعة", done: "انتهت" },
    types: ["مفردة", "ثنائية", "ثلاثية", "رباعية"], hair: ["شعرة واحدة", "شعرتان", "3 شعرات", "4 شعرات أو أكثر"], extracted: "المستخرجة", placed: "المزروعة", waiting: "بانتظار الزراعة خارج الجسم",
    hairs: "مجموع الشعرات", ratio: "شعرة لكل بصيلة", transected: "بصيلات مقطوعة", transection: "نسبة القطع", placedByZone: "المزروعة حسب المنطقة",
    of: "من", timer: "مدة الجلسة", startTimer: "ابدأ المؤقّت", stopTimer: "أوقف المؤقّت", minus: "إنقاص واحدة", plusTen: "إضافة عشر", plusOne: "إضافة واحدة",
  },
  plan: {
    lead: "قارن ما تعطيه المنطقة المانحة بما تحتاجه كل منطقة قبل أن تعد المريض برقم.", donor: "المنطقة المانحة", area: "المساحة (سم²)", density: "الكثافة (بصيلة/سم²)", safe: "حدّ الاستخراج",
    used: "بصيلات مأخوذة سابقاً", need: "المناطق المستقبِلة", capacity: "سعة المنطقة المانحة", available: "المتاح الآن", total: "المطلوب للخطة", enough: "الخطة ضمن حدود المنطقة المانحة.",
    short: (n) => `الخطة تزيد عن الحدّ بـ ${n} بصيلة. قلّل المساحة أو الكثافة، أو قسّمها على جلستين.`, spare: (n) => `يبقى ${n} بصيلة احتياطاً.`,
    disclaimer: "هذه حاسبة وليست قراراً طبياً. أنت تحدد الحدّ بعد فحص المريض.", none: "اختر مريضاً لبدء خطة.", create: "ابدأ خطة", map: "البصيلات المخططة لكل منطقة، من الأعلى", front: "الأمام",
  },
  follow: {
    lead: "ست محطات بعد كل زراعة. المتأخرة تظهر أولاً.", start: "تابع مريضاً", opDate: "تاريخ الزراعة", points: { d1: "اليوم 1", d10: "اليوم 10", m1: "الشهر 1", m3: "الشهر 3", m6: "الشهر 6", m12: "الشهر 12" },
    late: "متأخرة", due: "هذا الأسبوع", next: "القادمة", finished: "اكتملت كل المحطات", whatsapp: "واتساب", empty: "لا يوجد مرضى قيد المتابعة.", markDone: "تمّت", undo: "تراجع",
    message: (name, point) => `مرحباً ${name}، معك نوف لزراعة الشعر. حان موعد مراجعة ${point} بعد الزراعة. أي وقت يناسبك؟`,
  },
  supply: {
    sessions: "باقات الجلسات", stock: "المخزون", lead: "تابع برامج البلازما والمواد التي تنفد.", left: "متبقية", used: "مستخدمة", log: "سجّل جلسة", undo: "تراجع عن واحدة", complete: "مكتملة", nextDate: "الجلسة القادمة",
    newCourse: "باقة جديدة", courseName: "اسم الباقة", total: "عدد الجلسات", newItem: "صنف جديد", name: "اسم الصنف", category: "الفئة", quantity: "الكمية", reorderAt: "حدّ الطلب", expires: "الصلاحية", low: "اطلبه", expiring: "صلاحيته قريبة", ok: "متوفر", all: "الكل",
    categories: { tools: "أدوات الاستخراج", implanters: "أقلام الزراعة", plasma: "البلازما", aftercare: "العناية اللاحقة", consumables: "مستهلكات" }, emptyCourses: "لا باقات بعد.", emptyStock: "لا أصناف هنا.",
  },
  stats: { follow: "متابعات مستحقة", followNote: "متأخرة أو هذا الأسبوع", stock: "أصناف للطلب", stockNote: "افتح الجلسات والمخزون", stockOk: "كل شيء متوفر" },
  demoTeam: "شخصيات للعرض بصور من مكتبة صور",
};

export const toolsCopy: Record<Lang, typeof en> = { ar, en };
