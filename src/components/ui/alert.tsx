"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { X, AlertCircle, CheckCircle, Info, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type AlertType = "error" | "success" | "info" | "warning";

interface AlertProps {
  open: boolean;
  onClose: () => void;
  title: string;
  message?: string;
  type?: AlertType;
  duration?: number; // Auto-close after duration (ms), 0 = no auto-close
}

const typeConfig = {
  error: {
    icon: AlertCircle,
    iconColor: "text-error",
    iconBg: "bg-error-subtle",
    borderColor: "border-error/20",
    bgColor: "bg-error-subtle/50",
  },
  success: {
    icon: CheckCircle,
    iconColor: "text-success",
    iconBg: "bg-success-subtle",
    borderColor: "border-success/20",
    bgColor: "bg-success-subtle/50",
  },
  info: {
    icon: Info,
    iconColor: "text-primary",
    iconBg: "bg-primary-subtle",
    borderColor: "border-primary/20",
    bgColor: "bg-primary-subtle/50",
  },
  warning: {
    icon: AlertTriangle,
    iconColor: "text-warning",
    iconBg: "bg-warning-subtle",
    borderColor: "border-warning/20",
    bgColor: "bg-warning-subtle/50",
  },
};

export function Alert({
  open,
  onClose,
  title,
  message,
  type = "error",
  duration = 5000,
}: AlertProps) {
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    if (open && duration > 0) {
      const timer = setTimeout(() => {
        onClose();
      }, duration);
      return () => clearTimeout(timer);
    }
  }, [open, duration, onClose]);

  if (!open || !mounted) return null;

  const config = typeConfig[type];
  const Icon = config.icon;

  const alertContent = (
    <div className="fixed top-4 right-4 z-[9999] w-full max-w-md">
      <div
        className={cn(
          "bg-background border rounded-lg shadow-lg p-4 flex items-start gap-3",
          config.borderColor
        )}
      >
        {/* Icon */}
        <div className={cn("flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center", config.iconBg)}>
          <Icon className={cn("h-4 w-4", config.iconColor)} />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <h4 className="font-semibold text-sm mb-1">{title}</h4>
          {message && (
            <p className="text-sm text-muted-foreground">{message}</p>
          )}
        </div>

        {/* Close Button */}
        <button
          onClick={onClose}
          className="flex-shrink-0 p-1 hover:bg-accent rounded-md transition-colors"
          aria-label="Close"
        >
          <X className="h-4 w-4 text-muted-foreground" />
        </button>
      </div>
    </div>
  );

  return createPortal(alertContent, document.body);
}

// Hook for easier usage
export function useAlert() {
  const [state, setState] = React.useState<{
    open: boolean;
    title: string;
    message?: string;
    type?: AlertType;
    duration?: number;
  }>({
    open: false,
    title: "",
  });

  const showAlert = React.useCallback((options: {
    title: string;
    message?: string;
    type?: AlertType;
    duration?: number;
  }) => {
    setState({ ...options, open: true });
  }, []);

  const hideAlert = React.useCallback(() => {
    setState((prev) => ({ ...prev, open: false }));
  }, []);

  const AlertComponent = React.useMemo(() => (
    <Alert
      open={state.open}
      onClose={hideAlert}
      title={state.title}
      message={state.message}
      type={state.type}
      duration={state.duration}
    />
  ), [state, hideAlert]);

  return { showAlert, hideAlert, Alert: AlertComponent };
}

