import { GoogleGenAI, Type } from "@google/genai";
import { NextResponse } from "next/server";
import {
  MacroIndicator,
  MultiLevelAnalysisResult,
} from "@/types/macro";

interface AnalyzeRequestBody {
  newsText: string;
  indicators: MacroIndicator[];
  categoryLabel?: string;
}

const levelSchema = {
  type: Type.OBJECT,
  properties: {
    summary: {
      type: Type.STRING,
      description: "뉴스가 말하는 핵심 내용을 해당 지식 수준에 맞춰 명확히 요약",
    },
    transmissionSteps: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        "경제적 파급효과의 단계별 전이 경로 (3~5단계의 짧은 핵심 구절)",
    },
    rippleEffectDetail: {
      type: Type.STRING,
      description: "단계별 파급효과에 대한 종합 해설",
    },
    sectorImpacts: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          sector: {
            type: Type.STRING,
            description: "영향 부문 (예: 물가, 성장(GDP), 금리·금융시장, 환율·수출)",
          },
          direction: {
            type: Type.STRING,
            enum: ["상승/확대", "하락/위축", "중립/혼조"],
          },
          detail: {
            type: Type.STRING,
            description: "해당 부문에 미치는 구체적 파급효과 설명 (2~3문장)",
          },
        },
        required: ["sector", "direction", "detail"],
      },
      description: "물가, 성장(GDP), 금리·금융시장, 환율·수출 등 4개 부문별 파급효과",
    },
    historicalCase: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: "국내 과거 유사 사례 제목" },
        period: { type: Type.STRING, description: "발생 시기 (예: 2022년 하반기)" },
        description: { type: Type.STRING, description: "당시 상황 및 유사점" },
        outcome: { type: Type.STRING, description: "당시 전개 결과 및 교훈" },
      },
      required: ["title", "period", "description", "outcome"],
    },
    globalHistoricalCase: {
      type: Type.OBJECT,
      properties: {
        country: { type: Type.STRING, description: "해외 국가명 (예: 미국, 일본, 유로존)" },
        title: { type: Type.STRING, description: "해외 과거 유사 사례 제목" },
        period: { type: Type.STRING, description: "발생 시기" },
        description: { type: Type.STRING, description: "당시 어떤 배경에서 어떤 일이 있었는지 상세 설명" },
        outcome: { type: Type.STRING, description: "결과 및 시사점" },
      },
      required: ["country", "title", "period", "description", "outcome"],
    },
    economicTheory: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING, description: "적용 가능한 경제학 이론/프레임명" },
        explanation: {
          type: Type.STRING,
          description: "해당 이론과 그래프 곡선 이동을 통해 이번 뉴스를 해석한 설명",
        },
        diagram: {
          type: Type.OBJECT,
          properties: {
            type: {
              type: Type.STRING,
              enum: [
                "supply-demand",
                "is-lm",
                "ad-as",
                "phillips",
                "uip",
                "pass-through",
                "taylor",
                "yield-curve",
                "mundell-fleming",
                "solow",
              ],
              description:
                "입문은 supply-demand, 중급/심화는 이슈에 가장 적합한 모형 선택(통화·재정=is-lm/ad-as, 물가·고용=phillips, 환율=uip, 수입물가 시차=pass-through, 기준금리 결정=taylor, 장단기금리=yield-curve, 개방경제=mundell-fleming, AI·장기성장=solow)",
            },
            shiftedCurve: {
              type: Type.STRING,
              enum: [
                "demand",
                "supply",
                "is",
                "lm",
                "ad",
                "as",
                "pc",
                "uip",
                "import-price",
                "taylor",
                "yield",
                "bp",
                "tfp",
              ],
            },
            shiftDirection: {
              type: Type.STRING,
              enum: ["right", "left"],
            },
            caption: {
              type: Type.STRING,
              description: "그래프 곡선 이동과 균형점 변화를 한 줄로 요약",
            },
          },
          required: ["type", "shiftedCurve", "shiftDirection", "caption"],
        },
        secondaryDiagram: {
          type: Type.OBJECT,
          description:
            "복합 이슈일 때 2번째 경제학 모형 그래프를 함께 제시하면 설명력이 커지는 경우 선택적으로 작성",
          properties: {
            type: {
              type: Type.STRING,
              enum: [
                "supply-demand",
                "is-lm",
                "ad-as",
                "phillips",
                "uip",
                "pass-through",
                "taylor",
                "yield-curve",
                "mundell-fleming",
                "solow",
              ],
            },
            shiftedCurve: {
              type: Type.STRING,
              enum: [
                "demand",
                "supply",
                "is",
                "lm",
                "ad",
                "as",
                "pc",
                "uip",
                "import-price",
                "taylor",
                "yield",
                "bp",
                "tfp",
              ],
            },
            shiftDirection: { type: Type.STRING, enum: ["right", "left"] },
            caption: { type: Type.STRING },
          },
          required: ["type", "shiftedCurve", "shiftDirection", "caption"],
        },
      },
      required: ["name", "explanation", "diagram"],
    },
    policyInterpretation: {
      type: Type.OBJECT,
      properties: {
        actor: { type: Type.STRING, description: "주요 정책 주체 (예: 한국은행, 기획재정부, 미 연준)" },
        intent: {
          type: Type.STRING,
          description: "현재 거시경제 상황과 정부·중앙은행 행동의 의도를 4~5문장으로 상세히 해설",
        },
        sideEffects: {
          type: Type.STRING,
          description: "예상되는 부작용, 딜레마, 정책 한계를 4~5문장으로 심층 분석",
        },
        criticalFacts: {
          type: Type.STRING,
          description: "최근 한국은행 총재·정부 인사 발언 맥락과 이에 대한 비판적 팩트·시장 반론",
        },
        sources: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "참고·인용 출처 목록 (예: 한국은행 금통위, 기획재정부, IMF 등)",
        },
      },
      required: ["actor", "intent", "sideEffects", "criticalFacts", "sources"],
    },
  },
  required: [
    "summary",
    "transmissionSteps",
    "rippleEffectDetail",
    "sectorImpacts",
    "historicalCase",
    "globalHistoricalCase",
    "economicTheory",
    "policyInterpretation",
  ],
};

