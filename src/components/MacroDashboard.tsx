"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FALLBACK_INDICATORS } from "@/data/fallbackIndicators";
import { MACRO_CATEGORIES, SAMPLE_NEWS } from "@/data/sampleNews";
import {
  AnalysisHistoryItem,
  IndicatorsResponse,
  KnowledgeLevel,
  MacroCategory,
  MacroIndicator,
  MultiLevelAnalysisResult,
} from "@/types/macro";
import IndicatorBar, { IndicatorRange } from "./IndicatorBar";
import AnalysisView from "./AnalysisView";
import TodayIssuesPanel from "./TodayIssuesPanel";
import CentralBankPanel from "./CentralBankPanel";
import { SupabaseReportFile } from "@/app/api/supabase-reports/route";
import {
  Building2,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  Globe,
  Landmark,
  Loader2,
  Moon,
  Newspaper,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Sparkles,
  Sun,
  Trash2,
} from "lucide-react";

const STORAGE_KEY = "macrolens_analysis_history_v1";

const CATEGORY_ICONS: Record<MacroCategory, typeof Building2> = {
  domestic: Building2,
  global: Globe,
  inflation: Receipt,
  realestate: Landmark,
  bok: Landmark,
  fed: Globe,
};

const US_QUERY_MAP: Record<string, string> = {
  "fed-speech": "Federal Reserve Powell FOMC speech",
  "us-growth": "US GDP economic growth",
  "us-export": "US trade balance exports tariffs",
  "us-construction": "US housing starts construction spending",
  "us-consumption": "US retail sales consumer sentiment",
  "us-employment": "US jobs report unemployment nonfarm payrolls",
  "us-prices": "US CPI inflation PCE",
  "us-rates": "US Federal Reserve interest rates Treasury yield",
  "us-markets": "Nasdaq S&P 500 US bond market dollar",
  domestic: "South Korea economy Bank of Korea",
  global: "US economy Federal Reserve markets",
  inflation: "US inflation CPI oil prices",
  realestate: "US financial stability housing market credit",
};

