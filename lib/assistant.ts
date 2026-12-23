import { estimateGrafts, recommendTechnique, PRP_SESSION_USD, TECHNIQUE_RATES } from "@/lib/estimate";
import { formatDate, formatNumber, formatUsd } from "@/lib/format";
import type { Lang } from "@/lib/i18n";
import type { NorwoodStage, SelectableZone, Technique } from "@/types/clinic";

export type AssistantIntent = "comparison" | "pain" | "recovery" | "grafts_cost" | "general";

/** Keyword-based intent detection that works for Arabic and English questions. */
export function detectIntent(message: string): AssistantIntent {
  const text = message.toLowerCase();

  const mentionsCompare = /(dhi|fue)/.test(text) && (/(fue)/.test(text) && /(dhi)/.test(text) || /(فرق|مقارن|أفضل|افضل|compare|difference|vs\.?|better)/.test(text));
  if (mentionsCompare || /(فرق|مقارن|compare|difference between)/.test(text)) return "comparison";

  if (/(ألم|الم|مؤلم|وجع|تخدير|pain|hurt|painful|anesthe)/.test(text)) return "pain";

  if (/(تعاف|شفاء|نمو|تساقط|قشور|متى تظهر|recover|heal|growth|shed|timeline|down ?time|how long until)/.test(text)) return "recovery";

  if (/(بصيل|بصيلة|graft|سعر|تكلفة|كم يكلف|price|cost|how many|budget)/.test(text)) return "grafts_cost";

  return "general";
}

/** Clinical starting zones for each Norwood stage (used when the user gives no zones). */
export function defaultZonesForStage(stage: NorwoodStage | undefined): SelectableZone[] {
  switch (stage) {
    case "NW1":
    case "NW2":
    case "NW3":
      return ["hairline"];
    case "NW4":
    case "NW5":
      return ["hairline", "mid-scalp"];
    case "NW6":
    case "NW7":
      return ["hairline", "mid-scalp", "crown"];
    default:
      return ["hairline", "mid-scalp"];
  }
}

export interface SlotContext {
  date: string;
  slot: string;
  available: boolean;
  alternative: { appointment_date: string; time_slot: string } | null;
}

export interface AnswerContext {
  locale: Lang;
  intent: AssistantIntent;
  norwoodStage: NorwoodStage | null;
  zones: SelectableZone[];
  technique: Technique;
  packageName: string;
  minGrafts: number;
  maxGrafts: number;
  minCost: number | null;
  maxCost: number | null;
  slot: SlotContext | null;
}

const ZONE_LABELS: Record<SelectableZone, { ar: string; en: string }> = {
  hairline: { ar: "خط الشعر الأمامي", en: "front hairline" },
  "mid-scalp": { ar: "المنطقة الوسطى", en: "mid-scalp" },
  crown: { ar: "التاج", en: "crown" },
};

function zoneList(zones: SelectableZone[], lang: Lang): string {
  return zones.map((zone) => ZONE_LABELS[zone][lang]).join(lang === "ar" ? "، " : ", ");
}

function costRangeText(ctx: AnswerContext): string {
  if (ctx.technique === "PRP Boost") return formatUsd(PRP_SESSION_USD);
  if (ctx.minCost === null || ctx.maxCost === null) return "—";
  return `${formatUsd(ctx.minCost)} – ${formatUsd(ctx.maxCost)}`;
}

function slotSentence(slot: SlotContext | null, lang: Lang): string {
  if (!slot) return "";
  const date = formatDate(slot.date, lang);
  const alt = slot.alternative;
  const altText = alt ? `${formatDate(alt.appointment_date, lang)} — ${alt.time_slot}` : null;
  if (lang === "ar") {
    return slot.available
      ? ` الموعد المقترح (${date}، ${slot.slot}) متاح حالياً ويمكنك اعتماده من نموذج الحجز.`
      : ` الموعد المطلوب (${date}، ${slot.slot}) محجوز حالياً.${altText ? ` أقرب موعد بديل: ${altText}.` : " لا توجد أوقات بديلة قريبة، اختر تاريخاً آخر."}`;
  }
  return slot.available
    ? ` The suggested slot (${date}, ${slot.slot}) is currently available — you can apply it from the booking form.`
    : ` The requested slot (${date}, ${slot.slot}) is currently booked.${altText ? ` Nearest alternative: ${altText}.` : " No nearby alternatives are free; please choose another date."}`;
}

function recommendationSentence(ctx: AnswerContext): string {
  const { locale: lang } = ctx;
  if (lang === "ar") {
    if (ctx.technique === "PRP Boost") {
      return `أقترح ${ctx.packageName} بسعر ${formatUsd(PRP_SESSION_USD)} للجلسة، ويُفضّل عادة برنامج من 3 جلسات بفاصل 4–6 أسابيع.`;
    }
    return `بناءً على ذلك، أقترح ${ctx.packageName} بنطاق ${formatNumber(ctx.minGrafts)}–${formatNumber(ctx.maxGrafts)} بصيلة، والتكلفة التقديرية ${costRangeText(ctx)}.`;
  }
  if (ctx.technique === "PRP Boost") {
    return `I suggest ${ctx.packageName} at ${formatUsd(PRP_SESSION_USD)} per session; a course of three sessions, 4–6 weeks apart, is typical.`;
  }
  return `Based on that, I suggest ${ctx.packageName} with a range of ${formatNumber(ctx.minGrafts)}–${formatNumber(ctx.maxGrafts)} grafts and an indicative cost of ${costRangeText(ctx)}.`;
}

