import { MacroCategory, SampleNewsItem } from "@/types/macro";

export interface SubCategoryMeta {
  id: string;
  label: string;
  hint: string;
  children?: SubCategoryMeta[];
}

export interface CategoryMeta {
  id: MacroCategory;
  label: string;
  shortDesc: string;
  subItems?: SubCategoryMeta[];
}

export const MACRO_CATEGORIES: CategoryMeta[] = [
  {
    id: "domestic",
    label: "국내경제",
    shortDesc: "성장·수출·건설·소비·고용·물가·금리·시장·총재발언",
    subItems: [
      { id: "bok-governor", label: "한국은행 총재 발언", hint: "금통위·기자간담회" },
      { id: "growth", label: "성장", hint: "GDP·경기선행지수" },
      { id: "export", label: "수출", hint: "수출입·무역수지" },
      { id: "construction", label: "건설", hint: "건설기성·수주" },
      { id: "consumption", label: "소비", hint: "소매판매·소비심리" },
      { id: "employment", label: "고용", hint: "실업률·취업자수" },
      { id: "prices", label: "물가", hint: "CPI·근원물가" },
      { id: "rates", label: "금리", hint: "기준금리·국고채" },
      { id: "markets", label: "시장", hint: "코스피·채권·외환" },
    ],
  },
  {
    id: "global",
    label: "국외경제",
    shortDesc: "연준 발언·미국경제(8대 부문)",
    subItems: [
      { id: "fed-speech", label: "연준 발언", hint: "FOMC·의장 연설" },
      {
        id: "us-economy",
        label: "미국경제",
        hint: "8대 거시지표 부문",
        children: [
          { id: "us-growth", label: "성장", hint: "GDP·경기선행지수" },
          { id: "us-export", label: "수출", hint: "수출입·무역수지" },
          { id: "us-construction", label: "건설", hint: "건설기성·수주" },
          { id: "us-consumption", label: "소비", hint: "소매판매·소비심리" },
          { id: "us-employment", label: "고용", hint: "실업률·취업자수" },
          { id: "us-prices", label: "물가", hint: "CPI·근원물가" },
          { id: "us-rates", label: "금리", hint: "기준금리·국고채" },
          { id: "us-markets", label: "시장", hint: "나스닥·채권·외환" },
        ],
      },
    ],
  },
  {
    id: "inflation",
    label: "물가",
    shortDesc: "소비자물가(CPI)·수입물가·원자재",
  },
  {
    id: "realestate",
    label: "금융",
    shortDesc: "금융안정·환율·주택가격·신용·건전성",
    subItems: [
      { id: "fin-stability", label: "금융안정", hint: "시스템 리스크·금융불균형" },
      { id: "fin-fx-stock", label: "환율 및 주식시장", hint: "외환·증시 변동성" },
      { id: "fin-housing", label: "수도권 주택가격", hint: "매매·전세·거래량" },
      { id: "fin-credit", label: "가계신용 및 기업신용", hint: "주담대·DSR·회사채" },
      { id: "fin-soundness", label: "금융기관 건전성", hint: "연체율·PF·BIS비율" },
    ],
  },
];