export default function MacroDashboard() {
  const [indicators, setIndicators] =
    useState<MacroIndicator[]>(FALLBACK_INDICATORS);
  const [indicatorSource, setIndicatorSource] = useState<"ECOS" | "FALLBACK">(
    "FALLBACK"
  );
  const [indicatorNotice, setIndicatorNotice] = useState<string | undefined>();
  const [indicatorRange, setIndicatorRange] = useState<IndicatorRange>("1y");
  const [customStart, setCustomStart] = useState("2025-01");
  const [customEnd, setCustomEnd] = useState("2026-12");
  const [useCustomDate, setUseCustomDate] = useState(false);
  const [loadingIndicators, setLoadingIndicators] = useState(true);

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [darkMode, setDarkMode] = useState(false);
  const analysisResultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.documentElement.classList.toggle("dark-theme", darkMode);
  }, [darkMode]);

  const scrollToResult = () => {
    setTimeout(() => {
      analysisResultRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 150);
  };
  const [activeCategory, setActiveCategory] =
    useState<MacroCategory>("domestic");
  const [activeSubItem, setActiveSubItem] = useState<string | null>(null);
  const [expandedCategories, setExpandedCategories] = useState<
    Record<string, boolean>
  >({ domestic: false, global: false, realestate: false });
  const [expandedSubGroups, setExpandedSubGroups] = useState<
    Record<string, boolean>
  >({ "us-economy": false });
  const [showManualInput, setShowManualInput] = useState(false);
  const [newsText, setNewsText] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [apiNotice, setApiNotice] = useState<string | null>(null);

  const [activeResult, setActiveResult] =
    useState<MultiLevelAnalysisResult | null>(null);
  const [activeMode, setActiveMode] = useState<"LIVE" | "DEMO">("LIVE");
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);
  const [level, setLevel] = useState<KnowledgeLevel>("intermediate");

  const [history, setHistory] = useState<AnalysisHistoryItem[]>([]);

  const fetchIndicators = useCallback(async () => {
    setLoadingIndicators(true);
    try {
      const qs = useCustomDate
        ? `start=${encodeURIComponent(customStart)}&end=${encodeURIComponent(
            customEnd
          )}`
        : `range=${indicatorRange}`;
      const res = await fetch(`/api/indicators?${qs}`);
      if (!res.ok) throw new Error("지표 조회 실패");
      const data = (await res.json()) as IndicatorsResponse;
      setIndicators((prev) => {
        const customAdded = prev.filter((p) => p.id.startsWith("ecos-"));
        return [...data.indicators, ...customAdded];
      });
      setIndicatorSource(data.source);
      setIndicatorNotice(data.notice);
    } catch {
      setIndicators(FALLBACK_INDICATORS);
      setIndicatorSource("FALLBACK");
      setIndicatorNotice("지표 API 연결에 실패해 예시 데이터를 표시합니다.");
    } finally {
      setLoadingIndicators(false);
    }
  }, [indicatorRange, useCustomDate, customStart, customEnd]);

  useEffect(() => {
    fetchIndicators();
  }, [fetchIndicators]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as AnalysisHistoryItem[];
        if (Array.isArray(parsed)) {
          setHistory(parsed);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const persistHistory = (next: AnalysisHistoryItem[]) => {
    setHistory(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const findSubItemPath = (
    catId: MacroCategory,
    subId: string | null
  ): { label: string; hint: string } | null => {
    if (!subId) return null;
    const cat = MACRO_CATEGORIES.find((c) => c.id === catId);
    if (!cat?.subItems) return null;
    for (const sub of cat.subItems) {
      if (sub.id === subId) return { label: sub.label, hint: sub.hint };
      if (sub.children) {
        const child = sub.children.find((ch) => ch.id === subId);
        if (child) {
          return {
            label: `${sub.label} > ${child.label}`,
            hint: child.hint,
          };
        }
      }
    }
    return null;
  };

  const runAnalysis = async (targetText: string) => {
    const trimmed = targetText.trim();
    if (!trimmed || trimmed.length < 20) {
      setError(
        "분석할 경제 뉴스 본문을 20자 이상 입력하거나 실시간 뉴스를 선택해 주세요."
      );
      return;
    }

    setNewsText(trimmed);
    setAnalyzing(true);
    setError(null);
    setApiNotice(null);

    try {
      const currentCategoryMeta = MACRO_CATEGORIES.find(
        (c) => c.id === activeCategory
      );
      const currentSubMeta = findSubItemPath(activeCategory, activeSubItem);
      const categoryLabel = currentSubMeta
        ? `${currentCategoryMeta?.label} > ${currentSubMeta.label} (${currentSubMeta.hint})`
        : currentCategoryMeta?.label;

      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          newsText: trimmed,
          indicators,
          categoryLabel,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "분석 요청 중 오류가 발생했습니다.");
      }

      const result = data.result as MultiLevelAnalysisResult;
      const mode = (data.mode as "LIVE" | "DEMO") || "LIVE";

      setActiveResult(result);
      setActiveMode(mode);
      if (data.notice) setApiNotice(data.notice);
      scrollToResult();

      const newItem: AnalysisHistoryItem = {
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        category: activeCategory,
        newsText: trimmed,
        indicatorsSnapshot: indicators,
        result,
        mode,
      };
      setActiveHistoryId(newItem.id);
      persistHistory([newItem, ...history].slice(0, 20));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "분석 중 오류가 발생했습니다."
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleAnalyze = () => runAnalysis(newsText);

  const runDocAnalysis = async (
    file: File,
    bank: "bok" | "fed",
    prevFile?: File | null
  ) => {
    setAnalyzing(true);
    setError(null);
    setApiNotice(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      if (prevFile) formData.append("prevFile", prevFile);
      formData.append("bank", bank);
      formData.append("indicators", JSON.stringify(indicators));

      const res = await fetch("/api/analyze-doc", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "문서 분석 중 오류가 발생했습니다.");
      }

      const result = data.result as MultiLevelAnalysisResult;
      const mode = (data.mode as "LIVE" | "DEMO") || "LIVE";

      setActiveResult(result);
      setActiveMode(mode);

      const newItem: AnalysisHistoryItem = {
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        category: bank,
        newsText: `[PDF 문서 분석] ${file.name}`,
        indicatorsSnapshot: indicators,
        result,
        mode,
      };
      setActiveHistoryId(newItem.id);
      persistHistory([newItem, ...history].slice(0, 20));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "문서 분석 중 오류가 발생했습니다."
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const runSupabaseDocAnalysis = async (
    main: SupabaseReportFile,
    prev?: SupabaseReportFile | null
  ) => {
    setAnalyzing(true);
    setError(null);
    setApiNotice(null);

    try {
      const res = await fetch("/api/supabase-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bucket: main.bucket,
          fileName: main.name,
          prevBucket: prev?.bucket,
          prevFileName: prev?.name,
          indicators,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "클라우드 문서 분석 중 오류가 발생했습니다.");
      }

      const result = data.result as MultiLevelAnalysisResult;
      setActiveResult(result);
      setActiveMode("LIVE");
      scrollToResult();

      const newItem: AnalysisHistoryItem = {
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        category: "bok",
        newsText: prev
          ? `[클라우드 비교] ${main.name} vs ${prev.name}`
          : `[클라우드 PDF] ${main.name}`,
        indicatorsSnapshot: indicators,
        result,
        mode: "LIVE",
      };
      setActiveHistoryId(newItem.id);
      persistHistory([newItem, ...history].slice(0, 20));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "클라우드 문서 분석 중 오류가 발생했습니다."
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSelectHistory = (item: AnalysisHistoryItem) => {
    if (item.category) setActiveCategory(item.category);
    setNewsText(item.newsText);
    setActiveResult(item.result);
    setActiveMode(item.mode);
    setActiveHistoryId(item.id);
    setError(null);
    setApiNotice(null);
  };

  const handleDeleteHistory = (id: string) => {
    const next = history.filter((item) => item.id !== id);
    persistHistory(next);
    if (activeHistoryId === id) {
      setActiveHistoryId(null);
    }
  };

  const currentCategoryMeta =
    MACRO_CATEGORIES.find((c) => c.id === activeCategory) ??
    MACRO_CATEGORIES[0];
  const currentSubMeta = findSubItemPath(activeCategory, activeSubItem);
  const filteredSamples = SAMPLE_NEWS.filter(
    (s) => s.macroCategory === activeCategory
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      {/* 접었다 폈다 가능 + 스크롤 따라오는 좌측 사이드바 */}
      {sidebarOpen && (
        <aside className="w-full lg:w-72 xl:w-80 shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto flex flex-col">
          {/* 브랜드 헤더 */}
          <div className="px-5 py-5 border-b border-slate-100 flex items-start justify-between gap-2">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-full mb-2">
                <Sparkles className="w-3 h-3" />
                AI 거시경제 분석
              </div>
              <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
                MacroLens
              </h1>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                거시지표 기반 경제 뉴스 다차원 분석 대시보드
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              title="사이드바 접기"
              aria-label="사이드바 접기"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>

        {/* 4파트 사이드 메뉴 */}
        <nav
          aria-label="거시경제 카테고리 메뉴"
          className="p-3 border-b border-slate-100"
        >
          <div className="px-2.5 pt-1 pb-2 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            경제 분야 메뉴
          </div>
          <ul className="space-y-1">
            {MACRO_CATEGORIES.map((cat) => {
              const Icon = CATEGORY_ICONS[cat.id];
              const isSelected = activeCategory === cat.id;
              const hasSubs = Boolean(cat.subItems && cat.subItems.length > 0);
              const isExpanded = hasSubs && Boolean(expandedCategories[cat.id]);

              return (
                <li key={cat.id}>
                  <div
                    className={`w-full flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg transition-colors border-l-2 ${
                      isSelected
                        ? "bg-indigo-50/80 text-indigo-700 border-indigo-600"
                        : "text-slate-700 border-transparent hover:bg-slate-100/80"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveCategory(cat.id);
                        setActiveSubItem(null);
                      }}
                      className="flex-1 flex items-start gap-3 px-1.5 py-1 text-left min-w-0 cursor-pointer"
                    >
                      <Icon
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          isSelected ? "text-indigo-600" : "text-slate-400"
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold">{cat.label}</div>
                        <div
                          className={`text-[11px] truncate ${
                            isSelected ? "text-indigo-500" : "text-slate-400"
                          }`}
                        >
                          {cat.shortDesc}
                        </div>
                      </div>
                    </button>

                    {hasSubs && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedCategories((prev) => ({
                            ...prev,
                            [cat.id]: !prev[cat.id],
                          }))
                        }
                        aria-label={`${cat.label} 하위 메뉴 ${
                          isExpanded ? "접기" : "열기"
                        }`}
                        className={`p-1.5 rounded-md shrink-0 transition-colors cursor-pointer ${
                          isSelected
                            ? "hover:bg-indigo-100 text-indigo-600"
                            : "hover:bg-slate-200/80 text-slate-400"
                        }`}
                      >
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4" />
                        ) : (
                          <ChevronRight className="w-4 h-4" />
                        )}
                      </button>
                    )}
                  </div>

                  {hasSubs && isExpanded && (
                    <ul className="mt-1.5 ml-4 pl-3 border-l border-slate-200 space-y-1">
                      {cat.subItems!.map((sub) => {
                        const hasChildren = Boolean(
                          sub.children && sub.children.length > 0
                        );
                        const isSubExpanded =
                          hasChildren && Boolean(expandedSubGroups[sub.id]);
                        const subActive =
                          activeCategory === cat.id && activeSubItem === sub.id;

                        return (
                          <li key={sub.id}>
                            <div
                              className={`w-full flex items-center justify-between gap-1 rounded-lg transition-colors ${
                                subActive
                                  ? "bg-indigo-50 text-indigo-700 font-semibold"
                                  : "text-slate-600 hover:bg-slate-100"
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveCategory(cat.id);
                                  setActiveSubItem(sub.id);
                                }}
                                className="flex-1 flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs text-left cursor-pointer"
                              >
                                <span className="font-medium">{sub.label}</span>
                                {!hasChildren && (
                                  <span
                                    className={`text-[10px] ${
                                      subActive
                                        ? "text-indigo-500"
                                        : "text-slate-400"
                                    }`}
                                  >
                                    {sub.hint}
                                  </span>
                                )}
                              </button>

                              {hasChildren && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedSubGroups((prev) => ({
                                      ...prev,
                                      [sub.id]: !prev[sub.id],
                                    }))
                                  }
                                  aria-label={`${sub.label} 하위 메뉴 ${
                                    isSubExpanded ? "접기" : "열기"
                                  }`}
                                  className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 shrink-0 cursor-pointer"
                                >
                                  {isSubExpanded ? (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronRight className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              )}
                            </div>

                            {hasChildren && isSubExpanded && (
                              <ul className="mt-1 ml-3 pl-2.5 border-l border-slate-200 space-y-1">
                                {sub.children!.map((child) => {
                                  const childActive =
                                    activeCategory === cat.id &&
                                    activeSubItem === child.id;
                                  return (
                                    <li key={child.id}>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveCategory(cat.id);
                                          setActiveSubItem(child.id);
                                        }}
                                        className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                                          childActive
                                            ? "bg-indigo-50 text-indigo-700 font-semibold"
                                            : "text-slate-600 hover:bg-slate-100"
                                        }`}
                                      >
                                        <span>{child.label}</span>
                                        <span
                                          className={`text-[10px] ${
                                            childActive
                                              ? "text-indigo-500"
                                              : "text-slate-400"
                                          }`}
                                        >
                                          {child.hint}
                                        </span>
                                      </button>
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>

          {/* 중앙은행 전문 분석 사이드바 툴 */}
          <div className="mt-4 pt-3 border-t border-slate-100">
            <div className="px-2.5 pb-2 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              중앙은행 전문 분석
            </div>
            <ul className="space-y-1">
              {[
                {
                  id: "bok" as MacroCategory,
                  label: "한국은행 분석",
                  desc: "금통위 의사록 · 통화신용정책보고서",
                  Icon: Landmark,
                },
                {
                  id: "fed" as MacroCategory,
                  label: "FED 분석",
                  desc: "FOMC 의사록 · 연준 공식 피드",
                  Icon: Globe,
                },
              ].map((tool) => {
                const isSelected = activeCategory === tool.id;
                const ToolIcon = tool.Icon;
                return (
                  <li key={tool.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveCategory(tool.id);
                        setActiveSubItem(null);
                      }}
                      className={`w-full flex items-start gap-3 px-3 py-2.5 rounded-lg text-left transition-colors border-l-2 cursor-pointer ${
                        isSelected
                          ? "bg-indigo-50/80 text-indigo-700 border-indigo-600"
                          : "text-slate-700 border-transparent hover:bg-slate-100/80"
                      }`}
                    >
                      <ToolIcon
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          isSelected ? "text-indigo-600" : "text-slate-400"
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold">{tool.label}</div>
                        <div
                          className={`text-[11px] truncate ${
                            isSelected ? "text-indigo-500" : "text-slate-400"
                          }`}
                        >
                          {tool.desc}
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </nav>

        {/* 히스토리 보관함 */}
        <div className="p-4 flex-1">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-slate-500" />
              <h2 className="font-semibold text-xs text-slate-700 uppercase tracking-wider">
                분석 히스토리 ({history.length})
              </h2>
            </div>
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  persistHistory([]);
                  setActiveHistoryId(null);
                }}
                className="text-xs text-slate-400 hover:text-rose-600 cursor-pointer"
              >
                전체 삭제
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              아직 저장된 분석 기록이 없습니다.
              <br />
              뉴스를 분석하면 이곳에 자동 보관됩니다.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {history.map((item) => {
                const isActive = item.id === activeHistoryId;
                return (
                  <li
                    key={item.id}
                    className={`group py-2.5 px-2 rounded-lg transition-colors ${
                      isActive ? "bg-indigo-50/70" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleSelectHistory(item)}
                        className="text-left flex-1 min-w-0 cursor-pointer"
                      >
                        <p className="text-xs font-semibold text-slate-800 line-clamp-2">
                          {item.result.headline}
                        </p>
                        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400 tabular-nums">
                          <span>
                            {new Date(item.createdAt).toLocaleString("ko-KR", {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                          <span>·</span>
                          <span>{item.mode === "LIVE" ? "AI" : "데모"}</span>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteHistory(item.id)}
                        aria-label="기록 삭제"
                        className="text-slate-400 hover:text-rose-600 p-1 opacity-70 group-hover:opacity-100 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        </aside>
      )}

      {/* 우측 메인 대시보드 영역 */}
      <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* 상단 메뉴 토글 바 */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSidebarOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-indigo-300 text-xs font-semibold text-slate-700 hover:text-indigo-600 shadow-2xs transition-colors cursor-pointer"
            >
              {sidebarOpen ? (
                <>
                  <PanelLeftClose className="w-4 h-4" />
                  메뉴 접기
                </>
              ) : (
                <>
                  <PanelLeftOpen className="w-4 h-4" />
                  메뉴 열기
                </>
              )}
            </button>
            {!sidebarOpen && (
              <span className="text-sm font-bold text-slate-800">
                MacroLens · {currentCategoryMeta.label}
                {currentSubMeta ? ` > ${currentSubMeta.label}` : ""}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setDarkMode((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-indigo-300 text-xs font-semibold text-slate-700 hover:text-indigo-600 shadow-2xs transition-colors cursor-pointer"
          >
            {darkMode ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-500" />
                라이트 모드
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-indigo-500" />
                다크 모드
              </>
            )}
          </button>
        </div>

        {/* 분석 진행 중 배너 */}
        {analyzing && (
          <div className="rounded-xl bg-slate-900 text-white px-4 py-3 shadow-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium">
              <Loader2 className="w-4 h-4 animate-spin shrink-0 text-indigo-400" />
              <span>
                AI 이코노미스트가 거시경제 지표와 원문을 바탕으로 입문·중급·심화
                다차원 리포트를 작성 중입니다...
              </span>
            </div>
            <span className="text-[11px] text-slate-400 shrink-0 hidden sm:inline">
              완료 시 결과로 자동 이동
            </span>
          </div>
        )}

        {/* 상단 거시경제 지표 바 */}
        <IndicatorBar
          indicators={indicators}
          source={indicatorSource}
          notice={indicatorNotice}
          loading={loadingIndicators}
          range={indicatorRange}
          customStart={customStart}
          customEnd={customEnd}
          onRangeChange={(r) => {
            setUseCustomDate(false);
            setIndicatorRange(r);
          }}
          onCustomDateApply={(s, e) => {
            setCustomStart(s);
            setCustomEnd(e);
            setUseCustomDate(true);
          }}
          onAddIndicator={(newInd) => {
            setIndicators((prev) => {
              const exists = prev.some((item) => item.id === newInd.id);
              return exists
                ? prev.map((item) => (item.id === newInd.id ? newInd : item))
                : [...prev, newInd];
            });
          }}
          onRemoveIndicator={(id) => {
            setIndicators((prev) => prev.filter((item) => item.id !== id));
          }}
          onRefresh={fetchIndicators}
        />

        {/* 중앙은행 전문 분석(한국은행 / FED) 또는 오늘의 실시간 뉴스 */}
        {activeCategory === "bok" || activeCategory === "fed" ? (
          <CentralBankPanel
            bank={activeCategory}
            analyzing={analyzing}
            onAnalyzeText={(text) => runAnalysis(text)}
            onAnalyzeFile={(file, bank, prev) =>
              runDocAnalysis(file, bank, prev)
            }
            onAnalyzeSupabaseFile={(main, prev) =>
              runSupabaseDocAnalysis(main, prev)
            }
          />
        ) : (
          <TodayIssuesPanel
            sectionTitle={
              currentSubMeta
                ? `${currentCategoryMeta.label} · ${currentSubMeta.label}`
                : currentCategoryMeta.label
            }
            krQuery={
              currentSubMeta
                ? `${currentCategoryMeta.label} ${currentSubMeta.label.replace(
                    " > ",
                    " "
                  )} 경제`
                : `${currentCategoryMeta.label} 경제 뉴스`
            }
            usQuery={
              (activeSubItem && US_QUERY_MAP[activeSubItem]) ||
              US_QUERY_MAP[activeCategory] ||
              "US economy markets"
            }
            defaultRegion={activeCategory === "global" ? "US" : "KR"}
            analyzing={analyzing}
            onAnalyzeText={(text) => runAnalysis(text)}
          />
        )}

        {error && (
          <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3">
            {error}
          </p>
        )}

        {apiNotice && (
          <p className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
            {apiNotice}
          </p>
        )}

        {/* 분석 결과 영역 */}
        {activeResult && (
          <div ref={analysisResultRef} className="scroll-mt-6">
            <AnalysisView
              result={activeResult}
              level={level}
              onLevelChange={setLevel}
              mode={activeMode}
            />
          </div>
        )}

        {/* 직접 기사 본문 입력 (접기/펼치기 보조 패널) */}
        <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs">
          <button
            type="button"
            onClick={() => setShowManualInput((prev) => !prev)}
            className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <Newspaper className="w-4 h-4 text-slate-500" />
              <span className="font-semibold text-sm text-slate-800">
                직접 기사 본문 붙여넣어 분석하기 (선택)
              </span>
            </div>
            {showManualInput ? (
              <ChevronDown className="w-4 h-4 text-slate-400" />
            ) : (
              <ChevronRight className="w-4 h-4 text-slate-400" />
            )}
          </button>

          {showManualInput && (
            <div className="mt-4 pt-4 border-t border-slate-100 space-y-4">
              {/* 샘플 뉴스 프리셋 버튼 */}
              <div className="flex flex-wrap gap-2">
                {filteredSamples.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => {
                      setNewsText(sample.content);
                      setError(null);
                    }}
                    className="text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 transition-colors cursor-pointer"
                  >
                    [{sample.category}] {sample.title}
                  </button>
                ))}
              </div>

              <textarea
                value={newsText}
                onChange={(e) => setNewsText(e.target.value)}
                rows={5}
                placeholder="원하는 경제 뉴스 기사 본문을 직접 붙여넣어 분석할 수도 있습니다."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 resize-y"
              />

              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-slate-400">
                  {newsText.length}자 입력됨
                </span>
                <button
                  type="button"
                  onClick={handleAnalyze}
                  disabled={analyzing}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-xs transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {analyzing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      거시지표 기반 다차원 분석 중...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      다차원 AI 분석 시작
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* 하단 Footer */}
        <footer className="pt-6 pb-4 border-t border-slate-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500">
          <div className="font-medium text-slate-600">
            © 2026 MacroLens · 제작:{" "}
            <span className="font-bold text-slate-800">202400678 박수철</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="https://www.bok.or.kr"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-indigo-300 hover:text-indigo-600 transition-colors"
            >
              한국은행 (BOK)
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href="https://ecos.bok.or.kr"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-indigo-300 hover:text-indigo-600 transition-colors"
            >
              한국은행 ECOS
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href="https://www.federalreserve.gov"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-indigo-300 hover:text-indigo-600 transition-colors"
            >
              미국 연준 (FED)
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </footer>
      </main>
    </div>
  );
}
