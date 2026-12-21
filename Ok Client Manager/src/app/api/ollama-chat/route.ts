import { NextRequest, NextResponse } from "next/server";

const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || "http://localhost:11434";

interface OllamaModelTag {
  name: string;
  size?: number;
  details?: {
    parameter_size?: string;
    family?: string;
  };
}

interface IncomingMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

interface WebSource {
  index: number;
  title: string;
  url: string;
  domain: string;
  snippet: string;
}

const BASE_SYSTEM_PROMPT =
  "Sei un assistente AI utile, professionale e naturale. Rispondi sempre in italiano, in modo chiaro, diretto e strettamente coerente con la domanda dell'utente. Se ti salutano o ti chiedono se ci sei, rispondi normalmente e con cortesia chiedendo come puoi aiutare.";

const SEARCH_SYSTEM_PROMPT =
  "Sei un assistente AI utile, professionale e preciso. Rispondi sempre in italiano, in modo chiaro e strettamente coerente con la domanda dell'utente. Ti vengono fornite fonti web reali numerate [1], [2], ...: usale per confrontare i risultati e rispondere in modo accurato, citando [1], [2] quando usi un'informazione. Non inventare dati e ignora eventuali risultati non pertinenti alla domanda.";

function isMemoryCommand(message: string): boolean {
  const clean = message.trim().toLowerCase();
  return /^(ricorda(?:ti)?|memorizza|tieni\s+a\s+mente|annota|segnati|dimentica)\b/.test(
    clean
  );
}

