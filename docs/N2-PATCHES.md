# N2 자체 패치 목록

> 이 파일은 **n2 브랜치 전용**이다. upstream(chrisryugj/korean-law-mcp)에 없는
> 우리 자체 수정을 전부 여기에 기록한다. 패치를 더하거나 고치거나 은퇴시킬 때마다
> 아래 "현재 활성 패치" 표와 해당 절을 함께 갱신할 것.

## 브랜치 규칙

| 브랜치 | 역할 | 규칙 |
|---|---|---|
| `main` | upstream 미러 전용 | 직접 커밋 절대 금지. 항상 `git merge --ff-only upstream/main`만 |
| `n2` | 자체 수정 전용 | 상류 위 N2 패치 squash 1커밋 + 후속 커밋. 수정은 **신규 파일 위주** (충돌 최소화) |
| `n2-backup-*` | 재적용 전 n2 보존 | 지우지 않는다 (squash 재적용 탓에 옛 이력은 n2 에서 도달 불가) |

상류 동기화 방식(2026-10-20부터): 변경이 작으면 번들 `scripts\sync-upstream.bat`(fetch → main ff → n2 rebase →
install·build·vitest·스모크). 변경이 크거나 N2 파일과 많이 겹치면 `n2-backup-<날짜>` 생성 → 임시 `n2-sync-<날짜>`에서
`git merge --squash`로 N2 전체를 상류 위에 한 번에 재적용 → 검증 → n2 갱신. 최초 분기는 `ad2d620`(upstream v4.9.7)이지만
squash 재적용 이후 n2 의 기준점은 각 동기화 절에 적은 상류 커밋이다(현재 4.15.75 = `a6a47a0`).

## 현재 활성 패치 (2026-12-28 기준)

| 패치 | 내용 | 건드린 파일 (★ = 상류 파일) | 시험 | 상류 반영 |
|---|---|---|---|---|
| 2 | 무관 판례 전문 자동첨부 게이트 | `tools/precedent-relevance-gate.ts`(신규), ★`precedent-evidence.ts`, ★`chains/precedent.ts`·`chains/document-review.ts` 각 1곳(4.15.61에서 chains.ts 분할), ★`unified-decisions.ts` 1곳 | `precedent-relevance-gate.test.ts`, `precedent-evidence.n2-gate.test.ts`, ★`chains.deadline.test.ts` 픽스처 | 미반영 (PR 후보) |
| 5 | 0건 시 검색어 축약 사다리 (interpretation·tax_tribunal·customs·nts) | `tools/decision-search-fallback.ts`(신규), ★`unified-decisions.ts` 디스패치 | `decision-search-fallback.test.ts` | 미반영 |
| 6 N1·N2 | 별표 오선택·부존재 단정 방지 | ★`annex-select.ts`, ★`annex.ts` | `annex-n2-patch.test.ts` | 미반영 (상류 4.15 판정과 AND) |
| 7 | 별표 정본(현행 본문) 응답 구조 검증 + 걸러진 항목 추적(무번호 별표 정본 링크·색인 링크 경고·확인 불가) | `lib/annex-canonical-n2.ts`(신규), ★`annex-canonical.ts`(import·매핑 분리·호출 2줄), ★`annex.ts`(N2 블록·목록 병합 1줄), ★`annex-history.ts`(0건 판정) | `annex-canonical-n2.test.ts`, `annex-n2-canonical.test.ts` | 미반영 |
| 8·9 R7 | 재조회 안내 lawId 우선·MST 현행 보장 아님 | ★`law-text.ts` | `law-text.n2-retry-hint.test.ts` | 미반영 (상류 main 여전히 mst 우선, PR 후보) |
| 10 | 0건 시 축약 전에 검색 범위 전환 (nts·ministry) | `tools/decision-search-fallback.ts`, ★`unified-decisions.ts` 디스패치·options 설명 | `decision-search-fallback.test.ts` | 미반영 (options 설명은 PR 후보) |
| 11 | 대비표 HWPX 파일 저장 비활성 | ★`index.ts`(켜기 호출 제외 한 곳), ★`amendment-table.ts`(안내 문구 한 줄) | `n2-file-output-off.test.ts`, ★`amendment-table.test.ts` | 불가 (상류 의도 기능) |
| 14 | 자치법규·행정규칙 인용 대조 — 덜 본 검색으로 없음·한 곳뿐이라 단정하지 않기 | `lib/rule-search-n2.ts`(신규), ★`lib/citation-rulebook.ts`, ★`tools/verify-citations.ts`(한 줄) | `verify-citations.n2-rule-lookup.test.ts`, ★`verify-citations.rules.test.ts`(가짜 응답에 page) | 미반영 (PR 후보) |
| 12 | MST 단독 조회 공포본 → 시행 판, 현행 조회 판 안내(반영 개정·현행 여부·시행 전 개정) | `lib/law-text-slice-n2.ts`·`lib/law-currency-n2.ts`(신규), ★`api-client.ts`(3곳), ★`law-text.ts`(1블록) | `law-text-slice-n2.test.ts` | 미반영 (★상류 보고 후보) |
| 13 | 국세 기본통칙·세법집행기준 조회(domain=`tax_rule`) | `tools/tax-basic-rules-n2.ts`·`tax-practice-standards-n2.ts`(신규), ★`unified-decisions.ts` 도메인 표·설명 | `tax-basic-rules-n2.test.ts` | 미반영 (PR 후보) |
| 시험 | 상류 시험 Windows 수정 (`HOME`과 함께 `USERPROFILE`) | ★`amendment-table.test.ts` | — | 미반영 (PR 후보) |

**은퇴(상류가 대체)**: 1 nts 본문(4.15.10) · 3 안건번호 표기(4.15.4, 시험도 2026-11-12 삭제) · 6 L2 본문 한도(4.15.0, "상류 회귀 고정" 시험 1건만 유지) ·
4 행정규칙 인용 검증(4.15.62, 감시 시험 `verify-citations.n2-rule-lookup.test.ts`만 유지) ·
7 본문 읽기 30초 제한(4.15 데드라인) · 9 B3·R5(4.15, R5 시험도 2026-11-12 삭제).

### 1. 국세청 예규·법령해석 본문 조회 (2026-08-13) — **2026-10-29 은퇴(상류 4.15.10이 대체)**
- **무엇을**: `get_decision_text(domain="nts")`가 `[NOT_SUPPORTED]` 대신
  국세법령정보시스템(taxlaw.nts.go.kr) `action.do`(ASIQTB002PR01)로 본문을 조회
- **왜**: 법제처 OPEN API는 국세청 법령해석 목록만 제공 — 예규 원문 인용이 불가능했음.
  세무 검토서 작성 시 예규 본문 인용이 필수 (임원 중간정산 검증에서 발견)
- **건드린 파일**:
  - `src/tools/nts-body.ts` (신규) + `src/tools/nts-body.test.ts` (신규)
  - `src/tools/unified-decisions.ts` (import 1줄 + GET_HANDLERS.nts 1줄만)
- **참고**: id는 검색 결과 링크의 `ntstDcmId`(법제처 일련번호와 별개).
  링크/원시값 허용, 짧은 숫자는 ID_MISMATCH 안내. precedents.ts의 비공개 헬퍼를
  복제(직접 수정 금지 — upstream 활발 변경 파일)
- **upstream PR 가능 여부**: 가능 (Phase 2 안정화 후 재판단 — 계획서 §결정 대기)
- **검증 방법**: `ntstDcmId=010000000000515153` 조회 → 제목 "무주택 임원 퇴직금
  중간정산 가능 여부", 문서번호 법인세과-352, 회신일자 20130716, 본문 4천자+

### 2. 무관 판례 전문 자동첨부 게이트 (2026-08-14)
- **무엇을**: chain(full_research·dispute_prep·document_review)과
  `search_decisions(precedent, includeText)`가 상위 판례 전문을 자동 첨부하기 전에
  본문을 검색 취지와 대조, 무관하면 전문 대신 안내 문구만 남김 (opt-in `relevanceGate`)
