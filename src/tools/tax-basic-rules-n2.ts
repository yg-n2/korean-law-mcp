/**
 * N2 패치 #13 — 국세 기본통칙 조회 (search_decisions / get_decision_text 의 domain="tax_rule")
 *
 * 법제처 API 에는 기본통칙이 없다. 국세법령정보시스템(taxlaw.nts.go.kr)의 기본통칙 화면이 쓰는 공개 요청을 그대로 쓴다.
 * 세목 하나를 한 번에 전부 주므로 받아 둔 뒤 안에서 찾는다(하루 기억).
 * 세법집행기준은 PDF 로만 제공돼 `tax-practice-standards-n2.ts` 가 글자를 뽑아 온다.
 */
import type { LawApiClient } from "../lib/api-client.js"
import { fetchWithRetry } from "../lib/fetch-with-retry.js"
import { getExternalHttpsProxyConfig, requestExternalHttps } from "../lib/external-https-proxy.js"
import { rethrowIfFatal } from "../lib/fatal-errors.js"
import { formatToolError, notFoundResponse } from "../lib/errors.js"
import { truncateResponse } from "../lib/schemas.js"
import { BOOKS, loadStandards, type StandardsBook } from "./tax-practice-standards-n2.js"

type Reply = { content: Array<{ type: string; text: string }>; isError?: boolean }

export interface BasicRule { kind: Kind; law: string; year: string; no: string; title: string; text: string }
type Kind = "기본통칙" | "집행기준"

/** 세목 → 국세법령정보시스템 법령 번호 (기본통칙 목록 화면, 2026-12-22 확인) */
const LAWS: Record<string, string> = {
  "법인세법": "100000000000001563",
  "소득세법": "100000000000001565",
  "부가가치세법": "100000000000001571",
  "상속세 및 증여세법": "100000000000001561",
  "조세특례제한법": "100000000000001584",
  "국세기본법": "100000000000001586",
  "국세징수법": "100000000000001585",
  "국제조세조정에 관한 법률": "100000000000000603",
  "개별소비세법": "100000000000001570",
  "인지세법": "100000000000001568",
  "지방세기본법": "100000000000011177",
  "지방세법": "100000000000001649",
  "지방세특례제한법": "100000000000011178",
}
/** 세목을 말하지 않았을 때 찾는 범위 */
const DEFAULT_LAWS = ["법인세법", "소득세법", "부가가치세법", "상속세 및 증여세법", "조세특례제한법", "국세기본법"]
const ALIASES: Array<[RegExp, string]> = [
  [/지방세특례제한법|지특법/, "지방세특례제한법"], [/지방세기본법/, "지방세기본법"], [/지방세법|취득세|재산세/, "지방세법"],
  [/조세특례제한법|조특법/, "조세특례제한법"], [/상속세|증여세|상증/, "상속세 및 증여세법"], [/부가가치세|부가세|부법/, "부가가치세법"],
  [/국제조세|국조법/, "국제조세조정에 관한 법률"], [/국세징수법/, "국세징수법"], [/국세기본법|국기법/, "국세기본법"],
  [/개별소비세/, "개별소비세법"], [/인지세/, "인지세법"], [/법인세|법법/, "법인세법"], [/소득세|소법/, "소득세법"],
]
const ENDPOINT = "https://taxlaw.nts.go.kr/action.do"
const REFERER = "https://taxlaw.nts.go.kr/st/USESTD002M.do"
const DAY = 24 * 60 * 60 * 1000
interface Loaded { rules: BasicRule[]; missing: string[] }
const cache = new Map<string, { at: number; loaded: Loaded }>()

export function clearBasicRuleCache(): void { cache.clear() }

function plain(html: unknown): string {
  return String(html ?? "")
    .replace(/<br\s*\/?>|<\/p>|<\/tr>|<\/li>/gi, "\n").replace(/<\/t[dh]>/gi, " | ").replace(/<\/?[a-z!][^>]*>/gi, "")
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&")
    .split("\n").map(l => l.replace(/[ \t\u00a0]+/g, " ").trim()).filter(Boolean).join("\n")
}

