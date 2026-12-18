import { GoogleGenAI, Type } from "@google/genai";
import { NextResponse } from "next/server";

export interface KeywordTile {
  keyword: string;
  count: number;
  sentiment: "positive" | "negative" | "neutral";
  score: number; // -1 ~ 1
  sampleTitles: string[];
}

const FALLBACK_KEYWORDS: { match: string[]; label: string }[] = [
  { match: ["기준금리", "금리", "interest rate", "rate cut", "rate hike", "rates"], label: "기준금리" },
  { match: ["환율", "달러", "dollar", "fx", "currency", "won"], label: "환율·달러" },
  { match: ["물가", "인플레이션", "cpi", "inflation", "pce"], label: "물가·인플레" },
  { match: ["반도체", "chip", "semiconductor", "nvidia"], label: "반도체" },
  { match: ["ai", "인공지능"], label: "AI" },
  { match: ["수출", "무역", "export", "trade"], label: "수출·무역" },
  { match: ["관세", "tariff", "tariffs"], label: "관세" },
  { match: ["트럼프", "trump"], label: "트럼프" },
  { match: ["연준", "fed", "powell", "fomc"], label: "연준(FED)" },
  { match: ["성장률", "gdp", "growth"], label: "성장률·GDP" },
  { match: ["부동산", "주택", "housing", "mortgage", "real estate"], label: "부동산·주택" },
  { match: ["소비", "내수", "retail", "consumer", "spending"], label: "소비·내수" },
  { match: ["고용", "실업", "jobs", "unemployment", "payroll"], label: "고용·실업" },
  { match: ["코스피", "증시", "나스닥", "stock", "nasdaq", "s&p", "wall street"], label: "증시" },
  { match: ["국채", "채권", "treasury", "bond", "yield"], label: "국채·채권" },
  { match: ["유가", "원유", "oil", "energy"], label: "유가·에너지" },
];

const heatmapCache = new Map<
  string,
  { totalArticles: number; tiles: KeywordTile[]; mode: string; updatedAt: string; ts: number }
>();
const CACHE_TTL_MS = 1000 * 60 * 10;

const POSITIVE_WORDS = ["상승", "호황", "회복", "상향", "성장", "돌파", "확대", "개선", "호조", "반등", "강세", "rally", "growth", "surge"];
const NEGATIVE_WORDS = ["하락", "우려", "위축", "충격", "부진", "둔화", "폭락", "리스크", "위기", "부담", "악화", "관세", "적자", "침체", "fall", "drop", "risk", "tariff"];

