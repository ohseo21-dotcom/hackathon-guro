import { NextResponse } from "next/server";
import { ANALYTICS_ENABLED, recordSaleVisit } from "@/lib/analytics";

/** POST /api/track — /sale 방문 기록 { source: "promo" | null, post: 1~6 | null } */
export async function POST(request: Request) {
  if (!ANALYTICS_ENABLED) return NextResponse.json({ ok: true, recorded: false });
  let body: { source?: unknown; post?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    // 본문이 없어도 일반 방문으로 기록
  }
  const source = typeof body.source === "string" && /^[a-z0-9_-]{1,30}$/i.test(body.source) ? body.source : null;
  const postNum = Number(body.post);
  const post = Number.isInteger(postNum) && postNum >= 1 && postNum <= 99 ? postNum : null;
  await recordSaleVisit(source, post);
  return NextResponse.json({ ok: true, recorded: true });
}