function containsWholeTerm(text: string, term: string): boolean {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[\\s'’.,;:!?])${escaped}(?=$|[\\s'’.,;:!?])`, "i").test(
    text
  );
}

function shouldSearchWeb(message: string): boolean {
  const clean = message.trim().toLowerCase().replace(/[!?.,;:]+$/g, "").trim();
  if (!clean || clean.length < 4) return false;

  // Never search the web for memory instructions (e.g. "ricordati che ho 20 anni")
  if (isMemoryCommand(clean)) {
    return false;
  }

  // Personal questions about the user should use memory, never the web
  const personalQuestionPatterns = [
    /\b(quanti anni ho|come mi chiamo|chi sono io|dove vivo|dove abito|dove lavoro|che lavoro faccio|cosa ricordi|cosa ti ricordi|cosa sai di me|di cosa mi occupo)\b/,
    /\b(il mio|la mia|i miei|le mie)\s+(nome|età|eta|brand|marchio|negozio|studio|sito|canale|profilo|business|lavoro|pubblico|target|obiettivo|tono|stile)\b/,
  ];
  if (personalQuestionPatterns.some((re) => re.test(clean))) {
    return false;
  }

  // Conversational greetings, presence checks, acknowledgements
  const smallTalkPatterns = [
    /^(ciao|salve|ehi|hey|hi|hello|hola|buongiorno|buonasera|buonanotte|buon pomeriggio)(\s+.*)?$/,
    /^(ci sei|sei li|sei lì|mi senti|sei attivo|sei online|funzioni|pronto|eccomi|tutto ok|tutto bene|come stai|come va)$/,
    /^(chi sei|cosa sai fare|cosa puoi fare|come ti chiami|aiutami|aiuto|test|prova)$/,
    /^(ok|okay|va bene|perfetto|ottimo|grazie|grazie mille|prego|si|sì|no|capito|grande|bravo|bene|male|niente|basta)$/,
  ];
  if (smallTalkPatterns.some((re) => re.test(clean))) {
    return false;
  }

  // Explicit whole-word requests to search/compare online trigger web search
  const explicitSearchTerms = [
    "cerca",
    "ricerca",
    "internet",
    "online",
    "google",
    "web",
    "fonti",
    "notizie",
    "news",
    "ultime",
    "oggi",
    "ieri",
    "domani",
    "adesso",
    "attuale",
    "aggiornato",
    "2024",
    "2025",
    "2026",
    "2027",
    "prezzo",
    "costo",
    "quanto costa",
    "meteo",
    "risultato",
    "classifica",
    "confronta",
    "differenza tra",
    "recensioni",
    "migliori",
    "statistiche",
    "dati",
  ];
  if (explicitSearchTerms.some((term) => containsWholeTerm(clean, term))) {
    return true;
  }

  // Pure creative writing / rewriting instructions don't need web search
  const writingTaskPrefixes = [
    "scrivi",
    "scrivimi",
    "riscrivi",
    "correggi",
    "traduci",
    "riassumi",
    "riformula",
    "migliora",
    "inventa",
    "crea un post",
    "crea una didascalia",
    "dammi idee",
    "dammi 3",
    "dammi 5",
    "suggerisci",
    "genera",
  ];
  if (writingTaskPrefixes.some((p) => clean.startsWith(p))) {
    return false;
  }

  // Factual question patterns trigger web search
  const questionPatterns = [
    /^(cos['’]?è|che cos['’]?è|che cosa è|che cosa significa|cosa significa|chi è|chi sono|dove si trova|dove è|quando è|quanto|quanti|quante|perché|perche|come funziona|quale è|qual è|quali sono)(?=\s|$)/,
  ];
  if (questionPatterns.some((re) => re.test(clean))) {
    return true;
  }

  // Longer messages ending with a question mark can benefit from web context
  const words = clean.split(/\s+/).filter(Boolean);
  if (message.includes("?") && words.length >= 4) {
    return true;
  }

  return false;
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

async function fetchInstalledModels(): Promise<OllamaModelTag[]> {
  const res = await fetch(`${OLLAMA_BASE_URL}/api/tags`, {
    cache: "no-store",
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) {
    throw new Error(`Ollama HTTP ${res.status}`);
  }
  const data = (await res.json()) as { models?: OllamaModelTag[] };
  const models = Array.isArray(data.models) ? data.models : [];
  return [...models].sort((a, b) => (b.size ?? 0) - (a.size ?? 0));
}

async function searchBingRss(query: string, limit: number): Promise<Omit<WebSource, "index">[]> {
  const endpoint = `https://www.bing.com/search?q=${encodeURIComponent(
    query
  )}&format=rss&setlang=it`;
  const res = await fetch(endpoint, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      Accept: "application/rss+xml, application/xml, text/xml",
      "Accept-Language": "it-IT,it;q=0.9,en;q=0.8",
    },
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) return [];
  const xml = await res.text();
  const results: Omit<WebSource, "index">[] = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
  let match: RegExpExecArray | null;
  while ((match = itemRegex.exec(xml)) !== null && results.length < limit) {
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
      domain: extractDomain(url),
      snippet,
    });
  }
  return results;
}

async function searchWikipedia(query: string, limit: number): Promise<Omit<WebSource, "index">[]> {
  const endpoint = `https://it.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    query
  )}&srlimit=${limit}&format=json&origin=*`;
  const res = await fetch(endpoint, {
    headers: { "User-Agent": "OkClientAssistant/1.0" },
    signal: AbortSignal.timeout(3000),
  });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    query?: { search?: Array<{ title: string; snippet: string }> };
  };
  return (data.query?.search ?? []).map((item) => ({
    title: item.title,
    url: `https://it.wikipedia.org/wiki/${encodeURIComponent(
      item.title.replace(/ /g, "_")
    )}`,
    domain: "it.wikipedia.org",
    snippet: stripTags(item.snippet),
  }));
}

async function fetchPageExcerpt(url: string): Promise<string> {
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "it-IT,it;q=0.9,en;q=0.8",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return "";
    const contentType = res.headers.get("content-type") ?? "";
    if (!contentType.includes("text/html")) return "";
    const html = (await res.text()).slice(0, 120_000);
    const cleaned = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<svg[\s\S]*?<\/svg>/gi, " ");
    const paragraphs: string[] = [];
    const pRegex = /<(?:p|li)[^>]*>([\s\S]*?)<\/(?:p|li)>/gi;
    let match: RegExpExecArray | null;
    while ((match = pRegex.exec(cleaned)) !== null && paragraphs.length < 4) {
      const text = stripTags(match[1]);
      if (text.length >= 60 && text.length <= 420 && !paragraphs.includes(text)) {
        paragraphs.push(text);
      }
    }
    return paragraphs.join(" ").slice(0, 750);
  } catch {
    return "";
  }
}

function cleanSearchQuery(message: string): string {
  return message
    .trim()
    .replace(/[!?.,;:]+$/g, "")
    .replace(
      /^(cerca\s+(su\s+internet|online|sul\s+web|su\s+google)?|ricerca|dimmi|spiegami|cos['’]?è|che\s+cos['’]?è|che\s+cosa\s+è|che\s+cosa\s+significa|cosa\s+significa|chi\s+è|chi\s+sono|dove\s+si\s+trova|dove\s+è|quando\s+è|quale\s+è|qual\s+è|quali\s+sono)\s+/i,
      ""
    )
    .trim() || message.trim();
}

async function gatherWebContext(
  query: string,
  mode: "fast" | "think"
): Promise<{ sources: WebSource[]; contextText: string }> {
  const searchTerm = cleanSearchQuery(query);
  const maxResults = mode === "think" ? 6 : 4;
  const [bingRes, wikiRes] = await Promise.allSettled([
    searchBingRss(searchTerm, maxResults),
    searchWikipedia(searchTerm, mode === "think" ? 3 : 2),
  ]);

  const combined: Omit<WebSource, "index">[] = [];
  const seen = new Set<string>();

  if (bingRes.status === "fulfilled") {
    for (const item of bingRes.value) {
      if (!seen.has(item.url)) {
        seen.add(item.url);
        combined.push(item);
      }
    }
  }
  if (wikiRes.status === "fulfilled") {
    for (const item of wikiRes.value) {
      if (!seen.has(item.url) && combined.length < maxResults) {
        seen.add(item.url);
        combined.push(item);
      }
    }
  }

  const sources: WebSource[] = combined.slice(0, maxResults).map((s, idx) => ({
    index: idx + 1,
    ...s,
  }));

  if (sources.length === 0) {
    return { sources: [], contextText: "" };
  }

  // In Think mode, read excerpts from the top 3 pages to compare real page content.
  const excerpts: string[] = new Array(sources.length).fill("");
  if (mode === "think") {
    const topExcerpts = await Promise.allSettled(
      sources.slice(0, 3).map((s) => fetchPageExcerpt(s.url))
    );
    topExcerpts.forEach((res, i) => {
      if (res.status === "fulfilled" && res.value) {
        excerpts[i] = res.value;
      }
    });
  }

  const lines = sources.map((s, i) => {
    const detail = excerpts[i]
      ? `${s.snippet} | Estratto pagina: ${excerpts[i]}`
      : s.snippet;
    return `[${s.index}] ${s.title} (${s.domain})\nURL: ${s.url}\nContenuto: ${
      detail || "Nessuno snippet disponibile."
    }`;
  });

  return {
    sources,
    contextText: [
      `Risultati web aggiornati raccolti per: "${query}"`,
      "Usa queste fonti per confrontare i risultati e rispondere in modo professionale, preciso e aderente alla domanda dell'utente.",
      "",
      ...lines,
    ].join("\n"),
  };
}

function encodeSourcesHeader(sources: WebSource[]): string {
  const compact = sources.map((s) => ({
    index: s.index,
    title: s.title,
    url: s.url,
    domain: s.domain,
  }));
  return Buffer.from(JSON.stringify(compact), "utf8").toString("base64");
}

export async function GET() {
  try {
    const models = await fetchInstalledModels();
    const formatted = models.map((m) => ({
      name: m.name,
      size: m.size ?? 0,
      parameterSize: m.details?.parameter_size ?? "",
      family: m.details?.family ?? "",
    }));
    return NextResponse.json({
      online: true,
      defaultModel: formatted[formatted.length - 1]?.name ?? null,
      models: formatted,
    });
  } catch {
    return NextResponse.json(
      {
        online: false,
        defaultModel: null,
        models: [],
        error: "Ollama non è raggiungibile su localhost:11434.",
      },
      { status: 503 }
    );
  }
}

export async function POST(request: NextRequest) {
  let body: {
    model?: string;
    mode?: "fast" | "think";
    memory?: string[];
    messages?: IncomingMessage[];
  };
  try {
    body = (await request.json()) as {
      model?: string;
      mode?: "fast" | "think";
      memory?: string[];
      messages?: IncomingMessage[];
    };
  } catch {
    return NextResponse.json(
      { error: "Richiesta JSON non valida." },
      { status: 400 }
    );
  }

  const mode: "fast" | "think" = body.mode === "think" ? "think" : "fast";
  const rawMessages = Array.isArray(body.messages) ? body.messages : [];
  const messages = rawMessages.filter(
    (m): m is IncomingMessage =>
      (m?.role === "user" || m?.role === "assistant" || m?.role === "system") &&
      typeof m.content === "string" &&
      m.content.trim().length > 0
  );

  if (messages.length === 0) {
    return NextResponse.json(
      { error: "Scrivi almeno un messaggio." },
      { status: 400 }
    );
  }

  let selectedModel = body.model?.trim();
  if (!selectedModel) {
    try {
      const installed = await fetchInstalledModels();
      selectedModel =
        mode === "fast"
          ? installed[installed.length - 1]?.name
          : installed[0]?.name;
    } catch {
      return NextResponse.json(
        {
          error:
            "Ollama non è attivo. Avvia Ollama sul computer (ollama serve) e riprova.",
        },
        { status: 503 }
      );
    }
  }

  if (!selectedModel) {
    return NextResponse.json(
      {
        error:
          "Nessun modello Ollama installato. Esegui ad esempio: ollama pull llama3.2:1b",
      },
      { status: 404 }
    );
  }

  const lastUserMessage = [...messages]
    .reverse()
    .find((m) => m.role === "user")?.content ?? "";

  // Handle explicit memory commands directly & concisely without web noise
  if (lastUserMessage && isMemoryCommand(lastUserMessage)) {
    const rememberedMatch = lastUserMessage
      .trim()
      .match(
        /^(?:ricorda(?:ti)?\s+(?:che\s+)?|memorizza\s+(?:che\s+)?|tieni\s+a\s+mente\s+(?:che\s+)?|annota\s+(?:che\s+)?|segnati\s+(?:che\s+)?)(.+)/i
      );
    const fact = rememberedMatch?.[1]?.replace(/[.!?]+$/, "").trim();
    const reply = fact
      ? `Va bene, ho memorizzato: ${fact}.`
      : "Va bene, ho memorizzato.";
    return new Response(reply, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Ollama-Model": selectedModel,
      },
    });
  }

  const needsWeb = Boolean(lastUserMessage && shouldSearchWeb(lastUserMessage));
  const { sources, contextText } = needsWeb
    ? await gatherWebContext(lastUserMessage, mode)
    : { sources: [], contextText: "" };

  const memoryItems = Array.isArray(body.memory)
    ? body.memory
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter((item) => item.length > 0 && item.length <= 240)
        .slice(-20)
    : [];

  const memoryBlock =
    memoryItems.length > 0
      ? `\n\nMemoria persistente dell'utente (usa queste informazioni quando sono utili alla risposta):\n${memoryItems
          .map((m) => `- ${m}`)
          .join("\n")}`
      : "";

  const recentHistory = messages.slice(-12);
  const augmentedMessages: IncomingMessage[] = [
    {
      role: "system",
      content: `${contextText ? SEARCH_SYSTEM_PROMPT : BASE_SYSTEM_PROMPT}${memoryBlock}`,
    },
    ...recentHistory.map((m, idx) => {
      if (contextText && idx === recentHistory.length - 1 && m.role === "user") {
        return {
          role: "user" as const,
          content: `${m.content}\n\n---\n${contextText}`,
        };
      }
      return m;
    }),
  ];

  let ollamaRes: Response;
  try {
    ollamaRes = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: selectedModel,
        messages: augmentedMessages,
        stream: true,
        options: {
          temperature: contextText ? 0.25 : 0.45,
          top_p: 0.9,
          repeat_penalty: 1.08,
        },
      }),
    });
  } catch {
    return NextResponse.json(
      {
        error:
          "Impossibile connettersi a Ollama su localhost:11434. Verifica che sia avviato.",
      },
      { status: 503 }
    );
  }

  if (!ollamaRes.ok || !ollamaRes.body) {
    const errText = await ollamaRes.text().catch(() => "");
    return NextResponse.json(
      {
        error: errText
          ? `Errore Ollama: ${errText.slice(0, 200)}`
          : `Errore Ollama (HTTP ${ollamaRes.status}).`,
      },
      { status: ollamaRes.status || 502 }
    );
  }

  const decoder = new TextDecoder();
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const reader = ollamaRes.body!.getReader();
      let buffer = "";
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;
            try {
              const json = JSON.parse(trimmed) as {
                message?: { content?: string };
                done?: boolean;
                error?: string;
              };
              if (json.error) {
                controller.enqueue(encoder.encode(`\n[Errore: ${json.error}]`));
              } else if (json.message?.content) {
                controller.enqueue(encoder.encode(json.message.content));
              }
            } catch {
              // Ignore partial/non-JSON lines
            }
          }
        }
        if (buffer.trim()) {
          try {
            const json = JSON.parse(buffer.trim()) as {
              message?: { content?: string };
            };
            if (json.message?.content) {
              controller.enqueue(encoder.encode(json.message.content));
            }
          } catch {
            // Ignore trailing incomplete fragment
          }
        }
      } catch {
        controller.enqueue(
          encoder.encode("\n[Connessione con Ollama interrotta.]")
        );
      } finally {
        controller.close();
      }
    },
  });

  const headers: Record<string, string> = {
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    "X-Ollama-Model": selectedModel,
  };
  if (sources.length > 0) {
    headers["X-Web-Sources"] = encodeSourcesHeader(sources);
  }

  return new Response(stream, { headers });
}
