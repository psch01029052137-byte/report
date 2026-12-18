import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";

interface DiscussMessage {
  role: "user" | "assistant";
  content: string;
}

interface DiscussRequestBody {
  headline: string;
  summary: string;
  userThought: string;
  history: DiscussMessage[];
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY가 필요합니다." },
      { status: 400 }
    );
  }

  try {
    const body = (await request.json()) as DiscussRequestBody;
    const thought = body.userThought?.trim();
    if (!thought) {
      return NextResponse.json(
        { error: "나의 생각이나 질문을 입력해 주세요." },
        { status: 400 }
      );
    }

    const prevHistory = (body.history ?? [])
      .slice(-6)
      .map((m) => `${m.role === "user" ? "사용자" : "이코노미스트"}: ${m.content}`)
      .join("\n");

    const prompt = `당신은 사용자의 경제적 시각을 넓혀주는 친절하고 날카로운 거시경제학 멘토(수석 이코노미스트)입니다.
사용자가 아래 경제 분석을 읽고 자신의 생각이나 질문을 남겼습니다.

[현재 분석 중인 이슈]
- 헤드라인: ${body.headline}
- 핵심 요약: ${body.summary}

${prevHistory ? `[이전 토론 내용]\n${prevHistory}\n` : ""}
[사용자의 생각 / 질문]
${thought}

[답변 형식 — 반드시 한국어로, 아래 3가지 구조로 명확하고 깊이 있게 답변하세요]
1. **타당한 포인트 (강점)**: 사용자의 생각 중 경제학적으로 날카롭거나 현실에 부합하는 부분을 구체적으로 짚어주세요.
2. **놓치기 쉬운 반대 시각 (반론·리스크)**: 시각을 넓힐 수 있도록, 다른 거시경제 주체(중앙은행·외국인 투자자·기업·가계) 입장에서 제기할 수 있는 반론이나 숨은 부작용을 제시해 주세요.
3. **한 걸음 더 생각해 볼 질문**: 사용자가 스스로 사고를 확장할 수 있는 핵심 질문 1가지를 던져주세요.`;

    const ai = new GoogleGenAI({ apiKey });
    const primaryModel =
      process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
    const candidates = Array.from(
      new Set([primaryModel, "gemini-3.5-flash", "gemini-3.5-flash-lite"])
    );

    let reply: string | undefined;
    let lastError: unknown;

    for (const modelName of candidates) {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const res = await ai.models.generateContent({
            model: modelName,
            contents: prompt,
            config: { temperature: 0.5 },
          });
          if (res.text) {
            reply = res.text;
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
      if (reply) break;
    }

    if (!reply) {
      throw lastError ?? new Error("응답을 생성하지 못했습니다.");
    }

    return NextResponse.json({ reply });
  } catch (error) {
    console.error("Discuss API error:", error);
    const msg =
      error instanceof Error ? error.message : "토론 응답 생성에 실패했습니다.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
