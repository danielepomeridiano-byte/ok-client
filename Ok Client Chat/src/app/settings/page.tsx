"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, Check, LogOut, Trash2 } from "lucide-react";
import {
  CLIENT_ACCOUNT_STORAGE_KEY,
  ClientShell,
  type ClientAccount,
} from "@/components/ClientShell";
import { ProfileAvatar } from "@/components/chat/ProfileAvatar";
import { AvatarCropModal } from "@/components/chat/AvatarCropModal";

export default function ClientSettingsPage() {
  const router = useRouter();
  const [account, setAccount] = useState<ClientAccount | null>(null);
  const [ready, setReady] = useState(false);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CLIENT_ACCOUNT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as ClientAccount;
        if (parsed?.phone) {
          setAccount(parsed);
          setName(parsed.name);
        }
      }
    } catch {
      // ignore
    }
    setReady(true);
  }, []);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!account || !name.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/messaging/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: account.id,
          role: "client",
          name: name.trim(),
          phone: account.phone,
        }),
      });
      const data = (await res.json()) as { account?: ClientAccount };
      if (res.ok && data.account) {
        setAccount(data.account);
        localStorage.setItem(
          CLIENT_ACCOUNT_STORAGE_KEY,
          JSON.stringify(data.account)
        );
        setToast("Profilo aggiornato");
        setTimeout(() => setToast(null), 2500);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleAvatarUpload(file: File | undefined) {
    if (!file || !account) return;
    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append("files", file);
      const uploadRes = await fetch("/api/messaging/upload", {
        method: "POST",
        body: formData,
      });
      if (!uploadRes.ok) return;
      const uploadData = (await uploadRes.json()) as {
        attachments?: Array<{ url?: string }>;
      };
      const avatarUrl = uploadData.attachments?.[0]?.url;
      if (!avatarUrl) return;

      const res = await fetch("/api/messaging/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: account.id,
          role: "client",
          name: account.name,
          phone: account.phone,
          avatarUrl,
        }),
      });
      const data = (await res.json()) as { account?: ClientAccount };
      if (res.ok && data.account) {
        setAccount(data.account);
        localStorage.setItem(
          CLIENT_ACCOUNT_STORAGE_KEY,
          JSON.stringify(data.account)
        );
        setToast("Foto profilo aggiornata");
        setTimeout(() => setToast(null), 2500);
        setPendingAvatarFile(null);
      }
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
    }
  }

  async function handleRemoveAvatar() {
    if (!account) return;
    setUploadingAvatar(true);
    try {
      const res = await fetch("/api/messaging/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: account.id,
          role: "client",
          name: account.name,
          phone: account.phone,
          removeAvatar: true,
        }),
      });
      const data = (await res.json()) as { account?: ClientAccount };
      if (res.ok && data.account) {
        setAccount(data.account);
        localStorage.setItem(
          CLIENT_ACCOUNT_STORAGE_KEY,
          JSON.stringify(data.account)
        );
        setToast("Foto profilo rimossa");
        setTimeout(() => setToast(null), 2500);
      }
    } finally {
      setUploadingAvatar(false);
    }
  }

  function handleSignOut() {
    if (account?.phone) {
      fetch("/api/messaging/accounts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: account.phone,
          role: "client",
          offline: true,
        }),
        keepalive: true,
      }).catch(() => {});
    }
    localStorage.removeItem(CLIENT_ACCOUNT_STORAGE_KEY);
    setAccount(null);
    router.push("/");
  }

  if (!ready) return null;

  return (
    <ClientShell account={account} onAccountUpdate={setAccount}>
      <div className="mx-auto w-full max-w-2xl space-y-6">
        {!account ? (
          <div className="rounded-3xl border border-white/60 bg-white/16 p-10 text-center text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] space-y-4">
            <p className="text-sm text-white/85">
              Accedi nella sezione Chat per gestire le tue impostazioni.
            </p>
            <Link
              href="/"
              className="inline-block rounded-2xl border border-white/60 bg-white/22 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/32"
            >
              Vai alla Chat
            </Link>
          </div>
        ) : (
          <div className="rounded-3xl border border-white/60 bg-white/16 p-6 sm:p-8 text-white backdrop-blur-xl backdrop-saturate-150 backdrop-brightness-[0.86] shadow-[0_12px_32px_-10px_rgba(15,23,42,0.22),inset_0_1px_1px_rgba(255,255,255,0.8)] space-y-6">
            <div className="flex flex-wrap items-center gap-4 border-b border-white/25 pb-5">
              {account.avatarUrl ? (
                <ProfileAvatar
                  name={account.name}
                  avatarUrl={account.avatarUrl}
                  size="xl"
                  fallback="C"
                  previewable
                />
              ) : (
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => avatarInputRef.current?.click()}
                  title="Carica foto profilo personale"
                  className="cursor-pointer transition-transform hover:scale-105"
                >
                  <ProfileAvatar
                    name={account.name}
                    avatarUrl={account.avatarUrl}
                    size="xl"
                    fallback="C"
                  />
                </button>
              )}
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-white truncate">
                    {account.name}
                  </p>
                  <span className="shrink-0 rounded-full border border-emerald-200/55 bg-emerald-400/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-100">
                    Account Cliente
                  </span>
                </div>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) setPendingAvatarFile(file);
                    e.currentTarget.value = "";
                  }}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => avatarInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/55 bg-white/18 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/30 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    <span>
                      {uploadingAvatar
                        ? "Caricamento..."
                        : account.avatarUrl
                        ? "Cambia foto profilo"
                        : "Carica foto profilo"}
                    </span>
                  </button>
                  {account.avatarUrl && (
                    <button
                      type="button"
                      disabled={uploadingAvatar}
                      onClick={() => void handleRemoveAvatar()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200/45 bg-rose-400/20 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-400/32 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Rimuovi</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-white/95">
                  Tipo account
                </label>
                <input
                  type="text"
                  value="Cliente"
                  disabled
                  className="w-full rounded-2xl border border-white/45 bg-white/12 px-4 py-2.5 text-sm text-white/85 cursor-not-allowed"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-white/95">
                  Numero di telefono
                </label>
                <input
                  type="tel"
                  value={account.phone}
                  disabled
                  className="w-full rounded-2xl border border-white/45 bg-white/12 px-4 py-2.5 text-sm text-white/75 cursor-not-allowed"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-white/95">
                  Nome profilo
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Il tuo nome"
                  className="w-full rounded-2xl border border-white/55 bg-white/16 px-4 py-2.5 text-sm text-white placeholder:text-white/65 focus:outline-none focus:ring-2 focus:ring-white/60"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-2 rounded-2xl border border-rose-200/45 bg-rose-400/20 px-4 py-2.5 text-sm font-medium text-white hover:bg-rose-400/32 transition-colors cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  Esci dall&apos;account
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-2xl border border-white/60 bg-white/22 px-6 py-2.5 text-sm font-semibold text-white hover:bg-white/32 transition-colors cursor-pointer"
                >
                  {saving ? "Salvataggio..." : "Salva modifiche"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {toast && (
        <div className="fixed bottom-6 right-24 z-50 flex items-center gap-2 rounded-2xl border border-white/60 bg-white/20 px-4 py-2.5 text-sm font-medium text-white shadow-xl backdrop-blur-xl backdrop-brightness-[0.86]">
          <Check className="h-4 w-4 text-emerald-300" />
          <span>{toast}</span>
        </div>
      )}
      <AvatarCropModal
        file={pendingAvatarFile}
        saving={uploadingAvatar}
        onCancel={() => setPendingAvatarFile(null)}
        onConfirm={handleAvatarUpload}
      />
    </ClientShell>
  );
}
