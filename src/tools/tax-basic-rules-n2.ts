/**
 * N2 패치 #13 — 국세 기본통칙 조회 (search_decisions / get_decision_text 의 domain="tax_rule")
 *
 * 법제처 API 에는 기본통칙이 없다. 국세법령정보시스템(taxlaw.nts.go.kr)의 기본통칙 화면이 쓰는 공개 요청을 그대로 쓴다.
 * 세목 하나를 한 번에 전부 주므로 받아 둔 뒤 안에서 찾는다(하루 기억). 세법집행기준은 PDF 로만 제공돼 다루지 않는다.
 */
import type { LawApiClient } from "../lib/api-client.js"
import { fetchWithRetry } from "../lib/fetch-with-retry.js"
import { getExternalHttpsProxyConfig, requestExternalHttps } from "../lib/external-https-proxy.js"
import { formatToolError, notFoundResponse } from "../lib/errors.js"
import { truncateResponse } from "../lib/schemas.js"

type Reply = { content: Array<{ type: string; text: string }>; isError?: boolean }

export interface BasicRule { law: string; year: string; no: string; title: string; text: string }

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
const cache = new Map<string, { at: number; rules: BasicRule[] }>()

export function clearBasicRuleCache(): void { cache.clear() }

function plain(html: unknown): string {
  return String(html ?? "")
    .replace(/<br\s*\/?>|<\/p>|<\/tr>|<\/li>/gi, "\n").replace(/<\/t[dh]>/gi, " | ").replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&")
    .split("\n").map(l => l.replace(/[ \t\u00a0]+/g, " ").trim()).filter(Boolean).join("\n")
}

/** "19-19…41" 의 가운데 점은 …·...·‥ 로 섞여 쓰인다 */
export function normalizeRuleNo(s: string): string {
  return s.replace(/\s+/g, "").replace(/\.{2,}|…|‥|⋯|···/g, "…")
}

async function action(actionId: string, param: Record<string, string>): Promise<any> {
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
  const list = JSON.parse(raw)?.data?.[actionId]?.bscExrDVOList
  if (!Array.isArray(list)) throw new Error("국세법령정보시스템 기본통칙 응답 형식이 바뀌었습니다")
  return list
}

export function parseRules(law: string, list: any[]): BasicRule[] {
  const out: BasicRule[] = []
  for (const x of list) {
    const m = /^(\S+)\s*【\s*(.*?)\s*】/.exec(plain(x?.ntstTextNm).replace(/\n/g, " "))
    const text = plain(x?.ntstTextCntn)
    if (m && text) out.push({ law, year: String(x.rgtYr ?? ""), no: normalizeRuleNo(m[1]), title: m[2], text })
  }
  return out
}

async function load(law: string): Promise<BasicRule[]> {
  const hit = cache.get(law)
  if (hit && Date.now() - hit.at < DAY) return hit.rules
  const ntstBscId = LAWS[law]
  const years = (await action("ASISTD001MR03", { ntstBscId })).map((y: any) => String(y?.rgtYr ?? "")).filter((y: string) => /^\d{4}$/.test(y)).sort()
  const rgtYr = years[years.length - 1]
  if (!rgtYr) throw new Error(`${law} 기본통칙의 연도를 확인하지 못했습니다`)
  const rules = parseRules(law, await action("ASISTD001MR02", { ntstBscId, rgtYr }))
  if (rules.length === 0) throw new Error(`${law} 기본통칙 본문을 읽지 못했습니다`)
  cache.set(law, { at: Date.now(), rules })
  return rules
}

function lawOf(text: string): string | undefined {
  if (LAWS[text.trim()]) return text.trim()
  return ALIASES.find(([re]) => re.test(text))?.[1]
}

const NOTE = "※ 기본통칙은 국세청의 세법 해석 기준이며 법령이 아닙니다(법원을 구속하지 않음). 인용할 때 근거 조문을 함께 확인하세요."
const format = (r: BasicRule) => `[${r.law} 기본통칙 ${r.no}] ${r.title} (${r.year}년판)\n  id: ${r.law}|${r.no}\n${r.text}`

