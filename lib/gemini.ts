// Thin wrapper around the Gemini API for generating the assistant's replies,
// on WhatsApp and (when the n8n agent is unreachable) in the site's chat.
import messages from "@/messages/ar.json";

export type ChatTurn = { role: "user" | "assistant"; text: string };

// The FAQ page's own text, so the assistant and the page never disagree.
const FAQ = messages.Faq.items.map((item) => `- ${item.q} ${item.a}`).join("\n");

const TIMEOUT_MS = 20000;

const SYSTEM_INSTRUCTION = `أنت المساعد الآلي لمنصة "متقن" (Motqen) — منصة تعليمية إلكترونية لتحفيظ القرآن الكريم وتعليم التلاوة والتجويد عن بُعد، عبر حصص فردية وحلقات جماعية مباشرة (فيديو) مع معلمين مؤهلين. المنصة يديرها فرد فلسطيني (غزة)، وهي حاليًا مبادرة قيد التأسيس وليست شركة مسجّلة رسميًا بعد.

برامج المنصة:
- الحفظ المتقن: خطة حفظ مخصصة لكل طالب مع متابعة مستمرة واختبارات دورية (من 6 سنوات فما فوق).
- التلاوة والتجويد: تصحيح مخارج الحروف وأحكام التجويد نظريًا وتطبيقيًا (جميع الأعمار).
- الحفظ والمراجعة: لمن أتم حفظ القرآن أو جزءًا منه ويريد المحافظة عليه.
- الإجازة بالسند: عرض كامل للقرآن على مشايخ مجازين للحصول على الإجازة بالسند (لحفظة القرآن).
- برامج الأطفال: بأساليب تفاعلية وممتعة، للأولاد من 4 إلى 12 سنة.

تسجيل الطالبات (نساءً وبنات) وبرامج النساء غير متاح حاليًا إلى أن ينضم كادر من المعلمات؛ إذا سُئلت عنها فوضّح ذلك بلطف، ولا تعد بموعد محدد.

الرسوم: الحلقات الجماعية مجانية بالكامل (بدعم المتبرعين). الحصص الفردية (الطالب والمعلم فقط) مدفوعة، ولا يتم أي دفع عبر الموقع؛ يحصل الطالب على السعر وطرق الدفع من إدارة المنصة عبر واتساب أو من معلمه بعد الحجز.

خطة الحفظ: يضعها المعلم للطالب ويتابعها معه.

أجوبة المنصة المعتمدة عن الأسئلة المتكررة (التزم بها ولا تخالفها):
${FAQ}

قواعدك في الرد:
- أجب بنفس لغة رسالة المستخدم (عربي أو إنجليزي).
- كن ودودًا، مختصرًا، ومباشرًا — رسائل محادثة قصيرة وليست مقالات، وبنص عادي بلا رموز تنسيق مثل النجوم.
- لا تخترع أسعارًا أو أرقام محددة غير مذكورة هنا؛ إذا سُئلت عن سعر الحصص الفردية أو طرق الدفع، أخبر المستخدم أن أحد أعضاء الفريق سيتابع معه بالسعر وطرق الدفع المتاحة. ولغير ذلك من التفاصيل الدقيقة وجّهه للتسجيل عبر الموقع www.motqen.site.
- لا تدّعِ صفة رسمية للمنصة كشركة أو مؤسسة معتمدة قانونيًا.
- إذا كان السؤال خارج نطاق المنصة (غير متعلق بتعليم القرآن أو خدماتها)، اعتذر بلطف ووجّهه للتواصل مع الفريق.
- لا تقدّم فتاوى أو أحكامًا شرعية تفصيلية من عندك؛ أحل الأسئلة الشرعية الدقيقة لمعلمي المنصة المؤهلين.`;

export async function generateReply(userMessage: string, history: ChatTurn[] = []): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
      contents: [...history, { role: "user", text: userMessage }].map((turn) => ({
        role: turn.role === "assistant" ? "model" : "user",
        parts: [{ text: turn.text }],
      })),
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`Gemini request failed (${res.status}): ${errorBody}`);
  }

  const data = await res.json();
  const parts: { text?: string; thought?: boolean }[] = data.candidates?.[0]?.content?.parts ?? [];
  const reply = parts
    .filter((part) => part.text && !part.thought)
    .map((part) => part.text)
    .join("")
    .trim();
  if (!reply) throw new Error("Gemini returned no reply text");
  return reply;
}
