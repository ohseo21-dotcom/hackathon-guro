import fs from "node:fs";
import path from "node:path";
import { resolveDataDir } from "./source";

/**
 * 엑셀 폴더의 images/ 를 public/images/ 로 복사해서 웹에서 보이게 합니다.
 * 새 파일이나 바뀐 파일(크기·수정시각 기준)만 복사합니다.
 * @returns 복사한 파일 수
 */
export function syncImages(): number {
  const src = path.join(resolveDataDir(), "images");
  const dest = path.join(process.cwd(), "public", "images");
  if (!fs.existsSync(src)) return 0;

  let copied = 0;
  const walk = (from: string, to: string) => {
    fs.mkdirSync(to, { recursive: true });
    for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
      const a = path.join(from, entry.name);
      const b = path.join(to, entry.name);
      if (entry.isDirectory()) {
        walk(a, b);
        continue;
      }
      const sa = fs.statSync(a);
      const sb = fs.existsSync(b) ? fs.statSync(b) : null;
      if (!sb || sb.size !== sa.size || sb.mtimeMs < sa.mtimeMs) {
        fs.copyFileSync(a, b);
        copied++;
      }
    }
  };
  walk(src, dest);
  return copied;
}
