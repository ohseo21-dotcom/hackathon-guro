"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { InventoryItem, SizeKey } from "@/lib/excel/types";

/** 오더 목록의 사이즈: S/M/L/XL, FREE 사이즈 상품은 "FREE" */
export type CartSize = SizeKey | "FREE";
/** "품번|사이즈" → 수량 */
export type Cart = Record<string, number>;

const STORAGE_KEY = "nulook:stock-order-cart";

export const cartKey = (code: string, size: CartSize) => `${code}|${size}`;
export const parseCartKey = (key: string) => {
  const [code, size] = key.split("|");
  return { code, size: size as CartSize };
};

/** 재고에서 그 사이즈의 현재 수량 (없는 사이즈면 null) */
export function stockFor(item: InventoryItem, size: CartSize): number | null {
  if (item.isFreeSize) return size === "FREE" ? (item.sizes.S ?? 0) : null;
  return size === "FREE" ? null : item.sizes[size];
}

/** 오더 목록 (이 브라우저에 저장되어 새로고침해도 남습니다) */
export function useOrderCart() {
  const [cart, setCart] = useState<Cart>({});

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
      if (saved && typeof saved === "object") setCart(saved); // eslint-disable-line react-hooks/set-state-in-effect -- 저장된 목록은 브라우저에서만 읽을 수 있음
    } catch {
      // 저장된 값이 없거나 깨졌으면 빈 목록
    }
  }, []);

  const save = useCallback((next: Cart) => {
    setCart(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // 저장 공간을 못 쓰면 이번 화면에서만 유지
    }
  }, []);

  /** 한 상품(여러 품번)의 수량을 통째로 바꿉니다. codes에 속한 기존 줄은 지우고 lines로 채웁니다. */
  const replaceStyle = useCallback(
    (codes: string[], lines: Cart) => {
      const next: Cart = {};
      for (const [key, qty] of Object.entries(cart)) {
        if (!codes.includes(parseCartKey(key).code)) next[key] = qty;
      }
      for (const [key, qty] of Object.entries(lines)) if (qty > 0) next[key] = qty;
      save(next);
    },
    [cart, save],
  );

  const setLine = useCallback(
    (key: string, qty: number) => {
      const next = { ...cart };
      if (qty > 0) next[key] = qty;
      else delete next[key];
      save(next);
    },
    [cart, save],
  );

  const clear = useCallback(() => save({}), [save]);

  const totalQty = useMemo(() => Object.values(cart).reduce((a, b) => a + b, 0), [cart]);
  const lineCount = Object.keys(cart).length;

  return { cart, replaceStyle, setLine, clear, totalQty, lineCount };
}

export type OrderCartApi = ReturnType<typeof useOrderCart>;
