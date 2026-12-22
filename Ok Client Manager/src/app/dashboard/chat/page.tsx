"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  Check,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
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
  LiveActivityBubble,
  LiveActivityInline,
  type PendingFile,
  type SharedAttachment,
} from "@/components/chat/ChatComposerBar";
import { ChatMessageItem } from "@/components/chat/ChatMessageItem";
import { ProfileAvatar } from "@/components/chat/ProfileAvatar";
import { getInitialManagerProfile } from "@/lib/avatarCache";
import {
  DeleteMessageModal,
  MessageContextMenu,
  MessageEditModal,
  MessageInfoModal,
  PinnedMessagesBanner,
  ReplyPreviewBar,
  SelectionActionBar,
  getActionableMessagePreview,
  type ReplyReference,
} from "@/components/chat/MessageActionsUI";
import {
  installChatAudioUnlock,
  playMessageSentSound,
} from "@/lib/chatSounds";
import { useMobileChatViewport } from "@/lib/useMobileChatViewport";
import {
  formatPostShareTextClient,
  toPostPreviewClient,
  type SharedPostPreview,
  type SocialPost,
} from "@/lib/postTypes";
import {
  addOptimisticMessage,
  applyAliasChange,
  applyDeletedMessages,
  applyDeletedThread,
  applyEditedMessage,
  applyPinnedMessages,
  markConversationReadSmart,
  reconcileOptimisticMessage,
  refreshMessagingNow,
  removeOptimisticMessage,
  useMessagingSync,
  type LiveActivityKind,
  type MessagingAccount,
  type MessagingMessage,
} from "@/lib/messagingStore";
import {
  fetchAuthUserCached,
  getCachedClients,
  isClientsCacheFresh,
  setCachedClients,
} from "@/lib/sectionCache";
import { resolveChatContactIdentity } from "@/lib/chatContactDisplay";

const ChatPostPickerModal = dynamic(
  () =>
    import("@/components/posts/ChatPostPickerModal").then(
      (m) => m.ChatPostPickerModal
    ),
  { ssr: false }
);

const INITIAL_VISIBLE_MESSAGES = 60;
const VISIBLE_MESSAGES_STEP = 60;

type SharedMessage = MessagingMessage;
type SharedAccount = MessagingAccount;

interface ChatContact {
  phone: string;
  displayName: string;
  isSavedContact: boolean;
  savedAlias?: string;
  savedClientName?: string;
  profileUsername?: string;
  usernameLabel: string | null;
  detailsUsernameLabel: string;
  inlineAuthorLabel: string;
  avatarSeed: string;
  avatarFallback: string;
  registeredRole?: "manager" | "client";
  roleLabel: string;
  avatarUrl?: string;
  lastSeenAt?: string;
  messages: SharedMessage[];
}