/** "19-19…41" 의 가운데 점과 물결·줄표는 여러 글자로 섞여 쓰인다 */
export function normalizeRuleNo(s: string): string {
  return s.replace(/\s+/g, "").replace(/\.{2,}|…|‥|⋯|···/g, "…").replace(/[～∼]/g, "~").replace(/–/g, "-")
}

export async function action(actionId: string, param: Record<string, string>, listKey = "bscExrDVOList"): Promise<any[]> {
  const init = {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded", "origin": "https://taxlaw.nts.go.kr",
      "referer": REFERER, "x-requested-with": "XMLHttpRequest",
    },
    body: new URLSearchParams({ actionId, paramData: JSON.stringify(param) }).toString(),
  }
  const proxy = getExternalHttpsProxyConfig()
  let raw: string
  if (proxy) {
    const r = await requestExternalHttps(ENDPOINT, init, proxy)
    if (!r.ok) throw new Error(`국세법령정보시스템 응답 오류 HTTP ${r.status}`)
    raw = r.text
  } else {
    const r = await fetchWithRetry(ENDPOINT, init)
    if (!r.ok) throw new Error(`국세법령정보시스템 응답 오류 HTTP ${r.status}`)
    raw = await r.text()
  }
  const list = JSON.parse(raw)?.data?.[actionId]?.[listKey]
  if (!Array.isArray(list)) throw new Error("국세법령정보시스템 응답 형식이 바뀌었습니다")
  return list
}

/** 항목 이름 줄 → 번호·제목. "117의 2-159의 2…1 【…】"처럼 번호 안에 띄어쓰기가 있거나 "기본통칙 130-0…1【…】"처럼 말이 붙은 것도 있다. 장·절 제목은 뺀다 */
function ruleHead(x: any): RegExpExecArray | null {
  const nm = plain(x?.ntstTextNm).replace(/\n/g, " ").replace(/^기본통칙\s*/, "")
  return /^제\s*\d/.test(nm) ? null : /^(\d[^【]*?)\s*【\s*(.*?)\s*】/.exec(nm)
}

/** 번호는 있는데 본문이 빈 항목("번호 제목") */
export function unreadRules(list: any[]): string[] {
  return list.filter(x => !plain(x?.ntstTextCntn)).map(ruleHead).filter((m): m is RegExpExecArray => m !== null).map(m => `${normalizeRuleNo(m[1])} ${m[2]}`)
}

export function parseRules(law: string, list: any[]): BasicRule[] {
  const out: BasicRule[] = []
  for (const x of list) {
    const m = ruleHead(x)
    const text = plain(x?.ntstTextCntn)
    if (m && text) out.push({ kind: "기본통칙", law, year: String(x.rgtYr ?? ""), no: normalizeRuleNo(m[1]), title: m[2], text })
  }
  return out
}

async function load(law: string): Promise<Loaded> {
  const hit = cache.get(law)
  if (hit && Date.now() - hit.at < DAY) return hit.loaded
  const ntstBscId = LAWS[law]
  const years = (await action("ASISTD001MR03", { ntstBscId })).map((y: any) => String(y?.rgtYr ?? "")).filter((y: string) => /^\d{4}$/.test(y)).sort()
  const rgtYr = years[years.length - 1]
  if (!rgtYr) throw new Error(`${law} 기본통칙의 연도를 확인하지 못했습니다`)
  const list = await action("ASISTD001MR02", { ntstBscId, rgtYr })
  const rules = parseRules(law, list)
  if (rules.length === 0) throw new Error(`${law} 기본통칙 본문을 읽지 못했습니다`)
  const loaded = { rules, missing: unreadRules(list) }
  cache.set(law, { at: Date.now(), loaded })
  return loaded
}

function lawOf(text: string): string | undefined {
  if (LAWS[text.trim()]) return text.trim()
  return ALIASES.find(([re]) => re.test(text))?.[1]
}