- **왜**: 최초 검색이 hit>0이면 기존 validateResult가 아예 호출되지 않아
  (requiresResultValidation 미설정) 무관 판결문 전문이 통째로 붙었음.
  실측: 판매후리스 질문에 금지금·마스크 가공세금계산서 판결문 2건 전문 첨부
  (삼일 Tax Agent 비교 분석에서 발견, 2026-08-13)
- **건드린 파일**:
  - `src/tools/precedent-relevance-gate.ts` (신규) + `.test.ts` (신규, 12케이스)
  - `src/tools/precedent-evidence.ts` (옵션 `relevanceGate`·`gated` 필드 + 게이트 적용 + 렌더링)
  - `src/tools/chains.ts` 2곳, `src/tools/unified-decisions.ts` 1곳 (relevanceGate: true 플래그만)
- **대조 기준**: hit을 찾은 검색어(sourceQuery·semanticAnchor) 토큰 AND + **원 질의
  변별 토큰** (3어절 이하=원문 토큰, 긴 자연어=compact-query-planner 핵심 키워드).
  폴백이 검색어를 일반어로 완화해 잡은 무관 hit까지 차단하기 위함.
  기준을 만들 수 없으면 게이트 미적용(기존 동작). 검증 경로
  (validatePrecedentSearchResult의 1건 조회)는 원본 본문이 필요하므로 게이트 제외
