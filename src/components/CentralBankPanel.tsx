"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CentralBankFeedItem } from "@/app/api/central-bank/route";
import { SupabaseReportFile } from "@/app/api/supabase-reports/route";
import {
  Cloud,
  ExternalLink,
  FileText,
  FileUp,
  GitCompare,
  Landmark,
  Loader2,
  RefreshCw,
  Sparkles,
} from "lucide-react";

interface CentralBankPanelProps {
  bank: "bok" | "fed";
  analyzing: boolean;
  onAnalyzeText: (text: string) => void;
  onAnalyzeFile: (file: File, bank: "bok" | "fed", prevFile?: File | null) => void;
  onAnalyzeSupabaseFile?: (
    main: SupabaseReportFile,
    prev?: SupabaseReportFile | null
  ) => void;
}

function formatCloudFileName(file: SupabaseReportFile): string {
  const base = file.name.replace(/\.pdf$/i, "");
  const m = base.match(/^(?:bok|fed|tongsinbo|gumyoung)?[_-]?(\d{4})[_-](\d+)$/i);
  if (m) {
    const [, year, num] = m;
    if (file.bucket === "reports") return `${year}년 제${num}차 금통위 의사록`;
    if (file.bucket === "tongsinbo") return `${year}년 ${num}월 통화신용정책보고서`;
    if (file.bucket === "gumyoung") return `${year}년 ${num}월 금융안정보고서`;
  }
  return base.replace(/[_-]+/g, " ");
}

