import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // env("DATABASE_URL")는 변수가 없으면 에러를 던져서, .env가 없는 CI/Vercel의
    // `prisma generate`(postinstall)가 실패합니다. 기본값은 src/lib/prisma.ts와 같습니다.
    url: process.env.DATABASE_URL ?? "file:./dev.db",
  },
});
