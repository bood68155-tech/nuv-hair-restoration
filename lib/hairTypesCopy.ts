import type { HairType } from "@/lib/hairTypes";
import type { Lang } from "@/lib/i18n";
import type { Technique } from "@/types/clinic";

/** What a doctor would normally start with for each type. Null: no technique before a diagnosis. */
export const TYPE_TECHNIQUE: Record<HairType, Technique | null> = {
  full: null, shedding: "PRP Boost", temples: "DHI Sapphire", crown: "DHI Sapphire", bald: "FUE Micro", extensive: "FUE Micro", bare: null, women: null,
};

interface TypeCopy {
  name: string;
  /** One line under the name in the picker and the cards. */
  short: string;
  /** Opening text of the type's own page. */
  body: string;
  signs: string[];
  steps: string[];
  /** An honest limit to know before paying for anything. */
  limit: string;
}

interface Copy {
  title: string;
  lead: string;
  pick: string;
  drag: string;
  canvas: (name: string) => string;
  now: string;
  plan: string;
  planNote: string;
  note: string;
  details: string;
  signs: string;
  steps: string;
  limit: string;
  stage: string;
  grafts: string;
  start: string;
  noStage: string;
  noGrafts: string;
  noTechnique: string;
  calculate: string;
  assess: string;
  all: string;
  previous: string;
  next: string;
  compare: string;
  field: string;
  journey: { label: string; skip: string; scroll: string; jump: string; gameTitle: string; gameLead: string; grafts: string; again: string; turn: string; done: string; gameNote: string; opening: string; whose: string; man: string; woman: string; density: string; strong: string; womanStrong: string; gameBack: string; womanBack: string; backLead: string; womanTitle: string; womanLead: string; womanNote: string; womanDone: string; women: { name: string; short: string; mark: string | null }[] };
  types: Record<HairType, TypeCopy>;
}

