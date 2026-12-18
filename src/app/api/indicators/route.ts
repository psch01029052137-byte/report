import { NextResponse } from "next/server";
import { getFallbackIndicators } from "@/data/fallbackIndicators";
import {
  IndicatorPoint,
  IndicatorsResponse,
  MacroIndicator,
} from "@/types/macro";

interface EcosRow {
  DATA_VALUE?: string;
  TIME?: string;
}

interface EcosApiResponse {
  StatisticSearch?: {
    row?: EcosRow[];
  };
}

const RANGE_MONTHS: Record<string, number> = {
  "3m": 3,
  "6m": 6,
  "1y": 12,
  "3y": 36,
  "5y": 60,
};

function formatEcosTime(raw?: string): string {
  if (!raw) return "";
  if (raw.length === 8) {
    return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
  }
  if (raw.length === 6 && !raw.includes("Q")) {
    return `${raw.slice(0, 4)}-${raw.slice(4, 6)}`;
  }
  if (raw.length === 6 && raw.includes("Q")) {
    return `${raw.slice(0, 4)} ${raw.slice(4)}`;
  }
  return raw;
}

async function fetchEcosSeries(
  apiKey: string,
  statCode: string,
  cycle: "D" | "M" | "Q",
  startDate: string,
  endDate: string,
  itemCode: string,
  limit = 600
): Promise<IndicatorPoint[]> {
  const url = `https://ecos.bok.or.kr/api/StatisticSearch/${apiKey}/json/kr/1/${limit}/${statCode}/${cycle}/${startDate}/${endDate}/${itemCode}`;
  const res = await fetch(url, { next: { revalidate: 3600 } });
  if (!res.ok) return [];

  const data = (await res.json()) as EcosApiResponse;
  const rows = data.StatisticSearch?.row;
  if (!rows || rows.length === 0) return [];

  const points: IndicatorPoint[] = [];
  for (const row of rows) {
    const num = Number(row.DATA_VALUE);
    if (!Number.isNaN(num) && row.TIME) {
      points.push({
        date: formatEcosTime(row.TIME),
        value: num,
      });
    }
  }
  return points;
}

function downsamplePoints(
  points: IndicatorPoint[],
  maxPoints: number
): IndicatorPoint[] {
  if (points.length <= maxPoints) return points;
  const step = (points.length - 1) / (maxPoints - 1);
  const sampled: IndicatorPoint[] = [];
  for (let i = 0; i < maxPoints; i++) {
    sampled.push(points[Math.round(i * step)]);
  }
  return sampled;
}

function computeDelta(
  points: IndicatorPoint[],
  unit: string
): { change: string; trend: "up" | "down" | "flat" } {
  if (points.length < 2) return { change: "ECOS 실시간", trend: "flat" };
  const prev = points[points.length - 2].value;
  const curr = points[points.length - 1].value;
  const diff = curr - prev;
  if (Math.abs(diff) < 0.001) return { change: "변동 없음", trend: "flat" };
  const sign = diff > 0 ? "+" : "";
  const formatted = `${sign}${diff.toFixed(unit === "%" ? 2 : 1)}${
    unit === "%" ? "%p" : unit === "원" ? "원" : unit === "pt" ? "pt" : ""
  }`;
  return {
    change: formatted,
    trend: diff > 0 ? "up" : "down",
  };
}

