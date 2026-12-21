import { NextRequest, NextResponse } from "next/server";

export interface WebSearchResult {
  title: string;
  url: string;
  snippet: string;
  domain: string;
  source: "web" | "wikipedia";
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_m, code) => {
      const n = Number.parseInt(code, 10);
      return Number.isFinite(n) ? String.fromCharCode(n) : "";
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const n = Number.parseInt(hex, 16);
      return Number.isFinite(n) ? String.fromCharCode(n) : "";
    });
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function extractDomain(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, "");
  } catch {
    return rawUrl;
  }
}

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function searchBingRss(query: string): Promise<WebSearchResult[]> {
  const endpoint = `https://www.bing.com/search?q=${encodeURIComponent(
    query
  )}&format=rss&setlang=it`;
  const res = await fetch(endpoint, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
      Accept: "application/rss+xml, application/xml, text/xml",
      "Accept-Language": "it-IT,it;q=0.9,en;q=0.8",
    },
    signal: AbortSignal.timeout(7000),
  });

  if (!res.ok) return [];
  const xml = await res.text();
  const results: WebSearchResult[] = [];

  const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
  let match: RegExpExecArray | null;
  while ((match = itemRegex.exec(xml)) !== null && results.length < 12) {
    const itemXml = match[1];
    const titleMatch = /<title>([\s\S]*?)<\/title>/i.exec(itemXml);
    const linkMatch = /<link>([\s\S]*?)<\/link>/i.exec(itemXml);
    const descMatch = /<description>([\s\S]*?)<\/description>/i.exec(itemXml);
    if (!linkMatch) continue;

    const url = decodeHtmlEntities(linkMatch[1].trim());
    if (!/^https?:\/\//i.test(url)) continue;

    const title = titleMatch ? stripTags(titleMatch[1]) : url;
    const snippet = descMatch ? stripTags(descMatch[1]) : "";

    results.push({
      title: title || url,
      url,
      snippet,
      domain: extractDomain(url),
      source: "web",
    });
  }

  return results;
}

async function searchWikipedia(query: string): Promise<WebSearchResult[]> {
  const endpoint = `https://it.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    query
  )}&srlimit=6&format=json&origin=*`;
  const res = await fetch(endpoint, {
    headers: { "User-Agent": "OkClientPostStudio/1.0" },
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    query?: {
      search?: Array<{ title: string; snippet: string; pageid: number }>;
    };
  };
  const items = data.query?.search ?? [];
  return items.map((item) => {
    const url = `https://it.wikipedia.org/wiki/${encodeURIComponent(
      item.title.replace(/ /g, "_")
    )}`;
    return {
      title: item.title,
      url,
      snippet: stripTags(item.snippet),
      domain: "it.wikipedia.org",
      source: "wikipedia" as const,
    };
  });
}

async function fetchReaderPreview(targetUrl: string) {
  const res = await fetch(targetUrl, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
      Accept: "text/html,application/xhtml+xml",
      "Accept-Language": "it-IT,it;q=0.9,en;q=0.8",
    },
    redirect: "follow",
    signal: AbortSignal.timeout(7000),
  });

  if (!res.ok) {
    return { error: `Impossibile aprire la pagina (HTTP ${res.status}).` };
  }

  const contentType = res.headers.get("content-type") ?? "";
  if (!contentType.includes("text/html") && !contentType.includes("text/plain")) {
    return {
      title: extractDomain(targetUrl),
      url: targetUrl,
      domain: extractDomain(targetUrl),
      description: "Contenuto non testuale. Apri la pagina nel browser.",
      paragraphs: [],
    };
  }

  const html = (await res.text()).slice(0, 250_000);
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  const descMatch =
    /<meta[^>]*name=["']description["'][^>]*content=["']([\s\S]*?)["'][^>]*>/i.exec(
      html
    ) ||
    /<meta[^>]*property=["']og:description["'][^>]*content=["']([\s\S]*?)["'][^>]*>/i.exec(
      html
    );

  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ");

  const paragraphs: string[] = [];
  const pRegex = /<(?:p|h1|h2|h3|li)[^>]*>([\s\S]*?)<\/(?:p|h1|h2|h3|li)>/gi;
  let match: RegExpExecArray | null;
  while ((match = pRegex.exec(cleaned)) !== null && paragraphs.length < 18) {
    const text = stripTags(match[1]);
    if (text.length >= 35 && !paragraphs.includes(text)) {
      paragraphs.push(text);
    }
  }

  return {
    title: titleMatch ? stripTags(titleMatch[1]) : extractDomain(targetUrl),
    url: targetUrl,
    domain: extractDomain(targetUrl),
    description: descMatch ? stripTags(descMatch[1]) : "",
    paragraphs,
  };
}

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  const urlParam = request.nextUrl.searchParams.get("url")?.trim() ?? "";

  if (urlParam) {
    const normalized = /^https?:\/\//i.test(urlParam)
      ? urlParam
      : `https://${urlParam}`;
    if (!isSafeHttpUrl(normalized)) {
      return NextResponse.json(
        { error: "URL non valido o non consentito." },
        { status: 400 }
      );
    }
    try {
      const reader = await fetchReaderPreview(normalized);
      return NextResponse.json({ reader });
    } catch {
      return NextResponse.json(
        { error: "Timeout o errore nel caricamento della pagina." },
        { status: 502 }
      );
    }
  }

  if (!q) {
    return NextResponse.json({ results: [], query: "" });
  }

  try {
    const [webRes, wikiRes] = await Promise.allSettled([
      searchBingRss(q),
      searchWikipedia(q),
    ]);

    const results: WebSearchResult[] = [];
    const seenUrls = new Set<string>();

    if (webRes.status === "fulfilled") {
      for (const r of webRes.value) {
        if (!seenUrls.has(r.url)) {
          seenUrls.add(r.url);
          results.push(r);
        }
      }
    }

    if (wikiRes.status === "fulfilled") {
      for (const r of wikiRes.value) {
        if (!seenUrls.has(r.url) && results.length < 15) {
          seenUrls.add(r.url);
          results.push(r);
        }
      }
    }

    return NextResponse.json({ results, query: q });
  } catch {
    return NextResponse.json(
      { results: [], query: q, error: "Ricerca temporaneamente non disponibile." },
      { status: 500 }
    );
  }
}
