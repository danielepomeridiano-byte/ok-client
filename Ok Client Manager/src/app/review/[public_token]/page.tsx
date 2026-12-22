import { createClient } from "@/lib/supabase/server";
import { GlassCard } from "@/components/ui/GlassCard";
import {
  PublicReviewClient,
  type PublicPost,
} from "@/components/review/PublicReviewClient";
import itMessages from "../../../../messages/it.json";
import enMessages from "../../../../messages/en.json";

interface ReviewPageProps {
  params: Promise<{ public_token: string }>;
  searchParams: Promise<{ post?: string }>;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function InvalidLinkView() {
  return (
    <div className="min-h-dvh flex items-center justify-center px-4 py-12">
      <GlassCard
        intensity="strong"
        className="w-full max-w-md p-8 text-center space-y-4"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-white/60 bg-white/20 text-white font-bold text-base shadow-[inset_0_1px_1px_rgba(255,255,255,0.75)]">
          OK
        </div>
        <h1 className="text-xl font-bold text-white">
          {itMessages.review.invalidTitle}
        </h1>
        <p className="text-sm text-white/80 leading-relaxed">
          {itMessages.review.invalidSubtitle}
        </p>
      </GlassCard>
    </div>
  );
}

export default async function PublicReviewPage({
  params,
  searchParams,
}: ReviewPageProps) {
  const [{ public_token }, sp] = await Promise.all([params, searchParams]);
  const postParam = typeof sp?.post === "string" ? sp.post.trim() : null;

  if (!UUID_REGEX.test(public_token)) {
    return <InvalidLinkView />;
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_client_review_data", {
    p_public_token: public_token,
    p_post_id: postParam || null,
  });

  if (error || !data || !data.client) {
    return <InvalidLinkView />;
  }

  const clientName = String(data.client.name ?? "");
  const initialLocale = data.client.language_code === "en" ? "en" : "it";
  const posts: PublicPost[] = Array.isArray(data.posts) ? data.posts : [];

  return (
    <PublicReviewClient
      publicToken={public_token}
      clientName={clientName}
      initialLocale={initialLocale}
      initialPosts={posts}
      singlePostMode={Boolean(postParam && posts.length === 1)}
      messagesByLocale={{
        it: itMessages,
        en: enMessages,
      }}
    />
  );
}
