"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  MessageCircle,
  Pencil,
  Phone,
  Pin,
  Plus,
  Reply,
  Search,
  Send,
  Trash2,
  UserPlus,
  UserX,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { MOCK_USER_COOKIE, type MockUser } from "@/lib/supabase/mock";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassButton } from "@/components/ui/GlassButton";
import {
  ChatComposerBar,
  LinkedMessageText,
  LiveActivityBubble,
  LiveActivityInline,
  MessageMediaList,
  type PendingFile,
  type SharedAttachment,
} from "@/components/chat/ChatComposerBar";
import { ProfileAvatar } from "@/components/chat/ProfileAvatar";
import {
  DeleteMessageModal,
  MessageContextMenu,
  MessageEditModal,
  MessageInfoModal,
  PinnedMessagesBanner,
  ReplyPreviewBar,
  ReplyQuoteBlock,
  SelectionActionBar,
  getActionableMessagePreview,
  type ReplyReference,
} from "@/components/chat/MessageActionsUI";
import {
  installChatAudioUnlock,
  playMessageSentSound,
} from "@/lib/chatSounds";
import { PostPreviewCard } from "@/components/posts/PostPreviewCard";
import { ChatPostPickerModal } from "@/components/posts/ChatPostPickerModal";
import {
  formatPostShareTextClient,
  toPostPreviewClient,
  type SharedPostPreview,
  type SocialPost,
} from "@/lib/postTypes";

interface SharedMessage {
  id: string;
  fromPhone: string;
  toPhone: string;
  senderRole: "manager" | "client";
  senderName: string;
  text: string;
  attachment?: SharedAttachment;
  attachments?: SharedAttachment[];
  postPreview?: SharedPostPreview;
  createdAt: string;
  timeLabel: string;
  editedAt?: string;
  pinned?: boolean;
  pinnedAt?: string;
  readAt?: string;
  replyTo?: ReplyReference;
}

interface SharedReadCursor {
  ownerPhone: string;
  peerPhone: string;
  lastReadAt: string;
}

interface SharedAccount {
  id: string;
  role: "manager" | "client";
  name: string;
  phone: string;
  avatarUrl?: string;
  lastSeenAt?: string;
}

interface SharedAlias {
  ownerPhone: string;
  contactPhone: string;
  customName: string;
}

type LiveActivityKind = "typing" | "recording";

interface SharedLiveActivity {
  fromPhone: string;
  toPhone: string;
  kind: LiveActivityKind;
  updatedAt: string;
}

interface ChatContact {
  phone: string;
  defaultName: string;
  displayName: string;
  registeredRole?: "manager" | "client";
  avatarUrl?: string;
  lastSeenAt?: string;
  messages: SharedMessage[];
}

function phonesMatch(a: string, b: string): boolean {
  const na = a.replace(/\D/g, "");
  const nb = b.replace(/\D/g, "");
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.length >= 9 && nb.length >= 9) {
    return na.endsWith(nb) || nb.endsWith(na);
  }
  return false;
}

