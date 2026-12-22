"use client";

import { useState } from "react";
import Link from "next/link";
import { NextIntlClientProvider } from "next-intl";
import {
  Calendar,
  Check,
  CheckCircle2,
  MessageSquareWarning,
  Sparkles,
} from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassButton } from "@/components/ui/GlassButton";
import { StatusBadge, type PostStatus } from "@/components/ui/StatusBadge";

interface LandingMessages {
  brand: { name: string };
  status: Record<PostStatus, string>;
  landing: {
    nav: { login: string; trial: string };
    hero: {
      badge: string;
      title: string;
      subtitle: string;
      ctaPrimary: string;
      ctaSecondary: string;
      mockupClient: string;
      mockupCaption: string;
      mockupDate: string;
      mockupApprove: string;
      mockupChanges: string;
      mockupApprovedNote: string;
    };
    how: {
      title: string;
      subtitle: string;
      step1Title: string;
      step1Desc: string;
      step2Title: string;
      step2Desc: string;
      step3Title: string;
      step3Desc: string;
    };
    pricing: {
      title: string;
      subtitle: string;
      planName: string;
      price: string;
      period: string;
      trialBadge: string;
      features: string[];
      cta: string;
      competitorNote: string;
    };
    faq: {
      title: string;
      items: { q: string; a: string }[];
    };
    footer: {
      tagline: string;
      login: string;
      signup: string;
    };
  };
}

interface LandingClientProps {
  messagesByLocale: {
    it: LandingMessages;
    en: LandingMessages;
  };
}

