"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { LogOut, Settings } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { GlassButton } from "@/components/ui/GlassButton";

export function GlassNavbar() {
  const tBrand = useTranslations("brand");
  const tNav = useTranslations("nav");
  const router = useRouter();

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-30 px-4 pt-4 sm:px-6">
      <nav className="mx-auto max-w-6xl rounded-2xl border border-white/70 bg-white/65 px-4 sm:px-5 py-3 backdrop-blur-xl shadow-[0_10px_30px_-10px_rgba(15,23,42,0.1)] flex items-center justify-between gap-4">
        <Link href="/dashboard" className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white font-bold text-sm shadow-sm">
            OK
          </div>
          <span className="text-lg font-semibold tracking-tight text-slate-900">
            {tBrand("name")}
          </span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          <Link href="/settings">
            <GlassButton variant="secondary" size="sm">
              <Settings className="h-4 w-4" />
              <span className="hidden sm:inline">{tNav("settings")}</span>
            </GlassButton>
          </Link>
          <GlassButton variant="secondary" size="sm" onClick={handleLogout}>
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">{tNav("logout")}</span>
          </GlassButton>
        </div>
      </nav>
    </header>
  );
}
