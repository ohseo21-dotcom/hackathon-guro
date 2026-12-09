"use client";

import { useExcelLive } from "@/components/live/ExcelLiveProvider";
import { nulookFiles } from "@/components/live/labels";
import { LiveStatus } from "@/components/live/LiveStatus";

const won = (n: number | null) => (n === null ? "-" : `${n.toLocaleString("ko-KR")}원`);
const rowClass = (on: boolean) =>
  `border-t border-zinc-100 transition-colors duration-700 ${on ? "bg-yellow-200" : ""}`;

/** 2단계 확인용: 두 엑셀을 단순한 표로 보여주고 실시간 반영을 확인합니다. */
export function LiveTables() {
  const { inventory, samples, isHighlighted } = useExcelLive();

  return (
    <div className="space-y-10">
      <LiveStatus />

      <section>
        <h2 className="mb-2 text-lg font-semibold">
          재고 ({nulookFiles.inventory}) — {inventory?.data ? `${inventory.data.count}건` : "불러오는 중"}
        </h2>
        <div className="overflow-x-auto rounded border border-zinc-200">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50 text-left">
              <tr>
                {["품번", "품명", "색상", "S", "M", "L", "XL", "합계", "재고금액", "보관위치"].map((h) => (
                  <th key={h} className="px-2 py-1.5 font-medium whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {inventory?.data?.items.map((it) => (
                <tr key={it.code} className={rowClass(isHighlighted("inventory", it.code))}>
                  <td className="px-2 py-1 font-mono">{it.code}</td>
                  <td className="px-2 py-1">{it.name}</td>
                  <td className="px-2 py-1">{it.color}</td>
                  {(["S", "M", "L", "XL"] as const).map((s) => (
                    <td key={s} className="px-2 py-1 text-right">{it.sizes[s] ?? "-"}</td>
                  ))}
                  <td className="px-2 py-1 text-right">{it.totalQty}</td>
                  <td className="px-2 py-1 text-right whitespace-nowrap">{won(it.stockValue)}</td>
                  <td className="px-2 py-1 whitespace-nowrap">{it.location}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-semibold">
          샘플세일 ({nulookFiles.samples}) — {samples?.data ? `${samples.data.count}건` : "불러오는 중"}
        </h2>
        <div className="overflow-x-auto rounded border border-zinc-200">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50 text-left">
              <tr>
                {["샘플번호", "아이템명", "사이즈", "수량", "정가", "할인율", "세일가", "판매상태"].map((h) => (
                  <th key={h} className="px-2 py-1.5 font-medium whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {samples?.data?.items.map((it) => (
                <tr key={it.id} className={rowClass(isHighlighted("samples", it.id))}>
                  <td className="px-2 py-1 font-mono">{it.id}</td>
                  <td className="px-2 py-1">{it.name}</td>
                  <td className="px-2 py-1">{it.size}</td>
                  <td className="px-2 py-1 text-right">{it.qty}</td>
                  <td className="px-2 py-1 text-right whitespace-nowrap">{won(it.listPrice)}</td>
                  <td className="px-2 py-1 text-right">{Math.round(it.discountRate * 100)}%</td>
                  <td className="px-2 py-1 text-right whitespace-nowrap">{won(it.salePrice)}</td>
                  <td className="px-2 py-1">{it.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
