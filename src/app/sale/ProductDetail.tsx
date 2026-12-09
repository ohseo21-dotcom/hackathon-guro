"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";
import { Modal } from "@/components/Modal";
import type { SampleItem } from "@/lib/excel/types";
import { won } from "@/lib/format";
import { isSoldOut, LOW_LEFT } from "@/lib/sale";

/** 상품 상세 모달 + 구매 문의 폼 */
export function ProductDetail({
  item,
  onClose,
  saleEnded,
  source,
}: {
  item: SampleItem | null;
  onClose: () => void;
  saleEnded: boolean;
  source: string | null;
}) {
  return (
    <Modal open={item !== null} onClose={onClose} title="상품 상세" size="lg">
      {item && <DetailBody key={item.id} item={item} saleEnded={saleEnded} source={source} />}
    </Modal>
  );
}

function DetailBody({ item, saleEnded, source }: { item: SampleItem; saleEnded: boolean; source: string | null }) {
  const soldOut = isSoldOut(item);
  const percent = Math.round(item.discountRate * 100);

  return (
    <div className="grid md:grid-cols-2">
      <div className="relative aspect-square bg-paper md:aspect-auto">
        {item.imageUrl && (
          <Image
            src={item.imageUrl}
            alt={`${item.name} ${item.color}`}
            width={400}
            height={400}
            unoptimized
            loading="eager"
            className={`h-full w-full object-contain p-6 ${soldOut ? "opacity-40 grayscale" : ""}`}
          />
        )}
        {soldOut && (
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="border-y border-zinc-900 px-3 py-1 font-bold tracking-[0.3em]">SOLD OUT</span>
          </span>
        )}
      </div>

      <div className="max-h-[80vh] overflow-y-auto p-5 md:p-6">
        <p className="text-[11px] tracking-[0.2em] text-zinc-400">{item.category.toUpperCase()} · {item.id}</p>
        <h2 className="mt-1 text-xl font-bold text-zinc-900">{item.name}</h2>
        {item.status === "예약중" && (
          <span className="mt-2 inline-block rounded-sm bg-zinc-900 px-1.5 py-0.5 text-[11px] text-white">예약중</span>
        )}

        <div className="mt-4">
          <p className="text-sm text-zinc-400 line-through">{won(item.listPrice)}</p>
          <p className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-brick">{percent}%</span>
            <span className="text-2xl font-bold text-zinc-900">{won(item.salePrice)}</span>
          </p>
        </div>

        <dl className="mt-4 grid grid-cols-[5rem_1fr] gap-y-1.5 border-t border-zinc-100 pt-4 text-sm">
          <dt className="text-zinc-500">색상</dt>
          <dd>{item.color}</dd>
          <dt className="text-zinc-500">사이즈</dt>
          <dd>{item.size}</dd>
          <dt className="text-zinc-500">소재</dt>
          <dd>{item.material || "-"}</dd>
          <dt className="text-zinc-500">남은 수량</dt>
          <dd className={!soldOut && item.qty <= LOW_LEFT ? "font-bold text-brick" : ""}>
            {soldOut ? "품절" : item.qty <= LOW_LEFT ? `단 ${item.qty}개 남음` : `${item.qty}개`}
          </dd>
          <dt className="text-zinc-500">보관</dt>
          <dd>{item.location || "-"}</dd>
        </dl>

        <p className="mt-3 text-xs text-zinc-500">
          중국 사무실에서 보관 중인 샘플입니다. 실물과 사진의 색감이 다를 수 있습니다.
        </p>

        <div className="mt-5 border-t border-zinc-100 pt-5">
          {soldOut ? (
            <p className="rounded-md bg-zinc-100 p-3 text-center text-sm text-zinc-600">품절된 상품입니다.</p>
          ) : saleEnded ? (
            <p className="rounded-md bg-zinc-100 p-3 text-center text-sm text-zinc-600">세일이 종료되었습니다.</p>
          ) : (
            <InquiryForm item={item} source={source} />
          )}
        </div>
      </div>
    </div>
  );
}

function InquiryForm({ item, source }: { item: SampleItem; source: string | null }) {
  const [state, setState] = useState<
    { status: "idle" } | { status: "sending" } | { status: "done"; id: string } | { status: "error"; message: string }
  >({ status: "idle" });

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setState({ status: "sending" });
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sampleId: item.id,
          name: form.get("name"),
          phone: form.get("phone"),
          qty: Number(form.get("qty")),
          memo: form.get("memo"),
          source,
        }),
      });
      const body = await res.json();
      setState(body.ok ? { status: "done", id: body.order.id } : { status: "error", message: body.error });
    } catch {
      setState({ status: "error", message: "네트워크 오류로 문의를 보내지 못했습니다. 잠시 후 다시 시도해 주세요." });
    }
  }

  if (state.status === "done") {
    return (
      <div className="rounded-md bg-brick-light p-4 text-center">
        <p className="font-semibold text-brick">구매 문의가 접수되었습니다.</p>
        <p className="mt-1 text-sm text-zinc-700">
          문의번호 <strong className="font-mono">{state.id}</strong> · 담당자가 남겨주신 연락처로 안내드립니다.
        </p>
        <p className="mt-1 text-xs text-zinc-500">온라인 결제는 진행되지 않습니다.</p>
      </div>
    );
  }

  const input =
    "h-10 w-full rounded-md border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10";

  return (
    <form onSubmit={submit} className="space-y-3">
      <h3 className="font-semibold">구매 문의하기</h3>
      {item.status === "예약중" && (
        <p className="rounded-md bg-zinc-100 p-2 text-xs text-zinc-600">
          예약중인 상품입니다. 문의를 남기시면 예약이 취소될 경우 순서대로 안내드립니다.
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <label className="block text-xs text-zinc-600">
          이름 *
          <input name="name" required maxLength={30} autoComplete="name" className={`${input} mt-1`} />
        </label>
        <label className="block text-xs text-zinc-600">
          수량 * <span className="text-zinc-400">(최대 {item.qty}개)</span>
          <input name="qty" type="number" required min={1} max={item.qty} defaultValue={1} className={`${input} mt-1`} />
        </label>
      </div>
      <label className="block text-xs text-zinc-600">
        연락처 *
        <input
          name="phone"
          type="tel"
          required
          inputMode="tel"
          autoComplete="tel"
          placeholder="010-1234-5678"
          pattern="0\d{1,2}-?\d{3,4}-?\d{4}"
          title="010-1234-5678 형식으로 입력해 주세요."
          className={`${input} mt-1`}
        />
      </label>
      <label className="block text-xs text-zinc-600">
        메모
        <textarea
          name="memo"
          rows={2}
          maxLength={500}
          placeholder="수령 방법, 문의 내용 등"
          className={`${input} mt-1 h-auto py-2`}
        />
      </label>
      {state.status === "error" && (
        <p role="alert" className="rounded-md bg-red-50 p-2 text-sm text-red-700">{state.message}</p>
      )}
      <button
        type="submit"
        disabled={state.status === "sending"}
        className="h-12 w-full rounded-full bg-zinc-900 text-sm font-semibold tracking-wide text-white transition-colors hover:bg-brick disabled:opacity-50"
      >
        {state.status === "sending" ? "보내는 중…" : "구매 문의하기"}
      </button>
      <p className="text-center text-[11px] text-zinc-400">
        결제 없이 문의만 접수됩니다. 입력하신 정보는 상담 목적으로만 사용됩니다.
      </p>
    </form>
  );
}
