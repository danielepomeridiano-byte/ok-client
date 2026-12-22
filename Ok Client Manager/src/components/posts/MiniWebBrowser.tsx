"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import {
  Check,
  Copy,
  ExternalLink,
  History,
  Loader2,
  Pencil,
  Pin,
  Plus,
  Send,
  Sparkles,
  Square,
  SquarePen,
  Trash2,
  X,
} from "lucide-react";

interface WebSourceChip {
  index: number;
  title: string;
  url: string;
  domain: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: WebSourceChip[];
  error?: boolean;
}

interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  pinned: boolean;
  mode: "fast" | "think";
  createdAt: number;
  updatedAt: number;
}

interface OllamaModelInfo {
  name: string;
  size: number;
  parameterSize: string;
  family: string;
}

interface MiniWebBrowserProps {
  onInsertText: (text: string) => void;
  onInsertLink: (url: string) => void;
  onInsertTag?: (tag: string) => void;
}

const CHATS_STORAGE_KEY = "okclient_ollama_chats_v1";
const MEMORY_STORAGE_KEY = "okclient_ollama_memory_v1";

const QUICK_PROMPTS = [
  "Scrivi una didascalia Instagram coinvolgente con CTA finale",
  "Dammi 3 hook virali per un Reel di presentazione",
  "Suggerisci 10 hashtag efficaci in italiano per marketing locale",
  "Scrivi un post LinkedIn B2B breve e professionale",
];

function formatSizeGb(bytes: number): string {
  if (!bytes) return "";
  return `${(bytes / 1e9).toFixed(1)} GB`;
}

function generateChatTitle(firstMessage: string): string {
  const cleaned = firstMessage
    .replace(/\s+/g, " ")
    .replace(/[!?.,;:]+$/g, "")
    .trim();
  if (!cleaned) return "Nuova chat";
  const capitalized = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  return capitalized.length > 42
    ? `${capitalized.slice(0, 42).trim()}…`
    : capitalized;
}

function extractMemoryFacts(message: string): string[] {
  const text = message.replace(/\s+/g, " ").trim();
  if (text.length < 6 || text.length > 260) return [];

  const lower = text.toLowerCase();
  const explicitMemory = lower.match(
    /(?:ricorda(?:ti)?\s+(?:che\s+)?|memorizza\s+(?:che\s+)?|tieni\s+a\s+mente\s+(?:che\s+)?)(.+)/i
  );
  if (explicitMemory?.[1]) {
    const fact = explicitMemory[1].replace(/[.!?]+$/, "").trim();
    if (fact.length >= 4 && fact.length <= 200) return [fact];
  }

  const profilePatterns = [
    /\b(mi chiamo\s+[^.,;!?]{2,60})/i,
    /\b(il mio (?:brand|marchio|negozio|studio|sito|canale|profilo|business|lavoro|pubblico|target|obiettivo|tono|stile)\s+(?:è|si chiama|sono)\s+[^.,;!?]{2,90})/i,
    /\b(lavoro (?:come|nel|nella|in)\s+[^.,;!?]{3,80})/i,
    /\b(preferisco\s+[^.,;!?]{3,90})/i,
    /\b(scrivo (?:post|contenuti)\s+(?:su|per)\s+[^.,;!?]{3,90})/i,
    /\b(voglio (?:un tono|risposte|che tu)\s+[^.,;!?]{3,90})/i,
  ];

  const found: string[] = [];
  for (const re of profilePatterns) {
    const match = text.match(re);
    if (match?.[1]) {
      const fact = match[1].trim();
      if (fact.length >= 6 && fact.length <= 180) {
        found.push(fact);
      }
    }
  }
  return found;
}

