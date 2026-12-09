"use client";

import { clock } from "@/lib/format";
import type { ExcelErrorKind, Snapshot } from "@/lib/excel/store";
import { nulookConfig } from "@/nulook.config";
import { nulookFiles } from "./labels";

type Guide = { title: string; steps: string[] };

/** 오류 종류별 안내: 무엇이 문제인지 + 직접 해 볼 수 있는 것 */
function guideFor(kind: ExcelErrorKind | null | undefined, file: string, sheet: string): Guide {
  switch (kind) {
    case "missing-file":
      return {
        title: `${file} 파일을 찾을 수 없어요`,
        steps: [
          `엑셀 파일이 ${nulookConfig.dataDir} 폴더 안에 있는지 확인해 주세요.`,
          `파일 이름이 정확히 ${file} 인지 확인해 주세요. (이름을 바꿨다면 src/nulook.config.ts도 같이 고쳐 주세요)`,
          "파일을 다시 넣으면 자동으로 다시 읽습니다.",
        ],
      };
    case "missing-sheet":
      return {
        title: `${file}에서 '${sheet}' 시트를 찾을 수 없어요`,
        steps: [
          `엑셀 아래쪽 시트 탭 이름이 '${sheet}' 인지 확인해 주세요. (앞뒤 띄어쓰기도 확인)`,
          "시트 이름을 바꿔야 한다면 src/nulook.config.ts의 sheet 값을 같이 고쳐 주세요.",
        ],
      };
    case "bad-format":
      return {
        title: `${file}의 형식이 예상과 달라요`,
        steps: [
          `열 제목(헤더)이 ${nulookConfig.headerRow}행에 있는지 확인해 주세요.`,
          "열 제목 글자가 바뀌거나 지워지지 않았는지 확인해 주세요. (아래 '자세히'에 빠진 열이 나옵니다)",
          "파일을 .xlsx 형식으로 저장했는지 확인해 주세요. (.xls·.csv는 읽을 수 없어요)",
        ],
      };
    case "read-failed":
      return {
        title: `${file}을(를) 지금 열 수 없어요`,
        steps: [
          "엑셀이 저장 중이면 잠시 뒤 자동으로 다시 읽습니다.",
          "계속 이 안내가 보이면 엑셀에서 한 번 더 저장(Ctrl+S)해 주세요.",
        ],
      };
    default:
      return {
        title: `${file}을(를) 읽는 중 문제가 생겼어요`,
        steps: ["엑셀을 다시 저장해 보고, 그래도 안 되면 아래 '자세히' 내용을 전달해 주세요."],
      };
  }
}

/**
 * 엑셀이 없거나 형식이 틀렸을 때의 안내
 * - variant "panel": 페이지 본문에 크게 (데이터를 한 번도 못 읽었을 때)
 * - variant "bar": 화면 위 알림줄 (마지막 정상 데이터를 보여주는 중일 때)
 */
export function ExcelProblem({ snapshot, variant = "panel" }: { snapshot: Snapshot; variant?: "panel" | "bar" }) {
  const file = nulookFiles[snapshot.kind];
  const sheet = nulookConfig[snapshot.kind].sheet;
  const guide = guideFor(snapshot.errorKind, file, sheet);

  if (variant === "bar") {
    return (
      <div role="alert" className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">
        <div className="mx-auto max-w-6xl">
          <strong>{guide.title}</strong>
          <span className="ml-1">
            {snapshot.data
              ? `— 마지막으로 정상이던 데이터(${snapshot.data.count}건, ${clock(snapshot.data.readAt)})를 그대로 보여주고 있어요.`
              : "— 보여줄 데이터가 없어요."}
          </span>
          <details className="mt-0.5 text-xs text-amber-800">
            <summary className="cursor-pointer select-none">해결 방법 보기</summary>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {guide.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
            <p className="mt-1 text-amber-700">자세히: {snapshot.error}</p>
          </details>
        </div>
      </div>
    );
  }

  return (
    <div role="alert" className="mx-auto max-w-xl rounded-xl border border-amber-200 bg-amber-50 p-6 text-amber-950">
      <p className="text-base font-bold">{guide.title}</p>
      <p className="mt-1 text-sm text-amber-900">아래를 확인해 주세요. 고치고 저장하면 화면이 자동으로 바뀝니다.</p>
      <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
        {guide.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      <details className="mt-4 text-xs text-amber-800">
        <summary className="cursor-pointer select-none">자세히</summary>
        <p className="mt-1 break-all">{snapshot.error}</p>
      </details>
    </div>
  );
}
