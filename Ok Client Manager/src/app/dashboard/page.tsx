import Link from "next/link";
import { redirect } from "next/navigation";
import { Wrench, Users, CalendarDays, Bell } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassButton } from "@/components/ui/GlassButton";

export const instant = false;

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <DashboardShell>
      <div className="mx-auto flex min-h-[75vh] w-full max-w-2xl items-center justify-center">
        <GlassCard
          intensity="medium"
          className="w-full p-8 sm:p-12 text-center space-y-6"
        >
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-white/50 bg-white/18 text-white shadow-[0_8px_24px_-6px_rgba(15,23,42,0.18),inset_0_1px_1px_rgba(255,255,255,0.75)] backdrop-blur-xl">
            <Wrench className="h-7 w-7" />
          </div>

          <div className="space-y-2">
            <span className="inline-block rounded-full border border-amber-200/50 bg-amber-400/20 px-3 py-1 text-xs font-semibold text-white">
              In lavorazione
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-white">
              Sezione Dashboard in preparazione
            </h2>
            <p className="text-sm text-white/80 max-w-md mx-auto">
              Stiamo ultimando la panoramica principale. Nel frattempo puoi accedere alle altre sezioni attive.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link href="/dashboard/clients">
              <GlassButton variant="primary" size="md">
                <Users className="h-4 w-4" />
                I tuoi clienti
              </GlassButton>
            </Link>
            <Link href="/dashboard/calendar">
              <GlassButton variant="secondary" size="md">
                <CalendarDays className="h-4 w-4" />
                Calendario
              </GlassButton>
            </Link>
            <Link href="/dashboard/notifications">
              <GlassButton variant="secondary" size="md">
                <Bell className="h-4 w-4" />
                Notifiche
              </GlassButton>
            </Link>
          </div>
        </GlassCard>
      </div>
    </DashboardShell>
  );
}
