"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { 
  getCurrentSubscription, 
  getBillingHistory,
  getUsageSummary,
  getInvoices,
  getPaymentMethods,
  getUpcomingCharges,
  getPendingBills,
  getAllBills,
  type Subscription,
  type UsageSummary,
  type Payment,
  type PaymentMethod,
  type Bill
} from "@/lib/billing";
import { BillCard } from "@/components/billing/BillCard";
import { useAlert } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getStoredUser } from "@/lib/auth";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";

export default function BillingPage() {
  const router = useRouter();
  const { showAlert, Alert } = useAlert();
  const [subscription, setSubscription] = React.useState<Subscription | null>(null);
  const [usageSummary, setUsageSummary] = React.useState<UsageSummary | null>(null);
  const [billingHistory, setBillingHistory] = React.useState<any[]>([]);
  const [invoices, setInvoices] = React.useState<Payment[]>([]);
  const [paymentMethods, setPaymentMethods] = React.useState<PaymentMethod[]>([]);
  const [upcomingCharge, setUpcomingCharge] = React.useState<any>(null);
  const [pendingBills, setPendingBills] = React.useState<Bill[]>([]);
  const [allBills, setAllBills] = React.useState<Bill[]>([]);
  const [billsFilter, setBillsFilter] = React.useState<"all" | "pending" | "paid" | "overdue" | "cancelled">("all");
  const [billsLoading, setBillsLoading] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [activeTab, setActiveTab] = React.useState("subscription");

  React.useEffect(() => {
    const user = getStoredUser();
    if (!user) {
      router.replace("/auth/login");
      return;
    }
    loadData();
  }, [router]);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [sub, usage, history, invs, methods, upcoming, pending] = await Promise.allSettled([
        getCurrentSubscription().catch(() => null),
        getUsageSummary().catch(() => null),
        getBillingHistory().catch(() => ({ history: [] })),
        getInvoices({ per_page: 10, page: 1 }).catch(() => ({ data: [] })),
        getPaymentMethods().catch(() => ({ payment_methods: [] })),
        getUpcomingCharges().catch(() => null), // Handle 404 gracefully
        getPendingBills().catch(() => []), // Handle errors gracefully
      ]);

      if (sub.status === "fulfilled") setSubscription(sub.value);
      if (usage.status === "fulfilled") setUsageSummary(usage.value);
      if (history.status === "fulfilled") setBillingHistory(history.value.history || []);
      if (invs.status === "fulfilled") setInvoices(invs.value.data || []);
      if (methods.status === "fulfilled") setPaymentMethods(methods.value.payment_methods || []);
      if (upcoming.status === "fulfilled" && upcoming.value) setUpcomingCharge(upcoming.value);
      if (pending.status === "fulfilled") setPendingBills(pending.value);
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Failed to load billing data";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const loadBills = async (filter: typeof billsFilter) => {
    setBillsLoading(true);
    try {
      const status = filter === "all" ? undefined : filter;
      const bills = await getAllBills(status);
      setAllBills(bills);
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Failed to load bills";
      showAlert({
        title: "Error",
        message: message,
        type: "error",
      });
    } finally {
      setBillsLoading(false);
    }
  };

  React.useEffect(() => {
    if (activeTab === "bills") {
      loadBills(billsFilter);
    }
  }, [activeTab, billsFilter]);

  const handlePaymentInitiated = () => {
    // Refresh pending bills after payment is initiated
    getPendingBills()
      .then(setPendingBills)
      .catch(() => {
        // Silently fail - user will see updated list on next page load
      });
  };

  if (loading) {
    return (
      <main className="container mx-auto flex-1 p-4 sm:p-6">
        <div className="mx-auto max-w-4xl space-y-6">
          <div className="mb-6">
            <Skeleton className="h-8 w-32 mb-2" />
            <Skeleton className="h-4 w-64" />
          </div>
          <Card>
            <CardHeader>
              <Skeleton className="h-6 w-40" />
              <Skeleton className="mt-2 h-4 w-56" />
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    );
  }

  return (
    <main className="container mx-auto flex-1 p-4 sm:p-6 w-full min-h-full">
      <div className="mx-auto max-w-4xl space-y-6 w-full">
        <div className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-bold">Billing & Subscription</h1>
          <p className="text-muted-foreground mt-1 text-sm sm:text-base">Manage your subscription, usage, and payment details.</p>
        </div>

        {error && (
          <div className="p-4 rounded-lg bg-destructive/10 border border-destructive/20 text-sm text-destructive">
            {error}
          </div>
        )}

        {/* Pending Bills Section */}
        {pendingBills.length > 0 && (
          <Card className="border-warning/50 bg-warning/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <span>Pending Bills</span>
                <Badge variant="secondary">{pendingBills.length}</Badge>
              </CardTitle>
              <CardDescription>
                You have {pendingBills.length} pending bill{pendingBills.length !== 1 ? "s" : ""} that need payment.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {pendingBills.map((bill) => (
                <BillCard key={bill.id} bill={bill} onPaymentInitiated={handlePaymentInitiated} />
              ))}
            </CardContent>
          </Card>
        )}

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2 sm:grid-cols-5 mb-6">
            <TabsTrigger value="subscription" className="text-xs sm:text-sm">Subscription</TabsTrigger>
            <TabsTrigger value="usage" className="text-xs sm:text-sm">Usage</TabsTrigger>
            <TabsTrigger value="bills" className="text-xs sm:text-sm">Bills</TabsTrigger>
            <TabsTrigger value="invoices" className="text-xs sm:text-sm">Invoices</TabsTrigger>
            <TabsTrigger value="payment-methods" className="text-xs sm:text-sm">Payment Methods</TabsTrigger>
          </TabsList>

          {/* Subscription Tab */}
          <TabsContent value="subscription" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Current Subscription</CardTitle>
                <CardDescription>
                  {subscription 
                    ? `${subscription.plan?.name || "Unknown Plan"} — ${subscription.is_active ? "Active" : "Inactive"}` 
                    : "You do not have an active subscription."}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {subscription ? (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                      <div>
                        <div className="text-muted-foreground mb-1">Start Date</div>
                        <div className="font-medium">{new Date(subscription.start_date).toLocaleDateString()}</div>
                      </div>
                      <div>
                        <div className="text-muted-foreground mb-1">End Date</div>
                        <div className="font-medium">{new Date(subscription.end_date).toLocaleDateString()}</div>
                      </div>
                      <div>
                        <div className="text-muted-foreground mb-1">Tokens Available</div>
                        <div className="font-medium">{(subscription.tokens_available ?? 0).toLocaleString()}</div>
                      </div>
                      <div>
                        <div className="text-muted-foreground mb-1">Auto Renew</div>
                        <div className="font-medium">
                          <Badge variant={subscription.auto_renew ? "default" : "secondary"}>
                            {subscription.auto_renew ? "Enabled" : "Disabled"}
                          </Badge>
                        </div>
                      </div>
                    </div>
                    {subscription.plan && (
                      <div className="pt-4 border-t">
                        <div className="text-sm space-y-2">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Daily Message Limit:</span>
                            <span className="font-medium">{subscription.plan.daily_message_limit}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Max Tokens:</span>
                            <span className="font-medium">{subscription.plan.max_tokens.toLocaleString()}</span>
                          </div>
                          {subscription.plan.engine && (
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">AI Model:</span>
                              <span className="font-medium">{subscription.plan.engine.name}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                    {upcomingCharge && upcomingCharge.amount && upcomingCharge.next_charge_date && (
                      <div className="pt-4 border-t">
                        <div className="text-sm">
                          <div className="text-muted-foreground mb-1">Next Charge</div>
                          <div className="font-medium">
                            {new Intl.NumberFormat(undefined, {
                              style: "currency",
                              currency: upcomingCharge.currency || "USD",
                            }).format(upcomingCharge.amount)} on {new Date(upcomingCharge.next_charge_date).toLocaleDateString()}
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-sm text-muted-foreground py-4">
                    No active subscription. Visit the pricing page to subscribe.
                  </div>
                )}
              </CardContent>
            </Card>

            {billingHistory.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Billing History</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {billingHistory.map((item) => (
                      <div key={item.id} className="flex items-center justify-between p-3 rounded-lg border border-border/50">
                        <div>
                          <div className="font-medium text-sm">{item.plan?.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {new Date(item.start_date).toLocaleDateString()} - {new Date(item.end_date).toLocaleDateString()}
                          </div>
                        </div>
                        <Badge variant={item.is_active ? "default" : "secondary"}>
                          {item.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            <div className="flex gap-2">
              <Button onClick={() => router.push("/pricing")} variant="outline" className="flex-1 sm:flex-initial">
                {subscription ? "Change Plan" : "Subscribe"}
              </Button>
            </div>
          </TabsContent>

          {/* Usage Tab */}
          <TabsContent value="usage" className="space-y-4">
            {usageSummary ? (
              <Card>
                <CardHeader>
                  <CardTitle>Usage Summary</CardTitle>
                  <CardDescription>Current plan: {usageSummary.plan}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between text-sm mb-2">
                        <span className="text-muted-foreground">Tokens Used</span>
                        <span className="font-medium">
                          {usageSummary.tokens_used.toLocaleString()} / {usageSummary.tokens_limit.toLocaleString()}
                        </span>
                      </div>
                      <div className="w-full bg-muted rounded-full h-2">
                        <div
                          className="bg-primary h-2 rounded-full transition-all"
                          style={{
                            width: `${Math.min((usageSummary.tokens_used / usageSummary.tokens_limit) * 100, 100)}%`,
                          }}
                        />
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">
                        {usageSummary.remaining.toLocaleString()} tokens remaining
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="py-8 text-center text-sm text-muted-foreground">
                  No usage data available.
                </CardContent>
              </Card>
            )}
            <Button onClick={() => router.push("/usage")} variant="outline" className="w-full sm:w-auto">
              View Detailed Usage
            </Button>
          </TabsContent>

          {/* Invoices Tab */}
          <TabsContent value="invoices" className="space-y-4">
            {invoices.length > 0 ? (
              <Card>
                <CardHeader>
                  <CardTitle>Recent Invoices</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {invoices.map((invoice) => (
                      <div
                        key={invoice.id}
                        className="flex items-center justify-between p-3 rounded-lg border border-border/50"
                      >
                        <div>
                          <div className="font-medium text-sm">
                            {new Intl.NumberFormat(undefined, {
                              style: "currency",
                              currency: invoice.currency || "USD",
                            }).format(invoice.amount)}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {new Date(invoice.created_at).toLocaleDateString()} • {invoice.reference}
                          </div>
                        </div>
                        <Badge
                          variant={
                            invoice.status === "success"
                              ? "default"
                              : invoice.status === "pending"
                              ? "secondary"
                              : "destructive"
                          }
                        >
                          {invoice.status}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="py-8 text-center text-sm text-muted-foreground">
                  No invoices found.
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Bills Tab */}
          <TabsContent value="bills" className="space-y-4">
            <div className="flex flex-wrap gap-2 mb-4">
              <Button
                variant={billsFilter === "all" ? "default" : "outline"}
                size="sm"
                onClick={() => setBillsFilter("all")}
              >
                All
              </Button>
              <Button
                variant={billsFilter === "pending" ? "default" : "outline"}
                size="sm"
                onClick={() => setBillsFilter("pending")}
              >
                Pending
              </Button>
              <Button
                variant={billsFilter === "paid" ? "default" : "outline"}
                size="sm"
                onClick={() => setBillsFilter("paid")}
              >
                Paid
              </Button>
              <Button
                variant={billsFilter === "overdue" ? "default" : "outline"}
                size="sm"
                onClick={() => setBillsFilter("overdue")}
              >
                Overdue
              </Button>
              <Button
                variant={billsFilter === "cancelled" ? "default" : "outline"}
                size="sm"
                onClick={() => setBillsFilter("cancelled")}
              >
                Cancelled
              </Button>
            </div>

            {billsLoading ? (
              <Card>
                <CardContent className="py-8">
                  <div className="space-y-3">
                    <Skeleton className="h-32 w-full" />
                    <Skeleton className="h-32 w-full" />
                    <Skeleton className="h-32 w-full" />
                  </div>
                </CardContent>
              </Card>
            ) : allBills.length > 0 ? (
              <div className="space-y-4">
                {allBills.map((bill) => (
                  <BillCard key={bill.id} bill={bill} onPaymentInitiated={handlePaymentInitiated} />
                ))}
              </div>
            ) : (
              <Card>
                <CardContent className="py-8 text-center text-sm text-muted-foreground">
                  No bills found.
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Payment Methods Tab */}
          <TabsContent value="payment-methods" className="space-y-4">
            {paymentMethods.length > 0 ? (
              <Card>
                <CardHeader>
                  <CardTitle>Payment Methods</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {paymentMethods.map((method) => (
                      <div
                        key={method.id}
                        className="flex items-center justify-between p-3 rounded-lg border border-border/50"
                      >
                        <div>
                          <div className="font-medium text-sm capitalize">
                            {method.brand || method.type} {method.last_four || method.last4 ? `•••• ${method.last_four || method.last4}` : ""}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {method.exp_month && method.exp_year ? `Expires ${method.exp_month}/${method.exp_year}` : method.provider || method.type}
                            {method.is_default && " • Default"}
                          </div>
                        </div>
                        {method.is_default && (
                          <Badge variant="default">Default</Badge>
                        )}
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="py-8 text-center text-sm text-muted-foreground">
                  No payment methods saved.
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>
      {Alert}
    </main>
  );
}
