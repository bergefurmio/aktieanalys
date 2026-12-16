import type messages from "../messages/sv.json";

declare module "next-intl" {
  interface AppConfig {
    Locale: "sv";
    Messages: typeof messages;
  }
}
