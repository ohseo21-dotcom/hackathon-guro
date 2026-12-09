import type { Metadata } from "next";
import { LiveTables } from "./LiveTables";

export const metadata: Metadata = { title: "엑셀 연동 확인 | NULOOK" };

/** 엑셀 실시간 연동 확인 페이지 (2단계 테스트용, 관리자 점검용으로 유지) */
export default function LivePage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
      <h1 className="text-2xl font-bold">엑셀 실시간 연동 확인</h1>
      <p className="mt-1 mb-6 text-sm text-zinc-600">
        엑셀에서 행을 추가·수정·삭제하고 저장하면 새로고침 없이 이 화면이 바뀝니다. 바뀐 행은
        2초간 노란색으로 표시됩니다.
      </p>
      <LiveTables />
    </main>
  );
}
