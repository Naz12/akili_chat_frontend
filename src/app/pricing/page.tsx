"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { 
  listPlans, 
  createPayment, 
  verifyPayment,
  type Plan, 
  type PlansResponse 
} from "@/lib/billing";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export default function PricingPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [plans, setPlans] = React.useState<Plan[]>([]);
  const [currency, setCurrency] = React.useState<string>("USD");
  const [region, setRegion] = React.useState<string>("local");
  const [loading, setLoading] = React.useState(true);
  const [checkingOut, setCheckingOut] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [verifying, setVerifying] = React.useState(false);

  const handlePaymentVerification = React.useCallback(async (reference: string) => {
    if (verifying) return; // Prevent duplicate verification
    
    setVerifying(true);
    setError(null);
    try {
      const { verified, payment } = await verifyPayment(reference, region);
      
      // Clean up sessionStorage
      if (typeof window !== "undefined") {
        sessionStorage.removeItem("pending_payment_ref");
      }
      
      if (verified && payment.status === "success") {
        // Payment successful, redirect to chat after a short delay
        setTimeout(() => {
          router.push("/chat");
        }, 1000);
      } else if (payment.status === "pending") {
        // Payment still pending, might need webhook to update
        setError("Payment is still processing. Your subscription will be activated shortly.");
        router.replace("/pricing");
      } else {
        setError("Payment verification failed. Please contact support if payment was completed.");
        router.replace("/pricing");
      }
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Failed to verify payment";
      setError(message);
      // Clean up sessionStorage on error
      if (typeof window !== "undefined") {
        sessionStorage.removeItem("pending_payment_ref");
      }
      router.replace("/pricing");
    } finally {
      setVerifying(false);
    }
  }, [verifying, region, router]);

  // Handle payment verification on return from payment gateway
  React.useEffect(() => {
    const paymentRef = searchParams?.get("payment_reference") || searchParams?.get("reference");
    const status = searchParams?.get("status");
    
    // Check URL params first
    if (paymentRef) {
      if (status === "success" || status === "completed") {
        handlePaymentVerification(paymentRef);
        return;
      } else if (status === "cancel" || status === "cancelled") {
        setError("Payment was cancelled");
        if (typeof window !== "undefined") {
          sessionStorage.removeItem("pending_payment_ref");
        }
        router.replace("/pricing");
        return;
      }
    }
    
    // If no URL params, check sessionStorage for pending payment
    if (typeof window !== "undefined" && !paymentRef) {
      const pendingRef = sessionStorage.getItem("pending_payment_ref");
      if (pendingRef && !verifying) {
        // Try to verify the pending payment
        handlePaymentVerification(pendingRef);
      }
    }
  }, [searchParams, router, handlePaymentVerification, verifying]);

  React.useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data: PlansResponse = await listPlans();
        if (mounted) {
          setPlans(data.plans);
          setCurrency(data.currency || "USD");
          setRegion(data.region || "local");
        }
      } catch (e: unknown) {
        const message = e instanceof Error ? e.message : "Failed to load plans";
        if (mounted) setError(message);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const onSelectPlan = async (planId: string) => {
    setError(null);
    setCheckingOut(planId);
    try {
      // Find the selected plan to get its currency
      const selectedPlan = plans.find((p) => String(p.id) === planId);
      if (!selectedPlan) {
        throw new Error("Plan not found");
      }

      // Use the plan's currency, fallback to global currency if not set
      const planCurrency = (selectedPlan.currency || currency).toUpperCase();
      const provider = planCurrency === "ETB" ? "chapa" : "stripe";
      
      // Build redirect URLs
      const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
      const successUrl = `${baseUrl}/payment/success`;
      const cancelUrl = `${baseUrl}/payment/cancel`;
      const returnUrl = `${baseUrl}/payment/success`;
      
      const { payment } = await createPayment({
        plan_id: planId,
        currency: planCurrency,
        provider,
        description: `Subscription for plan ${selectedPlan.name}`,
        success_url: successUrl,
        cancel_url: cancelUrl,
        return_url: returnUrl,
      }, region);

      if (payment.checkout_url) {
        // Store payment reference in sessionStorage for verification on return
        if (typeof window !== "undefined") {
          sessionStorage.setItem("pending_payment_ref", payment.reference);
        }
        // Redirect to payment gateway
        window.location.href = payment.checkout_url;
      } else {
        throw new Error("No checkout URL received from payment gateway");
      }
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Failed to start checkout";
      setError(message);
      setCheckingOut(null);
    }
  };

  return (
    <div className="min-h-dvh flex flex-col">
      <main className="container mx-auto flex-1 p-6">
        <section className="mx-auto max-w-5xl">
          <div className="text-center mb-8">
            <h1 className="text-display-md">Choose a plan</h1>
            <p className="text-body-lg text-muted-foreground mt-1">Upgrade to unlock more features and usage.</p>
          </div>
          {error && (
            <div className="mb-4 p-4 rounded-lg bg-destructive/10 border border-destructive/20 text-body-sm text-destructive">
              {error}
            </div>
          )}
          {verifying && (
            <div className="mb-4 p-4 rounded-lg bg-blue-500/10 border border-blue-500/20 text-body-sm text-blue-600">
              Verifying payment...
            </div>
          )}
          {loading ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Card key={i} className="flex flex-col">
                  <CardHeader>
                    <Skeleton className="h-6 w-32" />
                    <div className="mt-2 flex items-baseline gap-2">
                      <Skeleton className="h-8 w-24" />
                      <Skeleton className="h-4 w-10" />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-4 w-2/3" />
                      <Skeleton className="h-4 w-1/2" />
                    </div>
                  </CardContent>
                  <CardFooter>
                    <Skeleton className="h-9 w-full" />
                  </CardFooter>
                </Card>
              ))}
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {plans.map((p, index) => (
                <Card key={p.id} className="flex flex-col card-polished animate-fade-in" style={{animationDelay: `${index * 0.1}s`}}>
                    <CardHeader>
                    <CardTitle>{p.name}</CardTitle>
                    <CardDescription>
                      <span className="text-2xl font-semibold">
                        {new Intl.NumberFormat(undefined, { style: "currency", currency: (p.currency || currency).toUpperCase() }).format(p.monthly_price)}
                      </span>
                      <span className="text-muted-foreground">/month</span>
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2 text-body-sm">
                      <li className="text-muted-foreground">• {p.description || "Great features"}</li>
                      <li className="text-muted-foreground">• Daily messages: {p.daily_message_limit}</li>
                      <li className="text-muted-foreground">• Max tokens: {p.max_tokens}</li>
                      {p.engine && (
                        <li className="text-muted-foreground">• Model: {p.engine.name} ({p.engine.provider})</li>
                      )}
                    </ul>
                  </CardContent>
                  <CardFooter>
                    <Button 
                      className="w-full button-polished elevation-sm focus-ring" 
                      disabled={checkingOut === String(p.id) || verifying} 
                      onClick={() => onSelectPlan(String(p.id))}
                    >
                      {checkingOut === String(p.id) ? "Redirecting..." : verifying ? "Verifying..." : "Get started"}
                    </Button>
                  </CardFooter>
                </Card>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}


