"use client";

import * as React from "react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Send, X, Paperclip } from "lucide-react";
import { cn } from "@/lib/utils";
import { uploadAttachment } from "@/lib/chat";

export const ChatInput = React.forwardRef<
  { focus: () => void },
  {
    onSend: (value: string, attachmentUrl?: string) => void;
    disabled?: boolean;
    className?: string;
    placeholder?: string;
    replyTo?: { id: string; preview: string };
    onCancelReply?: () => void;
  }
>(({ onSend, disabled, className, placeholder, replyTo, onCancelReply }, ref) => {
  const [value, setValue] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [isUploading, setIsUploading] = React.useState(false);
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // Expose focus function to parent
  React.useImperativeHandle(ref, () => ({
    focus: () => {
      textareaRef.current?.focus();
    },
  }));

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setUploadError(null);
    }
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setUploadError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async () => {
    const trimmed = value.trim();
    if (!trimmed && !selectedFile) return;
    
    setIsSubmitting(true);
    setIsUploading(true);
    setUploadError(null);

    try {
      let attachmentUrl: string | undefined;

      // Upload file if one is selected
      if (selectedFile) {
        try {
          const uploadResult = await uploadAttachment(selectedFile);
          attachmentUrl = uploadResult.url;
        } catch (err) {
          const errorMessage = err instanceof Error ? err.message : "Failed to upload file";
          setUploadError(errorMessage);
          setIsSubmitting(false);
          setIsUploading(false);
          return;
        }
      }

      // Send message with or without attachment
      onSend(trimmed || selectedFile?.name || "", attachmentUrl);
      setValue("");
      handleRemoveFile();
    } finally {
      setIsSubmitting(false);
      setIsUploading(false);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  // --- auto-grow textarea with smooth transitions ---
  React.useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    
    // Reset height to auto to get accurate scrollHeight
    el.style.height = "auto";
    
    // Calculate new height with min/max constraints
    const minHeight = 48; // ~3 lines on mobile, 2 lines on desktop
    const maxHeight = 160; // ~8 lines
    const newHeight = Math.max(minHeight, Math.min(el.scrollHeight, maxHeight));
    
    // Apply with smooth transition
    el.style.height = `${newHeight}px`;
    
    // Show scrollbar if content exceeds max height
    el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [value]);

  return (
    <div className={cn(
      "flex flex-col gap-2.5 sm:gap-3",
      className
    )}>
      {replyTo && (
        <div className="flex items-start justify-between radius-lg border bg-muted/40 p-2 sm:p-3 text-responsive-xs elevation-sm animate-slide-in">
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

      {/* File preview */}
      {selectedFile && (
        <div className="flex items-center justify-between radius-lg border bg-muted/40 p-2 sm:p-3 text-responsive-xs elevation-sm animate-slide-in">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Paperclip className="h-4 w-4 text-muted-foreground flex-shrink-0" />
            <div className="min-w-0">
              <div className="truncate text-label-md text-foreground">{selectedFile.name}</div>
              <div className="text-caption-md text-muted-foreground">
                {(selectedFile.size / 1024).toFixed(1)} KB
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRemoveFile}
            disabled={isSubmitting || isUploading}
            className="ml-2 rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors disabled:opacity-50"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Upload error message */}
      {uploadError && (
        <div className="radius-lg border border-destructive/50 bg-destructive/10 p-2 text-responsive-xs text-destructive">
          {uploadError}
        </div>
      )}

      {/* Input container with buttons inside */}
      <div className="relative flex items-end mx-8">
        <input
          ref={fileInputRef}
          type="file"
          onChange={handleFileSelect}
          className="hidden"
          disabled={disabled || isSubmitting || isUploading}
          accept="*/*"
        />
        <Textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder ?? "Send a message..."}
          className={cn(
            "w-full resize-none radius-2xl pr-32 sm:pr-36",
            "px-4 py-3 sm:px-4 sm:py-2.5",
            "text-responsive-base",
            "border border-border/60 dark:border-border/40",
            "bg-background/95 backdrop-blur-sm",
            "placeholder:text-muted-foreground/60 placeholder:transition-opacity",
            "focus:placeholder:text-muted-foreground/40",
            "transition-all duration-200 ease-out",
            "focus:border-primary/60 focus:ring-2 focus:ring-primary/20 focus:ring-offset-0",
            "focus:shadow-[0_0_0_3px_rgba(59,130,246,0.1)]",
            "hover:border-border/80 dark:hover:border-border/60",
            "disabled:opacity-50 disabled:cursor-not-allowed",
            "mobile-focus keyboard-aware",
            "text-base leading-relaxed",
            "shadow-sm",
            "min-h-[48px]"
          )}
          disabled={disabled || isSubmitting || isUploading}
          rows={1}
          style={{ 
            transition: "height 0.2s ease-out, border-color 0.2s ease-out, box-shadow 0.2s ease-out"
          }}
        />
        <div className="absolute right-2.5 top-1/2 -translate-y-1/2 sm:right-3 flex items-center gap-2">
          {/* Attachment Button */}
          <Button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled || isSubmitting || isUploading}
            size="icon"
            variant="ghost"
            className={cn(
              "relative",
              "h-9 w-9 sm:h-10 sm:w-10",
              "rounded-full",
              "bg-background/90 dark:bg-background/80",
              "backdrop-blur-md",
              "border border-border/50 dark:border-border/30",
              "hover:bg-accent/80 hover:border-primary/40",
              "hover:scale-110 active:scale-95",
              "transition-all duration-200 ease-out",
              "shadow-sm hover:shadow-md",
              "group",
              "mobile-focus",
              "disabled:opacity-40 disabled:cursor-not-allowed",
              "disabled:hover:scale-100 disabled:hover:bg-background/90",
              "disabled:hover:border-border/50"
            )}
            title="Attach file"
            aria-label="Attach file"
          >
            <Paperclip className={cn(
              "h-4.5 w-4.5 sm:h-5 sm:w-5",
              "text-muted-foreground",
              "transition-colors duration-200",
              "group-hover:text-primary",
              "group-disabled:text-muted-foreground/50"
            )} />
          </Button>
          
          {/* Send Button */}
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={disabled || isSubmitting || isUploading || (!value.trim() && !selectedFile)}
            size="icon"
            className={cn(
              "relative",
              "h-9 w-9 sm:h-10 sm:w-10",
              "rounded-full",
              "bg-gradient-to-br from-primary-500 to-primary-600",
              "dark:from-primary-400 dark:to-primary-600",
              "text-white",
              "border-0",
              "hover:from-primary-600 hover:to-primary-700",
              "dark:hover:from-primary-500 dark:hover:to-primary-700",
              "hover:scale-110 active:scale-95",
              "transition-all duration-200 ease-out",
              "shadow-lg hover:shadow-xl",
              "hover:shadow-primary/25",
              "group",
              "mobile-focus",
              "disabled:opacity-40 disabled:cursor-not-allowed",
              "disabled:hover:scale-100",
              "disabled:shadow-md",
              "disabled:from-primary-400 disabled:to-primary-500",
              // Enhanced state when message is ready to send - light blue border
              (value.trim() || selectedFile) && !isSubmitting && !isUploading && !disabled && [
                "ring-2 ring-blue-300 dark:ring-blue-400",
                "hover:ring-blue-400 dark:hover:ring-blue-500",
                "focus:ring-blue-400 dark:focus:ring-blue-500",
                "focus:outline-none focus-visible:outline-none",
                "focus-visible:ring-2 focus-visible:ring-blue-400 dark:focus-visible:ring-blue-500"
              ]
            )}
            title="Send message"
            aria-label="Send message"
          >
            {isSubmitting || isUploading ? (
              <div className="h-4.5 w-4.5 sm:h-5 sm:w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            ) : (
              <Send className={cn(
                "h-4.5 w-4.5 sm:h-5 sm:w-5",
                "transition-transform duration-200",
                "group-hover:translate-x-0.5 group-hover:-translate-y-0.5",
                "group-active:translate-x-0 group-active:translate-y-0"
              )} />
            )}
          </Button>
        </div>
        {value.trim() && (
          <div className={cn(
            "absolute right-36 sm:right-40 top-1/2 -translate-y-1/2",
            "text-caption-md text-muted-foreground/60",
            "transition-all duration-200",
            "pointer-events-none",
            "font-medium",
            value.length > 1800 && "text-warning/90",
            value.length > 1950 && "text-destructive/90"
          )}>
            {value.length}/2000
          </div>
        )}
      </div>
    </div>
  );
});
