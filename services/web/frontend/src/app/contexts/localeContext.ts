import { createContext } from "react";
import type { Copy, Locale } from "../i18n/copy";

export interface LocaleContextType {
  locale: Locale;
  copy: Copy;
  setLocale: (locale: Locale) => void;
}

export const LocaleContext = createContext<LocaleContextType | null>(null);