const responseSchema = {
  type: Type.OBJECT,
  properties: {
    headline: {
      type: Type.STRING,
      description: "뉴스를 한 줄로 압축한 분석 헤드라인",
    },
    keywords: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "핵심 거시경제 키워드 3~5개",
    },
    sentiment: {
      type: Type.STRING,
      enum: ["긍정적", "중립적", "부정적", "복합적"],
      description: "거시경제 관점에서의 전반적 영향 톤",
    },
    levels: {
      type: Type.OBJECT,
      properties: {
        beginner: levelSchema,
        intermediate: levelSchema,
        advanced: levelSchema,
      },
      required: ["beginner", "intermediate", "advanced"],
    },
  },
  required: ["headline", "keywords", "sentiment", "levels"],
};

function buildDemoResult(
  newsText: string,
  indicators: MacroIndicator[]
): MultiLevelAnalysisResult {
  const baseRate =
    indicators.find((i) => i.id === "base-rate")?.value ?? "2.75";
  const fx = indicators.find((i) => i.id === "usd-krw")?.value ?? "1,385.4";
  const snippet = newsText.trim().slice(0, 60);

  return {
    headline: `[데모 분석] ${snippet}${newsText.length > 60 ? "..." : ""}`,
    keywords: ["기준금리", "환율 변동성", "금융안정", "거시경제 파급효과"],
    sentiment: "복합적",
    levels: {
      beginner: {
        summary: `이 뉴스는 현재 기준금리(${baseRate}%)와 환율(${fx}원) 상황에서 경제 당국이 물가·환율 안정과 경기 회복 사이에서 신중하게 균형을 잡고 있다는 내용입니다. (현재 GEMINI_API_KEY가 없어 데모 결과를 표시 중입니다.)`,
        transmissionSteps: [
          "정책 신호 발표",
          "대출·예금 금리 및 환율 반응",
          "가계 소비 및 기업 투자 조정",
          "물가·경기 흐름 변화",
        ],
        rippleEffectDetail:
          "금리나 환율이 움직이면 가장 먼저 대출 이자와 수입 물가가 영향을 받습니다. 가계는 소비를 줄이거나 미루게 되고, 기업도 신규 투자를 보수적으로 검토하게 됩니다.",
        historicalCase: {
          title: "2022~2023년 고금리·고환율 국면",
          period: "2022년 하반기 ~ 2023년",
          description:
            "물가 상승과 강달러가 겹치면서 중앙은행이 경기 둔화 우려에도 긴축적 기조를 유지했던 시기입니다.",
          outcome:
            "물가 상승세는 점차 진정되었으나, 부동산 거래 위축과 내수 소비 둔화가 동반되었습니다.",
        },
        economicTheory: {
          name: "정책 딜레마 (물가·금융안정 vs 경기부양)",
          explanation:
            "경기를 살리기 위해 돈을 풀면 물가나 환율이 불안해지고, 안정을 택하면 경기가 식는 상충관계를 뜻합니다.",
        },
        policyInterpretation: {
          actor: "한국은행 및 외환·재정 당국",
          intent:
            "단기적인 경기 부양보다 환율 급등과 가계부채 확대를 먼저 차단해 경제 전반의 충격을 막으려는 의도입니다.",
          sideEffects:
            "내수 회복이 늦어지고 자영업자·취약계층의 이자 부담이 길어질 수 있습니다.",
        },
      },
      intermediate: {
        summary: `현재 기준금리 ${baseRate}%, 원/달러 환율 ${fx}원 여건에서 정책 당국이 대내외 리스크(환율 변동성, 가계부채, 물가 경로)를 종합 고려해 신중한 정책 조합을 선택했음을 시사합니다.`,
        transmissionSteps: [
          "통화·재정 정책 스탠스 유지",
          "국채 금리 및 외환시장 기대 재조정",
          "신용 공급 및 수입물가 경로 자극",
          "내수·수출 부문 간 차별화 심화",
        ],
        rippleEffectDetail:
          "외환시장 변동성이 큰 구간에서는 금리 차 확대에 따른 자본 유출 우려가 커집니다. 이에 따라 시중 금리가 하방 경직성을 띠고, 내수 기업과 수출 기업 간 실적 양극화가 나타날 수 있습니다.",
        historicalCase: {
          title: "2018년 미 연준 금리 인상기 한국은행 대응",
          period: "2018년",
          description:
            "미국과의 금리 역전 폭이 확대되는 가운데 국내 가계부채 누증과 경기 둔화 우려가 동시에 제기된 시기입니다.",
          outcome:
            "제한적 금리 조정으로 금융안정을 도모했으나, 이후 글로벌 교역 둔화와 맞물려 성장세가 약화되었습니다.",
        },
        economicTheory: {
          name: "트릴레마 (불가능한 삼위일체) & 테일러 준칙",
          explanation:
            "자본 이동이 자유로운 소규모 개방경제에서는 환율 안정과 독립적 통화정책을 동시에 달성하기 어렵습니다.",
        },
        policyInterpretation: {
          actor: "한국은행 금융통화위원회 / 기획재정부",
          intent:
            "기대인플레이션 안착과 외환시장 쏠림 방지를 우선시하며, 거시건전성 정책과의 공조를 유도하고 있습니다.",
          sideEffects:
            "고금리 장기화에 따른 민간 소비 위축, 부동산 PF 및 취약 차주 연체율 상승 위험이 존재합니다.",
        },
      },
      advanced: {
        summary: `기준금리(${baseRate}%)와 환율(${fx}원) 레벨을 감안할 때, 현 국면은 대외 금리차·환율 전가효과(Exchange Rate Pass-Through)와 대내 금융불균형(가계신용/GDP)이 통화정책의 제약조건으로 작동하는 전형적인 소규모 개방경제 정책 제약 국면입니다.`,
        transmissionSteps: [
          "정책금리·포워드 가이던스 신호",
          "수익률곡선(Term Structure) 및 FX 스왑포인트 조정",
          "신용경로(Credit Channel) 및 대차대조표 경로 작동",
          "총수요(AD) 및 기대인플레이션 재균형",
        ],
        rippleEffectDetail:
          "실질중립금리(r*) 대비 긴축적 스탠스가 유지될 경우, 이자율 경로뿐 아니라 자산가격 및 담보가치 하락을 통한 금융가속기(Financial Accelerator) 메커니즘이 작동하여 민간 신용 창출을 둔화시킵니다.",
        historicalCase: {
          title: "2022년 킹달러 국면과 한·미 금리 역전 대응",
          period: "2022년 3분기 ~ 2023년 1분기",
          description:
            "미 연준의 가파른 긴축으로 원/달러 환율이 급등하고 수입물가 전가 압력이 높아진 가운데, 국내 채권시장 경색까지 겹쳤습니다.",
          outcome:
            "유동성 공급 조치와 기준금리 조정을 분리(Separation Principle)해 대응하며 시스템 리스크 확산을 차단했습니다.",
        },
        economicTheory: {
          name: "먼델-플레밍 모형(Mundell-Fleming) & 금융가속기 이론",
          explanation:
            "변동환율제·완전자본이동 하에서 국내외 금리차는 환율과 순수출을 통해 총수요에 영향을 미치며, 통화정책과 거시건전성 정책의 최적 조합(Policy Mix)이 요구됩니다.",
        },
        policyInterpretation: {
          actor: "중앙은행(통화정책) 및 재정·감독당국(거시건전성)",
          intent:
            "금융안정 목표를 통화정책 반응함수에 명시적으로 반영함으로써 꼬리위험(Tail Risk)을 최소화하려는 전략적 선택입니다.",
          sideEffects:
            "정책 시차(Policy Lag)로 인한 과잉 긴축(Over-tightening) 위험 및 재정-통화 정책 간 엇박자 발생 시 구축효과와 국채 기간프리미엄 상승을 유발할 수 있습니다.",
        },
      },
    },
  };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as AnalyzeRequestBody;
    const newsText = body.newsText?.trim();
    const indicators = Array.isArray(body.indicators) ? body.indicators : [];

    if (!newsText || newsText.length < 20) {
      return NextResponse.json(
        { error: "분석할 경제 뉴스 본문을 20자 이상 입력해 주세요." },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();

    if (!apiKey) {
      return NextResponse.json({
        result: buildDemoResult(newsText, indicators),
        mode: "DEMO",
        notice:
          "GEMINI_API_KEY가 설정되지 않아 데모 분석 결과를 반환했습니다. .env.local에 키를 입력하면 실시간 AI 분석이 동작합니다.",
      });
    }

    const ai = new GoogleGenAI({ apiKey });
    const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

    const indicatorContext =
      indicators.length > 0
        ? indicators
            .map(
              (item) =>
                `- ${item.name}: ${item.value}${item.unit} (${item.change}, 기준: ${item.date})`
            )
            .join("\n")
        : "- 거시경제 지표 정보 없음";

    const prompt = `당신은 거시경제학 박사이자 금융시장 수석 이코노미스트입니다.
아래의 [현재 거시경제 지표]를 객관적 배경 컨텍스트로 활용하여 [경제 뉴스 본문]을 다차원적으로 분석해 주세요.
${body.categoryLabel ? `특히 이번 분석은 사용자가 선택한 [${body.categoryLabel}] 관점에서의 파급효과와 정책 시사점을 중점적으로 짚어 주세요.` : ""}

[현재 거시경제 지표]
${indicatorContext}

[경제 뉴스 본문]
${newsText}

[작성 지침]
1. 반드시 한국어로 작성하세요.
2. 여러 뉴스가 함께 주어진 경우, 어떤 뉴스에서 어떤 내용을 말하고 있는지 종합적으로 정리해 주세요.
3. summary(핵심 요약)는 짧게 끝내지 말고, 증권사 리서치센터 보고서 수준으로 최소 6~8문장(2~3단락, 줄바꿈 포함)으로 배경·핵심 논점·현재 거시지표와의 연계·구조적 함의를 깊이 있게 작성하세요.
4. rippleEffectDetail(경제적 파급효과 종합 해설)은 단기(1~3개월)·중기(6~12개월)·장기(1년 이상) 시차별 전이 메커니즘과 실물·금융 간 상호작용을 최소 6~8문장으로 전문적으로 서술하고, sectorImpacts에는 물가, 성장(GDP), 금리·금융시장, 환율·수출 4개 부문별 파급효과를 각각 3~4문장 이상으로 구체적으로 작성하세요.
5. 입문(beginner), 중급(intermediate), 심화(advanced) 3가지 지식 수준에 맞춰 어휘, 깊이, 이론적 엄밀도를 명확히 차별화하세요.
   - 입문: 경제 비전공자도 이해할 수 있는 일상 비유와 기초 수요·공급 곡선(diagram.type = "supply-demand") 중심
   - 중급/심화: 이슈 성격에 맞춰 10대 경제학 모형 중 가장 적합한 모형을 선택해 이론과 현실을 연결하세요 (통화·재정=is-lm/ad-as, 물가·고용=phillips, 환율=uip, 수입물가 시차 전이=pass-through, 기준금리 반응함수=taylor, 장단기 금리차=yield-curve, 개방경제 자본이동=mundell-fleming, AI·반도체 장기성장=solow). 특히 economicTheory.explanation에는 반드시 **[단기 효과]**와 **[장기 균형 조정 효과(예: LRAS·자연실업률 복귀, 기대인플레이션 조정 등)]**를 모두 구분해 설명하세요.
6. historicalCase(한국 사례)와 globalHistoricalCase(미국·일본·유럽 등 해외 사례)를 모두 포함해 언제 어떤 배경에서 무슨 일이 벌어졌는지 상세히 비교하세요.
7. policyInterpretation의 intent(정책 의도), sideEffects(부작용 및 딜레마), criticalFacts(최근 총재·정부 인사 발언 맥락 및 비판적 팩트)는 각각 최소 5~6문장 이상으로 매우 깊이 있고 풍부하게 서술하며, sources(참고 출처)를 반드시 명시하세요.
8. 모든 수준에서 현재 거시경제 지표 수치를 자연스럽게 인용해 객관성을 높이세요.`;

    const candidateModels = Array.from(
      new Set([model, "gemini-3.5-flash", "gemini-3.5-flash-lite"])
    );

    let rawText: string | undefined;
    let lastError: unknown;

    for (const modelName of candidateModels) {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const response = await ai.models.generateContent({
            model: modelName,
            contents: prompt,
            config: {
              responseMimeType: "application/json",
              responseSchema,
              temperature: 0.4,
            },
          });
          if (response.text) {
            rawText = response.text;
            break;
          }
        } catch (err) {
          lastError = err;
          const msg = err instanceof Error ? err.message : "";
          const isTransient =
            msg.includes("503") ||
            msg.includes("429") ||
            msg.includes("UNAVAILABLE") ||
            msg.includes("high demand");
          if (isTransient && attempt === 0) {
            await new Promise((r) => setTimeout(r, 1200));
            continue;
          }
          break;
        }
      }
      if (rawText) break;
    }

    if (!rawText) {
      throw lastError ?? new Error("Gemini API로부터 빈 응답을 받았습니다.");
    }

    const parsed = JSON.parse(rawText) as MultiLevelAnalysisResult;

    return NextResponse.json({
      result: parsed,
      mode: "LIVE",
    });
  } catch (error) {
    console.error("Analyze API error:", error);
    const message =
      error instanceof Error
        ? error.message
        : "분석 중 알 수 없는 오류가 발생했습니다.";
    return NextResponse.json(
      { error: `AI 분석 요청에 실패했습니다: ${message}` },
      { status: 500 }
    );
  }
}
