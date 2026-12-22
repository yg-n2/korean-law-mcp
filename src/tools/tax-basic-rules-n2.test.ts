import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { clearBasicRuleCache, getBasicRuleText, normalizeRuleNo, searchBasicRules } from "./tax-basic-rules-n2.js"

const row = (nm: string, cn: string) => ({ rgtYr: "2024", ntstTextNm: nm, ntstTextCntn: cn })
const RULES = [
  { rgtYr: "2024", ntstTextNm: "제1장 총칙", ntstTextCntn: null },
  row("19-19…41 【 노동조합 지부에 지출한 보조금 등의 처리 】", "<p>법인의 종업원으로 구성된 노동조합 지부에 지출한 보조금 등은 영 제40조 제2항에 따라 처리한다.</p>"),
  row("4-0…5 【 거래의 실질내용 판단기준 】", "<p>건전한 사회통념을 기준으로&nbsp;판단한다.<br>(개정)</p>"),
]
let calls: string[] = []
function stub(fail?: (body: string) => boolean) {
  vi.stubGlobal("fetch", vi.fn(async (_u: string, init: any) => {
    const p = new URLSearchParams(init.body); const id = p.get("actionId")!; calls.push(id)
    if (fail?.(init.body)) return new Response(JSON.stringify({ data: {} }), { status: 200 })
    const list = id === "ASISTD001MR03" ? [{ rgtYr: "2019" }, { rgtYr: "2024" }] : RULES
    if (id === "ASISTD001MR02") expect(JSON.parse(p.get("paramData")!).rgtYr).toBe("2024")
    return new Response(JSON.stringify({ data: { [id]: { bscExrDVOList: list } } }), { status: 200 })
  }))
}
describe("N2 패치 13 — 국세 기본통칙", () => {
  beforeEach(() => { calls = []; clearBasicRuleCache() })
  afterEach(() => vi.unstubAllGlobals())
  it("번호의 가운데 점 표기를 맞춘다", () => expect(normalizeRuleNo("19-19 ... 41")).toBe("19-19…41"))
  it("조사가 붙은 낱말도 찾고 최신 연도판을 쓴다, 두 번째는 다시 받지 않는다", async () => {
    stub()
    const r = await searchBasicRules({} as any, { query: "노동조합 보조금", law: "법인세법" })
    expect(r.isError).toBeFalsy(); expect(r.content[0].text).toContain("19-19…41"); expect(r.content[0].text).toContain("2024년판")
    await searchBasicRules({} as any, { query: "실질내용", law: "법인세" }); expect(calls.length).toBe(2)
  })
  it("번호로 찾고 본문을 준다", async () => {
    stub()
    expect((await searchBasicRules({} as any, { query: "법인세법 19-19...41" })).content[0].text).toContain("총 1건")
    const g = await getBasicRuleText({} as any, { id: "법인세법|19-19…41" })
    expect(g.content[0].text).toContain("영 제40조 제2항"); expect(g.content[0].text).toContain("법령이 아닙니다")
  })
  it("일부 낱말만 맞으면 밝힌다", async () => {
    stub(); expect((await searchBasicRules({} as any, { query: "노동조합 사무실", law: "법인세법" })).content[0].text).toContain("일부 낱말만")
  })
  it("없으면 NOT_FOUND, 응답 형식이 바뀌면 오류(없다고 하지 않는다)", async () => {
    stub(); const n = await searchBasicRules({} as any, { query: "우주선", law: "법인세법" }); expect(n.isError).toBe(true); expect(n.content[0].text).toContain("NOT_FOUND")
    clearBasicRuleCache(); stub(() => true)
    const e = await searchBasicRules({} as any, { query: "노동조합", law: "법인세법" }); expect(e.isError).toBe(true); expect(e.content[0].text).not.toContain("NOT_FOUND")
  })
  it("일부 세목만 실패하면 빠진 세목을 밝힌다", async () => {
    stub(b => b.includes("100000000000001565")); expect((await searchBasicRules({} as any, { query: "노동조합" })).content[0].text).toContain("받지 못한 세목")
  })
  it("모르는 세목·잘못된 id 는 안내한다", async () => {
    stub(); expect((await searchBasicRules({} as any, { query: "x", law: "민법" })).isError).toBe(true); expect((await getBasicRuleText({} as any, { id: "123" })).isError).toBe(true)
  })
})
