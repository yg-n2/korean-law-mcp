// N2 감시 시험 — 패치 4(행정규칙 인용 검증)는 상류 4.15.62가 대체해 은퇴했다(docs/N2-PATCHES.md).
// 남기는 것은 규칙 하나: 행정규칙 조회가 실패하거나 끝까지 확인하지 못하면 "없는 인용"(NOT_FOUND·HALLUCINATION)이라고 단정하지 않는다.
import { describe, expect, it } from "vitest"
import type { LawApiClient } from "../lib/api-client.js"
import { verifyCitations } from "./verify-citations.js"

const EMPTY_LAW = `<?xml version="1.0" encoding="UTF-8"?><LawSearch><totalCnt>0</totalCnt></LawSearch>`
const EMPTY_PREC = `<?xml version="1.0" encoding="UTF-8"?><PrecSearch><totalCnt>0</totalCnt><page>1</page></PrecSearch>`

const client = (searchAdminRule: () => Promise<string>) => ({
  searchLaw: async () => EMPTY_LAW,
  fetchApi: async () => EMPTY_PREC,
  searchAdminRule,
}) as unknown as LawApiClient

describe("verify_citations — 행정규칙 조회 실패는 없음이 아니다 (N2 감시)", () => {
  for (const name of ["가나다관리규정", "가나다업무처리지침", "가나다에 관한 고시"]) {
    it(`「${name}」 조회가 장애로 실패하면 판정하지 못했다고 한다`, async () => {
      let called = 0
      const failing = client(async () => { called++; throw new Error("법제처 API가 HTML 오류 페이지를 반환했습니다") })
      const text = (await verifyCitations(failing, { text: `「${name}」 제3조에 따라 처리한다.`, maxCitations: 15 })).content[0].text
      expect(called).toBeGreaterThan(0)
      expect(text).toContain("⚠")
      expect(text).toContain("조회 실패")
      expect(text).not.toMatch(/\[NOT_FOUND\]|HALLUCINATION_DETECTED/)
    })
  }
})
