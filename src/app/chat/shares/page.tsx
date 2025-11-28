"use client";

import * as React from "react";
import { IncomingSharesList } from "@/components/incoming-shares-list";
import { getStoredUser } from "@/lib/auth";
import { useRouter } from "next/navigation";

export default function SharesPage() {
  const router = useRouter();
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    const user = getStoredUser();
    if (!user) {
      router.replace("/auth/login");
    } else {
      setReady(true);
    }
  }, [router]);

  if (!ready) return null;

  return (
    <div className="container mx-auto max-w-4xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold mb-2">Shared Chat Sessions</h1>
        <p className="text-muted-foreground">
          View and manage chat sessions that have been shared with you
        </p>
      </div>
      <IncomingSharesList />
    </div>
  );
}

