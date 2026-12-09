import { connection, NextResponse } from "next/server";

// GET /api/health — 서버 상태 확인용
// DB를 붙이면 여기서 prisma(@/lib/prisma)로 연결 확인을 추가하세요.
export async function GET() {
  // 빌드 시 정적 응답으로 굳지 않도록 요청 시점에 실행
  await connection();
  return NextResponse.json({ ok: true, time: new Date().toISOString() });
}
