// 엑셀 폴더의 사진을 public/images/ 로 복사합니다. (npm run dev / build 전에 자동 실행)
import path from "node:path";
import { syncImages } from "../src/lib/excel/images";
import { resolveDataDir } from "../src/lib/excel/source";

const copied = syncImages();
console.log(`[사진] ${path.join(resolveDataDir(), "images")} → public/images (${copied}개 복사)`);
