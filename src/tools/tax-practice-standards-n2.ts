/**
 * N2 패치 #13 — 세법집행기준 (국세법령정보시스템, PDF)
 *
 * 본문은 책 PDF 의 글자를 뽑아 "집행기준 번호 제목" 줄로 나눈다. 조회로 받는 목차는 두 줄짜리 제목을 잇고 빠진 항목을
 * 알아내는 데만 쓴다(목차에 다른 세법 항목이 섞이거나 번호가 틀린 책이 있다). 책 한 권이 3~9MB 라 세목을 정했을 때만 받고, 뽑은 글만 하루 기억한다(파일은 저장하지 않는다).
 */
import { fetchWithRetry } from "../lib/fetch-with-retry.js"
import { getExternalHttpsProxyConfig } from "../lib/external-https-proxy.js"
import { action, normalizeRuleNo, type BasicRule } from "./tax-basic-rules-n2.js"

export interface StandardsBook { name: string; law: string; lawId: string; bookId: string }

/** 국세법령정보시스템 common_st.js 의 집행기준 목록 (2026-12-22 확인) */
export const BOOKS: StandardsBook[] = [
  { name: "법인세", law: "법인세법", lawId: "100000000000001563", bookId: "511100000000000003" },
  { name: "종합소득세", law: "소득세법", lawId: "100000000000001565", bookId: "511100000000000005" },
  { name: "양도소득세", law: "소득세법", lawId: "200000000000001565", bookId: "511100000000000006" },
  { name: "부가가치세", law: "부가가치세법", lawId: "100000000000001571", bookId: "510000000000000448" },
  { name: "상속증여세", law: "상속세 및 증여세법", lawId: "100000000000001561", bookId: "511100000000000008" },
  { name: "조세특례제한법", law: "조세특례제한법", lawId: "100000000000001584", bookId: "510000000000000823" },
  { name: "국세기본법", law: "국세기본법", lawId: "100000000000001586", bookId: "511100000000000001" },
  { name: "국세징수법", law: "국세징수법", lawId: "100000000000001585", bookId: "511100000000000002" },
  { name: "국제조세", law: "국제조세조정에 관한 법률", lawId: "100000000000000603", bookId: "511100000000000004" },
  { name: "종합부동산세", law: "종합부동산세법", lawId: "100000000000009873", bookId: "511100000000000007" },
  { name: "개별소비세", law: "개별소비세법", lawId: "100000000000001570", bookId: "511100000000000009" },
  { name: "인지세", law: "인지세법", lawId: "100000000000001568", bookId: "511100000000000009" },
  { name: "증권거래세", law: "증권거래세법", lawId: "100000000000000621", bookId: "511100000000000010" },
]
const MAX_PDF = 30 * 1024 * 1024
const DAY = 24 * 60 * 60 * 1000
/** missing = 목차에는 있으나 본문에서 읽지 못한 항목("번호 제목") */
export interface Standards { rules: BasicRule[]; missing: string[] }
const cache = new Map<string, { at: number; book: Promise<Standards> }>()
export function clearStandardsCache(): void { cache.clear() }

const squash = (s: string): string => s.replace(/[\s･·ㆍ・]+/g, "")
/** 번호와 제목 사이는 띄어 쓴다 — "집행기준 65-60-1에서와 같이"처럼 붙은 줄은 본문 속 참조다 */
const HEAD = /^\s*집행기준\s*([0-9](?:[0-9의~～∼\-–]*[0-9])?)(?:\s+(.*))?$/
const LEADER = /[·.…⋯‥]{3,}|【/
const APPENDIX = /신구조문\s*대비표/
/** 한 책에 여러 세법이 든 경우의 구분 줄: "✲ 증권거래세", "✲ 인지세 _55", "종합부동산세 집행기준 _1" */
const DIVIDER = /^\s*(?:✲\s*(\S+?)|(\S+)\s+집행기준)\s*(?:_\s*\d+)?\s*$/
const TAXES = new Set([...BOOKS.map(b => b.name), "주세", "주류면허법"])
const PAGE_MARK = /^\s*(?:\d{1,4}\s*(?:_.*집행기준\s*)?|.*집행기준\s*_\s*\d{1,4}\s*|✲.*|제\s*\d+\s*(?:편|장|절|관)(?:의\s*\d+)?(?:\s.*)?|[ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩ]+\.\s.*_\s*\d{1,4}\s*)$/