const ar: Copy = {
  title: "أي واحد يشبه شعرك؟",
  lead: "ثمانية أنواع على رأس ثلاثي الأبعاد. اختر النوع وأدر الرأس، ثم افتح صفحة الأقرب إليك.",
  pick: "اختر نوع الشعر",
  drag: "اسحب لتدير الرأس",
  canvas: (name) => `رأس ثلاثي الأبعاد: ${name}. استخدم الأسهم لإدارته.`,
  now: "الوضع الآن",
  plan: "خطة الزراعة",
  planNote: "اللون النحاسي يوضح أين تُزرع البصيلات عادةً. رسم توضيحي وليس وعداً بالنتيجة.",
  note: "مجسمات توضيحية وليست لمرضى. التشخيص يكون بعد الفحص عند الطبيب.",
  details: "افتح صفحة هذا النوع",
  signs: "كيف تعرفه",
  steps: "ماذا يمكن أن نفعل",
  limit: "اعرف هذا قبل أن تقرر",
  stage: "مرحلة نوروود",
  grafts: "البصيلات التقديرية",
  start: "نقطة البداية",
  noStage: "لا ينطبق",
  noGrafts: "لا زراعة الآن",
  noTechnique: "الفحص أولاً",
  calculate: "احسب خطتك",
  assess: "أرسل صورك للتقييم",
  all: "كل الأنواع",
  previous: "النوع السابق",
  next: "النوع التالي",
  compare: "الأنواع جنباً إلى جنب",
  field: "نوع الشعر",
  journey: {
    label: "رحلة الشعر", skip: "تخطَّ الرحلة", scroll: "مرّر إلى الأسفل", jump: "انتقل إلى مرحلة",
    gameTitle: "والآن ازرعه أنت", gameLead: "مرّر الماوس أو إصبعك على أعلى الرأس.",
    grafts: "بصيلة تقديرية", again: "ابدأ من جديد", turn: "أدر الرأس", done: "تغطية جميلة. احسب خطتك الحقيقية",
    gameNote: "لعبة توضيحية. العدد الحقيقي يحدده الطبيب بعد الفحص.",
    opening: "كل خط هنا يبدأ بشعرة.", whose: "اختر الرحلة", man: "رجل", woman: "امرأة", density: "من الفرق امتلأ",
    strong: "ويعود بقوة", womanStrong: "وتعود الكثافة",
    gameBack: "عاد كما كان", womanBack: "امتلأ الفرق", backLead: "هكذا بدأت الرحلة. في الواقع تكون الكثافة بعد الزراعة أقل من الأصل عادةً، والطبيب يشرح لك المتوقع.",
    womanTitle: "والآن املئي الفرق", womanLead: "مرّري الماوس أو إصبعك على الفرق في أعلى الرأس.",
    womanNote: "لعبة توضيحية. كثير من حالات الترقق عند النساء تُعالج دون زراعة، والطبيب يحدد السبب أولاً.", womanDone: "أرسلي صورك للتقييم",
    women: [
      { name: "كثافة كاملة", short: "الفرق رفيع والشعر يغطي الفروة.", mark: null },
      { name: "بداية الترقق", short: "يتساقط الشعر أكثر من المعتاد، ويبدأ الفرق بالظهور.", mark: null },
      { name: "فرق أوسع", short: "يظهر خط من الفروة في الوسط، والخط الأمامي في مكانه.", mark: "Ludwig I" },
      { name: "ترقق واضح", short: "تتسع المنطقة حول الفرق ويقل حجم الشعر.", mark: "Ludwig II" },
      { name: "ترقق متقدم", short: "تظهر الفروة في أعلى الرأس، ويبقى إطار الشعر حول الوجه غالباً.", mark: "Ludwig III" },
    ],
  },
  types: {
    full: {
      name: "شعر كامل",
      short: "كثافة جيدة وخط أمامي ثابت.",
      body: "الخط الأمامي في مكانه والكثافة متقاربة في كل الرأس. لا تحتاج إلى زراعة، ويكفي أن تراقب أي تغيّر.",
      signs: ["الخط الأمامي لم يتغيّر في صورك القديمة", "فروة الرأس لا تظهر تحت الضوء العادي", "تساقط يومي خفيف عند الغسل أو التمشيط"],
      steps: ["التقط صوراً من الزوايا الخمس نفسها كل ستة أشهر", "راجع الطبيب إن زاد التساقط فجأة أو تراجع الخط", "إن كان الصلع شائعاً في عائلتك، فالفحص المبكر مفيد"],
      limit: "لا تزرع في رأس لا يحتاج إلى زراعة. العيادة التي تقترح عليك ذلك لا تعمل لمصلحتك.",
    },
    shedding: {
      name: "شعر متساقط",
      short: "خفّة عامة، والفروة تظهر من الأعلى.",
      body: "الشعر موجود لكنه أخفّ، وتظهر الفروة بين الشعرات من الأعلى. السبب قد يكون وراثياً أو مؤقتاً، ولكل سبب علاج مختلف.",
      signs: ["شعر أكثر من المعتاد على الوسادة أو في المصرف", "الفروة تظهر تحت الضوء القوي أو حين يبتل الشعر", "ذيل الشعر أو الغرّة أنحف من قبل"],
      steps: ["نبحث عن السبب أولاً، وقد يطلب الطبيب تحاليل دم", "يناقش الطبيب معك الأدوية المناسبة وآثارها", "قد تساعد جلسات البلازما بعض الحالات"],
      limit: "إذا كان التساقط ما زال نشطاً فالزراعة ليست الخطوة الأولى، لأن الشعر المحيط بالمزروع قد يستمر في التساقط.",
    },
    temples: {
      name: "تراجع الصدغين",
      short: "الزاويتان تتراجعان والمقدمة بشكل حرف M.",
      body: "يتراجع الشعر عند الزاويتين ويبقى الوسط متقدماً. هذا من أكثر الأنماط شيوعاً عند الرجال، وغالباً ما تكون المنطقة المانحة فيه قوية.",
      signs: ["زاويتان أعمق مما في صورك القديمة", "شكل حرف M حين ترفع شعرك", "التاج ما زال ممتلئاً"],
      steps: ["يرسم الطبيب الخط الجديد على وجهك وتوافق عليه", "تُملأ الزاويتان ببصيلات مفردة الشعرة في المقدمة", "قد ينصح الطبيب بعلاج يحافظ على الشعر الموجود"],
      limit: "خط منخفض جداً في سن مبكرة قد يبدو غريباً لاحقاً إن استمر التراجع خلفه. الأفضل خط يناسبك بعد عشرين سنة أيضاً.",
    },
    crown: {
      name: "فراغ التاج",
      short: "دائرة خفيفة أعلى الرأس من الخلف مع تراجع الأمام.",
      body: "تظهر دائرة خفيفة في أعلى الرأس من الخلف، ومعها تراجع في المقدمة، وبينهما شريط من الشعر.",
      signs: ["دائرة فارغة تراها في صورة من الخلف", "تراجع أوضح عند الزاويتين", "شريط من الشعر يفصل بين المنطقتين"],
      steps: ["نبدأ غالباً بالمقدمة لأنها الأكثر تأثيراً على الوجه", "يُزرع التاج بعدها إن سمح مخزون المنطقة المانحة", "متابعة دورية، فقد تتسع الدائرة مع الوقت"],
      limit: "التاج يستهلك بصيلات كثيرة ونتيجته أبطأ ظهوراً من المقدمة. اسأل كم يبقى لك بعده.",
    },
    bald: {
      name: "أصلع",
      short: "الأعلى خالٍ والشعر باقٍ على الجوانب والخلف.",
      body: "اختفى الشعر من المقدمة حتى التاج، وبقي على الجوانب والخلف. الزراعة ممكنة إن كانت المنطقة المانحة قوية، لكن المخزون محدود.",
      signs: ["أعلى الرأس خالٍ من المقدمة إلى التاج", "حزام من الشعر حول الجوانب والخلف", "زغب خفيف أو لا شعر في الأعلى"],
      steps: ["نقيس كثافة المنطقة المانحة قبل أي وعد", "تُعطى المقدمة والوسط الأولوية، بكثافة متدرجة", "قد تحتاج الخطة إلى جلستين يفصل بينهما الطبيب"],
      limit: "لا تعود الكثافة كما كانت. الهدف تغطية طبيعية بما يتوفر من بصيلات.",
    },
    extensive: {
      name: "صلع واسع",
      short: "شريط رفيع فقط حول الأذنين وأسفل الرأس.",
      body: "لم يبقَ إلا شريط رفيع منخفض حول الأذنين وخلف الرأس. المساحة كبيرة والمخزون قليل، فالخطة هنا عن الاختيار.",
      signs: ["الشعر الباقي شريط ضيّق ومنخفض", "الجوانب نفسها أخفّ من قبل", "تساقط ممتد منذ سنوات طويلة"],
      steps: ["فحص دقيق للمنطقة المانحة، وأحياناً لشعر اللحية كمصدر إضافي", "زراعة المقدمة وحدها قد تكفي لإعادة إطار الوجه", "يمكن دمج الزراعة مع حلاقة قصيرة أو تصبيغ الفروة"],
      limit: "بعض الحالات لا تناسبها الزراعة. ومن حقك أن تسمع ذلك قبل أن تدفع.",
    },
    bare: {
      name: "أقرع",
      short: "لا شعر ظاهر في الرأس كله.",
      body: "قد يكون الرأس محلوقاً، وقد يكون الشعر سقط كله بسبب مرض مثل الثعلبة الشاملة. الفرق بينهما يغيّر كل شيء.",
      signs: ["إن كان محلوقاً ترى نقاط الشعر وتحس بها بعد يوم أو يومين", "إن سقط فالجلد أملس ولا ينبت شيء", "قد يسقط شعر الحاجبين أو الرموش أو الجسم أيضاً"],
      steps: ["طبيب الجلدية أولاً لمعرفة السبب", "لبعض أسباب التساقط الكامل علاجات دوائية يصفها الطبيب", "إن كان الرأس محلوقاً فقط، نحدد نوعك الحقيقي بعد نمو الشعر قليلاً"],
      limit: "الزراعة تحتاج إلى منطقة مانحة. بدون شعر في الخلف والجوانب لا يوجد ما يُنقل.",
    },
    women: {
      name: "ترقق عند النساء",
      short: "الفرق يتسع والخط الأمامي يبقى غالباً.",
      body: "يتسع الفرق في وسط الرأس ويقل الحجم، بينما يبقى الخط الأمامي في مكانه غالباً. الأسباب كثيرة، وكثير منها له علاج.",
      signs: ["فرق أوسع مما في صورك القديمة", "ربطة الشعر أنحف", "تساقط زاد بعد ولادة أو مرض أو حمية قاسية"],
      steps: ["تحديد السبب أولاً، مثل نقص الحديد أو الغدة أو الهرمونات", "علاج السبب، ثم خيارات موضعية يحددها الطبيب", "الزراعة لحالات مختارة حين تكون المنطقة المانحة ثابتة"],
      limit: "الجراحة ليست الحل دائماً. وأخبري الطبيب إن كنتِ حاملاً أو مرضعاً، فبعض الأدوية لا تناسبك.",
    },
  },
};

