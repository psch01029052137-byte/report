# MacroLens — 거시경제 뉴스 다차원 분석 및 중앙은행 리포트 대시보드 개발 문서

## 0. 서비스 개발 목적 및 기획 의도

- **개발 배경**: 매일 쏟아지는 경제 뉴스와 한국은행 금융통화위원회 의사록, 미국 연준(FED) 발표는 비전공자나 학생이 단편적으로 읽기에는 맥락을 파악하기 어렵습니다. 단순한 뉴스 요약에 그치지 않고, **객관적인 거시경제 지표(한국은행 ECOS)**를 바탕으로 이슈의 **파급효과·과거 국내외 사례·경제학 이론·정책 의도 및 비판적 팩트**를 입체적으로 이해할 수 있는 웹 서비스를 만들고자 했습니다.
- **핵심 목표**:
  1. **객관적 데이터 기반 분석**: 한국은행 ECOS Open API의 실시간 거시지표(기준금리, 환율, CPI, GDP, 주요국 금리 등)를 인터랙티브 그래프로 시각화하고 AI 분석 컨텍스트에 자동 반영합니다.
  2. **수준별 맞춤 해설**: 사용자의 경제 지식 수준에 맞춰 **입문 / 중급 / 심화** 3단계로 해설 깊이와 경제학 이론 그래프(수요·공급 곡선, IS-LM, AD-AS)를 즉시 전환할 수 있게 합니다.
  3. **중앙은행 1차 원문 분석**: Supabase Storage에 보관된 한국은행 금통위 의사록·통화신용정책보고서·금융안정보고서 PDF 원문을 직접 읽고 분석·비교(직전 회차 대비 톤·키워드 변화)합니다.
  4. **능동적 경제 시각 확장**: 분석을 읽고 끝나는 수동적 소비를 넘어, **나의 생각을 정리하고 AI 이코노미스트에게 의견(타당한 점·반대 시각·심화 질문)을 묻는 토론 기능**을 통해 장기적인 자기계발 도구로 활용할 수 있게 합니다.

---

#### 1단계: 외부 Open API 키 발급 (한국은행 ECOS · Google Gemini)

- **한국은행 ECOS Open API 키 발급**
  - https://ecos.bok.or.kr/api/ 접속 후 회원가입 및 인증키 발급
  - 기준금리(`722Y001`), 원/달러 환율(`731Y001`), 소비자물가지수(`901Y009`), 실질·명목 GDP(`200Y102`, `200Y101`), 국고채 3년물(`817Y002`), 코스피(`802Y001`), 생산자물가지수(`404Y014`), 실업률(`901Y027`), 주요국 정책금리(`902Y006`), 전체 통계표 검색(`StatisticTableList`) 연동에 사용
- **Google Gemini API 키 발급**
  - https://aistudio.google.com/apikey 접속 후 API 키 발급
  - `@google/genai` SDK(`gemini-3.5-flash-lite` / `gemini-3.5-flash` 자동 백업 전환) 연동에 사용

---

#### 2단계: Supabase 프로젝트 생성 및 Storage PDF 보관함 구성

- https://supabase.com 접속 및 구글 아이디 로그인
- 새 프로젝트 생성 (`qttenxbyqggorjdnbgiu`)
- 왼쪽 사이드바에서 **Storage** 메뉴 클릭 후 **`New bucket`**으로 3개의 전용 버킷 생성 (`Public bucket` 활성화):
  1. `reports`: 한국은행 금융통화위원회(정기) 의사록 PDF 보관
  2. `tongsinbo`: 한국은행 통화신용정책보고서 PDF 보관
  3. `gumyoung`: 한국은행 금융안정보고서 PDF 보관
- **PDF 업로드 시 주의사항**: Supabase Storage는 파일명에 한글·공백이 들어가면 업로드가 차단(`File name is invalid`)되므로 `bok_2026_23.pdf`, `bok_2026_20.pdf`처럼 영문+숫자+밑줄 형식으로 변환해 업로드 (웹 UI에서는 `2026년 제23차 금통위 의사록`으로 자동 한글 변환 표시)

---

#### 3단계: Supabase Project URL 및 API Key 복사

- Supabase 왼쪽 하단 **Project Settings → Data API**에서 Project URL 확인
- **Project Settings → API Keys** (`Legacy anon, service_role API keys` 탭 포함)에서 아래 4개 키 확인:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY`

---

#### 4단계: 프로젝트 폴더 생성 및 Next.js 코드베이스 구성

- 작업 폴더(`창앱기말과제`) 구성 후 Next.js(App Router) + TypeScript + Tailwind CSS v4 설정 파일 작성 (`package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`)
- 핵심 패키지 설치 실행:

```powershell
npm.cmd install
```

- 주요 설치 패키지: `next`, `react`, `react-dom`, `@google/genai`, `lucide-react`, `tailwindcss`, `@tailwindcss/postcss`, `typescript`

---

#### 5단계: 환경변수 파일(`.env.local`) 등록

- 프로젝트 루트에 `.env.local` 파일 생성 후 발급받은 키 등록 (`.gitignore`에 `.env*.local` 포함하여 GitHub 노출 방지):

```env
GEMINI_API_KEY=<발급받은 Gemini API 키>
ECOS_API_KEY=<발급받은 한국은행 ECOS API 키>

