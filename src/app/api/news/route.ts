import { NextResponse } from "next/server";

export interface LiveNewsItem {
  id: string;
  title: string;
  link: string;
  source: string;
  pubDate: string;
  provider: "Google" | "Naver";
}

function decodeHtml(text: string): string {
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

function formatPubDate(raw: string): string {
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;
  return date.toLocaleString("ko-KR", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

async function fetchGoogleNews(
  query: string,
  region: "KR" | "US"
): Promise<LiveNewsItem[]> {
  const localeParams =
    region === "US"
      ? "hl=en-US&gl=US&ceid=US:en"
      : "hl=ko&gl=KR&ceid=KR:ko";

  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(
    query
  )}&${localeParams}`;

  const res = await fetch(url, { next: { revalidate: 300 } });
  if (!res.ok) return [];

  const xml = await res.text();
  const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];

  return itemMatches.slice(0, 8).map((block, idx) => {
    const rawTitle = block.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "";
    const rawLink = block.match(/<link>([\s\S]*?)<\/link>/)?.[1] ?? "";
    const rawPubDate = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] ?? "";
    const rawSource =
      block.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] ??
      (region === "US" ? "Google News US" : "Google 뉴스");

    const decodedTitle = decodeHtml(rawTitle);
    const decodedSource = decodeHtml(rawSource);
    const cleanTitle = decodedTitle.endsWith(` - ${decodedSource}`)
      ? decodedTitle.slice(0, -(` - ${decodedSource}`).length)
      : decodedTitle;

    return {
      id: `google-${region}-${idx}-${rawLink.slice(-12)}`,
      title: cleanTitle,
      link: decodeHtml(rawLink),
      source: decodedSource,
      pubDate: formatPubDate(rawPubDate),
      provider: "Google" as const,
    };
  });
}

async function fetchNaverNews(query: string): Promise<LiveNewsItem[]> {
  const clientId = process.env.NAVER_CLIENT_ID?.trim();
  const clientSecret = process.env.NAVER_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return [];

  const url = `https://openapi.naver.com/v1/search/news.json?query=${encodeURIComponent(
    query
  )}&display=5&sort=date`;

  const res = await fetch(url, {
    headers: {
      "X-Naver-Client-Id": clientId,
      "X-Naver-Client-Secret": clientSecret,
    },
    next: { revalidate: 300 },
  });

  if (!res.ok) return [];
  const data = (await res.json()) as {
    items?: {
      title: string;
      originallink?: string;
      link: string;
      pubDate: string;
    }[];
  };

  return (data.items ?? []).map((item, idx) => ({
    id: `naver-${idx}-${item.link.slice(-12)}`,
    title: decodeHtml(item.title),
    link: item.originallink || item.link,
    source: "네이버 뉴스",
    pubDate: formatPubDate(item.pubDate),
    provider: "Naver" as const,
  }));
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const region = searchParams.get("region") === "US" ? "US" : "KR";
  const query =
    searchParams.get("q")?.trim() ||
    (region === "US" ? "US economy Federal Reserve" : "한국 경제 기준금리");

  try {
    const [googleItems, naverItems] = await Promise.all([
      fetchGoogleNews(query, region),
      region === "KR" ? fetchNaverNews(query) : Promise.resolve([]),
    ]);

    const items = [...naverItems, ...googleItems].slice(0, 10);

    return NextResponse.json({
      query,
      region,
      items,
      hasNaver: naverItems.length > 0,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("News fetch error:", error);
    return NextResponse.json(
      { error: "실시간 뉴스를 불러오지 못했습니다.", items: [] },
      { status: 500 }
    );
  }
}
