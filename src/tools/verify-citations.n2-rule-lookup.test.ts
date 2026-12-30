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

// N2 패치 14 — 끝까지 보지 못한 검색을 "없음"이나 "한 곳뿐"으로 읽지 않는다 (12-30 게시 전 검토 재현)
interface Hit { name: string; org: string }
const page = (root: string, item: string, tags: [string, string, string], all: Hit[], n = 1) =>
  `<${root}><totalCnt>${all.length}</totalCnt><page>${n}</page>${all.slice((n - 1) * 100, n * 100).map((h, i) =>
    `<${item} id="1"><${tags[0]}>${n * 1000 + i}</${tags[0]}><${tags[1]}><![CDATA[${h.name}]]></${tags[1]}><${tags[2]}>${h.org}</${tags[2]}></${item}>`).join("")}</${root}>`
const admin = (all: Hit[], n?: number) => page("AdmRulSearch", "admrul", ["행정규칙일련번호", "행정규칙명", "소관부처명"], all, n)
const ordin = (all: Hit[], n?: number) => page("OrdinSearch", "law", ["자치법규일련번호", "자치법규명", "지자체기관명"], all, n)
const filler = (count: number): Hit[] => Array.from({ length: count }, (_, i) => ({ name: `다른 이름 ${i}`, org: "다른 기관" }))
const run = async (over: Record<string, unknown>, text: string) => {
  const c = { searchLaw: async () => EMPTY_LAW, fetchApi: async () => EMPTY_PREC, searchAdminRule: async () => admin([]), searchOrdinance: async () => ordin([]), ...over } as unknown as LawApiClient
  return (await verifyCitations(c, { text, maxCitations: 15 })).content[0].text
}
const notDenied = (text: string) => { expect(text).toContain("⚠"); expect(text).not.toMatch(/\[NOT_FOUND\]|HALLUCINATION_DETECTED/) }

