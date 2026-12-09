import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";

async function PostList() {
  // better-sqlite3는 동기 드라이버라 프리렌더 중에 쿼리가 끝나버립니다.
  // 요청마다 최신 데이터를 보여주도록 connection()으로 요청 시점까지 미룹니다.
  await connection();
  const posts = await prisma.post.findMany({
    include: { author: true },
    orderBy: { createdAt: "desc" },
  });

  if (posts.length === 0) {
    return (
      <p className="text-zinc-500">
        아직 데이터가 없습니다. <code className="font-mono">npm run db:seed</code>를
        실행해 보세요.
      </p>
    );
  }

  return (
    <ul className="space-y-3">
      {posts.map((post) => (
        <li
          key={post.id}
          className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800"
        >
          <div className="flex items-center gap-2">
            <h2 className="font-semibold">{post.title}</h2>
            {!post.published && (
              <span className="rounded bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                draft
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            {post.content}
          </p>
          <p className="mt-2 text-xs text-zinc-500">by {post.author.name}</p>
        </li>
      ))}
    </ul>
  );
}

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-16">
      <h1 className="text-3xl font-bold tracking-tight">Hackathon Starter</h1>
      <p className="mt-2 text-zinc-600 dark:text-zinc-400">
        Next.js · TypeScript · Tailwind CSS · Prisma (SQLite)
      </p>

      <section className="mt-10">
        <h2 className="mb-4 text-lg font-semibold">Posts</h2>
        <Suspense fallback={<p className="text-zinc-500">Loading…</p>}>
          <PostList />
        </Suspense>
      </section>
    </main>
  );
}
