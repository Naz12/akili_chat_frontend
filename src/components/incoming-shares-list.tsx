"use client";

import * as React from "react";
import { Check, X, Clock, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { acceptChatShare, declineChatShare, getIncomingShares, type ChatSessionShare } from "@/lib/chat";
import { useRouter } from "next/navigation";
import { UserAvatar } from "@/components/user-avatar";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { useChatSessions } from "@/lib/api/chat-queries";
import { useAlert } from "@/components/ui/alert";

export function IncomingSharesList() {
  const [shares, setShares] = React.useState<ChatSessionShare[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [processingIds, setProcessingIds] = React.useState<Set<number>>(new Set());
  const router = useRouter();
  const { refetch: refetchSessions } = useChatSessions();
  const { showAlert, Alert } = useAlert();

  const fetchShares = React.useCallback(async () => {
    setLoading(true);
    try {
      const data = await getIncomingShares();
      setShares(data);
    } catch (error) {
      console.error("Failed to fetch incoming shares:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchShares();
  }, [fetchShares]);

  const handleAccept = async (shareId: number) => {
    if (processingIds.has(shareId)) return;

    setProcessingIds((prev) => new Set(prev).add(shareId));
    try {
      const response = await acceptChatShare(shareId);
      // Refresh the sidebar sessions to include the new shared session
      await refetchSessions();
      // Refresh the shares list
      await fetchShares();
      // Navigate to the duplicated session
      router.push(`/chat?c=${response.session_id}`);
    } catch (error) {
      console.error("Failed to accept share:", error);
      showAlert({
        title: "Failed to Accept Share",
        message: error instanceof Error ? error.message : "Failed to accept share",
        type: "error",
      });
    } finally {
      setProcessingIds((prev) => {
        const next = new Set(prev);
        next.delete(shareId);
        return next;
      });
    }
  };

  const handleDecline = async (shareId: number) => {
    if (processingIds.has(shareId)) return;

    setProcessingIds((prev) => new Set(prev).add(shareId));
    try {
      await declineChatShare(shareId);
      // Refresh the list
      await fetchShares();
    } catch (error) {
      console.error("Failed to decline share:", error);
      showAlert({
        title: "Failed to Decline Share",
        message: error instanceof Error ? error.message : "Failed to decline share",
        type: "error",
      });
    } finally {
      setProcessingIds((prev) => {
        const next = new Set(prev);
        next.delete(shareId);
        return next;
      });
    }
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins} minutes ago`;
    if (diffHours < 24) return `${diffHours} hours ago`;
    if (diffDays < 7) return `${diffDays} days ago`;
    return date.toLocaleDateString();
  };

  const pendingShares = shares.filter((s) => s.status === "pending");
  const acceptedShares = shares.filter((s) => s.status === "accepted");
  const declinedShares = shares.filter((s) => s.status === "declined");

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="p-4 border border-border rounded-lg">
            <Skeleton className="h-6 w-3/4 mb-2" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Pending Shares */}
      {pendingShares.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Pending Shares ({pendingShares.length})
          </h2>
          <div className="space-y-3">
            {pendingShares.map((share) => {
              const isProcessing = processingIds.has(share.id);
              return (
                <div
                  key={share.id}
                  className="p-4 border border-border rounded-lg bg-card hover:bg-accent/50 transition-colors"
                >
                  <div className="flex items-start gap-3">
                    {share.shared_by && (
                      <UserAvatar
                        name={share.shared_by.name}
                        size={40}
                        className="flex-shrink-0"
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <div>
                          <p className="font-medium">
                            {share.shared_by?.name || "Unknown User"} shared a chat session
                          </p>
                          {share.original_session && (
                            <p className="text-sm text-muted-foreground mt-1">
                              "{share.original_session.title}"
                            </p>
                          )}
                        </div>
                      </div>
                      {share.message && (
                        <p className="text-sm text-muted-foreground italic mb-2">
                          "{share.message}"
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground mb-3">
                        {formatTime(share.created_at)}
                      </p>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          onClick={() => handleAccept(share.id)}
                          disabled={isProcessing}
                          className="flex items-center gap-1.5"
                        >
                          <Check className="h-4 w-4" />
                          {isProcessing ? "Accepting..." : "Accept"}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDecline(share.id)}
                          disabled={isProcessing}
                          className="flex items-center gap-1.5"
                        >
                          <X className="h-4 w-4" />
                          Decline
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Accepted Shares */}
      {acceptedShares.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Check className="h-5 w-5" />
            Accepted Shares ({acceptedShares.length})
          </h2>
          <div className="space-y-3">
            {acceptedShares.map((share) => (
              <div
                key={share.id}
                className="p-4 border border-border rounded-lg bg-card/50"
              >
                <div className="flex items-start gap-3">
                  {share.shared_by && (
                    <UserAvatar
                      name={share.shared_by.name}
                      size={40}
                      className="flex-shrink-0"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-medium mb-1">
                      {share.shared_by?.name || "Unknown User"}
                    </p>
                    {share.original_session && (
                      <p className="text-sm text-muted-foreground mb-1">
                        "{share.original_session.title}"
                      </p>
                    )}
                    {share.duplicated_session && (
                      <button
                        onClick={() => router.push(`/chat?c=${share.duplicated_session!.id}`)}
                        className="text-sm text-primary hover:underline"
                      >
                        View shared session →
                      </button>
                    )}
                    <p className="text-xs text-muted-foreground mt-2">
                      Accepted {formatTime(share.updated_at)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Declined Shares */}
      {declinedShares.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <X className="h-5 w-5" />
            Declined Shares ({declinedShares.length})
          </h2>
          <div className="space-y-3">
            {declinedShares.map((share) => (
              <div
                key={share.id}
                className="p-4 border border-border rounded-lg bg-card/30 opacity-60"
              >
                <div className="flex items-start gap-3">
                  {share.shared_by && (
                    <UserAvatar
                      name={share.shared_by.name}
                      size={40}
                      className="flex-shrink-0"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-medium mb-1">
                      {share.shared_by?.name || "Unknown User"}
                    </p>
                    {share.original_session && (
                      <p className="text-sm text-muted-foreground mb-1">
                        "{share.original_session.title}"
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground mt-2">
                      Declined {formatTime(share.updated_at)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Empty State */}
      {shares.length === 0 && (
        <div className="text-center py-12">
          <User className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
          <p className="text-muted-foreground">No shared chat sessions</p>
        </div>
      )}
      {Alert}
    </div>
  );
}

