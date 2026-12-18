"use client";

import { useEffect, useState } from "react";
import { KnowledgeLevel, MultiLevelAnalysisResult } from "@/types/macro";
import EconomicDiagram from "./EconomicDiagram";
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  Copy,
  Download,
  FileText,
  Globe,
  History,
  Landmark,
  Loader2,
  MessageSquareText,
  Send,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";

const GLOSSARY_KEY = "macrolens_glossary_v1";

interface DiscussMessage {
  role: "user" | "assistant";
  content: string;
}

interface AnalysisViewProps {
  result: MultiLevelAnalysisResult;
  level: KnowledgeLevel;
  onLevelChange: (level: KnowledgeLevel) => void;
  mode: "LIVE" | "DEMO";
}

const LEVEL_TABS: { id: KnowledgeLevel; label: string; desc: string }[] = [
  { id: "beginner", label: "입문", desc: "쉬운 비유와 핵심 개념" },
  { id: "intermediate", label: "중급", desc: "거시변수 인과관계·시장 흐름" },
  { id: "advanced", label: "심화", desc: "경제학 이론·정책 제약 분석" },
];

export default function AnalysisView({
  result,
  level,
  onLevelChange,
  mode,
}: AnalysisViewProps) {
  const current = result.levels[level];
  const [thought, setThought] = useState("");
  const [messages, setMessages] = useState<DiscussMessage[]>([]);
  const [discussing, setDiscussing] = useState(false);
  const [discussError, setDiscussError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [savedTerms, setSavedTerms] = useState<string[]>([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(GLOSSARY_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as string[];
        if (Array.isArray(parsed)) setSavedTerms(parsed);
      }
    } catch {
      // ignore
    }
  }, []);

  const toggleTermBookmark = (term: string) => {
    setSavedTerms((prev) => {
      const next = prev.includes(term)
        ? prev.filter((t) => t !== term)
        : [term, ...prev].slice(0, 30);
      try {
        localStorage.setItem(GLOSSARY_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const buildReportMarkdown = () => {
    const levelLabel =
      level === "beginner" ? "입문" : level === "intermediate" ? "중급" : "심화";
    return [
      `# ${result.headline} (${levelLabel})`,
      `키워드: ${result.keywords.map((k) => `#${k}`).join(" ")}`,
      "",
      `## 1. 핵심 요약`,
      current.summary,
      "",
      `## 2. 경제적 파급효과`,
      `전이 경로: ${current.transmissionSteps.join(" → ")}`,
      current.rippleEffectDetail,
      ...(current.sectorImpacts ?? []).map(
        (s) => `- **${s.sector} (${s.direction})**: ${s.detail}`
      ),
      "",
      `## 3. 과거 유사 사례`,
      `- 국내(${current.historicalCase.period}): ${current.historicalCase.title} — ${current.historicalCase.description} / 결과: ${current.historicalCase.outcome}`,
      ...(current.globalHistoricalCase
        ? [
            `- 해외(${current.globalHistoricalCase.country}, ${current.globalHistoricalCase.period}): ${current.globalHistoricalCase.title} — ${current.globalHistoricalCase.description} / 결과: ${current.globalHistoricalCase.outcome}`,
          ]
        : []),
      "",
      `## 4. 적용 가능한 경제학 이론 (${current.economicTheory.name})`,
      current.economicTheory.explanation,
      "",
      `## 5. 정부·중앙은행 해석 및 부작용 (${current.policyInterpretation.actor})`,
      `- 의도: ${current.policyInterpretation.intent}`,
      `- 부작용: ${current.policyInterpretation.sideEffects}`,
      ...(current.policyInterpretation.criticalFacts
        ? [`- 비판적 팩트: ${current.policyInterpretation.criticalFacts}`]
        : []),
    ].join("\n");
  };

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(buildReportMarkdown());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleDownloadMarkdown = () => {
    const md = buildReportMarkdown();
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `macrolens-report-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    setMessages([]);
    setThought("");
    setDiscussError(null);
  }, [result.headline]);

  const handleDiscuss = async () => {
    const trimmed = thought.trim();
    if (!trimmed) return;
    setDiscussing(true);
    setDiscussError(null);

    const nextHistory: DiscussMessage[] = [
      ...messages,
      { role: "user", content: trimmed },
    ];
    setMessages(nextHistory);
    setThought("");

    try {
      const res = await fetch("/api/discuss", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          headline: result.headline,
          summary: current.summary,
          userThought: trimmed,
          history: messages,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "피드백 생성 실패");
      setMessages([
        ...nextHistory,
        { role: "assistant", content: data.reply as string },
      ]);
    } catch (err) {
      setDiscussError(
        err instanceof Error ? err.message : "오류가 발생했습니다."
      );
    } finally {
      setDiscussing(false);
    }
  };

  const sentimentStyle =
    result.sentiment === "긍정적"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : result.sentiment === "부정적"
      ? "bg-rose-50 text-rose-700 border-rose-200"
      : result.sentiment === "복합적"
      ? "bg-violet-50 text-violet-700 border-violet-200"
      : "bg-slate-100 text-slate-700 border-slate-200";

  return (
    <div className="space-y-5">
      {/* 헤더 및 지식 수준 토글 */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${sentimentStyle}`}
            >
              영향 톤: {result.sentiment}
            </span>
            <span
              className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${
                mode === "LIVE"
                  ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                  : "bg-amber-50 text-amber-700 border border-amber-200"
              }`}
            >
              {mode === "LIVE" ? "Gemini AI 실시간 분석" : "데모 분석 모드"}
            </span>
          </div>

          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-indigo-300 bg-slate-50 hover:bg-indigo-50 text-xs font-semibold text-slate-700 hover:text-indigo-700 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            md로 다운로드
          </button>
        </div>

        <h3 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">
          {result.headline}
        </h3>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {result.keywords.map((kw) => {
            const bookmarked = savedTerms.includes(kw);
            return (
              <button
                key={kw}
                type="button"
                onClick={() => toggleTermBookmark(kw)}
                title="클릭해 나만의 경제 용어집에 북마크"
                className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
                  bookmarked
                    ? "bg-amber-50 text-amber-800 border-amber-300"
                    : "bg-slate-100 text-slate-700 border-transparent hover:border-slate-300"
                }`}
              >
                <Bookmark
                  className={`w-3 h-3 ${
                    bookmarked ? "fill-amber-400 text-amber-500" : "text-slate-400"
                  }`}
                />
                #{kw}
              </button>
            );
          })}
          {savedTerms.length > 0 && (
            <span className="text-[11px] text-amber-700 ml-1">
              (내 용어집 {savedTerms.length}개 저장됨)
            </span>
          )}
        </div>

        {/* 3단계 토글 탭 */}
        <div className="mt-5 pt-4 border-t border-slate-100">
          <p className="text-xs font-medium text-slate-500 mb-2">
            경제 지식 수준 선택 (즉시 전환)
          </p>
          <div className="grid grid-cols-3 gap-2">
            {LEVEL_TABS.map((tab) => {
              const active = level === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onLevelChange(tab.id)}
                  className={`text-left px-3 py-2.5 rounded-xl border transition-all cursor-pointer ${
                    active
                      ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:border-indigo-300"
                  }`}
                >
                  <div className="font-semibold text-sm">{tab.label}</div>
                  <div
                    className={`text-[11px] mt-0.5 hidden sm:block ${
                      active ? "text-indigo-100" : "text-slate-500"
                    }`}
                  >
                    {tab.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 1. 핵심 요약 */}
      <article className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <FileText className="w-4 h-4" />
          </div>
          <h4 className="font-bold text-slate-900">1. 핵심 요약 (뉴스가 말하는 바)</h4>
        </div>
        <p className="text-sm sm:text-[15px] text-slate-700 leading-relaxed whitespace-pre-line">
          {current.summary}
        </p>
      </article>

      {/* 2. 경제적 파급효과 (단계별 전이 경로) */}
      <article className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <TrendingUp className="w-4 h-4" />
          </div>
          <h4 className="font-bold text-slate-900">
            2. 경제적 파급효과 (단계별 전이 경로)
          </h4>
        </div>

        <div className="flex flex-wrap items-center gap-2 mb-4">
          {current.transmissionSteps.map((step, idx) => (
            <div key={`${step}-${idx}`} className="flex items-center gap-2">
              <div className="px-3 py-2 rounded-xl bg-emerald-50/80 border border-emerald-200 text-xs sm:text-sm font-semibold text-emerald-900">
                <span className="text-emerald-600 mr-1.5">{idx + 1}.</span>
                {step}
              </div>
              {idx < current.transmissionSteps.length - 1 && (
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              )}
            </div>
          ))}
        </div>

        <p className="text-sm sm:text-[15px] text-slate-700 leading-relaxed whitespace-pre-line">
          {current.rippleEffectDetail}
        </p>

        {/* 부문별 다각도 파급효과 */}
        {current.sectorImpacts && current.sectorImpacts.length > 0 && (
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {current.sectorImpacts.map((imp) => {
              const dirColor =
                imp.direction === "상승/확대"
                  ? "bg-rose-50 text-rose-700 border-rose-200"
                  : imp.direction === "하락/위축"
                  ? "bg-blue-50 text-blue-700 border-blue-200"
                  : "bg-slate-100 text-slate-700 border-slate-200";
              return (
                <div
                  key={imp.sector}
                  className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs font-bold text-slate-900">
                      {imp.sector}
                    </span>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${dirColor}`}
                    >
                      {imp.direction}
                    </span>
                  </div>
                  <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed">
                    {imp.detail}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </article>

      {/* 3. 과거 유사 사례 및 당시 전개 (국내 + 해외 비교) */}
      <article className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
            <History className="w-4 h-4" />
          </div>
          <h4 className="font-bold text-slate-900">
            3. 과거 유사 사례 및 당시 전개 (국내 · 해외 비교)
          </h4>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="rounded-xl bg-amber-50/50 border border-amber-200/70 p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-amber-800 bg-white border border-amber-200 px-2 py-0.5 rounded-full">
                🇰🇷 국내 사례 · {current.historicalCase.period}
              </span>
            </div>
            <div className="font-bold text-slate-900 text-sm">
              {current.historicalCase.title}
            </div>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              {current.historicalCase.description}
            </p>
            <div className="pt-2 border-t border-amber-200/60">
              <span className="text-xs font-semibold text-amber-900">
                당시 결과 및 교훈:
              </span>
              <p className="text-xs sm:text-sm text-slate-700 mt-0.5 leading-relaxed">
                {current.historicalCase.outcome}
              </p>
            </div>
          </div>

          {current.globalHistoricalCase && (
            <div className="rounded-xl bg-sky-50/50 border border-sky-200/70 p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-800 bg-white border border-sky-200 px-2 py-0.5 rounded-full">
                  <Globe className="w-3 h-3" />
                  {current.globalHistoricalCase.country} 사례 ·{" "}
                  {current.globalHistoricalCase.period}
                </span>
              </div>
              <div className="font-bold text-slate-900 text-sm">
                {current.globalHistoricalCase.title}
              </div>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                {current.globalHistoricalCase.description}
              </p>
              <div className="pt-2 border-t border-sky-200/60">
                <span className="text-xs font-semibold text-sky-900">
                  결과 및 시사점:
                </span>
                <p className="text-xs sm:text-sm text-slate-700 mt-0.5 leading-relaxed">
                  {current.globalHistoricalCase.outcome}
                </p>
              </div>
            </div>
          )}
        </div>
      </article>

      {/* 4. 적용 가능한 경제학 이론 프레임 + 그래프 */}
      <article className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-8 h-8 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center">
            <BookOpen className="w-4 h-4" />
          </div>
          <h4 className="font-bold text-slate-900">
            4. 적용 가능한 경제학 이론 프레임 (그래프 해설)
          </h4>
        </div>
        <div className="inline-block text-xs sm:text-sm font-bold text-violet-800 bg-violet-50 border border-violet-200 px-3 py-1 rounded-lg mb-2">
          {current.economicTheory.name}
        </div>
        {current.economicTheory.diagram && (
          <div
            className={
              current.economicTheory.secondaryDiagram
                ? "grid grid-cols-1 lg:grid-cols-2 gap-3"
                : ""
            }
          >
            <EconomicDiagram spec={current.economicTheory.diagram} />
            {current.economicTheory.secondaryDiagram && (
              <EconomicDiagram spec={current.economicTheory.secondaryDiagram} />
            )}
          </div>
        )}
        <p className="text-sm sm:text-[15px] text-slate-700 leading-relaxed whitespace-pre-line">
          {current.economicTheory.explanation}
        </p>
      </article>

      {/* 5. 정부·중앙은행 행동 해석 및 부작용 (비판적 팩트 + 출처) */}
      <article className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
            <Landmark className="w-4 h-4" />
          </div>
          <h4 className="font-bold text-slate-900">
            5. 정부·중앙은행 행동 해석 및 부작용
          </h4>
        </div>

        <div className="space-y-3 text-sm sm:text-[15px]">
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4">
            <span className="text-xs font-semibold text-sky-700 uppercase">
              정책 주체 · 의도 ({current.policyInterpretation.actor})
            </span>
            <p className="text-slate-700 mt-1.5 leading-relaxed whitespace-pre-line">
              {current.policyInterpretation.intent}
            </p>
          </div>

          <div className="rounded-xl bg-rose-50/50 border border-rose-200/70 p-4">
            <span className="text-xs font-semibold text-rose-700 uppercase">
              예상 부작용 및 정책 딜레마
            </span>
            <p className="text-slate-700 mt-1.5 leading-relaxed whitespace-pre-line">
              {current.policyInterpretation.sideEffects}
            </p>
          </div>

          {current.policyInterpretation.criticalFacts && (
            <div className="rounded-xl bg-amber-50/60 border border-amber-200/80 p-4">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900 mb-1.5">
                <ShieldAlert className="w-4 h-4 text-amber-600" />
                최근 총재·정부 인사 발언 맥락 및 비판적 팩트
              </div>
              <p className="text-slate-700 leading-relaxed whitespace-pre-line">
                {current.policyInterpretation.criticalFacts}
              </p>
              {current.policyInterpretation.sources &&
                current.policyInterpretation.sources.length > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-amber-200/60 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-amber-800">
                      참고 출처:
                    </span>
                    {current.policyInterpretation.sources.map((src) => (
                      <span
                        key={src}
                        className="text-[11px] px-2 py-0.5 rounded-md bg-white border border-amber-200 text-slate-600"
                      >
                        {src}
                      </span>
                    ))}
                  </div>
                )}
            </div>
          )}
        </div>
      </article>

      {/* 6. 나의 경제 생각 정리 & AI 이코노미스트 토론 */}
      <article className="bg-white border-2 border-indigo-100 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
            <MessageSquareText className="w-4 h-4" />
          </div>
          <div>
            <h4 className="font-bold text-slate-900">
              6. 나의 생각 정리 & AI 이코노미스트 의견 묻기
            </h4>
            <p className="text-xs text-slate-500">
              내 생각을 적고 질문하면, 타당한 포인트·놓치기 쉬운 반대 시각(반론)·심화 질문을 피드백해 드립니다.
            </p>
          </div>
        </div>

        {messages.length > 0 && (
          <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`rounded-xl p-3.5 text-sm leading-relaxed whitespace-pre-line ${
                  msg.role === "user"
                    ? "bg-indigo-600 text-white ml-8"
                    : "bg-slate-50 border border-slate-200 text-slate-800 mr-4"
                }`}
              >
                <div
                  className={`text-[11px] font-bold mb-1 ${
                    msg.role === "user" ? "text-indigo-200" : "text-indigo-700"
                  }`}
                >
                  {msg.role === "user" ? "나의 생각" : "AI 이코노미스트 피드백"}
                </div>
                {msg.content}
              </div>
            ))}
          </div>
        )}

        {discussError && (
          <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
            {discussError}
          </p>
        )}

        <div className="flex flex-col sm:flex-row gap-2">
          <textarea
            value={thought}
            onChange={(e) => setThought(e.target.value)}
            rows={2}
            placeholder="예: 나는 수출이 좋아도 내수가 너무 침체되어 있어서 한국은행이 금리를 내려야 한다고 보는데, 내 생각에서 놓친 리스크가 있을까?"
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white p-3 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-400 resize-none"
          />
          <button
            type="button"
            disabled={discussing || !thought.trim()}
            onClick={handleDiscuss}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50 shrink-0"
          >
            {discussing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                피드백 작성 중...
              </>
            ) : (
              <>
                <Send className="w-3.5 h-3.5" />
                의견 묻기
              </>
            )}
          </button>
        </div>
      </article>
    </div>
  );
}