/** 책의 줄들을 항목으로 나눈다 */
export function splitStandards(lines: string[], toc: Array<{ no: string; title: string }>, chapters: string[], book: Pick<StandardsBook, "name" | "law">, year: string): Standards {
  const first = lines.findIndex(l => HEAD.test(l) && !LEADER.test(l))
  // 책 뒤의 신구조문 대비표(개정 전 문구가 섞여 있다)는 본문이 아니다. 차례에 적힌 같은 이름은 첫 항목보다 앞이다
  const end = lines.findIndex((l, i) => i > first && APPENDIX.test(l))
  const body = lines.slice(0, end < 0 ? lines.length : end)
  const chapterSet = new Set(chapters.map(squash).filter(Boolean))
  const isFurniture = (l: string): boolean => PAGE_MARK.test(l) || chapterSet.has(squash(l))

  const fits = (want: string, got: string): boolean => want.startsWith(got.slice(0, 8)) || got.startsWith(want.slice(0, 8))
  const same = (h: { no: string; title: string }, t: { no: string; title: string }): boolean =>
    h.no === normalizeRuleNo(t.no) && fits(squash(t.title), squash(h.title))
  const heads: Array<{ at: number; no: string; title: string; tax?: string }> = []
  let tax: string | undefined
  body.forEach((l, at) => {
    const d = DIVIDER.exec(l)
    const name = d?.[1] ?? d?.[2]
    if (name && TAXES.has(name)) tax = name
    const m = HEAD.exec(l)
    if (!m || LEADER.test(l)) return
    const h = { at, no: normalizeRuleNo(m[1]), title: (m[2] ?? "").trim(), tax }
    // 목차에 없는데 같은 번호가 앞에 있었으면 "집행기준 9-4의3-1 산식의 …" 같은 본문 속 참조다
    if (toc.some(t => same(h, t)) || !heads.some(x => x.no === h.no && x.tax === tax)) heads.push(h)
  })
  const mine = (t?: string): boolean => t === undefined || t === book.name

  const found = new Map<string, BasicRule>()
  heads.forEach((h, i) => {
    if (!mine(h.tax)) return
    const text = body.slice(h.at + 1, heads[i + 1]?.at ?? body.length).filter(l => l.trim() && !isFurniture(l))
    const listed = toc.find(t => same(h, t))
    let title = h.title
    if (listed) {
      // 두 줄로 나뉜 제목의 나머지를 본문에서 뺀다
      const want = squash(listed.title)
      let got = squash(h.title)
      while (text.length > 0 && got.length < want.length && want.startsWith(got + squash(text[0]))) got += squash(text.shift()!)
      title = listed.title
    }
    const joined = text.join("\n").trim()
    const key = `${h.no}|${squash(title)}`
    if (joined && joined.length > (found.get(key)?.text.length ?? 0)) {
      found.set(key, { kind: "집행기준", law: book.law, year, no: h.no, title, text: joined })
    }
  })
  const rules = [...found.values()]
  const others = heads.filter(h => !mine(h.tax))
  const missing = toc.filter(t => !rules.some(r => same(r, t) || squash(r.title) === squash(t.title)) && !others.some(h => same(h, t)))
    .map(t => `${t.no} ${t.title}`)
  return { rules, missing }
}

