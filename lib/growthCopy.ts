import type { Lang } from "@/lib/i18n";

/** Copy for the leads, payments and photo tabs and the printed graft record. */
const en = {
  leads: {
    lead: "Everyone who asked and has not booked yet. The ones waiting for an answer come first.",
    add: "New lead", name: "Name", phone: "Phone", value: "Expected value (USD)", source: "Came from", caseType: "Case", stage: "Stage", next: "Next step on", notes: "Notes", norwood: "Norwood", unknown: "Not known",
    stages: { new: "New", contacted: "Contacted", consultation: "Consultation", quoted: "Quote sent", won: "Won", lost: "Lost" },
    sources: { website: "Website", instagram: "Instagram", whatsapp: "WhatsApp", ads: "Paid ads", referral: "Referral", walk_in: "Walk-in" },
    cases: { first: "First transplant", repair: "Repair", thinning: "Thinning (women)" },
    waiting: (hours: number) => (hours < 1 ? "Waiting less than an hour" : hours < 48 ? `Waiting ${hours} h` : `Waiting ${Math.floor(hours / 24)} days`),
    answered: (hours: number) => (hours < 1 ? "Answered within the hour" : `Answered in ${hours} h`),
    photos: (count: number) => `${count} of 5 photos`, showPhotos: "Show photos", photosDemo: "The open demo does not keep photos. They are saved once the workspace has a password.",
    overdue: "Step overdue", dueToday: "Today", whatsapp: "WhatsApp", markContacted: "Mark as contacted", convert: "Create patient file", converted: "Patient file created.", convertFailed: "Could not create the file. Check the name and phone.",
    empty: "Nobody here.", closed: "Closed", openValue: "Open value", response: "Average first answer", rate: "Won of closed", needs: "Need an answer", noData: "No data yet", hours: "h",
    bySource: "Where leads come from", total: "Leads", won: "Won", lostNote: "Write why in the notes, so the pattern shows later.",
    message: { new: (name: string) => `Hello ${name}, this is NUV Hair Restoration. Thank you for your request. When is a good time to talk about it?`, follow: (name: string) => `Hello ${name}, this is NUV Hair Restoration. I am following up on our last conversation. Do you have any questions about the plan or the cost?` },
  },
  accounts: {
    lead: "What each patient agreed to, what they paid and what is due.",
    add: "New account", title: "Treatment", total: "Total (USD)", deposit: "Deposit (USD)", parts: "Payments after the deposit", first: "Deposit date", collected: "Collected", left: "Still to collect", late: "Late", lateNote: (count: number) => (count === 1 ? "1 patient" : `${count} patients`),
    kinds: { deposit: "Deposit", instalment: "Payment" }, methods: { cash: "Cash", transfer: "Transfer", card: "Card" }, paid: "Paid", due: "Due", markPaid: "Mark paid", undo: "Undo", method: "Method", of: "of", settled: "Paid in full", empty: "No accounts yet.",
    unplanned: (amount: string) => `${amount} has no date yet.`, plan: "Add a payment", remind: "Remind",
    message: (name: string, amount: string, date: string) => `Hello ${name}, this is NUV Hair Restoration. A reminder that your payment of ${amount} was due on ${date}. Tell us if you need another date.`,
    note: "A record for the clinic. No card details are stored and nothing is charged here.",
    tooMuch: "The deposit cannot be more than the total.",
  },
  photos: {
    lead: "The same five angles at every review, so the change can be compared fairly.",
    start: "Start a photo record", choose: "Choose a patient to see their photos.", angle: "Angle", points: { before: "Before", day: "Session day", m1: "Month 1", m3: "Month 3", m6: "Month 6", m12: "Month 12" },
    angles: { front: "Front", top: "Top", left: "Left side", right: "Right side", donor: "Donor area" },
    compare: "Compare", first: "First", second: "Second", slide: "Slide between the two photos", none: "No photo", upload: "Add photo", replace: "Replace", missing: (count: number) => (count === 1 ? "1 angle missing" : `${count} angles missing`), complete: "All five angles",
    sample: "Drawing for the demo, not a patient photo", local: "On this device only", localNote: "The demo has no password, so photos you add stay on this device and disappear when you leave. With a password they are saved to the patient file.",
    savedNote: "Photos are saved to the patient file and open only for signed-in staff.", failed: "Could not save the photo. Use a JPEG or PNG and try again.",
    consent: "Photo consent", clinical: "Keep photos in the medical file", marketing: "Use photos in marketing", since: "Recorded on", noConsent: "Ask for consent before taking photos.", noMarketing: "Do not publish these photos.", okMarketing: "The patient agreed to publishing.",
  },
  op: {
    outside: "Longest time outside the body", outsideNone: "Nothing is waiting", outsideStart: "Start timing", outsideNote: "Counts from the first graft that is still waiting. Survival starts to fall after 8 hours.", outsideWarn: "Close to 8 hours. Place the waiting grafts first.", report: "Graft record",
  },
  record: {
    title: "Graft record", patient: "Patient", doctor: "Doctor", date: "Session date", technique: "Technique", taken: "Grafts taken out", type: "Type", grafts: "Grafts", hairs: "Hairs", total: "Total", placed: "Grafts placed", zone: "Zone",
    cut: "Transected follicles", rate: "Transection rate", duration: "Session length", ratio: "Hairs per graft", notes: "Notes", none: "Not recorded", explain: "This record lists what was counted during the session. Keep it: another doctor will need it if you ever plan a second one.",
    signature: "Doctor's signature", print: "Print / PDF", back: "Back to the workspace", missing: "This record does not exist.", demo: "Demo record with invented data",
  },
  tour: {
    title: "Try it in three minutes", lead: "Change, add and delete whatever you like. This copy is yours alone.",
    request: { title: "Send a photo request", text: "Fill the public form as a patient would, then come back here." },
    leads: { title: "Answer it under Leads", text: "Your request is waiting. Mark it as contacted, then create the patient file." },
    operations: { title: "Count grafts live", text: "Tap to count, watch the outside-the-body timer, then print the graft record." },
    photos: { title: "Compare the months", text: "Slide between the photo before the session and month three." },
    accounts: { title: "Follow the payments", text: "Mark a payment as paid and see who is late." },
  },
  stats: { leads: "Leads to answer", leadsNote: "New, or a step is due", money: "Late payments", moneyNote: "Open Payments" },
};