/** 세목을 가리키는 말 → 집행기준 책. 소득세는 종합소득세·양도소득세 두 권이다 */
function booksOf(text: string, law: string | undefined): StandardsBook[] {
  if (/양도소득세|양도세/.test(text)) return BOOKS.filter(b => b.name === "양도소득세")
  if (/종합부동산세|종부세/.test(text)) return BOOKS.filter(b => b.name === "종합부동산세")
  if (/증권거래세/.test(text)) return BOOKS.filter(b => b.name === "증권거래세")
  return law ? BOOKS.filter(b => b.law === law) : []
}

const NOTE = "※ 기본통칙·집행기준은 국세청의 세법 해석 기준이며 법령이 아닙니다(법원을 구속하지 않음). 인용할 때 근거 조문을 함께 확인하세요."
const PDF_NOTE = "※ 집행기준은 PDF에서 뽑은 글이라 표의 칸이 섞여 보일 수 있습니다. 표의 금액·요건은 근거 조문이나 원문으로 확인하세요."
const format = (r: BasicRule) => `[${r.law} ${r.kind} ${r.no}] ${r.title} (${r.year}년판)\n  id: ${r.law}|${r.kind}|${r.no}\n${r.text}`

/** 세목 이름·자료 이름은 검색 범위로만 쓰고 낱말에서 뺀다 */
const SCOPE_WORD = /^(기본통칙|통칙|집행기준|세법집행기준|법인세|소득세|종합소득세|양도소득세|부가세|부가가치세|상증세|상속세|증여세|조특법|종부세|종합부동산세|증권거래세)$/

export async function searchBasicRules(_api: LawApiClient, args: any): Promise<Reply> {
  try {
    const query = String(args.query ?? "").trim()
    if (!query) return notFoundResponse("검색어가 필요합니다", ["예: query='노동조합', options={law:'법인세법'}"])
    const scope = args.law !== undefined ? String(args.law) : query
    const named = lawOf(scope)
    const books = booksOf(scope, named)
    if (args.law !== undefined && !named && books.length === 0) {
      return notFoundResponse(`기본통칙·집행기준이 있는 세목이 아닙니다: ${args.law}`,
        [`가능한 세목: ${[...new Set([...Object.keys(LAWS), ...BOOKS.map(b => b.law)])].join(", ")}`])
    }
    const words = query.split(/\s+/).filter(w => w && !SCOPE_WORD.test(w) && !LAWS[w])
    if (words.length === 0) return notFoundResponse("세목 이름 말고 찾을 낱말이 필요합니다", ["예: '노동조합', '회비', '접대비'"])

    const failed: string[] = []
    const rules: BasicRule[] = []
    const covered: string[] = []
    const missing: string[] = []
    const take = async (label: string, get: () => Promise<BasicRule[]>): Promise<void> => {
      try { rules.push(...await get()); covered.push(label) }
      catch (e) { rethrowIfFatal(e); failed.push(`${label}(${(e as Error).message})`) }
    }
    const laws = named ? [named] : books.length > 0 ? [] : DEFAULT_LAWS
    for (const law of laws) await take(`${law} 기본통칙`, async () => { const s = await load(law); missing.push(...s.missing); return s.rules })
    for (const b of books) await take(`${b.name} 집행기준`, async () => { const s = await loadStandards(b); missing.push(...s.missing); return s.rules })
    if (rules.length === 0) throw new Error(`자료를 받지 못했습니다: ${failed.join(", ")}`)

    const no = normalizeRuleNo(words.join(""))
    let hits = rules.filter(r => r.no === no)
    let loose = false
    if (hits.length === 0) {
      const scored = rules.map(r => {
        const body = r.text.replace(/\s+/g, ""), title = r.title.replace(/\s+/g, "")
        const inTitle = words.filter(w => title.includes(w)).length
        const any = words.filter(w => title.includes(w) || body.includes(w)).length
        return { r, any, inTitle }
      }).filter(x => x.any > 0)
      const best = Math.max(0, ...scored.map(x => x.any))
      loose = best > 0 && best < words.length
      hits = scored.filter(x => x.any === best).sort((a, b) => Number(isDeleted(a.r)) - Number(isDeleted(b.r)) || b.inTitle - a.inTitle).map(x => x.r)
    }
    const warn = failed.length > 0 ? `\n⚠ 받지 못한 자료(결과에 빠져 있음): ${failed.join(", ")}` : ""
    const more = books.length === 0 ? "\nℹ 세법집행기준은 options.law 로 세목을 정하면 함께 찾습니다." : ""
    if (hits.length === 0) {
      return notFoundResponse(`'${query}' — ${covered.join("·")}에서 찾지 못했습니다${warn}${unread(missing)}${more}`, ["낱말을 줄이거나 조문의 말로 바꿔 다시 찾기"])
    }
    const size = Math.max(1, Math.min(Number(args.display ?? 10) || 10, 10))
    const page = Math.max(1, Number(args.page ?? 1) || 1)
    const shown = hits.slice((page - 1) * size, page * size)
    const rest = hits.length > page * size ? ` — page=${page + 1}에 이어짐` : ""
    const head = `국세 기본통칙·집행기준 검색 결과 (${covered.join("·")}, 총 ${hits.length}건, ${page}페이지${rest})` +
      `${loose ? " — 모든 낱말이 든 항목이 없어 일부 낱말만 맞는 결과" : ""}:${warn}${unread(missing)}${more}\n${NOTE}${shown.some(r => r.kind === "집행기준") ? `\n${PDF_NOTE}` : ""}\n\n`
    return { content: [{ type: "text", text: truncateResponse(head + shown.map(r => format(clip(r))).join("\n\n")) }] }
  } catch (error) {
    return formatToolError(error, "search_decisions[tax_rule]")
  }
}