export async function searchBasicRules(_api: LawApiClient, args: any): Promise<Reply> {
  try {
    const query = String(args.query ?? "").trim()
    if (!query) return notFoundResponse("검색어가 필요합니다", ["예: query='노동조합', options={law:'법인세법'}"])
    const named = args.law !== undefined ? lawOf(String(args.law)) : lawOf(query)
    if (args.law !== undefined && !named) {
      return notFoundResponse(`기본통칙이 있는 세목이 아닙니다: ${args.law}`, [`가능한 세목: ${Object.keys(LAWS).join(", ")}`])
    }
    const laws = named ? [named] : DEFAULT_LAWS
    // 세목 이름은 검색 범위로만 쓰고 낱말에서는 뺀다
    const words = query.split(/\s+/).filter(w => w && !/^(기본통칙|통칙)$/.test(w) && !LAWS[w] && !/^(법인세|소득세|부가세|부가가치세|상증세|조특법)$/.test(w))
    const failed: string[] = []
    const rules: BasicRule[] = []
    for (const law of laws) {
      try { rules.push(...await load(law)) } catch (e) { failed.push(`${law}(${(e as Error).message})`) }
    }
    if (rules.length === 0) throw new Error(`기본통칙을 받지 못했습니다: ${failed.join(", ")}`)
    if (words.length === 0) return notFoundResponse("세목 이름 말고 찾을 낱말이 필요합니다", ["예: '노동조합', '회비', '접대비'"])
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
      hits = scored.filter(x => x.any === best).sort((a, b) => b.inTitle - a.inTitle).map(x => x.r)
    }
    const warn = failed.length > 0 ? `\n⚠ 받지 못한 세목(결과에 빠져 있음): ${failed.join(", ")}` : ""
    const range = `${laws.filter(l => !failed.some(f => f.startsWith(`${l}(`))).join("·")} 기본통칙`
    if (hits.length === 0) {
      return notFoundResponse(`'${query}' — ${range}에서 찾지 못했습니다${warn}`, ["낱말을 줄이거나 조문의 말로 바꿔 다시 찾기", "세법집행기준은 이 도구에 없음(국세법령정보시스템에서 PDF로 확인)"])
    }
    const size = Math.min(Number(args.display ?? 20), 20)
    const page = Math.max(1, Number(args.page ?? 1))
    const shown = hits.slice((page - 1) * size, page * size)
    const head = `국세 기본통칙 검색 결과 (${range}, 총 ${hits.length}건, ${page}페이지)${loose ? " — 모든 낱말이 든 통칙이 없어 일부 낱말만 맞는 결과" : ""}:${warn}\n${NOTE}\n\n`
    return { content: [{ type: "text", text: truncateResponse(head + shown.map(format).join("\n\n")) }] }
  } catch (error) {
    return formatToolError(error, "search_decisions[tax_rule]")
  }
}

export async function getBasicRuleText(_api: LawApiClient, args: any): Promise<Reply> {
  try {
    const m = /^(.+?)\s*(?:기본통칙)?\s*[|\s]\s*(\d[\d\-–.…‥⋯·\s]*)$/.exec(String(args.id ?? "").trim())
    const law = m ? lawOf(m[1]) : undefined
    if (!m || !law) return notFoundResponse("id 형식은 '법인세법|19-19…41'입니다 — search_decisions(domain='tax_rule') 결과의 id를 넣으세요")
    const no = normalizeRuleNo(m[2])
    const rule = (await load(law)).filter(r => r.no === no)
    if (rule.length === 0) return notFoundResponse(`${law} 기본통칙 ${no}을(를) 찾지 못했습니다`)
    return { content: [{ type: "text", text: `${NOTE}\n\n${rule.map(format).join("\n\n")}` }] }
  } catch (error) {
    return formatToolError(error, "get_decision_text[tax_rule]")
  }
}