const ar: typeof en = {
  leads: {
    lead: "كل من سأل ولم يحجز بعد. من ينتظر رداً يظهر أولاً.",
    add: "طلب جديد", name: "الاسم", phone: "الجوال", value: "القيمة المتوقعة (دولار)", source: "المصدر", caseType: "الحالة", stage: "المرحلة", next: "الخطوة القادمة", notes: "ملاحظات", norwood: "نوروود", unknown: "غير معروف",
    stages: { new: "جديد", contacted: "تم التواصل", consultation: "استشارة", quoted: "أُرسل السعر", won: "تم الاتفاق", lost: "لم يكتمل" },
    sources: { website: "الموقع", instagram: "إنستغرام", whatsapp: "واتساب", ads: "إعلان ممول", referral: "توصية", walk_in: "زيارة مباشرة" },
    cases: { first: "زراعة أولى", repair: "إصلاح زراعة سابقة", thinning: "ترقق (نساء)" },
    waiting: (hours) => (hours < 1 ? "ينتظر منذ أقل من ساعة" : hours < 48 ? `ينتظر منذ ${hours} س` : `ينتظر منذ ${Math.floor(hours / 24)} يوم`),
    answered: (hours) => (hours < 1 ? "رُدّ عليه خلال ساعة" : `رُدّ عليه خلال ${hours} س`),
    photos: (count) => `${count} من 5 صور`, showPhotos: "اعرض الصور", photosDemo: "نسخة العرض المفتوحة لا تحتفظ بالصور. تُحفظ بعد وضع كلمة مرور للوحة.",
    overdue: "خطوة متأخرة", dueToday: "اليوم", whatsapp: "واتساب", markContacted: "تم التواصل", convert: "أنشئ ملف مريض", converted: "أُنشئ ملف المريض.", convertFailed: "تعذّر إنشاء الملف. راجع الاسم والجوال.",
    empty: "لا أحد هنا.", closed: "المغلقة", openValue: "قيمة الطلبات المفتوحة", response: "متوسط أول رد", rate: "نسبة الاتفاق من المغلقة", needs: "بحاجة إلى رد", noData: "لا بيانات بعد", hours: "س",
    bySource: "من أين تأتي الطلبات", total: "الطلبات", won: "اتفاق", lostNote: "اكتب السبب في الملاحظات ليظهر النمط لاحقاً.",
    message: { new: (name) => `مرحباً ${name}، معك نوف لزراعة الشعر. وصلنا طلبك، شكراً لك. متى يناسبك أن نتحدث عنه؟`, follow: (name) => `مرحباً ${name}، معك نوف لزراعة الشعر. أتابع معك حديثنا السابق. هل لديك سؤال عن الخطة أو التكلفة؟` },
  },
  accounts: {
    lead: "ما اتفق عليه كل مريض، وما دفعه، وما استحق عليه.",
    add: "حساب جديد", title: "العلاج", total: "المبلغ الكامل (دولار)", deposit: "العربون (دولار)", parts: "عدد الدفعات بعد العربون", first: "تاريخ العربون", collected: "المحصّل", left: "المتبقي", late: "متأخر", lateNote: (count) => (count === 1 ? "مريض واحد" : count === 2 ? "مريضان" : `${count} مرضى`),
    kinds: { deposit: "عربون", instalment: "دفعة" }, methods: { cash: "نقداً", transfer: "تحويل", card: "بطاقة" }, paid: "دُفعت", due: "تستحق", markPaid: "سجّل الدفع", undo: "تراجع", method: "طريقة الدفع", of: "من", settled: "مدفوع بالكامل", empty: "لا حسابات بعد.",
    unplanned: (amount) => `${amount} بلا موعد بعد.`, plan: "أضف دفعة", remind: "تذكير",
    message: (name, amount, date) => `مرحباً ${name}، معك نوف لزراعة الشعر. نذكّرك بدفعة قدرها ${amount} استحقت في ${date}. أخبرنا إن كنت تحتاج موعداً آخر.`,
    note: "سجل للعيادة فقط. لا تُحفظ هنا بيانات بطاقات ولا يُسحب أي مبلغ.",
    tooMuch: "لا يمكن أن يزيد العربون عن المبلغ الكامل.",
  },
  photos: {
    lead: "الزوايا الخمس نفسها في كل مراجعة، لتكون المقارنة عادلة.",
    start: "ابدأ سجل الصور", choose: "اختر مريضاً لعرض صوره.", angle: "الزاوية", points: { before: "قبل", day: "يوم الجلسة", m1: "الشهر 1", m3: "الشهر 3", m6: "الشهر 6", m12: "الشهر 12" },
    angles: { front: "الأمام", top: "الأعلى", left: "الجانب الأيسر", right: "الجانب الأيمن", donor: "المنطقة المانحة" },
    compare: "قارن", first: "الأولى", second: "الثانية", slide: "حرّك بين الصورتين", none: "لا صورة", upload: "أضف صورة", replace: "استبدال", missing: (count) => (count === 1 ? "تنقص زاوية واحدة" : count === 2 ? "تنقص زاويتان" : `تنقص ${count} زوايا`), complete: "الزوايا الخمس مكتملة",
    sample: "رسم توضيحي للعرض، وليس صورة مريض", local: "على هذا الجهاز فقط", localNote: "نسخة العرض بلا كلمة مرور، لذلك تبقى الصور التي تضيفها على جهازك وتختفي عند المغادرة. مع كلمة مرور تُحفظ في ملف المريض.",
    savedNote: "تُحفظ الصور في ملف المريض ولا تفتح إلا للطاقم بعد تسجيل الدخول.", failed: "تعذّر حفظ الصورة. استخدم JPEG أو PNG وحاول مرة أخرى.",
    consent: "موافقة التصوير", clinical: "حفظ الصور في الملف الطبي", marketing: "استخدام الصور في التسويق", since: "سُجّلت في", noConsent: "اطلب الموافقة قبل التصوير.", noMarketing: "لا تنشر هذه الصور.", okMarketing: "وافق المريض على النشر.",
  },
  op: {
    outside: "أطول انتظار خارج الجسم", outsideNone: "لا بصيلات تنتظر", outsideStart: "ابدأ التوقيت", outsideNote: "يُحسب من أول بصيلة ما زالت تنتظر. يبدأ بقاء البصيلات بالانخفاض بعد 8 ساعات.", outsideWarn: "اقتربت من 8 ساعات. ازرع البصيلات المنتظرة أولاً.", report: "سجل البصيلات",
  },
  record: {
    title: "سجل البصيلات", patient: "المريض", doctor: "الطبيب", date: "تاريخ الجلسة", technique: "التقنية", taken: "البصيلات المستخرجة", type: "النوع", grafts: "البصيلات", hairs: "الشعرات", total: "المجموع", placed: "البصيلات المزروعة", zone: "المنطقة",
    cut: "بصيلات مقطوعة", rate: "نسبة القطع", duration: "مدة الجلسة", ratio: "شعرة لكل بصيلة", notes: "ملاحظات", none: "غير مسجّل", explain: "يبيّن هذا السجل ما عُدّ خلال الجلسة. احتفظ به، فأي طبيب سيحتاجه إن خططت لجلسة ثانية.",
    signature: "توقيع الطبيب", print: "طباعة / PDF", back: "العودة إلى اللوحة", missing: "هذا السجل غير موجود.", demo: "سجل للعرض ببيانات تجريبية",
  },
  tour: {
    title: "جرّبها في ثلاث دقائق", lead: "عدّل وأضف واحذف كما تشاء. هذه النسخة لك وحدك.",
    request: { title: "أرسل طلباً بالصور", text: "املأ النموذج العام كما يفعل المريض، ثم عد إلى هنا." },
    leads: { title: "رُدّ عليه من الطلبات", text: "طلبك بالانتظار. سجّل التواصل ثم أنشئ ملف المريض." },
    operations: { title: "عدّ البصيلات مباشرة", text: "اضغط للعدّ، وراقب مؤقّت خارج الجسم، ثم اطبع سجل البصيلات." },
    photos: { title: "قارن بين الأشهر", text: "حرّك بين صورة ما قبل الجلسة والشهر الثالث." },
    accounts: { title: "تابع الدفعات", text: "سجّل دفعة واعرف من تأخر." },
  },
  stats: { leads: "طلبات تنتظر رداً", leadsNote: "جديدة أو حان موعد خطوتها", money: "دفعات متأخرة", moneyNote: "افتح الدفعات" },
};

export const growthCopy: Record<Lang, typeof en> = { ar, en };
