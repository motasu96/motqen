import { NextRequest, NextResponse } from "next/server";
import { ChatTurn, generateReply } from "@/lib/gemini";

const MAX_MESSAGE_LENGTH = 2000;
const MAX_HISTORY_TURNS = 8;
const N8N_TIMEOUT_MS = 12000;

function extractReply(data: unknown): string | null {
  if (typeof data === "string") return data;
  if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    for (const key of ["reply", "output", "text", "message", "answer"]) {
      if (typeof obj[key] === "string") return obj[key] as string;
    }
  }
  return null;
}

// Earlier turns of this conversation, as the widget sends them. A model expects
// the first one to be the visitor's.
function parseHistory(value: unknown): ChatTurn[] {
  if (!Array.isArray(value)) return [];
  const turns = value
    .slice(-MAX_HISTORY_TURNS)
    .filter(
      (t): t is ChatTurn => (t?.role === "user" || t?.role === "assistant") && typeof t.text === "string" && t.text !== ""
    )
    .map((t) => ({ role: t.role, text: t.text.slice(0, MAX_MESSAGE_LENGTH) }));
  const first = turns.findIndex((t) => t.role === "user");
  return first === -1 ? [] : turns.slice(first);
}

async function askN8n(webhookUrl: string, body: object): Promise<string> {
  const res = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(N8N_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`n8n answered ${res.status}`);
  const reply = extractReply(await res.json().catch(() => null));
  if (!reply) throw new Error("n8n returned no reply");
  return reply;
}

// The n8n agent answers when it is set up and reachable; otherwise Gemini does,
// so one service being down doesn't silence the assistant.
export async function POST(req: NextRequest) {
  const webhookUrl = process.env.N8N_CHAT_WEBHOOK_URL;
  const hasGemini = Boolean(process.env.GEMINI_API_KEY);
  if (!webhookUrl && !hasGemini) {
    return NextResponse.json({ error: "Chat agent is not configured" }, { status: 501 });
  }

  let payload: { message?: unknown; sessionId?: unknown; locale?: unknown; history?: unknown };
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const message = typeof payload.message === "string" ? payload.message.trim().slice(0, MAX_MESSAGE_LENGTH) : "";
  const sessionId = typeof payload.sessionId === "string" ? payload.sessionId.slice(0, 100) : "";
  const locale = typeof payload.locale === "string" ? payload.locale.slice(0, 5) : "ar";

  if (!message || !sessionId) {
    return NextResponse.json({ error: "message and sessionId are required" }, { status: 400 });
  }

  if (webhookUrl) {
    try {
      return NextResponse.json({ reply: await askN8n(webhookUrl, { message, sessionId, locale, source: "motqen-site" }) });
    } catch (err) {
      console.error("[site-chat] n8n failed", err);
    }
  }
  if (hasGemini) {
    try {
      return NextResponse.json({ reply: await generateReply(message, parseHistory(payload.history)) });
    } catch (err) {
      console.error("[site-chat] Gemini failed", err);
    }
  }
  return NextResponse.json({ error: "Chat agent failed to respond" }, { status: 502 });
}
