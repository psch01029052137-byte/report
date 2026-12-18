"use client";

import { useEffect, useState } from "react";
import { MacroIndicator } from "@/types/macro";
import IndicatorChart from "./IndicatorChart";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  History,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  Search,
  Star,
  X,
} from "lucide-react";

interface EcosSuggestion {
  statCode: string;
  statName: string;
  cycle: string;
}

interface StatHistoryEntry {
  statCode: string;
  statName: string;
  cycle: string;
  starred: boolean;
}

const STAT_HISTORY_KEY = "macrolens_ecos_stat_history_v1";

export type IndicatorRange = "3m" | "6m" | "1y" | "3y" | "5y";

const RANGE_OPTIONS: { id: IndicatorRange; label: string }[] = [
  { id: "3m", label: "3개월" },
  { id: "6m", label: "6개월" },
  { id: "1y", label: "1년" },
  { id: "3y", label: "3년" },
  { id: "5y", label: "5년" },
];

const SELECT_BORDER_STYLES = [
  "border-indigo-500 bg-indigo-50/30 ring-1 ring-indigo-500/20",
  "border-slate-800 bg-slate-50 ring-1 ring-slate-800/15",
  "border-emerald-500 bg-emerald-50/30 ring-1 ring-emerald-500/20",
  "border-amber-500 bg-amber-50/30 ring-1 ring-amber-500/20",
];

const SELECT_BADGE_COLORS = [
  "bg-indigo-600 text-white",
  "bg-slate-800 text-white",
  "bg-emerald-600 text-white",
  "bg-amber-600 text-white",
];

interface IndicatorBarProps {
  indicators: MacroIndicator[];
  source: "ECOS" | "FALLBACK";
  notice?: string;
  loading: boolean;
  range: IndicatorRange;
  customStart: string;
  customEnd: string;
  onRangeChange: (range: IndicatorRange) => void;
  onCustomDateApply: (start: string, end: string) => void;
  onAddIndicator: (indicator: MacroIndicator) => void;
  onRemoveIndicator: (id: string) => void;
  onRefresh: () => void;
}

