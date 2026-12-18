import { GoogleGenAI, Type } from "@google/genai";
import { NextResponse } from "next/server";
import { MacroIndicator, MultiLevelAnalysisResult } from "@/types/macro";

export interface SupabaseReportFile {
  bucket: string;
  bucketLabel: string;
  name: string;
  size: number;
  updatedAt: string;
}

const BUCKETS = [
  { id: "reports", label: "금통위 의사록" },
  { id: "tongsinbo", label: "통화신용정책보고서" },
  { id: "gumyoung", label: "금융안정보고서" },
];

const levelSchema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    transmissionSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
    rippleEffectDetail: { type: Type.STRING },
    sectorImpacts: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          sector: { type: Type.STRING },
          direction: {
            type: Type.STRING,
            enum: ["상승/확대", "하락/위축", "중립/혼조"],
          },
          detail: { type: Type.STRING },
        },
        required: ["sector", "direction", "detail"],
      },
    },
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
    globalHistoricalCase: {
      type: Type.OBJECT,
      properties: {
        country: { type: Type.STRING },
        title: { type: Type.STRING },
        period: { type: Type.STRING },
        description: { type: Type.STRING },
        outcome: { type: Type.STRING },
      },
      required: ["country", "title", "period", "description", "outcome"],
    },
    economicTheory: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING },
        explanation: { type: Type.STRING },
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
        actor: { type: Type.STRING },
        intent: { type: Type.STRING },
        sideEffects: { type: Type.STRING },
        criticalFacts: { type: Type.STRING },
        sources: { type: Type.ARRAY, items: { type: Type.STRING } },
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

function getSupabaseHeaders(key: string) {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
  };
}

export async function GET() {
  const url = (
    process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  )
    ?.trim()
    .replace(/\/rest\/v1\/?$/, "");
  const key = (
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
  )?.trim();

  if (!url || !key) {
    return NextResponse.json({ connected: false, files: [] });
  }

  try {
    const results = await Promise.all(
      BUCKETS.map(async (b) => {
        const res = await fetch(`${url}/storage/v1/object/list/${b.id}`, {
          method: "POST",
          headers: {
            ...getSupabaseHeaders(key),
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            prefix: "",
            limit: 100,
            sortBy: { column: "name", order: "desc" },
          }),
          cache: "no-store",
        });

        if (!res.ok) return [];
        const rows = (await res.json()) as {
          name: string;
          updated_at?: string;
          metadata?: { size?: number };
        }[];

        return rows
          .filter(
            (r) =>
              r.name &&
              (r.name.toLowerCase().endsWith(".pdf") ||
                r.name.toLowerCase().endsWith(".txt"))
          )
          .map((r) => ({
            bucket: b.id,
            bucketLabel: b.label,
            name: r.name,
            size: r.metadata?.size ?? 0,
            updatedAt: r.updated_at ?? "",
          }));
      })
    );

    return NextResponse.json({
      connected: true,
      files: results.flat(),
    });
  } catch (error) {
    console.error("Supabase list error:", error);
    return NextResponse.json(
      { connected: false, error: "Supabase 파일 목록을 불러오지 못했습니다.", files: [] },
      { status: 500 }
    );
  }
}

async function fetchPdfBase64(url: string, key: string, bucket: string, name: string) {
  const res = await fetch(
    `${url}/storage/v1/object/${bucket}/${encodeURIComponent(name)}`,
    {
      headers: getSupabaseHeaders(key),
      cache: "no-store",
    }
  );
  if (!res.ok) {
    throw new Error(`Supabase 파일 다운로드 실패 (${bucket}/${name})`);
  }
  const buf = await res.arrayBuffer();
  return Buffer.from(buf).toString("base64");
}

