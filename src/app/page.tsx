export default function Home() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-16">
      <h1 className="text-3xl font-bold tracking-tight">Hackathon Starter</h1>
      <p className="mt-2 text-zinc-600 dark:text-zinc-400">
        Next.js · TypeScript · Tailwind CSS · Prisma
      </p>

      <section className="mt-10 rounded-lg border border-zinc-200 p-6 dark:border-zinc-800">
        <h2 className="text-lg font-semibold">시작하기</h2>
        <p className="mt-2 text-zinc-600 dark:text-zinc-400">
          <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-sm dark:bg-zinc-800">
            src/app/page.tsx
          </code>
          를 수정해서 화면을 만들어 보세요.
        </p>
      </section>
    </main>
  );
}
