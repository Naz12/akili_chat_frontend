"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { Check, X, Clock, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { acceptChatShare, declineChatShare, getShare, type ChatSessionShare } from "@/lib/chat";
import { getStoredUser } from "@/lib/auth";
import { UserAvatar } from "@/components/user-avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { useChatSessions } from "@/lib/api/chat-queries";
import { useAlert } from "@/components/ui/alert";

export default function ShareDetailPage() {
  const params = useParams();
  const router = useRouter();
  const shareId = params.shareId as string;
  const [share, setShare] = React.useState<ChatSessionShare | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [processing, setProcessing] = React.useState(false);
  const [ready, setReady] = React.useState(false);
  const { refetch: refetchSessions } = useChatSessions();
  const { showAlert, Alert } = useAlert();

  React.useEffect(() => {
    const user = getStoredUser();
    if (!user) {
      router.replace("/auth/login");
    } else {
      setReady(true);
    }
  }, [router]);

  React.useEffect(() => {
    if (!ready || !shareId) return;

    const fetchShare = async () => {
      setLoading(true);
      try {
        const shareIdNum = parseInt(shareId, 10);
        if (isNaN(shareIdNum)) {
          throw new Error("Invalid share ID");
        }
        const data = await getShare(shareIdNum);
        setShare(data);
      } catch (error) {
        console.error("Failed to fetch share:", error);
        showAlert({
          title: "Failed to Load Share",
          message: error instanceof Error ? error.message : "Failed to load share",
          type: "error",
        });
      } finally {
        setLoading(false);
      }
    };

    fetchShare();
  }, [shareId, ready]);

  const handleAccept = async () => {
    if (!share || processing) return;

    setProcessing(true);
    try {
      const shareIdNum = parseInt(shareId, 10);
      const response = await acceptChatShare(shareIdNum);
      // Refresh the sidebar sessions to include the new shared session
      await refetchSessions();
      // Navigate to the duplicated session
      router.push(`/chat?c=${response.session_id}`);
    } catch (error) {
      console.error("Failed to accept share:", error);
      showAlert({
        title: "Failed to Accept Share",
        message: error instanceof Error ? error.message : "Failed to accept share",
        type: "error",
      });
      setProcessing(false);
    }
  };

  const handleDecline = async () => {
    if (!share || processing) return;

    setProcessing(true);
    try {
      const shareIdNum = parseInt(shareId, 10);
      await declineChatShare(shareIdNum);
      router.push("/chat/shares");
    } catch (error) {
      console.error("Failed to decline share:", error);
      showAlert({
        title: "Failed to Decline Share",
        message: error instanceof Error ? error.message : "Failed to decline share",
        type: "error",
      });
      setProcessing(false);
    }
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString();
  };

  if (!ready) return null;

  if (loading) {
    return (
      <div className="container mx-auto max-w-2xl px-4 py-8">
        <Skeleton className="h-8 w-48 mb-4" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!share) {
    return (
      <div className="container mx-auto max-w-2xl px-4 py-8">
        <div className="text-center py-12">
          <p className="text-muted-foreground">Share not found</p>
          <Button
            variant="outline"
            onClick={() => router.push("/chat/shares")}
            className="mt-4"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Shares
          </Button>
        </div>
      </div>
    );
  }

  const isPending = share.status === "pending";
  const isAccepted = share.status === "accepted";
  const isDeclined = share.status === "declined";

  return (
    <div className="container mx-auto max-w-2xl px-4 py-8">
      <Button
        variant="ghost"
        onClick={() => router.push("/chat/shares")}
        className="mb-6"
      >
        <ArrowLeft className="h-4 w-4 mr-2" />
        Back to Shares
      </Button>

      <div className="border border-border rounded-lg p-6 bg-card">
        <div className="flex items-start gap-4 mb-6">
          {share.shared_by && (
            <UserAvatar
              name={share.shared_by.name}
              size={48}
              className="flex-shrink-0"
            />
          )}
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-semibold mb-1">
              {share.shared_by?.name || "Unknown User"} shared a chat session
            </h1>
            <p className="text-sm text-muted-foreground">
              {formatTime(share.created_at)}
            </p>
          </div>
          <div className="flex-shrink-0">
            {isPending && (
              <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 rounded-full">
                <Clock className="h-3 w-3" />
                Pending
              </span>
            )}
            {isAccepted && (
              <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-green-500/10 text-green-600 dark:text-green-400 rounded-full">
                <Check className="h-3 w-3" />
                Accepted
              </span>
            )}
            {isDeclined && (
              <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-red-500/10 text-red-600 dark:text-red-400 rounded-full">
                <X className="h-3 w-3" />
                Declined
              </span>
            )}
          </div>
        </div>

        {share.original_session && (
          <div className="mb-4 p-4 bg-muted/50 rounded-lg">
            <p className="text-sm text-muted-foreground mb-1">Session Title</p>
            <p className="font-medium">{share.original_session.title}</p>
          </div>
        )}

        {share.message && (
          <div className="mb-4 p-4 bg-muted/50 rounded-lg">
            <p className="text-sm text-muted-foreground mb-1">Message</p>
            <p className="italic">"{share.message}"</p>
          </div>
        )}

        {isAccepted && share.duplicated_session && (
          <div className="mb-4 p-4 bg-primary/5 border border-primary/20 rounded-lg">
            <p className="text-sm text-muted-foreground mb-2">
              This session has been accepted and copied to your account.
            </p>
            <Button
              onClick={() => router.push(`/chat?c=${share.duplicated_session!.id}`)}
              className="w-full sm:w-auto"
            >
              Open Shared Session
            </Button>
          </div>
        )}

        {isPending && (
          <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-border">
            <Button
              onClick={handleAccept}
              disabled={processing}
              className="flex-1 flex items-center justify-center gap-2"
            >
              <Check className="h-4 w-4" />
              {processing ? "Accepting..." : "Accept Share"}
            </Button>
            <Button
              variant="outline"
              onClick={handleDecline}
              disabled={processing}
              className="flex-1 flex items-center justify-center gap-2"
            >
              <X className="h-4 w-4" />
              Decline
            </Button>
          </div>
        )}
      </div>
      {Alert}
    </div>
  );
}