export default function IndicatorBar({
  indicators,
  source,
  notice,
  loading,
  range,
  customStart,
  customEnd,
  onRangeChange,
  onCustomDateApply,
  onAddIndicator,
  onRemoveIndicator,
  onRefresh,
}: IndicatorBarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>(["base-rate"]);
  const [searchQuery, setSearchQuery] = useState("");
  const [startInput, setStartInput] = useState(customStart);
  const [endInput, setEndInput] = useState(customEnd);
  const [ecosSuggestions, setEcosSuggestions] = useState<EcosSuggestion[]>([]);
  const [searchingEcos, setSearchingEcos] = useState(false);
  const [addingCode, setAddingCode] = useState<string | null>(null);
  const [addError, setAddError] = useState<string | null>(null);
  const [statHistory, setStatHistory] = useState<StatHistoryEntry[]>([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STAT_HISTORY_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as StatHistoryEntry[];
        if (Array.isArray(parsed)) setStatHistory(parsed);
      }
    } catch {
      // ignore
    }
  }, []);

  const saveStatHistory = (next: StatHistoryEntry[]) => {
    setStatHistory(next);
    try {
      localStorage.setItem(STAT_HISTORY_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const toggleStarStat = (statCode: string) => {
    const next = statHistory
      .map((h) =>
        h.statCode === statCode ? { ...h, starred: !h.starred } : h
      )
      .sort((a, b) => Number(b.starred) - Number(a.starred));
    saveStatHistory(next);
  };

  const removeStatHistory = (statCode: string) => {
    saveStatHistory(statHistory.filter((h) => h.statCode !== statCode));
  };

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 1) {
      setEcosSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearchingEcos(true);
      try {
        const res = await fetch(`/api/ecos-search?q=${encodeURIComponent(q)}`);
        if (res.ok) {
          const data = await res.json();
          setEcosSuggestions(Array.isArray(data.tables) ? data.tables : []);
        }
      } catch {
        setEcosSuggestions([]);
      } finally {
        setSearchingEcos(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleSelectEcosTable = async (table: EcosSuggestion) => {
    setAddingCode(table.statCode);
    setAddError(null);
    try {
      const res = await fetch("/api/ecos-search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          statCode: table.statCode,
          statName: table.statName,
          cycle: table.cycle,
          startMonth: startInput,
          endMonth: endInput,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "ECOS 통계 불러오기 실패");
      }
      const newInd = data.indicator as MacroIndicator;
      onAddIndicator(newInd);
      setSelectedIds((prev) =>
        prev.includes(newInd.id)
          ? prev
          : prev.length >= 4
          ? [...prev.slice(1), newInd.id]
          : [...prev, newInd.id]
      );

      // 통계조회이력에 자동 저장 (중복 제거, 즐겨찾기 상태 유지)
      const existing = statHistory.find((h) => h.statCode === table.statCode);
      const entry: StatHistoryEntry = {
        statCode: table.statCode,
        statName: table.statName.replace(/^[0-9.]+\s*/, "").trim(),
        cycle: table.cycle,
        starred: existing?.starred ?? false,
      };
      const nextHistory = [
        entry,
        ...statHistory.filter((h) => h.statCode !== table.statCode),
      ]
        .sort((a, b) => Number(b.starred) - Number(a.starred))
        .slice(0, 15);
      saveStatHistory(nextHistory);
    } catch (err) {
      setAddError(
        err instanceof Error ? err.message : "통계표를 불러오지 못했습니다."
      );
    } finally {
      setAddingCode(null);
    }
  };

  const toggleIndicator = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), id]; // 최대 4개 동시 비교
      }
      return [...prev, id];
    });
  };

  const filteredIndicators = indicators.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q)
    );
  });

  const selectedIndicators = selectedIds
    .map((id) => indicators.find((item) => item.id === id))
    .filter((item): item is MacroIndicator => Boolean(item));

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Activity className="w-5 h-5 text-indigo-600" />
          <h2 className="font-semibold text-slate-900 text-sm sm:text-base">
            주요 거시경제 지표
          </h2>
          <span
            className={`text-xs font-medium px-2 py-0.5 rounded-full ${
              source === "ECOS"
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-amber-50 text-amber-700 border border-amber-200"
            }`}
          >
            {source === "ECOS" ? "한국은행 ECOS 실시간" : "예시 데이터 (Fallback)"}
          </span>
          {!collapsed && (
            <span className="text-[11px] text-slate-400">
              최대 4개까지 동시 선택해 겹쳐 비교 가능
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!collapsed && (
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onRangeChange(opt.id)}
                  className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                    range === opt.id
                      ? "bg-white text-indigo-700 shadow-2xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-indigo-600 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-indigo-200 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            새로고침
          </button>

          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-indigo-600 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-indigo-200 transition-colors cursor-pointer"
          >
            {collapsed ? (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                지표 펼치기
              </>
            ) : (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                지표 접기
              </>
            )}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="mt-4 space-y-3">
          {notice && (
            <p className="text-xs text-amber-700 bg-amber-50/70 border border-amber-200/80 rounded-lg px-3 py-2">
              {notice}
            </p>
          )}

          {/* 직접 기간 설정 + ECOS 전체 통계표 검색 자동완성 */}
          <div className="flex flex-col lg:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setAddError(null);
                }}
                placeholder="한국은행 ECOS 전체 통계 검색 (예: 생산, 금리, 주택, 수출, 물가...)"
                className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-400"
              />
              {searchingEcos && (
                <Loader2 className="w-3.5 h-3.5 text-indigo-500 animate-spin absolute right-3 top-2.5" />
              )}
            </div>

            {/* 직접 시작월 ~ 종료월 기간 설정 */}
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs shrink-0">
              <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="month"
                value={startInput}
                onChange={(e) => setStartInput(e.target.value)}
                aria-label="시작 월"
                className="bg-transparent text-xs text-slate-700 focus:outline-none"
              />
              <span className="text-slate-400">~</span>
              <input
                type="month"
                value={endInput}
                onChange={(e) => setEndInput(e.target.value)}
                aria-label="종료 월"
                className="bg-transparent text-xs text-slate-700 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => onCustomDateApply(startInput, endInput)}
                className="ml-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold transition-colors cursor-pointer"
              >
                적용
              </button>
            </div>
          </div>

          {addError && (
            <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {addError}
            </p>
          )}

          {/* 통계조회이력 (ECOS 스타일: 즐겨찾기 ★ · 삭제 × · 전체삭제) */}
          {statHistory.length > 0 && (
            <div className="rounded-xl bg-sky-50/60 border border-sky-200/80 p-3">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <History className="w-3.5 h-3.5 text-sky-600" />
                  통계조회이력 ({statHistory.length})
                </div>
                <button
                  type="button"
                  onClick={() => saveStatHistory([])}
                  className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 hover:text-rose-600 hover:border-rose-200 transition-colors cursor-pointer"
                >
                  전체삭제
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {statHistory.map((item) => {
                  const isAdding = addingCode === item.statCode;
                  return (
                    <div
                      key={item.statCode}
                      className="inline-flex items-center gap-1.5 bg-white border border-slate-200 hover:border-indigo-300 rounded-lg px-2.5 py-1.5 shadow-2xs transition-colors"
                    >
                      <button
                        type="button"
                        disabled={isAdding}
                        onClick={() => handleSelectEcosTable(item)}
                        className="text-xs font-semibold text-slate-800 hover:text-indigo-600 truncate max-w-[180px] cursor-pointer"
                        title={item.statName}
                      >
                        {isAdding ? "불러오는 중..." : item.statName}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleStarStat(item.statCode)}
                        aria-label="즐겨찾기"
                        className="p-0.5 text-slate-400 hover:text-amber-500 cursor-pointer"
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            item.starred
                              ? "fill-amber-400 text-amber-500"
                              : ""
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeStatHistory(item.statCode)}
                        aria-label="이력 삭제"
                        className="p-0.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {filteredIndicators.map((item) => {
              const selIdx = selectedIds.indexOf(item.id);
              const isSelected = selIdx !== -1;
              const TrendIcon =
                item.trend === "up"
                  ? ArrowUpRight
                  : item.trend === "down"
                  ? ArrowDownRight
                  : Minus;
              const trendColor =
                item.trend === "up"
                  ? "text-rose-600 bg-rose-50"
                  : item.trend === "down"
                  ? "text-blue-600 bg-blue-50"
                  : "text-slate-600 bg-slate-100";

              return (
                <div
                  key={item.id}
                  onClick={() => toggleIndicator(item.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      toggleIndicator(item.id);
                    }
                  }}
                  className={`text-left rounded-xl border p-3.5 transition-all cursor-pointer ${
                    isSelected
                      ? SELECT_BORDER_STYLES[selIdx % SELECT_BORDER_STYLES.length]
                      : "border-slate-200/90 bg-slate-50/60 hover:border-indigo-200"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700">
                      {item.name}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      {isSelected ? (
                        <span
                          className={`inline-flex items-center justify-center w-4 h-4 rounded-full text-[10px] ${
                            SELECT_BADGE_COLORS[
                              selIdx % SELECT_BADGE_COLORS.length
                            ]
                          }`}
                        >
                          <Check className="w-2.5 h-2.5" />
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">
                          {item.date}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedIds((prev) =>
                            prev.filter((id) => id !== item.id)
                          );
                          onRemoveIndicator(item.id);
                        }}
                        aria-label={`${item.name} 카드 삭제`}
                        title="카드 삭제"
                        className="p-0.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 flex items-baseline gap-1.5 tabular-nums">
                    <span className="text-xl font-bold text-slate-900 tracking-tight">
                      {item.value}
                    </span>
                    <span className="text-xs font-medium text-slate-500">
                      {item.unit}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2 tabular-nums">
                    <span
                      className={`inline-flex items-center gap-0.5 text-[11px] font-medium px-1.5 py-0.5 rounded-md ${trendColor}`}
                    >
                      <TrendIcon className="w-3 h-3" />
                      {item.change}
                    </span>
                    <span className="text-[11px] text-slate-400 truncate">
                      {item.description}
                    </span>
                  </div>
                </div>
              );
            })}

            {/* 검색 시 한국은행 ECOS 관련 통계표도 같은 카드 그리드 형태로 나열 */}
            {ecosSuggestions
              .filter(
                (t) =>
                  !indicators.some((ind) => ind.id === `ecos-${t.statCode}`)
              )
              .map((t) => {
                const isAdding = addingCode === t.statCode;
                const cleanTitle = t.statName.replace(/^[0-9.]+\s*/, "").trim();
                return (
                  <button
                    key={t.statCode}
                    type="button"
                    disabled={isAdding}
                    onClick={() => handleSelectEcosTable(t)}
                    className="text-left rounded-xl border border-dashed border-indigo-200 bg-indigo-50/20 hover:bg-indigo-50/60 hover:border-indigo-400 p-3.5 transition-all cursor-pointer disabled:opacity-60 flex flex-col justify-between"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800 line-clamp-2">
                        {cleanTitle}
                      </span>
                      <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-indigo-100 text-indigo-600 shrink-0">
                        {isAdding ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Plus className="w-3 h-3" />
                        )}
                      </span>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2 text-[11px]">
                      <span className="px-1.5 py-0.5 rounded bg-white border border-indigo-200 text-indigo-600 font-medium">
                        ECOS 통계표
                      </span>
                      <span className="text-slate-400">클릭해 불러오기</span>
                    </div>
                  </button>
                );
              })}
          </div>

          {/* 선택된 1~4개 지표의 인터랙티브 비교 그래프 */}
          {selectedIndicators.length > 0 && (
            <IndicatorChart indicators={selectedIndicators} />
          )}
        </div>
      )}
    </section>
  );
}