function buildWhatsAppInviteUrl(rawPhone: string, clientName: string): string {
  const digits = rawPhone.replace(/\D/g, "");
  const chatUrl =
    typeof window !== "undefined"
      ? `${window.location.protocol}//${window.location.hostname}:3001/?phone=${encodeURIComponent(
          rawPhone
        )}`
      : `http://localhost:3001/?phone=${encodeURIComponent(rawPhone)}`;
  const text = `Ciao ${clientName}! Ti invito a collegarti su OkClient Chat per messaggiare direttamente con noi: ${chatUrl}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

function getMessageAttachments(msg: SharedMessage): SharedAttachment[] {
  if (Array.isArray(msg.attachments) && msg.attachments.length > 0) {
    return msg.attachments;
  }
  if (msg.attachment) return [msg.attachment];
  return [];
}

function formatPresence(
  lastSeenAt?: string,
  registeredRole?: "manager" | "client"
): { online: boolean; label: string } {
  if (!lastSeenAt) {
    return {
      online: false,
      label: registeredRole ? "Offline" : "Offline • Non registrato",
    };
  }
  const seen = new Date(lastSeenAt);
  const diffMs = Date.now() - seen.getTime();
  if (diffMs < 25_000) {
    return { online: true, label: "Online" };
  }
  const now = new Date();
  const hh = String(seen.getHours()).padStart(2, "0");
  const mm = String(seen.getMinutes()).padStart(2, "0");
  const sameDay =
    seen.getDate() === now.getDate() &&
    seen.getMonth() === now.getMonth() &&
    seen.getFullYear() === now.getFullYear();

  if (sameDay) {
    return { online: false, label: `Offline • Ultimo accesso oggi alle ${hh}:${mm}` };
  }
  const dd = String(seen.getDate()).padStart(2, "0");
  const mo = String(seen.getMonth() + 1).padStart(2, "0");
  return {
    online: false,
    label: `Offline • Ultimo accesso il ${dd}/${mo} alle ${hh}:${mm}`,
  };
}

export default function ManagerChatPage() {
  const [manager, setManager] = useState<{
    id: string;
    name: string;
    email: string;
    phone: string;
  } | null>(null);
  const [phoneSetupInput, setPhoneSetupInput] = useState("");
  const [savingPhone, setSavingPhone] = useState(false);

  const [messages, setMessages] = useState<SharedMessage[]>([]);
  const [accounts, setAccounts] = useState<SharedAccount[]>([]);
  const [aliases, setAliases] = useState<SharedAlias[]>([]);
  const [peerReadCursors, setPeerReadCursors] = useState<SharedReadCursor[]>([]);
  const [peerActivities, setPeerActivities] = useState<SharedLiveActivity[]>([]);
  const [isVoiceRecording, setIsVoiceRecording] = useState(false);
  const [localClients, setLocalClients] = useState<
    Array<{ id: string; name: string; contact_email?: string; phone?: string }>
  >([]);

  const [newChatOpen, setNewChatOpen] = useState(false);
  const [newChatTab, setNewChatTab] = useState<"clients" | "create">("clients");
  const [clientPickerSearch, setClientPickerSearch] = useState("");
  const [newClientName, setNewClientName] = useState("");
  const [newClientEmail, setNewClientEmail] = useState("");
  const [newClientPhone, setNewClientPhone] = useState("");
  const [newClientLang, setNewClientLang] = useState<"it" | "en">("it");
  const [newClientPhoneCheck, setNewClientPhoneCheck] = useState<{
    checking: boolean;
    account: SharedAccount | null;
  }>({ checking: false, account: null });
  const [newClientError, setNewClientError] = useState<string | null>(null);
  const [creatingNewClient, setCreatingNewClient] = useState(false);

  const [activePhone, setActivePhone] = useState<string>("");
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const [editingAlias, setEditingAlias] = useState(false);
  const [aliasInput, setAliasInput] = useState("");
  const [lightboxImage, setLightboxImage] = useState<{
    url: string;
    name: string;
  } | null>(null);

  const [contextMenu, setContextMenu] = useState<{
    msg: SharedMessage;
    x: number;
    y: number;
  } | null>(null);
  const [infoMessage, setInfoMessage] = useState<SharedMessage | null>(null);
  const [editingMessage, setEditingMessage] = useState<SharedMessage | null>(
    null
  );
  const [savingMessageEdit, setSavingMessageEdit] = useState(false);
  const [deleteTargetMessages, setDeleteTargetMessages] = useState<
    SharedMessage[] | null
  >(null);
  const [deletingMessages, setDeletingMessages] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);
  const [postPickerOpen, setPostPickerOpen] = useState(false);
  const [actionToast, setActionToast] = useState<string | null>(null);
  const [replyTarget, setReplyTarget] = useState<ReplyReference | null>(null);
  const [swipingMsg, setSwipingMsg] = useState<{
    id: string;
    offsetX: number;
  } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textInputRef = useRef<HTMLInputElement | null>(null);
  const sendingRef = useRef(false);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressOriginRef = useRef<{ x: number; y: number } | null>(null);
  const longPressTriggeredRef = useRef(false);
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSentActivityRef = useRef<{
    toPhone: string;
    kind: LiveActivityKind | null;
  }>({ toPhone: "", kind: null });
  const prevActivitiesRef = useRef<SharedLiveActivity[]>([]);
  const swipeStateRef = useRef<{
    msg: SharedMessage;
    pointerId: number;
    startX: number;
    startY: number;
    active: boolean;
    triggered: boolean;
  } | null>(null);

  useEffect(() => {
    installChatAudioUnlock();
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) return;
      const meta = data.user.user_metadata as
        | { full_name?: string; phone?: string }
        | undefined;
      const email = data.user.email ?? "";
      const name =
        meta?.full_name?.trim() || (email ? email.split("@")[0] : "Manager");
      const phone = meta?.phone?.trim() ?? "";
      setManager({ id: data.user.id, name, email, phone });

      supabase
        .from("clients")
        .select("id, name, contact_email, phone")
        .order("created_at", { ascending: false })
        .then(({ data: dbClients }) => {
          if (Array.isArray(dbClients) && dbClients.length > 0) {
            setLocalClients(
              dbClients.map((c) => ({
                id: String(c.id),
                name: String(c.name ?? ""),
                contact_email: c.contact_email ? String(c.contact_email) : undefined,
                phone: c.phone ? String(c.phone) : undefined,
              }))
            );
          }
        });
    });

    try {
      const raw = localStorage.getItem("okclient_mock_db_clients");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setLocalClients((prev) => (prev.length > 0 ? prev : parsed));
        }
      }
    } catch {
      // ignore
    }

    if (typeof window !== "undefined") {
      const paramPhone = new URLSearchParams(window.location.search).get("phone");
      if (paramPhone) {
        setActivePhone(paramPhone);
        setMobileShowChat(true);
      }
    }
  }, []);

  const fetchChatData = useCallback(async () => {
    if (!manager?.phone) return;
    try {
      const res = await fetch(
        `/api/messaging/messages?userPhone=${encodeURIComponent(manager.phone)}`
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        messages?: SharedMessage[];
        accounts?: SharedAccount[];
        aliases?: SharedAlias[];
        peerReadCursors?: SharedReadCursor[];
        activities?: SharedLiveActivity[];
      };
      if (Array.isArray(data.messages)) setMessages(data.messages);
      if (Array.isArray(data.accounts)) setAccounts(data.accounts);
      if (Array.isArray(data.aliases)) setAliases(data.aliases);
      if (Array.isArray(data.peerReadCursors)) {
        setPeerReadCursors(data.peerReadCursors);
      }
      if (Array.isArray(data.activities)) {
        prevActivitiesRef.current = data.activities;
        setPeerActivities(data.activities);
      }
    } catch {
      // ignore
    }
  }, [manager?.phone]);

  useEffect(() => {
    const trimmed = newClientPhone.trim();
    if (!newChatOpen || newChatTab !== "create" || trimmed.replace(/\D/g, "").length < 6) {
      setNewClientPhoneCheck({ checking: false, account: null });
      return;
    }

    let cancelled = false;
    setNewClientPhoneCheck({ checking: true, account: null });
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/messaging/accounts?phone=${encodeURIComponent(trimmed)}`
        );
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { account?: SharedAccount | null };
        if (!cancelled) {
          setNewClientPhoneCheck({
            checking: false,
            account: data.account ?? null,
          });
        }
      } catch {
        if (!cancelled) {
          setNewClientPhoneCheck({ checking: false, account: null });
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [newClientPhone, newChatOpen, newChatTab]);

  useEffect(() => {
    if (!manager?.phone) return;
    fetchChatData();
    const interval = setInterval(fetchChatData, 2000);
    const onAccountUpdated = (ev: Event) => {
      const detail = (
        ev as CustomEvent<{ name?: string; phone?: string } | undefined>
      ).detail;
      if (detail) {
        setManager((prev) =>
          prev
            ? {
                ...prev,
                name: detail.name ?? prev.name,
                phone: detail.phone ?? prev.phone,
              }
            : prev
        );
      }
      void fetchChatData();
    };
    window.addEventListener("okclient-account-updated", onAccountUpdated);
    return () => {
      clearInterval(interval);
      window.removeEventListener("okclient-account-updated", onAccountUpdated);
    };
  }, [manager?.phone, fetchChatData]);

  useEffect(() => {
    if (!manager?.phone) return;
    let cancelled = false;

    const pollActivity = async () => {
      try {
        const res = await fetch(
          `/api/messaging/activity?userPhone=${encodeURIComponent(
            manager.phone
          )}`
        );
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          activities?: SharedLiveActivity[];
        };
        if (cancelled || !Array.isArray(data.activities)) return;
        const prevList = prevActivitiesRef.current;
        const endedAny = prevList.some(
          (prev) =>
            !data.activities!.some(
              (curr) =>
                phonesMatch(curr.fromPhone, prev.fromPhone) &&
                curr.kind === prev.kind
            )
        );
        prevActivitiesRef.current = data.activities;
        setPeerActivities(data.activities);
        if (endedAny) {
          void fetchChatData();
        }
      } catch {
        // ignore
      }
    };

    void pollActivity();
    const interval = setInterval(pollActivity, 650);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [manager?.phone, fetchChatData]);

  async function handleSaveManagerPhone(e: FormEvent) {
    e.preventDefault();
    if (!manager || !phoneSetupInput.trim()) return;
    setSavingPhone(true);
    const nextPhone = phoneSetupInput.trim();

    const updatedUser: MockUser = {
      id: manager.id,
      email: manager.email,
      user_metadata: {
        full_name: manager.name,
        preferred_language: "it",
        phone: nextPhone,
      },
    };
    document.cookie = `${MOCK_USER_COOKIE}=${encodeURIComponent(
      JSON.stringify(updatedUser)
    )}; path=/; max-age=604800`;

    await fetch("/api/messaging/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: manager.id,
        role: "manager",
        name: manager.name,
        email: manager.email,
        phone: nextPhone,
      }),
    }).catch(() => {});

    setManager({ ...manager, phone: nextPhone });
    setSavingPhone(false);
  }

  const contacts = useMemo<ChatContact[]>(() => {
    if (!manager?.phone) return [];
    const map = new Map<string, ChatContact>();

    function ensureContact(rawPhone: string, fallbackName: string) {
      const digits = rawPhone.replace(/\D/g, "");
      if (!digits || phonesMatch(rawPhone, manager!.phone)) return null;
      const existing = Array.from(map.values()).find((c) =>
        phonesMatch(c.phone, rawPhone)
      );
      if (existing) return existing;

      const matchedAcc =
        accounts.find(
          (acc) => phonesMatch(acc.phone, rawPhone) && acc.role === "client"
        ) ?? accounts.find((acc) => phonesMatch(acc.phone, rawPhone));
      const matchedAlias = aliases.find((al) =>
        phonesMatch(al.contactPhone, rawPhone)
      );
      const defaultName = matchedAcc?.name || fallbackName || rawPhone;
      const item: ChatContact = {
        phone: rawPhone,
        defaultName,
        displayName: matchedAlias?.customName || defaultName,
        registeredRole: matchedAcc?.role,
        avatarUrl: matchedAcc?.avatarUrl,
        lastSeenAt: matchedAcc?.lastSeenAt,
        messages: [],
      };
      map.set(digits, item);
      return item;
    }

    for (const c of localClients) {
      if (c.phone) ensureContact(c.phone, c.name);
    }

    if (activePhone) {
      ensureContact(activePhone, activePhone);
    }

    for (const msg of messages) {
      const isMe = phonesMatch(msg.fromPhone, manager.phone);
      const peerPhone = isMe ? msg.toPhone : msg.fromPhone;
      const contact = ensureContact(
        peerPhone,
        !isMe ? msg.senderName : peerPhone
      );
      if (contact) {
        contact.messages.push(msg);
      }
    }

    const list = Array.from(map.values());
    list.sort((a, b) => {
      const aLast = a.messages[a.messages.length - 1]?.createdAt ?? "";
      const bLast = b.messages[b.messages.length - 1]?.createdAt ?? "";
      return bLast.localeCompare(aLast);
    });
    return list;
  }, [manager, localClients, accounts, aliases, messages, activePhone]);

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter(
      (c) =>
        c.displayName.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
    );
  }, [contacts, search]);

  const activeContact = useMemo(() => {
    if (activePhone) {
      const found = contacts.find((c) => phonesMatch(c.phone, activePhone));
      if (found) return found;
    }
    return contacts[0] ?? null;
  }, [contacts, activePhone]);

  const pinnedMessages = useMemo(() => {
    if (!activeContact) return [];
    return activeContact.messages.filter((m) => Boolean(m.pinned));
  }, [activeContact]);

  const selectedMessages = useMemo(() => {
    if (!activeContact || selectedIds.length === 0) return [];
    const set = new Set(selectedIds);
    return activeContact.messages.filter((m) => set.has(m.id));
  }, [activeContact, selectedIds]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeContact?.phone, activeContact?.messages.length]);

  const activePeerActivity = activeContact
    ? peerActivities.find((a) =>
        phonesMatch(a.fromPhone, activeContact.phone)
      ) ?? null
    : null;

  useEffect(() => {
    if (activePeerActivity) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [activePeerActivity?.kind, activeContact?.phone]);

  const localActivityKind: LiveActivityKind | null =
    manager?.phone && activeContact?.phone
      ? isVoiceRecording
        ? "recording"
        : draft.trim().length > 0 && !sending
          ? "typing"
          : null
      : null;

  useEffect(() => {
    if (!manager?.phone) return;
    const myPhone = manager.phone;
    const targetPhone = activeContact?.phone ?? "";
    const prev = lastSentActivityRef.current;

    const sendStatus = (
      toPhone: string,
      kind: LiveActivityKind | null,
      keepalive = false
    ) => {
      if (!toPhone) return;
      fetch("/api/messaging/activity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fromPhone: myPhone, toPhone, kind }),
        keepalive,
      }).catch(() => {});
    };

    if (prev.toPhone && !phonesMatch(prev.toPhone, targetPhone) && prev.kind) {
      sendStatus(prev.toPhone, null, true);
    }

    if (!targetPhone) {
      lastSentActivityRef.current = { toPhone: "", kind: null };
      return;
    }

    if (
      !phonesMatch(prev.toPhone, targetPhone) ||
      prev.kind !== localActivityKind
    ) {
      sendStatus(targetPhone, localActivityKind);
      lastSentActivityRef.current = {
        toPhone: targetPhone,
        kind: localActivityKind,
      };
    }

    if (!localActivityKind) return;

    const heartbeat = setInterval(() => {
      sendStatus(targetPhone, localActivityKind);
    }, 2500);

    const clearOnHide = () => {
      sendStatus(targetPhone, null, true);
    };
    window.addEventListener("pagehide", clearOnHide);

    return () => {
      clearInterval(heartbeat);
      window.removeEventListener("pagehide", clearOnHide);
    };
  }, [manager?.phone, activeContact?.phone, localActivityKind]);

  useEffect(() => {
    const myPhone = manager?.phone;
    return () => {
      const prev = lastSentActivityRef.current;
      if (myPhone && prev.toPhone && prev.kind) {
        fetch("/api/messaging/activity", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fromPhone: myPhone,
            toPhone: prev.toPhone,
            kind: null,
          }),
          keepalive: true,
        }).catch(() => {});
      }
    };
  }, [manager?.phone]);

  useEffect(() => {
    if (!manager?.phone || !activeContact?.phone) return;
    const isVisible =
      (typeof window === "undefined" ||
        window.innerWidth >= 768 ||
        mobileShowChat) &&
      (typeof document === "undefined" ||
        document.visibilityState === "visible");
    if (!isVisible) return;

    fetch("/api/messaging/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ownerPhone: manager.phone,
        peerPhone: activeContact.phone,
      }),
    }).catch(() => {});
  }, [
    manager?.phone,
    activeContact?.phone,
    activeContact?.messages.length,
    mobileShowChat,
  ]);

  function handleAddFiles(fileList: FileList) {
    setSendError(null);
    const added: PendingFile[] = Array.from(fileList).map((file, idx) => ({
      id: `pf-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      file,
      name: file.name,
      mimeType: file.type || "application/octet-stream",
      size: file.size,
      previewUrl: file.type.startsWith("image/")
        ? URL.createObjectURL(file)
        : undefined,
    }));
    setPendingFiles((prev) => [...prev, ...added]);
  }

  function removePendingFile(id: string) {
    setPendingFiles((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  }

  const uploadFiles = useCallback(async (files: File[]): Promise<SharedAttachment[]> => {
    const formData = new FormData();
    for (const file of files) {
      formData.append("files", file);
    }
    const uploadRes = await fetch("/api/messaging/upload", {
      method: "POST",
      body: formData,
    });
    if (!uploadRes.ok) {
      throw new Error("Errore durante il caricamento degli allegati.");
    }
    const uploadData = (await uploadRes.json()) as {
      attachments?: SharedAttachment[];
    };
    return uploadData.attachments ?? [];
  }, []);

  const sendMessage = useCallback(async () => {
    const text = draft.trim();
    if (
      sendingRef.current ||
      (!text && pendingFiles.length === 0) ||
      !manager?.phone ||
      !activeContact
    ) {
      return;
    }

    sendingRef.current = true;
    setSending(true);
    setSendError(null);

    const filesToSend = [...pendingFiles];
    const draftToSend = text;

    try {
      const uploadedAttachments =
        filesToSend.length > 0
          ? await uploadFiles(filesToSend.map((f) => f.file))
          : [];

      const res = await fetch("/api/messaging/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromPhone: manager.phone,
          toPhone: activeContact.phone,
          senderRole: "manager",
          senderName: manager.name,
          text: draftToSend,
          attachments: uploadedAttachments,
          replyTo: replyTarget ?? undefined,
        }),
      });

      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(errBody.error || "Impossibile inviare il messaggio.");
      }

      for (const f of filesToSend) {
        if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
      }
      setDraft("");
      setPendingFiles([]);
      setReplyTarget(null);
      void playMessageSentSound();
      await fetchChatData();
      textInputRef.current?.focus();
    } catch (err) {
      setSendError(
        err instanceof Error ? err.message : "Errore durante l'invio."
      );
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }, [draft, pendingFiles, manager, activeContact, replyTarget, uploadFiles, fetchChatData]);

  const handleSendVoiceFile = useCallback(
    async (voiceFile: File) => {
      if (sendingRef.current || !manager?.phone || !activeContact) return;
      sendingRef.current = true;
      setSending(true);
      setSendError(null);

      try {
        const uploadedAttachments = await uploadFiles([voiceFile]);
        const res = await fetch("/api/messaging/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fromPhone: manager.phone,
            toPhone: activeContact.phone,
            senderRole: "manager",
            senderName: manager.name,
            text: "",
            attachments: uploadedAttachments,
            replyTo: replyTarget ?? undefined,
          }),
        });
        if (!res.ok) {
          throw new Error("Impossibile inviare il vocale.");
        }
        setReplyTarget(null);
        void playMessageSentSound();
        await fetchChatData();
      } catch (err) {
        setSendError(
          err instanceof Error ? err.message : "Errore durante l'invio."
        );
      } finally {
        sendingRef.current = false;
        setSending(false);
      }
    },
    [manager, activeContact, replyTarget, uploadFiles, fetchChatData]
  );

  const handleSendPostToChat = useCallback(
    async (post: SocialPost) => {
      if (sendingRef.current || !manager?.phone || !activeContact) return;
      sendingRef.current = true;
      setSending(true);
      setSendError(null);

      try {
        const shareText = formatPostShareTextClient(post);
        const attachments: SharedAttachment[] = post.imageUrl
          ? [
              {
                id: post.imageId,
                name: post.imageName || `${post.title || "post"}.png`,
                mimeType: post.imageMimeType || "image/png",
                size: post.imageSize || 0,
                url: post.imageUrl,
              },
            ]
          : [];

        const res = await fetch("/api/messaging/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fromPhone: manager.phone,
            toPhone: activeContact.phone,
            senderRole: "manager",
            senderName: manager.name,
            text: shareText,
            attachments,
            postPreview: toPostPreviewClient(post),
            replyTo: replyTarget ?? undefined,
          }),
        });

        if (!res.ok) {
          throw new Error("Impossibile inviare il post in chat.");
        }

        await fetch(`/api/posts/${encodeURIComponent(post.id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: "inviato",
            addShare: {
              clientName: activeContact.displayName,
              clientPhone: activeContact.phone,
              sharedAt: new Date().toISOString(),
            },
          }),
        }).catch(() => {});

        setReplyTarget(null);
        void playMessageSentSound();
        await fetchChatData();
      } catch (err) {
        setSendError(
          err instanceof Error ? err.message : "Errore durante l'invio del post."
        );
      } finally {
        sendingRef.current = false;
        setSending(false);
      }
    },
    [manager, activeContact, replyTarget, fetchChatData]
  );

  // Pressing Enter anywhere while active chat is open sends identically to clicking the Send button
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && lightboxImage) {
        setLightboxImage(null);
        return;
      }
      if (e.key === "Escape" && newChatOpen) {
        setNewChatOpen(false);
        return;
      }
      if (e.key === "Escape" && editingAlias) {
        setEditingAlias(false);
        return;
      }
      if (e.key === "Escape" && selectionMode) {
        setSelectionMode(false);
        setSelectedIds([]);
        return;
      }
      if (e.key === "Escape" && replyTarget) {
        setReplyTarget(null);
        return;
      }
      if (e.key === "Escape" && postPickerOpen) {
        setPostPickerOpen(false);
        return;
      }
      if (e.key !== "Enter" || e.shiftKey) return;
      if (
        editingAlias ||
        newChatOpen ||
        postPickerOpen ||
        editingMessage ||
        infoMessage ||
        Boolean(deleteTargetMessages) ||
        Boolean(contextMenu) ||
        lightboxImage ||
        !activeContact
      ) {
        return;
      }
      const activeEl = document.activeElement;
      if (
        activeEl &&
        activeEl !== textInputRef.current &&
        (activeEl.tagName === "INPUT" ||
          activeEl.tagName === "TEXTAREA" ||
          activeEl.tagName === "BUTTON")
      ) {
        return;
      }
      if (draft.trim() || pendingFiles.length > 0) {
        e.preventDefault();
        void sendMessage();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeContact,
    draft,
    pendingFiles.length,
    editingAlias,
    newChatOpen,
    editingMessage,
    infoMessage,
    deleteTargetMessages,
    contextMenu,
    selectionMode,
    replyTarget,
    lightboxImage,
    sendMessage,
  ]);

  function showActionToast(msg: string) {
    setActionToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setActionToast(null);
    }, 2400);
  }

  function resolveMessageReadAt(msg: SharedMessage): string | undefined {
    if (msg.readAt) return msg.readAt;
    const cursor = peerReadCursors.find(
      (c) =>
        phonesMatch(c.ownerPhone, msg.toPhone) &&
        c.lastReadAt >= msg.createdAt
    );
    return cursor?.lastReadAt;
  }

  function toggleSelectMessage(messageId: string) {
    setSelectedIds((prev) =>
      prev.includes(messageId)
        ? prev.filter((id) => id !== messageId)
        : [...prev, messageId]
    );
  }

  function clearLongPressTimer() {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressOriginRef.current = null;
  }

  function startReplyToMessage(msg: SharedMessage) {
    const isMe = Boolean(manager?.phone && phonesMatch(msg.fromPhone, manager.phone));
    setReplyTarget({
      messageId: msg.id,
      senderName: isMe ? "Tu" : activeContact?.displayName || msg.senderName,
      fromPhone: msg.fromPhone,
      preview: getActionableMessagePreview(msg),
    });
    setTimeout(() => textInputRef.current?.focus(), 0);
  }

  function handleMessagePointerDown(
    e: ReactPointerEvent<HTMLDivElement>,
    msg: SharedMessage
  ) {
    if (selectionMode || e.button === 2) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest("a, button, input, textarea, [role='slider']")) {
      return;
    }
    clearLongPressTimer();
    longPressTriggeredRef.current = false;
    longPressOriginRef.current = { x: e.clientX, y: e.clientY };
    swipeStateRef.current = {
      msg,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      active: false,
      triggered: false,
    };
    const x = e.clientX;
    const y = e.clientY;
    longPressTimerRef.current = setTimeout(() => {
      longPressTriggeredRef.current = true;
      swipeStateRef.current = null;
      setSwipingMsg(null);
      setContextMenu({ msg, x, y });
    }, 450);
  }

  function handleMessagePointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (longPressOriginRef.current) {
      const dxAbs = Math.abs(e.clientX - longPressOriginRef.current.x);
      const dyAbs = Math.abs(e.clientY - longPressOriginRef.current.y);
      if (dxAbs > 8 || dyAbs > 8) {
        clearLongPressTimer();
      }
    }

    const swipe = swipeStateRef.current;
    if (!swipe || swipe.pointerId !== e.pointerId) return;
    const dx = e.clientX - swipe.startX;
    const dy = e.clientY - swipe.startY;

    if (!swipe.active) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
        swipeStateRef.current = null;
        return;
      }
      if (dx > 12 && dx > Math.abs(dy)) {
        swipe.active = true;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      } else {
        return;
      }
    }

    const offsetX = Math.min(76, Math.max(0, dx * 0.85));
    swipe.triggered = offsetX >= 48;
    setSwipingMsg({ id: swipe.msg.id, offsetX });
  }

  function handleMessagePointerEnd() {
    clearLongPressTimer();
    const swipe = swipeStateRef.current;
    if (swipe) {
      if (swipe.triggered) {
        startReplyToMessage(swipe.msg);
      }
      swipeStateRef.current = null;
      setSwipingMsg(null);
    }
  }

  function handleMessageContextMenu(
    e: ReactMouseEvent<HTMLDivElement>,
    msg: SharedMessage
  ) {
    e.preventDefault();
    clearLongPressTimer();
    setContextMenu({ msg, x: e.clientX, y: e.clientY });
  }

  function handleCopyTexts(list: SharedMessage[]) {
    const combined = list
      .map((m) => m.text.trim())
      .filter(Boolean)
      .join("\n");
    if (!combined) return;
    void navigator.clipboard?.writeText(combined);
    showActionToast(
      list.length > 1 ? "Messaggi copiati" : "Messaggio copiato"
    );
  }

  async function handlePinMessages(ids: string[], pinned: boolean) {
    if (!manager?.phone || ids.length === 0) return;
    const nowIso = new Date().toISOString();
    const idSet = new Set(ids);
    setMessages((prev) =>
      prev.map((m) =>
        idSet.has(m.id)
          ? { ...m, pinned, pinnedAt: pinned ? nowIso : undefined }
          : m
      )
    );
    await fetch("/api/messaging/messages", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "pin",
        userPhone: manager.phone,
        messageIds: ids,
        pinned,
      }),
    }).catch(() => {});
    await fetchChatData();
    showActionToast(
      pinned
        ? ids.length > 1
          ? "Messaggi fissati"
          : "Messaggio fissato"
        : "Fissaggio rimosso"
    );
  }

  async function handleSaveEditedMessage(messageId: string, newText: string) {
    if (!manager?.phone) return;
    setSavingMessageEdit(true);
    try {
      const res = await fetch("/api/messaging/messages", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "edit",
          userPhone: manager.phone,
          messageId,
          text: newText,
        }),
      });
      if (res.ok) {
        setEditingMessage(null);
        await fetchChatData();
        showActionToast("Messaggio modificato");
      }
    } finally {
      setSavingMessageEdit(false);
    }
  }

  async function handleDeleteMessages(
    ids: string[],
    scope: "me" | "everyone"
  ) {
    if (!manager?.phone || ids.length === 0) return;
    setDeletingMessages(true);
    try {
      const idSet = new Set(ids);
      setMessages((prev) => prev.filter((m) => !idSet.has(m.id)));
      setSelectedIds([]);
      setSelectionMode(false);
      setDeleteTargetMessages(null);
      await fetch("/api/messaging/messages", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userPhone: manager.phone,
          messageIds: ids,
          scope,
        }),
      }).catch(() => {});
      await fetchChatData();
      showActionToast(
        scope === "everyone"
          ? ids.length > 1
            ? "Messaggi eliminati per tutti"
            : "Messaggio eliminato per tutti"
          : ids.length > 1
            ? "Messaggi eliminati per te"
            : "Messaggio eliminato per te"
      );
    } finally {
      setDeletingMessages(false);
    }
  }

  function handleJumpToMessage(messageId: string) {
    const el = document.getElementById(`chat-msg-${messageId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    setHighlightedMsgId(messageId);
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => {
      setHighlightedMsgId(null);
    }, 1800);
  }

  async function handleDeleteChat() {
    if (!manager?.phone || !activeContact) return;
    setEditingAlias(false);
    const targetPhone = activeContact.phone;
    setMessages((prev) =>
      prev.filter(
        (m) =>
          !(
            (phonesMatch(m.fromPhone, manager.phone) &&
              phonesMatch(m.toPhone, targetPhone)) ||
            (phonesMatch(m.fromPhone, targetPhone) &&
              phonesMatch(m.toPhone, manager.phone))
          )
      )
    );
    await fetch(
      `/api/messaging/messages?userPhone=${encodeURIComponent(
        manager.phone
      )}&peerPhone=${encodeURIComponent(targetPhone)}`,
      { method: "DELETE" }
    ).catch(() => {});
    await fetchChatData();
  }

  async function handleDeleteContact() {
    if (!manager?.phone || !activeContact) return;
    setEditingAlias(false);
    const targetPhone = activeContact.phone;
    const matchingClients = localClients.filter(
      (c) => c.phone && phonesMatch(c.phone, targetPhone)
    );
    const matchingIds = new Set(matchingClients.map((c) => c.id));

    if (matchingClients.length > 0) {
      const supabase = createClient();
      await Promise.all(
        matchingClients.map((c) =>
          supabase.from("clients").delete().eq("id", c.id)
        )
      ).catch(() => {});
      setLocalClients((prev) => {
        const next = prev.filter(
          (c) =>
            !matchingIds.has(c.id) &&
            !(c.phone && phonesMatch(c.phone, targetPhone))
        );
        try {
          const raw = localStorage.getItem("okclient_mock_db_clients");
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              localStorage.setItem(
                "okclient_mock_db_clients",
                JSON.stringify(
                  parsed.filter(
                    (c: { id?: string; phone?: string }) =>
                      !(c?.id && matchingIds.has(String(c.id))) &&
                      !(c?.phone && phonesMatch(String(c.phone), targetPhone))
                  )
                )
              );
            }
          }
        } catch {
          // ignore
        }
        return next;
      });
    }

    setMessages((prev) =>
      prev.filter(
        (m) =>
          !(
            (phonesMatch(m.fromPhone, manager.phone) &&
              phonesMatch(m.toPhone, targetPhone)) ||
            (phonesMatch(m.fromPhone, targetPhone) &&
              phonesMatch(m.toPhone, manager.phone))
          )
      )
    );
    setAliases((prev) =>
      prev.filter((a) => !phonesMatch(a.contactPhone, targetPhone))
    );
    setActivePhone("");
    setMobileShowChat(false);
    setSelectionMode(false);
    setSelectedIds([]);
    setContextMenu(null);

    await Promise.all([
      fetch(
        `/api/messaging/messages?userPhone=${encodeURIComponent(
          manager.phone
        )}&peerPhone=${encodeURIComponent(targetPhone)}`,
        { method: "DELETE" }
      ).catch(() => {}),
      fetch(
        `/api/messaging/aliases?ownerPhone=${encodeURIComponent(
          manager.phone
        )}&contactPhone=${encodeURIComponent(targetPhone)}`,
        { method: "DELETE" }
      ).catch(() => {}),
    ]);
    await fetchChatData();
    showActionToast("Contatto eliminato");
  }

  async function handleSaveAlias(e: FormEvent) {
    e.preventDefault();
    if (!manager?.phone || !activeContact || !aliasInput.trim()) return;
    await fetch("/api/messaging/aliases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ownerPhone: manager.phone,
        contactPhone: activeContact.phone,
        customName: aliasInput.trim(),
      }),
    });
    setEditingAlias(false);
    await fetchChatData();
  }

  async function handleCreateClientAndChat(e: FormEvent) {
    e.preventDefault();
    if (!manager) return;
    setNewClientError(null);

    if (
      !newClientName.trim() ||
      !newClientEmail.trim() ||
      !newClientPhone.trim()
    ) {
      setNewClientError("Inserisci nome, email e numero di telefono.");
      return;
    }

    setCreatingNewClient(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("clients")
        .insert({
          user_id: manager.id,
          name: newClientName.trim(),
          contact_email: newClientEmail.trim(),
          phone: newClientPhone.trim(),
          language_code: newClientLang,
          reminder_days: 3,
        })
        .select("id, name, contact_email, phone")
        .single();

      if (error || !data) {
        setNewClientError(
          error?.message ?? "Impossibile creare il cliente."
        );
        return;
      }

      const createdClient = {
        id: String(data.id),
        name: String(data.name ?? newClientName.trim()),
        contact_email: String(data.contact_email ?? newClientEmail.trim()),
        phone: String(data.phone ?? newClientPhone.trim()),
      };

      setLocalClients((prev) => [createdClient, ...prev]);
      setActivePhone(createdClient.phone);
      setMobileShowChat(true);
      setSelectionMode(false);
      setSelectedIds([]);
      setContextMenu(null);
      setNewChatOpen(false);
      setNewClientName("");
      setNewClientEmail("");
      setNewClientPhone("");
      setNewClientLang("it");
      setNewClientPhoneCheck({ checking: false, account: null });
      showActionToast("Cliente creato e chat aperta");
      await fetchChatData();
    } finally {
      setCreatingNewClient(false);
    }
  }

  if (manager && !manager.phone) {
    return (
      <DashboardShell>
        <div className="mx-auto flex min-h-[75vh] w-full max-w-md items-center justify-center">
          <GlassCard intensity="medium" className="w-full p-8 space-y-5 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-white/60 bg-white/16 text-white">
              <Phone className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-white">
                Collega il tuo numero
              </h2>
              <p className="text-xs text-white/80">
                Inserisci il tuo numero di telefono per inviare e ricevere messaggi su OkClient.
              </p>
            </div>
            <form onSubmit={handleSaveManagerPhone} className="space-y-3">
              <input
                type="tel"
                required
                value={phoneSetupInput}
                onChange={(e) => setPhoneSetupInput(e.target.value)}
                placeholder="+39 333 123 4567"
                className="w-full rounded-2xl border border-white/55 bg-white/16 px-4 py-2.5 text-sm text-white placeholder:text-white/65 focus:outline-none focus:ring-2 focus:ring-white/60"
              />
              <button
                type="submit"
                disabled={savingPhone}
                className="w-full rounded-2xl border border-white/60 bg-white/22 py-2.5 text-sm font-semibold text-white hover:bg-white/32 transition-colors cursor-pointer"
              >
                {savingPhone ? "Salvataggio..." : "Attiva Chat"}
              </button>
            </form>
          </GlassCard>
        </div>
      </DashboardShell>
    );
  }

  const filteredClientsForPicker = useMemo(() => {
    const q = clientPickerSearch.trim().toLowerCase();
    if (!q) return localClients;
    return localClients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.phone ?? "").toLowerCase().includes(q) ||
        (c.contact_email ?? "").toLowerCase().includes(q)
    );
  }, [localClients, clientPickerSearch]);

  const activePresence = activeContact
    ? formatPresence(activeContact.lastSeenAt, activeContact.registeredRole)
    : null;

  return (
    <DashboardShell
      activeChatPhone={activeContact?.phone ?? ""}
      mobileShowChat={mobileShowChat}
      onSelectChatFromToast={(phone) => {
        setActivePhone(phone);
        setMobileShowChat(true);
      }}
    >
      <div className="mx-auto w-full max-w-[1440px] -mt-2 sm:-mt-3 lg:-mt-4">
        <GlassCard
          intensity="medium"
          className="flex h-[calc(100vh-8.5rem)] min-h-[520px] overflow-hidden"
        >
          {/* Left Panel: All Chats */}
          <aside
            className={`w-full md:w-80 lg:w-96 shrink-0 flex flex-col border-r border-white/35 ${
              mobileShowChat ? "hidden md:flex" : "flex"
            }`}
          >
            <div className="flex h-[68px] shrink-0 items-center gap-2.5 border-b border-white/25 px-3.5">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/70" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cerca una chat..."
                  className="w-full rounded-2xl border border-white/55 bg-white/14 py-2 pl-10 pr-4 text-sm text-white placeholder:text-white/65 shadow-[inset_0_1px_1px_rgba(255,255,255,0.75)] focus:outline-none focus:ring-2 focus:ring-white/60"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setNewChatTab("clients");
                  setClientPickerSearch("");
                  setNewClientError(null);
                  setNewChatOpen(true);
                }}
                aria-label="Nuova chat o aggiungi cliente"
                title="Cerca cliente o aggiungi nuovo cliente"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/60 bg-white/16 text-white hover:bg-white/28 shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)] transition-all cursor-pointer"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <div className="liquid-glass-scroll flex-1 overflow-y-auto divide-y divide-white/15">
              {filteredContacts.map((contact) => {
                const isSelected =
                  activeContact && phonesMatch(contact.phone, activeContact.phone);
                const lastMsg = contact.messages[contact.messages.length - 1];
                const lastAtts = lastMsg ? getMessageAttachments(lastMsg) : [];
                const contactActivity = peerActivities.find((a) =>
                  phonesMatch(a.fromPhone, contact.phone)
                );
                const presence = formatPresence(
                  contact.lastSeenAt,
                  contact.registeredRole
                );

                return (
                  <button
                    key={contact.phone}
                    type="button"
                    onClick={() => {
                      setActivePhone(contact.phone);
                      setMobileShowChat(true);
                      setEditingAlias(false);
                      setSelectionMode(false);
                      setSelectedIds([]);
                      setContextMenu(null);
                      setReplyTarget(null);
                    }}
                    className={`flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors cursor-pointer ${
                      isSelected ? "bg-white/[0.11]" : "hover:bg-white/[0.06]"
                    }`}
                  >
                    <ProfileAvatar
                      name={contact.displayName}
                      avatarUrl={contact.avatarUrl}
                      size="lg"
                      online={presence.online}
                      fallback="C"
                      previewable
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-white">
                          {contact.displayName}
                        </p>
                        {lastMsg && (
                          <span className="shrink-0 text-[11px] text-white/70">
                            {lastMsg.timeLabel}
                          </span>
                        )}
                      </div>

                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <p className="truncate text-xs text-white/75">
                          {contactActivity ? (
                            <LiveActivityInline kind={contactActivity.kind} />
                          ) : lastMsg ? (
                            `${
                              manager?.phone &&
                              phonesMatch(lastMsg.fromPhone, manager.phone)
                                ? "Tu: "
                                : ""
                            }${
                              lastMsg.text ||
                              (lastAtts.length > 0
                                ? lastAtts[0].mimeType.startsWith("audio/")
                                  ? "🎤 Messaggio vocale"
                                  : `📎 ${
                                      lastAtts.length > 1
                                        ? `${lastAtts.length} allegati`
                                        : lastAtts[0].name
                                    }`
                                : "")
                            }`
                          ) : (
                            contact.phone
                          )}
                        </p>
                        {contact.registeredRole === "manager" ? (
                          <span className="shrink-0 rounded-full border border-sky-200/55 bg-sky-400/20 px-2 py-0.5 text-[10px] font-semibold text-sky-100">
                            Manager
                          </span>
                        ) : contact.registeredRole === "client" ? (
                          <span className="shrink-0 rounded-full border border-emerald-200/55 bg-emerald-400/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-100">
                            Cliente
                          </span>
                        ) : (
                          <span className="shrink-0 rounded-full border border-white/35 bg-white/10 px-2 py-0.5 text-[10px] font-medium text-white/75">
                            Non registrato
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}

              {filteredContacts.length === 0 && (
                <div className="p-8 text-center text-xs text-white/75">
                  Nessuna chat disponibile. Aggiungi un cliente in &quot;I tuoi clienti&quot;.
                </div>
              )}
            </div>
          </aside>

          {/* Right Panel: Active Chat + Composer Bar */}
          <section
            className={`flex-1 flex flex-col min-w-0 ${
              mobileShowChat ? "flex" : "hidden md:flex"
            }`}
          >
            {activeContact ? (
              <>
                <div className="relative z-20 flex h-[68px] shrink-0 items-center justify-between gap-3 border-b border-white/25 bg-white/10 px-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => setMobileShowChat(false)}
                      className="md:hidden rounded-full border border-white/50 bg-white/16 p-2 text-white hover:bg-white/28"
                      aria-label="Torna alle chat"
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </button>

                    <ProfileAvatar
                      name={activeContact.displayName}
                      avatarUrl={activeContact.avatarUrl}
                      size="md"
                      online={Boolean(activePresence?.online)}
                      fallback="C"
                      previewable
                    />

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <h2 className="truncate text-sm font-semibold text-white">
                          {activeContact.displayName}
                        </h2>
                        {activeContact.registeredRole === "manager" ? (
                          <span className="shrink-0 rounded-full border border-sky-200/55 bg-sky-400/20 px-2 py-0.5 text-[10px] font-semibold text-sky-100">
                            Manager
                          </span>
                        ) : activeContact.registeredRole === "client" ? (
                          <span className="shrink-0 rounded-full border border-emerald-200/55 bg-emerald-400/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-100">
                            Cliente
                          </span>
                        ) : (
                          <span className="shrink-0 rounded-full border border-white/35 bg-white/10 px-2 py-0.5 text-[10px] font-medium text-white/75">
                            Non registrato
                          </span>
                        )}
                      </div>
                      <p className="flex items-center gap-1.5 truncate text-xs text-white/80">
                        {activePeerActivity ? (
                          <>
                            <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
                            <LiveActivityInline kind={activePeerActivity.kind} />
                          </>
                        ) : (
                          <>
                            <span
                              className={`h-2 w-2 shrink-0 rounded-full ${
                                activePresence?.online
                                  ? "bg-emerald-400"
                                  : "bg-white/45"
                              }`}
                            />
                            <span className="truncate">
                              {activePresence?.label}
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!activeContact.registeredRole && activeContact.phone && (
                      <a
                        href={buildWhatsAppInviteUrl(
                          activeContact.phone,
                          activeContact.displayName
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <GlassButton variant="success" size="sm">
                          <Send className="h-3.5 w-3.5" />
                          <span>Invita</span>
                        </GlassButton>
                      </a>
                    )}

                    <div className="relative shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setAliasInput(activeContact.displayName);
                          setEditingAlias((prev) => !prev);
                        }}
                        title="Modifica nome o elimina chat"
                        aria-label="Modifica nome o elimina chat"
                        aria-expanded={editingAlias}
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-white/55 bg-white/16 text-white hover:bg-white/28 transition-colors cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>

                    {editingAlias && (
                      <>
                        <div
                          className="fixed inset-0 z-20"
                          onClick={() => setEditingAlias(false)}
                          aria-hidden="true"
                        />
                        <div className="absolute right-0 top-full z-30 mt-2 w-72 max-w-[calc(100vw-3rem)] rounded-2xl border border-white/60 bg-white/18 p-4 text-white backdrop-blur-2xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[0_18px_42px_-12px_rgba(15,23,42,0.38),inset_0_1px_1px_rgba(255,255,255,0.82)] space-y-3">
                          <div className="flex items-center justify-between border-b border-white/25 pb-2">
                            <span className="text-xs font-semibold uppercase tracking-wider text-white/90">
                              Gestisci chat
                            </span>
                            <button
                              type="button"
                              onClick={() => setEditingAlias(false)}
                              className="text-white/75 hover:text-white cursor-pointer"
                              aria-label="Chiudi"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>

                          <form onSubmit={handleSaveAlias} className="space-y-2">
                            <label className="block text-[11px] font-medium text-white/85">
                              Nome contatto
                            </label>
                            <input
                              type="text"
                              required
                              autoFocus
                              value={aliasInput}
                              onChange={(e) => setAliasInput(e.target.value)}
                              placeholder="Nome contatto"
                              className="w-full rounded-xl border border-white/55 bg-white/16 px-3 py-1.5 text-xs text-white placeholder:text-white/65 focus:outline-none focus:ring-2 focus:ring-white/60"
                            />
                            <button
                              type="submit"
                              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/60 bg-white/24 py-1.5 text-xs font-semibold text-white hover:bg-white/34 transition-colors cursor-pointer"
                            >
                              <Check className="h-3.5 w-3.5" />
                              <span>Salva nome</span>
                            </button>
                          </form>

                          <div className="border-t border-white/25 pt-2.5 space-y-2">
                            <button
                              type="button"
                              onClick={() => void handleDeleteChat()}
                              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200/45 bg-rose-400/20 py-1.5 text-xs font-semibold text-white hover:bg-rose-400/35 transition-colors cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Elimina chat</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteContact()}
                              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200/45 bg-rose-500/25 py-1.5 text-xs font-semibold text-white hover:bg-rose-500/40 transition-colors cursor-pointer"
                            >
                              <UserX className="h-3.5 w-3.5" />
                              <span>Elimina contatto</span>
                            </button>
                          </div>
                        </div>
                      </>
                    )}
                    </div>
                  </div>
                </div>

                {!activeContact.registeredRole && activeContact.phone && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/20 bg-amber-400/15 px-4 py-2 text-xs text-white">
                    <span>
                      Questo contatto non ha ancora un profilo OkClient Chat.
                    </span>
                    <a
                      href={buildWhatsAppInviteUrl(
                        activeContact.phone,
                        activeContact.displayName
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/55 bg-emerald-400/25 px-3 py-1 font-semibold text-white hover:bg-emerald-400/40 transition-colors"
                    >
                      <Send className="h-3 w-3" />
                      <span>Invita su WhatsApp</span>
                    </a>
                  </div>
                )}

                <PinnedMessagesBanner
                  pinnedMessages={pinnedMessages}
                  onJumpToMessage={handleJumpToMessage}
                  onUnpin={(id) => void handlePinMessages([id], false)}
                />

                <div className="liquid-glass-scroll flex-1 overflow-y-auto p-4 sm:p-6 space-y-3">
                  {activeContact.messages.length === 0 && !activePeerActivity ? (
                    <div className="flex h-full flex-col items-center justify-center text-center gap-2 text-white/75">
                      <MessageCircle className="h-8 w-8 text-white/60" />
                      <p className="text-sm">
                        Scrivi il primo messaggio a {activeContact.displayName}
                      </p>
                    </div>
                  ) : (
                    <>
                    {activeContact.messages.map((msg) => {
                      const isMe =
                        !!manager?.phone &&
                        phonesMatch(msg.fromPhone, manager.phone);
                      const atts = getMessageAttachments(msg);
                      const authorName = isMe ? "Tu" : activeContact.displayName;
                      const isVoiceOnly =
                        !msg.text &&
                        atts.length > 0 &&
                        atts.every((att) => att.mimeType.startsWith("audio/"));
                      const isSelected = selectedIds.includes(msg.id);
                      const isHighlighted =
                        contextMenu?.msg.id === msg.id ||
                        highlightedMsgId === msg.id ||
                        (selectionMode && isSelected);
                      const readAt = isMe ? resolveMessageReadAt(msg) : undefined;
                      const swipeOffset =
                        swipingMsg?.id === msg.id ? swipingMsg.offsetX : 0;
                      const swipeReady = swipeOffset >= 48;

                      return (
                        <div
                          id={`chat-msg-${msg.id}`}
                          key={msg.id}
                          onClick={
                            selectionMode
                              ? () => toggleSelectMessage(msg.id)
                              : undefined
                          }
                          className={`relative flex items-center gap-2.5 rounded-2xl transition-colors ${
                            selectionMode
                              ? "cursor-pointer px-1.5 py-0.5 hover:bg-white/[0.05]"
                              : ""
                          }`}
                        >
                          {swipeOffset > 6 && (
                            <div
                              style={{
                                opacity: Math.min(1, swipeOffset / 44),
                                transform: `scale(${swipeReady ? 1.12 : Math.min(1, 0.72 + swipeOffset / 160)})`,
                              }}
                              className={`pointer-events-none absolute left-1 z-10 flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-md transition-colors ${
                                swipeReady
                                  ? "border-sky-200/80 bg-sky-400/35 text-white"
                                  : "border-white/50 bg-white/18 text-white/85"
                              }`}
                            >
                              <Reply className="h-4 w-4" />
                            </div>
                          )}

                          {selectionMode && (
                            <span
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                                isSelected
                                  ? "border-sky-200 bg-sky-400/55 text-white"
                                  : "border-white/50 bg-white/10 text-transparent"
                              }`}
                            >
                              <Check className="h-3 w-3" />
                            </span>
                          )}

                          <div
                            style={{
                              transform:
                                swipeOffset > 0
                                  ? `translateX(${swipeOffset}px)`
                                  : undefined,
                              transition:
                                swipeOffset > 0
                                  ? "none"
                                  : "transform 0.18s ease-out",
                            }}
                            className={`flex flex-1 min-w-0 ${
                              isMe ? "justify-end" : "justify-start"
                            }`}
                          >
                            {isVoiceOnly ? (
                              <div
                                onContextMenu={(e) =>
                                  handleMessageContextMenu(e, msg)
                                }
                                onPointerDown={(e) =>
                                  handleMessagePointerDown(e, msg)
                                }
                                onPointerMove={handleMessagePointerMove}
                                onPointerUp={handleMessagePointerEnd}
                                onPointerCancel={handleMessagePointerEnd}
                                className={`flex max-w-[82%] sm:max-w-[70%] flex-col gap-1 rounded-2xl p-1 transition-shadow select-none sm:select-text touch-pan-y ${
                                  isMe ? "items-end" : "items-start"
                                } ${
                                  isHighlighted
                                    ? "ring-2 ring-white/75 bg-white/[0.06]"
                                    : ""
                                }`}
                              >
                                <p
                                  className={`px-1 text-[11px] font-semibold leading-tight ${
                                    isMe ? "text-sky-100/90" : "text-teal-100/90"
                                  }`}
                                >
                                  {authorName}
                                </p>

                                {msg.replyTo && (
                                  <ReplyQuoteBlock
                                    replyTo={msg.replyTo}
                                    isMe={isMe}
                                    onJumpToMessage={handleJumpToMessage}
                                  />
                                )}

                                <MessageMediaList
                                  messageId={msg.id}
                                  attachments={atts}
                                  onImageClick={setLightboxImage}
                                  isMe={isMe}
                                />

                                <div className="flex items-center justify-end gap-1 px-1 text-[10px] text-white/75">
                                  {msg.pinned && (
                                    <Pin className="h-2.5 w-2.5 text-sky-200" />
                                  )}
                                  {msg.editedAt && (
                                    <span className="italic text-white/65">
                                      modificato
                                    </span>
                                  )}
                                  <span>{msg.timeLabel}</span>
                                  {isMe && (
                                    <CheckCheck
                                      className={`h-3.5 w-3.5 ${
                                        readAt ? "text-sky-300" : ""
                                      }`}
                                    />
                                  )}
                                </div>
                              </div>
                            ) : (
                              <div
                                onContextMenu={(e) =>
                                  handleMessageContextMenu(e, msg)
                                }
                                onPointerDown={(e) =>
                                  handleMessagePointerDown(e, msg)
                                }
                                onPointerMove={handleMessagePointerMove}
                                onPointerUp={handleMessagePointerEnd}
                                onPointerCancel={handleMessagePointerEnd}
                                className={`max-w-[78%] sm:max-w-[65%] rounded-2xl border px-3.5 py-2.5 text-sm text-white space-y-1.5 transition-shadow touch-pan-y ${
                                  isMe
                                    ? "rounded-br-sm border-sky-100/50 bg-sky-200/[0.09] shadow-[0_4px_14px_-6px_rgba(56,189,248,0.16),inset_0_1px_1px_rgba(255,255,255,0.82)]"
                                    : "rounded-bl-sm border-teal-100/45 bg-teal-200/[0.08] shadow-[0_4px_14px_-6px_rgba(45,212,191,0.14),inset_0_1px_1px_rgba(255,255,255,0.80)]"
                                } ${
                                  isHighlighted ? "ring-2 ring-white/80" : ""
                                }`}
                              >
                                <p
                                  className={`text-[11px] font-semibold leading-tight ${
                                    isMe ? "text-sky-100/90" : "text-teal-100/90"
                                  }`}
                                >
                                  {authorName}
                                </p>

                                {msg.replyTo && (
                                  <ReplyQuoteBlock
                                    replyTo={msg.replyTo}
                                    isMe={isMe}
                                    onJumpToMessage={handleJumpToMessage}
                                  />
                                )}

                                {msg.postPreview ? (
                                  <div className="space-y-1.5">
                                    <PostPreviewCard
                                      post={msg.postPreview}
                                      authorName={authorName}
                                      compact
                                      onImageClick={setLightboxImage}
                                    />
                                  </div>
                                ) : (
                                  <>
                                    <MessageMediaList
                                      messageId={msg.id}
                                      attachments={atts}
                                      onImageClick={setLightboxImage}
                                      isMe={isMe}
                                    />

                                    {msg.text && (
                                      <LinkedMessageText text={msg.text} />
                                    )}
                                  </>
                                )}

                                <div className="flex items-center justify-end gap-1 text-[10px] text-white/75">
                                  {msg.pinned && (
                                    <Pin className="h-2.5 w-2.5 text-sky-200" />
                                  )}
                                  {msg.editedAt && (
                                    <span className="italic text-white/65">
                                      modificato
                                    </span>
                                  )}
                                  <span>{msg.timeLabel}</span>
                                  {isMe && (
                                    <CheckCheck
                                      className={`h-3.5 w-3.5 ${
                                        readAt ? "text-sky-300" : ""
                                      }`}
                                    />
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    {activePeerActivity && (
                      <LiveActivityBubble
                        senderName={activeContact.displayName}
                        kind={activePeerActivity.kind}
                      />
                    )}
                    </>
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {selectionMode ? (
                  <SelectionActionBar
                    selectedMessages={selectedMessages}
                    onCancel={() => {
                      setSelectionMode(false);
                      setSelectedIds([]);
                    }}
                    onCopySelected={() => handleCopyTexts(selectedMessages)}
                    onPinSelected={(pinned) =>
                      void handlePinMessages(
                        selectedMessages.map((m) => m.id),
                        pinned
                      )
                    }
                    onDeleteSelected={() =>
                      setDeleteTargetMessages(selectedMessages)
                    }
                  />
                ) : (
                  <>
                    <ReplyPreviewBar
                      replyTo={replyTarget}
                      onCancel={() => setReplyTarget(null)}
                    />
                    <ChatComposerBar
                      draft={draft}
                      onDraftChange={setDraft}
                      onVoiceRecordingChange={setIsVoiceRecording}
                      pendingFiles={pendingFiles}
                      onAddFiles={handleAddFiles}
                      onRemoveFile={removePendingFile}
                      onSend={sendMessage}
                      onSendVoiceFile={handleSendVoiceFile}
                      onOpenPostPicker={() => setPostPickerOpen(true)}
                      sending={sending}
                      sendError={sendError}
                      textInputRef={textInputRef}
                    />
                  </>
                )}
              </>
            ) : (
              <div className="flex flex-1 items-center justify-center text-sm text-white/75">
                Seleziona una chat per iniziare
              </div>
            )}
          </section>
        </GlassCard>
      </div>

      {/* Photo Lightbox (Enlarge without downloading) */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/55 p-4"
          onClick={() => setLightboxImage(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            aria-label="Chiudi immagine"
            className="fixed top-5 right-6 flex h-11 w-11 items-center justify-center rounded-full border border-white/60 bg-white/20 text-white backdrop-blur-xl hover:bg-white/35 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightboxImage.url}
            alt={lightboxImage.name}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] max-w-[92vw] rounded-2xl border border-white/40 object-contain shadow-2xl"
          />
        </div>
      )}

      <MessageContextMenu
        message={contextMenu?.msg ?? null}
        isMe={
          Boolean(
            contextMenu?.msg &&
              manager?.phone &&
              phonesMatch(contextMenu.msg.fromPhone, manager.phone)
          )
        }
        position={
          contextMenu ? { x: contextMenu.x, y: contextMenu.y } : null
        }
        onClose={() => setContextMenu(null)}
        onReply={(m) => startReplyToMessage(m as SharedMessage)}
        onCopy={(m) => handleCopyTexts([m as SharedMessage])}
        onEdit={(m) => setEditingMessage(m as SharedMessage)}
        onTogglePin={(m) => void handlePinMessages([m.id], !m.pinned)}
        onInfo={(m) => setInfoMessage(m as SharedMessage)}
        onSelect={(m) => {
          setSelectionMode(true);
          setSelectedIds([m.id]);
        }}
        onDelete={(m) => setDeleteTargetMessages([m as SharedMessage])}
      />

      <DeleteMessageModal
        messages={deleteTargetMessages}
        canDeleteForEveryone={Boolean(
          deleteTargetMessages &&
            deleteTargetMessages.length > 0 &&
            manager?.phone &&
            deleteTargetMessages.every((m) =>
              phonesMatch(m.fromPhone, manager.phone)
            )
        )}
        deleting={deletingMessages}
        onClose={() => setDeleteTargetMessages(null)}
        onDeleteForMe={() => {
          if (deleteTargetMessages) {
            void handleDeleteMessages(
              deleteTargetMessages.map((m) => m.id),
              "me"
            );
          }
        }}
        onDeleteForEveryone={() => {
          if (deleteTargetMessages) {
            void handleDeleteMessages(
              deleteTargetMessages.map((m) => m.id),
              "everyone"
            );
          }
        }}
      />

      <MessageInfoModal
        message={infoMessage}
        readAt={infoMessage ? resolveMessageReadAt(infoMessage) : undefined}
        recipientName={activeContact?.displayName ?? "Destinatario"}
        onClose={() => setInfoMessage(null)}
      />

      <MessageEditModal
        message={editingMessage}
        saving={savingMessageEdit}
        onClose={() => setEditingMessage(null)}
        onSave={handleSaveEditedMessage}
      />

      {actionToast && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[140] flex items-center gap-2 rounded-2xl border border-white/55 bg-white/22 px-4 py-2 text-xs font-semibold text-white shadow-xl backdrop-blur-xl">
          <Check className="h-3.5 w-3.5 text-emerald-300" />
          <span>{actionToast}</span>
        </div>
      )}

      {newChatOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-4"
          onClick={() => setNewChatOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-white/60 bg-white/18 p-5 text-white backdrop-blur-2xl backdrop-saturate-150 backdrop-brightness-[0.9] shadow-[0_24px_60px_-15px_rgba(15,23,42,0.42),inset_0_1px_1px_rgba(255,255,255,0.82)] space-y-4"
          >
            <div className="flex items-center justify-between border-b border-white/25 pb-3">
              <h2 className="text-base font-bold text-white">Nuova chat</h2>
              <button
                type="button"
                onClick={() => setNewChatOpen(false)}
                className="rounded-full p-1 text-white/75 hover:bg-white/15 hover:text-white cursor-pointer"
                aria-label="Chiudi"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-white/35 bg-white/10 p-1">
              <button
                type="button"
                onClick={() => setNewChatTab("clients")}
                className={`rounded-xl py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  newChatTab === "clients"
                    ? "bg-white/24 text-white shadow-sm"
                    : "text-white/75 hover:text-white"
                }`}
              >
                I tuoi clienti
              </button>
              <button
                type="button"
                onClick={() => setNewChatTab("create")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  newChatTab === "create"
                    ? "bg-white/24 text-white shadow-sm"
                    : "text-white/75 hover:text-white"
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Nuovo cliente</span>
              </button>
            </div>

            {newChatTab === "clients" ? (
              <div className="space-y-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/70" />
                  <input
                    type="text"
                    autoFocus
                    value={clientPickerSearch}
                    onChange={(e) => setClientPickerSearch(e.target.value)}
                    placeholder="Cerca tra i tuoi clienti..."
                    className="w-full rounded-2xl border border-white/55 bg-white/14 py-2 pl-10 pr-4 text-sm text-white placeholder:text-white/65 focus:outline-none focus:ring-2 focus:ring-white/60"
                  />
                </div>

                <div className="liquid-glass-scroll max-h-72 overflow-y-auto divide-y divide-white/15 rounded-2xl border border-white/30 bg-white/[0.06]">
                  {filteredClientsForPicker.length === 0 ? (
                    <div className="p-6 text-center space-y-2.5">
                      <p className="text-xs text-white/75">
                        Nessun cliente trovato.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setNewClientName(clientPickerSearch.trim());
                          setNewChatTab("create");
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full border border-white/55 bg-white/18 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/28 cursor-pointer"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        <span>Aggiungi nuovo cliente</span>
                      </button>
                    </div>
                  ) : (
                    filteredClientsForPicker.map((client) => {
                      const matchedAcc = client.phone
                        ? accounts.find(
                            (acc) =>
                              phonesMatch(acc.phone, client.phone ?? "") &&
                              acc.role === "client"
                          ) ??
                          accounts.find((acc) =>
                            phonesMatch(acc.phone, client.phone ?? "")
                          )
                        : undefined;

                      return (
                        <div
                          key={client.id}
                          onClick={() => {
                            if (!client.phone) return;
                            setActivePhone(client.phone);
                            setMobileShowChat(true);
                            setSelectionMode(false);
                            setSelectedIds([]);
                            setContextMenu(null);
                            setNewChatOpen(false);
                          }}
                          className={`flex items-center justify-between gap-3 px-3.5 py-3 transition-colors ${
                            client.phone
                              ? "cursor-pointer hover:bg-white/14"
                              : "opacity-60"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <ProfileAvatar
                              name={client.name}
                              avatarUrl={matchedAcc?.avatarUrl}
                              size="md"
                              fallback="C"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 min-w-0">
                                <p className="truncate text-sm font-semibold text-white">
                                  {client.name}
                                </p>
                                {matchedAcc ? (
                                  <span
                                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                      matchedAcc.role === "manager"
                                        ? "border-sky-200/55 bg-sky-400/20 text-sky-100"
                                        : "border-emerald-200/55 bg-emerald-400/20 text-emerald-100"
                                    }`}
                                  >
                                    {matchedAcc.role === "manager"
                                      ? "Manager"
                                      : "Cliente"}
                                  </span>
                                ) : (
                                  <span className="shrink-0 rounded-full border border-white/35 bg-white/10 px-2 py-0.5 text-[10px] font-medium text-white/75">
                                    Non registrato
                                  </span>
                                )}
                              </div>
                              <p className="truncate text-xs text-white/75">
                                {client.phone || client.contact_email || "Senza numero"}
                              </p>
                            </div>
                          </div>

                          {client.phone && !matchedAcc && (
                            <a
                              href={buildWhatsAppInviteUrl(
                                client.phone,
                                client.name
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="shrink-0"
                            >
                              <GlassButton variant="success" size="sm">
                                <Send className="h-3 w-3" />
                                <span>Invita</span>
                              </GlassButton>
                            </a>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            ) : (
              <form onSubmit={handleCreateClientAndChat} className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-white/90">
                    Nome cliente
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={newClientName}
                    onChange={(e) => setNewClientName(e.target.value)}
                    placeholder="Es. Studio Verde Milano"
                    className="w-full rounded-2xl border border-white/55 bg-white/16 px-4 py-2 text-sm text-white placeholder:text-white/65 focus:outline-none focus:ring-2 focus:ring-white/60"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-white/90">
                    Email di contatto
                  </label>
                  <input
                    type="email"
                    required
                    value={newClientEmail}
                    onChange={(e) => setNewClientEmail(e.target.value)}
                    placeholder="cliente@azienda.it"
                    className="w-full rounded-2xl border border-white/55 bg-white/16 px-4 py-2 text-sm text-white placeholder:text-white/65 focus:outline-none focus:ring-2 focus:ring-white/60"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-white/90">
                    Numero di telefono
                  </label>
                  <input
                    type="tel"
                    required
                    value={newClientPhone}
                    onChange={(e) => setNewClientPhone(e.target.value)}
                    placeholder="+39 333 123 4567"
                    className="w-full rounded-2xl border border-white/55 bg-white/16 px-4 py-2 text-sm text-white placeholder:text-white/65 focus:outline-none focus:ring-2 focus:ring-white/60"
                  />
                  {newClientPhone.trim().replace(/\D/g, "").length >= 6 && (
                    <div>
                      {newClientPhoneCheck.checking ? (
                        <p className="text-[11px] text-white/75">
                          Verifica account OkClient in corso...
                        </p>
                      ) : newClientPhoneCheck.account ? (
                        <p
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                            newClientPhoneCheck.account.role === "manager"
                              ? "border-sky-200/55 bg-sky-400/20 text-sky-100"
                              : "border-emerald-200/55 bg-emerald-400/20 text-emerald-100"
                          }`}
                        >
                          <Check className="h-3 w-3" />
                          {newClientPhoneCheck.account.role === "manager"
                            ? "Manager"
                            : "Cliente"}
                          : {newClientPhoneCheck.account.name}
                        </p>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/45 bg-amber-400/18 px-3 py-1.5 text-[11px] text-white">
                          <span>Nessun account collegato.</span>
                          <a
                            href={buildWhatsAppInviteUrl(
                              newClientPhone,
                              newClientName.trim() || "Cliente"
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-full border border-white/60 bg-white/20 px-2.5 py-0.5 font-semibold text-white hover:bg-white/32"
                          >
                            <Send className="h-3 w-3" />
                            <span>Invita su WhatsApp</span>
                          </a>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-white/90">
                    Lingua preferita
                  </label>
                  <select
                    value={newClientLang}
                    onChange={(e) =>
                      setNewClientLang(e.target.value as "it" | "en")
                    }
                    className="w-full rounded-2xl border border-white/55 bg-white/16 px-4 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-white/60"
                  >
                    <option value="it" className="text-slate-900">
                      Italiano
                    </option>
                    <option value="en" className="text-slate-900">
                      Inglese
                    </option>
                  </select>
                </div>

                {newClientError && (
                  <p className="rounded-xl border border-rose-200/50 bg-rose-400/20 px-3 py-2 text-xs text-rose-100">
                    {newClientError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={creatingNewClient}
                  className="w-full rounded-2xl border border-white/60 bg-white/22 py-2.5 text-sm font-semibold text-white hover:bg-white/32 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {creatingNewClient
                    ? "Creazione..."
                    : "Crea cliente e apri chat"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
      <ChatPostPickerModal
        open={postPickerOpen}
        onClose={() => setPostPickerOpen(false)}
        onSendPost={handleSendPostToChat}
        activeContactName={activeContact?.displayName}
      />
    </DashboardShell>
  );
}
