"use client";

import { useCallback, useEffect, useState } from "react";
import { KeywordTile } from "@/app/api/keyword-heatmap/route";
import { Flame, Loader2, RefreshCw } from "lucide-react";

interface KeywordHeatmapProps {
  sectionTitle: string;
  query: string;
  region: "KR" | "US";
  analyzing: boolean;
  onSelectKeyword: (tile: KeywordTile) => void;
}

export default function KeywordHeatmap({
  sectionTitle,
  query,
  region,
  analyzing,
  onSelectKeyword,
}: KeywordHeatmapProps) {
  const [tiles, setTiles] = useState<KeywordTile[]>([]);
  const [totalArticles, setTotalArticles] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadHeatmap = useCallback(
    async (forceRefresh = false) => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/keyword-heatmap?q=${encodeURIComponent(
            query
          )}&region=${region}${forceRefresh ? "&refresh=1" : ""}`
        );
        if (!res.ok) throw new Error("failed");
        const data = await res.json();
        setTiles(Array.isArray(data.tiles) ? data.tiles : []);
        setTotalArticles(data.totalArticles || 0);
      } catch {
        setTiles([]);
      } finally {
        setLoading(false);
      }
    },
    [query, region]
  );

  useEffect(() => {
    loadHeatmap(false);
  }, [loadHeatmap]);

  const getTileColor = (tile: KeywordTile) => {
    if (tile.sentiment === "positive") {
      return "bg-emerald-50/90 hover:bg-emerald-100/80 border border-emerald-200/90 text-emerald-800";
    }
    if (tile.sentiment === "negative") {
      return "bg-rose-50/90 hover:bg-rose-100/80 border border-rose-200/90 text-rose-800";
    }
    return "bg-slate-100/80 hover:bg-slate-200/70 border border-slate-200 text-slate-700";
  };

  // 빈도 순위에 따라 컴팩트하게 차등 배치 (아래 뉴스가 첫 화면에 함께 보이도록 높이 압축)
  const getTileSpan = (idx: number) => {
    if (idx === 0) return "col-span-2 sm:col-span-3 row-span-2 min-h-[96px]";
    if (idx === 1) return "col-span-2 sm:col-span-3 row-span-2 min-h-[96px]";
    if (idx === 2 || idx === 3) return "col-span-2 sm:col-span-2 row-span-1 min-h-[56px]";
    return "col-span-1 sm:col-span-2 row-span-1 min-h-[52px]";
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-slate-600" />
            <h3 className="text-xs sm:text-sm font-semibold text-slate-900">
              최근 7일 {sectionTitle} 핵심 키워드 히트맵
            </h3>
            {totalArticles > 0 && (
              <span className="text-[11px] text-slate-400 tabular-nums">
                ({totalArticles}건 분석)
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            빈도가 높을수록 타일이 커지며, 클릭 시 해당 키워드 이슈를 즉시 분석합니다.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2.5 text-[11px] font-medium text-slate-500">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              긍정
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-rose-400" />
              부정
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-slate-400" />
              중립
            </span>
          </div>
          <button
            type="button"
            onClick={() => loadHeatmap(true)}
            disabled={loading}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-medium text-slate-600 hover:text-slate-900 hover:border-slate-300 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} />
            갱신
          </button>
        </div>
      </div>

      {loading ? (
        <div className="h-32 flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin text-slate-500" />
          <span>최근 7일 경제 뉴스 키워드 빈도를 분석 중...</span>
        </div>
      ) : tiles.length === 0 ? (
        <div className="h-24 flex items-center justify-center text-xs text-slate-400">
          최근 7일간 집계된 핵심 키워드가 부족합니다.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-1.5">
          {tiles.map((tile, idx) => (
            <button
              key={tile.keyword}
              type="button"
              disabled={analyzing}
              onClick={() => onSelectKeyword(tile)}
              className={`${getTileSpan(idx)} ${getTileColor(
                tile
              )} rounded-lg px-2.5 py-2 flex flex-col items-center justify-center text-center transition-colors cursor-pointer disabled:opacity-60`}
              title={`클릭해 '${tile.keyword}' 관련 최근 7일 이슈 AI 분석`}
            >
              <span
                className={`font-bold tracking-tight ${
                  idx < 2 ? "text-base sm:text-lg" : "text-xs sm:text-sm"
                }`}
              >
                {tile.keyword}
              </span>
              <span className="mt-0.5 text-[11px] font-medium opacity-80 tabular-nums">
                {tile.count}건 ·{" "}
                {tile.sentiment === "positive"
                  ? "긍정"
                  : tile.sentiment === "negative"
                  ? "부정"
                  : "중립"}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
