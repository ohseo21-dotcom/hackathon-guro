import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // 파일 감시(chokidar)는 번들하지 않고 Node에서 그대로 불러옵니다.
  serverExternalPackages: ["chokidar"],
  // 엑셀은 실행 중에 fs로 읽기 때문에 Next가 자동으로 찾지 못합니다.
  // 배포(Vercel 등) 시 서버 번들에 엑셀과 사진 원본을 포함시킵니다.
  outputFileTracingIncludes: {
    "/**": ["./data/**/*.xlsx", "./data/**/images/**/*"],
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