async function pdfLines(data: Uint8Array): Promise<string[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs")
  const doc = await pdfjs.getDocument({ data, isEvalSupported: false, useSystemFonts: false, verbosity: 0 }).promise
  try {
    const lines: string[] = []
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i)
      let line = ""
      for (const it of (await page.getTextContent()).items as Array<{ str?: string; hasEOL?: boolean }>) {
        line += it.str ?? ""
        if (it.hasEOL) { lines.push(line); line = "" }
      }
      if (line) lines.push(line)
      page.cleanup()
    }
    return lines
  } finally { await doc.destroy() }
}

async function download(fileId: string, fileSn: string): Promise<Uint8Array> {
  if (getExternalHttpsProxyConfig()) throw new Error("프록시 환경에서는 집행기준 파일을 받지 못합니다")
  const r = await fetchWithRetry(`https://taxlaw.nts.go.kr/downloadFile.do?${new URLSearchParams({ fleId: fileId, fleSn: fileSn })}`,
    { headers: { referer: "https://taxlaw.nts.go.kr/st/USESTE001M.do" }, timeout: 30000 })
  if (!r.ok) throw new Error(`집행기준 파일 응답 오류 HTTP ${r.status}`)
  if (Number(r.headers.get("content-length") ?? 0) > MAX_PDF) throw new Error("집행기준 파일이 너무 큽니다")
  const data = new Uint8Array(await r.arrayBuffer())
  if (data.length > MAX_PDF || new TextDecoder("latin1").decode(data.subarray(0, 5)) !== "%PDF-") throw new Error("집행기준 파일이 PDF가 아닙니다")
  return data
}

async function fetchBook(b: StandardsBook): Promise<Standards> {
  const editions = (await action("ASISTE001MR03", { ntstBscId: b.lawId, ntstPlcnBkId: b.bookId }, "exeBaseDVOList"))
    .filter((y: any) => /^\d{4}$/.test(String(y?.rgtYr)) && y.fleId && y.fleSn).sort((x: any, y: any) => Number(y.rgtYr) - Number(x.rgtYr))
  const ed = editions[0]
  if (!ed) throw new Error("발간 연도를 확인하지 못했습니다")
  const list = await action("ASISTE001MR02", { ntstBscId: b.lawId, rgtYr: String(ed.rgtYr) }, "exeBaseDVOList")
  const name = (x: any): string => String(x?.ntstTextNm ?? "").replace(/\s+/g, " ").trim()
  const toc = list.filter((x: any) => String(x?.lawClCd) === "5").map(name)
    .map((t: string) => /^(\S+)\s+(.+)$/.exec(t)).filter((m): m is RegExpExecArray => m !== null).map(m => ({ no: m[1], title: m[2].trim() }))
  const chapters = list.filter((x: any) => String(x?.lawClCd) !== "5").map(name)
  const book = splitStandards(await pdfLines(await download(String(ed.fleId), String(ed.fleSn))), toc, chapters, b, String(ed.rgtYr))
  // 파일 모양이 바뀌면 조용히 일부만 찾게 된다 — 목차의 20%를 넘게 못 읽으면 실패로 본다
  if (toc.length === 0 || book.rules.length === 0 || book.missing.length > toc.length * 0.2) {
    throw new Error(`본문을 목차와 맞추지 못했습니다(목차 ${toc.length}건 중 ${book.missing.length}건 없음)`)
  }
  return book
}

export async function loadStandards(b: StandardsBook): Promise<Standards> {
  const hit = cache.get(b.name)
  if (hit && Date.now() - hit.at < DAY) {
    // 먼저 받던 호출이 취소되거나 실패했으면 그 실패를 물려받지 않고 새로 받는다
    const shared = await hit.book.catch(() => undefined)
    if (shared) return shared
    const again = cache.get(b.name)
    if (again && again !== hit) return again.book
  }
  const book = fetchBook(b)
  cache.set(b.name, { at: Date.now(), book })
  book.catch(() => { if (cache.get(b.name)?.book === book) cache.delete(b.name) })
  return book
}
