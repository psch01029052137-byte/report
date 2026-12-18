"use client";

import { useCallback, useEffect, useState } from "react";
import { LiveNewsItem } from "@/app/api/news/route";
import KeywordHeatmap from "./KeywordHeatmap";
import {
  ExternalLink,
  Loader2,
  Newspaper,
  RefreshCw,
  Sparkles,
} from "lucide-react";

interface TodayIssuesPanelProps {
  sectionTitle: string;
  krQuery: string;
  usQuery: string;
  defaultRegion: "KR" | "US";
  analyzing: boolean;
  onAnalyzeText: (text: string) => void;
}

export default function TodayIssuesPanel({
  sectionTitle,
  krQuery,
  usQuery,
  defaultRegion,
  analyzing,
  onAnalyzeText,
}: TodayIssuesPanelProps) {
  const [region, setRegion] = useState<"KR" | "US">(defaultRegion);
  const [items, setItems] = useState<LiveNewsItem[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [hasNaver, setHasNaver] = useState(false);
  const [selectedKeyword, setSelectedKeyword] = useState<{
    keyword: string;
    count: number;
    titles: string[];
  } | null>(null);

  useEffect(() => {
    setRegion(defaultRegion);
  }, [defaultRegion]);

  useEffect(() => {
    setSelectedKeyword(null);
    setPage(1);
  }, [sectionTitle, region]);

  const activeQuery = region === "US" ? usQuery : krQuery;

  const loadNews = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/news?q=${encodeURIComponent(activeQuery)}&region=${region}`
      );
      if (!res.ok) throw new Error("fetch failed");
      const data = await res.json();
      setItems(Array.isArray(data.items) ? data.items : []);
      setHasNaver(Boolean(data.hasNaver));
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [activeQuery, region]);

  useEffect(() => {
    loadNews();
  }, [loadNews]);

  const handleBriefAll = () => {
    if (items.length === 0) return;
    const combined = `[오늘의 ${sectionTitle} 주요 실시간 헤드라인 모음]\n${items
      .slice(0, 8)
      .map((item, idx) => `${idx + 1}. ${item.title} (${item.source})`)
      .join("\n")}\n\n위 오늘의 최신 경제 뉴스 헤드라인들을 종합하여 현재 핵심 이슈와 거시경제 파급효과를 분석해 주세요.`;
    onAnalyzeText(combined);
  };

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Newspaper className="w-5 h-5 text-indigo-600" />
            <h2 className="font-bold text-slate-900 text-base">
              오늘의 {sectionTitle} 실시간 이슈
            </h2>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
              Google 뉴스 연동
            </span>
            {hasNaver && (
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                Naver 뉴스 연동
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            최신 기사 제목을 기반으로 오늘의 핵심 이슈를 한 번에 정리하거나,
            원하는 기사를 클릭해 바로 AI 분석을 실행할 수 있습니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setRegion("KR")}
              className={`px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                region === "KR"
                  ? "bg-white text-indigo-700 shadow-2xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              국내 언론
            </button>
            <button
              type="button"
              onClick={() => setRegion("US")}
              className={`px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                region === "US"
                  ? "bg-white text-indigo-700 shadow-2xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              외신 (US)
            </button>
          </div>

          <button
            type="button"
            onClick={loadNews}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-600 hover:text-indigo-600 hover:border-indigo-200 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            뉴스 새로고침
          </button>
          <button
            type="button"
            onClick={handleBriefAll}
            disabled={analyzing || loading || items.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            {analyzing ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                이슈 정리 중...
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                오늘의 이슈 AI 종합 정리
              </>
            )}
          </button>
        </div>
      </div>

      {/* 최근 7일 핵심 경제 키워드 히트맵 (Finviz 트리맵 스타일) */}
      <KeywordHeatmap
        sectionTitle={sectionTitle}
        query={activeQuery}
        region={region}
        analyzing={analyzing}
        onSelectKeyword={(tile) => {
          setSelectedKeyword({
            keyword: tile.keyword,
            count: tile.count,
            titles: tile.sampleTitles,
          });
          onAnalyzeText(
            `[최근 7일 핵심 경제 키워드 종합 분석: "${tile.keyword}" (${tile.count}건 출현, 톤: ${
              tile.sentiment === "positive"
                ? "긍정"
                : tile.sentiment === "negative"
                ? "부정"
                : "중립"
            })]\n관련 최신 뉴스 헤드라인:\n${tile.sampleTitles
              .map((t, i) => `${i + 1}. ${t}`)
              .join(
                "\n"
              )}\n\n위 각 뉴스에서 어떤 내용을 말하고 있는지 종합적으로 정리하고, '${tile.keyword}' 이슈의 부문별 파급효과(물가·성장·금리·환율), 국내·해외 과거 유사 사례, 경제학 이론 그래프 해설, 정부·중앙은행의 비판적 팩트와 출처를 포함해 분석해 주세요.`
          );
        }}
      />

      {/* 히트맵에서 선택한 키워드의 관련 뉴스 박스 */}
      {selectedKeyword && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-indigo-800">
              선택한 키워드 &apos;{selectedKeyword.keyword}&apos; 관련 뉴스 (
              {selectedKeyword.count}건 중 주요 기사)
            </span>
            <button
              type="button"
              onClick={() => setSelectedKeyword(null)}
              className="text-[11px] text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              닫기
            </button>
          </div>
          <ul className="space-y-1.5">
            {selectedKeyword.titles.map((t, idx) => (
              <li
                key={idx}
                className="text-xs text-slate-800 bg-white border border-indigo-100 rounded-lg px-3 py-2 font-medium"
              >
                {idx + 1}. {t}
              </li>
            ))}
          </ul>
        </div>
      )}

      {loading ? (
        <div className="py-10 flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin text-indigo-500" />
          <span>실시간 경제 뉴스를 불러오는 중...</span>
        </div>
      ) : items.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-400">
          불러온 뉴스가 없습니다. 잠시 후 새로고침을 눌러주세요.
        </div>
      ) : (
        <div className="space-y-2.5">
          <ul className="divide-y divide-slate-100">
            {items.slice((page - 1) * 4, page * 4).map((item) => (
              <li
                key={item.id}
                className="py-3 px-1.5 hover:bg-slate-50/80 rounded-lg transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                      {item.source}
                    </span>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {item.pubDate}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 leading-snug">
                    {item.title}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <a
                    href={item.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-white transition-colors"
                  >
                    원문
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <button
                    type="button"
                    disabled={analyzing}
                    onClick={() =>
                      onAnalyzeText(
                        `[뉴스 제목] ${item.title}\n[출처] ${item.source} (${item.pubDate})\n[분야] ${sectionTitle}\n\n위 경제 뉴스 제목이 의미하는 핵심 배경, 거시경제 파급효과, 과거 유사 사례, 경제학 이론, 정책 해석을 분석해 주세요.`
                      )
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-50/90 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Sparkles className="w-3 h-3" />
                    분석
                  </button>
                </div>
              </li>
            ))}
          </ul>

          {Math.ceil(items.length / 4) > 1 && (
            <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-100 tabular-nums">
              <span>
                총 {items.length}건 중 {(page - 1) * 4 + 1}–
                {Math.min(page * 4, items.length)}건 표시
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:border-slate-300 hover:text-slate-900 disabled:opacity-40 cursor-pointer"
                >
                  이전
                </button>
                <span className="font-semibold text-slate-700 px-1.5">
                  {page} / {Math.ceil(items.length / 4)}
                </span>
                <button
                  type="button"
                  disabled={page >= Math.ceil(items.length / 4)}
                  onClick={() =>
                    setPage((p) => Math.min(Math.ceil(items.length / 4), p + 1))
                  }
                  className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:border-slate-300 hover:text-slate-900 disabled:opacity-40 cursor-pointer"
                >
                  다음
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
