import { GoogleGenAI, Type } from "@google/genai";
import { NextResponse } from "next/server";
import { MacroIndicator, MultiLevelAnalysisResult } from "@/types/macro";

const levelSchema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    transmissionSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
    rippleEffectDetail: { type: Type.STRING },
    historicalCase: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        period: { type: Type.STRING },
        description: { type: Type.STRING },
        outcome: { type: Type.STRING },
      },
      required: ["title", "period", "description", "outcome"],
    },
    economicTheory: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING },
        explanation: { type: Type.STRING },
      },
      required: ["name", "explanation"],
    },
    policyInterpretation: {
      type: Type.OBJECT,
      properties: {
        actor: { type: Type.STRING },
        intent: { type: Type.STRING },
        sideEffects: { type: Type.STRING },
      },
      required: ["actor", "intent", "sideEffects"],
    },
  },
  required: [
    "summary",
    "transmissionSteps",
    "rippleEffectDetail",
    "historicalCase",
    "economicTheory",
    "policyInterpretation",
  ],
};

const responseSchema = {
  type: Type.OBJECT,
  properties: {
    headline: { type: Type.STRING },
    keywords: { type: Type.ARRAY, items: { type: Type.STRING } },
    sentiment: {
      type: Type.STRING,
      enum: ["긍정적", "중립적", "부정적", "복합적"],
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

export async function POST(request: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY가 설정되지 않아 문서 분석을 실행할 수 없습니다." },
        { status: 400 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const prevFile = formData.get("prevFile") as File | null;
    const bank = String(formData.get("bank") || "bok");
    const indicatorsRaw = String(formData.get("indicators") || "[]");

    if (!file) {
      return NextResponse.json(
        { error: "분석할 PDF 또는 텍스트 파일을 업로드해 주세요." },
        { status: 400 }
      );
    }

    if (file.size > 18 * 1024 * 1024 || (prevFile && prevFile.size > 18 * 1024 * 1024)) {
      return NextResponse.json(
        { error: "개별 파일 크기는 18MB 이하만 지원합니다." },
        { status: 400 }
      );
    }

    let indicators: MacroIndicator[] = [];
    try {
      indicators = JSON.parse(indicatorsRaw) as MacroIndicator[];
    } catch {
      indicators = [];
    }

    const indicatorContext =
      indicators.length > 0
        ? indicators
            .map(
              (item) =>
                `- ${item.name}: ${item.value}${item.unit} (${item.change}, 기준: ${item.date})`
            )
            .join("\n")
        : "- 거시경제 지표 정보 없음";

    const bankLabel =
      bank === "fed"
        ? "미국 연방준비제도(FED) FOMC 의사록 / 성명서"
        : "한국은행 금융통화위원회 의사록 / 통화신용정책보고서";

    const promptText = `당신은 중앙은행 통화정책 전문 수석 이코노미스트입니다.
첨부된 [${bankLabel}] 최신 문서(${file.name})${
      prevFile ? `와 직전 비교 문서(${prevFile.name})` : ""
    }를 정밀하게 읽고, 아래 [현재 거시경제 지표]와 함께 다차원적으로 분석해 주세요.

[현재 거시경제 지표]
${indicatorContext}

[작성 지침]
1. 반드시 한국어로 작성하세요.
2. 문서 내에서 가장 많이 등장한 핵심 키워드와 주요 위원 의견, 매파적(Hawkish) vs 비둘기파적(Dovish) 톤, 소수의견 유무, 향후 금리·유동성 경로 시그널을 구체적으로 짚어 주세요.
${
  prevFile
    ? "3. 특히 [직전 문서] 대비 [최신 문서]에서 달라진 점(새로 등장한 리스크, 표현 강도 변화, 삭제/완화된 우려, 톤 전환)을 summary와 policyInterpretation에 명확히 대조해 설명하세요."
    : ""
}
4. 입문(beginner), 중급(intermediate), 심화(advanced) 3가지 수준으로 깊이를 명확히 나누어 작성하세요.
5. transmissionSteps는 3~5단계의 간결한 인과관계 구절로 구성하세요.`;

    const arrayBuffer = await file.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString("base64");
    const mimeType =
      file.type || (file.name.endsWith(".pdf") ? "application/pdf" : "text/plain");

    const parts: Array<
      | { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [
      { text: promptText },
      { inlineData: { mimeType, data: base64Data } },
    ];

    if (prevFile) {
      const prevBuffer = await prevFile.arrayBuffer();
      const prevBase64 = Buffer.from(prevBuffer).toString("base64");
      const prevMime =
        prevFile.type ||
        (prevFile.name.endsWith(".pdf") ? "application/pdf" : "text/plain");
      parts.push({ inlineData: { mimeType: prevMime, data: prevBase64 } });
    }

    const ai = new GoogleGenAI({ apiKey });
    const primaryModel =
      process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
    const candidateModels = Array.from(
      new Set([primaryModel, "gemini-3.5-flash", "gemini-3.5-flash-lite"])
    );

    let rawText: string | undefined;
    let lastError: unknown;

    for (const modelName of candidateModels) {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const response = await ai.models.generateContent({
            model: modelName,
            contents: [
              {
                role: "user",
                parts,
              },
            ],
            config: {
              responseMimeType: "application/json",
              responseSchema,
              temperature: 0.3,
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
      fileName: file.name,
    });
  } catch (error) {
    console.error("Analyze doc error:", error);
    const message =
      error instanceof Error ? error.message : "문서 분석 중 오류가 발생했습니다.";
    return NextResponse.json(
      { error: `문서 AI 분석에 실패했습니다: ${message}` },
      { status: 500 }
    );
  }
}
