"use client";

import * as React from "react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Send, X } from "lucide-react";
import { cn } from "@/lib/utils";

export const ChatInput = React.forwardRef<
  { focus: () => void },
  {
    onSend: (value: string) => void;
    disabled?: boolean;
    className?: string;
    placeholder?: string;
    replyTo?: { id: string; preview: string };
    onCancelReply?: () => void;
  }
>(({ onSend, disabled, className, placeholder, replyTo, onCancelReply }, ref) => {
  const [value, setValue] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);

  // Expose focus function to parent
  React.useImperativeHandle(ref, () => ({
    focus: () => {
      textareaRef.current?.focus();
    },
  }));

  const handleSubmit = async () => {
    const trimmed = value.trim();
    if (!trimmed) return;
    setIsSubmitting(true);
    try {
      onSend(trimmed);
      setValue("");
    } finally {
      setIsSubmitting(false);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  // --- auto-grow textarea ---
  React.useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`; // cap at ~8 lines
  }, [value]);

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {replyTo && (
        <div className="flex items-start justify-between rounded-lg border bg-muted/40 p-3 text-caption-md animate-in slide-in-from-top-2 duration-200">
          <div className="pr-2">
            <div className="text-label-md text-foreground">
              Replying to assistant
            </div>
            <div className="mt-1 line-clamp-2 whitespace-pre-wrap text-caption-md text-muted-foreground">
              {replyTo.preview}
            </div>
            <div className="mt-1 text-caption-md text-muted-foreground/70">
              ref:{replyTo.id}
            </div>
          </div>
          {onCancelReply && (
            <button
              type="button"
              onClick={onCancelReply}
              className="ml-2 rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Input container with button inside */}
      <div className="relative flex items-center">
        <Textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder ?? "Send a message..."}
          className="w-full resize-none rounded-lg pr-12 px-3 py-2 text-body-sm shadow-sm focus-visible:ring-2 focus-visible:ring-primary/20 border-2 transition-all duration-200"
          disabled={disabled || isSubmitting}
          rows={1}
        />
        <Button
          type="button"
          onClick={handleSubmit}
          disabled={disabled || isSubmitting || !value.trim()}
          size="icon"
          className="absolute right-2 bottom-2 h-8 w-8 rounded-full bg-gradient-primary-soft text-white hover:bg-gradient-primary transition-all duration-200 hover:scale-105 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSubmitting ? (
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            <Send className="h-4 w-4" />
          )}
        </Button>
        {value.trim() && (
          <div className="absolute right-12 bottom-2 text-caption-md text-muted-foreground/70">
            {value.length}/2000
          </div>
        )}
      </div>
    </div>
  );
});
