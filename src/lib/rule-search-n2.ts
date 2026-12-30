/**
 * N2 패치 14 — 자치법규·행정규칙 인용 대조가 끝까지 보지 못한 검색을 "없음"이나 "한 곳뿐"으로 읽지 않게 한다.
 * 상류(4.15.75)는 첫 100건만 보고, 장애 응답(HTTP 200 + 다른 XML)도 0건으로 읽는다. "위임전결규정" 226건, "주차장 조례" 845건(2026-12-30 실측).
 */
const MAX_PAGES = 3

export interface FullSearch<T> { rows: T[]; total: number; complete: boolean }

/** 받은 건수가 전체 건수에 닿을 때까지 다음 쪽을 본다. 정상 0건으로 확인되지 않는 빈 응답은 조회 실패로 올린다 */
export async function searchAllRows<T>(
  fetchPage: (page: number) => Promise<string>,
  parse: (xml: string) => { totalCnt: number; items: T[]; emptyConfirmed?: true },
): Promise<FullSearch<T>> {
  const first = parse(await fetchPage(1))
  if (!first.items.length && !first.emptyConfirmed) throw new Error("검색 응답을 읽지 못함 (0건이라는 응답이 아님)")
  const rows = [...first.items]
  for (let page = 2; rows.length < first.totalCnt && page <= MAX_PAGES; page++) {
    const { items } = parse(await fetchPage(page))
    if (!items.length) break
    rows.push(...items)
  }
  return { rows, total: first.totalCnt, complete: rows.length >= first.totalCnt }
}

export const partialReason = (s: FullSearch<unknown>): string =>
  `검색 결과 ${s.total}건 가운데 ${s.rows.length}건까지만 확인해 정하지 못함 (없다는 뜻이 아님). 기관·지자체 이름까지 적을 것`
