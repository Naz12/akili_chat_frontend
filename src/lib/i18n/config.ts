import { Language } from "./translations";

export type TextDirection = "ltr" | "rtl";

export interface LanguageConfig {
  code: Language;
  name: string;
  nativeName: string;
  direction: TextDirection;
}

export const languageConfigs: Record<Language, LanguageConfig> = {
  en: {
    code: "en",
    name: "English",
    nativeName: "English",
    direction: "ltr",
  },
  am: {
    code: "am",
    name: "Amharic",
    nativeName: "አማርኛ",
    direction: "ltr",
  },
  om: {
    code: "om",
    name: "Afaan Oromo",
    nativeName: "Afaan Oromoo",
    direction: "ltr",
  },
  ti: {
    code: "ti",
    name: "Tigrigna",
    nativeName: "ትግርኛ",
    direction: "ltr",
  },
};

// Helper function to get direction for a language
export function getDirection(language: Language): TextDirection {
  return languageConfigs[language].direction;
}

// Helper function to check if language is RTL
export function isRTL(language: Language): boolean {
  return getDirection(language) === "rtl";
}

