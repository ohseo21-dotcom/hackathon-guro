import { connection, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// GET /api/health — 서버와 DB 연결 상태 확인용
export async function GET() {
  // 빌드 시 정적 응답으로 굳지 않도록 요청 시점에 실행
  await connection();
  try {
    const users = await prisma.user.count();
    return NextResponse.json({ ok: true, db: "connected", users });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: String(error) },
      { status: 500 },
    );
  }
}