function decodeXml(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

function fallbackExtract(titles: string[]): KeywordTile[] {
  const stats = new Map<string, { count: number; scoreSum: number; samples: string[] }>();
  for (const title of titles) {
    const lower = title.toLowerCase();
    const pos = POSITIVE_WORDS.filter((w) => lower.includes(w)).length;
    const neg = NEGATIVE_WORDS.filter((w) => lower.includes(w)).length;
    const s = pos === neg ? 0 : pos > neg ? 1 : -1;

    for (const entry of FALLBACK_KEYWORDS) {
      if (entry.match.some((m) => lower.includes(m))) {
        const prev = stats.get(entry.label) ?? { count: 0, scoreSum: 0, samples: [] };
        prev.count += 1;
        prev.scoreSum += s;
        if (prev.samples.length < 4) prev.samples.push(title);
        stats.set(entry.label, prev);
      }
    }
  }
  return Array.from(stats.entries())
    .map(([keyword, data]) => {
      const avg = data.count > 0 ? data.scoreSum / data.count : 0;
      return {
        keyword,
        count: data.count,
        sentiment: (avg > 0.15 ? "positive" : avg < -0.15 ? "negative" : "neutral") as KeywordTile["sentiment"],
        score: Number(avg.toFixed(2)),
        sampleTitles: data.samples,
      };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);
}

const heatmapSchema = {
  type: Type.OBJECT,
  properties: {
    keywords: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          keyword: {
            type: Type.STRING,
            description: "핵심 경제 키워드 또는 고유명사/이슈명 (2~10자 한국어)",
          },
          count: {
            type: Type.INTEGER,
            description: "제공된 헤드라인 목록에서 해당 키워드/주제가 언급된 기사 수",
          },
          sentiment: {
            type: Type.STRING,
            enum: ["positive", "negative", "neutral"],
            description: "해당 키워드 관련 기사들의 전반적 경제적 톤",
          },
          score: {
            type: Type.NUMBER,
            description: "감성 점수 (-1.0 매우 부정 ~ 0.0 중립 ~ 1.0 매우 긍정)",
          },
          sampleTitles: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "해당 키워드와 관련된 실제 헤드라인 2~4개",
          },
        },
        required: ["keyword", "count", "sentiment", "score", "sampleTitles"],
      },
    },
  },
  required: ["keywords"],
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() || "한국 경제";
  const region = searchParams.get("region") === "US" ? "US" : "KR";
  const forceRefresh = searchParams.get("refresh") === "1";

  const cacheKey = `${region}::${q}`;
  const cached = heatmapCache.get(cacheKey);
  if (!forceRefresh && cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return NextResponse.json({
      totalArticles: cached.totalArticles,
      tiles: cached.tiles,
      mode: cached.mode,
      updatedAt: cached.updatedAt,
    });
  }

  const localeParams =
    region === "US"
      ? "hl=en-US&gl=US&ceid=US:en"
      : "hl=ko&gl=KR&ceid=KR:ko";

  const queryWith7d = `${q} when:7d`;
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(
    queryWith7d
  )}&${localeParams}`;

  try {
    const res = await fetch(url, { next: { revalidate: 300 } });
    if (!res.ok) throw new Error("RSS fetch failed");

    const xml = await res.text();
    const blocks = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];

    const titles = blocks.slice(0, 45).map((block) => {
      const rawTitle = block.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "";
      const rawSource =
        block.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] ?? "";
      const decoded = decodeXml(rawTitle);
      const src = decodeXml(rawSource);
      return src && decoded.endsWith(` - ${src}`)
        ? decoded.slice(0, -(` - ${src}`).length)
        : decoded;
    });

    if (titles.length === 0) {
      return NextResponse.json({ totalArticles: 0, tiles: [], mode: "EMPTY" });
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (apiKey) {
      try {
        const ai = new GoogleGenAI({ apiKey });
        const model =
          process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

        const prompt = `아래는 최근 7일간 수집된 실제 경제 뉴스 헤드라인 ${titles.length}건입니다.
이 헤드라인들을 직접 분석하여, 실제로 가장 많이 언급되고 화제가 된 핵심 경제 키워드(신조어·기업명·정책명·거시변수 포함) Top 10~12개를 빈도순으로 추출해 주세요.
- '경제', '뉴스', '전망', '한국' 같은 너무 포괄적이거나 의미 없는 단어는 제외하고, 구체적인 이슈 키워드(예: 반도체, 기준금리, 관세, 원/달러 환율, AI 데이터센터, 소비 위축 등)를 뽑아주세요.
- 영어 헤드라인이더라도 키워드명은 이해하기 쉬운 한국어로 표기해 주세요.

[헤드라인 목록]
${titles.map((t, i) => `${i + 1}. ${t}`).join("\n")}`;

        const aiRes = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseSchema: heatmapSchema,
            temperature: 0.2,
          },
        });

        if (aiRes.text) {
          const parsed = JSON.parse(aiRes.text) as { keywords: KeywordTile[] };
          const sorted = (parsed.keywords ?? [])
            .sort((a, b) => b.count - a.count)
            .slice(0, 12);

          if (sorted.length > 0) {
            const payload = {
              totalArticles: titles.length,
              tiles: sorted,
              mode: "AI",
              updatedAt: new Date().toISOString(),
            };
            heatmapCache.set(cacheKey, { ...payload, ts: Date.now() });
            return NextResponse.json(payload);
          }
        }
      } catch (aiErr) {
        console.error("AI heatmap fallback triggered:", aiErr);
      }
    }

    const fallbackPayload = {
      totalArticles: titles.length,
      tiles: fallbackExtract(titles),
      mode: "FALLBACK",
      updatedAt: new Date().toISOString(),
    };
    heatmapCache.set(cacheKey, { ...fallbackPayload, ts: Date.now() });
    return NextResponse.json(fallbackPayload);
  } catch (error) {
    console.error("Keyword heatmap error:", error);
    return NextResponse.json(
      { error: "키워드 히트맵을 생성하지 못했습니다.", tiles: [] },
      { status: 500 }
    );
  }
}