export default function CentralBankPanel({
  bank,
  analyzing,
  onAnalyzeText,
  onAnalyzeFile,
  onAnalyzeSupabaseFile,
}: CentralBankPanelProps) {
  const [items, setItems] = useState<CentralBankFeedItem[]>([]);
  const [officialUrl, setOfficialUrl] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [prevFile, setPrevFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const prevFileInputRef = useRef<HTMLInputElement>(null);

  const [cloudFiles, setCloudFiles] = useState<SupabaseReportFile[]>([]);
  const [cloudConnected, setCloudConnected] = useState(false);
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [activeBucket, setActiveBucket] = useState<string>("reports");
  const [compareSelection, setCompareSelection] = useState<SupabaseReportFile[]>([]);

  const isBok = bank === "bok";

  const loadCloudFiles = useCallback(async () => {
    if (!isBok) return;
    setLoadingCloud(true);
    try {
      const res = await fetch("/api/supabase-reports");
      if (res.ok) {
        const data = await res.json();
        setCloudConnected(Boolean(data.connected));
        setCloudFiles(Array.isArray(data.files) ? data.files : []);
      }
    } catch {
      setCloudFiles([]);
    } finally {
      setLoadingCloud(false);
    }
  }, [isBok]);

  useEffect(() => {
    loadCloudFiles();
  }, [loadCloudFiles]);
  const title = isBok ? "한국은행 전문 분석" : "미국 연준(FED) 전문 분석";
  const subtitle = isBok
    ? "금통위 의사록 · 통화신용정책보고서 PDF 업로드 정밀 분석 및 최신 발표 자동 업데이트"
    : "FOMC 의사록(Minutes) · 성명서 PDF 업로드 정밀 분석 및 FED 공식 RSS 자동 업데이트";

  const loadFeed = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/central-bank?bank=${bank}`);
      if (!res.ok) throw new Error("fetch failed");
      const data = await res.json();
      setItems(Array.isArray(data.items) ? data.items : []);
      setOfficialUrl(data.officialUrl || "");
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [bank]);

  useEffect(() => {
    setSelectedFile(null);
    setPrevFile(null);
    loadFeed();
  }, [loadFeed]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      onAnalyzeFile(file, bank, prevFile);
    }
  };

  const handlePrevFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPrevFile(file);
      if (selectedFile) {
        onAnalyzeFile(selectedFile, bank, file);
      }
    }
  };

  const toggleCompareFile = (file: SupabaseReportFile) => {
    setCompareSelection((prev) => {
      const exists = prev.some(
        (f) => f.bucket === file.bucket && f.name === file.name
      );
      if (exists) {
        return prev.filter(
          (f) => !(f.bucket === file.bucket && f.name === file.name)
        );
      }
      if (prev.length >= 2) return [prev[1], file];
      return [...prev, file];
    });
  };

  const filteredCloudFiles =
    activeBucket === "all"
      ? cloudFiles
      : cloudFiles.filter((f) => f.bucket === activeBucket);

  return (
    <div
      className={
        isBok ? "grid grid-cols-1 xl:grid-cols-2 gap-5 items-stretch" : "space-y-5"
      }
    >
      {/* 0. Supabase 클라우드 보관함 (한국은행 분석 전용) */}
      {isBok && (
        <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col gap-4 xl:h-[540px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Cloud className="w-5 h-5 text-emerald-600" />
                <h2 className="font-bold text-slate-900 text-base">
                  Supabase 클라우드 PDF 보관함
                </h2>
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                    cloudConnected
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-slate-100 text-slate-500 border-slate-200"
                  }`}
                >
                  {cloudConnected
                    ? `연결됨 (${cloudFiles.length}개 PDF)`
                    : "연결 대기"}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                올려두신 금통위 의사록 · 통화신용정책보고서 · 금융안정보고서
                PDF를 클릭 한 번으로 분석하거나 2개를 골라 비교할 수 있습니다.
              </p>
            </div>

            <div className="flex items-center gap-2">
              {compareSelection.length === 2 && onAnalyzeSupabaseFile && (
                <button
                  type="button"
                  disabled={analyzing}
                  onClick={() =>
                    onAnalyzeSupabaseFile(
                      compareSelection[0],
                      compareSelection[1]
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  <GitCompare className="w-3.5 h-3.5" />
                  선택한 2개 비교 분석
                </button>
              )}
              <button
                type="button"
                onClick={loadCloudFiles}
                disabled={loadingCloud}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-600 hover:text-indigo-600 hover:border-indigo-200 transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${
                    loadingCloud ? "animate-spin" : ""
                  }`}
                />
                목록 갱신
              </button>
            </div>
          </div>

          {/* 버킷 필터 탭 */}
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: "reports", label: "금통위 의사록" },
              { id: "tongsinbo", label: "통화신용정책보고서" },
              { id: "gumyoung", label: "금융안정보고서" },
              { id: "upload", label: "직접 PDF 업로드" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveBucket(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  activeBucket === tab.id
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeBucket === "upload" ? null : loadingCloud ? (
            <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
              Supabase 보관함 불러오는 중...
            </div>
          ) : !cloudConnected ? (
            <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3.5">
              <code>.env.local</code>에 <code>SUPABASE_URL</code>과{" "}
              <code>SUPABASE_SECRET_KEY</code>를 추가하고 서버를 재시작하면
              올려두신 PDF 목록이 자동으로 표시됩니다.
            </p>
          ) : filteredCloudFiles.length === 0 ? (
            <p className="text-xs text-slate-400 py-5 text-center">
              해당 보관함에 업로드된 PDF가 없습니다.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 border border-slate-200/80 rounded-xl overflow-y-auto flex-1 min-h-0">
              {filteredCloudFiles.map((file) => {
                const isChecked = compareSelection.some(
                  (f) => f.bucket === file.bucket && f.name === file.name
                );
                return (
                  <li
                    key={`${file.bucket}/${file.name}`}
                    className={`p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-colors ${
                      isChecked ? "bg-emerald-50/50" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleCompareFile(file)}
                        aria-label={`${file.name} 비교 선택`}
                        className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                      />
                      <FileText className="w-4 h-4 text-indigo-500 shrink-0" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 shrink-0">
                            {file.bucketLabel}
                          </span>
                          <span
                            className="text-xs font-semibold text-slate-800 truncate"
                            title={file.name}
                          >
                            {formatCloudFileName(file)}
                          </span>
                        </div>
                        {file.size > 0 && (
                          <span className="text-[11px] text-slate-400">
                            {(file.size / 1024 / 1024).toFixed(2)} MB
                          </span>
                        )}
                      </div>
                    </div>

                    {onAnalyzeSupabaseFile && (
                      <button
                        type="button"
                        disabled={analyzing}
                        onClick={() => onAnalyzeSupabaseFile(file, null)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        <Sparkles className="w-3 h-3" />
                        바로 AI 분석
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* 1. PDF / 보고서 업로드 정밀 분석 카드 (FED 분석 또는 '직접 PDF 업로드' 탭 선택 시) */}
      {(!isBok || activeBucket === "upload") && (
        <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Landmark className="w-5 h-5 text-indigo-600" />
              <h2 className="font-bold text-slate-900 text-base">{title}</h2>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                PDF 원문 AI 분석
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">{subtitle}</p>
          </div>

          {officialUrl && (
            <a
              href={officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-600 hover:text-indigo-600 hover:border-indigo-200 transition-colors"
            >
              {isBok ? "한은 의사록 공식 페이지" : "FED FOMC 공식 페이지"}
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        {/* 파일 업로드 박스 (이번 의사록 + 비교용 직전 의사록) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-indigo-200 hover:border-indigo-400 bg-indigo-50/30 hover:bg-indigo-50/60 rounded-xl p-4 text-center transition-colors cursor-pointer"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt"
              onChange={handleFileChange}
              className="hidden"
            />
            <FileUp className="w-6 h-6 text-indigo-600 mx-auto mb-1.5" />
            <p className="text-xs font-bold text-indigo-700 mb-0.5">
              1. 이번 의사록 / 보고서 PDF (필수 · 올리면 자동 분석)
            </p>
            <p className="text-xs text-slate-600 truncate">
              {selectedFile
                ? `${selectedFile.name} (${(
                    selectedFile.size /
                    1024 /
                    1024
                  ).toFixed(2)} MB)`
                : "클릭해 최신 의사록 PDF 업로드"}
            </p>
          </div>

          <div
            onClick={() => prevFileInputRef.current?.click()}
            className="border-2 border-dashed border-slate-200 hover:border-emerald-300 bg-slate-50/70 hover:bg-emerald-50/30 rounded-xl p-4 text-center transition-colors cursor-pointer"
          >
            <input
              ref={prevFileInputRef}
              type="file"
              accept=".pdf,.txt"
              onChange={handlePrevFileChange}
              className="hidden"
            />
            <FileUp className="w-6 h-6 text-emerald-600 mx-auto mb-1.5" />
            <p className="text-xs font-bold text-emerald-700 mb-0.5">
              2. 저번 의사록 PDF (선택 · 변화/톤 비교용)
            </p>
            <p className="text-xs text-slate-500 truncate">
              {prevFile
                ? `${prevFile.name} (${(prevFile.size / 1024 / 1024).toFixed(
                    2
                  )} MB)`
                : "함께 올리면 직전 대비 달라진 점을 자동 비교"}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-slate-400">
            파일을 선택하면 자동으로 AI 분석이 시작됩니다. (최대 18MB)
          </span>
          <button
            type="button"
            disabled={!selectedFile || analyzing}
            onClick={() => {
              if (selectedFile) onAnalyzeFile(selectedFile, bank, prevFile);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
          >
            {analyzing ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                문서 전문 AI 분석 중...
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                다시 분석하기
              </>
            )}
          </button>
        </div>
        </section>
      )}

      {/* 2. 공식 발표 자동 업데이트 피드 */}
      <section
        className={`bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col gap-4 ${
          isBok ? "xl:h-[540px]" : ""
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-slate-900 text-sm sm:text-base">
              {isBok
                ? "한국은행 금통위 의사록 · 보고서 최신 발표 (자동 업데이트)"
                : "FED FOMC 통화정책 · 연준 위원 연설 공식 피드 (자동 업데이트)"}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              직접 파일을 올리지 않아도 최신 공식 발표를 클릭해 바로 AI 분석할
              수 있습니다.
            </p>
          </div>
          <button
            type="button"
            onClick={loadFeed}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-600 hover:text-indigo-600 hover:border-indigo-200 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            피드 새로고침
          </button>
        </div>

        {loading ? (
          <div className="py-10 flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin text-indigo-500" />
            <span>최신 중앙은행 발표를 불러오는 중...</span>
          </div>
        ) : items.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-400">
            불러온 발표가 없습니다. 새로고침을 눌러주세요.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 border border-slate-200/80 rounded-xl overflow-y-auto flex-1 min-h-0">
            {items.map((item) => (
              <li
                key={item.id}
                className="p-3.5 hover:bg-slate-50/90 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700">
                      {item.tag}
                    </span>
                    <span className="text-[11px] font-medium text-slate-500">
                      {item.source}
                    </span>
                    <span className="text-[11px] text-slate-300">·</span>
                    <span className="text-[11px] text-slate-400">
                      {item.pubDate}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-800 leading-snug">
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
                        `[${isBok ? "한국은행" : "미국 연준(FED)"} 공식 발표 분석]\n제목: ${
                          item.title
                        }\n구분: ${item.tag} (${item.pubDate})\n출처: ${
                          item.source
                        }\n\n위 중앙은행 발표의 매파/비둘기파 톤, 기준금리 및 유동성 시그널, 금융시장 파급효과, 과거 유사 사례, 경제학 이론, 정책 의도 및 부작용을 분석해 주세요.`
                      )
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Sparkles className="w-3 h-3" />
                    AI 분석
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
