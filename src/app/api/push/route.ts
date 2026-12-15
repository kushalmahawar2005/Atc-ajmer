import { NextResponse, type NextRequest } from "next/server";
import { getPublicKey, parseSubscription, removeSubscription, saveSubscription } from "@/lib/push/server";

export const dynamic = "force-dynamic";

/** The VAPID public key the browser needs to subscribe. */
export async function GET() {
  try {
    return NextResponse.json({ publicKey: await getPublicKey() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[push] key unavailable:", error);
    return NextResponse.json({ error: "Alerts are unavailable right now." }, { status: 503 });
  }
}

/** Turns quiz alerts on for this device. */
export async function POST(request: NextRequest) {
  const sub = parseSubscription(await request.json().catch(() => null));
  if (!sub) return NextResponse.json({ error: "Invalid subscription." }, { status: 400 });
  try {
    await saveSubscription(sub);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error("[push] could not save subscription:", error);
    return NextResponse.json({ error: "Could not turn alerts on." }, { status: 500 });
  }
}

/** Turns quiz alerts off for this device. */
export async function DELETE(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as { endpoint?: unknown } | null;
  if (typeof body?.endpoint !== "string" || body.endpoint.length > 1000)
    return NextResponse.json({ error: "Invalid subscription." }, { status: 400 });
  try {
    await removeSubscription(body.endpoint);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error("[push] could not remove subscription:", error);
    return NextResponse.json({ error: "Could not turn alerts off." }, { status: 500 });
  }
}
