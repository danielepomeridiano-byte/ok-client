import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SettingsClient } from "@/components/settings/SettingsClient";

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
      "email, username, full_name, phone, phone_verified, preferred_language, subscription_status, trial_ends_at, current_period_end, stripe_customer_id"
    )
    .eq("id", user.id)
    .single();

  return (
    <SettingsClient
      userId={user.id}
      email={user.email ?? profile?.email ?? ""}
      initialUsername={user.username ?? profile?.username ?? user.user_metadata?.username ?? ""}
      initialFullName={
        user.user_metadata?.full_name ?? profile?.full_name ?? ""
      }
      initialPhone={
        user.phone ?? user.user_metadata?.phone ?? profile?.phone ?? ""
      }
      initialPhoneVerified={Boolean(
        user.phoneVerified ??
          user.user_metadata?.phone_verified ??
          profile?.phone_verified ??
          false
      )}
      initialHasPassword={Boolean(user.hasPassword ?? true)}
      initialLanguage={
        (user.user_metadata?.preferred_language as "it" | "en") ??
        (profile?.preferred_language as "it" | "en") ??
        "it"
      }
      subscriptionStatus={profile?.subscription_status ?? "trialing"}
      trialEndsAt={profile?.trial_ends_at ?? null}
      currentPeriodEnd={profile?.current_period_end ?? null}
      hasStripeCustomer={Boolean(profile?.stripe_customer_id)}
    />
  );
}
