"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { X, AlertTriangle, Trash2, Info, CheckCircle, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type AlertDialogType = "danger" | "warning" | "info" | "success";

interface AlertDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm?: () => void | Promise<void>;
  title: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  type?: AlertDialogType;
  showCancel?: boolean;
}

const typeConfig = {
  danger: {
    icon: Trash2,
    confirmVariant: "destructive" as const,
    iconColor: "text-error",
    iconBg: "bg-error-subtle",
  },
  warning: {
    icon: AlertTriangle,
    confirmVariant: "default" as const,
    iconColor: "text-warning",
    iconBg: "bg-warning-subtle",
  },
  info: {
    icon: Info,
    confirmVariant: "default" as const,
    iconColor: "text-primary",
    iconBg: "bg-primary-subtle",
  },
  success: {
    icon: CheckCircle,
    confirmVariant: "default" as const,
    iconColor: "text-success",
    iconBg: "bg-success-subtle",
  },
};

export function AlertDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmText = "Confirm",
  cancelText = "Cancel",
  type = "danger",
  showCancel = true,
}: AlertDialogProps) {
  const [mounted, setMounted] = React.useState(false);
  const [isProcessing, setIsProcessing] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const handleConfirm = async () => {
    if (onConfirm) {
      setIsProcessing(true);
      try {
        await onConfirm();
        onClose();
      } catch (error) {
        console.error("Error in confirmation:", error);
      } finally {
        setIsProcessing(false);
      }
    } else {
      onClose();
    }
  };

  const handleCancel = () => {
    if (!isProcessing) {
      onClose();
    }
  };

  if (!open || !mounted) return null;

  const config = typeConfig[type];
  const Icon = config.icon;

  const modalContent = (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm"
        onClick={handleCancel}
      />

      {/* Dialog */}
      <div
        className="relative z-[10000] w-full max-w-md bg-background border border-border rounded-lg shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Content */}
        <div className="p-6">
          <div className="flex items-start gap-4">
            {/* Icon */}
            <div className={cn("flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center", config.iconBg)}>
              <Icon className={cn("h-5 w-5", config.iconColor)} />
            </div>

            {/* Text Content */}
            <div className="flex-1 min-w-0">
              <h3 className="text-lg font-semibold mb-2">{title}</h3>
              {description && (
                <p className="text-sm text-muted-foreground mb-4">{description}</p>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 mt-6">
            {showCancel && (
              <Button
                variant="outline"
                onClick={handleCancel}
                disabled={isProcessing}
                className="min-w-[80px]"
              >
                {cancelText}
              </Button>
            )}
            <Button
              variant={config.confirmVariant}
              onClick={handleConfirm}
              disabled={isProcessing}
              className="min-w-[80px]"
            >
              {isProcessing ? "Processing..." : confirmText}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}

// Hook for easier usage
export function useAlertDialog() {
  const [state, setState] = React.useState<{
    open: boolean;
    title: string;
    description?: string;
    onConfirm?: () => void | Promise<void>;
    confirmText?: string;
    cancelText?: string;
    type?: AlertDialogType;
    showCancel?: boolean;
  }>({
    open: false,
    title: "",
  });

  const showDialog = React.useCallback((options: {
    title: string;
    description?: string;
    onConfirm?: () => void | Promise<void>;
    confirmText?: string;
    cancelText?: string;
    type?: AlertDialogType;
    showCancel?: boolean;
  }) => {
    setState({ ...options, open: true });
  }, []);

  const hideDialog = React.useCallback(() => {
    setState((prev) => ({ ...prev, open: false }));
  }, []);

  const Dialog = React.useMemo(() => (
    <AlertDialog
      open={state.open}
      onClose={hideDialog}
      title={state.title}
      description={state.description}
      onConfirm={state.onConfirm}
      confirmText={state.confirmText}
      cancelText={state.cancelText}
      type={state.type}
      showCancel={state.showCancel}
    />
  ), [state, hideDialog]);

  return { showDialog, hideDialog, Dialog };
}

