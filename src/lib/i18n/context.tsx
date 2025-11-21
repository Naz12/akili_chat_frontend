"use client";

import * as React from "react";
import { Language, Translations, translations } from "./translations";
import { getDirection, type TextDirection } from "./config";

interface I18nContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: Translations;
  direction: TextDirection;
  isRTL: boolean;
}

const I18nContext = React.createContext<I18nContextValue | undefined>(undefined);

const LANGUAGE_STORAGE_KEY = "akili_language";

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = React.useState<Language>(() => {
    if (typeof window === "undefined") return "en";
    const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (stored && (stored === "en" || stored === "am" || stored === "om" || stored === "ti")) {
      return stored as Language;
    }
    return "en";
  });

  const direction = getDirection(language);
  const isRTL = direction === "rtl";

  const setLanguage = React.useCallback((lang: Language) => {
    setLanguageState(lang);
    if (typeof window !== "undefined") {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
      // Update HTML direction attribute
      document.documentElement.setAttribute("dir", getDirection(lang));
      document.documentElement.setAttribute("lang", lang);
    }
  }, []);

  // Apply direction on mount and language change
  React.useEffect(() => {
    if (typeof window !== "undefined") {
      document.documentElement.setAttribute("dir", direction);
      document.documentElement.setAttribute("lang", language);
    }
  }, [direction, language]);

  const value: I18nContextValue = {
    language,
    setLanguage,
    t: translations[language],
    direction,
    isRTL,
  };

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = React.useContext(I18nContext);
  if (!context) {
    throw new Error("useI18n must be used within I18nProvider");
  }
  return context;
}