function decodeSourcesHeader(headerValue: string | null): WebSourceChip[] {
  if (!headerValue) return [];
  try {
    const binary = atob(headerValue);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as WebSourceChip[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function formatRelativeDate(ts: number): string {
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return "Adesso";
  if (diffMin < 60) return `${diffMin} min fa`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} h fa`;
  return new Date(ts).toLocaleDateString("it-IT", {
    day: "2-digit",
    month: "short",
  });
}

export function MiniWebBrowser({
  onInsertText,
  onInsertLink: _onInsertLink,
}: MiniWebBrowserProps) {
  void _onInsertLink;

  const [online, setOnline] = useState<boolean | null>(null);
  const [models, setModels] = useState<OllamaModelInfo[]>([]);
  const [chatMode, setChatMode] = useState<"fast" | "think">("fast");

  const [chats, setChats] = useState<ChatSession[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [memory, setMemory] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const [showHistory, setShowHistory] = useState(false);
  const [editingChatId, setEditingChatId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");

  const [input, setInput] = useState("");
  const [generating, setGenerating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Load persisted chats and memory on client mount
  useEffect(() => {
    try {
      const savedChats = localStorage.getItem(CHATS_STORAGE_KEY);
      if (savedChats) {
        const parsed = JSON.parse(savedChats) as ChatSession[];
        if (Array.isArray(parsed)) {
          setChats(parsed);
        }
      }
      const savedMemory = localStorage.getItem(MEMORY_STORAGE_KEY);
      if (savedMemory) {
        const parsed = JSON.parse(savedMemory) as string[];
        if (Array.isArray(parsed)) {
          setMemory(parsed.filter((m) => typeof m === "string"));
        }
      }
    } catch {
      // Ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(CHATS_STORAGE_KEY, JSON.stringify(chats));
    } catch {
      // Ignore storage quota errors
    }
  }, [chats, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(memory));
    } catch {
      // Ignore storage quota errors
    }
  }, [memory, hydrated]);

  async function checkOllamaStatus() {
    try {
      const res = await fetch("/api/ollama-chat", { cache: "no-store" });
      const data = (await res.json()) as {
        online?: boolean;
        defaultModel?: string | null;
        models?: OllamaModelInfo[];
      };
      const list = Array.isArray(data.models) ? data.models : [];
      setOnline(Boolean(data.online) && res.ok);
      setModels(list);
    } catch {
      setOnline(false);
      setModels([]);
    }
  }

  useEffect(() => {
    void checkOllamaStatus();
  }, []);

  const activeChat = chats.find((c) => c.id === activeChatId) ?? null;
  const messages = activeChat?.messages ?? [];

  useEffect(() => {
    if (!showHistory && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, generating, showHistory]);

  const modelsBySizeAsc = [...models].sort(
    (a, b) => (a.size || 0) - (b.size || 0)
  );
  const fastModel =
    modelsBySizeAsc.find((m) => m.name.includes("1b")) ||
    modelsBySizeAsc[0] ||
    null;
  const thinkModel =
    modelsBySizeAsc.length > 1
      ? modelsBySizeAsc[modelsBySizeAsc.length - 1]
      : fastModel;
  const activeModelObj = chatMode === "fast" ? fastModel : thinkModel;
  const selectedModel =
    activeModelObj?.name ||
    (chatMode === "fast" ? "llama3.2:1b" : "llama3:latest");

  const sortedChats = [...chats].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.updatedAt - a.updatedAt;
  });

  function handleCopy(id: string, text: string) {
    void navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev));
    }, 1600);
  }

  function handleStop() {
    abortRef.current?.abort();
    abortRef.current = null;
    setGenerating(false);
  }

  function handleNewChat() {
    handleStop();
    setActiveChatId(null);
    setShowHistory(false);
    setEditingChatId(null);
    setInput("");
    void checkOllamaStatus();
  }

  function handleSelectChat(chat: ChatSession) {
    handleStop();
    setActiveChatId(chat.id);
    setChatMode(chat.mode);
    setShowHistory(false);
    setEditingChatId(null);
  }

  function handleTogglePin(chatId: string) {
    setChats((prev) =>
      prev.map((c) => (c.id === chatId ? { ...c, pinned: !c.pinned } : c))
    );
  }

  function handleStartRename(chat: ChatSession) {
    setEditingChatId(chat.id);
    setEditingTitle(chat.title);
  }

  function handleSaveRename(chatId: string) {
    const trimmed = editingTitle.trim();
    if (trimmed) {
      setChats((prev) =>
        prev.map((c) => (c.id === chatId ? { ...c, title: trimmed } : c))
      );
    }
    setEditingChatId(null);
    setEditingTitle("");
  }

  function handleDeleteChat(chatId: string) {
    setChats((prev) => prev.filter((c) => c.id !== chatId));
    if (activeChatId === chatId) {
      handleStop();
      setActiveChatId(null);
    }
    if (editingChatId === chatId) {
      setEditingChatId(null);
    }
  }

  function handleRemoveMemory(index: number) {
    setMemory((prev) => prev.filter((_m, i) => i !== index));
  }

  function updateChatMessage(
    chatId: string,
    messageId: string,
    updater: (msg: ChatMessage) => ChatMessage
  ) {
    setChats((prev) =>
      prev.map((chat) =>
        chat.id === chatId
          ? {
              ...chat,
              updatedAt: Date.now(),
              messages: chat.messages.map((m) =>
                m.id === messageId ? updater(m) : m
              ),
            }
          : chat
      )
    );
  }

  async function sendPrompt(rawText?: string) {
    const content = (rawText ?? input).trim();
    if (!content || generating) return;

    const now = Date.now();
    const userMsg: ChatMessage = {
      id: `u-${now}`,
      role: "user",
      content,
    };
    const assistantId = `a-${now + 1}`;
    const assistantPlaceholder: ChatMessage = {
      id: assistantId,
      role: "assistant",
      content: "",
    };

    // Learn new persistent facts from user input
    const newFacts = extractMemoryFacts(content);
    let memoryForApi = memory;
    if (newFacts.length > 0) {
      const merged = [...memory];
      for (const fact of newFacts) {
        if (!merged.some((m) => m.toLowerCase() === fact.toLowerCase())) {
          merged.push(fact);
        }
      }
      memoryForApi = merged.slice(-20);
      setMemory(memoryForApi);
    }

    let targetChatId = activeChatId;
    let historyForApi: Array<{ role: "user" | "assistant"; content: string }>;

    if (!targetChatId || !chats.some((c) => c.id === targetChatId)) {
      targetChatId = `chat-${now}`;
      const newChat: ChatSession = {
        id: targetChatId,
        title: generateChatTitle(content),
        messages: [userMsg, assistantPlaceholder],
        pinned: false,
        mode: chatMode,
        createdAt: now,
        updatedAt: now,
      };
      setChats((prev) => [newChat, ...prev]);
      setActiveChatId(targetChatId);
      historyForApi = [{ role: "user", content }];
    } else {
      const existing = chats.find((c) => c.id === targetChatId)!;
      historyForApi = [...existing.messages, userMsg]
        .filter((m) => !m.error)
        .map((m) => ({ role: m.role, content: m.content }));
      setChats((prev) =>
        prev.map((c) =>
          c.id === targetChatId
            ? {
                ...c,
                mode: chatMode,
                updatedAt: now,
                messages: [...c.messages, userMsg, assistantPlaceholder],
              }
            : c
        )
      );
    }

    setShowHistory(false);
    setInput("");
    setGenerating(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/ollama-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: selectedModel || undefined,
          mode: chatMode,
          memory: memoryForApi,
          messages: historyForApi,
        }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const errData = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        setOnline(res.status === 503 ? false : online);
        updateChatMessage(targetChatId, assistantId, (m) => ({
          ...m,
          error: true,
          content:
            errData.error ||
            "Impossibile ottenere risposta da Ollama. Verifica che sia attivo.",
        }));
        return;
      }

      setOnline(true);
      const sources = decodeSourcesHeader(res.headers.get("X-Web-Sources"));
      if (sources.length > 0) {
        updateChatMessage(targetChatId, assistantId, (m) => ({
          ...m,
          sources,
        }));
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let accumulated = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        accumulated += decoder.decode(value, { stream: true });
        const snapshot = accumulated;
        updateChatMessage(targetChatId, assistantId, (m) => ({
          ...m,
          content: snapshot,
        }));
      }

      if (!accumulated.trim()) {
        updateChatMessage(targetChatId, assistantId, (m) => ({
          ...m,
          error: true,
          content: "Risposta vuota ricevuta dal modello.",
        }));
      }
    } catch (err) {
      if ((err as Error)?.name === "AbortError") {
        updateChatMessage(targetChatId, assistantId, (m) =>
          !m.content.trim()
            ? { ...m, content: "Generazione interrotta.", error: true }
            : m
        );
      } else {
        updateChatMessage(targetChatId, assistantId, (m) => ({
          ...m,
          error: true,
          content: "Errore di connessione con Ollama locale.",
        }));
      }
    } finally {
      abortRef.current = null;
      setGenerating(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void sendPrompt();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendPrompt();
    }
  }

  return (
    <div className="flex h-[calc(100dvh-16rem)] min-h-[420px] max-h-[calc(100dvh-13rem)] md:h-full md:min-h-[540px] md:max-h-[calc(100vh-180px)] flex-col overflow-hidden rounded-2xl md:rounded-3xl border border-white/60 bg-white/14 text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.94] shadow-[0_12px_32px_-10px_rgba(15,23,42,0.22),inset_0_1px_1px_rgba(255,255,255,0.8)]">
      {/* Top Chrome */}
      <div className="border-b border-white/25 bg-white/[0.06] px-3 py-2.5 md:px-4 md:py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setShowHistory((prev) => !prev)}
              title="Cronologia chat"
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                showHistory
                  ? "border-white/70 bg-white/28 text-white"
                  : "border-white/45 bg-white/14 text-white/90 hover:bg-white/24"
              }`}
            >
              <History className="h-3.5 w-3.5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="truncate text-xs font-semibold text-white leading-tight">
                  {showHistory ? "Cronologia" : "Ricerca"}
                </h3>
                <span
                  title={
                    online === true
                      ? "Ollama attivo"
                      : online === false
                      ? "Ollama non raggiungibile"
                      : "Connessione..."
                  }
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                    online === true
                      ? "bg-emerald-300 shadow-[0_0_8px_rgba(110,231,183,0.9)]"
                      : online === false
                      ? "bg-rose-300"
                      : "bg-amber-200 animate-pulse"
                  }`}
                />
              </div>
              <p className="truncate text-[10px] text-white/70">
                Ollama • {chatMode === "fast" ? "Fast" : "Think"}
                {activeModelObj?.size
                  ? ` (${formatSizeGb(activeModelObj.size)})`
                  : ""}
                {memory.length > 0 ? ` • ${memory.length} mem` : ""}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <div className="flex items-center rounded-full border border-white/40 bg-white/10 p-0.5 backdrop-blur-md shadow-[inset_0_1px_1px_rgba(255,255,255,0.35)]">
              <button
                type="button"
                onClick={() => setChatMode("fast")}
                title={`Fast${
                  fastModel
                    ? ` • ${fastModel.name} (${formatSizeGb(fastModel.size)})`
                    : " • 1.3 GB"
                }`}
                className={`rounded-full px-2.5 md:px-3 py-1 text-[10px] font-semibold transition-all cursor-pointer ${
                  chatMode === "fast"
                    ? "bg-white/28 text-white shadow-[0_2px_10px_rgba(255,255,255,0.22),inset_0_1px_0_rgba(255,255,255,0.65)]"
                    : "text-white/70 hover:text-white"
                }`}
              >
                Fast
              </button>
              <button
                type="button"
                onClick={() => setChatMode("think")}
                title={`Think${
                  thinkModel
                    ? ` • ${thinkModel.name} (${formatSizeGb(thinkModel.size)})`
                    : " • 4.7 GB"
                }`}
                className={`rounded-full px-2.5 md:px-3 py-1 text-[10px] font-semibold transition-all cursor-pointer ${
                  chatMode === "think"
                    ? "bg-white/28 text-white shadow-[0_2px_10px_rgba(255,255,255,0.22),inset_0_1px_0_rgba(255,255,255,0.65)]"
                    : "text-white/70 hover:text-white"
                }`}
              >
                Think
              </button>
            </div>
            <button
              type="button"
              onClick={handleNewChat}
              title="Nuova chat"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/40 bg-white/12 hover:bg-white/22 transition-colors cursor-pointer"
            >
              <SquarePen className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Offline Banner */}
      {online === false && (
        <div className="mx-3 mt-3 flex items-center justify-between gap-2 rounded-2xl border border-rose-200/40 bg-rose-400/18 px-3 py-2 text-[11px] text-rose-50">
          <span>
            Ollama non è attivo su{" "}
            <code className="font-mono">localhost:11434</code>.
          </span>
          <button
            type="button"
            onClick={() => void checkOllamaStatus()}
            className="shrink-0 rounded-full border border-white/45 bg-white/16 px-2.5 py-0.5 text-[10px] font-semibold hover:bg-white/28 cursor-pointer"
          >
            Riprova
          </button>
        </div>
      )}

      {/* History Drawer View */}
      {showHistory ? (
        <div className="liquid-glass-scroll flex-1 overflow-y-auto px-3.5 py-3.5 space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-white/65">
                Chat salvate ({chats.length})
              </p>
              <button
                type="button"
                onClick={handleNewChat}
                className="inline-flex items-center gap-1 rounded-full border border-white/35 bg-white/12 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-white/22 cursor-pointer"
              >
                <Plus className="h-2.5 w-2.5" />
                Nuova
              </button>
            </div>

            {sortedChats.length === 0 ? (
              <div className="rounded-2xl border border-white/20 bg-white/[0.06] px-3.5 py-5 text-center text-[11px] text-white/70">
                Nessuna chat salvata. Inizia una conversazione per vederla qui.
              </div>
            ) : (
              <div className="space-y-1.5">
                {sortedChats.map((chat) => {
                  const isEditing = editingChatId === chat.id;
                  const isActive = chat.id === activeChatId;
                  return (
                    <div
                      key={chat.id}
                      className={`group rounded-2xl border px-3 py-2 transition-colors ${
                        isActive
                          ? "border-white/55 bg-white/20"
                          : "border-white/20 bg-white/[0.07] hover:bg-white/[0.13]"
                      }`}
                    >
                      {isEditing ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            handleSaveRename(chat.id);
                          }}
                          className="flex items-center gap-1.5"
                        >
                          <input
                            type="text"
                            autoFocus
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Escape") {
                                setEditingChatId(null);
                              }
                            }}
                            className="flex-1 min-w-0 rounded-lg border border-white/50 bg-white/15 px-2 py-1 text-xs text-white focus:outline-none"
                          />
                          <button
                            type="submit"
                            title="Salva"
                            className="rounded-lg border border-emerald-200/50 bg-emerald-300/20 p-1 hover:bg-emerald-300/35 cursor-pointer"
                          >
                            <Check className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            title="Annulla"
                            onClick={() => setEditingChatId(null)}
                            className="rounded-lg border border-white/30 bg-white/10 p-1 hover:bg-white/20 cursor-pointer"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </form>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => handleSelectChat(chat)}
                            className="min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <div className="flex items-center gap-1.5">
                              {chat.pinned && (
                                <Pin className="h-2.5 w-2.5 shrink-0 text-amber-200 fill-amber-200" />
                              )}
                              <span className="truncate text-xs font-medium text-white">
                                {chat.title}
                              </span>
                            </div>
                            <p className="text-[10px] text-white/60">
                              {formatRelativeDate(chat.updatedAt)} •{" "}
                              {chat.mode === "think" ? "Think" : "Fast"}
                            </p>
                          </button>

                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleTogglePin(chat.id)}
                              title={chat.pinned ? "Rimuovi fissata" : "Fissa in alto"}
                              className={`rounded-lg border p-1 transition-colors cursor-pointer ${
                                chat.pinned
                                  ? "border-amber-200/50 bg-amber-300/20 text-amber-100"
                                  : "border-white/25 bg-white/10 text-white/75 hover:bg-white/20 hover:text-white"
                              }`}
                            >
                              <Pin className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStartRename(chat)}
                              title="Rinomina"
                              className="rounded-lg border border-white/25 bg-white/10 p-1 text-white/75 hover:bg-white/20 hover:text-white cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteChat(chat.id)}
                              title="Elimina"
                              className="rounded-lg border border-rose-200/35 bg-rose-400/15 p-1 text-rose-100 hover:bg-rose-400/30 cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Persistent Memory Overview */}
          <div className="space-y-2 border-t border-white/15 pt-3">
            <div className="flex items-center justify-between px-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-white/65">
                Memoria continuativa ({memory.length})
              </p>
              {memory.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMemory([])}
                  className="text-[10px] text-rose-200 hover:text-rose-100 cursor-pointer"
                >
                  Svuota
                </button>
              )}
            </div>
            {memory.length === 0 ? (
              <p className="px-1 text-[11px] text-white/60 leading-relaxed">
                Scrivi ad esempio &ldquo;ricorda che il mio brand si chiama…&rdquo; per far memorizzare informazioni tra una chat e l&apos;altra.
              </p>
            ) : (
              <div className="space-y-1">
                {memory.map((fact, idx) => (
                  <div
                    key={`${idx}-${fact.slice(0, 12)}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-2.5 py-1.5 text-[11px] text-white/90"
                  >
                    <span className="truncate">{fact}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveMemory(idx)}
                      title="Dimentica"
                      className="shrink-0 text-white/55 hover:text-rose-200 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Messages */
        <div
          ref={scrollRef}
          className="liquid-glass-scroll flex-1 overflow-y-auto px-3.5 py-4 space-y-3"
        >
          {messages.length === 0 ? (
            <div className="space-y-4 py-3">
              <div className="flex items-center gap-2 px-1 text-xs font-semibold text-white">
                <Sparkles className="h-4 w-4 text-sky-200" />
                <span>Assistente AI locale con Ollama</span>
              </div>

              <div className="space-y-2">
                <p className="px-1 text-[10px] font-semibold uppercase tracking-wider text-white/65">
                  Spunti rapidi
                </p>
                <div className="flex flex-col gap-1.5">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendPrompt(prompt)}
                      disabled={generating}
                      className="rounded-2xl border border-white/30 bg-white/10 px-3 py-2 text-left text-[11px] font-medium text-white/95 hover:bg-white/20 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${
                  msg.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                {msg.role === "user" ? (
                  <div className="max-w-[85%] rounded-2xl rounded-br-md border border-sky-200/45 bg-sky-300/25 px-3.5 py-2 text-xs leading-relaxed text-white whitespace-pre-wrap">
                    {msg.content}
                  </div>
                ) : (
                  <div
                    className={`max-w-[92%] space-y-2 rounded-2xl rounded-bl-md border px-3.5 py-2.5 text-xs leading-relaxed ${
                      msg.error
                        ? "border-rose-200/45 bg-rose-400/18 text-rose-50"
                        : "border-white/25 bg-white/[0.10] text-white/95"
                    }`}
                  >
                    {msg.content ? (
                      <p className="whitespace-pre-wrap break-words">
                        {msg.content}
                      </p>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-white/75">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        {chatMode === "think"
                          ? "Elaborazione approfondita..."
                          : "Sto rispondendo..."}
                      </span>
                    )}

                    {msg.sources && msg.sources.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {msg.sources.map((src) => (
                          <a
                            key={`${msg.id}-src-${src.index}`}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={src.title}
                            className="inline-flex max-w-full items-center gap-1 rounded-full border border-white/25 bg-white/10 px-2 py-0.5 text-[10px] text-white/85 hover:bg-white/20 hover:text-white transition-colors"
                          >
                            <span className="font-semibold text-sky-200">
                              [{src.index}]
                            </span>
                            <span className="truncate max-w-[140px]">
                              {src.domain}
                            </span>
                            <ExternalLink className="h-2.5 w-2.5 shrink-0 opacity-70" />
                          </a>
                        ))}
                      </div>
                    )}

                    {msg.content && !msg.error && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5 border-t border-white/10">
                        <button
                          type="button"
                          onClick={() => onInsertText(msg.content)}
                          className="inline-flex items-center gap-1 rounded-full border border-sky-200/45 bg-sky-300/20 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-sky-300/32 cursor-pointer"
                        >
                          <Plus className="h-2.5 w-2.5" />
                          Inserisci
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 rounded-full border border-white/30 bg-white/10 px-2 py-0.5 text-[10px] font-medium text-white/85 hover:bg-white/20 cursor-pointer"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="h-2.5 w-2.5 text-emerald-200" />
                              Copiato
                            </>
                          ) : (
                            <>
                              <Copy className="h-2.5 w-2.5" />
                              Copia
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-white/20 bg-white/[0.06] p-2.5 md:p-3"
      >
        <div className="flex items-end gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
            placeholder="Scrivi una domanda o chiedi un post..."
            className="max-h-28 min-h-[38px] flex-1 min-w-0 resize-none rounded-2xl border border-white/45 bg-white/12 px-3.5 py-2 text-xs text-white placeholder:text-white/60 focus:outline-none focus:ring-2 focus:ring-white/55"
          />
          {generating ? (
            <button
              type="button"
              onClick={handleStop}
              title="Interrompi"
              className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-2xl border border-rose-200/50 bg-rose-400/25 text-white hover:bg-rose-400/35 transition-colors cursor-pointer"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              title="Invia"
              className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-2xl border border-white/55 bg-white/22 text-white hover:bg-white/32 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
