"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

type Language = "en" | "am" | "om" | "ti";

interface PreferencesState {
  language: Language;
  setLanguage: (lang: Language) => void;
  
  // Theme is handled by next-themes, but we can add other preferences here
  // theme: "light" | "dark" | "system";
  // setTheme: (theme: "light" | "dark" | "system") => void;
}

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      language: "en",
      setLanguage: (lang) => set({ language: lang }),
    }),
    {
      name: "akili-preferences-storage",
    }
  )
);