NEXT_PUBLIC_SUPABASE_URL=https://qttenxbyqggorjdnbgiu.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<Supabase Publishable Key>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<Supabase Anon Key>
SUPABASE_SERVICE_ROLE_KEY=<Supabase Service Role Key>
```

---

#### 6단계: 사이드바 메뉴 및 거시경제 카테고리 아키텍처 설계

```prompt
- 좌측 사이드바는 접었다 폈다 할 수 있고 스크롤을 내려도 따라오게(sticky) 구성해줘
- 경제 분야 메뉴를 순서대로 4파트(국내경제, 국외경제, 물가, 금융)로 배치해줘
  - 국내경제 하위: 한국은행 총재 발언, 성장, 수출, 건설, 소비, 고용, 물가, 금리, 시장
  - 국외경제 하위: 연준 발언, 미국경제(슬라이드 하위: 성장·수출·건설·소비·고용·물가·금리·시장)
  - 금융 하위: 금융안정, 환율 및 주식시장, 수도권 주택가격, 가계신용 및 기업신용, 금융기관 건전성
- 메뉴 글자를 누르면 해당 분야만 선택되고, 오른쪽 화살표(>) 버튼을 눌렀을 때만 하위 메뉴가 펼쳐지게 해줘
- 하단에 중앙은행 전문 분석(한국은행 분석, FED 분석) 메뉴와 LocalStorage 분석 히스토리를 배치해줘
```

---

#### 7단계: 한국은행 ECOS 연동 및 인터랙티브 다중 비교 그래프 구현

```prompt
- 한국은행 ECOS Open API(/api/indicators)를 연동해 한국 기준금리, 원/달러 환율, CPI, 실질·명목 GDP 성장률, 국고채 3년물, 코스피, PPI, 실업률, 미국·유로·중국·일본 기준금리를 카드로 표시해줘
- 인터랙티브 그래프로 제작: 그래프 위에 마우스를 올리면 날짜별 정확한 수치가 툴팁으로 제시되게 해줘
- 추이 기간을 3개월·6개월·1년·3년·5년 프리셋 및 직접 시작월~종료월로 설정할 수 있게 해줘
- 한국은행 ECOS 전체 통계표 검색(/api/ecos-search)을 추가해 검색 시 4열 카드 형태로 나열되고 클릭 즉시 그래프에 추가되게 해줘
- 최대 4개 지표를 2중·3중 동시 선택해 한 그래프에 겹쳐 비교하고, 0개 선택 해제 및 개별 카드 삭제(×), 통계조회이력(즐겨찾기 ★·삭제·전체삭제), 지표 패널 접기/펼치기 기능을 넣어줘
```

---

#### 8단계: 실시간 뉴스(`국내 언론 | 외신 (US)`) & 최근 7일 키워드 히트맵 구현

```prompt
- Google News RSS(/api/news)를 연동해 선택한 분야의 실시간 경제 뉴스를 '국내 언론 | 외신 (US)' 탭으로 전환해 볼 수 있게 하고, 4건씩 페이지 넘기기(이전/다음)로 정리해줘
- 최근 7일 기사(/api/keyword-heatmap)를 Gemini가 직접 읽고 핵심 경제 키워드 Top 12와 감성(긍정/부정/중립)을 자동 추출해 빈도순 크기 히트맵으로 보여줘 (10분 캐싱 적용)
- 히트맵 타일을 클릭하면 해당 키워드 관련 뉴스 목록이 펼쳐지고, 종합 AI 분석이 바로 실행되게 해줘
```

---

#### 9단계: Gemini AI 다차원 분석 엔진 및 AI 이코노미스트 토론 구현

```prompt
- Gemini API(/api/analyze, Structured Output + 503 과부하 시 자동 재시도 및 백업 모델 전환)로 현재 거시지표를 반영해 입문/중급/심화 3단계 토글 분석을 구현해줘
- 분석 결과는 아래 6개 영역으로 구성해줘:
  1. 핵심 요약: 리서치 보고서 수준으로 6~8문장 종합 정리
  2. 경제적 파급효과: 단계별 전이 경로 + 단기·중기·장기 해설 + 물가·성장(GDP)·금리/금융시장·환율/수출 4개 부문별 파급효과
  3. 과거 유사 사례: 국내 사례와 해외(미국·일본·유럽 등) 사례를 나란히 2컬럼 비교
  4. 적용 가능한 경제학 이론: 입문은 기초 수요·공급 곡선, 중급/심화는 10대 경제학 모형(IS-LM, AD-AS, 필립스 곡선, UIP, 물가 전가 시차, 테일러 준칙, 수익률 곡선, 먼델-플레밍, 솔로우 성장 모형) 중 이슈에 가장 적합한 그래프를 자동 선택(복합 이슈 시 최대 2개 나란히 시각화)하고 단기·장기 균형 조정 효과를 함께 해설
  5. 정부·중앙은행 행동 해석 및 부작용: 정책 의도, 부작용·딜레마, 최근 총재·정부 인사 발언 맥락 및 비판적 팩트·출처를 각각 5~6문장으로 심층 서술
  6. 나의 생각 정리 & AI 이코노미스트 토론(/api/discuss): 내 생각을 적고 의견을 물으면 타당한 포인트·반대 시각(반론)·심화 질문으로 피드백하는 연속 토론 기능 추가
  7. 분석 결과는 'md로 다운로드' 버튼으로 .md 파일로 바로 저장할 수 있게 제작