const en: Copy = {
  title: "Which one looks like your hair?",
  lead: "Eight types on a 3D head. Pick a type, turn the head, then open the page of the closest one.",
  pick: "Pick a hair type",
  drag: "Drag to turn the head",
  canvas: (name) => `3D head: ${name}. Use the arrow keys to turn it.`,
  now: "As it is now",
  plan: "Graft plan",
  planNote: "Copper shows where grafts usually go. An illustration, not a promised result.",
  note: "Illustrative models, not patients. A diagnosis needs an examination.",
  details: "Open this type’s page",
  signs: "How to recognise it",
  steps: "What can be done",
  limit: "Know this before you decide",
  stage: "Norwood stage",
  grafts: "Estimated grafts",
  start: "Starting point",
  noStage: "Not applicable",
  noGrafts: "No transplant for now",
  noTechnique: "Examination first",
  calculate: "Calculate your plan",
  assess: "Send photos for a first opinion",
  all: "All types",
  previous: "Previous type",
  next: "Next type",
  compare: "The types side by side",
  field: "Hair type",
  journey: {
    label: "The hair journey", skip: "Skip the journey", scroll: "Scroll down", jump: "Go to a stage",
    gameTitle: "Now you plant it", gameLead: "Move the mouse or your finger over the top of the head.",
    grafts: "estimated grafts", again: "Start again", turn: "Turn the head", done: "Nice coverage. Calculate your real plan",
    gameNote: "Just an illustration. The doctor sets the real number.",
    opening: "Every line here starts with a hair.", whose: "Choose a story", man: "Man", woman: "Woman", density: "of the parting filled",
    strong: "And it grows back", womanStrong: "And it fills again",
    gameBack: "Back again", womanBack: "Filled again", backLead: "Just as the story began. In real life the density after a transplant is usually lower than the original, and the doctor explains what to expect.",
    womanTitle: "Now fill the parting", womanLead: "Move the mouse or your finger along the parting on top.",
    womanNote: "Just an illustration. Much of the thinning women have is treated without a transplant, and the doctor looks for the cause first.", womanDone: "Send photos for a first opinion",
    women: [
      { name: "Full density", short: "A fine parting, with hair covering the scalp.", mark: null },
      { name: "Early thinning", short: "More hair falls than usual and the parting starts to show.", mark: null },
      { name: "Wider parting", short: "A line of scalp shows in the middle. The hairline stays in place.", mark: "Ludwig I" },
      { name: "Clear thinning", short: "The area around the parting widens and the volume drops.", mark: "Ludwig II" },
      { name: "Advanced thinning", short: "The scalp shows on top, while the hair framing the face usually stays.", mark: "Ludwig III" },
    ],
  },
  types: {
    full: {
      name: "Full hair",
      short: "Good density and a steady hairline.",
      body: "The hairline is where it was and the density is even. You do not need a transplant. Keeping an eye on changes is enough.",
      signs: ["The hairline matches your older photos", "The scalp does not show in normal light", "A little daily shedding when you wash or comb"],
      steps: ["Take photos from the same five angles every six months", "See a doctor if shedding suddenly increases or the line moves", "If baldness runs in your family, an early check helps"],
      limit: "A head that does not need a transplant should not get one. A clinic that suggests it is not on your side.",
    },
    shedding: {
      name: "Shedding hair",
      short: "Thinner all over, with scalp showing on top.",
      body: "The hair is still there but thinner, and the scalp shows through on top. The cause can be inherited or temporary, and each cause is treated differently.",
      signs: ["More hair than usual on the pillow or in the drain", "Scalp showing under strong light or when wet", "A thinner fringe or ponytail"],
      steps: ["Find the cause first. The doctor may ask for blood tests", "Discuss medicines and their side effects with the doctor", "Plasma sessions may help in some cases"],
      limit: "While shedding is active, a transplant is not the first step: the hair around the grafts can keep falling.",
    },
    temples: {
      name: "Receding temples",
      short: "The corners move back and leave an M shape.",
      body: "Hair pulls back at both corners while the middle stays forward. It is one of the most common patterns in men, and the donor area is often still strong.",
      signs: ["Deeper corners than in your older photos", "An M shape when you push your hair back", "The crown is still full"],
      steps: ["The doctor draws the new line on your face and you approve it", "The corners are filled, with single-hair grafts at the front", "The doctor may suggest treatment that protects the hair you have"],
      limit: "A very low line at a young age can look odd later if the hair behind it keeps receding. Choose one that suits you in twenty years too.",
    },
    crown: {
      name: "Open crown",
      short: "A thin circle at the back, with the front receding.",
      body: "A thin circle appears at the top of the back of the head, the front recedes, and a band of hair stays between them.",
      signs: ["An empty circle in a photo from behind", "Clearer recession at the corners", "A band of hair between the two areas"],
      steps: ["The front usually comes first, because it changes the face the most", "The crown follows if the donor area allows it", "Regular reviews, because the circle can widen over time"],
      limit: "The crown uses many grafts and shows results later than the front. Ask how many you will have left.",
    },
    bald: {
      name: "Bald on top",
      short: "Bare on top, with hair at the sides and back.",
      body: "The hair is gone from the front to the crown and remains at the sides and back. A transplant is possible with a strong donor area, but the supply is limited.",
      signs: ["Bare from the front to the crown", "A band of hair around the sides and back", "Fine fuzz or nothing on top"],
      steps: ["Measure the donor density before promising anything", "Give the front and middle priority, with graded density", "The plan may need two sessions, spaced by the doctor"],
      limit: "The old density does not come back. The goal is natural coverage with the grafts available.",
    },
    extensive: {
      name: "Extensive baldness",
      short: "Only a low, narrow band around the ears.",
      body: "Only a low, narrow band is left around the ears and the back. The area is large and the supply is small, so the plan is about choosing.",
      signs: ["The remaining hair is a low, narrow band", "The sides are thinner than before", "Hair loss that has gone on for many years"],
      steps: ["Examine the donor area closely, and sometimes beard hair as an extra source", "Restoring the front alone can be enough to frame the face", "It can be combined with a short cut or scalp pigmentation"],
      limit: "Some people are not candidates for a transplant. You deserve to hear that before you pay.",
    },
    bare: {
      name: "Bare scalp",
      short: "No visible hair anywhere on the head.",
      body: "The head may be shaved, or all the hair may have fallen because of a condition such as alopecia totalis. Which one it is changes everything.",
      signs: ["If shaved, you see and feel stubble after a day or two", "If it fell out, the skin is smooth and nothing grows", "Eyebrows, lashes or body hair may fall too"],
      steps: ["A dermatologist first, to find the cause", "Some causes of complete hair loss have medicines a doctor can prescribe", "If it is only shaved, we find your real type once the hair has grown a little"],
      limit: "A transplant needs a donor area. Without hair at the back and sides, there is nothing to move.",
    },
    women: {
      name: "Thinning in women",
      short: "The parting widens, the hairline usually stays.",
      body: "The parting widens and the volume drops, while the hairline usually stays in place. There are many causes, and many of them can be treated.",
      signs: ["A wider parting than in your older photos", "A thinner ponytail", "Shedding that increased after childbirth, illness or a strict diet"],
      steps: ["Find the cause first, such as iron, thyroid or hormones", "Treat the cause, then consider topical options chosen by the doctor", "A transplant suits selected cases with a stable donor area"],
      limit: "Surgery is not always the answer. Tell the doctor if you are pregnant or breastfeeding, because some medicines are not suitable.",
    },
  },
};

export const hairTypesCopy: Record<Lang, Copy> = { ar, en };
