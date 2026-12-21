import { getRequestConfig } from "next-intl/server";

export const defaultLocale = "it" as const;
export const supportedLocales = ["it"] as const;
export type SupportedLocale = (typeof supportedLocales)[number];

export default getRequestConfig(async () => {
  const locale: SupportedLocale = defaultLocale;

  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
