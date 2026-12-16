import { getRequestConfig } from "next-intl/server";

/**
 * Språket är fast svenska tills vidare. För att lägga till engelska:
 * skapa messages/en.json med samma nycklar och välj språk här (t.ex. från
 * en cookie eller användarens profil).
 */
export const DEFAULT_LOCALE = "sv";

export default getRequestConfig(async () => ({
  locale: DEFAULT_LOCALE,
  timeZone: "Europe/Stockholm",
  messages: (await import(`../../messages/${DEFAULT_LOCALE}.json`)).default,
}));
