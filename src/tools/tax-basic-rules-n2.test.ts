import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { BOOKS, clearStandardsCache, splitStandards } from "./tax-practice-standards-n2.js"
import { clearBasicRuleCache, getBasicRuleText, normalizeRuleNo, parseRules, searchBasicRules } from "./tax-basic-rules-n2.js"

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
  beforeEach(() => { calls = []; clearBasicRuleCache(); clearStandardsCache() })
  afterEach(() => vi.unstubAllGlobals())
  it("번호의 가운데 점 표기를 맞춘다", () => expect(normalizeRuleNo("19-19 ... 41")).toBe("19-19…41"))
  it("조사가 붙은 낱말도 찾고 최신 연도판을 쓴다, 두 번째는 다시 받지 않는다", async () => {
    stub()
    const r = await searchBasicRules({} as any, { query: "노동조합 보조금", law: "법인세법" })
    expect(r.isError).toBeFalsy(); expect(r.content[0].text).toContain("19-19…41"); expect(r.content[0].text).toContain("2024년판")
    await searchBasicRules({} as any, { query: "실질내용", law: "법인세" }); expect(calls.filter(c => c.startsWith("ASISTD")).length).toBe(2)
    expect(r.content[0].text).toContain("받지 못한 자료"); expect(r.content[0].text).toContain("법인세 집행기준")
  })
  it("번호로 찾고 본문을 준다", async () => {
    stub()
    expect((await searchBasicRules({} as any, { query: "법인세법 19-19...41" })).content[0].text).toContain("총 1건")
    const g = await getBasicRuleText({} as any, { id: "법인세법|19-19…41" })
    expect(g.content[0].text).toContain("영 제40조 제2항"); expect(g.content[0].text).toContain("법령이 아닙니다")
    expect((await getBasicRuleText({} as any, { id: "법인세법|기본통칙|19-19…41" })).content[0].text).toContain("제40조")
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
    stub(b => b.includes("100000000000001565")); expect((await searchBasicRules({} as any, { query: "노동조합" })).content[0].text).toContain("받지 못한 자료")
  })
  it("모르는 세목·잘못된 id 는 안내한다", async () => {
    stub(); expect((await searchBasicRules({} as any, { query: "x", law: "민법" })).isError).toBe(true); expect((await getBasicRuleText({} as any, { id: "123" })).isError).toBe(true)
  })
  it("집행기준: 차례와 본문에 겹친 번호는 본문을, 같은 번호의 다른 세법은 제목으로 가른다", () => {
    const lines = ["집행기준 19-19-3 【종업원 관련 비용의 처리】 ····· 45", "집행기준 1-0-1 주세의 목적", "주세는 …", "집행기준 1-0-1 인지세의 목적", "인지세는 문서에 부과한다.",
      "집행기준 19-19-3 종업원 관련 비용의 ", "처리", "① 부임수당은 손금에 산입한다.", "87", "제2절 손금", "집행기준 19-19-4 없는 번호", "다음"]
    const r = splitStandards(lines, [{ no: "19-19-3", title: "종업원 관련 비용의 처리" }, { no: "1-0-1", title: "인지세의 목적" }, { no: "9-9-9", title: "본문 없음" }], ["제2절 손금"], { name: "법인세", law: "법인세법" }, "2026")
    expect(r.missing).toEqual(["9-9-9 본문 없음"])
    expect(r.rules.filter(x => x.no !== "19-19-4" && x.title !== "주세의 목적").map(x => [x.no, x.text])).toEqual([["1-0-1", "인지세는 문서에 부과한다."], ["19-19-3", "① 부임수당은 손금에 산입한다."]])
  })
  const corp = { name: "종합부동산세", law: "종합부동산세법" }
  it("집행기준: 책 뒤의 신구조문 대비표는 마지막 항목에 붙지 않는다", () => {
    const r = splitStandards(["✲ 2026년 신구조문 대비표 ····· 9", "집행기준 1-0-1 목적", "본문", "제7장의2 납세자의 권리 _111", "Ⅰ. 국제조세조정에 관한 법률 _3", "✲ 2026년 세법집행기준 신구조문 대비표(법인세) _203", "종전 개정안", "옛 문구"], [{ no: "1-0-1", title: "목적" }], [], corp, "2026")
    expect(r.rules.map(x => x.text)).toEqual(["본문"])
  })
  it("집행기준: 한 책에 든 다른 세법은 구분 줄로 가르고, 목차에 섞이거나 빠진 항목에 속지 않는다", () => {
    const lines = ["✲ 증권거래세 _36", "종합부동산세 집행기준 _1", "집행기준 2-0-1 주택의 정의", "주택이란 …", "36_ 종합부동산세·증권거래세 집행기준", "✲ 증권거래세 _37", "집행기준 2-0-1 과세대상에서 제외되는 주권", "주권은 …"]
    const toc = [{ no: "2-0-1", title: "과세대상에서 제외되는 주권" }]
    const a = splitStandards(lines, toc, [], corp, "2026"), b = splitStandards(lines, toc, [], { name: "증권거래세", law: "증권거래세법" }, "2026")
    expect(a.rules.map(x => [x.title, x.text])).toEqual([["주택의 정의", "주택이란 …"]]); expect(a.missing).toEqual([])
    expect(b.rules.map(x => [x.title, x.text])).toEqual([["과세대상에서 제외되는 주권", "주권은 …"]])
  })
  it("집행기준: 줄 머리에 온 본문 속 참조에서 자르지 않고, 물결표 번호도 읽는다", () => {
    const r = splitStandards(["집행기준 65-60-2 평가", "앞", "집행기준 65-60-1에서와 같이 평가한다.", "집행기준 65-60-2 산식의 금액은", "집행기준 65-60-1의 1세대는", "뒤", "집행기준 75∼75의9-0-1 가산세 종류", "표"], [], [], corp, "2026")
    expect(r.rules.map(x => [x.no, x.text])).toEqual([["65-60-2", "앞\n집행기준 65-60-1에서와 같이 평가한다.\n집행기준 65-60-2 산식의 금액은\n집행기준 65-60-1의 1세대는\n뒤"], ["75~75의9-0-1", "표"]])
  })
  it("번호 속 띄어쓰기·앞에 붙은 '기본통칙'은 읽고, 장 제목은 항목으로 보지 않는다", () => {
    const list = [row("제1장 【 총칙(제1조∼제12조) 】", "<p>x</p>"), row("117의 2-159의 2…1 【현금영수증 발급의무대상 범위】", "<p>가</p>"), row("기본통칙 130-0…1【분할신설법인】", "<p>나</p>")]
    expect(parseRules("법인세법", list).map(r => [r.no, r.title, r.text])).toEqual([["117의2-159의2…1", "현금영수증 발급의무대상 범위", "가"], ["130-0…1", "분할신설법인", "나"]])
  })
  it("번호는 있는데 본문이 빈 통칙은 찾았을 때도 못 찾았을 때도 알린다", async () => {
    RULES.push(row("5-0…1 【 빈 통칙 】", "<p><br></p>"))
    try {
      stub(); for (const query of ["노동조합", "우주선", "5-0…1"]) expect((await searchBasicRules({} as any, { query, law: "법인세법" })).content[0].text).toContain("본문을 읽지 못한 항목 1건: 5-0…1 빈 통칙")
      expect((await getBasicRuleText({} as any, { id: "법인세법|기본통칙|5-0…1" })).content[0].text).toContain("5-0…1 빈 통칙")
    } finally { RULES.pop() }
  })
  it("삭제된 통칙은 삭제됐다고 보여 준다", () => {
    expect(parseRules("법인세법", [row("1-0…1 【 옛 통칙 】", "<p>&nbsp;<삭제 2019.12.23.></p>")])[0].text).toBe("<삭제 2019.12.23.>")
  })
  it("삭제된 통칙은 살아 있는 항목 뒤에 둔다", async () => {
    RULES.unshift(row("2-0…1 【 노동조합 지부 】", "<삭제 2019.12.23.>"))
    try {
      stub(); const t = (await searchBasicRules({} as any, { query: "노동조합", law: "법인세법" })).content[0].text
      expect(t.indexOf("19-19…41")).toBeGreaterThan(0); expect(t.indexOf("19-19…41")).toBeLessThan(t.indexOf("2-0…1"))
    } finally { RULES.shift() }
  })
  it("'양도'가 든 질문을 양도소득세로 좁히지 않는다", async () => {
    stub(); expect((await searchBasicRules({} as any, { query: "양도손익 노동조합" })).content[0].text).toContain("법인세법 기본통칙")
  })
  it("집행기준 책 목록은 이름이 겹치지 않는다", () => expect(new Set(BOOKS.map(b => b.name)).size).toBe(BOOKS.length))
})