/** "<삭제 2019.12.23.>"만 남은 통칙 — 보여 주되 살아 있는 항목 뒤에 둔다 */
const isDeleted = (r: BasicRule): boolean => /^<[^>]*삭제[^>]*>$/.test(r.text)

/** 목차에는 있는데 본문을 읽지 못한 항목 — "없다"·"전부 찾았다"고 단정하지 않게 알린다 */
function unread(missing: string[]): string {
  return missing.length === 0 ? "" : `\n⚠ 목차에는 있으나 본문을 읽지 못한 항목 ${missing.length}건: ${missing.slice(0, 10).join(" / ")}`
}

/** 목록에서는 긴 본문을 줄이고 전문은 id 로 받게 한다 */
const CLIP = 700
function clip(r: BasicRule): BasicRule {
  return r.text.length <= CLIP ? r : { ...r, text: `${r.text.slice(0, CLIP)}…\n(전문 ${r.text.length}자 — get_decision_text 에 위 id)` }
}

export async function getBasicRuleText(_api: LawApiClient, args: any): Promise<Reply> {
  try {
    const parts = String(args.id ?? "").split("|").map(x => x.trim())
    const law = parts[0] ? (lawOf(parts[0]) ?? BOOKS.find(b => b.law === parts[0] || b.name === parts[0])?.law) : undefined
    const kind = parts.length === 3 ? parts[1] : "기본통칙"
    const raw = parts[parts.length - 1]
    if (parts.length < 2 || !law || !/\d/.test(raw) || (kind !== "기본통칙" && kind !== "집행기준")) {
      return notFoundResponse("id 형식은 '법인세법|기본통칙|19-19…41' 또는 '법인세법|집행기준|19-19-3'입니다 — search_decisions(domain='tax_rule') 결과의 id를 넣으세요")
    }
    const no = normalizeRuleNo(raw)
    const pool: BasicRule[] = []
    const missing: string[] = []
    if (kind === "기본통칙") { if (LAWS[law]) { const s = await load(law); pool.push(...s.rules); missing.push(...s.missing) } }
    else for (const b of BOOKS.filter(x => x.law === law)) { const s = await loadStandards(b); pool.push(...s.rules); missing.push(...s.missing) }
    const rule = pool.filter(r => r.no === no)
    if (rule.length === 0) return notFoundResponse(`${law} ${kind} ${no}을(를) 찾지 못했습니다${unread(missing)}`)
    return { content: [{ type: "text", text: truncateResponse(`${NOTE}${kind === "집행기준" ? `\n${PDF_NOTE}` : ""}\n\n${rule.map(format).join("\n\n")}`) }] }
  } catch (error) {
    return formatToolError(error, "get_decision_text[tax_rule]")
  }
}
