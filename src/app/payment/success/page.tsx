"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { verifyPayment, getPaymentStatus, getPaymentHistory, getCurrentSubscription, pollPaymentStatus, type Payment, type Subscription } from "@/lib/billing";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckCircle2, Loader2, AlertCircle } from "lucide-react";
import Link from "next/link";

function PaymentSuccessContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [verifying, setVerifying] = React.useState(true);
  const [payment, setPayment] = React.useState<Payment | null>(null);
  const [subscription, setSubscription] = React.useState<Subscription | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [retryCount, setRetryCount] = React.useState(0);
  const [paymentReference, setPaymentReference] = React.useState<string | null>(null);

  // Extract reference from URL
  const txRef = searchParams?.get("tx_ref");
  const refId = searchParams?.get("ref_id");
  const status = searchParams?.get("status");
  const urlReference = txRef || refId;

  // Determine provider from reference (chapa references typically start with "chapa_" or "tx_ref")
  // Also check if provider is in URL params
  const providerParam = searchParams?.get("provider");
  const currentReference = paymentReference || urlReference;
  const provider = providerParam 
    ? (providerParam.toLowerCase() as "chapa" | "stripe")
    : (currentReference?.startsWith("chapa_") || currentReference?.startsWith("tx_ref") ? "chapa" : "stripe");

  React.useEffect(() => {
    const initializePayment = async () => {
      let finalReference = urlReference;

      // If no reference in URL, try to get most recent successful payment
      if (!finalReference) {
        try {
          const history = await getPaymentHistory({ status: "success" });
          if (history.data && history.data.length > 0) {
            finalReference = history.data[0].reference;
          }
        } catch (e) {
          console.warn("Failed to fetch payment history:", e);
        }
      }

      if (!finalReference) {
        setError("No payment reference found. Please check your payment link or contact support.");
        setVerifying(false);
        return;
      }

      // Set the payment reference state
      setPaymentReference(finalReference);

      // Small delay to allow webhook processing
      await new Promise((resolve) => setTimeout(resolve, 2000));
      await verifyPaymentStatus(finalReference);
    };

    if (urlReference || !paymentReference) {
      initializePayment();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlReference]);

  const verifyPaymentStatus = async (paymentRef?: string) => {
    const refToUse = paymentRef || paymentReference || urlReference;
    if (!refToUse) return;

    setVerifying(true);
    setError(null);

    try {
      // Try to verify the payment
      const { payment: paymentData } = await verifyPayment(refToUse);

      if (paymentData.status === "success") {
        setPayment(paymentData);
        
        // Fetch subscription if payment was for a plan
        if (paymentData.amount > 0) {
          try {
            const sub = await getCurrentSubscription();
            setSubscription(sub);
          } catch (e) {
            // Subscription fetch is optional, don't fail if it errors
            console.warn("Failed to fetch subscription:", e);
          }
        }
      } else if (paymentData.status === "pending") {
        // Payment still pending, check status directly first (webhook might have updated it)
        try {
          const { payment: statusPayment } = await getPaymentStatus(refToUse);
          if (statusPayment.status === "success") {
            // Status updated via webhook, use this data
            setPayment(statusPayment);
            setError(null);
            
            // Fetch subscription
            if (statusPayment.amount > 0) {
              try {
                const sub = await getCurrentSubscription();
                setSubscription(sub);
              } catch (e) {
                console.warn("Failed to fetch subscription:", e);
              }
            }
            return;
          }
          
          // Check if subscription is active even though payment shows pending
          // This handles backend issue where payment status isn't updated but subscription is activated
          try {
            const sub = await getCurrentSubscription();
            if (sub && sub.is_active) {
              // Subscription is active, treat payment as successful even if status is pending
              setPayment({
                ...statusPayment,
                status: "success" as const,
              });
              setSubscription(sub);
              setError(null);
              return;
            }
          } catch (e) {
            console.warn("Failed to fetch subscription:", e);
          }
          
          // Still pending, start polling
          setPayment(statusPayment);
        } catch (e) {
          // If status check fails, try to check subscription anyway
          try {
            const sub = await getCurrentSubscription();
            if (sub && sub.is_active) {
              // Subscription is active, treat payment as successful
              setPayment({
                ...paymentData,
                status: "success" as const,
              });
              setSubscription(sub);
              setError(null);
              return;
            }
          } catch (subError) {
            console.warn("Failed to fetch subscription:", subError);
          }
          // If subscription check fails, use verification data
          setPayment(paymentData);
        }
        
        setError("Payment is being processed. Please wait...");
        
        // Automatically poll for status updates
        pollForPaymentStatus(refToUse);
      } else {
        setError("Payment verification failed. Please contact support if payment was completed.");
      }
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Failed to verify payment";
      setError(message);
      
      // Try to get payment status as fallback
      try {
        const { payment: paymentData } = await getPaymentStatus(refToUse);
        setPayment(paymentData);
        
        // Check if subscription is active even if payment verification failed
        // This handles backend issue where payment status isn't updated but subscription is activated
        try {
          const sub = await getCurrentSubscription();
          if (sub && sub.is_active) {
            // Subscription is active, treat payment as successful
            setPayment({
              ...paymentData,
              status: "success" as const,
            });
            setSubscription(sub);
            setError(null);
          }
        } catch (subError) {
          console.warn("Failed to fetch subscription:", subError);
        }
      } catch {
        // Ignore fallback errors
      }
    } finally {
      setVerifying(false);
    }
  };

  const pollForPaymentStatus = React.useCallback(async (paymentRef: string) => {
    try {
      const result = await pollPaymentStatus(paymentRef, {
        maxAttempts: 15, // Poll for up to 30 seconds (15 attempts * 2 seconds)
        interval: 2000, // Check every 2 seconds
      });

      if (result.success && result.payment.status === "success") {
        setPayment(result.payment);
        setError(null);
        
        // Fetch subscription if payment was for a plan
        if (result.payment.amount > 0) {
          try {
            const sub = await getCurrentSubscription();
            setSubscription(sub);
          } catch (e) {
            console.warn("Failed to fetch subscription:", e);
          }
        }
      } else if (result.payment.status === "pending") {
        // Still pending after polling, check if subscription is active
        // This handles backend issue where payment status isn't updated but subscription is activated
        try {
          const sub = await getCurrentSubscription();
          if (sub && sub.is_active) {
            // Subscription is active, treat payment as successful
            setPayment({
              ...result.payment,
              status: "success" as const,
            });
            setSubscription(sub);
            setError(null);
            return;
          }
        } catch (e) {
          console.warn("Failed to fetch subscription:", e);
        }
        
        // Still pending and subscription not active, show message
        setPayment(result.payment);
        setError("Payment is still processing. Your subscription will be activated shortly.");
      } else {
        setPayment(result.payment);
        setError("Payment verification failed. Please contact support if payment was completed.");
      }
    } catch (error) {
      console.error("Polling error:", error);
      // Even on error, check if subscription is active as fallback
      try {
        const sub = await getCurrentSubscription();
        if (sub && sub.is_active) {
          // Try to get payment data first
          try {
            const { payment: paymentData } = await getPaymentStatus(paymentRef);
            setPayment({
              ...paymentData,
              status: "success" as const,
            });
          } catch {
            // If we can't get payment data, just show subscription as active
            setPayment(null);
          }
          setSubscription(sub);
          setError(null);
          return;
        }
      } catch (e) {
        console.warn("Failed to fetch subscription:", e);
      }
      setError("Failed to check payment status. Please try again or contact support.");
    } finally {
      setVerifying(false);
    }
  }, []);

  const handleRetry = () => {
    setRetryCount((prev) => prev + 1);
    const refToUse = paymentReference || urlReference;
    if (refToUse) {
      setVerifying(true);
      verifyPaymentStatus(refToUse);
    }
  };

  if (!paymentReference && !urlReference) {
    return (
      <div className="min-h-screen w-full overflow-y-auto py-4 px-4 sm:px-6">
        <div className="mx-auto max-w-md">
          <Card className="w-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-destructive text-base sm:text-lg">
                <AlertCircle className="h-4 w-4 sm:h-5 sm:w-5 flex-shrink-0" />
                Invalid Payment Reference
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs sm:text-sm text-muted-foreground mb-4">
                No payment reference found in the URL. Please check your payment link or contact support.
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <Button variant="outline" onClick={() => router.push("/pricing")} className="flex-1 text-xs sm:text-sm">
                  View Plans
                </Button>
                <Button onClick={() => router.push("/chat")} className="flex-1 text-xs sm:text-sm">
                  Go to Dashboard
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full overflow-y-auto py-4 px-4 sm:px-6">
      <div className="mx-auto w-full max-w-2xl space-y-4 sm:space-y-6">
        {verifying ? (
          <Card>
            <CardContent className="pt-6">
              <div className="flex flex-col items-center justify-center py-6 sm:py-8">
                <Loader2 className="h-10 w-10 sm:h-12 sm:w-12 animate-spin text-primary mb-4" />
                <h2 className="text-lg sm:text-xl font-semibold mb-2 text-center">Verifying Payment</h2>
                <p className="text-xs sm:text-sm text-muted-foreground text-center px-4">
                  Please wait while we confirm your payment...
                </p>
              </div>
            </CardContent>
          </Card>
        ) : error && !payment ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-destructive text-base sm:text-lg">
                <AlertCircle className="h-4 w-4 sm:h-5 sm:w-5 flex-shrink-0" />
                Verification Failed
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs sm:text-sm text-muted-foreground mb-4 break-words">{error}</p>
              <div className="flex flex-col sm:flex-row gap-2">
                <Button variant="outline" onClick={handleRetry} className="flex-1 text-xs sm:text-sm">
                  Retry Verification
                </Button>
                <Button onClick={() => router.push("/pricing")} className="flex-1 text-xs sm:text-sm">
                  Back to Plans
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Success Message */}
            <Card className="border-green-500/20 bg-green-500/5">
              <CardContent className="pt-6">
                <div className="flex flex-col items-center justify-center py-4 px-2">
                  <CheckCircle2 className="h-12 w-12 sm:h-16 sm:w-16 text-green-500 mb-3 sm:mb-4" />
                  <h1 className="text-xl sm:text-2xl font-bold mb-2 text-center">Payment Successful!</h1>
                  <p className="text-xs sm:text-sm text-muted-foreground text-center px-2">
                    Your payment has been processed successfully.
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Payment Details */}
            {payment && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base sm:text-lg">Payment Details</CardTitle>
                  <CardDescription className="text-xs sm:text-sm">Transaction information</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 sm:space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                    <div>
                      <p className="text-[10px] sm:text-xs uppercase text-muted-foreground mb-1">Amount Paid</p>
                      <p className="text-base sm:text-lg font-semibold break-words">
                        {payment.currency && payment.amount ? (
                          new Intl.NumberFormat(undefined, {
                            style: "currency",
                            currency: payment.currency.toUpperCase(),
                          }).format(payment.amount)
                        ) : (
                          "N/A"
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] sm:text-xs uppercase text-muted-foreground mb-1">Status</p>
                      <p className="text-base sm:text-lg font-semibold capitalize break-words">{payment.status || "N/A"}</p>
                    </div>
                    {payment.transaction_id && (
                      <div className="col-span-1 sm:col-span-2">
                        <p className="text-[10px] sm:text-xs uppercase text-muted-foreground mb-1">Transaction ID</p>
                        <p className="text-xs sm:text-sm font-mono break-all word-break-all">{payment.transaction_id}</p>
                      </div>
                    )}
                    <div>
                      <p className="text-[10px] sm:text-xs uppercase text-muted-foreground mb-1">Payment Method</p>
                      <p className="text-xs sm:text-sm capitalize break-words">{payment.provider || "N/A"}</p>
                    </div>
                    <div>
                      <p className="text-[10px] sm:text-xs uppercase text-muted-foreground mb-1">Date</p>
                      <p className="text-xs sm:text-sm break-words">
                        {payment.created_at ? (
                          new Date(payment.created_at).toLocaleDateString(undefined, {
                            year: "numeric",
                            month: "long",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        ) : (
                          "N/A"
                        )}
                      </p>
                    </div>
                    <div className="col-span-1 sm:col-span-2">
                      <p className="text-[10px] sm:text-xs uppercase text-muted-foreground mb-1">Reference</p>
                      <p className="text-xs sm:text-sm font-mono break-all word-break-all">{payment.reference || "N/A"}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Subscription Status */}
            {subscription && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base sm:text-lg">Subscription Status</CardTitle>
                  <CardDescription className="text-xs sm:text-sm">Your active subscription</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2 sm:space-y-3">
                    <div className="flex justify-between items-center gap-2">
                      <span className="text-xs sm:text-sm text-muted-foreground">Plan</span>
                      <span className="text-xs sm:text-sm font-semibold text-right break-words">{subscription.plan?.name || "N/A"}</span>
                    </div>
                    <div className="flex justify-between items-center gap-2">
                      <span className="text-xs sm:text-sm text-muted-foreground">Status</span>
                      <span className={`text-xs sm:text-sm font-semibold capitalize ${subscription.is_active ? "text-green-500" : "text-muted-foreground"}`}>
                        {subscription.is_active ? "Active" : "Inactive"}
                      </span>
                    </div>
                    {subscription.days_left !== undefined && (
                      <div className="flex justify-between items-center gap-2">
                        <span className="text-xs sm:text-sm text-muted-foreground">Days Remaining</span>
                        <span className="text-xs sm:text-sm font-semibold">{subscription.days_left}</span>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Pending Payment Warning */}
            {error && payment?.status === "pending" && (
              <Card className="border-yellow-500/20 bg-yellow-500/5">
                <CardContent className="pt-4 sm:pt-6">
                  <div className="flex items-start gap-2 sm:gap-3">
                    <AlertCircle className="h-4 w-4 sm:h-5 sm:w-5 text-yellow-500 mt-0.5 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs sm:text-sm font-medium mb-1">Payment Processing</p>
                      <p className="text-xs sm:text-sm text-muted-foreground mb-3 sm:mb-4 break-words">{error}</p>
                      <Button variant="outline" size="sm" onClick={handleRetry} className="text-xs sm:text-sm w-full sm:w-auto">
                        Retry Verification
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 pb-4 sm:pb-0">
              <Button
                onClick={() => router.push("/chat")}
                className="flex-1 button-polished text-xs sm:text-sm h-10 sm:h-11"
                size="default"
              >
                Go to Dashboard
              </Button>
              {subscription && (
                <Button
                  variant="outline"
                  onClick={() => router.push("/profile")}
                  className="flex-1 text-xs sm:text-sm h-10 sm:h-11"
                  size="default"
                >
                  View Subscription
                </Button>
              )}
              <Button
                variant="outline"
                onClick={() => router.push("/pricing")}
                className="flex-1 text-xs sm:text-sm h-10 sm:h-11"
                size="default"
              >
                Continue Shopping
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen w-full overflow-y-auto py-4 px-4 sm:px-6">
          <div className="mx-auto max-w-md">
            <Card className="w-full">
              <CardContent className="pt-6">
                <div className="flex flex-col items-center justify-center py-6 sm:py-8">
                  <Loader2 className="h-10 w-10 sm:h-12 sm:w-12 animate-spin text-primary mb-4" />
                  <h2 className="text-lg sm:text-xl font-semibold mb-2 text-center">Loading...</h2>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      }
    >
      <PaymentSuccessContent />
    </Suspense>
  );
}

