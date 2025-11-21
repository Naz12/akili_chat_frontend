"use client";

import * as React from "react";
import { useI18n } from "@/lib/i18n/context";
import { languageConfigs, type Language } from "@/lib/i18n/config";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Check, Globe, ChevronDown } from "lucide-react";

export function LanguageSelector() {
  const { language, setLanguage, t } = useI18n();
  const [isOpen, setIsOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  const languages: Language[] = ["en", "am", "om", "ti"];

  const handleLanguageChange = (lang: Language) => {
    if (setLanguage) {
      setLanguage(lang);
    }
    setIsOpen(false);
  };

  // Close dropdown when clicking outside
  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  return (
    <div className="relative w-full" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "w-full flex items-center justify-between",
          "h-auto py-3 px-4",
          "border border-border/60 dark:border-border/40",
          "bg-background hover:bg-accent/50",
          "rounded-lg",
          "transition-all duration-200",
          "focus:outline-none focus:ring-2 focus:ring-primary/20 focus:ring-offset-2",
          "cursor-pointer"
        )}
      >
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <Globe className="h-5 w-5 text-muted-foreground flex-shrink-0" />
          <div className="flex-1 min-w-0 text-left">
            <div className="text-sm font-medium truncate">{t.languages[language]}</div>
            <div className="text-xs text-muted-foreground truncate">{languageConfigs[language].nativeName}</div>
          </div>
        </div>
        <ChevronDown 
          className={cn(
            "h-4 w-4 text-muted-foreground flex-shrink-0 transition-transform",
            isOpen && "transform rotate-180"
          )} 
        />
      </button>

      {isOpen && (
        <div className={cn(
          "absolute top-full left-0 right-0 mt-2 z-50",
          "bg-card border border-border/60 dark:border-border/40",
          "rounded-lg shadow-lg overflow-hidden",
          "max-h-64 overflow-y-auto"
        )}>
          {languages.map((lang) => {
            const config = languageConfigs[lang];
            const isSelected = language === lang;
            return (
              <button
                key={lang}
                type="button"
                onClick={() => handleLanguageChange(lang)}
                className={cn(
                  "w-full flex items-center justify-between px-4 py-3 text-left",
                  "hover:bg-accent/50 transition-colors",
                  "border-b border-border/30 last:border-b-0",
                  isSelected && "bg-accent/30"
                )}
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{t.languages[lang]}</div>
                    <div className="text-xs text-muted-foreground truncate">{config.nativeName}</div>
                  </div>
                </div>
                {isSelected && (
                  <Check className="h-4 w-4 text-primary flex-shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

