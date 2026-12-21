"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { MOCK_USER_COOKIE, type MockUser } from "@/lib/supabase/mock";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassInput } from "@/components/ui/GlassInput";
import { GlassButton } from "@/components/ui/GlassButton";

export default function LoginPage() {
  const t = useTranslations("auth");
  const tBrand = useTranslations("brand");
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError(t("errors.missingFields"));
      return;
    }

    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ) {
      setLoading(true);
      const rawUsers = localStorage.getItem("okclient_mock_users");
      const users: Array<MockUser & { password: string }> = rawUsers
        ? JSON.parse(rawUsers)
        : [];
      const found = users.find(
        (u) => u.email.toLowerCase() === email.trim().toLowerCase()
      );
      if (users.length > 0 && (!found || found.password !== password)) {
        setError(t("errors.invalidCredentials"));
        setLoading(false);
        return;
      }
      const mockUser: MockUser = found
        ? { id: found.id, email: found.email, user_metadata: found.user_metadata }
        : {
            id: "mock-user-1",
            email: email.trim(),
            user_metadata: {
              full_name: email.trim().split("@")[0],
              preferred_language: "it",
            },
          };
      document.cookie = `${MOCK_USER_COOKIE}=${encodeURIComponent(
        JSON.stringify(mockUser)
      )}; path=/; max-age=604800`;
      if (mockUser.user_metadata.phone) {
        await fetch("/api/messaging/accounts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: mockUser.id,
            role: "manager",
            name: mockUser.user_metadata.full_name,
            email: mockUser.email,
            phone: mockUser.user_metadata.phone,
          }),
        }).catch(() => {});
      }
      router.push("/dashboard");
      router.refresh();
      return;
    }

    setLoading(true);
    const supabase = createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (signInError) {
      setError(t("errors.invalidCredentials"));
      setLoading(false);
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center gap-2">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/55 bg-white/22 text-white font-bold text-sm shadow-sm backdrop-blur-md">
              OK
            </div>
            <span className="text-xl font-bold tracking-tight text-white drop-shadow-xs">
              {tBrand("name")}
            </span>
          </Link>
        </div>

        <GlassCard intensity="strong" className="p-6 sm:p-8 space-y-6">
          <div className="space-y-1 text-center">
            <h1 className="text-2xl font-bold text-white">
              {t("loginTitle")}
            </h1>
            <p className="text-sm text-white/80">{t("loginSubtitle")}</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <GlassInput
              name="email"
              type="email"
              required
              label={t("emailLabel")}
              placeholder={t("emailPlaceholder")}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <GlassInput
              name="password"
              type="password"
              required
              label={t("passwordLabel")}
              placeholder={t("passwordPlaceholder")}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />

            {error ? (
              <div className="rounded-2xl border border-rose-200/50 bg-rose-400/20 px-4 py-2.5 text-xs font-medium text-rose-100">
                {error}
              </div>
            ) : null}

            <GlassButton
              type="submit"
              variant="primary"
              size="lg"
              className="w-full"
              disabled={loading}
            >
              {loading ? t("loading") : t("loginButton")}
            </GlassButton>
          </form>

          <p className="text-center text-sm text-white/80">
            {t("noAccount")}{" "}
            <Link
              href="/signup"
              className="font-semibold text-white underline-offset-4 hover:underline"
            >
              {t("goToSignup")}
            </Link>
          </p>
        </GlassCard>
      </div>
    </div>
  );
}
