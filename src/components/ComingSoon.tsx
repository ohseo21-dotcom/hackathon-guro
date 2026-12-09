/** 아직 만들지 않은 메뉴의 임시 안내 (해당 단계에서 실제 페이지로 교체) */
export function ComingSoon({ title, step }: { title: string; step: number }) {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-16 text-center">
      <h1 className="text-2xl font-bold text-navy">{title}</h1>
      <p className="mt-2 text-zinc-500">준비 중입니다. ({step}단계에서 만들어요)</p>
    </main>
  );
}
