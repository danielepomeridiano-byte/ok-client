import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSessionCookieName, userFromSession } from "@/lib/accountSecurity";
import { ManagerOnboardingGate } from "@/components/onboarding/ManagerOnboardingGate";

export const dynamic = "force-dynamic";

interface HomePageProps {
  searchParams: Promise<{ tour?: string; onboarding?: string }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const forceTour = params?.tour === "1" || params?.onboarding === "1";

  const cookieStore = await cookies();
  const token = cookieStore.get(getSessionCookieName("manager"))?.value;
  let isAuthenticated = false;
  if (token) {
    const user = await userFromSession(token);
    if (user) {
      if (!forceTour) {
        redirect("/dashboard");
      }
      isAuthenticated = true;
    }
  }

  return (
    <ManagerOnboardingGate
      isAuthenticated={isAuthenticated}
      forceTour={forceTour}
    />
  );
}
