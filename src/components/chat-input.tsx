"use client";

import * as React from "react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Send, X, Paperclip, Mic, MicOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { uploadAttachment } from "@/lib/chat";
import { useI18n } from "@/lib/i18n/context";

// Speech Recognition types
interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
}

interface SpeechRecognitionEvent {
  resultIndex: number;
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionErrorEvent {
  error: string;
  message: string;
}

interface SpeechRecognitionResultList {
  length: number;
  item(index: number): SpeechRecognitionResult;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionResult {
  length: number;
  item(index: number): SpeechRecognitionAlternative;
  [index: number]: SpeechRecognitionAlternative;
  isFinal: boolean;
}

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

declare global {
  interface Window {
    SpeechRecognition: {
      new (): SpeechRecognition;
    };
    webkitSpeechRecognition: {
      new (): SpeechRecognition;
    };
  }
}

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
  const [isListening, setIsListening] = React.useState(false);
  const [speechError, setSpeechError] = React.useState<string | null>(null);
  const [isFocused, setIsFocused] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const recognitionRef = React.useRef<SpeechRecognition | null>(null);
  const { t, language } = useI18n();

  // Track mount state to prevent hydration mismatch
  React.useEffect(() => {
    setMounted(true);
  }, []);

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

  // Initialize Speech Recognition
  const initializeRecognition = React.useCallback(() => {
    if (typeof window === "undefined") return null;

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      return null;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    
    // Set language based on current language setting
    const langMap: Record<string, string> = {
      "am": "am-ET",
      "om": "om-ET", 
      "ti": "ti-ET",
      "en": "en-US"
    };
    recognition.lang = langMap[language] || "en-US";

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let finalTranscript = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result[0]?.transcript || "";
        
        if (result.isFinal && transcript) {
          finalTranscript += transcript + " ";
        }
      }

      if (finalTranscript) {
        setValue((prev) => {
          const newValue = prev + finalTranscript;
          return newValue.trim();
        });
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      setIsListening(false);
      
      // Handle different error types
      if (event.error === "not-allowed") {
        setSpeechError(t.chat.microphonePermissionDenied);
        setTimeout(() => setSpeechError(null), 5000);
      } else if (event.error === "audio-capture") {
        // Microphone unavailable - show user-friendly message, don't log to console
        setSpeechError(t.chat.microphoneUnavailable);
        setTimeout(() => setSpeechError(null), 5000);
      } else if (event.error === "aborted") {
        // User stopped or aborted - don't show error or log
        return;
      } else if (event.error === "no-speech") {
        // No speech detected - this is normal, don't show error or log
        return;
      } else if (event.error === "network") {
        setSpeechError("Network error. Please check your connection.");
        setTimeout(() => setSpeechError(null), 5000);
      } else {
        // For unexpected errors, log and show message
        console.warn("Speech recognition error:", event.error, event.message);
        setSpeechError(`Speech recognition error: ${event.error}`);
        setTimeout(() => setSpeechError(null), 5000);
      }
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    return recognition;
  }, [language, t]);

