import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { DashboardClient, type ClientWithCounts } from "@/components/dashboard/DashboardClient";


export default async function DashboardClientsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: clientsData } = await supabase
    .from("clients")
    .select("id, name, contact_email, phone, language_code, public_token, reminder_days, created_at, posts(status)")
    .order("created_at", { ascending: false });

  const clients: ClientWithCounts[] = (clientsData ?? []).map((client: any) => {
    const posts = Array.isArray(client.posts) ? client.posts : [];
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    let changes_requested = 0;

    for (const post of posts) {
      if (post.status === "pending") pending += 1;
      else if (post.status === "approved") approved += 1;
      else if (post.status === "rejected") rejected += 1;
      else if (post.status === "changes_requested") changes_requested += 1;
    }

    return {
      id: client.id,
      name: client.name,
      contact_email: client.contact_email ?? "",
      phone: client.phone ?? "",
      language_code: client.language_code ?? "it",
      public_token: client.public_token,
      reminder_days: client.reminder_days ?? 3,
      counts: {
        pending,
        approved,
        rejected,
        changes_requested,
      },
    };
  });

  return (
    <DashboardShell>
      <DashboardClient
        initialClients={clients}
        userId={user.id}
        trialBanner={null}
      />
    </DashboardShell>
  );
}
