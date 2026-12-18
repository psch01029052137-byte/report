import { NextResponse } from "next/server";

export interface CentralBankFeedItem {
  id: string;
  title: string;
  link: string;
  pubDate: string;
  tag: string;
  source: string;
}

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

function formatDate(raw: string): string {
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleString("ko-KR", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

async function fetchRss(
  url: string,
  tag: string,
  defaultSource: string,
  limit = 6
): Promise<CentralBankFeedItem[]> {
  const res = await fetch(url, { next: { revalidate: 600 } });
  if (!res.ok) return [];
  const xml = await res.text();
  const blocks = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];

  return blocks.slice(0, limit).map((block, idx) => {
    const rawTitle = block.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "";
    const rawLink = block.match(/<link>([\s\S]*?)<\/link>/)?.[1] ?? "";
    const rawDate = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] ?? "";
    const rawSource =
      block.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] ?? defaultSource;

    const title = decodeXml(rawTitle);
    const source = decodeXml(rawSource);
    const cleanTitle = title.endsWith(` - ${source}`)
      ? title.slice(0, -(` - ${source}`).length)
      : title;

    return {
      id: `${tag}-${idx}-${rawLink.slice(-10)}`,
      title: cleanTitle,
      link: decodeXml(rawLink),
      pubDate: formatDate(rawDate),
      tag,
      source,
    };
  });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const bank = searchParams.get("bank") === "fed" ? "fed" : "bok";

  try {
    if (bank === "fed") {
      const [monetary, speeches] = await Promise.all([
        fetchRss(
          "https://www.federalreserve.gov/feeds/press_monetary.xml",
          "FOMC 통화정책",
          "Federal Reserve (공식)",
          5
        ),
        fetchRss(
          "https://www.federalreserve.gov/feeds/speeches.xml",
          "연준 위원 연설",
          "Federal Reserve (공식)",
          5
        ),
      ]);

      return NextResponse.json({
        bank: "fed",
        officialUrl: "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm",
        items: [...monetary, ...speeches],
        updatedAt: new Date().toISOString(),
      });
    }

    const bokQuery = encodeURIComponent(
      '한국은행 ("금융통화위원회 의사록" OR "통화신용정책보고서" OR "통화정책방향")'
    );
    const items = await fetchRss(
      `https://news.google.com/rss/search?q=${bokQuery}&hl=ko&gl=KR&ceid=KR:ko`,
      "금통위·보고서",
      "한국은행 관련 발표",
      10
    );

    return NextResponse.json({
      bank: "bok",
      officialUrl:
        "https://www.bok.or.kr/portal/singl/newsData/list.do?menuNo=200789",
      items,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Central bank feed error:", error);
    return NextResponse.json(
      { error: "공식 발표 피드를 불러오지 못했습니다.", items: [] },
      { status: 500 }
    );
  }
}
