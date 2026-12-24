import "./TopBar.css";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { useLocale } from "../../hooks/useLocale";
import type { Locale } from "../../i18n/copy";
import { EldonMark } from "../EldonMark/EldonMark";

const locales: { value: Locale; short: string; name: string }[] = [
  { value: "pt-BR", short: "PT", name: "Português (BR)" },
  { value: "en", short: "EN", name: "English" },
];

export function TopBar({ children }: { children?: ReactNode }) {
  const { locale, copy, setLocale } = useLocale();

  return (
    <header className="topbar">
      <nav className="page topbar-inner" aria-label={copy.common.mainNav}>
        <Link to="/" className="topbar-brand" aria-label={copy.common.brandHome}>
          <EldonMark size={40} />
          <span>Eldon</span>
        </Link>
        <div className="topbar-actions">
          <div className="locale-switch" role="group" aria-label={copy.common.language}>
            {locales.map(({ value, short, name }) => (
              <button
                key={value}
                type="button"
                lang={value}
                title={name}
                aria-label={name}
                aria-pressed={locale === value}
                onClick={() => setLocale(value)}
              >
                {short}
              </button>
            ))}
          </div>
          {children}
        </div>
      </nav>
    </header>
  );
}