function formatNowTimeLabel(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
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
  } | null>(() => {
    const cached = getInitialManagerProfile();
    if (!cached) return null;
    return {
      id: cached.id,
      name: cached.name,
      email: cached.email,
      phone: cached.phone,
    };
  });
  const [phoneSetupInput, setPhoneSetupInput] = useState("");
  const [savingPhone, setSavingPhone] = useState(false);

  const messaging = useMessagingSync(manager?.phone, {
    highPriority: true,
    pollActivities: true,
    avatarCacheScope: manager?.id,
  });
  const messages = messaging.messages;
  const accounts = messaging.accounts;
  const aliases = messaging.aliases;
  const peerReadCursors = messaging.peerReadCursors;
  const peerActivities = messaging.activities;

  const [isTyping, setIsTyping] = useState(false);
  const [isVoiceRecording, setIsVoiceRecording] = useState(false);
  const [localClients, setLocalClients] = useState<
    Array<{ id: string; name: string; contact_email?: string; phone?: string }>
  >(() => getCachedClients() ?? []);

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
  const [visibleMsgLimit, setVisibleMsgLimit] = useState(INITIAL_VISIBLE_MESSAGES);
  const [search, setSearch] = useState("");
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const [editingAlias, setEditingAlias] = useState(false);
  const [aliasInput, setAliasInput] = useState("");
  const [contactPopoverPos, setContactPopoverPos] = useState<{
    top: number;
    right: number;
  } | null>(null);
  const contactEditBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!editingAlias) return;
    const updatePos = () => {
      const btn = contactEditBtnRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      setContactPopoverPos({
        top: Math.max(8, Math.round(rect.bottom + 8)),
        right: Math.max(12, Math.round(window.innerWidth - rect.right)),
      });
    };
    updatePos();
    window.addEventListener("resize", updatePos);
    return () => window.removeEventListener("resize", updatePos);
  }, [editingAlias]);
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

  const chatViewportRef = useRef<HTMLDivElement | null>(null);
  const messagesScrollRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef(true);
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
  const pendingScrollRestoreRef = useRef<number | null>(null);
  const lastThreadPhoneRef = useRef<string>("");
  const lastThreadCountRef = useRef<number>(0);
  const selectionModeRef = useRef(false);
  selectionModeRef.current = selectionMode;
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
    let cancelled = false;
    void fetchAuthUserCached().then((user) => {
      if (cancelled || !user) return;
      const meta = user.user_metadata;
      const email = user.email ?? "";
      const name =
        meta?.full_name?.trim() || (email ? email.split("@")[0] : "Manager");
      const phone = user.phone?.trim() || meta?.phone?.trim() || "";
      setManager((prev) =>
        prev &&
        prev.id === user.id &&
        prev.name === name &&
        prev.email === email &&
        prev.phone === phone
          ? prev
          : { id: user.id, name, email, phone }
      );

      if (!isClientsCacheFresh()) {
        const supabase = createClient();
        supabase
          .from("clients")
          .select("id, name, contact_email, phone")
          .order("created_at", { ascending: false })
          .then(({ data: dbClients }: any) => {
            if (cancelled) return;
            if (Array.isArray(dbClients) && dbClients.length > 0) {
              const mapped = dbClients.map((c: any) => ({
                id: String(c.id),
                name: String(c.name ?? ""),
                contact_email: c.contact_email ? String(c.contact_email) : undefined,
                phone: c.phone ? String(c.phone) : undefined,
              }));
              setCachedClients(mapped);
              setLocalClients(mapped);
            }
          });
      }
    });

    if (localClients.length === 0) {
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
    }

    if (typeof window !== "undefined") {
      const paramPhone = new URLSearchParams(window.location.search).get("phone");
      if (paramPhone) {
        setActivePhone(paramPhone);
        setMobileShowChat(true);
      }
    }

    return () => {
      cancelled = true;
    };
  }, []);

  const fetchChatData = useCallback(async () => {
    if (!manager?.phone) return;
    await refreshMessagingNow(manager.phone, true);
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
      void refreshMessagingNow(detail?.phone || manager.phone, true);
    };
    window.addEventListener("okclient-account-updated", onAccountUpdated);
    return () => {
      window.removeEventListener("okclient-account-updated", onAccountUpdated);
    };
  }, [manager?.phone]);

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
    const list: ChatContact[] = [];
    const byDigits = new Map<string, ChatContact>();
    const bySuffix9 = new Map<string, ChatContact>();

    // Track honest fallback senderRole from incoming messages per peer phone
    const incomingRoleByPhone = new Map<string, "manager" | "client">();
    for (const msg of messages) {
      if (phonesMatch(msg.fromPhone, manager.phone)) continue;
      const d = msg.fromPhone.replace(/\D/g, "");
      if (!d) continue;
      incomingRoleByPhone.set(d, msg.senderRole);
      if (d.length >= 9) incomingRoleByPhone.set(d.slice(-9), msg.senderRole);
    }

    function ensureContact(rawPhone: string, explicitClientName?: string) {
      const digits = rawPhone.replace(/\D/g, "");
      if (!digits || phonesMatch(rawPhone, manager!.phone)) return null;
      const suffix9 = digits.length >= 9 ? digits.slice(-9) : digits;
      const existing = byDigits.get(digits) ?? bySuffix9.get(suffix9);
      if (existing) return existing;

      const matchedAcc =
        accounts.find(
          (acc) => phonesMatch(acc.phone, rawPhone) && acc.role === "client"
        ) ?? accounts.find((acc) => phonesMatch(acc.phone, rawPhone));
      const matchedAlias = aliases.find((al) =>
        phonesMatch(al.contactPhone, rawPhone)
      );
      const matchedClient = localClients.find(
        (c) => c.phone && phonesMatch(c.phone, rawPhone)
      );
      const fallbackRole =
        incomingRoleByPhone.get(digits) ?? incomingRoleByPhone.get(suffix9);

      const identity = resolveChatContactIdentity({
        phone: rawPhone,
        aliasName: matchedAlias?.customName,
        savedClientName: explicitClientName ?? matchedClient?.name,
        account: matchedAcc,
        fallbackRole,
      });

      const item: ChatContact = {
        phone: rawPhone,
        displayName: identity.displayName,
        isSavedContact: identity.isSavedContact,
        savedAlias: identity.savedAlias,
        savedClientName: identity.savedClientName,
        profileUsername: identity.profileUsername,
        usernameLabel: identity.usernameLabel,
        detailsUsernameLabel: identity.detailsUsernameLabel,
        inlineAuthorLabel: identity.inlineAuthorLabel,
        avatarSeed: identity.avatarSeed,
        avatarFallback: identity.avatarFallback,
        registeredRole: identity.role,
        roleLabel: identity.roleLabel,
        avatarUrl: matchedAcc?.avatarUrl,
        lastSeenAt: matchedAcc?.lastSeenAt,
        messages: [],
      };
      byDigits.set(digits, item);
      bySuffix9.set(suffix9, item);
      list.push(item);
      return item;
    }

    for (const c of localClients) {
      if (c.phone) ensureContact(c.phone, c.name);
    }

    if (activePhone) {
      ensureContact(activePhone);
    }

    for (const msg of messages) {
      const isMe = phonesMatch(msg.fromPhone, manager.phone);
      const peerPhone = isMe ? msg.toPhone : msg.fromPhone;
      const contact = ensureContact(peerPhone);
      if (contact) {
        contact.messages.push(msg);
      }
    }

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
        c.phone.toLowerCase().includes(q) ||
        (c.profileUsername ?? "").toLowerCase().includes(q)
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

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const selectedMessages = useMemo(() => {
    if (!activeContact || selectedIdSet.size === 0) return [];
    return activeContact.messages.filter((m) => selectedIdSet.has(m.id));
  }, [activeContact, selectedIdSet]);

  const activeTotalCount = activeContact?.messages.length ?? 0;
  const visibleMessages = useMemo(() => {
    if (!activeContact) return [];
    if (activeContact.messages.length <= visibleMsgLimit) {
      return activeContact.messages;
    }
    return activeContact.messages.slice(-visibleMsgLimit);
  }, [activeContact, visibleMsgLimit]);

  const hasOlderMessages = activeTotalCount > visibleMessages.length;

  const handleMessagesScroll = useCallback(() => {
    const el = messagesScrollRef.current;
    if (!el) return;
    isNearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    if (el.scrollTop < 120 && activeTotalCount > visibleMsgLimit) {
      pendingScrollRestoreRef.current = el.scrollHeight;
      setVisibleMsgLimit((prev) =>
        Math.min(activeTotalCount, prev + VISIBLE_MESSAGES_STEP)
      );
    }
  }, [activeTotalCount, visibleMsgLimit]);

  useLayoutEffect(() => {
    if (pendingScrollRestoreRef.current === null) return;
    const el = messagesScrollRef.current;
    const prevHeight = pendingScrollRestoreRef.current;
    pendingScrollRestoreRef.current = null;
    if (el) {
      el.scrollTop += el.scrollHeight - prevHeight;
    }
  }, [visibleMessages.length]);

  const scrollMessagesToBottom = useCallback(
    (behavior: ScrollBehavior = "smooth") => {
      const el = messagesScrollRef.current;
      if (!el) return;
      el.scrollTo({ top: el.scrollHeight, behavior });
      isNearBottomRef.current = true;
    },
    []
  );

  useMobileChatViewport({
    enabled: Boolean(mobileShowChat && (!manager || manager.phone)),
    containerRef: chatViewportRef,
    scrollContainerRef: messagesScrollRef,
    isNearBottomRef,
  });

  useEffect(() => {
    const nextPhone = activeContact?.phone ?? "";
    const nextCount = activeContact?.messages.length ?? 0;
    const switchedThread = nextPhone !== lastThreadPhoneRef.current;
    if (switchedThread) {
      lastThreadPhoneRef.current = nextPhone;
      lastThreadCountRef.current = nextCount;
      setVisibleMsgLimit(INITIAL_VISIBLE_MESSAGES);
      scrollMessagesToBottom("auto");
      return;
    }
    if (nextCount > lastThreadCountRef.current) {
      const latest = activeContact?.messages[nextCount - 1];
      const isOwnLatest = Boolean(
        latest && manager?.phone && phonesMatch(latest.fromPhone, manager.phone)
      );
      if (isOwnLatest || isNearBottomRef.current) {
        scrollMessagesToBottom("smooth");
      }
    }
    lastThreadCountRef.current = nextCount;
  }, [activeContact?.phone, activeContact?.messages.length, manager?.phone, scrollMessagesToBottom]);

  useEffect(() => {
    if (mobileShowChat) {
      scrollMessagesToBottom("auto");
    }
  }, [mobileShowChat, scrollMessagesToBottom]);

  const activePeerActivity = activeContact
    ? peerActivities.find((a) =>
        phonesMatch(a.fromPhone, activeContact.phone)
      ) ?? null
    : null;

  useEffect(() => {
    if (activePeerActivity && isNearBottomRef.current) {
      scrollMessagesToBottom("smooth");
    }
  }, [activePeerActivity?.kind, activeContact?.phone, scrollMessagesToBottom]);

  const localActivityKind: LiveActivityKind | null =
    manager?.phone && activeContact?.phone
      ? isVoiceRecording
        ? "recording"
        : isTyping && !sending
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

    markConversationReadSmart(manager.phone, activeContact.phone);
  }, [
    manager?.phone,
    activeContact?.phone,
    activeContact?.messages.length,
    mobileShowChat,
  ]);

  const handleOpenPostPicker = useCallback(() => {
    setPostPickerOpen(true);
  }, []);

  const handleAddFiles = useCallback((fileList: FileList) => {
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
  }, []);

  const removePendingFile = useCallback((id: string) => {
    setPendingFiles((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  }, []);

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

  const sendMessage = useCallback(
    async (explicitText?: string): Promise<boolean> => {
      const rawText =
        explicitText !== undefined
          ? explicitText
          : textInputRef.current?.value ?? "";
      const text = rawText.trim();
      if (
        sendingRef.current ||
        (!text && pendingFiles.length === 0) ||
        !manager?.phone ||
        !activeContact
      ) {
        return false;
      }

      sendingRef.current = true;
      setSending(true);
      setSendError(null);

      const filesToSend = [...pendingFiles];
      const draftToSend = text;
      const replySnapshot = replyTarget;
      const nowIso = new Date().toISOString();
      const tempId =
        filesToSend.length === 0
          ? `opt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
          : null;

      if (tempId) {
        addOptimisticMessage({
          id: tempId,
          fromPhone: manager.phone,
          toPhone: activeContact.phone,
          senderRole: "manager",
          senderName: manager.name,
          text: draftToSend,
          replyTo: replySnapshot ?? undefined,
          createdAt: nowIso,
          timeLabel: formatNowTimeLabel(nowIso),
          optimistic: true,
        });
        setReplyTarget(null);
        void playMessageSentSound();
        textInputRef.current?.focus({ preventScroll: true });
      }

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
            replyTo: replySnapshot ?? undefined,
          }),
        });

        if (!res.ok) {
          const errBody = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(errBody.error || "Impossibile inviare il messaggio.");
        }

        const json = (await res.json().catch(() => ({}))) as {
          message?: SharedMessage;
        };

        for (const f of filesToSend) {
          if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
        }
        if (filesToSend.length > 0) {
          setPendingFiles([]);
          setReplyTarget(null);
          void playMessageSentSound();
        }
        if (json.message) {
          reconcileOptimisticMessage(tempId ?? json.message.id, json.message);
        } else {
          if (tempId) removeOptimisticMessage(tempId);
          void fetchChatData();
        }
        textInputRef.current?.focus({ preventScroll: true });
        return true;
      } catch (err) {
        if (tempId) {
          removeOptimisticMessage(tempId);
          setReplyTarget(replySnapshot);
        }
        setSendError(
          err instanceof Error ? err.message : "Errore durante l'invio."
        );
        return false;
      } finally {
        sendingRef.current = false;
        setSending(false);
      }
    },
    [pendingFiles, manager, activeContact, replyTarget, uploadFiles, fetchChatData]
  );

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
        const json = (await res.json().catch(() => ({}))) as {
          message?: SharedMessage;
        };
        setReplyTarget(null);
        void playMessageSentSound();
        if (json.message) {
          reconcileOptimisticMessage(json.message.id, json.message);
        } else {
          void fetchChatData();
        }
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

  const handlePostActionUpdated = useCallback(
    (updatedMsg: SharedMessage, chatMessage?: SharedMessage) => {
      applyEditedMessage(updatedMsg);
      if (chatMessage) {
        reconcileOptimisticMessage(chatMessage.id, chatMessage);
      }
      void fetchChatData();
    },
    [fetchChatData]
  );

  const handleSendPostToChat = useCallback(
    async (post: SocialPost, approvalEnabled = true) => {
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

        const postPreview: SharedPostPreview = {
          ...toPostPreviewClient(post),
          approval: {
            enabled: approvalEnabled,
            managerPhone: manager.phone,
            clientPhone: activeContact.phone,
            status: "pending",
            comments: [],
          },
        };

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
            postPreview,
            replyTo: replyTarget ?? undefined,
          }),
        });

        if (!res.ok) {
          throw new Error("Impossibile inviare il post in chat.");
        }

        const json = (await res.json().catch(() => ({}))) as {
          message?: SharedMessage;
        };

        void fetch(`/api/posts/${encodeURIComponent(post.id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: "inviato",
            approvalEnabled,
            reviewStatus: approvalEnabled ? "pending" : null,
            addShare: {
              clientName: activeContact.displayName,
              clientPhone: activeContact.phone,
              sharedAt: new Date().toISOString(),
              channel: "chat",
              approvalEnabled,
            },
          }),
        }).catch(() => {});

        setReplyTarget(null);
        void playMessageSentSound();
        if (json.message) {
          reconcileOptimisticMessage(json.message.id, json.message);
        } else {
          void fetchChatData();
        }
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
      if (activeEl === textInputRef.current) {
        // Handled by composer form onSubmit
        return;
      }
      if (
        activeEl &&
        (activeEl.tagName === "INPUT" ||
          activeEl.tagName === "TEXTAREA" ||
          activeEl.tagName === "BUTTON")
      ) {
        return;
      }
      if (isTyping || pendingFiles.length > 0) {
        e.preventDefault();
        textInputRef.current?.form?.requestSubmit();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeContact,
    isTyping,
    pendingFiles.length,
    editingAlias,
    newChatOpen,
    postPickerOpen,
    editingMessage,
    infoMessage,
    deleteTargetMessages,
    contextMenu,
    selectionMode,
    replyTarget,
    lightboxImage,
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

  const toggleSelectMessage = useCallback((messageId: string) => {
    setSelectedIds((prev) =>
      prev.includes(messageId)
        ? prev.filter((id) => id !== messageId)
        : [...prev, messageId]
    );
  }, []);

  const clearLongPressTimer = useCallback(() => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressOriginRef.current = null;
  }, []);

  const activeContactNameRef = useRef("");
  activeContactNameRef.current = activeContact?.inlineAuthorLabel || "";
  const managerPhoneRef = useRef("");
  managerPhoneRef.current = manager?.phone || "";

  const startReplyToMessage = useCallback((msg: SharedMessage) => {
    const myPhone = managerPhoneRef.current;
    const isMe = Boolean(myPhone && phonesMatch(msg.fromPhone, myPhone));
    setReplyTarget({
      messageId: msg.id,
      senderName: isMe ? "Tu" : activeContactNameRef.current || msg.fromPhone,
      fromPhone: msg.fromPhone,
      preview: getActionableMessagePreview(msg),
    });
    setTimeout(() => textInputRef.current?.focus({ preventScroll: true }), 0);
  }, []);

  const handleMessagePointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>, msg: SharedMessage) => {
      if (selectionModeRef.current || e.button === 2) return;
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
    },
    [clearLongPressTimer]
  );

  const handleMessagePointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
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
    },
    [clearLongPressTimer]
  );

  const handleMessagePointerEnd = useCallback(() => {
    clearLongPressTimer();
    const swipe = swipeStateRef.current;
    if (swipe) {
      if (swipe.triggered) {
        startReplyToMessage(swipe.msg);
      }
      swipeStateRef.current = null;
      setSwipingMsg(null);
    }
  }, [clearLongPressTimer, startReplyToMessage]);

  const handleMessageContextMenu = useCallback(
    (e: ReactMouseEvent<HTMLDivElement>, msg: SharedMessage) => {
      e.preventDefault();
      clearLongPressTimer();
      setContextMenu({ msg, x: e.clientX, y: e.clientY });
    },
    [clearLongPressTimer]
  );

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
    applyPinnedMessages(ids, pinned, nowIso);
    showActionToast(
      pinned
        ? ids.length > 1
          ? "Messaggi fissati"
          : "Messaggio fissato"
        : "Fissaggio rimosso"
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
        const json = (await res.json().catch(() => ({}))) as {
          message?: SharedMessage;
        };
        if (json.message) {
          applyEditedMessage(json.message);
        }
        setEditingMessage(null);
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
      applyDeletedMessages(ids);
      setSelectedIds([]);
      setSelectionMode(false);
      setDeleteTargetMessages(null);
      showActionToast(
        scope === "everyone"
          ? ids.length > 1
            ? "Messaggi eliminati per tutti"
            : "Messaggio eliminato per tutti"
          : ids.length > 1
            ? "Messaggi eliminati per te"
            : "Messaggio eliminato per te"
      );
      await fetch("/api/messaging/messages", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userPhone: manager.phone,
          messageIds: ids,
          scope,
        }),
      }).catch(() => {});
    } finally {
      setDeletingMessages(false);
    }
  }

  const activeContactMessagesRef = useRef<SharedMessage[]>([]);
  activeContactMessagesRef.current = activeContact?.messages ?? [];

  const handleJumpToMessage = useCallback((messageId: string) => {
    const scrollToTarget = () => {
      const container = messagesScrollRef.current;
      const el = document.getElementById(`chat-msg-${messageId}`);
      if (container && el) {
        const containerRect = container.getBoundingClientRect();
        const elRect = el.getBoundingClientRect();
        const targetTop =
          container.scrollTop +
          (elRect.top - containerRect.top) -
          container.clientHeight / 2 +
          elRect.height / 2;
        container.scrollTo({
          top: Math.max(0, targetTop),
          behavior: "smooth",
        });
      } else if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      setHighlightedMsgId(messageId);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = setTimeout(() => {
        setHighlightedMsgId(null);
      }, 1800);
    };

    const el = document.getElementById(`chat-msg-${messageId}`);
    if (el) {
      scrollToTarget();
      return;
    }

    const allMsgs = activeContactMessagesRef.current;
    const idx = allMsgs.findIndex((m) => m.id === messageId);
    if (idx >= 0) {
      setVisibleMsgLimit(allMsgs.length - idx + 10);
      requestAnimationFrame(() => requestAnimationFrame(scrollToTarget));
    }
  }, []);

  async function handleDeleteChat() {
    if (!manager?.phone || !activeContact) return;
    setEditingAlias(false);
    const targetPhone = activeContact.phone;
    applyDeletedThread(targetPhone);
    await fetch(
      `/api/messaging/messages?userPhone=${encodeURIComponent(
        manager.phone
      )}&peerPhone=${encodeURIComponent(targetPhone)}`,
      { method: "DELETE" }
    ).catch(() => {});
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
        setCachedClients(next);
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

    applyDeletedThread(targetPhone);
    applyAliasChange(manager.phone, targetPhone, null);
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
    showActionToast("Contatto eliminato");
  }

  async function handleSaveAlias(e: FormEvent) {
    e.preventDefault();
    if (!manager?.phone || !activeContact || !aliasInput.trim()) return;
    const ownerPhone = manager.phone;
    const contactPhone = activeContact.phone;
    const nextName = aliasInput.trim();
    applyAliasChange(ownerPhone, contactPhone, nextName);
    setEditingAlias(false);
    try {
      const res = await fetch("/api/messaging/aliases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ownerPhone,
          contactPhone,
          customName: nextName,
        }),
      });
      if (res.ok) {
        applyAliasChange(ownerPhone, contactPhone, nextName);
      }
    } catch {
      // ignore
    }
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

      setLocalClients((prev) => {
        const next = [createdClient, ...prev];
        setCachedClients(next);
        return next;
      });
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
        <div className="mx-auto flex min-h-[calc(100dvh-11rem)] md:min-h-[75vh] w-full max-w-md items-center justify-center">
          <GlassCard intensity="medium" className="w-full p-5 md:p-8 space-y-5 text-center">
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
      <div
        ref={chatViewportRef}
        className={
          mobileShowChat
            ? "max-md:fixed max-md:inset-x-0 max-md:top-0 max-md:z-30 max-md:h-[100dvh] max-md:p-2 mx-auto w-full max-w-[1440px] mt-0 md:-mt-3 lg:-mt-4"
            : "mx-auto w-full max-w-[1440px] mt-0 md:-mt-3 lg:-mt-4"
        }
      >
        <GlassCard
          intensity="medium"
          className={`flex ${
            mobileShowChat
              ? "max-md:h-full max-md:min-h-0 max-md:transition-none"
              : "h-[calc(100dvh-10rem)] min-h-[380px]"
          } md:h-[calc(100vh-8.5rem)] md:min-h-[520px] max-md:rounded-2xl overflow-hidden`}
        >
          {/* Left Panel: All Chats */}
          <aside
            className={`w-full md:w-80 lg:w-96 shrink-0 flex flex-col border-r-0 md:border-r border-white/35 ${
              mobileShowChat ? "hidden md:flex" : "flex"
            }`}
          >
            <div className="flex h-auto py-2.5 px-3 md:h-[68px] md:py-0 md:px-3.5 shrink-0 items-center gap-2.5 border-b border-white/25">
              <div className="relative flex-1 min-w-0">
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
                    className={`flex w-full items-center gap-3 px-3 py-3 md:gap-3.5 md:px-4 md:py-3.5 text-left transition-colors cursor-pointer ${
                      isSelected ? "bg-white/[0.11]" : "hover:bg-white/[0.06]"
                    }`}
                  >
                    <ProfileAvatar
                      name={contact.avatarSeed}
                      avatarUrl={contact.avatarUrl}
                      size="lg"
                      online={presence.online}
                      fallback={contact.avatarFallback}
                      cacheScope={manager?.id}
                      previewable
                    />

                    <div
                      className="min-w-0 flex-1"
                      data-chat-list-contact-phone={contact.phone}
                      data-chat-list-contact-saved={contact.isSavedContact ? "true" : "false"}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p
                          data-contact-primary-label="true"
                          className="truncate text-sm font-semibold text-white"
                        >
                          {contact.displayName}
                        </p>
                        {lastMsg && (
                          <span className="shrink-0 text-[11px] text-white/70">
                            {lastMsg.timeLabel}
                          </span>
                        )}
                      </div>

                      {!contact.isSavedContact && (
                        <div className="mt-0.5 flex items-center justify-between gap-2">
                          <p
                            data-contact-username="true"
                            className="truncate text-[11px] font-medium text-sky-100/90"
                          >
                            {contact.usernameLabel ?? "Username non disponibile"}
                          </p>
                          {contact.registeredRole === "manager" ? (
                            <span
                              data-contact-role="manager"
                              className="shrink-0 rounded-full border border-sky-200/55 bg-sky-400/20 px-2 py-0.5 text-[10px] font-semibold text-sky-100"
                            >
                              Manager
                            </span>
                          ) : contact.registeredRole === "client" ? (
                            <span
                              data-contact-role="client"
                              className="shrink-0 rounded-full border border-emerald-200/55 bg-emerald-400/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-100"
                            >
                              Cliente
                            </span>
                          ) : (
                            <span
                              data-contact-role="unregistered"
                              className="shrink-0 rounded-full border border-white/35 bg-white/10 px-2 py-0.5 text-[10px] font-medium text-white/75"
                            >
                              Non registrato
                            </span>
                          )}
                        </div>
                      )}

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
                          ) : contact.isSavedContact ? (
                            contact.phone
                          ) : (
                            "Nessun messaggio"
                          )}
                        </p>
                        {contact.isSavedContact &&
                          (contact.registeredRole === "manager" ? (
                            <span
                              data-contact-role="manager"
                              className="shrink-0 rounded-full border border-sky-200/55 bg-sky-400/20 px-2 py-0.5 text-[10px] font-semibold text-sky-100"
                            >
                              Manager
                            </span>
                          ) : contact.registeredRole === "client" ? (
                            <span
                              data-contact-role="client"
                              className="shrink-0 rounded-full border border-emerald-200/55 bg-emerald-400/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-100"
                            >
                              Cliente
                            </span>
                          ) : (
                            <span
                              data-contact-role="unregistered"
                              className="shrink-0 rounded-full border border-white/35 bg-white/10 px-2 py-0.5 text-[10px] font-medium text-white/75"
                            >
                              Non registrato
                            </span>
                          ))}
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
            className={`flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden ${
              mobileShowChat ? "flex" : "hidden md:flex"
            }`}
          >
            {activeContact ? (
              <>
                <div className="relative z-20 flex h-auto min-h-[58px] py-2 px-2.5 gap-2 md:h-[68px] md:py-0 md:px-4 md:gap-3 shrink-0 items-center justify-between border-b border-white/25 bg-white/10">
                  <div className="flex items-center gap-2 md:gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => setMobileShowChat(false)}
                      className="md:hidden shrink-0 flex h-9 w-9 items-center justify-center rounded-full border border-white/50 bg-white/16 text-white hover:bg-white/28"
                      aria-label="Torna alle chat"
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </button>

                    <ProfileAvatar
                      name={activeContact.avatarSeed}
                      avatarUrl={activeContact.avatarUrl}
                      size="md"
                      online={Boolean(activePresence?.online)}
                      fallback={activeContact.avatarFallback}
                      cacheScope={manager?.id}
                      previewable
                    />

                    <div
                      className="min-w-0 flex-1"
                      data-chat-header-identity="true"
                      data-chat-header-saved={activeContact.isSavedContact ? "true" : "false"}
                    >
                      <div className="flex items-center gap-1.5 md:gap-2 min-w-0">
                        <h2
                          data-chat-header-title="true"
                          className="truncate text-sm font-semibold text-white"
                        >
                          {activeContact.displayName}
                        </h2>
                        {activeContact.registeredRole === "manager" ? (
                          <span
                            data-chat-header-role="manager"
                            className="shrink-0 rounded-full border border-sky-200/55 bg-sky-400/20 px-2 py-0.5 text-[10px] font-semibold text-sky-100"
                          >
                            Manager
                          </span>
                        ) : activeContact.registeredRole === "client" ? (
                          <span
                            data-chat-header-role="client"
                            className="shrink-0 rounded-full border border-emerald-200/55 bg-emerald-400/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-100"
                          >
                            Cliente
                          </span>
                        ) : (
                          <span
                            data-chat-header-role="unregistered"
                            className="shrink-0 rounded-full border border-white/35 bg-white/10 px-2 py-0.5 text-[10px] font-medium text-white/75"
                          >
                            Non registrato
                          </span>
                        )}
                      </div>
                      <p className="flex items-center gap-1.5 truncate text-xs text-white/80">
                        {!activeContact.isSavedContact && (
                          <>
                            <span
                              data-chat-header-username="true"
                              className="shrink-0 font-medium text-sky-100/95"
                            >
                              {activeContact.usernameLabel ?? "Username non disponibile"}
                            </span>
                            <span aria-hidden="true" className="opacity-60">
                              •
                            </span>
                          </>
                        )}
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

                  <div className="flex items-center gap-1.5 md:gap-2 shrink-0">
                    {!activeContact.registeredRole && activeContact.phone && (
                      <a
                        href={buildWhatsAppInviteUrl(
                          activeContact.phone,
                          activeContact.displayName
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <GlassButton variant="success" size="sm" className="max-md:px-2.5 max-md:py-1.5 max-md:text-[11px]">
                          <Send className="h-3.5 w-3.5" />
                          <span>Invita</span>
                        </GlassButton>
                      </a>
                    )}

                    <div className="relative shrink-0">
                      <button
                        ref={contactEditBtnRef}
                        type="button"
                        onClick={() => {
                          setAliasInput(
                            activeContact.isSavedContact
                              ? activeContact.displayName
                              : ""
                          );
                          if (!editingAlias && contactEditBtnRef.current) {
                            const rect =
                              contactEditBtnRef.current.getBoundingClientRect();
                            setContactPopoverPos({
                              top: Math.max(8, Math.round(rect.bottom + 8)),
                              right: Math.max(
                                12,
                                Math.round(window.innerWidth - rect.right)
                              ),
                            });
                          }
                          setEditingAlias((prev) => !prev);
                        }}
                        title="Dettagli contatto, salva nome o elimina chat"
                        aria-label="Modifica nome o elimina chat"
                        aria-expanded={editingAlias}
                        data-contact-details-btn="true"
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-white/55 bg-white/16 text-white hover:bg-white/28 transition-colors cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>

                    {editingAlias &&
                      typeof document !== "undefined" &&
                      createPortal(
                        <>
                          <div
                            data-contact-edit-blur-backdrop="true"
                            style={{
                              backdropFilter: "blur(1.8px)",
                              WebkitBackdropFilter: "blur(1.8px)",
                            }}
                            className="fixed inset-0 z-[80] bg-slate-950/[0.06] transition-opacity duration-200"
                            onClick={() => setEditingAlias(false)}
                            aria-hidden="true"
                          />
                          <div
                            data-contact-details-popover="true"
                            style={
                              contactPopoverPos
                                ? {
                                    top: `${contactPopoverPos.top}px`,
                                    right: `${contactPopoverPos.right}px`,
                                  }
                                : { top: "76px", right: "16px" }
                            }
                            className="fixed z-[85] max-h-[calc(100dvh-5.5rem)] overflow-y-auto w-[min(18rem,calc(100vw-1.5rem))] md:w-72 md:max-w-[calc(100vw-3rem)] rounded-2xl border border-white/65 bg-white/20 p-4 text-white backdrop-blur-2xl backdrop-saturate-150 backdrop-brightness-[0.82] shadow-[0_20px_48px_-12px_rgba(15,23,42,0.44),inset_0_1px_1px_rgba(255,255,255,0.84)] space-y-3"
                          >
                            <div className="flex items-center justify-between border-b border-white/25 pb-2">
                              <span className="text-xs font-semibold uppercase tracking-wider text-white/90">
                                Dettagli contatto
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

                            <div
                              data-contact-details-summary="true"
                              className="rounded-xl border border-white/30 bg-white/10 p-2.5 space-y-1.5 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-white/70">Telefono</span>
                                <span
                                  data-details-phone="true"
                                  className="font-semibold text-white truncate"
                                >
                                  {activeContact.phone}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-white/70">Username</span>
                                <span
                                  data-details-username="true"
                                  className="font-medium text-sky-100 truncate"
                                >
                                  {activeContact.detailsUsernameLabel}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-white/70">Ruolo</span>
                                <span
                                  data-details-role="true"
                                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                    activeContact.registeredRole === "manager"
                                      ? "border-sky-200/55 bg-sky-400/20 text-sky-100"
                                      : activeContact.registeredRole === "client"
                                        ? "border-emerald-200/55 bg-emerald-400/20 text-emerald-100"
                                        : "border-white/35 bg-white/10 text-white/75"
                                  }`}
                                >
                                  {activeContact.roleLabel}
                                </span>
                              </div>
                            </div>

                            <form onSubmit={handleSaveAlias} className="space-y-2">
                              <label className="block text-[11px] font-medium text-white/85">
                                {activeContact.isSavedContact
                                  ? "Nome contatto salvato"
                                  : "Salva contatto con un nome (alias)"}
                              </label>
                              <input
                                type="text"
                                required
                                autoFocus
                                value={aliasInput}
                                onChange={(e) => setAliasInput(e.target.value)}
                                placeholder="Es. Nome cliente"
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
                        </>,
                        document.body
                      )}
                    </div>
                  </div>
                </div>

                {!activeContact.registeredRole && activeContact.phone && (
                  <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-white/20 bg-amber-400/15 px-4 py-2 text-xs text-white">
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

                <div
                  ref={messagesScrollRef}
                  onScroll={handleMessagesScroll}
                  className="liquid-glass-scroll flex-1 min-h-0 overflow-y-auto overscroll-y-contain p-3 md:p-6 space-y-2.5 md:space-y-3"
                >
                  {activeContact.messages.length === 0 && !activePeerActivity ? (
                    <div className="flex h-full flex-col items-center justify-center text-center gap-2 text-white/75">
                      <MessageCircle className="h-8 w-8 text-white/60" />
                      <p className="text-sm">
                        Scrivi il primo messaggio a {activeContact.displayName}
                      </p>
                    </div>
                  ) : (
                    <>
                    {hasOlderMessages && (
                      <div className="flex justify-center pb-1">
                        <button
                          type="button"
                          onClick={() => {
                            const el = messagesScrollRef.current;
                            if (el) pendingScrollRestoreRef.current = el.scrollHeight;
                            setVisibleMsgLimit((prev) =>
                              Math.min(activeTotalCount, prev + VISIBLE_MESSAGES_STEP)
                            );
                          }}
                          className="rounded-full border border-white/40 bg-white/12 px-3 py-1 text-[11px] font-medium text-white/85 hover:bg-white/22 transition-colors cursor-pointer"
                        >
                          Carica messaggi precedenti ({activeTotalCount - visibleMessages.length})
                        </button>
                      </div>
                    )}
                    {visibleMessages.map((msg) => {
                      const isMe =
                        !!manager?.phone &&
                        phonesMatch(msg.fromPhone, manager.phone);
                      const authorName = isMe
                        ? "Tu"
                        : activeContact.inlineAuthorLabel;
                      const isSelected = selectedIdSet.has(msg.id);
                      const isHighlighted =
                        contextMenu?.msg.id === msg.id ||
                        highlightedMsgId === msg.id ||
                        (selectionMode && isSelected);
                      const readAt = isMe ? resolveMessageReadAt(msg) : undefined;
                      const swipeOffset =
                        swipingMsg?.id === msg.id ? swipingMsg.offsetX : 0;

                      return (
                        <ChatMessageItem
                          key={msg.id}
                          msg={msg}
                          isMe={isMe}
                          authorName={authorName}
                          readAt={readAt}
                          viewerPhone={manager?.phone}
                          viewerName={manager?.name}
                          viewerRole="manager"
                          selectionMode={selectionMode}
                          isSelected={isSelected}
                          isHighlighted={isHighlighted}
                          swipeOffset={swipeOffset}
                          onToggleSelect={toggleSelectMessage}
                          onContextMenu={handleMessageContextMenu}
                          onPointerDown={handleMessagePointerDown}
                          onPointerMove={handleMessagePointerMove}
                          onPointerEnd={handleMessagePointerEnd}
                          onJumpToMessage={handleJumpToMessage}
                          onImageClick={setLightboxImage}
                          onPostActionUpdated={handlePostActionUpdated}
                        />
                      );
                    })}
                    {activePeerActivity && (
                      <LiveActivityBubble
                        senderName={activeContact.inlineAuthorLabel}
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
                      onTypingChange={setIsTyping}
                      onVoiceRecordingChange={setIsVoiceRecording}
                      pendingFiles={pendingFiles}
                      onAddFiles={handleAddFiles}
                      onRemoveFile={removePendingFile}
                      onSend={sendMessage}
                      onSendVoiceFile={handleSendVoiceFile}
                      onOpenPostPicker={handleOpenPostPicker}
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
          className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/55 p-3 md:p-4"
          onClick={() => setLightboxImage(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            aria-label="Chiudi immagine"
            className="fixed top-3 right-3 md:top-5 md:right-6 flex h-11 w-11 items-center justify-center rounded-full border border-white/60 bg-white/20 text-white backdrop-blur-xl hover:bg-white/35 cursor-pointer"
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
        recipientName={activeContact?.inlineAuthorLabel ?? "Destinatario"}
        onClose={() => setInfoMessage(null)}
      />

      <MessageEditModal
        message={editingMessage}
        saving={savingMessageEdit}
        onClose={() => setEditingMessage(null)}
        onSave={handleSaveEditedMessage}
      />

      {actionToast && (
        <div className="fixed top-3 md:top-5 left-1/2 -translate-x-1/2 z-[140] max-w-[calc(100vw-1.5rem)] md:max-w-none flex items-center gap-2 rounded-2xl border border-white/55 bg-white/22 px-4 py-2 text-xs font-semibold text-white shadow-xl backdrop-blur-xl">
          <Check className="h-3.5 w-3.5 text-emerald-300" />
          <span>{actionToast}</span>
        </div>
      )}

      {newChatOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-3 md:p-4"
          onClick={() => setNewChatOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto md:max-h-none md:overflow-visible rounded-2xl md:rounded-3xl border border-white/60 bg-white/18 p-4 md:p-5 text-white backdrop-blur-2xl backdrop-saturate-150 backdrop-brightness-[0.9] shadow-[0_24px_60px_-15px_rgba(15,23,42,0.42),inset_0_1px_1px_rgba(255,255,255,0.82)] space-y-4"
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
                    filteredClientsForPicker.map((client: any) => {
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
                              cacheScope={manager?.id}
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
                          :{" "}
                          {newClientPhoneCheck.account.username
                            ? `@${newClientPhoneCheck.account.username}`
                            : newClientPhoneCheck.account.phone}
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
      {postPickerOpen && (
        <ChatPostPickerModal
          open={postPickerOpen}
          onClose={() => setPostPickerOpen(false)}
          onSendPost={handleSendPostToChat}
          activeContactName={activeContact?.displayName}
        />
      )}
    </DashboardShell>
  );
}
