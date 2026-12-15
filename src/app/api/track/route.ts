import { randomUUID } from "node:crypto";
import { after, NextResponse, type NextRequest } from "next/server";
import { db } from "@/db";
import { pageViews } from "@/db/schema";
import { ensureContent } from "@/lib/content/bootstrap";
import { notifyTodaysQuiz } from "@/lib/push/server";

const VISITOR_COOKIE = "atc_vid";
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|lighthouse|headless|curl|wget|python|monitor/i;

function deviceOf(ua: string) {
  if (/ipad|tablet/i.test(ua)) return "tablet";
  if (/mobi|android|iphone/i.test(ua)) return "mobile";
  return "desktop";
}

/** Records one page view. Keeps an anonymous random id, never the IP. */
export async function POST(request: NextRequest) {
  const ua = request.headers.get("user-agent") ?? "";
  if (!ua || BOT.test(ua)) return new NextResponse(null, { status: 204 });

  const body = (await request.json().catch(() => null)) as { path?: unknown; referrer?: unknown } | null;
  const path = typeof body?.path === "string" ? body.path.slice(0, 300) : "";
  if (!path.startsWith("/") || path.startsWith("/admin")) return new NextResponse(null, { status: 204 });

  let referrer: string | null = null;
  if (typeof body?.referrer === "string" && body.referrer) {
    try {
      const host = new URL(body.referrer).hostname.replace(/^www\./, "");
      if (host && host !== request.nextUrl.hostname.replace(/^www\./, "")) referrer = host.slice(0, 200);
    } catch {
      /* ignore malformed referrers */
    }
  }

  // Page views double as the clock for quizzes scheduled ahead: the first
  // visit after 7 AM on a quiz's date sends its alert. Cheap when there is
  // nothing to send (one query per process every two minutes at most).
  after(() => notifyTodaysQuiz());

  const existing = request.cookies.get(VISITOR_COOKIE)?.value;
  const visitorId = existing && /^[\w-]{8,64}$/.test(existing) ? existing : randomUUID();

  try {
    await ensureContent();
    await db.insert(pageViews).values({ path, visitorId, referrer, device: deviceOf(ua) });
  } catch (error) {
    console.error("[track] could not record view:", error);
  }

  const response = new NextResponse(null, { status: 204 });
  if (!existing) {
    response.cookies.set(VISITOR_COOKIE, visitorId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  return response;
}
