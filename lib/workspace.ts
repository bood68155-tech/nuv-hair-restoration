import type { Lang } from "@/lib/i18n";

/** Copy for the workspace shell and overview. The tabs keep theirs in lib/i18n.ts. */
const en = {
  workspace: "Workspace",
  overview: "Overview",
  greeting: ["Good morning.", "Good afternoon.", "Good evening."],
  summary: (today: number, pending: number) =>
    `${today === 0 ? "No visits today" : today === 1 ? "1 visit today" : `${today} visits today`}, and ${pending === 1 ? "1 request is" : `${pending} requests are`} waiting for confirmation.`,
  today: "Visits today",
  pending: "Waiting for confirmation",
  todayNote: "From confirmed and new bookings",
  pendingNote: "Confirm or move them in Appointments",
  allClear: "Nothing waiting",
  todayList: "Today’s schedule",
  upcomingList: "Coming up",
  none: "No upcoming visits. New bookings from the site appear here.",
  viewAll: "All appointments",
  nextUp: "Next visit",
  noNext: "No visit is scheduled yet.",
  openChart: "Open patient file",
  quick: "Quick actions",
  confirm: "Confirm",
  finish: "Mark completed",
  everyone: "All doctors",
  doneToday: "Completed",
  leftToday: "Still to come",
  continueSession: "Continue counting",
  signOut: "Sign out",
  loginLine: "A calmer way to run the clinic day.",
  loginPoints: ["Today’s schedule", "Patient files", "Documents and prices"],
};

const ar: typeof en = {
  workspace: "لوحة العيادة",
  overview: "نظرة عامة",
  greeting: ["صباح الخير.", "مساء الخير.", "مساء الخير."],
  summary: (today, pending) =>
    `${today === 0 ? "لا زيارات اليوم" : `زيارات اليوم: ${today}`}، ${pending === 0 ? "ولا طلبات بانتظار التأكيد" : `وطلبات بانتظار التأكيد: ${pending}`}.`,
  today: "زيارات اليوم",
  pending: "بانتظار التأكيد",
  todayNote: "من الحجوزات المؤكدة والجديدة",
  pendingNote: "أكّدها أو انقلها من تبويب المواعيد",
  allClear: "لا شيء بالانتظار",
  todayList: "جدول اليوم",
  upcomingList: "المواعيد القادمة",
  none: "لا مواعيد قادمة. تظهر هنا الحجوزات الجديدة من الموقع.",
  viewAll: "كل المواعيد",
  nextUp: "الزيارة القادمة",
  noNext: "لا توجد زيارة مجدولة بعد.",
  openChart: "افتح ملف المريض",
  quick: "إجراءات سريعة",
  confirm: "تأكيد",
  finish: "تمّت الزيارة",
  everyone: "كل الأطباء",
  doneToday: "اكتملت",
  leftToday: "بقي اليوم",
  continueSession: "أكمل العدّ",
  signOut: "تسجيل الخروج",
  loginLine: "إدارة أهدأ ليوم العيادة.",
  loginPoints: ["جدول اليوم", "ملفات المرضى", "الوثائق والأسعار"],
};

export const workspace: Record<Lang, typeof en> = { ar, en };
