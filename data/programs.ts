export type ProgramCourse = {
  slug: string;
  title: string;
  description: string;
  en: { title: string; description: string };
};

export type ProgramTranslation = {
  title: string;
  short: string;
  description: string;
  ageGroup: string;
  features: string[];
};

export type Program = {
  slug: string;
  title: string;
  short: string;
  description: string;
  icon: "quran" | "tilawa" | "review" | "kids" | "family" | "women" | "qiraat";
  image: string;
  category: "children" | "adults" | "women" | "all";
  featured?: boolean;
  // Temporarily not offered: hidden from the public pages, signup and new
  // circles, but still known by name for existing students, groups and
  // certificates. Delete the line on the program to bring it back.
  paused?: boolean;
  price: number;
  sessionMinutes: number;
  sessionsPerWeek: number;
  ageGroup: string;
  features: string[];
  courses?: ProgramCourse[];
  en: ProgramTranslation;
};

export const programs: Program[] = [
  {
    slug: "hifz-mutqan",
    image: "/images/prog-hifz.png",
    title: "الحفظ المتقن",
    short: "حفظ القرآن الكريم بخطة متقنة ومتابعة مستمرة",
    description:
      "برنامج تفاعلي مصمم لحفظ كتاب الله وفق خطة محكمة تراعي مستوى الطالب، بمتابعة مستمرة من المعلم واختبارات دورية تعين على رسوخ الحفظ وإتقانه.",
    icon: "quran",
    category: "all",
    featured: true,
    price: 450,
    sessionMinutes: 45,
    sessionsPerWeek: 5,
    ageGroup: "من 6 سنوات فما فوق",
    features: [
      "خطة حفظ مخصصة لكل طالب",
      "متابعة مستمرة من المعلم",
      "اختبارات ومراجعات دورية",
      "تقرير بالتقدّم في حساب الطالب",
      "شهادات عند إتمام الأجزاء",
    ],
    en: {
      title: "Mastery Memorization",
      short: "Memorize the Holy Quran with a precise plan and continuous follow-up",
      description:
        "An interactive program designed to memorize the Book of Allah according to a well-structured plan that considers the student's level, with continuous teacher follow-up and periodic tests that help make the memorization solid.",
      ageGroup: "6 years and up",
      features: [
        "A memorization plan tailored to each student",
        "Continuous follow-up from the teacher",
        "Periodic tests and reviews",
        "A progress report in the student's account",
        "Certificates for completed juz'",
      ],
    },
  },
  {
    slug: "tilawa-tajweed",
    image: "/images/prog-tilawa.png",
    title: "التلاوة والتجويد",
    short: "تعلم القراءة الصحيحة وأحكام التجويد",
    description:
      "برنامج متخصص لتصحيح التلاوة وإتقان أحكام التجويد النظرية والتطبيقية، مع معلمين متقنين للتلاوة.",
    icon: "tilawa",
    category: "all",
    price: 380,
    sessionMinutes: 40,
    sessionsPerWeek: 3,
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
        en: {
          title: "An-Nooraniyah Qaida",
          description:
            "A foundational method for learning Arabic letters, their articulation points, and basic pronunciation rules — the first step before beginning Quran recitation, suited for absolute beginners and non-Arabic speakers.",
        },
      },
      {
        slug: "tajweed-foundational",
        title: "أحكام التجويد التأهيلية",
        description:
          "المستوى التمهيدي لأحكام التجويد: مخارج الحروف، صفاتها، وأبرز الأحكام الأساسية كالنون الساكنة والتنوين والمدود، تأسيسًا سليمًا لما بعده.",
        en: {
          title: "Foundational Tajweed Rules",
          description:
            "The introductory level of Tajweed rules: articulation points, letter characteristics, and core rules such as noon sakinah, tanween, and madd — building a solid foundation for what follows.",
        },
      },
      {
        slug: "tajweed-advanced",
        title: "أحكام التجويد العليا",
        description:
          "مستوى متقدم يتعمق في تفصيلات الأحكام وتطبيقاتها الدقيقة، ويهيئ الطالب للانتقال إلى القراءات ومراحل الإجازة.",
        en: {
          title: "Advanced Tajweed Rules",
          description:
            "An advanced level that delves into the finer details and precise applications of Tajweed rules, preparing the student to move on to the Qira'at and Ijazah stages.",
        },
      },
      {
        slug: "sanad-qualification",
        title: "تأهيل السند",
        description:
          "برنامج تحضيري لمن يرغب في التقدم لبرنامج الإجازة بالسند، يراجع فيه الطالب ضبط تلاوته وأحكامه استعدادًا للعرض الكامل على المشايخ المجازين.",
        en: {
          title: "Sanad Qualification",
          description:
            "A preparatory program for those wishing to apply for the Ijazah with Sanad program, in which the student refines the accuracy of their recitation and rules in preparation for the full recitation to licensed sheikhs.",
        },
      },
    ],
    en: {
      title: "Recitation & Tajweed",
      short: "Learn correct recitation and the rules of Tajweed",
      description:
        "A specialized program to correct recitation and master the theoretical and practical rules of Tajweed, with teachers skilled in recitation.",
      ageGroup: "All ages",
      features: [
        "Correcting letter articulation points",
        "Tajweed rules, theory and practice",
        "Live vocal training",
        "Precise individual follow-up",
      ],
    },
  },
  {
    slug: "muraja-hifz",
    image: "/images/prog-muraja.png",
    title: "الحفظ والمراجعة",
    short: "برامج مخصصة للمراجعة والحفظ بإشراف متخصص",
    description:
      "برنامج مصمم لمن أتم حفظ القرآن أو جزء منه ويريد المحافظة عليه، عبر خطة مراجعة دورية منظمة تمنع التفلت وتثبت المحفوظ.",
    icon: "review",
    category: "all",
    price: 350,
    sessionMinutes: 40,
    sessionsPerWeek: 4,
    ageGroup: "جميع الأعمار",
    features: [
      "خطة مراجعة دورية منظمة",
      "إشراف متخصص على التثبيت",
      "تقرير بالتقدّم في حساب الطالب",
      "مرونة في اختيار المقدار اليومي",
    ],
    en: {
      title: "Memorization & Review",
      short: "Specialized programs for reviewing and retaining memorization",
      description:
        "A program designed for those who have completed memorizing the Quran, or part of it, and want to preserve it, through an organized periodic review plan that prevents forgetting and reinforces what has been memorized.",
      ageGroup: "All ages",
      features: [
        "An organized periodic review plan",
        "Specialized supervision for retention",
        "A progress report in the student's account",
        "Flexibility in choosing the daily amount",
      ],
    },
  },
  {
    slug: "qiraat-ashr",
    image: "/images/prog-qiraat.png",
    title: "الإجازة بالسند",
    short: "اعرض القرآن كاملًا على شيخ مجاز لنيل الإجازة بالسند المتصل إلى النبي ﷺ",
    description:
      "برنامج مخصص لحفظة القرآن الكريم الراغبين في الحصول على الإجازة بسند متصل، عبر عرض كامل للقرآن على مشايخ مجازين وفق الضوابط الشرعية المعتبرة لنقل الإسناد.",
    icon: "qiraat",
    category: "adults",
    price: 500,
    sessionMinutes: 60,
    sessionsPerWeek: 3,
    ageGroup: "لحفظة القرآن الكريم",
    features: [
      "عرض كامل للقرآن على مشايخ مجازين",
      "إجازة بسند متصل",
      "مشايخ متخصصون في الإسناد والرواية",
      "مواعيد مرنة تناسب الحفظة",
    ],
    en: {
      title: "Ijazah with Sanad",
      short: "Recite the whole Quran to a licensed sheikh to earn an Ijazah with a chain connected to the Prophet ﷺ",
      description:
        "A dedicated program for those who have memorized the Holy Quran and wish to obtain an Ijazah with a connected chain of transmission, through a full recitation to licensed sheikhs according to the recognized standards for transmitting the sanad.",
      ageGroup: "For those who have memorized the Quran",
      features: [
        "A full recitation of the Quran to licensed sheikhs",
        "An Ijazah with a connected chain",
        "Sheikhs specialized in isnad and transmission",
        "Flexible timing suited to memorizers",
      ],
    },
  },
  {
    slug: "bara-em-mutqin",
    image: "/images/prog-kids.png",
    title: "برامج الأطفال",
    short: "برامج تعليمية للأطفال بأساليب ممتعة وتفاعلية",
    description:
      "برنامج خاص بالأطفال يجمع بين حفظ القرآن وتعلم آدابه بأساليب تفاعلية ومحفزة، في بيئة آمنة تراعي الفروق العمرية لكل طفل.",
    icon: "kids",
    category: "children",
    price: 320,
    sessionMinutes: 30,
    sessionsPerWeek: 4,
    ageGroup: "أولاد من 4 إلى 12 سنة",
    features: [
      "أساليب تعليمية ممتعة وتفاعلية",
      "معلمون متخصصون في تعليم الأطفال",
      "تشجيع وتحفيز مستمر",
      "تقرير بتقدّم الطفل في حسابه",
    ],
    en: {
      title: "Children's Programs",
      short: "Educational programs for children with fun, interactive methods",
      description:
        "A program dedicated to children that combines memorizing the Quran with learning its manners through interactive, motivating methods, in a safe environment that accounts for each child's age differences.",
      ageGroup: "Boys, 4 to 12 years old",
      features: [
        "Fun, interactive teaching methods",
        "Teachers specialized in child education",
        "Continuous encouragement",
        "The child's progress report in their account",
      ],
    },
  },
  {
    slug: "barnamej-nisaa",
    paused: true, // until women teachers join
    image: "/images/prog-nisaa.png",
    title: "برامج النساء",
    short: "برامج خاصة للنساء بخصوصية تامة",
    description:
      "برامج تعليمية شاملة (حفظ، تلاوة، تجويد) مخصصة للنساء، بإشراف كامل من معلمات متقنات وفي خصوصية تامة تناسب احتياجاتهن.",
    icon: "women",
    category: "women",
    price: 400,
    sessionMinutes: 40,
    sessionsPerWeek: 4,
    ageGroup: "برنامج خاص بالنساء",
    features: [
      "معلمات متقنات فقط",
      "خصوصية تامة في الحصص",
      "خطط مرنة تناسب انشغال المرأة",
      "جميع المسارات: حفظ، تلاوة، مراجعة",
    ],
    en: {
      title: "Women's Programs",
      short: "Dedicated programs for women with complete privacy",
      description:
        "Comprehensive educational programs (memorization, recitation, Tajweed) dedicated to women, fully supervised by masterful female teachers and in complete privacy suited to their needs.",
      ageGroup: "A program dedicated to women",
      features: [
        "Masterful female teachers only",
        "Complete privacy in sessions",
        "Flexible plans that fit a woman's schedule",
        "All tracks: memorization, recitation, review",
      ],
    },
  },
];

// The programs currently on offer. Use this wherever someone picks or browses
// a program; use `programs` / getProgramBySlug to look up an existing one.
export const openPrograms = programs.filter((p) => !p.paused);

export function getProgramBySlug(slug: string) {
  return programs.find((p) => p.slug === slug);
}
