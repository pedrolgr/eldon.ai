import { useEffect, useState, type ReactNode } from "react";
import { copyByLocale, type Locale } from "../i18n/copy";
import { LocaleContext } from "./localeContext";

const STORAGE_KEY = "dashboard-locale";

function readInitialLocale(): Locale {
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored === "pt-BR" || stored === "en") return stored;
  return navigator.language.toLowerCase().startsWith("pt") ? "pt-BR" : "en";
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(readInitialLocale);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, locale);
    document.documentElement.lang = locale;
  }, [locale]);

  return (
    <LocaleContext.Provider value={{ locale, copy: copyByLocale[locale], setLocale }}>
      {children}
    </LocaleContext.Provider>
  );
}
