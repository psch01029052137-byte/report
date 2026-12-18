"use client";

import { EconomicDiagramSpec } from "@/types/macro";

interface EconomicDiagramProps {
  spec: EconomicDiagramSpec;
}

export default function EconomicDiagram({ spec }: EconomicDiagramProps) {
  const dx = spec.shiftDirection === "right" ? 40 : -40;

  // 1. 물가 전가 시차 모형 (수입물가 → PPI → CPI 시계열 전이)
  if (spec.type === "pass-through") {
    const isUp = spec.shiftDirection === "right";
    return (
      <div className="my-3 rounded-xl border border-violet-200/80 bg-violet-50/40 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <span className="text-xs font-bold text-violet-900">
            물가 전가 시차 모형 (Exchange Rate / Import Price Pass-Through)
          </span>
          <span className="text-[11px] font-medium text-violet-700 bg-white border border-violet-200 px-2 py-0.5 rounded-full">
            {isUp ? "수입물가 상승 → 시차 후 국내 CPI 상승" : "수입물가 하락 → 시차 후 국내 CPI 안정"}
          </span>
        </div>

        <svg viewBox="0 0 360 210" className="w-full max-w-md mx-auto h-48 select-none">
          <line x1="48" y1="20" x2="48" y2="175" stroke="#475569" strokeWidth="2" />
          <line x1="48" y1="175" x2="335" y2="175" stroke="#475569" strokeWidth="2" />
          <text x="10" y="16" className="fill-slate-600 text-[10px] font-semibold">
            물가 상승률(%)
          </text>
          <text x="72" y="194" className="fill-slate-500 text-[10px]">t (충격)</text>
          <text x="160" y="194" className="fill-slate-500 text-[10px]">t+2~3개월 (PPI)</text>
          <text x="258" y="194" className="fill-slate-500 text-[10px]">t+4~6개월 (CPI)</text>

          {/* 수입물가 선행 곡선 */}
          <path
            d={isUp ? "M 65 145 Q 115 45, 195 65 T 320 85" : "M 65 55 Q 115 150, 195 135 T 320 120"}
            fill="none"
            stroke="#4f46e5"
            strokeWidth="2.6"
          />
          <text x="230" y={isUp ? "52" : "152"} className="fill-indigo-700 text-[10px] font-bold">
            수입물가 (선행)
          </text>

          {/* 국내 소비자물가(CPI) 후행 전이 곡선 */}
          <path
            d={isUp ? "M 65 152 Q 165 145, 225 90 T 320 62" : "M 65 62 Q 165 72, 225 122 T 320 145"}
            fill="none"
            stroke="#e11d48"
            strokeWidth="2.6"
            strokeDasharray="5 3"
          />
          <text x="235" y={isUp ? "108" : "105"} className="fill-rose-600 text-[10px] font-bold">
            국내 CPI (시차 전이)
          </text>
        </svg>

        <p className="text-xs text-violet-900 font-medium text-center mt-1">
          {spec.caption}
        </p>
      </div>
    );
  }

  // 2. UIP 외환시장 모형 (유위험 이자율평형)
  if (spec.type === "uip") {
    return (
      <div className="my-3 rounded-xl border border-violet-200/80 bg-violet-50/40 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <span className="text-xs font-bold text-violet-900">
            국제금융 UIP 외환시장 모형 (유위험 이자율평형)
          </span>
          <span className="text-[11px] font-medium text-violet-700 bg-white border border-violet-200 px-2 py-0.5 rounded-full">
            해외 기대수익률 / 금리차 변화 ({spec.shiftDirection === "right" ? "환율 상승 압력" : "환율 하락 압력"})
          </span>
        </div>

        <svg viewBox="0 0 360 210" className="w-full max-w-md mx-auto h-48 select-none">
          <line x1="48" y1="20" x2="48" y2="178" stroke="#475569" strokeWidth="2" />
          <line x1="48" y1="178" x2="330" y2="178" stroke="#475569" strokeWidth="2" />
          <text x="10" y="16" className="fill-slate-600 text-[10px] font-semibold">
            기대수익률 (R)
          </text>
          <text x="240" y="198" className="fill-slate-600 text-[10px] font-semibold">
            원/달러 환율 (E)
          </text>

          {/* 국내 금리 수평선 (r_KRW) */}
          <line x1="48" y1="102" x2="315" y2="102" stroke="#059669" strokeWidth="2.4" />
          <text x="270" y="96" className="fill-emerald-700 text-[10px] font-bold">
            국내금리 (r)
          </text>

          {/* 기존 해외 기대수익률 곡선 (r* + ΔEe) */}
          <line x1="100" y1="42" x2="250" y2="162" stroke="#94a3b8" strokeWidth="2" strokeDasharray="5 4" />
          <text x="252" y="165" className="fill-slate-400 text-[10px] font-bold">UIP₀</text>

          {/* 이동한 UIP 곡선 */}
          <line x1={100 + dx} y1="42" x2={250 + dx} y2="162" stroke="#4f46e5" strokeWidth="2.8" />
          <text x={252 + dx} y="165" className="fill-indigo-700 text-[10px] font-extrabold">UIP₁</text>

          {/* 균형점 */}
          <circle cx="175" cy="102" r="4" fill="#64748b" />
          <text x="165" y="93" className="fill-slate-500 text-[10px] font-bold">E₀</text>
          <circle cx={175 + dx} cy="102" r="5" fill="#e11d48" />
          <text x={175 + dx - 6} y="92" className="fill-rose-600 text-[11px] font-extrabold">E₁</text>
        </svg>

        <p className="text-xs text-violet-900 font-medium text-center mt-1">
          {spec.caption}
        </p>
      </div>
    );
  }

  // 3. 필립스 곡선 (인플레이션 - 실업률)
  if (spec.type === "phillips") {
    return (
      <div className="my-3 rounded-xl border border-violet-200/80 bg-violet-50/40 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <span className="text-xs font-bold text-violet-900">
            거시경제 필립스 곡선 (Phillips Curve)
          </span>
          <span className="text-[11px] font-medium text-violet-700 bg-white border border-violet-200 px-2 py-0.5 rounded-full">
            단기 필립스 곡선 {spec.shiftDirection === "right" ? "상방 이동 (물가 압력)" : "하방 이동 (물가 안정)"}
          </span>
        </div>

        <svg viewBox="0 0 360 210" className="w-full max-w-md mx-auto h-48 select-none">
          <line x1="48" y1="20" x2="48" y2="178" stroke="#475569" strokeWidth="2" />
          <line x1="48" y1="178" x2="330" y2="178" stroke="#475569" strokeWidth="2" />
          <text x="10" y="16" className="fill-slate-600 text-[10px] font-semibold">
            인플레이션 (π)
          </text>
          <text x="250" y="198" className="fill-slate-600 text-[10px] font-semibold">
            실업률 (u)
          </text>

          {/* 장기 필립스 곡선 (LRPC) */}
          <line x1="175" y1="28" x2="175" y2="178" stroke="#059669" strokeWidth="2.2" strokeDasharray="4 3" />
          <text x="180" y="38" className="fill-emerald-700 text-[10px] font-bold">LRPC (자연실업률)</text>

          {/* 기존 단기 PC */}
          <line x1="95" y1="50" x2="255" y2="160" stroke="#94a3b8" strokeWidth="2" strokeDasharray="5 4" />
          <text x="258" y="162" className="fill-slate-400 text-[10px] font-bold">SRPC₀</text>

          {/* 이동한 단기 PC */}
          <line x1="95" y1={50 - dx * 0.6} x2="255" y2={160 - dx * 0.6} stroke="#4f46e5" strokeWidth="2.8" />
          <text x="258" y={162 - dx * 0.6} className="fill-indigo-700 text-[10px] font-extrabold">SRPC₁</text>

          <circle cx="175" cy="105" r="4" fill="#64748b" />
          <circle cx="175" cy={105 - dx * 0.6} r="5" fill="#e11d48" />
        </svg>

        <p className="text-xs text-violet-900 font-medium text-center mt-1">
          {spec.caption}
        </p>
      </div>
    );
  }

  // 4. 테일러 준칙 (Taylor Rule)
  if (spec.type === "taylor") {
    const isHawkish = spec.shiftDirection === "right";
    return (
      <div className="my-3 rounded-xl border border-violet-200/80 bg-violet-50/40 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <span className="text-xs font-bold text-violet-900">
            통화정책 테일러 준칙 (Taylor Rule)
          </span>
          <span className="text-[11px] font-medium text-violet-700 bg-white border border-violet-200 px-2 py-0.5 rounded-full">
            {isHawkish ? "인플레·성장 갭 확대 → 적정 기준금리 상향" : "경기 둔화·물가 안정 → 적정 기준금리 하향"}
          </span>
        </div>
        <svg viewBox="0 0 360 210" className="w-full max-w-md mx-auto h-48 select-none">
          <line x1="48" y1="20" x2="48" y2="178" stroke="#475569" strokeWidth="2" />
          <line x1="48" y1="178" x2="330" y2="178" stroke="#475569" strokeWidth="2" />
          <text x="10" y="16" className="fill-slate-600 text-[10px] font-semibold">기준금리 (i)</text>
          <text x="225" y="198" className="fill-slate-600 text-[10px] font-semibold">인플레이션 갭 (π - π*)</text>
          <line x1="80" y1="158" x2="290" y2="42" stroke="#4f46e5" strokeWidth="2.6" />
          <text x="260" y="38" className="fill-indigo-700 text-[10px] font-bold">Taylor Rule</text>
          <circle cx="175" cy="105" r="4" fill="#64748b" />
          <text x="158" y="98" className="fill-slate-500 text-[10px] font-bold">E₀</text>
          <circle cx={isHawkish ? 225 : 125} cy={isHawkish ? 77 : 133} r="5.5" fill="#e11d48" />
          <text x={isHawkish ? 232 : 108} y={isHawkish ? 75 : 130} className="fill-rose-600 text-[11px] font-extrabold">E₁</text>
        </svg>
        <p className="text-xs text-violet-900 font-medium text-center mt-1">{spec.caption}</p>
      </div>
    );
  }

  // 5. 수익률 곡선 (Yield Curve · 장단기 금리차)
  if (spec.type === "yield-curve") {
    const isInverted = spec.shiftDirection === "left";
    return (
      <div className="my-3 rounded-xl border border-violet-200/80 bg-violet-50/40 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <span className="text-xs font-bold text-violet-900">
            채권시장 수익률 곡선 (Yield Curve · 장단기 금리차)
          </span>
          <span className="text-[11px] font-medium text-violet-700 bg-white border border-violet-200 px-2 py-0.5 rounded-full">
            {isInverted ? "장단기 금리 역전 / 평탄화 (경기 둔화 시그널)" : "우상향 정상화 / 스티프닝 (성장·물가 기대)"}
          </span>
        </div>
        <svg viewBox="0 0 360 210" className="w-full max-w-md mx-auto h-48 select-none">
          <line x1="48" y1="20" x2="48" y2="178" stroke="#475569" strokeWidth="2" />
          <line x1="48" y1="178" x2="330" y2="178" stroke="#475569" strokeWidth="2" />
          <text x="10" y="16" className="fill-slate-600 text-[10px] font-semibold">채권 수익률(%)</text>
          <text x="72" y="195" className="fill-slate-500 text-[10px]">단기(1Y)</text>
          <text x="175" y="195" className="fill-slate-500 text-[10px]">중기(3Y)</text>
          <text x="280" y="195" className="fill-slate-500 text-[10px]">장기(10Y)</text>
          <path d="M 75 135 Q 175 100, 305 75" fill="none" stroke="#94a3b8" strokeWidth="2" strokeDasharray="5 4" />
          <path
            d={isInverted ? "M 75 68 Q 175 95, 305 125" : "M 75 142 Q 175 92, 305 52"}
            fill="none"
            stroke={isInverted ? "#e11d48" : "#4f46e5"}
            strokeWidth="2.8"
          />
          <text x="235" y={isInverted ? "142" : "46"} className={`text-[10px] font-bold ${isInverted ? "fill-rose-600" : "fill-indigo-700"}`}>
            {isInverted ? "역전된 수익률 곡선" : "스티프닝 수익률 곡선"}
          </text>
        </svg>
        <p className="text-xs text-violet-900 font-medium text-center mt-1">{spec.caption}</p>
      </div>
    );
  }

  // 6. 먼델-플레밍 (IS-LM-BP 개방경제 모형)
  if (spec.type === "mundell-fleming") {
    return (
      <div className="my-3 rounded-xl border border-violet-200/80 bg-violet-50/40 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <span className="text-xs font-bold text-violet-900">
            개방경제 먼델-플레밍 모형 (IS-LM-BP)
          </span>
          <span className="text-[11px] font-medium text-violet-700 bg-white border border-violet-200 px-2 py-0.5 rounded-full">
            자본이동·환율 조정 경로 ({spec.shiftDirection === "right" ? "확장/절하" : "긴축/절상"})
          </span>
        </div>
        <svg viewBox="0 0 360 210" className="w-full max-w-md mx-auto h-48 select-none">
          <line x1="48" y1="20" x2="48" y2="178" stroke="#475569" strokeWidth="2" />
          <line x1="48" y1="178" x2="330" y2="178" stroke="#475569" strokeWidth="2" />
          <text x="12" y="16" className="fill-slate-600 text-[10px] font-semibold">이자율 (r)</text>
          <text x="235" y="198" className="fill-slate-600 text-[10px] font-semibold">국민소득 (Y)</text>
          <line x1="48" y1="102" x2="315" y2="102" stroke="#f59e0b" strokeWidth="2.2" strokeDasharray="4 3" />
          <text x="275" y="96" className="fill-amber-600 text-[10px] font-bold">BP (r = r*)</text>
          <line x1="90" y1="42" x2="260" y2="162" stroke="#94a3b8" strokeWidth="2" strokeDasharray="4 4" />
          <line x1={90 + dx} y1="42" x2={260 + dx} y2="162" stroke="#4f46e5" strokeWidth="2.6" />
          <line x1="90" y1="162" x2="260" y2="42" stroke="#059669" strokeWidth="2.6" />
          <text x={262 + dx} y="165" className="fill-indigo-700 text-[11px] font-bold">IS&apos;</text>
          <text x="262" y="46" className="fill-emerald-700 text-[11px] font-bold">LM</text>
          <circle cx="175" cy="102" r="4" fill="#64748b" />
          <circle cx={175 + dx / 2} cy={102 - (dx / 2) * 0.7} r="5" fill="#e11d48" />
        </svg>
        <p className="text-xs text-violet-900 font-medium text-center mt-1">{spec.caption}</p>
      </div>
    );
  }

  // 7. 솔로우 성장 모형 (Solow Growth · 장기 잠재성장)
  if (spec.type === "solow") {
    const isUp = spec.shiftDirection === "right";
    return (
      <div className="my-3 rounded-xl border border-violet-200/80 bg-violet-50/40 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <span className="text-xs font-bold text-violet-900">
            장기 경제성장 솔로우 모형 (Solow Growth · TFP)
          </span>
          <span className="text-[11px] font-medium text-violet-700 bg-white border border-violet-200 px-2 py-0.5 rounded-full">
            {isUp ? "AI·기술혁신(TFP) → 생산함수 상방 이동" : "생산성 둔화 → 균제상태(k*) 하향"}
          </span>
        </div>
        <svg viewBox="0 0 360 210" className="w-full max-w-md mx-auto h-48 select-none">
          <line x1="48" y1="20" x2="48" y2="178" stroke="#475569" strokeWidth="2" />
          <line x1="48" y1="178" x2="330" y2="178" stroke="#475569" strokeWidth="2" />
          <text x="8" y="16" className="fill-slate-600 text-[10px] font-semibold">1인당 산출(y)</text>
          <text x="228" y="198" className="fill-slate-600 text-[10px] font-semibold">1인당 자본(k)</text>
          <line x1="48" y1="178" x2="300" y2="55" stroke="#059669" strokeWidth="2.2" />
          <text x="268" y="52" className="fill-emerald-700 text-[10px] font-bold">(n+δ)k</text>
          <path d="M 48 178 Q 140 105, 310 88" fill="none" stroke="#94a3b8" strokeWidth="2" strokeDasharray="5 4" />
          <path
            d={isUp ? "M 48 178 Q 140 72, 310 52" : "M 48 178 Q 140 130, 310 116"}
            fill="none"
            stroke="#4f46e5"
            strokeWidth="2.8"
          />
          <text x="250" y={isUp ? "46" : "130"} className="fill-indigo-700 text-[10px] font-bold">s·A·f(k)</text>
        </svg>
        <p className="text-xs text-violet-900 font-medium text-center mt-1">{spec.caption}</p>
      </div>
    );
  }

  // 8. 기본 X자 교차 모형 (수요·공급 / IS-LM / AD-AS + 장기 LRAS선)
  const isSupplyDemand = spec.type === "supply-demand";
  const isIsLm = spec.type === "is-lm";

  const yAxisLabel = isIsLm ? "이자율 (r)" : "가격 / 물가 (P)";
  const xAxisLabel = isSupplyDemand ? "수량 (Q)" : "국민소득 / GDP (Y)";

  const downLabel = isSupplyDemand ? "D" : isIsLm ? "IS" : "AD";
  const upLabel = isSupplyDemand ? "S" : isIsLm ? "LM" : "AS";

  const shiftDown =
    spec.shiftedCurve === "demand" ||
    spec.shiftedCurve === "is" ||
    spec.shiftedCurve === "ad";

  return (
    <div className="my-3 rounded-xl border border-violet-200/80 bg-violet-50/40 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <span className="text-xs font-bold text-violet-900">
          {isSupplyDemand
            ? "기초 수요·공급 곡선 모형"
            : isIsLm
            ? "거시경제 IS-LM 모형"
            : "총수요·총공급 (AD-AS) 모형"}
        </span>
        <span className="text-[11px] font-medium text-violet-700 bg-white border border-violet-200 px-2 py-0.5 rounded-full">
          {shiftDown ? downLabel : upLabel} 곡선{" "}
          {spec.shiftDirection === "right" ? "우측 이동 (→)" : "좌측 이동 (←)"}
        </span>
      </div>

      <svg
        viewBox="0 0 360 210"
        className="w-full max-w-md mx-auto h-48 select-none"
      >
        <line x1="48" y1="20" x2="48" y2="178" stroke="#475569" strokeWidth="2" />
        <line x1="48" y1="178" x2="330" y2="178" stroke="#475569" strokeWidth="2" />
        <text x="14" y="16" className="fill-slate-600 text-[11px] font-semibold">
          {yAxisLabel}
        </text>
        <text x="235" y="198" className="fill-slate-600 text-[11px] font-semibold">
          {xAxisLabel}
        </text>

        <line
          x1="90"
          y1="42"
          x2="260"
          y2="162"
          stroke={shiftDown ? "#94a3b8" : "#4f46e5"}
          strokeWidth={shiftDown ? "2" : "2.5"}
          strokeDasharray={shiftDown ? "5 4" : undefined}
        />
        <text
          x="264"
          y="165"
          className={`text-[12px] font-bold ${
            shiftDown ? "fill-slate-400" : "fill-indigo-700"
          }`}
        >
          {downLabel}
        </text>

        <line
          x1="90"
          y1="162"
          x2="260"
          y2="42"
          stroke={!shiftDown ? "#94a3b8" : "#059669"}
          strokeWidth={!shiftDown ? "2" : "2.5"}
          strokeDasharray={!shiftDown ? "5 4" : undefined}
        />
        <text
          x="264"
          y="46"
          className={`text-[12px] font-bold ${
            !shiftDown ? "fill-slate-400" : "fill-emerald-700"
          }`}
        >
          {upLabel}
        </text>

        {shiftDown ? (
          <>
            <line x1={90 + dx} y1="42" x2={260 + dx} y2="162" stroke="#4f46e5" strokeWidth="2.8" />
            <text x={264 + dx} y="165" className="fill-indigo-700 text-[12px] font-extrabold">
              {downLabel}&apos;
            </text>
          </>
        ) : (
          <>
            <line x1={90 + dx} y1="162" x2={260 + dx} y2="42" stroke="#059669" strokeWidth="2.8" />
            <text x={264 + dx} y="46" className="fill-emerald-700 text-[12px] font-extrabold">
              {upLabel}&apos;
            </text>
          </>
        )}

        <circle cx="175" cy="102" r="4" fill="#64748b" />
        <text x="163" y="94" className="fill-slate-500 text-[10px] font-bold">
          E₀
        </text>

        {(() => {
          const e1x = 175 + dx / 2;
          const e1y = shiftDown
            ? 102 - (dx / 2) * (120 / 170)
            : 102 + (dx / 2) * (120 / 170);
          return (
            <g>
              <circle cx={e1x} cy={e1y} r="5" fill="#e11d48" />
              <text x={e1x + 7} y={e1y - 4} className="fill-rose-600 text-[11px] font-extrabold">
                E₁
              </text>
            </g>
          );
        })()}
      </svg>

      <p className="text-xs text-violet-900 font-medium text-center mt-1">
        {spec.caption}
      </p>
    </div>
  );
}
