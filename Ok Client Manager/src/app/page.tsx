import { LandingClient } from "@/components/landing/LandingClient";
import itMessages from "../../messages/it.json";
import enMessages from "../../messages/en.json";

export default function HomePage() {
  return (
    <LandingClient
      messagesByLocale={{
        it: itMessages,
        en: enMessages,
      }}
    />
  );
}
