"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { X, Mail, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { shareChatSession, type ShareSessionRequest } from "@/lib/chat";
import { cn } from "@/lib/utils";

interface ShareSessionModalProps {
  open: boolean;
  onClose: () => void;
  sessionId: string;
  sessionTitle?: string;
  onSuccess?: () => void;
}

export function ShareSessionModal({
  open,
  onClose,
  sessionId,
  sessionTitle,
  onSuccess,
}: ShareSessionModalProps) {
  const [shareMethod, setShareMethod] = React.useState<"email" | "user_id">("email");
  const [email, setEmail] = React.useState("");
  const [userId, setUserId] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [isSharing, setIsSharing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) {
      // Reset form when modal closes
      setShareMethod("email");
      setEmail("");
      setUserId("");
      setMessage("");
      setError(null);
    }
  }, [open]);

  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const handleShare = async () => {
    setError(null);

    // Validate based on selected method
    if (shareMethod === "email") {
      if (!email.trim()) {
        setError("Please enter an email address");
        return;
      }
      if (!validateEmail(email.trim())) {
        setError("Please enter a valid email address");
        return;
      }
    } else {
      if (!userId.trim()) {
        setError("Please enter a user ID");
        return;
      }
      const userIdNum = parseInt(userId.trim(), 10);
      if (isNaN(userIdNum) || userIdNum <= 0) {
        setError("Please enter a valid user ID");
        return;
      }
    }

    setIsSharing(true);

    try {
      // Build payload with proper validation
      const payload: ShareSessionRequest = {};
      
      if (shareMethod === "email") {
        const trimmedEmail = email.trim();
        if (trimmedEmail) {
          payload.email = trimmedEmail;
        }
      } else {
        const parsedUserId = parseInt(userId.trim(), 10);
        if (!isNaN(parsedUserId) && parsedUserId > 0) {
          payload.user_id = parsedUserId;
        }
      }

      // Add optional message
      const trimmedMessage = message.trim();
      if (trimmedMessage) {
        payload.message = trimmedMessage;
      }

      // Ensure at least one identifier is present
      if (!payload.email && !payload.user_id) {
        setError("Please provide either an email address or user ID");
        setIsSharing(false);
        return;
      }

      await shareChatSession(sessionId, payload);
      onSuccess?.();
      onClose();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to share session";
      // Show more detailed error message for validation errors
      if (errorMessage.includes("422") || errorMessage.includes("validation") || errorMessage.includes("required")) {
        setError(errorMessage);
      } else {
        setError(errorMessage || "Failed to share session. Please check your input and try again.");
      }
    } finally {
      setIsSharing(false);
    }
  };

  const isFormValid = shareMethod === "email" 
    ? email.trim() && validateEmail(email.trim())
    : userId.trim() && !isNaN(parseInt(userId.trim(), 10)) && parseInt(userId.trim(), 10) > 0;

  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  if (!open || !mounted) return null;

  const modalContent = (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      {/* Overlay - clickable to close */}
      <div 
        className="fixed inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div 
        className="relative z-[10000] w-full max-w-md bg-background border border-border rounded-lg shadow-2xl max-h-[90vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border">
          <h2 className="text-lg font-semibold">Share Chat Session</h2>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-accent rounded-md transition-colors"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {sessionTitle && (
            <div className="p-3 bg-muted/50 rounded-lg">
              <p className="text-sm text-muted-foreground mb-1">Session</p>
              <p className="font-medium">{sessionTitle}</p>
            </div>
          )}

          {/* Share Method Selection */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Share with</label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setShareMethod("email");
                  setError(null);
                }}
                className={cn(
                  "flex-1 px-4 py-2 rounded-lg border transition-colors",
                  shareMethod === "email"
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background border-border hover:bg-accent"
                )}
                disabled={isSharing}
              >
                <div className="flex items-center justify-center gap-2">
                  <Mail className="h-4 w-4" />
                  <span className="text-sm font-medium">Email</span>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShareMethod("user_id");
                  setError(null);
                }}
                className={cn(
                  "flex-1 px-4 py-2 rounded-lg border transition-colors",
                  shareMethod === "user_id"
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background border-border hover:bg-accent"
                )}
                disabled={isSharing}
              >
                <div className="flex items-center justify-center gap-2">
                  <User className="h-4 w-4" />
                  <span className="text-sm font-medium">User ID</span>
                </div>
              </button>
            </div>
          </div>

          {/* Email Input */}
          {shareMethod === "email" && (
            <div className="space-y-2">
              <label htmlFor="email" className="text-sm font-medium">
                Email Address <span className="text-destructive">*</span>
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder="user@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError(null);
                  }}
                  className="pl-9"
                  disabled={isSharing}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Enter the email address of the user you want to share with
              </p>
            </div>
          )}

          {/* User ID Input */}
          {shareMethod === "user_id" && (
            <div className="space-y-2">
              <label htmlFor="user-id" className="text-sm font-medium">
                User ID <span className="text-destructive">*</span>
              </label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="user-id"
                  type="number"
                  placeholder="Enter user ID"
                  value={userId}
                  onChange={(e) => {
                    setUserId(e.target.value);
                    setError(null);
                  }}
                  className="pl-9"
                  disabled={isSharing}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Enter the ID of the user you want to share with
              </p>
            </div>
          )}

          {/* Optional Message */}
          <div className="space-y-2">
            <label htmlFor="message" className="text-sm font-medium">
              Message (Optional)
            </label>
            <Textarea
              id="message"
              placeholder="Add a personal message..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="min-h-[100px] resize-none"
              disabled={isSharing}
              maxLength={500}
            />
            <p className="text-xs text-muted-foreground">
              {message.length}/500 characters
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
              <p className="text-sm text-destructive">{error}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 p-4 border-t border-border">
          <Button variant="ghost" onClick={onClose} disabled={isSharing}>
            Cancel
          </Button>
          <Button onClick={handleShare} disabled={isSharing || !isFormValid}>
            {isSharing ? "Sharing..." : "Share"}
          </Button>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}

