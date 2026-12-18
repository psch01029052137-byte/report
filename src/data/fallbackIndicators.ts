import { IndicatorPoint, MacroIndicator } from "@/types/macro";

function generateMonthlySeries(
  months: number,
  base: number,
  step: number,
  wave: number
): IndicatorPoint[] {
  const now = new Date();
  const points: IndicatorPoint[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const label = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
      2,
      "0"
    )}`;
    const idx = months - 1 - i;
    const val = Number(
      (base + step * idx + Math.sin(idx * 0.65) * wave).toFixed(2)
    );
    points.push({ date: label, value: val });
  }
  return points;
}

export function getFallbackIndicators(months = 12): MacroIndicator[] {
  const count = Math.max(3, Math.min(60, months));
  const baseRateHist = generateMonthlySeries(count, 2.5, 0.05, 0.15);
  const fxHist = generateMonthlySeries(count, 1320, 2.2, 18);
  const cpiHist = generateMonthlySeries(count, 113.0, 0.25, 0.3);
  const ktb3yHist = generateMonthlySeries(count, 2.85, 0.03, 0.18);
  const kospiHist = generateMonthlySeries(count, 2520, 8, 65);
  const ppiHist = generateMonthlySeries(count, 117.5, 0.18, 0.35);
  const unempHist = generateMonthlySeries(count, 2.7, 0.01, 0.2);
  const usRateHist = generateMonthlySeries(count, 4.25, -0.02, 0.1);
  const euRateHist = generateMonthlySeries(count, 2.75, -0.02, 0.1);
  const cnRateHist = generateMonthlySeries(count, 3.1, -0.01, 0.05);
  const jpRateHist = generateMonthlySeries(count, 0.5, 0.02, 0.05);

  return [
    {
      id: "base-rate",
      name: "한국은행 기준금리",
      value: baseRateHist[baseRateHist.length - 1].value.toFixed(2),
      unit: "%",
      change: "+0.25%p",
      trend: "up",
      date: baseRateHist[baseRateHist.length - 1].date,
      source: "FALLBACK",
      description: "금융통화위원회 결정 기준금리",
      history: baseRateHist,
    },
    {
      id: "usd-krw",
      name: "원/달러 환율",
      value: fxHist[fxHist.length - 1].value.toLocaleString("ko-KR", {
        maximumFractionDigits: 1,
      }),
      unit: "원",
      change: "+8.2원",
      trend: "up",
      date: fxHist[fxHist.length - 1].date,
      source: "FALLBACK",
      description: "서울외국환중개 매매기준율",
      history: fxHist,
    },
    {
      id: "cpi",
      name: "소비자물가지수(CPI)",
      value: cpiHist[cpiHist.length - 1].value.toFixed(2),
      unit: "2020=100",
      change: "+2.1% (YoY)",
      trend: "up",
      date: cpiHist[cpiHist.length - 1].date,
      source: "FALLBACK",
      description: "전년 동월 대비 물가 상승 흐름",
      history: cpiHist,
    },
    {
      id: "gdp-growth",
      name: "실질·명목 GDP 성장률",
      value: "2.1",
      unit: "%",
      change: "명목 4.3%",
      trend: "up",
      date: "2026 Q3",
      source: "FALLBACK",
      description: "실질 vs 명목 국내총생산 성장률",
      history: [
        { date: "2024 Q1", value: 1.3 },
        { date: "2024 Q2", value: 0.9 },
        { date: "2024 Q3", value: 1.1 },
        { date: "2024 Q4", value: 1.2 },
        { date: "2025 Q1", value: 1.4 },
        { date: "2025 Q2", value: 1.6 },
        { date: "2025 Q3", value: 1.8 },
        { date: "2025 Q4", value: 1.7 },
        { date: "2026 Q1", value: 1.9 },
        { date: "2026 Q2", value: 1.9 },
        { date: "2026 Q3", value: 2.1 },
      ],
      secondarySeries: {
        name: "명목 GDP 성장률",
        unit: "%",
        history: [
          { date: "2024 Q1", value: 3.1 },
          { date: "2024 Q2", value: 2.9 },
          { date: "2024 Q3", value: 3.2 },
          { date: "2024 Q4", value: 3.4 },
          { date: "2025 Q1", value: 3.6 },
          { date: "2025 Q2", value: 3.9 },
          { date: "2025 Q3", value: 4.1 },
          { date: "2025 Q4", value: 3.8 },
          { date: "2026 Q1", value: 4.0 },
          { date: "2026 Q2", value: 4.1 },
          { date: "2026 Q3", value: 4.3 },
        ],
      },
    },
    {
      id: "ktb-3y",
      name: "국고채 3년물 금리",
      value: ktb3yHist[ktb3yHist.length - 1].value.toFixed(2),
      unit: "%",
      change: "+0.04%p",
      trend: "up",
      date: ktb3yHist[ktb3yHist.length - 1].date,
      source: "FALLBACK",
      description: "시장금리 기준 국고채 3년 수익률",
      history: ktb3yHist,
    },
    {
      id: "kospi",
      name: "코스피(KOSPI) 지수",
      value: Math.round(
        kospiHist[kospiHist.length - 1].value
      ).toLocaleString("ko-KR"),
      unit: "pt",
      change: "+12.4pt",
      trend: "up",
      date: kospiHist[kospiHist.length - 1].date,
      source: "FALLBACK",
      description: "한국 유가증권시장 종합주가지수",
      history: kospiHist,
    },
    {
      id: "ppi",
      name: "생산자물가지수(PPI)",
      value: ppiHist[ppiHist.length - 1].value.toFixed(2),
      unit: "2020=100",
      change: "+0.3",
      trend: "up",
      date: ppiHist[ppiHist.length - 1].date,
      source: "FALLBACK",
      description: "기업 간 거래 도매·생산자 물가",
      history: ppiHist,
    },
    {
      id: "unemployment",
      name: "실업률",
      value: unempHist[unempHist.length - 1].value.toFixed(1),
      unit: "%",
      change: "-0.1%p",
      trend: "down",
      date: unempHist[unempHist.length - 1].date,
      source: "FALLBACK",
      description: "경제활동인구 대비 실업자 비율",
      history: unempHist,
    },
    {
      id: "rate-us",
      name: "미국 기준금리 (FED)",
      value: usRateHist[usRateHist.length - 1].value.toFixed(2),
      unit: "%",
      change: "주요국 국제금리",
      trend: "flat",
      date: usRateHist[usRateHist.length - 1].date,
      source: "FALLBACK",
      description: "미국 연방준비제도 정책금리",
      history: usRateHist,
    },
    {
      id: "rate-eu",
      name: "유로지역 기준금리 (ECB)",
      value: euRateHist[euRateHist.length - 1].value.toFixed(2),
      unit: "%",
      change: "주요국 국제금리",
      trend: "flat",
      date: euRateHist[euRateHist.length - 1].date,
      source: "FALLBACK",
      description: "유럽중앙은행 정책금리",
      history: euRateHist,
    },
    {
      id: "rate-cn",
      name: "중국 기준금리 (PBOC)",
      value: cnRateHist[cnRateHist.length - 1].value.toFixed(2),
      unit: "%",
      change: "주요국 국제금리",
      trend: "flat",
      date: cnRateHist[cnRateHist.length - 1].date,
      source: "FALLBACK",
      description: "중국 인민은행 정책금리",
      history: cnRateHist,
    },
    {
      id: "rate-jp",
      name: "일본 기준금리 (BOJ)",
      value: jpRateHist[jpRateHist.length - 1].value.toFixed(2),
      unit: "%",
      change: "주요국 국제금리",
      trend: "up",
      date: jpRateHist[jpRateHist.length - 1].date,
      source: "FALLBACK",
      description: "일본은행 정책금리",
      history: jpRateHist,
    },
  ];
}

export const FALLBACK_INDICATORS: MacroIndicator[] = getFallbackIndicators(12);