export async function POST(request: Request) {
  const supabaseUrl = (
    process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  )
    ?.trim()
    .replace(/\/rest\/v1\/?$/, "");
  const supabaseKey = (
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
  )?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json(
      { error: "Supabase 연결 설정이 없습니다." },
      { status: 400 }
    );
  }
  if (!geminiKey) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY가 필요합니다." },
      { status: 400 }
    );
  }

  try {
    const body = (await request.json()) as {
      bucket: string;
      fileName: string;
      prevBucket?: string;
      prevFileName?: string;
      indicators?: MacroIndicator[];
    };

    const indicators = Array.isArray(body.indicators) ? body.indicators : [];
    const indicatorContext =
      indicators.length > 0
        ? indicators
            .map(
              (item) =>
                `- ${item.name}: ${item.value}${item.unit} (${item.change}, 기준: ${item.date})`
            )
            .join("\n")
        : "- 거시경제 지표 정보 없음";

    const mainBase64 = await fetchPdfBase64(
      supabaseUrl,
      supabaseKey,
      body.bucket,
      body.fileName
    );

    const parts: Array<
      | { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [];

    const hasPrev = Boolean(body.prevBucket && body.prevFileName);
    const promptText = `당신은 한국은행 통화정책 전문 수석 이코노미스트입니다.
첨부된 한국은행 공식 문서(${body.fileName})${
      hasPrev ? `와 비교 대상 직전 문서(${body.prevFileName})` : ""
    }를 정밀하게 읽고, 아래 [현재 거시경제 지표]와 함께 다차원적으로 분석해 주세요.

[현재 거시경제 지표]
${indicatorContext}

[작성 지침]
1. 반드시 한국어로 작성하세요.
2. summary(핵심 요약)는 증권사·중앙은행 리서치 보고서 수준으로 최소 6~8문장(2~3단락, 줄바꿈 포함)으로 문서 내 핵심 키워드, 위원들의 주요 의견, 매파/비둘기파 톤, 소수의견, 향후 금리·유동성 시그널을 깊이 있게 정리하세요.
${
  hasPrev
    ? "3. 특히 [직전 문서] 대비 [최신 문서]에서 달라진 점(새로 추가된 리스크, 표현 강도 변화, 톤 전환)을 명확히 비교해 주세요."
    : ""
}
4. rippleEffectDetail은 단기·중기·장기 시차별 파급 경로를 최소 6~8문장으로 전문적으로 서술하고, sectorImpacts에는 물가, 성장(GDP), 금리·금융시장, 환율·수출 4개 부문별 파급효과를 각각 3~4문장 이상으로 구체적으로 작성하세요.
5. historicalCase(한국 사례)와 globalHistoricalCase(해외 사례)를 모두 포함하세요.
6. 입문(supply-demand), 중급/심화(is-lm 또는 ad-as) 경제학 이론과 그래프 이동을 포함하고, policyInterpretation의 intent·sideEffects·criticalFacts는 각각 최소 5~6문장 이상으로 깊이 있게 작성하며 참고 출처를 반드시 명시하세요.`;

    parts.push({ text: promptText });
    parts.push({ inlineData: { mimeType: "application/pdf", data: mainBase64 } });

    if (hasPrev) {
      const prevBase64 = await fetchPdfBase64(
        supabaseUrl,
        supabaseKey,
        body.prevBucket!,
        body.prevFileName!
      );
      parts.push({ inlineData: { mimeType: "application/pdf", data: prevBase64 } });
    }

    const ai = new GoogleGenAI({ apiKey: geminiKey });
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
            contents: [{ role: "user", parts }],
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
          if (
            (msg.includes("503") || msg.includes("429") || msg.includes("UNAVAILABLE")) &&
            attempt === 0
          ) {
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
      fileName: body.fileName,
    });
  } catch (error) {
    console.error("Supabase doc analyze error:", error);
    const message =
      error instanceof Error ? error.message : "문서 분석 중 오류가 발생했습니다.";
    return NextResponse.json(
      { error: `클라우드 문서 AI 분석 실패: ${message}` },
      { status: 500 }
    );
  }
}
