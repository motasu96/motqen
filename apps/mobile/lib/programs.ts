// Local copy of the program catalog for the mobile app. Kept in sync by
// hand with ../../data/programs.ts on the web app until this becomes a
// shared package. English translations are left out of this first cut.

export type ProgramCourse = {
  slug: string;
  title: string;
  description: string;
};

export type Program = {
  slug: string;
  title: string;
  short: string;
  description: string;
  ageGroup: string;
  // Who the program is for; signup hides the ones that don't fit the student.
  category: "children" | "adults" | "women" | "all";
  // Temporarily not offered: hidden from the public pages, signup and new
  // circles, but still known by name for existing students, groups and
  // certificates. Delete the line on the program to bring it back.
  paused?: boolean;
  features: string[];
  courses?: ProgramCourse[];
};

export const programs: Program[] = [
  {
    slug: "hifz-mutqan",
    category: "all",
    title: "الحفظ المتقن",
    short: "حفظ القرآن الكريم بخطة متقنة ومتابعة مستمرة",
    description:
      "برنامج تفاعلي مصمم لحفظ كتاب الله وفق خطة محكمة تراعي مستوى الطالب، بمتابعة مستمرة من المعلم واختبارات دورية تعين على رسوخ الحفظ وإتقانه.",
    ageGroup: "من 6 سنوات فما فوق",
    features: [
      "خطة حفظ مخصصة لكل طالب",
      "متابعة مستمرة من المعلم",
      "اختبارات ومراجعات دورية",
      "تقرير بالتقدّم في حساب الطالب",
      "شهادات عند إتمام الأجزاء",
    ],
  },
  {
    slug: "tilawa-tajweed",
    category: "all",
    title: "التلاوة والتجويد",
    short: "تعلم القراءة الصحيحة وأحكام التجويد",
    description:
      "برنامج متخصص لتصحيح التلاوة وإتقان أحكام التجويد النظرية والتطبيقية، مع معلمين متقنين للتلاوة.",
    ageGroup: "جميع الأعمار",
    features: [
      "تصحيح مخارج الحروف",
      "أحكام التجويد نظريًا وتطبيقيًا",
      "تدريب صوتي مباشر",
      "متابعة فردية دقيقة",
    ],
    courses: [
      {
        slug: "qaida-nooraniyah",
        title: "القاعدة النورانية",
        description:
          "منهج تأسيسي لتعلم الحروف العربية ومخارجها وأحكام النطق الأساسية، خطوة أولى قبل بدء تلاوة القرآن، مناسب للمبتدئين تمامًا وغير الناطقين بالعربية.",
      },
      {
        slug: "tajweed-foundational",
        title: "أحكام التجويد التأهيلية",
        description:
          "المستوى التمهيدي لأحكام التجويد: مخارج الحروف، صفاتها، وأبرز الأحكام الأساسية كالنون الساكنة والتنوين والمدود، تأسيسًا سليمًا لما بعده.",
      },
      {
        slug: "tajweed-advanced",
        title: "أحكام التجويد العليا",
        description:
          "مستوى متقدم يتعمق في تفصيلات الأحكام وتطبيقاتها الدقيقة، ويهيئ الطالب للانتقال إلى القراءات ومراحل الإجازة.",
      },
      {
        slug: "sanad-qualification",
        title: "تأهيل السند",
        description:
          "برنامج تحضيري لمن يرغب في التقدم لبرنامج الإجازة بالسند، يراجع فيه الطالب ضبط تلاوته وأحكامه استعدادًا للعرض الكامل على المشايخ المجازين.",
      },
    ],
  },
  {
    slug: "muraja-hifz",
    category: "all",
    title: "الحفظ والمراجعة",
    short: "برامج مخصصة للمراجعة والحفظ بإشراف متخصص",
    description:
      "برنامج مصمم لمن أتم حفظ القرآن أو جزء منه ويريد المحافظة عليه، عبر خطة مراجعة دورية منظمة تمنع التفلت وتثبت المحفوظ.",
    ageGroup: "جميع الأعمار",
    features: [
      "خطة مراجعة دورية منظمة",
      "إشراف متخصص على التثبيت",
      "تقرير بالتقدّم في حساب الطالب",
      "مرونة في اختيار المقدار اليومي",
    ],
  },
  {
    slug: "qiraat-ashr",
    category: "adults",
    title: "الإجازة بالسند",
    short: "اعرض القرآن كاملًا على شيخ مجاز لنيل الإجازة بالسند المتصل إلى النبي ﷺ",
    description:
      "برنامج مخصص لحفظة القرآن الكريم الراغبين في الحصول على الإجازة بسند متصل، عبر عرض كامل للقرآن على مشايخ مجازين وفق الضوابط الشرعية المعتبرة لنقل الإسناد.",
    ageGroup: "لحفظة القرآن الكريم",
    features: [
      "عرض كامل للقرآن على مشايخ مجازين",
      "إجازة بسند متصل",
      "مشايخ متخصصون في الإسناد والرواية",
      "مواعيد مرنة تناسب الحفظة",
    ],
  },
  {
    slug: "bara-em-mutqin",
    category: "children",
    title: "برامج الأطفال",
    short: "برامج تعليمية للأطفال بأساليب ممتعة وتفاعلية",
    description:
      "برنامج خاص بالأطفال يجمع بين حفظ القرآن وتعلم آدابه بأساليب تفاعلية ومحفزة، في بيئة آمنة تراعي الفروق العمرية لكل طفل.",
    ageGroup: "أولاد من 4 إلى 12 سنة",
    features: [
      "أساليب تعليمية ممتعة وتفاعلية",
      "معلمون متخصصون في تعليم الأطفال",
      "تشجيع وتحفيز مستمر",
      "تقرير بتقدّم الطفل في حسابه",
    ],
  },
  {
    slug: "barnamej-nisaa",
    paused: true, // until women teachers join
    category: "women",
    title: "برامج النساء",
    short: "برامج خاصة للنساء بخصوصية تامة",
    description:
      "برامج تعليمية شاملة (حفظ، تلاوة، تجويد) مخصصة للنساء، بإشراف كامل من معلمات متقنات وفي خصوصية تامة تناسب احتياجاتهن.",
    ageGroup: "برنامج خاص بالنساء",
    features: [
      "معلمات متقنات فقط",
      "خصوصية تامة في الحصص",
      "خطط مرنة تناسب انشغال المرأة",
      "جميع المسارات: حفظ، تلاوة، مراجعة",
    ],
  },
];

// The programs currently on offer. Use this wherever someone picks or browses
// a program; use `programs` / getProgramBySlug to look up an existing one.
export const openPrograms = programs.filter((p) => !p.paused);

export function getProgramBySlug(slug: string) {
  return programs.find((p) => p.slug === slug);
}