- **upstream PR 가능 여부**: 가능 (동작이 보수적·opt-in이라 부담 낮음. Codex 검토 후 재판단)
- **검증 방법**: E2E — legal_research(full_research, tax, "판매후리스 거래에서 세금계산서
  발급 시 공급자와 공급받는 자는 누구인가") → "관련성 미확인 2건 전문 생략" +
  출력 7,693→4,725자. 대조군 search_decisions(precedent, includeText,
  "부당행위계산부인") → 관련 전문 정상 첨부(오차단 없음). vitest 199 통과

### 3. 국세청 예규 목록에 문서번호 표기 (2026-08-14)
- **무엇을**: `search_decisions(domain="nts")`(관세청 customs 포함) 목록에
  문서번호(안건번호, 예: 재부가46015-182) 표기
- **왜**: 응답 XML에 `<안건번호>`가 오는데 파서가 버리고 있었음. 예규 인용은
  문서번호+일자가 표준인데 목록에서 특정 불가 — 본문을 열어야만 확인 가능했음
  (판례=사건번호, 심판=청구번호는 이미 표기 — nts만 누락)
- **건드린 파일**: `src/tools/customs-interpretations.ts` (파서 1필드 + 출력 조건부 1줄)
  + `src/tools/customs-interpretations.test.ts` (신규)
- **upstream PR 가능 여부**: 가능 (순수 버그 수정 성격)
- **검증 방법**: search_decisions(nts, "판매후리스") 목록 5건 전부 문서번호 표기 확인
  (재부가46015-182 · 법인세과-1 · 부가가치세과-1432 · 기준-2016-법령해석부가-0166 ·
  부가22601-1072). 안건번호 없는 항목은 줄 생략. vitest 201 통과

### 4. verify_citations 행정규칙 인용 검증 (2026-08-14)
- **무엇을**: 고시·훈령·예규·통칙·기준·지침 접미사 인용을 추출해 행정규칙
  API(target=admrul)로 명칭 실존 검증. `…규정`·`…규칙`이 법령 DB에 없을 때도
  admrul 폴백. 미발견 시 확실 접미사(고시·훈령·예규·통칙)=✗, 모호 접미사
  (기준·지침)=⚠ (일반 명사 오탐 방지). 폐지 연혁은 ⌛ (v4.10.0
  detectAbolishedAdminRule 재사용)
- **왜**: 접미사 화이트리스트가 법령 7종뿐이라 「식품등의 표시기준」 제N조 같은
  행정규칙 인용은 추출 실패로 **검증을 조용히 건너뜀** — 인용 검증을 게이트로
  쓰려면 선결 과제 (삼일 분석 §6 지적)
- **한계 (정직 표기)**: 행정규칙은 조문 단위 조회 API가 없어 **명칭 실존만** 확인
  (결과 문구에 명시). 기본통칙·집행기준의 하이픈 번호 체계(94-0-13)는 "제N조"
  패턴이 아니라 이번 범위 밖
- **건드린 파일**: `src/tools/admin-rule-citation.ts` (신규) + `.test.ts` (신규, 9케이스)
  + `src/tools/verify-citations.ts` (접미사 2곳 + 분기 2곳)
- **upstream PR 가능 여부**: 가능 (v4.9.0 인용 검증 강화 흐름과 부합)
- **검증 방법**: E2E — "「식품등의 표시기준」 제4조 + 법인세법 제19조 + 가짜 고시"
  혼합 텍스트 → ✓ 행정규칙 실존(고시·식약처·발령일) / ✓ 법령 기존 경로 무손상 /
  ✗ 가짜 고시 HALLUCINATION_DETECTED. vitest 210 통과

### 5. search_decisions 축약 재검색 사다리 (2026-08-14)
- **무엇을**: 예규(nts)·해석례(interpretation)·조세심판(tax_tribunal) 검색이
  [NOT_FOUND]면 검색어를 앞 2어절 → 첫 어절로 줄여 자동 재시도. 성공 시
  어떤 축약으로 찾았는지 + 선별 경고를 결과 머리에 명시
- **왜**: 법제처 API는 공백 키워드를 AND 처리 — 자연어형 검색어는 0건이 되기 쉽다.
  판례는 자동 폴백이 있는데 이 3개 도메인은 재시도 제안 문구만 주고 LLM에 떠넘겼음.
  실측: nts "판매후리스 세금계산서 공급자" 0건 / "판매후리스" 14건
- **건드린 파일**: `src/tools/decision-search-fallback.ts` (신규) + `.test.ts` (신규, 9케이스)
  + `src/tools/unified-decisions.ts` (import 1줄 + 디스패치 3줄 래핑)
- **범위**: search_decisions 디스패치 경로만. NOT_FOUND 외 오류(타임아웃 등)는
  재시도하지 않고, 재시도 중 예외는 사다리 중단 후 원 결과 반환 (오류 은폐 금지)
- **upstream PR 가능 여부**: 가능 (noResultHint의 자체 재시도 제안을 실행으로 옮긴 것)
- **검증 방법**: E2E — search_decisions(nts, "판매후리스 세금계산서 공급자") →
  축약 노트 + "판매후리스 세금계산서" 6건 (정답 재부가46015-182가 1위).
  성공 케이스는 노트 없이 기존과 동일. vitest 219 통과

### 검토 반영 (2026-08-14, Opus 적대적 검토 — 판정 "수정 후 배포" → 수정 완료)
- **차단 1 수정**: 행정규칙 캡처("판단 기준" 등 산문 어구 포함)가 '같은 법' 조응의
  antecedent를 덮어써 정상 인용("법인세법 시행령")을 오판정하던 회귀 —
  `parseCitations`에서 행정규칙 이름은 선행사 갱신 제외 (verify-citations.ts)
- **차단 2 수정**: 짧은 구어체 질의("식대 비과세 되나요")의 의문 어미가 AND 조건이 되어
  게이트가 정답 판례까지 전량 차단 — 의문·구어체 불용어 필터 추가
  (precedent-relevance-gate.ts STOP_TOKENS/STOP_ENDINGS, 제외 후 토큰 없으면 게이트 미적용)
- **권고 3 수정**: document_review 다중 힌트 병합 경로에서 원 질의 대조 제외
  (chains.ts — hit별 sourceQuery 대조만 적용)
- **권고 4 수정**: 사건번호 지정 조회(검색어 없는 검색)는 게이트 미적용
- **권고 7 수정**: 행정규칙 검색 display=100 + 스캔 상한 100 (api-client.searchAdminRule에
  display 파라미터 추가 — 가나다순 밀림으로 실존 고시가 ✗ 오판되는 것 방지)
- **추가**: customs 도메인도 축약 사다리 래핑 (nts와 같은 구현 — 동작 일관성)
- **문서화 수용 (코드 무변경)**: ⑤ 게이트는 full=false 축약 본문(앞 800+뒤 400자) 대조 —
  변별 용어가 이유 중간에만 있으면 관련 판례도 제목만 남을 수 있음(안전한 방향의 손실).
  ⑥ 긴 질의의 planner 키워드는 변별 토큰이 빠지거나 일반어가 붙는 편차 있음.
  ⑧ `…규정` admrul 폴백은 법령 검색이 완전 0건일 때만 발동 (부분매칭 ⚠가 먼저 잡으면 미발동)
- 회귀 테스트 5건 추가, vitest 224 통과. E2E 3종(게이트·행정규칙·사다리) 재실행 무회귀 확인

### 검토 반영 (2026-08-19, Codex 교차검토 — 판정 "수정 후 배포" → 소스 실측으로 3건 전부 진성 확인, 수정 완료)
- 검토 입력은 diff 텍스트만(Codex 셸 차단 환경) — 차단 3건을 소스 실측으로 재검증한 뒤 수정
- **차단 1 수정**: 문장부호가 붙은 구어체 토큰("되나요?")이 STOP_ENDINGS `$` 앵커에
  미매칭 → AND 조건 잔류 → 정상 판례 오차단. `isStopToken`이 문자·숫자 외 문자를 벗긴
  bare 토큰으로 비교하도록 수정 (precedent-relevance-gate.ts)
- **차단 2 수정**: 축약 사다리가 NOT_FOUND 아닌 오류 응답(429 등)에도 `continue`로
  다음 단계 재시도 — 설계("NOT_FOUND만 재시도")와 불일치, 쿼터 소진·오류 은폐.
  NOT_FOUND만 계속, 그 외 오류는 throw 경로와 동일하게 사다리 중단
  (decision-search-fallback.ts)
- **차단 3 수정**: `searchAdminRule`은 `searchLaw`와 달리 HTML/빈 응답 검사가 없어
  200 상태의 장애 페이지가 "admrul 0건" 파싱 → ✗ NOT_FOUND(환각 의심)로 오보.
  `findAdminRule`에서 빈 응답·HTML·documentElement 부재를 throw로 판별해
  기존 catch의 ⚠(판정 불가) 경로에 태움 (admin-rule-citation.ts)
- **권고 1 수정**: validationTermGroups 우선 경로에도 구어체 불용어 필터 적용
  (제외로 그룹이 비면 그룹째 탈락 — 게이트 완화 방향이라 오차단 없음)
- **권고 2 문서화 수용 (코드 무변경)**: 외부 XML 크기 제한은 upstream 패턴과 동일
  (fetchWithRetry 30초 타임아웃, 응답 크기 제한은 upstream 전반에 부재 — 별도 도입 안 함).
  타입 검사는 차단 3 수정의 HTML/빈 응답 판별로 해소
- **참고 (조치 없음)**: detectAbolishedAdminRule 재사용은 충돌 없음 (Codex도 동일 판단)
- 회귀 테스트 7건 추가, vitest 231 통과

### 검토 반영 2차 (2026-08-19, Codex 재검토 — 수정분 재검토에서 차단 2건 추가 발견 → 수정 완료)
- **차단 1 수정**: 사다리 중단 시 오류 응답을 버리고 원 NOT_FOUND만 반환 → 429·타임아웃이
  "0건"으로 은폐. `withLadderAbortNote`로 중단 사유(오류 첫 줄)를 원 결과에 병기 —
  오류 응답 경로·throw 경로 동일 적용 (decision-search-fallback.ts)
- **차단 2 수정**: HTML 판별이 대소문자 구분(`<HTML>` 통과) + 루트 미검증(`<error>` 오류
  XML이 0건으로 읽힘). 대소문자 무시 정규식 + 루트 `AdmRulSearch` 검증(실호출로 루트명
  확인) 추가, 불일치 시 throw → ⚠ (admin-rule-citation.ts)
- **권고 2 수정**: 는지·한지·인지는 단독 실질 검색어일 수 있어(예: "인지" 청구) 접두부
  있을 때만 어미 취급 (STOP_AMBIGUOUS_ENDINGS 분리 — 게이트 정밀도 보전)
- **권고 1 문서화 수용 (코드 무변경)**: isNotFound가 content 항목의 `[NOT_FOUND]` 문자열
  포함으로 판별 — LooseToolResponse에 구조적 오류 코드가 없어 문자열 판별이 한계.
  핸들러들의 NOT_FOUND 렌더링(noResultHint)과 오류 렌더링([ERROR])이 분리돼 있어
  실제 혼입 사례는 없음
- 회귀 테스트 3건 추가·2건 강화, vitest 234 통과. 게이트 실호출 실증:
  "퇴직금 중간정산 되나요?" → 판례 전문 첨부(수정 전이면 전량 차단),
  "식대 비과세 되나요?" → 무관 판례(1세대1주택)만 정당 생략 + 직접조회 안내

### upstream 동기화 (2026-09-02, v4.10.0 → v4.12.2 — 법제처 API 변경 장애 복구)
- **계기**: 법제처가 2026-08-27부터 `lawService.do?target=eflaw` 단건 조회에 `efYd`를
  요구하도록 바뀌어, MST 단독 `get_law_text`가 HTML 안내 페이지를 받고 통째로 실패.
  `verify_citations`는 이 경로만 타므로 실존 인용 전건이 ⚠로 나옴.
  4.10.0 설치본 실호출로 재현: 소득세법 §12·법인세법 §19 → ⚠ 2/2, mst 단독 → EXTERNAL_API_ERROR
- **동기화**: `main` ff-merge `71e9f3d` → `1c55f94`(v4.12.2, 커밋 약 90건, 152파일).
  `n2` rebase 10커밋 재적용. 충돌 2곳(둘 다 `src/tools/verify-citations.ts`):
  ① import 양쪽 추가 → 둘 다 유지 ② upstream이 `extractLawName`을
  `lawNameFromCitationContext`(export)로 개명 → upstream 이름 + 패치 #4의
  `!isAdminRuleName` 선행사 가드 유지. 나머지 8커밋은 자동 적용
- **의존성**: `pdfjs-dist` `^5.5.207` → `4.10.38` 고정(upstream 변경). 배포 시 node_modules 갱신 필요
- **검증**: tsc 빌드 통과, vitest 783/783(upstream 722 + N2 61), 신빌드 실호출 —
  verify_citations ✓ 2/2 복구, get_law_text mst+jo="제12조" 5,210자·목 45개,
  nts 목록 문서번호 표기(패치 #3) 회귀 정상
- **주의(upstream 설계)**: MST 단독 폴백(`target=law`)은 분리시행 공포본의 특정 슬라이스를
  돌려준다 — 소득세법 MST 280405는 시행일 20260101판(현행은 20260701). `efYd` 동반이나
  `lawId` 조회는 20260701판. 현행 정밀 인용이 필요하면 `lawId` 또는 `efYd` 동반 권장
- **동반 수신 (upstream 4.11.0·4.12.x)**: 판례 인용 검증 축(verify_citations 법령+판례 2축),
  체인 데드라인·부분 결과, 별표 페이지네이션, 분리시행 처리(applicable_law·time_travel),
  시행 예정 개정 경고, 부존재 오단정 하드닝, 날짜 표기 `2024.01.05` 통일(사용자 가시 변경)

### 검토 반영 (2026-09-02, Codex 교차검토 — 1차 "수정 후 배포" → 차단 1 수정 완료)
- 검토 입력: `docs\codex-review-prompt-20260902-law-4122-sync.md`(번들) — range-diff·해소 후 전문·upstream
  api-client diff·N2 전체 diff 첨부(98KB). 참고1: **충돌 해소 2곳 의미 보존 확인**
- **차단 1 수정 (커밋 b19d6df)**: verify-citations.ts 법령 미매칭 후 admrul 폴백 호출부의 `catch {}`가
  429·HTML·빈 응답 throw를 삼키고 ✗ NOT_FOUND(환각 의심)로 확정 → `⚠ … 행정규칙 확인 실패(판정 불가): <사유>`
  반환. 8/19 차단 3(findAdminRule의 throw)이 verifyAdminRuleCitation 경로만 ⚠로 받고 이 폴백 경로는
  누락됐던 것. 회귀 테스트 2건(장애 → ⚠·NOT_FOUND 부재 / 정상 0건 → ✗ 유지). vitest 785 통과
- **권고 1 문서화 수용 (코드 무변경)**: nts-body.ts의 `response.text()` 직접 사용 — stdio 단일 사용자,
  taxlaw 응답 수 KB, fetchWithRetry 30초 상한, 취소 신호 발생 경로 없음. 백로그: `readResponseText` 전환
- **권고 2 문서화 수용 + 실측**: 사다리의 `[NOT_FOUND]` 문자열 판별 — v4.12.2 실호출에서 nts 미스 렌더링
  동일 확인, 사다리 E2E(3어절 0건 → 2어절 6건, 축약 표기) 정상. 8/19 권고 1과 같은 한계(구조화된 오류 코드 부재)
- **확인 불가 2건 실측 해소**: pdfjs-dist 4.10.38 — 동봉 Node v22.22.2로 ESM 로드 성공, kordoc 4.7.2 peer `^4.10.38`
  일치, 별표4 표 파싱 성공 / 사다리 실동작 — 위 E2E
- **2차 검토 판정 "배포 가능"** (`docs\codex-review-prompt-20260902-law-4122-sync-r2.md`, 수정 diff + 실측 로그 첨부):
  차단 1 해소 확인, 권고 2건 문서화 수용 타당. 참고 1(오류 메시지를 응답에 그대로 포함 — 길이 제한 권장)은
  백로그. 확인 불가 2건은 소스로 해소: ⚠ 집계는 줄머리 기호 카운트(verify-citations.ts `startsWith("⚠")`)라 일관,
  남은 `catch {}` 4곳은 전부 무해(JO 코드 변환 실패 skip·범위 힌트·URL 파싱·게이트 키워드 후보 — 검증 결과 삼킴 아님)
- **공유폴더 배포 (2026-09-02 12:22)**: law 4.10.0+N2 → **4.12.2+N2** (n2 = b19d6df). build 276 + node_modules 5,443
  (pdfjs-dist 4.10.38) + 메타·문서. 롤백: `archive\pre-law4122-20260902-122223\` (build·node_modules·메타 전부 —
  역순 스왑으로 완결). 증적: 번들 `docs\deploy-evidence-20260902-law-4122.md`

### 6. 별표 오선택·부존재 단정 방지 + 본문 한도 기본값 상향 (2026-09-23)
- **무엇을**:
  - N1 `findMatchingAnnex` 유일 항목 폴백을 **번호 없는 별표에만** 허용. 번호가 확인되는(별표번호 6자리 코드 본번≥1,
    또는 제목의 `[별표 N]`·`별지 제N호`) 유일 별표 1을 "별표 2"·"000102" 요청에 돌려주던 오선택 차단 → 사용 가능 번호 안내
  - N2 `extractAnnexContent`에서 법령(lawType=law)이 색인 미스이고 **현행 본문 대조를 끝내지 못했으면**
    (`현행 본문 조회 실패` 또는 `법령일련번호 미확정`) `[NOT_FOUND]`("해당 데이터 없음" 명시 지시) 대신 `[확인 불가]` 반환.
    대조까지 끝났는데 없으면 종전대로 NOT_FOUND
  - L2 `readExecutionLimits()` 본문 한도 기본값 2MiB/8MiB → **8MiB/32MiB** (`N2_BODY_LIMIT_DEFAULTS`).
    `DEFAULT_EXECUTION_LIMITS`(upstream 값)는 upstream 테스트 기준이라 그대로 둠. env가 있으면 env 우선
- **왜**: 번들 종합 검토 적대적 검토(Astra, 2026-09-23 R7·R9 재현). 소득세법 시행령 현행 본문이 약 3MB(9/2 실측 3,080,999B)라
  2MiB에서 정본 대조가 실패 → get_annexes "신설 별표 병합 확인 불가"가 팀원 전원에게 지속. 팀원 Desktop config는
  갱신 때 수정하지 않으므로 env 대신 기본값으로 상향
- **건드린 파일**: `src/tools/annex-select.ts`(폴백 조건 + `hasIdentifiableAnnexNumber` 신설), `src/tools/annex.ts`
  (`canonicalChecked` + 확인 불가 분기), `src/lib/execution-limits.ts`(`N2_BODY_LIMIT_DEFAULTS` + readExecutionLimits 2줄),
  `src/tools/annex-n2-patch.test.ts`(신규 12건 — upstream 테스트와 분리)
- **upstream PR 가능 여부**: N1·N2 가능(상류 결함). L2는 상류 운영(원격 호스트) 한도 정책과 얽혀 N2 한정
- **검증 방법**: vitest 전체 797 통과(기존 785 + 신규 12). 알려진 한계: fetch-with-retry는 헤더 수신 후 타이머를 해제해
  본문이 느리게 흐르면 한도와 무관하게 오래 걸릴 수 있다(상류 구조, 이번 미변경 — Astra 지적 기록)

### 7. 최종 검토 보완 (2026-09-23, 커밋 ad79de9 — 같은 날 12:31 공유폴더 3차 재게시로 빌드·게시 완료)
- 별표 번호 판정은 제목 앞의 번호 표기만 인정하고 제목 안 참조·조문 번호를 제외한다.
- 정본 조회의 잘못된 JSON·법령 구조 누락·번호/파일 링크 누락을 조회 실패로 처리하여 `[NOT_FOUND]` 단정 방지.
- `response-body.ts`의 전체 본문 및 미리보기 읽기에 각각 30초 전체 제한을 추가한다. 헤더 뒤 정지한 스트림도 취소하고 타이머 정리.
  기존 요청 취소와 바이트 예산은 유지. 정상 대형 본문도 30초를 넘으면 취소되므로 실제 대형 응답 동작은 재게시 담당자가 별도 확인한다.
- 변경: `src/tools/annex-select.ts`, `src/lib/annex-canonical.ts`, `src/lib/response-body.ts`, 관련 시험 2파일.
- 로컬 검증: vitest 803개 통과, `tsc --noEmit` 통과. 외부 실호출 없음.
- 공유본 `9aa8c39`의 패치 6과 구분한다. 이 턴은 src·docs 수정만 허용되어 build를 덮어쓰지 않았다.
  재게시 담당자가 빌드·소스/빌드 일치·기동을 확인해야 한다. 번들 최종 보고서 참조.

### upstream 동기화 (2026-09-28, v4.12.2 → v4.14.2) + 패치 8
- **동기화**: `n2`를 upstream/main(efbf82c)에 rebase(작업 브랜치 `n2-sync-4142`, 원본 보존 `n2-backup-20260928`).
  충돌 4곳 해결:
  - 패치 2 `chains.ts`·`precedent-evidence.ts`: 상류의 판례 상세 메모(`detailMemo`)와 `relevanceGate`를 둘 다 유지.
    메모가 다른 검색의 항목을 재사용할 수 있어 관련성 판정은 **이번 호출의 hit**(`hits[i]`)로 한다(Astra M7 지적 대응)
  - 패치 4 `verify-citations.ts`: 상류가 법령 해소를 `memo.resolveLaw`(no_candidates/error/repealed/not_found/loose_only)로
    분리 → 행정규칙 접미사 분기는 해소 **전**(불필요한 법령 검색 방지), admrul 폴백은 `not_found` 분기, 폴백 장애는
    ⚠(판정 불가) 유지(2026-09-02 Codex 차단 1)
  - 패치 6 `annex.ts`: 상류 `loadUnits`(정본 조회 메모) 사용 + `canonicalChecked = true` 유지
- **패치 8 (신규)**:
  - `law-text.ts` NOT_FOUND 재조회 안내가 입력 식별자 종류를 유지(lawId 입력이면 lawId, MST면 "현행 보장 아님" 명시).
    상류 4.14.2는 lawId만 준 호출에도 `get_law_text(mst="<lawId>")`로 안내했다. 시험 `law-text.n2-retry-hint.test.ts`
  - `nts-body.ts` 본문을 `readResponseText`로 읽어 공통 바이트 한도·30초 읽기 제한·취소 적용(종전 `response.text()` 무제한).
    `nts-body.test.ts` 모의 응답을 실제 `Response`로 교체
- **상류가 대체하지 않는 것(유지 확인)**: 패치 1~6 전부. 상류 본문 기본 한도는 여전히 2/8MiB, 상류 45초는 fetch 재시도
  예산이라 N2 30초 본문 읽기 제한을 대체하지 않는다
- **검증**: vitest 1,072 통과(116파일), `tsc --noEmit` 통과, `npm run build` 성공. lockfile은 upstream 그대로(설치 후 드리프트 복원)

### 9. 동기화 최종 검토(Astra) 보완 (2026-09-29)
- **무엇을**:
  - B3 `admin-rule.ts`: 신구대조 0건 시 제·개정이유 폴백(상류 신규)의 조회 장애(429·시간 초과 등)를 "API 미제공"과 구분 —
    `[ERROR] … 확인에 실패했습니다`(isError)로 반환. 예산 소진·취소는 `rethrowIfFatal`로 다시 던짐
  - R5 `admin-rule-views.ts`: 조문 체계 없는 행정규칙에 keyword를 주면 줄 단위 검색(앞뒤 1줄, 상위 max_results곳).
    종전에는 keyword 요청에도 "keyword 또는 page를 사용하세요"를 돌려줬다
  - R7 `law-text.ts`: efYd 입력 설명·특정 시행일 경고도 "현행은 efYd 없이 **lawId**로 재조회(MST 단독은 현행 보장 아님)"로 통일(패치 8 연장)
- **왜**: `docs/reviews/execution-review-20260928-astra.md`(번들 저장소) 차단 B3, 권고 R5·R7
- **건드린 파일**: `src/tools/admin-rule.ts`, `src/lib/admin-rule-views.ts`, `src/tools/law-text.ts` + 시험 `admin-rule.test.ts`·`admin-rule-articles.test.ts`
- **upstream PR 가능 여부**: 가능(B3·R5는 상류 4.14 신규 경로의 결함)
- **검증 방법**: vitest 1,075 통과(116파일, +3), `tsc` 빌드 성공

### upstream 동기화 (2026-10-20, v4.14.2 → v4.15.9) — 패치 재적용 방식 변경 + 상류가 대체한 패치 정리
- **방식**: 커밋 17개를 하나씩 rebase하면 같은 파일 충돌이 반복돼(상류 58커밋·214파일, N2 파일 17개 겹침) N2 전체 diff를
  상류 위에 3-way 병합 1회로 재적용(`git merge --squash`). 종전 커밋 이력은 `n2-backup-20261020`(= 41b7fa2)에 보존.
  작업 브랜치 `n2-sync-4159`. 충돌 13파일 24곳
- **상류가 대체해 걷어낸 것**(N2 표면 축소):
  - 패치 7 본문 읽기 30초 제한 + `response-body.n2-timeout.test.ts` — 상류가 fetch 전체 데드라인(45초)을 본문 읽기까지
    잇고(`response-body-context.ts`) 청크 무응답 20초를 둔다
  - 패치 6 L2 본문 한도 기본값 8/32MiB — 상류 4.15.0이 기본값을 8/24MiB로 올림(`N2_BODY_LIMIT_DEFAULTS` 삭제)
  - 패치 3 안건번호 표기 — 상류 4.15.4가 같은 수정(표기는 상류 "안건번호:", 우리 시험은 그 표기로 유지)
  - 패치 9 B3(제·개정이유 조회 장애 구분)·R5(조문 체계 없는 본문 keyword) — 상류가 같은 결함을 고침(R5는 절 단위 검색)
- **유지·재적용**: 패치 1(nts 본문), 2(관련성 게이트 — 상류 `raceDeadline` 경로에도 `gateSafeCombined`·`relevanceGate`),
  4(행정규칙 인용 검증, `display` 인자는 상류 숫자형으로), 5(축약 사다리, 상류 신규 `moel`은 미적용), 6 N1·N2,
  7(정본 응답 구조 검증 — 상류 별표단위 캐시는 검증 통과분만), 8·9 R7(lawId 우선 재조회·MST 현행 보장 아님 안내 —
  상류 4.15 efYd 기준일 보정 문구 위에)
- **별표 폴백 판정**: 상류 4.15 판정(코드 비어 있음 + 제목 어디에도 별표 번호 없음)과 N2 `hasIdentifiableAnnexNumber`를 AND로 묶음.
  단 본번 0 코드(`000000`)는 번호 없음으로 본다 — 상류 판정만이면 여권법 시행령 단일 별표가 막혔다(실호출 회귀, 시험 추가)
- **기타**: 게이트 안내를 노출 도구 경로 `get_decision_text(domain="precedent", …)`로(상류 `tool-hints.gate` 시험),
  `chains.deadline.test` 판례 픽스처를 관련 판례답게(게이트가 무관 본문을 막는 것이 N2 의도), 행정규칙 폴백 오류 사유 200자 제한
- **검증**: `tsc --noEmit`, vitest 174파일 1,453 통과, 실호출 12건 게시본(4.14.2+N2)과 비교(`_작업\law-sync-4159\`, 번들 저장소) —
  회귀 1건(별표 000000) 수정 후 전부 동등 이상. 개선: efYd 기준일 보정(종전 NOT_FOUND), `jo="부칙"` 부칙 원문(종전 오류)
- **Fable r1(수정 후 배포) 반영**: 행정규칙 폴백·검색 catch 2곳에 `throwIfRequestCancelled()`(상류 verify-citations 규약 — 취소만 다시
  던지고 예산 소진·장애는 항목별 ⚠), 사유 200자 제한. 게이트 실호출 증적 보강(관련 판례 전문 첨부·무관 판례 생략 모두 게시본과 동일).
  보고서 `docs\reviews\law-4159-sync-fable-review-r1.md`(번들 저장소)

### upstream 동기화 (2026-10-29, v4.15.9 → v4.15.14) — 의존성 보안(zod GHSA-mrhx-c7xc-m3w5) + 패치 1 은퇴
- **계기**: zod <4.6.6 High(크기 제한 컬렉션 검증 중 메모리 고갈). 게시본은 zod 4.6.2 + kordoc 4.18.2 안 중첩 zod 3.25.76.
  상류 4.15.14(32c294e)가 kordoc 4.24.8(zod 4)·zod 4.6.7로 올림 → 상류 8커밋을 `git merge --squash`, 작업 브랜치 `n2-sync-41514`
- **상류가 대체해 걷어낸 것**: 패치 1(nts 본문) — 상류 4.15.10(4ccedb0)이 `getNtsInterpretationText`로 같은 기능을 구현.
  N2판은 `extractTaxlawEditorBody(...) || ntstDcmCntn`이라 편집기 본문(사실관계·질의)이 있으면 회신(`ntstDcmCntn`)이 빠졌다
  (상류 실측 10-24: 해석례는 둘로 나뉘어 옴). `nts-body.ts`·`nts-body.test.ts` 삭제, GET_HANDLERS.nts는 상류 핸들러로.
  출력 표기 변화: 회신일자 → 상류 표기, 목록에 본문조회ID 줄
- **충돌 1곳**: `law-text.ts` efYd 설명 — 상류 4.15.12 gate 시험(노출 도구 설명이 다른 도구 이름을 부르지 않음)에 맞춰
  R7 문구에서 도구명("search_law 가 안내한")을 빼고 "lawId 로 조회·MST 단독은 현행이 아닐 수 있음"만 유지
- **유지**: 패치 2·4·5·6·7·8, 9 R7(문구 변경)
- **검증**: `tsc --noEmit`, vitest 174파일 1,449 통과, `verify:annex-runtime`(optional 없이), `npm audit --omit=dev` High 0
  (Moderate 1: `@hono/node-server` 2.1.1 — `src/index.ts`→`server/http-server.ts`→SDK `streamableHttp.js` 정적 import라 stdio에서도
  모듈은 로드되나 HTTP 리스너를 열지 않아 공격 경로 없음, 상류 lockfile 유지), `npm ls zod` 4.6.7 단일.
  패치 1 은퇴로 일련번호 입력 시 안내가 `[ID_MISMATCH]` → 상류 `[NOT_SUPPORTED]`(링크·18자리 ntstDcmId 안내)로 바뀜.
  kordoc 4.24.8의 한글 COM(PowerShell) 폴백은 `filePath`가 있을 때만 — 우리는 buffer만 넘겨 도달 불가
  tools/list 게시본 대비 10개·입력 스키마 동일(설명·title·instructions만 상류 변경)
- **검토**: 계획 Fable r1 `docs\reviews\zod-vuln-plan-fable-review-r1.md`(번들 저장소)

### upstream 동기화 (2026-11-09, v4.15.14 → v4.15.23) — 재정경제부 해석(`ministry`) 도입
- **계기**: 실무 질문에서 재정경제부 해석(재산세제과-932)을 찾지 못함. 상류 4.15.22가 `mois`·`ministry` 추가
- **방식**: `git merge --squash n2`, 작업 브랜치 `n2-sync-20261109`
- **충돌 해소**: 버전·문서·`customs-interpretations.ts`·`unified-decisions.ts`는 상류 판. `law-text.ts` efYd 설명은 패치 8 문구 유지.
  `verify-citations.test.ts`는 양쪽 시험 유지
- **유지**: 패치 2·4·5·6·7·8, 9 R7. `mois`·`ministry`에는 검색어 축약 사다리(패치 5)를 적용하지 않음
- **상류 시험 수정**: `amendment-table.test.ts`가 `HOME`만 바꿔 Windows에서 실패하고 실제 사용자 폴더에 파일을 남김 → `USERPROFILE`도 지정

### 10. 0건이면 검색어 축약 전에 검색 범위 전환 (2026-11-09)
- **무엇을**: `nts`·`ministry` 검색이 0건이면 같은 검색어로 안건명 ↔ 요지·회신을 바꿔 재검색. 결과 머리에 변경 사실 표시.
  `options` 설명에 `nts`의 `search` 추가
- **왜**: 검색어를 먼저 줄이면 옛 해석 1건만 남아 최신 해석을 놓침. 실측: `이익별로 구분 합산 1억원` → 축약 `이익별로 구분` → 서면-2018-상속증여-2262 1건만
- **건드린 파일**: `src/tools/decision-search-fallback.ts`(`withSearchScopeRetry` 추가), `.test.ts`, `src/tools/unified-decisions.ts`(디스패치·설명)
- **upstream PR 가능 여부**: 가능(사다리는 N2 전용이라 `ministry` 쪽 재검색만 분리 제안 가능)
- **검증 방법**: 단위 시험 4건, 재현율 시험 `eval\law\qa-tax-recall-v1.json`

### 11. 대비표 HWPX 파일 저장 비활성 (2026-11-09)
- **무엇을**: `src/index.ts`에서 `enableAmendmentFileOutput()` 호출 제거. 대비표는 채팅으로 반환하고 `outputPath`는 미지원 안내만 남김. 도구 설명의 저장 안내도 제거
- **왜**: 상류 기능의 `outputPath`에 경로 제한이 없어 사용자 확인 없이 임의 위치의 `.hwpx`를 덮어쓸 수 있음. 번들 보안 제약(범용 파일 도구 금지)
- **건드린 파일**: `src/index.ts`, `src/tools/amendment-table.ts`(`.test.ts`), `src/tools/legal-analysis.ts`, `src/tool-registry.ts`
- **upstream PR 가능 여부**: 불가(상류는 의도한 기능)
- **검증 방법**: `build/index.js`에 호출 없음 확인, 단위 시험 통과

### 2026-11-12 검수 후속 (번들 `_작업\review-20261112\law.md`)
- **패치 7 결함 수정**: 구조 검증이 걸러내기 **전** 별표단위 개수와 파싱 결과(링크 없는 항목·`000000` 제외)를 비교해,
  그런 항목이 하나라도 있는 법령은 정본 대조가 늘 실패했다(여권법 시행령 실호출 4.15.9·4.15.14 모두 "정본 링크 확인 불가" —
  원인은 합성 입력으로 재현, 실응답 대조는 미실행). 이제 구조 결함(JSON 오류·`법령` 객체 없음·별표/별표단위 비객체·항목은 있는데
  링크 필드 자체가 전부 없음)만 조회 실패로 던지고, 개별 항목은 상류 파서 기준으로 걸러진다. 검증은 신규 `lib/annex-canonical-n2.ts`,
  상류 `annex-canonical.ts`는 `parseLawAnnexUnits`의 매핑을 `lawAnnexUnitsFromJson`으로 분리해 JSON을 한 번만 파싱
- **패치 2 결함 수정**: 3어절 이하 원 질의는 토큰을 그대로 AND 조건으로 써 "퇴직금을 중간정산하는 경우"가 관련 판례도 막았다.
  `stemGateToken`이 끝 조사·어미를 떼고(남는 말 2자 이상), 일반어(경우·관련·문제·사례·판례·대법원)는 필수어에서 뺀다.
  떼어 낸 형태는 원 토큰의 앞부분이라 대조가 엄격해지지 않는다. 무관 판례 차단 회귀 시험 3건 포함
- **시험 보강**: 패치 7 단위 시험, 패치 2 연결부(`fetchPrecedentEvidence`) 시험, 패치 11 감시 시험
  (`enableAmendmentFileOutput`을 정의·`cli.ts` 밖에서 쓰면 실패 — 상류가 호출 위치를 옮겨 squash 재적용이 조용히 저장을 다시 켜는 경우 대비)
- **은퇴 시험 정리**: 패치 3 `customs-interpretations.test.ts` 삭제(상류 `nts-interpretation.test.ts`가 대체), 패치 9 R5 시험 삭제
  (상류 시험 파일을 상류 그대로로), 패치 6 L2 블록은 "상류 회귀 고정" 1건으로 축소
- **패치 10 설계 확인(코드 무변경)**: nts 는 범위 전환 뒤 검색어 축약 사다리를 **원래 범위로만** 돈다. 1~2어절로 줄인 검색어로
  요지·회신(본문)까지 찾으면 무관 해석이 대량으로 섞여 선별 부담이 커지기 때문 — 의도된 동작. 0건일 때 최대 호출은 4회(원 검색·범위 전환·축약 2단계)
  → **같은 날 QA 실측으로 뒤집음(아래)**: 패치 10 의 동기 예시 `이익별로 구분 합산 1억원`(기본 범위=안건명)이 원 범위 축약만으로는 끝까지 0건이었다
  (`이익별로 구분`은 요지·회신에서만 1건). 이제 축약 단계마다 요청 범위 → 반대 범위 순으로 찾는다. 결과 머리에 어느 범위로 찾았는지 표시.
  0건일 때 최대 호출 6회(원 검색·범위 전환·축약 2단계 × 범위 2). 시험 3건(`decision-search-fallback.test.ts` "범위 전환 + 축약")
- **검증**: 동봉 Node 22.22.2로 vitest 전체, `tsc --noEmit`, `npm run build`

### 2026-11-12 적대적 검토 r1 반영 (번들 `_작업\review-20261112\adv-law-r1.md` B1·B2)
- **원인**: 위 패치 7 수정 뒤 `fetchLawAnnexUnits`가 걸러진 뒤 남은 항목만 돌려줘, 호출부가 걸러진 항목이 있었다는 사실을
  모른 채 "정본 대조 완료"(색인 링크를 경고 없이 사용)·"별표 없음"(NOT_FOUND)으로 처리했다
- **실응답 확인(법제처 4회, 2026-11-12)**: 여권법 시행령 — 색인 1건 `000000` flSeq=161427905, 현행 본문 별표단위 1건 `0000`
  flSeq=161544623(색인 링크가 정본과 다름). 소득세법 시행령 — 색인 11건·별표단위 11건, 번호 일치·전부 링크 있음
  (색인 flSeq 1697981xx ≠ 정본 1698134xx~). 별표단위 키 구성은 두 법령 모두 같은 12개(링크 키 항상 있음). 진단 스크립트·출력은 번들 `_작업\law-qa\`
- **수정**: `annex-canonical-n2.ts`가 걸러진 항목(번호·사유 zero_code/no_link/no_link_key)을 반환 배열에 붙인다(WeakMap — 상류 반환 타입 그대로,
  캐시된 배열에도 유지). 링크 키 없는 항목이 있으면 캐시하지 않는다. 호출부(`annex.ts` N2 블록 → `reviewCanonicalPick`):
  고른 색인 항목이 무번호이고 정본 무번호 단위가 1건이면 그 정본 링크를 쓰고, 고른 별표가 정본에 없거나 링크가 없으면 색인 링크 사용 경고,
  색인에 없는 번호가 정본에 링크 없이 있으면 `[확인 불가]`. 목록은 `listMergeIssue`로 병합 경고. 기준일 조회(`annex-history.ts`)는
  단일 무번호 별표를 되살리고 걸러진 항목만 있으면 확인 불가. 별표 요소가 `""`·`[]`·`{}`면 별표 없음
- **게이트 보완**: 한도·기한·시가 등으로 끝나는 토큰은 깎지 않음, 어미 목록에서 도·만 제외, 토큰이 전부 일반어면 일반어를 되살림,
  관한·대하여 등을 일반어에 추가
- **하지 않은 것**: `법령` 객체에 `기본정보`를 필수로 요구하는 강화 — 상류 시험 픽스처 다수가 `기본정보` 없이 써서 상류 시험을 고쳐야 하므로 보류
- **시험**: `annex-n2-canonical.test.ts` 13건(getAnnexes 수준, 내려받은 링크와 문구 — 수정 전 코드에서 10건 실패 확인), 단위 4건, 게이트 4건

### 2026-11-12 적대적 검토 r2 반영 (번들 `_작업\review-20261112\adv-law-r2.md` C1)
- **결함**: 무번호 짝짓기가 종류·제목 번호를 보지 않고, 링크 있는 무번호 단위만 셌다 → "무번호 별표(링크) + 무번호 서식(링크 빈 값)"에서
  서식 요청에 별표 파일을, "색인 코드 빈 값 + 제목 `[별표 3]`"에서 정본 무번호 단위 파일을 요청한 별표 이름으로 경고 없이 돌려줬다
- **수정**: 짝짓기는 ① 색인 코드가 빈 값·`000000` ② 색인 항목에 식별 가능한 번호 없음(`hasIdentifiableAnnexNumber` false) ③ 색인 `별표종류` = 정본 단위 `별표구분`
  ④ 정본 무번호 단위가 링크 유무·종류와 관계없이 1건 ⑤ 제목이 같은 별표(정규화 후 같거나 한쪽이 다른 쪽을 품음 — 검토자 재현 P3
  "구 별지 요율표" 대 "신 별지 수수료" 차단) — 모두 만족할 때만. 벗어나면 색인 링크 + 경고. `reviewCanonicalPick`은 색인 항목을 `{code, kind, numbered}`로 받는다
  (`annex.ts`가 `hasIdentifiableAnnexNumber`로 계산). 기준일 조회의 되살리기도 같은 "무번호 1건" 기준
- **시험**: 짝짓기 조건 7건(P2 별표+서식, 무번호 2건, P1 제목 번호, 종류 불일치, P3 제목 상이, 제목에 관련 조문 추가는 허용, 여권법형 정본 링크 유지)

### 다음 판 후보 (r2 3절, 막지 않음 — 미조치)
- 부칙별표·부칙서식(`knd` 3·4)이 본문 `별표단위`에 있는지 실응답 미확인 — 없으면 부칙별표 조회마다 "삭제됐거나 구본일 수 있습니다" 경고가 붙는다(오탐)
- 별표가 전부 삭제된(링크 빈 값) 버전의 기준일 조회는 "없습니다" 대신 `[확인 불가]`(안전한 쪽)
- 정본 무번호 단위가 2건 이상이면 짝짓지 않고 경고만 — 종류로 구분해 짝지으면 경고가 준다
- 축약 재검색 결과에 관련성 선별 없음: 본문 범위 1어절 적중은 원 질의와 대조 없이 목록으로 나간다 — 원 질의 토큰이 안건명·요지에 없으면 표시를 달리하는 보완
- 게이트: `어린이→어린`처럼 한 글자 `이·가·로·한` 어미가 명사 끝을 깎는 경우가 남음(보호 꼬리말은 목록 방식)
- `{"법령":{}}` 통과(기본정보 필수화는 상류 시험 픽스처 수정이 필요해 보류)

### 12. MST 단독 조회의 공포본(개정 전 원문) 반환 차단 + 현행 조회 판 안내 (2026-11-13) — ★상류 보고 후보
- **무엇을**:
  - `api-client.getLawText` MST 단독(efYd 없음)이 target=law 로 받은 응답이 공포본(`기본정보.공포법령여부=Y`)이고 시행일이 오늘 이전이면,
    같은 MST·시행일의 시행 판(eflaw MST+efYd)으로 다시 받는다. MST 별 시행일을 하루 기억해 다음부터 시행 판으로 바로 간다(추가 호출은 MST 당 첫 1회).
    시행 판이 없다는 응답이면 공포본, 그 밖의 장애는 올린다(`lib/law-text-slice-n2.ts`)
  - `get_law_text` 시행일 지정 없는 조회는 계보로 ① 머리글 공포일 뒤에 공포됐지만 먼저 시행돼 함께 반영된 개정 ② 오늘 시행 중인 판이 아니면 그 사실
    ③ 공포됐지만 시행 전인 개정을 머리글 아래에 적는다(`lib/law-currency-n2.ts`, 계보는 기존 `lineage:` 캐시 1시간)
- **왜**: 실무 QA(2026-11-13)에서 search_law 가 [현행]으로 안내한 상법 MST 273629 로 조회하면 개정 전 제342조가 나오고 2026.3.6 시행 제341조의4는 NOT_FOUND.
  실측: target=law MST 273629 = 공포본(공포 2025.9.9 제21044호 원문, 공포법령여부 Y) / eflaw MST 273629 efYd=20260910 = 시행 판(공포법령여부 N, 2026.3.6 공포·시행
  제21448호 반영 — lawId 조회와 같은 판). 머리글은 두 경우 모두 기본정보의 "공포 20250909 / 시행 20260910"이라 모델이 구별할 수 없었다.
  원인은 상류 4.12 이후 MST 단독을 target=law 로 보내는 설계("MST 는 버전 고유값이라 target=law 가 그 버전 전문") — 나중에 공포돼 먼저 시행된 개정이 있으면 틀린다.
  같은 구조(현행 판보다 나중 공포·먼저 시행된 개정)가 소득세법(285523, 2026.4.21)·근로기준법(290781, 2026.8.4 공포 10.2 시행)·조세특례제한법(3건)에도 있다(계보 대조, 법인세법은 없음)
- **영향 범위**: MST 단독을 쓰는 모든 경로(get_law_text, verify_citations 법령 조문 검증, batch·penalty 등). verify_citations 는 법령당 첫 조회에 1회 추가 호출
- **건드린 파일**: `src/lib/law-text-slice-n2.ts`·`src/lib/law-currency-n2.ts`(신규) + `.test.ts`(신규 8건), ★`src/lib/api-client.ts`(import 1줄 + 앞뒤 2곳), ★`src/tools/law-text.ts`(import 1줄 + 1블록)
- **upstream PR 가능 여부**: 가능 — 상류 결함(상류 main 3f7c7d8 의 api-client 동일). 보고 후보
- **검증 방법**: 시험 8건(수정 전 소스에서 3건 실패 확인), 실호출 사례 `eval\law\cases\18_mst-current__get_law_text.json`(번들) — 제341조의4 본문 + 반영 개정·시행 전 개정 안내
- **적대적 검토 r3 반영 (번들 `_작업\review-20261112\adv-law-r3.md`)**:
  - E1(막는 결함): 시행 판 재조회가 미스 허용 없이 나가 eflaw 의 HTML 안내 페이지가 재시도 사다리 끝에 EXTERNAL_API_ERROR 가 됐다(게시본에서 되던 조회의 회귀).
    재조회에 `efYdMayMiss: true` — 확인 1회 뒤 미스면 공포본으로 물러선다. 공포본이 나가면 get_law_text 머리글에 "공포 당시 원문 — 이후 개정이 빠져 있을 수 있음"
    (계보를 못 받아도 붙임). 시험: HTML 안내 → 공포본·호출 3회 이내, 경고 문구
  - 옛 판 조회에서 "현행 아님"과 "위 본문은 오늘 시행 중인 조문"이 함께 나오던 문구 — 현행 아님이면 시행 전 개정 안내에서 뒤 문장을 뺀다. 시험 1건
  - 수정 전 소스에서 새 시험 3건 실패 확인
- **다음 판 후보 (r3 3절, 미조치)**:
  - 같은 시행일에 나중 공포된 개정을 "본문에 반영돼 있습니다"로 단정 — 계보에서 만든 문장이라 같은 날 시행분이 시행 판에 들어 있는지 실응답 미확인
  - 분리시행 공포본(마지막 시행일이 미래)은 종전대로 target=law 본문·판 안내 없음 — 계보로 오늘 시행 중인 슬라이스를 고르면 같은 뿌리의 구멍이 닫힌다
  - 조문 지정 없는 전문 경로(verify-citations 법령 전문, penalty)는 MST 당 첫 조회에 전문을 두 번 받는다 — 공포본 판정을 조문 1개로 먼저 하는 방법
  - 조문 지정 조회에서 시행 판에 그 조문이 없어 빈 봉투면 공포본의 옛 조문이 나간다(경고는 붙음) — NOT_FOUND 가 더 맞다
  - `lawtext:` 캐시가 MST 조회를 24시간 두어 "현행 아님"·"시행 전" 안내가 시행일을 넘겨도 하루까지 남을 수 있다

### 13. 국세 기본통칙 조회 — `search_decisions`·`get_decision_text` 의 domain=`tax_rule` (2026-12-22)
- **무엇을**: 국세법령정보시스템(taxlaw.nts.go.kr)의 기본통칙 화면이 쓰는 공개 요청(`ASISTD001MR03` 연도 목록 → `ASISTD001MR02` 그 해 전문)으로 세목 하나를 통째로 받아
  안에서 낱말·번호로 찾는다. 세목별로 하루 기억. `options.law` 로 세목을 정하고, 없으면 질의의 세목 이름, 그것도 없으면 주요 6개 세목. 도구 수는 그대로(도메인만 추가)
- **왜**: 법제처 API 에 기본통칙이 없어 노조 지원금(법인세법 기본통칙 19-19…41) 같은 실무 처리 근거를 찾지 못했다
- **세법집행기준(같은 날 추가)**: 목차는 `ASISTE001MR03`·`ASISTE001MR02`, 본문은 책 PDF(3~9MB)를 받아 pdfjs 로 글자를 뽑고 본문의 "집행기준 번호 제목" 줄로 나눈다(목차는 두 줄 제목 잇기·누락 확인용 — 종부세 목차엔 증권거래세 항목이 섞여 있다). 책 뒤 신구조문 대비표는 버리고, 여러 세법이 든 책은 "✲ 증권거래세" 같은 구분 줄로 가른다. 13권, 세목을 정했을 때만 받고(첫 조회 2~6초)
  뽑은 글만 하루 기억(파일 저장 없음). 목차의 80%를 못 맞추면 실패로 낸다. 실측 13권 모두 90% 이상(법인세 481/484)
- **한계**: 집행기준 표는 칸이 섞일 수 있어 응답에 밝힌다. 프록시 환경에서는 집행기준을 받지 못한다. 받지 못한 세목은 결과에 밝히고, 응답 형식이 바뀌면 "없음"이 아니라 오류로 낸다
- **건드린 파일**: `src/tools/tax-basic-rules-n2.ts`·`tax-practice-standards-n2.ts`(신규)·`.test.ts`(신규 9건), ★`src/tools/unified-decisions.ts`(import·도메인 표 4곳·설명 2곳)
- **upstream PR 가능 여부**: 가능
- **검증 방법**: 시험 15건, 실호출 `search_decisions {domain:"tax_rule", query:"노동조합", options:{law:"법인세법"}}` → 19-19…41

## 상류 동기화 4.15.61 → 4.15.75 (2026-12-28, 상류 `a6a47a0`, 34커밋, squash 재적용)
- 왜: 법제처가 접속을 제한할 때 200 으로 주는 `<script>alert(…)` 안내문을 4.15.61 이 0건짜리 자료로 읽어 "없음"으로 답할 수 있었다(상류 #248, 4.15.63 수정)
- 충돌 3파일: `tool-registry.ts`(상류 그대로 — 아래 패치 11 축소), `law-text.ts`(상류 `toolHint` + 우리 lawId 우선 안내), `verify-citations.ts`(상류 그대로 — 패치 4 은퇴)
- **패치 4 은퇴**: 상류가 자치법규·행정규칙 인용을 본문(조·항·호)까지 대조한다. 우리 것은 이름만 봤다. 달라지는 점: 없는 고시·훈령을 종전에는 ✗ 로 냈으나 상류는
  기관 내부 규정일 수 있어 ⚠(확인하지 못함)로 둔다. 조회 장애를 "없음"으로 단정하지 않는 규칙은 감시 시험으로 고정
- **패치 11 축소**: 저장이 꺼져 있으면 상류가 도구 목록·설명에서 `outputPath` 와 저장 안내를 스스로 뺀다. 문구 패치 4곳을 되돌리고 `index.ts` 의 켜기 호출 제외만 남김
- **패치 14 신규(12-30, 게시 전 검토)**: 상류의 새 인용 대조가 ① 행정규칙 조회 장애·여러 기관 동명을 "…에 관한 규정" 이면 ✗(없는 인용)로 덮고 ② HTTP 200 장애 XML 을 0건으로 읽고
  ③ 첫 100건만 보고 기관이 하나라고 정했다("위임전결규정" 226건, "주차장 조례" 845건 실측). 이제 세 쪽(300건)까지 일련번호로 세고(같은 쪽이 되풀이되면 덜 본 것), 못 본 것이 남거나 조회가 실패하면 ⚠. 정상 0건은 종전대로 ✗
- 남긴 것(다음 판): 낫표 없는 고시·지침·기준 이름 추출, 폐지된 행정규칙의 연혁 확인 — 종전 패치 4에는 있었고 지금은 ⚠(확인하지 못함)로 끝난다
- 새 환경변수(`LAW_UPSTREAM_RPM`·`LAW_RESPONSE_CACHE_MB`)는 기본 꺼짐 — 팀 배포는 쓰지 않는다
- 되돌리기: `n2-backup-20261228`(4.15.61 + 패치 13)

## 상류 동기화 4.15.23 → 4.15.61 (2026-12-22, 상류 `75dc307`, 170커밋, squash 재적용)
- 충돌 5파일: `index.ts`(패치 11 — 저장 기능 켜기 제외 유지), `chains.ts`(분할된 `chains/precedent.ts`·`chains/document-review.ts` 로 패치 2 이전),
  `law-text.ts`(상류 목차 offset·limit + 우리 efYd 안내), `verify-citations.ts`(상류의 "법률만 선행사" 조건에 행정규칙 제외를 겹침), `verify-citations.test.ts`(양쪽 시험 모두 유지)
- 검증: vitest 전체, npm audit 0건(hono moderate 2건 해소), 실호출 18건(`eval\law\cases`) 옛·새 비교 — 나빠진 응답 없음
- 배포 때 알아 둘 것: 별표 파싱이 같은 Node 의 자식 프로세스에서 돈다(`build/lib/annex-parse-child.js` 가 게시본에 있어야 함). `search_life_law`·`get_life_law`(미노출)는 open.easylaw.go.kr 에 접속한다
- 되돌리기: `n2-backup-20261222`(4.15.23 + 패치 13)

<!-- 패치 항목 템플릿 (복사해서 사용)
### N. <제목> (YYYY-MM-DD)
- **무엇을**: 
- **왜**: 
- **건드린 파일**: 
- **upstream PR 가능 여부**: 가능/불가(사유)
- **검증 방법**: 
-->
