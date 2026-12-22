export type ContactRole = "manager" | "client";

export interface ContactAccountLike {
  role?: ContactRole;
  name?: string;
  username?: string;
  phone?: string;
  avatarUrl?: string;
  lastSeenAt?: string;
}

export interface ResolvedChatContactIdentity {
  phone: string;
  isSavedContact: boolean;
  savedAlias?: string;
  savedClientName?: string;
  profileUsername?: string;
  role?: ContactRole;
  roleLabel: string;
  displayName: string;
  usernameLabel: string | null;
  detailsUsernameLabel: string;
  inlineAuthorLabel: string;
  avatarSeed: string;
  avatarFallback: string;
}

export function resolveChatContactIdentity(params: {
  phone: string;
  aliasName?: string | null;
  savedClientName?: string | null;
  account?: ContactAccountLike | null;
  fallbackRole?: ContactRole;
}): ResolvedChatContactIdentity {
  const phone = params.phone.trim();
  const savedAlias = params.aliasName?.trim() || undefined;
  const savedClientName = params.savedClientName?.trim() || undefined;
  const savedName = savedAlias || savedClientName;
  const isSavedContact = Boolean(savedName);

  const rawUsername = params.account?.username?.trim().replace(/^@+/, "") || "";
  const profileUsername = rawUsername || undefined;
  const role: ContactRole | undefined =
    params.account?.role === "manager" || params.account?.role === "client"
      ? params.account.role
      : params.fallbackRole === "manager" || params.fallbackRole === "client"
        ? params.fallbackRole
        : undefined;

  const roleLabel =
    role === "manager"
      ? "Manager"
      : role === "client"
        ? "Cliente"
        : "Non registrato";

  const usernameLabel = profileUsername ? `@${profileUsername}` : null;
  const detailsUsernameLabel = usernameLabel ?? "Non disponibile";
  const avatarFallback = role === "manager" ? "M" : "C";

  if (isSavedContact && savedName) {
    return {
      phone,
      isSavedContact: true,
      savedAlias,
      savedClientName,
      profileUsername,
      role,
      roleLabel,
      displayName: savedName,
      usernameLabel,
      detailsUsernameLabel,
      inlineAuthorLabel: savedName,
      avatarSeed: savedName,
      avatarFallback,
    };
  }

  return {
    phone,
    isSavedContact: false,
    profileUsername,
    role,
    roleLabel,
    displayName: phone,
    usernameLabel,
    detailsUsernameLabel,
    inlineAuthorLabel: usernameLabel ? `${phone} (${usernameLabel})` : phone,
    avatarSeed: profileUsername ?? "",
    avatarFallback,
  };
}