export function LandingClient({ messagesByLocale }: LandingClientProps) {
  const [locale, setLocale] = useState<"it" | "en">("it");
  const [mockupStatus, setMockupStatus] = useState<PostStatus>("pending");

  const m = messagesByLocale[locale];

  return (
    <NextIntlClientProvider locale={locale} messages={m}>
      <div className="min-h-screen flex flex-col">
        {/* Navbar */}
        <header className="sticky top-0 z-30 px-3 pt-3 md:px-6 md:pt-4">
          <nav className="mx-auto max-w-6xl rounded-2xl border border-white/70 bg-white/65 px-3 py-2.5 md:px-5 md:py-3 backdrop-blur-xl shadow-[0_10px_30px_-10px_rgba(15,23,42,0.1)] flex items-center justify-between gap-2 md:gap-3">
            <Link href="/" className="flex items-center gap-2.5">
              <img
                src="/ok-icon.png"
                alt={m.brand.name}
                className="h-9 w-9 rounded-xl object-cover shadow-sm ring-1 ring-slate-900/10"
              />
              <span className="text-lg font-semibold tracking-tight text-slate-900">
                {m.brand.name}
              </span>
            </Link>

            <div className="flex items-center gap-2 sm:gap-3">
              {/* Selettore IT / EN */}
              <div className="inline-flex rounded-full border border-white/80 bg-white/70 p-0.5 backdrop-blur-xl">
                {(["it", "en"] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLocale(lang)}
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold uppercase transition-all cursor-pointer ${
                      locale === lang
                        ? "bg-slate-900 text-white shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>

              <Link href="/login">
                <GlassButton variant="secondary" size="sm">
                  {m.landing.nav.login}
                </GlassButton>
              </Link>
              <Link href="/signup" className="hidden sm:inline-block">
                <GlassButton variant="primary" size="sm">
                  {m.landing.nav.trial}
                </GlassButton>
              </Link>
            </div>
          </nav>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-8 md:px-6 md:py-12 space-y-12 md:space-y-20">
          {/* Hero Section */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/75 bg-white/65 px-4 py-1.5 text-xs font-medium text-slate-700 backdrop-blur-xl shadow-sm">
                <Sparkles className="h-3.5 w-3.5 text-sky-600" />
                <span>{m.landing.hero.badge}</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-tight">
                {m.landing.hero.title}
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                {m.landing.hero.subtitle}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link href="/signup">
                  <GlassButton variant="primary" size="lg">
                    {m.landing.hero.ctaPrimary}
                  </GlassButton>
                </Link>
                <a href="#how-it-works">
                  <GlassButton variant="secondary" size="lg">
                    {m.landing.hero.ctaSecondary}
                  </GlassButton>
                </a>
              </div>
            </div>

            {/* Mockup interattivo Liquid Glass */}
            <div className="lg:col-span-5">
              <GlassCard intensity="strong" className="p-4 md:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    {m.landing.hero.mockupClient}
                  </span>
                  <StatusBadge status={mockupStatus} />
                </div>

                <div className="rounded-2xl border border-white/70 bg-white/60 p-4 space-y-3">
                  <p className="text-sm text-slate-800 leading-relaxed">
                    {m.landing.hero.mockupCaption}
                  </p>
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>{m.landing.hero.mockupDate}</span>
                  </div>
                </div>

                {mockupStatus === "approved" ? (
                  <p className="text-xs font-medium text-emerald-800 text-center">
                    {m.landing.hero.mockupApprovedNote}
                  </p>
                ) : null}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 pt-1">
                  <GlassButton
                    variant="success"
                    size="md"
                    className="w-full"
                    onClick={() => setMockupStatus("approved")}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{m.landing.hero.mockupApprove}</span>
                  </GlassButton>
                  <GlassButton
                    variant="danger"
                    size="md"
                    className="w-full"
                    onClick={() => setMockupStatus("changes_requested")}
                  >
                    <MessageSquareWarning className="h-4 w-4" />
                    <span>{m.landing.hero.mockupChanges}</span>
                  </GlassButton>
                </div>
              </GlassCard>
            </div>
          </section>

          {/* Come funziona (3 passaggi) */}
          <section id="how-it-works" className="space-y-8 scroll-mt-24">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
                {m.landing.how.title}
              </h2>
              <p className="text-sm sm:text-base text-slate-600">
                {m.landing.how.subtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[
                {
                  title: m.landing.how.step1Title,
                  desc: m.landing.how.step1Desc,
                },
                {
                  title: m.landing.how.step2Title,
                  desc: m.landing.how.step2Desc,
                },
                {
                  title: m.landing.how.step3Title,
                  desc: m.landing.how.step3Desc,
                },
              ].map((step) => (
                <GlassCard key={step.title} intensity="medium" className="p-6 space-y-2">
                  <h3 className="text-base font-semibold text-slate-900">
                    {step.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {step.desc}
                  </p>
                </GlassCard>
              ))}
            </div>
          </section>

          {/* Prezzi & Vantaggi */}
          <section id="pricing" className="space-y-8">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
                {m.landing.pricing.title}
              </h2>
              <p className="text-sm sm:text-base text-slate-600">
                {m.landing.pricing.subtitle}
              </p>
            </div>

            <GlassCard
              intensity="strong"
              className="mx-auto max-w-xl p-6 sm:p-8 space-y-6"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="text-xl font-bold text-slate-900">
                    {m.landing.pricing.planName}
                  </h3>
                  <p className="text-xs font-medium text-sky-800 mt-1">
                    {m.landing.pricing.trialBadge}
                  </p>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl sm:text-4xl font-bold text-slate-900">
                    {m.landing.pricing.price}
                  </span>
                  <span className="text-sm text-slate-600">
                    {m.landing.pricing.period}
                  </span>
                </div>
              </div>

              <ul className="space-y-2.5">
                {m.landing.pricing.features.map((feat) => (
                  <li
                    key={feat}
                    className="flex items-center gap-2.5 text-sm text-slate-800"
                  >
                    <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>

              <p className="rounded-2xl border border-white/70 bg-white/55 px-4 py-3 text-xs text-slate-700">
                {m.landing.pricing.competitorNote}
              </p>

              <Link href="/signup" className="block">
                <GlassButton variant="primary" size="lg" className="w-full">
                  {m.landing.pricing.cta}
                </GlassButton>
              </Link>
            </GlassCard>
          </section>

          {/* FAQ */}
          <section className="space-y-8">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 text-center">
              {m.landing.faq.title}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {m.landing.faq.items.map((item) => (
                <GlassCard key={item.q} intensity="soft" className="p-6 space-y-2">
                  <h3 className="text-base font-semibold text-slate-900">
                    {item.q}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {item.a}
                  </p>
                </GlassCard>
              ))}
            </div>
          </section>
        </main>

        <footer className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 border-t border-white/60 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-900">
              {m.brand.name}
            </span>
            <span>• {m.landing.footer.tagline}</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/login" className="hover:text-slate-900">
              {m.landing.footer.login}
            </Link>
            <Link href="/signup" className="hover:text-slate-900 font-medium">
              {m.landing.footer.signup}
            </Link>
          </div>
        </footer>
      </div>
    </NextIntlClientProvider>
  );
}
