"use client";

import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";

const STORAGE_KEY = "tema";

/**
 * Körs synkront innan första målningen så att rätt tema syns direkt.
 * Val sparas i localStorage; annars följs systemets inställning.
 */
const SCRIPT = `(function(){try{var t=localStorage.getItem("${STORAGE_KEY}");var d=t?t==="mork":matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.classList.toggle("dark",d)}catch(e){}})()`;

export function ThemeScript() {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: SCRIPT }}
    />
  );
}

function subscribe(cb: () => void) {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => obs.disconnect();
}

export function ThemeToggle() {
  const t = useTranslations("theme");
  const isDark = useSyncExternalStore(
    subscribe,
    () => document.documentElement.classList.contains("dark"),
    () => false,
  );
  return (
    <button
      type="button"
      onClick={() => {
        const next = !isDark;
        document.documentElement.classList.toggle("dark", next);
        try {
          localStorage.setItem(STORAGE_KEY, next ? "mork" : "ljus");
        } catch {}
      }}
      className="rounded border border-border px-2 py-1 text-xs text-muted hover:text-text"
      aria-label={t("toggle")}
      title={isDark ? t("light") : t("dark")}
    >
      {isDark ? "☀" : "☾"}
    </button>
  );
}
