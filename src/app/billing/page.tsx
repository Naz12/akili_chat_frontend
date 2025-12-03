"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { 
  getCurrentSubscription, 
  getBillingHistory,
  getUsageSummary,
  getInvoices,
  downloadInvoice,
  getPaymentMethods,
  getUpcomingCharges,
  getPendingBills,
  getAllBills,
  type Subscription,
  type UsageSummary,
  type Invoice,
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
import { ChevronLeft, ChevronRight, Download } from "lucide-react";

export default function BillingPage() {
  const router = useRouter();
  const { showAlert, Alert } = useAlert();
  const [subscription, setSubscription] = React.useState<Subscription | null>(null);
  const [usageSummary, setUsageSummary] = React.useState<UsageSummary | null>(null);
  const [billingHistory, setBillingHistory] = React.useState<any[]>([]);
  const [billingHistoryPage, setBillingHistoryPage] = React.useState(1);
  const [billingHistoryMeta, setBillingHistoryMeta] = React.useState<{ current_page: number; last_page: number; per_page: number; total: number; from: number; to: number } | null>(null);
  const [billingHistoryLoading, setBillingHistoryLoading] = React.useState(false);
  const [invoices, setInvoices] = React.useState<Invoice[]>([]);
  const [invoicesPage, setInvoicesPage] = React.useState(1);
  const [invoicesMeta, setInvoicesMeta] = React.useState<{ current_page: number; last_page: number; per_page: number; total: number; from: number; to: number } | null>(null);
  const [invoicesLoading, setInvoicesLoading] = React.useState(false);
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
      const [sub, usage, methods, upcoming, pending] = await Promise.allSettled([
        getCurrentSubscription().catch(() => null),
        getUsageSummary().catch(() => null),
        getPaymentMethods().catch(() => ({ payment_methods: [] })),
        getUpcomingCharges().catch(() => null), // Handle 404 gracefully
        getPendingBills().catch(() => []), // Handle errors gracefully
      ]);

      if (sub.status === "fulfilled") setSubscription(sub.value);
      if (usage.status === "fulfilled") setUsageSummary(usage.value);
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

  const loadBillingHistory = React.useCallback(async (page: number = 1) => {
    setBillingHistoryLoading(true);
    try {
      const response = await getBillingHistory({ per_page: 10, page });
      // Handle both paginated and non-paginated responses
      if ('data' in response && 'meta' in response) {
        // Paginated response
        setBillingHistory(response.data || []);
        setBillingHistoryMeta(response.meta);
        setBillingHistoryPage(page);
      } else if ('history' in response && Array.isArray(response.history)) {
        // Old format - convert to paginated format
        setBillingHistory(response.history || []);
        setBillingHistoryMeta({
          current_page: 1,
          from: 1,
          last_page: 1,
          per_page: response.history.length,
          to: response.history.length,
          total: response.history.length,
        });
        setBillingHistoryPage(1);
      } else {
        setBillingHistory([]);
        setBillingHistoryMeta(null);
      }
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Failed to load billing history";
      showAlert({
        title: "Error",
        message: message,
        type: "error",
      });
      setBillingHistory([]);
      setBillingHistoryMeta(null);
    } finally {
      setBillingHistoryLoading(false);
    }
  }, [showAlert]);

  const loadInvoices = React.useCallback(async (page: number = 1) => {
    setInvoicesLoading(true);
    try {
      const response = await getInvoices({ per_page: 10, page });
      setInvoices(response.invoices || []);
      setInvoicesMeta(response.meta);
      setInvoicesPage(page);
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Failed to load invoices";
      showAlert({
        title: "Error",
        message: message,
        type: "error",
      });
      setInvoices([]);
      setInvoicesMeta(null);
    } finally {
      setInvoicesLoading(false);
    }
  }, [showAlert]);

  const handleDownloadInvoice = async (invoice: Invoice, invoiceNumber: string) => {
    try {
      // Use bill_id if available, otherwise use id (for backward compatibility with subscription-based invoices)
      const downloadId = invoice.bill_id || invoice.id;
      const blob = await downloadInvoice(downloadId);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `invoice-${invoiceNumber}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Failed to download invoice";
      showAlert({
        title: "Error",
        message: message,
        type: "error",
      });
    }
  };

  React.useEffect(() => {
    if (activeTab === "bills") {
      loadBills(billsFilter);
    } else if (activeTab === "billing-history") {
      loadBillingHistory(1);
    } else if (activeTab === "invoices") {
      loadInvoices(1);
    }
  }, [activeTab, billsFilter, loadBillingHistory, loadInvoices]);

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
    <main className="container mx-auto flex-1 p-3 sm:p-4 md:p-6 w-full min-h-full">
      <div className="mx-auto max-w-4xl space-y-4 sm:space-y-6 w-full">
        <div className="mb-4 sm:mb-6">
          <h1 className="text-xl sm:text-2xl md:text-3xl font-bold">Billing & Subscription</h1>
          <p className="text-muted-foreground mt-1 text-xs sm:text-sm md:text-base">Manage your subscription, usage, and payment details.</p>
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
          <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
            <TabsList className="grid w-full grid-cols-3 sm:grid-cols-6 mb-6 min-w-max sm:min-w-0">
              <TabsTrigger value="subscription" className="text-xs sm:text-sm whitespace-nowrap">Subscription</TabsTrigger>
              <TabsTrigger value="usage" className="text-xs sm:text-sm whitespace-nowrap">Usage</TabsTrigger>
              <TabsTrigger value="bills" className="text-xs sm:text-sm whitespace-nowrap">Bills</TabsTrigger>
              <TabsTrigger value="billing-history" className="text-xs sm:text-sm whitespace-nowrap">History</TabsTrigger>
              <TabsTrigger value="invoices" className="text-xs sm:text-sm whitespace-nowrap">Invoices</TabsTrigger>
              <TabsTrigger value="payment-methods" className="text-xs sm:text-sm whitespace-nowrap">Payment</TabsTrigger>
            </TabsList>
          </div>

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
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 text-sm">
                      <div>
                        <div className="text-muted-foreground mb-1 text-xs sm:text-sm">Start Date</div>
                        <div className="font-medium text-sm sm:text-base">{new Date(subscription.start_date).toLocaleDateString()}</div>
                      </div>
                      <div>
                        <div className="text-muted-foreground mb-1 text-xs sm:text-sm">End Date</div>
                        <div className="font-medium text-sm sm:text-base">{new Date(subscription.end_date).toLocaleDateString()}</div>
                      </div>
                      <div>
                        <div className="text-muted-foreground mb-1 text-xs sm:text-sm">Tokens Available</div>
                        <div className="font-medium text-sm sm:text-base">{(subscription.tokens_available ?? 0).toLocaleString()}</div>
                      </div>
                      <div>
                        <div className="text-muted-foreground mb-1 text-xs sm:text-sm">Auto Renew</div>
                        <div className="font-medium">
                          <Badge variant={subscription.auto_renew ? "default" : "secondary"} className="text-xs">
                            {subscription.auto_renew ? "Enabled" : "Disabled"}
                          </Badge>
                        </div>
                      </div>
                    </div>
                    {subscription.plan && (
                      <div className="pt-4 border-t">
                        <div className="text-xs sm:text-sm space-y-2">
                          <div className="flex justify-between items-center gap-2">
                            <span className="text-muted-foreground">Daily Message Limit:</span>
                            <span className="font-medium text-right">{subscription.plan.daily_message_limit}</span>
                          </div>
                          <div className="flex justify-between items-center gap-2">
                            <span className="text-muted-foreground">Max Tokens:</span>
                            <span className="font-medium text-right">{subscription.plan.max_tokens.toLocaleString()}</span>
                          </div>
                          {subscription.plan.engine && (
                            <div className="flex justify-between items-center gap-2">
                              <span className="text-muted-foreground">AI Model:</span>
                              <span className="font-medium text-right break-words">{subscription.plan.engine.name}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                    {upcomingCharge && upcomingCharge.amount && upcomingCharge.next_charge_date && (
                      <div className="pt-4 border-t">
                        <div className="text-xs sm:text-sm">
                          <div className="text-muted-foreground mb-1">Next Charge</div>
                          <div className="font-medium break-words">
                            {new Intl.NumberFormat(undefined, {
                              style: "currency",
                              currency: upcomingCharge.currency || "USD",
                            }).format(upcomingCharge.amount)} <span className="text-muted-foreground">on</span> {new Date(upcomingCharge.next_charge_date).toLocaleDateString()}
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

            <div className="flex gap-2">
              <Button onClick={() => router.push("/pricing")} variant="outline" className="flex-1 sm:flex-initial text-xs sm:text-sm">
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
            <Button onClick={() => router.push("/usage")} variant="outline" className="w-full sm:w-auto text-xs sm:text-sm">
              View Detailed Usage
            </Button>
          </TabsContent>

          {/* Invoices Tab */}
          <TabsContent value="invoices" className="space-y-4">
            {invoicesLoading ? (
              <Card>
                <CardContent className="py-8">
                  <div className="space-y-3">
                    <Skeleton className="h-16 w-full" />
                    <Skeleton className="h-16 w-full" />
                    <Skeleton className="h-16 w-full" />
                  </div>
                </CardContent>
              </Card>
            ) : invoices.length > 0 ? (
              <Card>
                <CardHeader>
                  <CardTitle>Invoices</CardTitle>
                  <CardDescription className="text-xs sm:text-sm">
                    Your billing invoices and receipts
                    {invoicesMeta && (
                      <span className="ml-1 sm:ml-2">
                        ({invoicesMeta.from}-{invoicesMeta.to} of {invoicesMeta.total})
                      </span>
                    )}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {invoices.map((invoice) => (
                      <div
                        key={invoice.id}
                        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-3 rounded-lg border border-border/50"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-sm break-words">
                            <span className="block sm:inline">{invoice.invoice_number}</span>
                            <span className="hidden sm:inline"> • </span>
                            <span className="block sm:inline">{invoice.plan_name}</span>
                          </div>
                          <div className="text-xs text-muted-foreground mt-1 space-y-0.5 sm:space-y-0">
                            <div className="sm:inline">
                              {new Intl.NumberFormat(undefined, {
                                style: "currency",
                                currency: invoice.currency || "USD",
                              }).format(invoice.amount)}
                            </div>
                            <span className="hidden sm:inline"> • </span>
                            <div className="sm:inline">
                              {new Date(invoice.created_at).toLocaleDateString()}
                            </div>
                            {invoice.period_start && invoice.period_end && (
                              <>
                                <span className="hidden sm:inline"> • </span>
                                <div className="sm:inline text-xs">
                                  {new Date(invoice.period_start).toLocaleDateString()} - {new Date(invoice.period_end).toLocaleDateString()}
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <Badge
                            variant={
                              invoice.status === "paid"
                                ? "default"
                                : invoice.status === "pending"
                                ? "secondary"
                                : invoice.status === "overdue"
                                ? "destructive"
                                : "outline"
                            }
                            className="text-xs"
                          >
                            {invoice.status}
                          </Badge>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDownloadInvoice(invoice, invoice.invoice_number)}
                            className="h-8 text-xs"
                          >
                            <Download className="h-3 w-3 sm:mr-1" />
                            <span className="hidden sm:inline">PDF</span>
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                  
                  {/* Pagination Controls */}
                  {invoicesMeta && invoicesMeta.last_page > 1 && (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-6 pt-4 border-t">
                      <div className="text-xs sm:text-sm text-muted-foreground">
                        Page {invoicesMeta.current_page} of {invoicesMeta.last_page}
                      </div>
                      <div className="flex gap-2 w-full sm:w-auto">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => loadInvoices(invoicesPage - 1)}
                          disabled={invoicesPage <= 1 || invoicesLoading}
                          className="flex-1 sm:flex-initial text-xs"
                        >
                          <ChevronLeft className="h-4 w-4 sm:mr-1" />
                          <span className="hidden sm:inline">Previous</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => loadInvoices(invoicesPage + 1)}
                          disabled={invoicesPage >= invoicesMeta.last_page || invoicesLoading}
                          className="flex-1 sm:flex-initial text-xs"
                        >
                          <span className="hidden sm:inline">Next</span>
                          <ChevronRight className="h-4 w-4 sm:ml-1" />
                        </Button>
                      </div>
                    </div>
                  )}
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
                className="text-xs sm:text-sm"
              >
                All
              </Button>
              <Button
                variant={billsFilter === "pending" ? "default" : "outline"}
                size="sm"
                onClick={() => setBillsFilter("pending")}
                className="text-xs sm:text-sm"
              >
                Pending
              </Button>
              <Button
                variant={billsFilter === "paid" ? "default" : "outline"}
                size="sm"
                onClick={() => setBillsFilter("paid")}
                className="text-xs sm:text-sm"
              >
                Paid
              </Button>
              <Button
                variant={billsFilter === "overdue" ? "default" : "outline"}
                size="sm"
                onClick={() => setBillsFilter("overdue")}
                className="text-xs sm:text-sm"
              >
                Overdue
              </Button>
              <Button
                variant={billsFilter === "cancelled" ? "default" : "outline"}
                size="sm"
                onClick={() => setBillsFilter("cancelled")}
                className="text-xs sm:text-sm"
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

          {/* Billing History Tab */}
          <TabsContent value="billing-history" className="space-y-4">
            {billingHistoryLoading ? (
              <Card>
                <CardContent className="py-8">
                  <div className="space-y-3">
                    <Skeleton className="h-16 w-full" />
                    <Skeleton className="h-16 w-full" />
                    <Skeleton className="h-16 w-full" />
                  </div>
                </CardContent>
              </Card>
            ) : billingHistory.length > 0 ? (
              <Card>
                <CardHeader>
                  <CardTitle>Billing History</CardTitle>
                  <CardDescription className="text-xs sm:text-sm">
                    Your subscription history and billing records
                    {billingHistoryMeta && (
                      <span className="ml-1 sm:ml-2">
                        ({billingHistoryMeta.from}-{billingHistoryMeta.to} of {billingHistoryMeta.total})
                      </span>
                    )}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {billingHistory.map((item) => (
                      <div key={item.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3 rounded-lg border border-border/50">
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-sm break-words">{item.plan?.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {new Date(item.start_date).toLocaleDateString()} - {new Date(item.end_date).toLocaleDateString()}
                          </div>
                        </div>
                        <Badge variant={item.is_active ? "default" : "secondary"} className="self-start sm:self-auto text-xs">
                          {item.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </div>
                    ))}
                  </div>
                  
                  {/* Pagination Controls */}
                  {billingHistoryMeta && billingHistoryMeta.last_page > 1 && (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-6 pt-4 border-t">
                      <div className="text-xs sm:text-sm text-muted-foreground">
                        Page {billingHistoryMeta.current_page} of {billingHistoryMeta.last_page}
                      </div>
                      <div className="flex gap-2 w-full sm:w-auto">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => loadBillingHistory(billingHistoryPage - 1)}
                          disabled={billingHistoryPage <= 1 || billingHistoryLoading}
                          className="flex-1 sm:flex-initial text-xs"
                        >
                          <ChevronLeft className="h-4 w-4 sm:mr-1" />
                          <span className="hidden sm:inline">Previous</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => loadBillingHistory(billingHistoryPage + 1)}
                          disabled={billingHistoryPage >= billingHistoryMeta.last_page || billingHistoryLoading}
                          className="flex-1 sm:flex-initial text-xs"
                        >
                          <span className="hidden sm:inline">Next</span>
                          <ChevronRight className="h-4 w-4 sm:ml-1" />
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="py-8 text-center text-sm text-muted-foreground">
                  No billing history found.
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
                  <CardDescription>Your saved payment methods</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {paymentMethods.map((method) => (
                      <div
                        key={method.id}
                        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3 rounded-lg border border-border/50"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-sm capitalize break-words">
                            {method.brand || method.type} {method.last_four || method.last4 ? `•••• ${method.last_four || method.last4}` : ""}
                          </div>
                          <div className="text-xs text-muted-foreground mt-0.5">
                            {method.exp_month && method.exp_year ? `Expires ${method.exp_month}/${method.exp_year}` : method.provider || method.type}
                            {method.is_default && " • Default"}
                          </div>
                        </div>
                        {method.is_default && (
                          <Badge variant="default" className="self-start sm:self-auto text-xs">Default</Badge>
                        )}
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardHeader>
                  <CardTitle>Payment Methods</CardTitle>
                  <CardDescription>Manage your payment methods</CardDescription>
                </CardHeader>
                <CardContent className="py-8">
                  <div className="text-center space-y-4">
                    <p className="text-sm text-muted-foreground">
                      No payment methods saved.
                    </p>
                    <div className="space-y-2">
                      <p className="text-xs text-muted-foreground font-medium">Available payment methods:</p>
                      <div className="flex flex-wrap gap-2 justify-center">
                        <Badge variant="outline">Stripe</Badge>
                        <Badge variant="outline">Chapa</Badge>
                        <Badge variant="outline">Telebirr</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-2">
                        Payment methods will be saved automatically when you make a payment.
                      </p>
                    </div>
                  </div>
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