function formatDateRange(
  months: number,
  customStart?: string | null,
  customEnd?: string | null
) {
  const now = new Date();
  let start = new Date(now.getFullYear(), now.getMonth() - months, now.getDate());
  let end = now;

  if (customStart && /^\d{4}-\d{2}$/.test(customStart)) {
    const [sy, sm] = customStart.split("-").map(Number);
    start = new Date(sy, sm - 1, 1);
  }
  if (customEnd && /^\d{4}-\d{2}$/.test(customEnd)) {
    const [ey, em] = customEnd.split("-").map(Number);
    end = new Date(ey, em - 1, 28);
  }

  const qStartYear = Math.min(start.getFullYear(), end.getFullYear() - 1);

  const fmtD = (d: Date) =>
    `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(
      d.getDate()
    ).padStart(2, "0")}`;
  const fmtM = (d: Date) =>
    `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}`;

  return {
    dayStart: fmtD(start),
    dayEnd: fmtD(end),
    monthStart: fmtM(start),
    monthEnd: fmtM(end),
    quarterStart: `${qStartYear}Q1`,
    quarterEnd: `${end.getFullYear()}Q4`,
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rangeKey = searchParams.get("range") || "1y";
  const customStart = searchParams.get("start");
  const customEnd = searchParams.get("end");
  const months = RANGE_MONTHS[rangeKey] ?? 12;
  const fallbacks = getFallbackIndicators(months);
  const apiKey = process.env.ECOS_API_KEY?.trim();

  if (!apiKey) {
    const payload: IndicatorsResponse = {
      indicators: fallbacks,
      source: "FALLBACK",
      updatedAt: new Date().toISOString(),
      notice:
        "ECOS_API_KEY가 설정되지 않아 최신 예시 데이터(Fallback)를 표시하고 있습니다.",
    };
    return NextResponse.json(payload);
  }

  try {
    const {
      dayStart,
      dayEnd,
      monthStart,
      monthEnd,
      quarterStart,
      quarterEnd,
    } = formatDateRange(months, customStart, customEnd);

    const [
      baseRateSeries,
      fxSeriesRaw,
      cpiSeries,
      realGdpSeries,
      nominalGdpSeries,
      ktb3ySeries,
      kospiSeries,
      ppiSeries,
      unempSeries,
      usRateSeries,
      euRateSeries,
      cnRateSeries,
      jpRateSeries,
    ] = await Promise.all([
      fetchEcosSeries(apiKey, "722Y001", "M", monthStart, monthEnd, "0101000"),
      fetchEcosSeries(apiKey, "731Y001", "D", dayStart, dayEnd, "0000001"),
      fetchEcosSeries(apiKey, "901Y009", "M", monthStart, monthEnd, "0"),
      fetchEcosSeries(apiKey, "200Y102", "Q", quarterStart, quarterEnd, "10111"),
      fetchEcosSeries(apiKey, "200Y101", "Q", quarterStart, quarterEnd, "10101"),
      fetchEcosSeries(apiKey, "817Y002", "M", monthStart, monthEnd, "010200000"),
      fetchEcosSeries(apiKey, "802Y001", "M", monthStart, monthEnd, "0001000"),
      fetchEcosSeries(apiKey, "404Y014", "M", monthStart, monthEnd, "*AA"),
      fetchEcosSeries(apiKey, "901Y027", "M", monthStart, monthEnd, "I61BC"),
      fetchEcosSeries(apiKey, "902Y006", "M", monthStart, monthEnd, "US"),
      fetchEcosSeries(apiKey, "902Y006", "M", monthStart, monthEnd, "XM"),
      fetchEcosSeries(apiKey, "902Y006", "M", monthStart, monthEnd, "CN"),
      fetchEcosSeries(apiKey, "902Y006", "M", monthStart, monthEnd, "JP"),
    ]);

    const fxSeries = downsamplePoints(fxSeriesRaw, 40);

    const applySeries = (
      fallback: MacroIndicator,
      series: IndicatorPoint[],
      decimals = 2
    ): MacroIndicator => {
      if (series.length === 0) return fallback;
      const latest = series[series.length - 1];
      const delta = computeDelta(series, fallback.unit);
      const formattedVal =
        fallback.unit === "원" || fallback.unit === "pt"
          ? latest.value.toLocaleString("ko-KR", {
              maximumFractionDigits: fallback.unit === "pt" ? 0 : 1,
            })
          : latest.value.toFixed(decimals);
      return {
        ...fallback,
        value: formattedVal,
        date: latest.date,
        change: delta.change,
        trend: delta.trend,
        source: "ECOS",
        history: series,
      };
    };

    const indicators: MacroIndicator[] = fallbacks.map((fallback) => {
      switch (fallback.id) {
        case "base-rate":
          return applySeries(fallback, baseRateSeries, 2);
        case "usd-krw":
          return applySeries(fallback, fxSeries, 1);
        case "cpi":
          return applySeries(fallback, cpiSeries, 2);
        case "gdp-growth": {
          if (realGdpSeries.length === 0) return fallback;
          const latest = realGdpSeries[realGdpSeries.length - 1];
          const nominalLatest =
            nominalGdpSeries.length > 0
              ? nominalGdpSeries[nominalGdpSeries.length - 1]
              : null;
          const delta = computeDelta(realGdpSeries, "%");
          return {
            ...fallback,
            value: latest.value.toFixed(1),
            date: latest.date,
            change: nominalLatest
              ? `명목 ${nominalLatest.value.toFixed(1)}%`
              : delta.change,
            trend: delta.trend,
            source: "ECOS",
            history: realGdpSeries,
            secondarySeries:
              nominalGdpSeries.length > 0
                ? {
                    name: "명목 GDP 성장률",
                    unit: "%",
                    history: nominalGdpSeries,
                  }
                : fallback.secondarySeries,
          };
        }
        case "ktb-3y":
          return applySeries(fallback, ktb3ySeries, 2);
        case "kospi":
          return applySeries(fallback, kospiSeries, 0);
        case "ppi":
          return applySeries(fallback, ppiSeries, 2);
        case "unemployment":
          return applySeries(fallback, unempSeries, 1);
        case "rate-us":
          return applySeries(fallback, usRateSeries, 2);
        case "rate-eu":
          return applySeries(fallback, euRateSeries, 2);
        case "rate-cn":
          return applySeries(fallback, cnRateSeries, 2);
        case "rate-jp":
          return applySeries(fallback, jpRateSeries, 2);
        default:
          return fallback;
      }
    });

    const hasLive = indicators.some((item) => item.source === "ECOS");

    const payload: IndicatorsResponse = {
      indicators,
      source: hasLive ? "ECOS" : "FALLBACK",
      updatedAt: new Date().toISOString(),
      notice: hasLive
        ? undefined
        : "ECOS API 응답이 비어 있어 예시 데이터(Fallback)로 표시합니다.",
    };

    return NextResponse.json(payload);
  } catch {
    const payload: IndicatorsResponse = {
      indicators: fallbacks,
      source: "FALLBACK",
      updatedAt: new Date().toISOString(),
      notice:
        "ECOS API 호출에 실패하여 예시 데이터(Fallback)로 자동 전환되었습니다.",
    };
    return NextResponse.json(payload);
  }
}
