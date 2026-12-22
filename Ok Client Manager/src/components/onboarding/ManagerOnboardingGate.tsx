"use client";

import dynamic from "next/dynamic";
import { GlassCard } from "@/components/ui/GlassCard";
import type { ManagerOnboardingClientProps } from "@/components/onboarding/ManagerOnboardingClient";

const ManagerOnboardingClient = dynamic(
  () =>
    import("@/components/onboarding/ManagerOnboardingClient").then(
      (m) => m.ManagerOnboardingClient
    ),
  {
    ssr: false,
    loading: () => (
      <div className="min-h-dvh md:min-h-screen flex items-center justify-center px-4 py-8">
        <GlassCard
          intensity="strong"
          className="w-full max-w-sm p-7 flex flex-col items-center gap-3 text-center"
        >
          <img
            src="/ok-icon.png"
            alt="OkClient Manager"
            className="h-14 w-14 rounded-2xl border border-white/60 object-cover shadow-md"
          />
          <p className="text-sm font-medium text-white/85">
            Caricamento OkClient Manager...
          </p>
        </GlassCard>
      </div>
    ),
  }
);

export function ManagerOnboardingGate(props: ManagerOnboardingClientProps) {
  return <ManagerOnboardingClient {...props} />;
}
