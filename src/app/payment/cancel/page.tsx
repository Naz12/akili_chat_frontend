"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { XCircle, ArrowLeft, RefreshCw } from "lucide-react";
import Link from "next/link";

export default function PaymentCancelPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  
  const txRef = searchParams?.get("tx_ref");
  const refId = searchParams?.get("ref_id");
  const status = searchParams?.get("status");
  const reference = txRef || refId;

  return (
    <div className="min-h-dvh flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <Card className="border-destructive/20">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center justify-center py-8">
              <XCircle className="h-16 w-16 text-destructive mb-4" />
              <h1 className="text-2xl font-bold mb-2">Payment Cancelled</h1>
              <p className="text-sm text-muted-foreground text-center mb-6">
                Your payment was not completed. No charges were made to your account.
              </p>
              
              {reference && (
                <div className="w-full mb-6 p-3 bg-muted/50 rounded-lg">
                  <p className="text-xs uppercase text-muted-foreground mb-1">Reference</p>
                  <p className="text-sm font-mono break-all">{reference}</p>
                </div>
              )}

              <div className="w-full space-y-3">
                <Button
                  onClick={() => router.push("/pricing")}
                  className="w-full button-polished"
                  size="lg"
                >
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Try Again
                </Button>
                
                <Button
                  variant="outline"
                  onClick={() => router.push("/chat")}
                  className="w-full"
                  size="lg"
                >
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Dashboard
                </Button>
              </div>

              <div className="mt-6 pt-6 border-t w-full">
                <p className="text-xs text-muted-foreground text-center mb-3">
                  Need help? Contact our support team
                </p>
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full"
                  onClick={() => {
                    // You can replace this with your support contact method
                    window.location.href = "mailto:support@akmicroservice.com";
                  }}
                >
                  Contact Support
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

