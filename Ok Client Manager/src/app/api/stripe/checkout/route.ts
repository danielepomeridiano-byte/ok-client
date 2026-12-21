import { NextResponse } from "next/server";
import Stripe from "stripe";
import { createClient } from "@/lib/supabase/server";

export async function POST() {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    return NextResponse.json(
      { error: "STRIPE_NOT_CONFIGURED" },
      { status: 503 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Non autorizzato" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("email, preferred_language, stripe_customer_id")
    .eq("id", user.id)
    .single();

  const lang = profile?.preferred_language === "en" ? "en" : "it";
  const priceId =
    lang === "en"
      ? process.env.STRIPE_PRICE_ID_USD || process.env.STRIPE_PRICE_ID_EUR
      : process.env.STRIPE_PRICE_ID_EUR || process.env.STRIPE_PRICE_ID_USD;

  if (!priceId) {
    return NextResponse.json(
      { error: "STRIPE_NOT_CONFIGURED" },
      { status: 503 }
    );
  }

  const stripe = new Stripe(secretKey);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: profile?.stripe_customer_id || undefined,
    customer_email: profile?.stripe_customer_id
      ? undefined
      : profile?.email || user.email || undefined,
    line_items: [{ price: priceId, quantity: 1 }],
    subscription_data: {
      trial_period_days: 14,
      metadata: {
        user_id: user.id,
      },
    },
    metadata: {
      user_id: user.id,
    },
    success_url: `${appUrl}/settings?billing=success`,
    cancel_url: `${appUrl}/settings?billing=cancel`,
  });

  return NextResponse.json({ url: session.url });
}
