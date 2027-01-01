const SITE_URL = "https://www.motqen.site";

export type ReminderLesson = { time: string; title: string; teacherName: string };

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

// "Your lessons today", sent each morning to students who have any.
export function buildDailyReminderEmail(params: { name: string; lessons: ReminderLesson[]; preferencesUrl: string }) {
  const { name, lessons, preferencesUrl } = params;
  const subject = lessons.length === 1 ? `تذكير: ${lessons[0].title} اليوم ${lessons[0].time}` : "تذكير: حصصك اليوم في متقن";
  const rows = lessons
    .map(
      (l) => `<tr>
                <td style="padding:12px 16px;border-bottom:1px solid #EDE3CD;font-size:15px;color:#2E2418;">
                  <strong>${escapeHtml(l.title)}</strong><br />
                  <span style="font-size:13px;color:#7F7567;">مع ${escapeHtml(l.teacherName)}</span>
                </td>
                <td style="padding:12px 16px;border-bottom:1px solid #EDE3CD;font-size:15px;font-weight:700;color:#A97F32;white-space:nowrap;">${escapeHtml(l.time)}</td>
              </tr>`
    )
    .join("");

  const html = `<!doctype html>
<html dir="rtl" lang="ar">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#FBF7EE;font-family:'Segoe UI',Tahoma,Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background-color:#FFFFFF;border-radius:20px;border:1px solid #EDE3CD;">
          <tr><td align="center" style="padding:28px 28px 8px;"><img src="${SITE_URL}/icon.png" alt="متقن" width="52" height="52" style="display:block;border-radius:50%;" /></td></tr>
          <tr><td align="right" dir="rtl" style="padding:8px 28px;">
            <h1 style="margin:0 0 6px;font-size:20px;color:#2E2418;">السلام عليكم${name ? ` ${escapeHtml(name)}` : ""}،</h1>
            <p style="margin:0;font-size:15px;line-height:1.8;color:#7F7567;">هذه حصصك اليوم، بتوقيت غزة:</p>
          </td></tr>
          <tr><td dir="rtl" style="padding:8px 28px 20px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #EDE3CD;border-radius:12px;">${rows}</table>
          </td></tr>
          <tr><td align="center" style="padding:0 28px 28px;">
            <a href="${SITE_URL}/dashboard/student" style="display:inline-block;background-color:#A97F32;color:#FFFFFF;font-size:15px;font-weight:700;text-decoration:none;padding:13px 30px;border-radius:999px;">الذهاب إلى حصصي</a>
          </td></tr>
          <tr><td align="center" dir="rtl" style="border-top:1px solid #EDE3CD;padding:16px 28px;font-size:12px;color:#7F7567;">
            لا تريد هذا التذكير؟ <a href="${preferencesUrl}" style="color:#A97F32;">أوقفه من هنا</a>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;

  const text = `السلام عليكم ${name}\nحصصك اليوم (بتوقيت غزة):\n${lessons.map((l) => `- ${l.time}: ${l.title} مع ${l.teacherName}`).join("\n")}\n\nلإيقاف التذكير: ${preferencesUrl}`;
  return { subject, html, text };
}
