"use client";

import * as React from "react";

interface Suggestion {
  type: string;
  icon: string;
  text: string;
  action: string;
}

interface SuggestionPillsProps {
  suggestions: Suggestion[];
  onSuggestionClick?: (suggestion: Suggestion) => void;
}

export function SuggestionPills({ suggestions, onSuggestionClick }: SuggestionPillsProps) {
  if (!suggestions || suggestions.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2 mt-3 animate-fade-in">
      {suggestions.map((suggestion, index) => (
        <button
          key={index}
          onClick={() => onSuggestionClick?.(suggestion)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm radius-full border border-border/50 bg-card/50 hover:bg-card hover:border-primary/30 transition-all interactive-scale elevation-xs touch-target"
        >
          <span className="text-base">{suggestion.icon}</span>
          <span className="text-body-sm font-medium">{suggestion.text}</span>
        </button>
      ))}
    </div>
  );
}
