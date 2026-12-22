/**
 * N2 패치 #13 — 세법집행기준 (국세법령정보시스템, PDF)
 *
 * 목차(번호·제목)는 조회로, 본문은 책 PDF 의 글자를 뽑아 목차의 번호·제목으로 나눈다. 책 한 권이 3~9MB 라
 * 세목을 정했을 때만 받고, 뽑은 글만 하루 기억한다(파일은 저장하지 않는다).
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
const cache = new Map<string, { at: number; rules: Promise<BasicRule[]> }>()
export function clearStandardsCache(): void { cache.clear() }

const squash = (s: string): string => s.replace(/[\s･·ㆍ・]+/g, "")
/** "19의2-19의2-10" 처럼 숫자·의·~ 로 된 번호와 그 뒤 제목 */
const HEAD = /^\s*집행기준\s*([0-9][0-9의~～\-–]*)\s*(.*)$/

/** 책의 줄들을 목차(번호·제목)로 나눈다. 같은 번호가 차례·본문·다른 세법에 겹쳐 나오므로 제목이 맞는 것 중 본문이 가장 긴 것을 쓴다 */
export function splitStandards(lines: string[], toc: Array<{ no: string; title: string }>, chapters: string[], law: string, year: string): BasicRule[] {
  const heads: Array<{ at: number; no: string; title: string }> = []
  lines.forEach((l, at) => { const m = HEAD.exec(l); if (m) heads.push({ at, no: m[1].replace(/[–]/g, "-"), title: m[2] }) })
  const chapterSet = new Set(chapters.map(squash).filter(Boolean))
  const isFurniture = (l: string): boolean => /^\s*\d{1,4}\s*$/.test(l) || /^제\s*\d+\s*(편|장|절|관)/.test(l.trim()) || chapterSet.has(squash(l))
  const out: BasicRule[] = []
  for (const t of toc) {
    let best: string | undefined
    heads.forEach((h, i) => {
      if (h.no !== t.no) return
      const want = squash(t.title), got = squash(h.title)
      const next = heads[i + 1]?.at ?? lines.length
      if (!got || !(want.startsWith(got.slice(0, 8)) || got.startsWith(want.slice(0, 8)))) return
      const body = lines.slice(h.at + 1, next)
      // 두 줄로 나뉜 제목의 나머지를 본문에서 뺀다
      let title = got
      while (body.length > 0 && title.length < want.length && want.startsWith(title + squash(body[0]))) title += squash(body.shift()!)
      const text = body.filter(l => l.trim() && !isFurniture(l)).join("\n").trim()
      if (text && (best === undefined || text.length > best.length)) best = text
    })
    if (best) out.push({ kind: "집행기준", law, year, no: normalizeRuleNo(t.no), title: t.title, text: best })
  }
  return out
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

async function fetchBook(b: StandardsBook): Promise<BasicRule[]> {
  const editions = (await action("ASISTE001MR03", { ntstBscId: b.lawId, ntstPlcnBkId: b.bookId }, "exeBaseDVOList"))
    .filter((y: any) => /^\d{4}$/.test(String(y?.rgtYr)) && y.fleId && y.fleSn).sort((x: any, y: any) => Number(y.rgtYr) - Number(x.rgtYr))
  const ed = editions[0]
  if (!ed) throw new Error("발간 연도를 확인하지 못했습니다")
  const list = await action("ASISTE001MR02", { ntstBscId: b.lawId, rgtYr: String(ed.rgtYr) }, "exeBaseDVOList")
  const name = (x: any): string => String(x?.ntstTextNm ?? "").trim()
  const toc = list.filter((x: any) => String(x?.lawClCd) === "5").map(name)
    .map((t: string) => /^(\S+)\s+(.+)$/.exec(t)).filter((m): m is RegExpExecArray => m !== null).map(m => ({ no: m[1], title: m[2].trim() }))
  const chapters = list.filter((x: any) => String(x?.lawClCd) !== "5").map(name)
  const rules = splitStandards(await pdfLines(await download(String(ed.fleId), String(ed.fleSn))), toc, chapters, b.law, String(ed.rgtYr))
  // 파일 모양이 바뀌면 조용히 일부만 찾게 된다 — 목차의 80%를 못 읽으면 실패로 본다
  if (toc.length === 0 || rules.length < toc.length * 0.8) throw new Error(`본문을 목차와 맞추지 못했습니다(${rules.length}/${toc.length})`)
  return rules
}

export function loadStandards(b: StandardsBook): Promise<BasicRule[]> {
  const hit = cache.get(b.name)
  if (hit && Date.now() - hit.at < DAY) return hit.rules
  const rules = fetchBook(b)
  cache.set(b.name, { at: Date.now(), rules })
  rules.catch(() => { if (cache.get(b.name)?.rules === rules) cache.delete(b.name) })
  return rules
}
