import { nulookConfig } from "@/nulook.config";
import type { LiveMode } from "./ExcelLiveProvider";

export const nulookFiles = {
  inventory: nulookConfig.inventory.file,
  samples: nulookConfig.samples.file,
} as const;

export const liveModeLabel: Record<LiveMode, string> = {
  connecting: "연결 중…",
  live: "실시간 연결됨",
  polling: "3초마다 자동 조회",
  static: "실시간 반영 꺼짐 (배포 환경)",
};
