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

export default function SignupPage() {
  const t = useTranslations("auth");
  const tBrand = useTranslations("brand");
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!fullName.trim() || !phone.trim() || !email.trim() || !password) {
      setError(t("errors.missingFields"));
      return;
    }

    if (password.length < 6) {
      setError(t("errors.passwordTooShort"));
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
      const normalizedEmail = email.trim().toLowerCase();
      const newUser: MockUser = {
        id: `mock-${Date.now()}`,
        email: normalizedEmail,
        user_metadata: {
          full_name: fullName.trim(),
          preferred_language: "it",
          phone: phone.trim(),
        },
      };
      const updated = [
        ...users.filter((u) => u.email.toLowerCase() !== normalizedEmail),
        { ...newUser, password },
      ];
      localStorage.setItem("okclient_mock_users", JSON.stringify(updated));
      document.cookie = `${MOCK_USER_COOKIE}=${encodeURIComponent(
        JSON.stringify(newUser)
      )}; path=/; max-age=604800`;

      await fetch("/api/messaging/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: newUser.id,
          role: "manager",
          name: fullName.trim(),
          email: normalizedEmail,
          phone: phone.trim(),
        }),
      }).catch(() => {});

      router.push("/dashboard");
      router.refresh();
      return;
    }

    setLoading(true);
    const supabase = createClient();
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: fullName.trim(),
          preferred_language: "it",
        },
      },
    });

    if (signUpError) {
      setError(signUpError.message || t("errors.generic"));
      setLoading(false);
      return;
    }

    if (data.user) {
      await supabase.from("profiles").upsert(
        {
          id: data.user.id,
          email: email.trim(),
          full_name: fullName.trim(),
          preferred_language: "it",
        },
        { onConflict: "id" }
      );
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
              {t("signupTitle")}
            </h1>
            <p className="text-sm text-white/80">{t("signupSubtitle")}</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <GlassInput
              name="fullName"
              type="text"
              required
              label={t("fullNameLabel")}
              placeholder={t("fullNamePlaceholder")}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />

            <GlassInput
              name="phone"
              type="tel"
              required
              label="Numero di telefono"
              placeholder="+39 333 123 4567"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />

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
              {loading ? t("loading") : t("signupButton")}
            </GlassButton>
          </form>

          <p className="text-center text-sm text-white/80">
            {t("hasAccount")}{" "}
            <Link
              href="/login"
              className="font-semibold text-white underline-offset-4 hover:underline"
            >
              {t("goToLogin")}
            </Link>
          </p>
        </GlassCard>
      </div>
    </div>
  );
}