```

---

#### 10단계: Supabase 클라우드 PDF 보관함 연동 (`한국은행 분석`)

```prompt
- Supabase Storage(/api/supabase-reports)의 3개 버킷(reports: 금통위 의사록, tongsinbo: 통화신용정책보고서, gumyoung: 금융안정보고서)에 올린 PDF 목록을 자동으로 불러와줘
- 파일명(예: bok_2026_23.pdf)은 '2026년 제23차 금통위 의사록'처럼 한글로 보기 좋게 표시해줘
- PDF 1개 바로 AI 분석 및 체크박스로 2개를 골라 직전 회차 대비 톤·키워드 변화를 대조하는 '선택한 2개 비교 분석' 기능을 구현해줘
- 왼쪽 'Supabase 클라우드 PDF 보관함'(금통위 의사록·통화신용정책보고서·금융안정보고서·직접 PDF 업로드 탭)과 오른쪽 '최신 발표 자동 업데이트 피드'를 같은 높이(540px)의 2컬럼으로 나란히 배치해줘
```

---

#### 11단계: 미니멀 금융 대시보드 UI/UX 리팩토링 및 편의 기능

```prompt
- API 연동, 클릭 이벤트, 상태 관리 로직은 건드리지 말고 UI/UX와 Tailwind CSS만 Linear / 토스증권 스타일의 미니멀 금융 대시보드로 리팩토링해줘
- 쨍한 원색을 제거하고 #F8FAFC 배경 + #FFFFFF 카드 + border-slate-200 + 차콜(#0F172A)·차분한 인디고(#4F46E5)로 통일하고, 히트맵은 파스텔 틴트로 톤다운해줘
- 사이드바 활성 메뉴는 연한 인디고 틴트 + 좌측 인디케이터 바로 바꾸고, 분석 히스토리는 테두리 없는 호버 리스트, 스크롤바는 얇은 커스텀 스크롤바, 숫자는 tabular-nums를 적용해줘
- 라이트/다크 모드 전환, 분석 진행 배너 + 완료 시 결과로 자동 스크롤, 분석 리포트 .md 파일 다운로드, 경제 용어 북마크 기능을 추가해줘
```

---

#### 12단계: 사이트 하단 Footer(제작자 정보 및 중앙은행 공식 사이트 바로가기) 추가

```prompt
- Footer에 제작자 이름 추가 (202400678 박수철)
- Footer에 아래 공식 사이트 바로가기 링크 첨부:
  - 한국은행 홈페이지 (https://www.bok.or.kr)
  - 한국은행 ECOS 경제통계시스템 (https://ecos.bok.or.kr)
  - 미국 연방준비제도 FED (https://www.federalreserve.gov)
```

---

#### 13단계: 로컬 개발 서버 실행 및 프로덕션 빌드 검증

- 개발 서버 실행 확인:
```powershell
npm.cmd run dev
```
- Vercel 배포 전 프로덕션 빌드 및 TypeScript 타입 검사 통과 확인 (오류 0건):
```powershell
npm.cmd run build
```

---

#### 13단계: GitHub 저장소 업로드 (제출 시 직접 진행)

- GitHub 접속 → `New repository` 생성 (예: `macrolens-dashboard`)
- `.env.local`이 `.gitignore`에 포함되어 있는지 확인 후 프로젝트 파일 업로드 (`git push` 또는 웹 업로드)
- 메일 본문에 GitHub 저장소 링크 명시

---

#### 14단계: Vercel 배포 (제출 시 직접 진행)

- https://vercel.com 접속 → GitHub 계정으로 로그인 → `Add New... → Project`에서 저장소 `Import`
- **Environment Variables** 항목에 `.env.local`의 환경변수(`GEMINI_API_KEY`, `ECOS_API_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) 등록
- `Deploy` 클릭 후 생성된 Vercel 배포 링크를 메일 본문에 명시하여 최종 제출