  // Cleanup on unmount
  React.useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
          recognitionRef.current.abort();
        } catch (e) {
          // Ignore errors when stopping
        }
      }
    };
  }, []);

  const handleStartVoiceInput = async () => {
    if (typeof window === "undefined") {
      setSpeechError(t.chat.voiceInputNotSupported);
      setTimeout(() => setSpeechError(null), 3000);
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechError(t.chat.voiceInputNotSupported);
      setTimeout(() => setSpeechError(null), 3000);
      return;
    }

    // Stop any existing recognition
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
        recognitionRef.current.abort();
      } catch (e) {
        // Ignore errors
      }
    }

    // Initialize new recognition instance
    const recognition = initializeRecognition();
    if (!recognition) {
      setSpeechError(t.chat.voiceInputNotSupported);
      setTimeout(() => setSpeechError(null), 3000);
      return;
    }

    recognitionRef.current = recognition;

    try {
      // Request microphone permission first
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        try {
          await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch (permError: any) {
          console.error("Microphone permission error:", permError);
          setIsListening(false);
          if (permError.name === "NotAllowedError" || permError.name === "PermissionDeniedError") {
            setSpeechError(t.chat.microphonePermissionDenied);
          } else if (permError.name === "NotFoundError" || permError.name === "DevicesNotFoundError") {
            setSpeechError(t.chat.microphoneUnavailable);
          } else {
            setSpeechError(t.chat.microphoneUnavailable);
          }
          setTimeout(() => setSpeechError(null), 5000);
          return;
        }
      }

      recognition.start();
      setIsListening(true);
      setSpeechError(null);
    } catch (error: any) {
      console.error("Error starting speech recognition:", error);
      setIsListening(false);
      
      if (error?.name === "NotAllowedError" || error?.message?.includes("permission")) {
        setSpeechError(t.chat.microphonePermissionDenied);
      } else if (error?.name === "NotFoundError" || error?.message?.includes("audio-capture")) {
        setSpeechError(t.chat.microphoneUnavailable);
      } else {
        setSpeechError(`Failed to start: ${error?.message || "Unknown error"}`);
      }
      setTimeout(() => setSpeechError(null), 5000);
    }
  };

  const handleStopVoiceInput = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
        recognitionRef.current.abort();
      } catch (error) {
        console.error("Error stopping speech recognition:", error);
      }
    }
    setIsListening(false);
    recognitionRef.current = null;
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
              {t.chat.replyingTo} assistant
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

      {/* Speech recognition error */}
      {speechError && (
        <div className="radius-lg border border-destructive/50 bg-destructive/10 p-2 text-responsive-xs text-destructive">
          {speechError}
        </div>
      )}

      {/* Listening indicator */}
      {isListening && (
        <div className="radius-lg border border-primary/50 bg-primary/10 p-2 text-responsive-xs text-primary flex items-center gap-2">
          <div className="h-2 w-2 bg-primary rounded-full animate-pulse" />
          <span>{t.chat.listening}</span>
        </div>
      )}

      {/* Input container with rounded wrapper */}
      <div className="mx-8">
        <input
          ref={fileInputRef}
          type="file"
          onChange={handleFileSelect}
          className="hidden"
          disabled={disabled || isSubmitting || isUploading}
          accept="*/*"
        />
        
        {/* Rounded container that activates on focus */}
        <div className={cn(
          "relative flex items-center gap-2",
          "radius-2xl",
          "border transition-all duration-200 ease-out",
          "bg-background/95 backdrop-blur-sm",
          "shadow-sm",
          isFocused 
            ? "border-primary/60 ring-2 ring-primary/20 shadow-[0_0_0_3px_rgba(59,130,246,0.1)]"
            : "border-border/60 dark:border-border/40 hover:border-border/80 dark:hover:border-border/60"
        )}>
          {/* 1. Attachment Button - First */}
          <Button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled || isSubmitting || isUploading || isListening}
            size="icon"
            variant="ghost"
            className={cn(
              "relative ml-2 flex-shrink-0",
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
            title={t.chat.attachFile}
            aria-label={t.chat.attachFile}
          >
            <Paperclip className={cn(
              "h-4.5 w-4.5 sm:h-5 sm:w-5",
              "text-muted-foreground",
              "transition-colors duration-200",
              "group-hover:text-primary",
              "group-disabled:text-muted-foreground/50"
            )} />
          </Button>

          {/* 2. Textarea - Second */}
          <div className="relative flex-1">
            <Textarea
              ref={textareaRef}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={onKeyDown}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              placeholder={placeholder ?? t.chat.sendMessagePlaceholder}
              disabled={disabled || isSubmitting || isUploading || isListening}
              className={cn(
                "flex-1 resize-none shadow-none",
                "px-4 py-3 sm:px-4 sm:py-2.5",
                "text-responsive-base",
                "bg-background/50",
                "rounded-lg",
                "!border-0 !border-none",
                "placeholder:text-muted-foreground/60",
                "focus:placeholder:text-muted-foreground/60",
                "focus:!bg-background/50",
                "focus:!border-0 focus:!border-none focus:!ring-0 focus:!ring-offset-0 focus:!outline-none focus:!shadow-none focus:!ring-offset-0",
                "focus-visible:!border-0 focus-visible:!border-none focus-visible:!ring-0 focus-visible:!ring-offset-0 focus-visible:!outline-none focus-visible:!shadow-none focus-visible:!ring-offset-0",
                "hover:!bg-background/50 hover:!border-0 hover:!border-none",
                "disabled:opacity-50 disabled:cursor-not-allowed",
                "mobile-focus keyboard-aware",
                "text-base leading-relaxed",
                "min-h-[48px]",
                // Add padding-right to make room for character counter
                value.trim() && "pr-16 sm:pr-20"
              )}
              rows={1}
              style={{ 
                transition: "height 0.2s ease-out",
                border: "none !important",
                borderWidth: "0 !important",
                outline: "none !important",
                boxShadow: "none !important",
                "--tw-ring-width": "0 !important"
              } as React.CSSProperties}
            />
            {/* Character counter - positioned inside textarea area */}
            {value.trim() && (
              <div className={cn(
                "absolute bottom-2 right-2",
                "text-caption-md text-muted-foreground/60",
                "transition-all duration-200",
                "pointer-events-none",
                "font-medium",
                "z-10",
                value.length > 1800 && "text-warning/90",
                value.length > 1950 && "text-destructive/90"
              )}>
                {value.length}/2000
              </div>
            )}
          </div>

          {/* 3. Voice Input Button - Third */}
          {mounted && typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition) && (
            <Button
              type="button"
              onClick={isListening ? handleStopVoiceInput : handleStartVoiceInput}
              disabled={disabled || isSubmitting || isUploading}
              size="icon"
              variant="ghost"
              className={cn(
                "relative flex-shrink-0",
                "h-9 w-9 sm:h-10 sm:w-10",
                "rounded-full",
                isListening 
                  ? "bg-destructive/90 dark:bg-destructive/80 border-destructive/50"
                  : "bg-background/90 dark:bg-background/80 border-border/50 dark:border-border/30",
                "backdrop-blur-md",
                "border",
                isListening
                  ? "hover:bg-destructive/80 hover:border-destructive/60"
                  : "hover:bg-accent/80 hover:border-primary/40",
                "hover:scale-110 active:scale-95",
                "transition-all duration-200 ease-out",
                "shadow-sm hover:shadow-md",
                "group",
                "mobile-focus",
                "disabled:opacity-40 disabled:cursor-not-allowed",
                "disabled:hover:scale-100"
              )}
              title={isListening ? t.chat.stopVoiceInput : t.chat.startVoiceInput}
              aria-label={isListening ? t.chat.stopVoiceInput : t.chat.startVoiceInput}
            >
              {isListening ? (
                <MicOff className={cn(
                  "h-4.5 w-4.5 sm:h-5 sm:w-5",
                  "text-white",
                  "transition-colors duration-200",
                  "animate-pulse"
                )} />
              ) : (
                <Mic className={cn(
                  "h-4.5 w-4.5 sm:h-5 sm:w-5",
                  "text-muted-foreground",
                  "transition-colors duration-200",
                  "group-hover:text-primary",
                  "group-disabled:text-muted-foreground/50"
                )} />
              )}
            </Button>
          )}

          {/* 4. Send Button - Fourth */}
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={disabled || isSubmitting || isUploading || isListening || (!value.trim() && !selectedFile)}
            size="icon"
            className={cn(
              "relative flex-shrink-0 mr-2",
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
            title={t.chat.sendMessage}
            aria-label={t.chat.sendMessage}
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
      </div>
    </div>
  );
});