/** Compose the assistant reply in the requested language. */
export function buildAssistantAnswer(ctx: AnswerContext): string {
  const lang = ctx.locale;
  const parts: string[] = [];

  switch (ctx.intent) {
    case "comparison":
      parts.push(
        lang === "ar"
          ? "DHI Sapphire يزرع كل بصيلة مباشرة بقلم ياقوتي دقيق، ما يمنح تحكماً أعلى في الزاوية والعمق وكثافة خط الشعر الأمامي. أما FUE Micro فيستخرج البصيلات بفوهات دقيقة ثم يزرعها، وتعالجه أسرع وآثاره في المنطقة المانحة أقل، وهو مناسب للمساحات الأكبر عندما تكون الكثافة المانحة متوسطة."
          : "DHI Sapphire implants each graft directly with a precise sapphire pen, giving tighter control over angle, depth and density along the front hairline. FUE Micro extracts grafts with micro punches before implanting them; healing is faster with less visible donor-area impact, and it suits larger areas when donor density is medium.",
      );
      break;
    case "pain":
      parts.push(
        lang === "ar"
          ? "تُجرى الجلسة تحت تخدير موضعي، لذلك لا تشعر بألم أثناء العملية. بعدها قد تشعر بثقل أو حرقان خفيف في المنطقة المانحة لمدة 24–72 ساعة، ونتحكم به بمسكنات موصوفة. معظم المرضى يعودون لأنشطتهم اليومية خلال 2–3 أيام."
          : "The session is done under local anaesthesia, so you feel no pain during the procedure. Afterwards you may feel pressure or mild burning in the donor area for 24–72 hours, managed with prescribed pain relief. Most patients return to daily activity within 2–3 days.",
      );
      break;
    case "recovery":
      parts.push(
        lang === "ar"
          ? "التساقط المؤقت للبصيلات المزروعة بين الأسبوع الثاني والرابع أمر طبيعي. يبدأ النمو الجديد عادة بين الشهر الثالث والرابع، وتظهر الكثافة الملحوظة في الشهر السادس، وتكتمل النتيجة النهائية في الشهر الثاني عشر. نتابعك في أربع مراحل موثقة: الشهر 1 و3 و6 و12."
          : "Temporary shedding of transplanted grafts between weeks two and four is normal. New growth usually starts around months three to four, visible density appears by month six, and the final result completes at month twelve. We follow up at four documented stages: months 1, 3, 6 and 12.",
      );
      break;
    case "grafts_cost":
      if (ctx.technique === "PRP Boost") {
        parts.push(
          lang === "ar"
            ? "PRP Boost لا يعتمد على عدد البصيلات: سعر الجلسة 450 دولاراً، ويُستخدم لتحفيز البصيلات الضعيفة قبل الزراعة أو بعدها."
            : "PRP Boost does not depend on graft count: the price is $450 per session, used to stimulate weak follicles before or after transplantation.",
        );
      } else {
        parts.push(
          lang === "ar"
            ? `بحسب المناطق المحددة (${zoneList(ctx.zones, lang)})${ctx.norwoodStage ? ` ومرحلة ${ctx.norwoodStage}` : ""}، النطاق التقديري ${formatNumber(ctx.minGrafts)}–${formatNumber(ctx.maxGrafts)} بصيلة بتقنية ${ctx.technique}، والتكلفة التقديرية ${costRangeText(ctx)}.`
            : `For the selected zones (${zoneList(ctx.zones, lang)})${ctx.norwoodStage ? ` at stage ${ctx.norwoodStage}` : ""}, the estimated range is ${formatNumber(ctx.minGrafts)}–${formatNumber(ctx.maxGrafts)} grafts with ${ctx.technique}, at an indicative cost of ${costRangeText(ctx)}.`,
        );
      }
      break;
    default:
      parts.push(
        lang === "ar"
          ? "أهلاً بك في NUV. نساعدك في زراعة الشعر وترميم خط الشعر بتقنيتي DHI Sapphire وFUE Micro، إضافة إلى جلسات PRP Boost. أخبرني بمرحلة نوروود أو المناطق المتأثرة وسأقترح خطة مناسبة."
          : "Welcome to NUV. We cover hair transplantation and hairline restoration with DHI Sapphire and FUE Micro, plus PRP Boost sessions. Tell me your Norwood stage or the affected zones and I will suggest a plan.",
      );
      break;
  }

  parts.push(recommendationSentence(ctx));

  if (ctx.technique !== "PRP Boost") {
    const rate = TECHNIQUE_RATES[ctx.technique].perGraft;
    const rateLine =
      lang === "ar"
        ? ` سعر البصيلة التقديري لهذه التقنية ${formatUsd(rate)} تقريباً.`
        : ` The indicative rate for this technique is about ${formatUsd(rate)} per graft.`;
    parts.push(rateLine);
  }

  const slotLine = slotSentence(ctx.slot, lang);
  if (slotLine) parts.push(slotLine);

  parts.push(
    lang === "ar"
      ? "هذا تقدير أولي غير ملزم، ولا يُنشئ حجزاً ولا يؤكده. يؤكد الطبيب الخطة النهائية بعد فحص المنطقة المانحة، وتبقى موافقة العيادة مطلوبة لتأكيد أي موعد."
      : "This is a non-binding initial estimate. It does not create or confirm a booking. The doctor confirms the final plan after examining the donor area, and clinic approval is still required to confirm any appointment.",
  );

  return parts.join(lang === "ar" ? " " : " ");
}

export { estimateGrafts, recommendTechnique };
