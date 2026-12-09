/** 1234567 → "1,234,567원". 값이 없으면 "-" */
export function won(n: number | null | undefined): string {
  return n === null || n === undefined ? "-" : `${Math.round(n).toLocaleString("ko-KR")}원`;
}

/** 1234567 → "1,234,567" */
export function num(n: number | null | undefined): string {
  return n === null || n === undefined ? "-" : n.toLocaleString("ko-KR");
}

/** ISO 시각 → "13:01:28" */
export function clock(iso: string | number): string {
  return new Date(iso).toTimeString().slice(0, 8);
}
