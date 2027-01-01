import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isValidReminderToken } from "@/lib/reminders";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function page(body: string, status = 200) {
  return new NextResponse(
    `<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>تذكير الحصص | متقن</title></head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#FBF7EE;color:#2E2418;font-family:'Segoe UI',Tahoma,Arial,sans-serif;text-align:center"><main style="padding:24px;max-width:420px">${body}</main></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } }
  );
}

const button = (action: string, label: string) =>
  `<form method="post"><input type="hidden" name="action" value="${action}"><button style="border:0;border-radius:999px;background:#A97F32;color:#fff;font:inherit;font-weight:700;padding:13px 30px;cursor:pointer">${label}</button></form>`;

function studentFrom(req: NextRequest): string | null {
  const secret = process.env.CRON_SECRET;
  const id = req.nextUrl.searchParams.get("s") ?? "";
  const token = req.nextUrl.searchParams.get("t") ?? "";
  return secret && UUID_RE.test(id) && isValidReminderToken(id, token, secret) ? id : null;
}

// Opening the link only shows a button: mail scanners open links on their own,
// and must not switch anyone's reminders off.
export async function GET(req: NextRequest) {
  if (!studentFrom(req)) return page("<p>هذا الرابط غير صالح.</p>", 400);
  return page(`<h1 style="font-size:20px">إيقاف تذكير الحصص؟</h1><p>لن تصلك رسالة الصباح بحصص اليوم.</p>${button("off", "أوقف التذكير")}`);
}

export async function POST(req: NextRequest) {
  const studentId = studentFrom(req);
  if (!studentId) return page("<p>هذا الرابط غير صالح.</p>", 400);
  const form = await req.formData().catch(() => null);
  const on = form?.get("action") === "on";
  const { error } = await createAdminClient().from("students").update({ email_reminders: on }).eq("id", studentId);
  if (error) return page("<p>تعذّر الحفظ، حاول مرة أخرى لاحقًا.</p>", 502);
  return on
    ? page("<h1 style=\"font-size:20px\">عاد التذكير</h1><p>ستصلك رسالة كل صباح فيه حصة.</p>")
    : page(`<h1 style="font-size:20px">أُوقف التذكير</h1><p>إن كان ذلك بالخطأ:</p>${button("on", "أعد التذكير")}`);
}