export const SAMPLE_NEWS: SampleNewsItem[] = [
  {
    id: "sample-rate-hold",
    macroCategory: "domestic",
    category: "통화정책",
    title: "한은, 기준금리 동결… '내수 부진보다 환율·가계부채 안정 우선'",
    content: `한국은행 금융통화위원회가 오늘 통화정책방향 회의를 열고 기준금리를 현 수준에서 동결하기로 결정했다. 최근 내수 경기 회복세가 더디고 자영업자 연체율이 높아지면서 금리 인하 요구가 커졌지만, 수도권 중심의 주택담보대출 증가세와 1,380원대를 웃도는 원/달러 환율 변동성이 발목을 잡았다. 이창용 총재는 기자간담회에서 "물가 상승률은 목표 수준에 근접하고 있으나, 금융안정 측면에서 가계부채와 외환시장 리스크를 점검할 필요가 있다"며 당분간 신중한 기조를 유지할 것임을 시사했다.`,
  },
  {
    id: "sample-fiscal-stimulus",
    macroCategory: "domestic",
    category: "재정정책",
    title: "정부, 내수 진작 위해 대규모 추경 편성 검토… 국채 발행 확대 우려",
    content: `정부가 침체된 소비 심리를 되살리고 소상공인 지원을 강화하기 위해 하반기 추가경정예산(추경) 편성을 본격 검토하고 있다. 이번 추경안에는 지역화폐 발행 지원, 취약계층 에너지 바우처 확대, 중소기업 저리 융자 공급 등이 포함될 전망이다. 그러나 세수 부족이 이어지는 상황에서 대규모 추경을 집행하려면 적자국채 발행이 불가피해 채권시장의 수급 부담과 시중 금리 상승(구축효과)을 초래할 수 있다는 지적이 나온다.`,
  },
  {
    id: "sample-fx-surge",
    macroCategory: "global",
    category: "환율·무역",
    title: "원/달러 환율 1,400원 육박… 강달러 장기화에 외환시장 긴장",
    content: `미국 국채 금리 상승과 글로벌 지정학적 불확실성이 겹치면서 서울 외환시장에서 원/달러 환율이 장중 1,390원대 후반까지 치솟았다. 수출 비중이 높은 반도체·자동차 대기업은 단기적인 환차익을 기대할 수 있지만, 원자재를 수입해 내수 시장에 판매하는 중소 제조업체와 항공·에너지 업계는 원가 부담이 급증하고 있다. 외환당국은 "시장 쏠림 현상이 과도할 경우 구두 개입을 넘어 실개입 등 안정화 조치를 취할 수 있다"고 경고했다.`,
  },
  {
    id: "sample-fed-policy",
    macroCategory: "global",
    category: "미국 연준",
    title: "미 연준, 금리 인하 속도 조절 시사… 글로벌 증시·채권시장 출렁",
    content: `미국 연방준비제도(Fed)가 견조한 고용 지표와 끈적한 서비스 물가를 이유로 기준금리 인하 속도를 당초 시장 예상보다 늦출 수 있다고 시사했다. 발표 직후 미국 10년물 국채 금리가 급등하고 달러 인덱스가 강세를 보이면서 신흥국 증시에서 외국인 자금이 이탈하는 조짐이 나타났다. 국내 금융시장도 한·미 금리 역전 폭 장기화에 따른 자본 유출 가능성을 예의주시하고 있다.`,
  },
  {
    id: "sample-cpi-food",
    macroCategory: "inflation",
    category: "소비자물가",
    title: "식료품·외식 물가 다시 들썩… 체감물가 상승에 서민 부담 가중",
    content: `최근 이상기후에 따른 농산물 작황 부진과 국제 유가 변동성이 겹치면서 소비자물가지수(CPI) 중 신선식품과 외식 물가가 두 달 연속 오름폭을 키웠다. 전체 헤드라인 물가는 2%대 초반에서 안정되는 듯 보였으나, 생활물가지수와 체감물가가 여전히 높아 소비자들의 기대인플레이션이 쉽게 꺾이지 않고 있다. 정부는 할당관세 확대와 할인 지원으로 대응에 나섰지만 공급 측 요인을 단기간에 잡기 어렵다는 분석이 나온다.`,
  },
  {
    id: "sample-import-price",
    macroCategory: "inflation",
    category: "수입물가",
    title: "국제 유가·환율 동반 상승에 수입물가 3개월 연속 오름세",
    content: `원유와 곡물 등 주요 원자재 가격 상승에 고환율이 더해지면서 국내 수입물가지수가 3개월 연속 상승세를 기록했다. 통상 수입물가 상승은 1~3개월의 시차를 두고 생산자물가와 소비자물가로 전가된다. 제조업체들이 누적된 원가 부담을 제품 가격에 반영하기 시작하면 하반기 물가 경로에 상방 압력으로 작용할 가능성이 크다.`,
  },
  {
    id: "sample-realestate-loan",
    macroCategory: "realestate",
    category: "가계부채·주담대",
    title: "수도권 아파트 거래량 반등에 주담대 급증… 금융당국 DSR 규제 강화",
    content: `서울과 수도권 주요 지역을 중심으로 아파트 매매 거래가 늘어나면서 시중은행의 주택담보대출 잔액이 한 달 만에 큰 폭으로 증가했다. 이에 금융당국은 스트레스 DSR(총부채원리금상환비율) 적용 범위를 확대하고 은행권의 가계대출 총량 관리를 강화하기로 했다. 시장에서는 대출 한도 축소로 단기 매수 심리가 위축될 것이라는 전망과, 공급 부족 우려로 핵심지 쏠림 현상이 심화될 것이라는 관측이 엇갈리고 있다.`,
  },
  {
    id: "sample-realestate-pf",
    macroCategory: "realestate",
    category: "부동산 PF",
    title: "지방 미분양 적체 속 부동산 PF 구조조정 본격화… 건설업계 긴장",
    content: `고금리 장기화와 공사비 상승 여파로 지방을 중심으로 미분양 주택이 쌓이면서 부동산 프로젝트파이낸싱(PF) 사업장의 옥석 가리기가 속도를 내고 있다. 금융당국은 사업성이 낮은 브리지론 사업장에 대해 경·공매 등 신속한 정리를 유도하고 있으며, 저축은행과 캐피탈 등 제2금융권의 충당금 적립 부담이 커지고 있다. 전문가들은 단기적인 건설 경기 위축은 불가피하지만, 부실 정리가 지연될 경우 금융시스템 전반의 리스크로 번질 수 있다고 지적한다.`,
  },
];
