# Hackathon Starter

Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · Prisma 7 (SQLite)

## 시작하기

```bash
npm install            # postinstall에서 Prisma Client 자동 생성
cp .env.example .env   # DATABASE_URL 설정
npm run db:migrate     # DB 생성 + 마이그레이션 적용
npm run db:seed        # (선택) 예시 데이터
npm run dev            # http://localhost:3000
```

## 스크립트

| 명령 | 설명 |
| --- | --- |
| `npm run dev` | 개발 서버 |
| `npm run build` | Prisma Client 생성 후 프로덕션 빌드 |
| `npm run lint` | ESLint |
| `npm run db:migrate -- --name <이름>` | 스키마 변경을 마이그레이션으로 만들고 적용 |
| `npm run db:push` | 마이그레이션 없이 스키마를 DB에 바로 반영 (빠른 프로토타이핑용) |
| `npm run db:seed` | `prisma/seed.ts` 실행 |
| `npm run db:studio` | Prisma Studio (DB GUI) |
| `npm run db:reset` | DB 초기화 후 마이그레이션 + 시드 재실행 |

> Prisma 7에서는 `migrate dev`가 Client를 자동 생성하지 않습니다. 스키마를 바꾼 뒤 타입이 안 맞으면 `npx prisma generate`를 실행하세요.

## 구조

```
prisma/
  schema.prisma     # 데이터 모델 (User, Post 예시)
  seed.ts           # 시드 데이터
  migrations/
prisma.config.ts    # Prisma 설정 (DB URL, 시드 명령)
src/
  app/
    page.tsx        # 메인 페이지
    api/health/     # GET /api/health — 서버 상태 확인
  lib/prisma.ts     # PrismaClient 싱글턴 (여기서 import)
  generated/prisma/ # 생성된 Prisma Client (git 제외)
```

## 참고

- `cacheComponents`가 켜져 있습니다. 요청마다 DB를 조회하는 컴포넌트는 `await connection()`을 호출하고 `<Suspense>`로 감싸세요 (`node_modules/next/dist/docs/app/api-reference/functions/connection.md` 참고).
- Postgres로 바꾸려면 `schema.prisma`의 `provider`를 `postgresql`로, 어댑터를 `@prisma/adapter-pg`로 교체하고 `src/lib/prisma.ts`를 수정하면 됩니다.
- 현재 배포(Vercel)에서는 DB를 사용하지 않습니다. SQLite 파일은 Vercel에 저장되지 않으므로, 배포 환경에서 DB가 필요해지면 호스팅 Postgres(Neon, Supabase 등)로 전환하고 Vercel 환경변수에 `DATABASE_URL`을 설정하세요.
