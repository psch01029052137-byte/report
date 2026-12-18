import { NextResponse } from "next/server";
import { IndicatorPoint, MacroIndicator } from "@/types/macro";

interface EcosTableRow {
  STAT_CODE: string;
  STAT_NAME: string;
  CYCLE?: string;
  SRCH_YN?: string;
}

interface EcosItemRow {
  ITEM_CODE: string;
  ITEM_NAME: string;
  UNIT_NAME?: string;
}

interface EcosDataRow {
  DATA_VALUE?: string;
  TIME?: string;
  UNIT_NAME?: string;
}

let cachedTables: EcosTableRow[] | null = null;
let cacheTime = 0;

async function getAllEcosTables(apiKey: string): Promise<EcosTableRow[]> {
  const now = Date.now();
  if (cachedTables && now - cacheTime < 1000 * 60 * 60 * 12) {
    return cachedTables;
  }

  const url = `https://ecos.bok.or.kr/api/StatisticTableList/${apiKey}/json/kr/1/1000/`;
  const res = await fetch(url, { next: { revalidate: 43200 } });
  if (!res.ok) return [];

  const data = (await res.json()) as {
    StatisticTableList?: { row?: EcosTableRow[] };
  };
  const rows = (data.StatisticTableList?.row ?? []).filter(
    (r) => r.SRCH_YN === "Y" && r.STAT_CODE && r.STAT_NAME
  );

  cachedTables = rows;
  cacheTime = now;
  return rows;
}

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

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim().toLowerCase() ?? "";
  const apiKey = process.env.ECOS_API_KEY?.trim();

  if (!apiKey || q.length < 1) {
    return NextResponse.json({ tables: [] });
  }

  try {
    const tables = await getAllEcosTables(apiKey);
    const matched = tables
      .filter((t) => t.STAT_NAME.toLowerCase().includes(q))
      .slice(0, 15)
      .map((t) => ({
        statCode: t.STAT_CODE,
        statName: t.STAT_NAME,
        cycle: t.CYCLE || "M",
      }));

    return NextResponse.json({ tables: matched });
  } catch (error) {
    console.error("ECOS table search error:", error);
    return NextResponse.json({ tables: [] });
  }
}

export async function POST(request: Request) {
  const apiKey = process.env.ECOS_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: "ECOS_API_KEY가 필요합니다." },
      { status: 400 }
    );
  }

  try {
    const body = (await request.json()) as {
      statCode: string;
      statName: string;
      cycle?: string;
      startMonth?: string;
      endMonth?: string;
    };

    const { statCode, statName } = body;
    const rawCycle = (body.cycle || "M").toUpperCase();
    const cycle: "D" | "M" | "Q" | "A" =
      rawCycle === "D" || rawCycle === "Q" || rawCycle === "A" ? rawCycle : "M";

    // 1. 해당 통계표의 대표 항목(첫 번째 항목) 조회
    const itemUrl = `https://ecos.bok.or.kr/api/StatisticItemList/${apiKey}/json/kr/1/20/${statCode}`;
    const itemRes = await fetch(itemUrl);
    if (!itemRes.ok) throw new Error("항목 목록 조회 실패");
    const itemData = (await itemRes.json()) as {
      StatisticItemList?: { row?: EcosItemRow[] };
    };
    const firstItem = itemData.StatisticItemList?.row?.[0];
    if (!firstItem) {
      return NextResponse.json(
        { error: "해당 통계표에 조회 가능한 시계열 항목이 없습니다." },
        { status: 404 }
      );
    }

    // 2. 기간 포맷 생성
    const now = new Date();
    const startParts = (body.startMonth || "").split("-");
    const endParts = (body.endMonth || "").split("-");
    const sYear = Number(startParts[0]) || now.getFullYear() - 1;
    const sMonth = Number(startParts[1]) || now.getMonth() + 1;
    const eYear = Number(endParts[0]) || now.getFullYear();
    const eMonth = Number(endParts[1]) || now.getMonth() + 1;

    let startStr = `${sYear}${String(sMonth).padStart(2, "0")}`;
    let endStr = `${eYear}${String(eMonth).padStart(2, "0")}`;
    if (cycle === "D") {
      startStr = `${startStr}01`;
      endStr = `${endStr}28`;
    } else if (cycle === "Q") {
      const sq = Math.ceil(sMonth / 3);
      const eq = Math.ceil(eMonth / 3);
      startStr = `${sYear}Q${sq}`;
      endStr = `${eYear}Q${eq}`;
    } else if (cycle === "A") {
      startStr = `${Math.min(sYear, eYear - 4)}`;
      endStr = `${eYear}`;
    }

    // 3. 실제 시계열 데이터 조회
    const dataUrl = `https://ecos.bok.or.kr/api/StatisticSearch/${apiKey}/json/kr/1/400/${statCode}/${cycle}/${startStr}/${endStr}/${firstItem.ITEM_CODE}`;
    const dataRes = await fetch(dataUrl);
    if (!dataRes.ok) throw new Error("통계 데이터 조회 실패");
    const dataJson = (await dataRes.json()) as {
      StatisticSearch?: { row?: EcosDataRow[] };
    };
    const rows = dataJson.StatisticSearch?.row ?? [];

    const points: IndicatorPoint[] = [];
    for (const r of rows) {
      const num = Number(r.DATA_VALUE);
      if (!Number.isNaN(num) && r.TIME) {
        points.push({ date: formatEcosTime(r.TIME), value: num });
      }
    }

    if (points.length === 0) {
      return NextResponse.json(
        { error: "선택한 기간에 해당하는 ECOS 데이터가 없습니다. 기간을 넓혀보세요." },
        { status: 404 }
      );
    }

    const latest = points[points.length - 1];
    const prev = points.length >= 2 ? points[points.length - 2] : latest;
    const diff = latest.value - prev.value;
    const unit = firstItem.UNIT_NAME || rows[0]?.UNIT_NAME || "";

    const cleanName = statName.replace(/^[0-9.]+\s*/, "").trim();
    const indicator: MacroIndicator = {
      id: `ecos-${statCode}`,
      name: cleanName.length > 26 ? `${cleanName.slice(0, 26)}…` : cleanName,
      value: latest.value.toLocaleString("ko-KR", { maximumFractionDigits: 2 }),
      unit,
      change:
        Math.abs(diff) < 0.001
          ? "변동 없음"
          : `${diff > 0 ? "+" : ""}${diff.toFixed(2)}`,
      trend: Math.abs(diff) < 0.001 ? "flat" : diff > 0 ? "up" : "down",
      date: latest.date,
      source: "ECOS",
      description: firstItem.ITEM_NAME || statName,
      history: points,
    };

    return NextResponse.json({ indicator });
  } catch (error) {
    console.error("ECOS custom indicator error:", error);
    return NextResponse.json(
      { error: "ECOS 통계 데이터를 불러오는 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