describe("verify_citations — 덜 본 검색으로 단정하지 않는다 (N2 패치 14)", () => {
  const REG = "가나다 업무의 발령 및 관리에 관한 규정"
  const BROKEN = "<error>서비스 일시 장애</error>"

  it("'…에 관한 규정' 도 행정규칙 조회 장애면 ⚠", async () => {
    notDenied(await run({ searchAdminRule: async () => { throw new Error("서버 오류 (500)") } }, `「${REG}」 제3조`))
  })
  it("'…에 관한 규정' 이 여러 기관에 있으면 ⚠", async () => {
    const text = await run({ searchAdminRule: async () => admin([{ name: REG, org: "국방부" }, { name: REG, org: "조달청" }]) }, `「${REG}」 제3조`)
    notDenied(text)
    expect(text).toContain("2개 기관")
  })
  it("정상 0건이면 종전대로 ✗", async () => {
    expect(await run({}, `「${REG}」 제3조`)).toMatch(/✗ .*\[NOT_FOUND\]/)
    // 지자체 이름만으로 찾을 때는 그 지자체의 자치법규가 나온다
    const seoul = async (p: { query: string }) => ordin(/^서울특별시$|^광진구$/.test(p.query) ? [{ name: "서울특별시 광진구 금고 조례", org: "서울특별시 광진구" }] : [])
    expect(await run({ searchOrdinance: seoul }, "「서울특별시 광진구 없는 이름 조례」 제3조")).toMatch(/✗ .*\[NOT_FOUND\]/)
  })
  it("HTTP 200 장애 XML 은 0건이 아니다", async () => {
    notDenied(await run({ searchOrdinance: async () => BROKEN }, "「서울특별시 광진구 주차장 설치 및 관리 조례」 제3조"))
    notDenied(await run({ searchAdminRule: async () => BROKEN }, `「${REG}」 제3조`))
  })
  it("같은 이름이 둘째 쪽의 다른 기관에도 있으면 정하지 않는다", async () => {
    const all = [{ name: "당직 및 비상근무 규정", org: "국방부" }, ...filler(99), { name: "당직 및 비상근무 규정", org: "조달청" }]
    const text = await run({ searchAdminRule: async (p: { page?: number }) => admin(all, p.page) }, "「당직 및 비상근무 규정」 제1조")
    expect(text).toContain("2개 기관")
  })
  it("조회 상한(300건) 뒤가 남으면 한 곳뿐·없음으로 정하지 않는다", async () => {
    const found = [{ name: "당직 및 비상근무 규정", org: "국방부" }, ...filler(400)]
    let calls = 0
    const text = await run({ searchAdminRule: async (p: { page?: number }) => { calls++; return admin(found, p.page) } }, "「당직 및 비상근무 규정」 제1조")
    expect(text).toContain("401건 가운데 300건")
    expect(calls).toBe(3)
    notDenied(await run({ searchAdminRule: async (p: { page?: number }) => admin(filler(400), p.page) }, `「${REG}」 제3조`))
    notDenied(await run({ searchOrdinance: async (p: { page?: number }) => ordin(filler(400), p.page) }, "「서울특별시 광진구 없는 이름 조례」 제3조"))
  })
  it("서버가 같은 쪽을 되풀이해 주면 다 본 것으로 치지 않는다", async () => {
    const all = [{ name: "당직 및 비상근무 규정", org: "국방부" }, ...filler(99), { name: "당직 및 비상근무 규정", org: "조달청" }]
    for (const n of [undefined, 2]) { // 쪽 번호까지 1 로 오는 경우와 번호만 바꿔 오는 경우
      const again = admin(all, 1)
      const text = await run({ searchAdminRule: async (p: { page?: number }) => (p.page ?? 1) > 1 && n ? again.replace("<page>1<", `<page>${p.page}<`) : again }, "「당직 및 비상근무 규정」 제1조")
      notDenied(text)
      expect(text).toContain("101건 가운데 100건")
    }
  })
  it("받는 사이 전체 건수가 바뀌면 다 본 것으로 치지 않는다", async () => {
    const all = [{ name: "당직 및 비상근무 규정", org: "국방부" }, ...filler(199), { name: "당직 및 비상근무 규정", org: "조달청" }]
    const searchAdminRule = async (p: { page?: number }) => admin((p.page ?? 1) === 1 ? all.slice(0, 200) : all, p.page)
    notDenied(await run({ searchAdminRule }, "「당직 및 비상근무 규정」 제1조"))
  })
  it("긴 이름을 끝까지 못 봤으면 앞 낱말을 뗀 이름으로 정하지 않는다", async () => {
    const searchAdminRule = async (p: { query: string; page?: number }) =>
      p.query === "업무처리 관리 규정" ? admin([{ name: "업무처리 관리 규정", org: "국방부" }]) : admin(filler(401), p.page)
    const text = await run({ searchAdminRule }, "가나다 업무처리 관리 규정 제3조")
    notDenied(text)
    expect(text).toContain("401건 가운데 300건")
  })
  it("시·도까지 적은 자치법규를 찾았으면 뒤쪽 장애에 휘말리지 않는다", async () => {
    const all = [{ name: "서울특별시 중구 주차장 조례", org: "서울특별시 중구" }, ...filler(400)]
    const getOrdinance = async () => JSON.stringify({ LawService: { 조문: { 조: { 조문번호: "000300", 조문여부: "Y", 조제목: "설치", 조내용: "제3조(설치) 둔다." } } } })
    const searchOrdinance = async (p: { page?: number }) => { if ((p.page ?? 1) > 1) throw new Error("서버 오류 (500)"); return ordin(all, 1) }
    expect(await run({ searchOrdinance, getOrdinance }, "「서울특별시 중구 주차장 조례」 제3조")).toMatch(/✓ 서울특별시 중구/)
  })
  it("시·도까지 적은 자치법규는 뒤가 남아도 찾은 것으로 정하고, 시·군·구만 적었으면 정하지 않는다", async () => {
    const all = [{ name: "서울특별시 중구 주차장 조례", org: "서울특별시 중구" }, ...filler(400)]
    const getOrdinance = async () => JSON.stringify({ LawService: { 조문: { 조: { 조문번호: "000300", 조문여부: "Y", 조제목: "설치", 조내용: "제3조(설치) 둔다." } } } })
    const searchOrdinance = async (p: { page?: number }) => ordin(all, p.page)
    expect(await run({ searchOrdinance, getOrdinance }, "「서울특별시 중구 주차장 조례」 제3조")).toMatch(/✓ 서울특별시 중구 주차장 조례 제3조/)
    const short = await run({ searchOrdinance, getOrdinance }, "「중구 주차장 조례」 제3조")
    notDenied(short)
    expect(short).toContain("401건 가운데 300건")
  })
})
