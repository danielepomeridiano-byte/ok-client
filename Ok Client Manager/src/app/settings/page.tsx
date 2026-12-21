import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SettingsClient } from "@/components/settings/SettingsClient";

export const instant = false;

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select(
      "email, full_name, preferred_language, subscription_status, trial_ends_at, current_period_end, stripe_customer_id"
    )
    .eq("id", user.id)
    .single();

  return (
    <SettingsClient
      userId={user.id}
      email={profile?.email ?? user.email ?? ""}
      initialFullName={profile?.full_name ?? ""}
      initialLanguage={(profile?.preferred_language as "it" | "en") ?? "it"}
      subscriptionStatus={profile?.subscription_status ?? "trialing"}
      trialEndsAt={profile?.trial_ends_at ?? null}
      currentPeriodEnd={profile?.current_period_end ?? null}
      hasStripeCustomer={Boolean(profile?.stripe_customer_id)}
    />
  );
}
