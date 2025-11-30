/**
 * Billing, Plans, Subscriptions, Usage, and Payments API
 */

import { apiFetch, getStoredUser, getAccessToken } from "./api-client";
import { getUserRegion } from "./config";
import { isUserLoggedIn } from "./auth-state";

// ==================== PLANS ====================

export interface Plan {
  id: number;
  name: string;
  monthly_price: number;
  currency: string;
  region: string;
  max_tokens: number;
  daily_message_limit: number;
  ads_enabled: boolean;
  is_default?: boolean;
  description?: string;
  image_url?: string;
  tag?: string;
  trial_days?: number;
  billing_cycle?: "monthly" | "yearly";
  engine_id?: number;
  badge?: string;
  engine?: {
    name: string;
    provider: string;
    max_tokens: number;
    price_per_1k: number;
    is_vision_support: boolean;
  };
}

export interface PlansResponse {
  region: string;
  currency: string;
  plans: Plan[];
}

export async function getAllPlans(opts?: {
  price_min?: number;
  price_max?: number;
  features?: string;
}): Promise<PlansResponse> {
  const region = getUserRegion();
  const params = new URLSearchParams();
  if (opts?.price_min) params.append("price_min", opts.price_min.toString());
  if (opts?.price_max) params.append("price_max", opts.price_max.toString());
  if (opts?.features) params.append("features", opts.features);
  const query = params.toString();
  // Plans endpoint requires authentication (🔐 Authenticated Only)
  return apiFetch<PlansResponse>(`/${region}/plans${query ? `?${query}` : ""}`, {
    method: "GET",
    auth: true, // Always requires authentication
  });
}

export async function getPlan(planId: number): Promise<Plan> {
  const region = getUserRegion();
  // Plans endpoint requires authentication (🔐 Authenticated Only)
  return apiFetch<Plan>(`/${region}/plans/${planId}`, {
    method: "GET",
    auth: true, // Always requires authentication
  });
}

export async function comparePlans(planIds: number[]): Promise<{ plans: Plan[] }> {
  const region = getUserRegion();
  // Plans endpoint requires authentication (🔐 Authenticated Only)
  return apiFetch<{ plans: Plan[] }>(`/${region}/plans/compare`, {
    method: "POST",
    body: { plan_ids: planIds },
    auth: true, // Always requires authentication
  });
}

// ==================== SUBSCRIPTIONS ====================

export interface Subscription {
  id: number;
  user_id: number;
  plan_id: number;
  start_date: string;
  end_date: string;
  tokens_used: number;
  is_active: boolean;
  auto_renew: boolean;
  tokens_available: number;
  plan?: Plan;
}

export interface CreateSubscriptionResponse {
  message: string;
  subscription?: Subscription;
  payment?: {
    id: number;
    reference: string;
    amount: number;
    currency: string;
    provider: string;
    status: string;
    checkout_url: string;
  };
}

export async function createSubscription(planId: number, paymentMethod?: string): Promise<CreateSubscriptionResponse> {
  const region = getUserRegion();
  return apiFetch<CreateSubscriptionResponse>(`/${region}/subscribe`, {
    method: "POST",
    body: {
      plan_id: planId,
      ...(paymentMethod && { payment_method: paymentMethod }),
    },
  });
}

export async function getCurrentSubscription(): Promise<Subscription> {
  const region = getUserRegion();
  return apiFetch<Subscription>(`/${region}/subscription`, { method: "GET" });
}

export async function hasSubscription(): Promise<{ has_subscription: boolean; subscription_id?: number; plan_name?: string }> {
  const region = getUserRegion();
  return apiFetch<{ has_subscription: boolean; subscription_id?: number; plan_name?: string }>(
    `/${region}/user/has-subscription`,
    { method: "GET" }
  );
}

export interface PaginatedResponse<T> {
  data: T[];
  links: {
    first: string | null;
    last: string | null;
    prev: string | null;
    next: string | null;
  };
  meta: {
    current_page: number;
    from: number;
    last_page: number;
    per_page: number;
    to: number;
    total: number;
  };
}

export async function getAllSubscriptions(opts?: { per_page?: number; page?: number }): Promise<PaginatedResponse<Subscription>> {
  const region = getUserRegion();
  const params = new URLSearchParams();
  if (opts?.per_page) params.append("per_page", opts.per_page.toString());
  if (opts?.page) params.append("page", opts.page.toString());
  const query = params.toString();
  return apiFetch<PaginatedResponse<Subscription>>(`/${region}/subscriptions${query ? `?${query}` : ""}`, {
    method: "GET",
  });
}

export async function getSubscription(subscriptionId: number): Promise<Subscription> {
  const region = getUserRegion();
  return apiFetch<Subscription>(`/${region}/subscriptions/${subscriptionId}`, { method: "GET" });
}

export async function updateSubscription(
  subscriptionId: number,
  opts: { auto_renew?: boolean; payment_method?: string }
): Promise<Subscription> {
  const region = getUserRegion();
  return apiFetch<Subscription>(`/${region}/subscriptions/${subscriptionId}`, {
    method: "PUT",
    body: opts,
  });
}

export async function cancelSubscription(subscriptionId: number): Promise<{ message: string }> {
  const region = getUserRegion();
  return apiFetch<{ message: string }>(`/${region}/subscriptions/${subscriptionId}`, { method: "DELETE" });
}

export interface RenewalStatus {
  auto_renew: boolean;
  next_renewal_date: string;
  grace_period_ends_at: string | null;
  payment_failure_count: number;
}

export async function getRenewalStatus(): Promise<RenewalStatus> {
  const region = getUserRegion();
  return apiFetch<RenewalStatus>(`/${region}/subscriptions/renewal-status`, { method: "GET" });
}

export async function renewSubscription(subscriptionId: number): Promise<{ message: string }> {
  const region = getUserRegion();
  return apiFetch<{ message: string }>(`/${region}/subscriptions/${subscriptionId}/renew`, { method: "POST" });
}

export async function getUpgradeOptions(): Promise<Plan[]> {
  const region = getUserRegion();
  return apiFetch<Plan[]>(`/${region}/subscriptions/upgrade-options`, { method: "GET" });
}

export async function getDowngradeOptions(): Promise<Plan[]> {
  const region = getUserRegion();
  return apiFetch<Plan[]>(`/${region}/subscriptions/downgrade-options`, { method: "GET" });
}

export async function getPaymentFailureHistory(): Promise<{ data: Payment[] }> {
  const region = getUserRegion();
  return apiFetch<{ data: Payment[] }>(`/${region}/subscriptions/payment-failure-history`, { method: "GET" });
}

// ==================== TOKEN USAGE ====================

export interface TokenUsage {
  id: number;
  user_id: number;
  subscription_id: number;
  engine_id: number;
  tokens_used: number;
  cost: number;
  created_at: string;
}

export async function getUsageLogs(opts?: {
  date_from?: string;
  date_to?: string;
  per_page?: number;
  page?: number;
}): Promise<PaginatedResponse<TokenUsage>> {
  const region = getUserRegion();
  const params = new URLSearchParams();
  if (opts?.date_from) params.append("date_from", opts.date_from);
  if (opts?.date_to) params.append("date_to", opts.date_to);
  if (opts?.per_page) params.append("per_page", opts.per_page.toString());
  if (opts?.page) params.append("page", opts.page.toString());
  const query = params.toString();
  return apiFetch<PaginatedResponse<TokenUsage>>(`/${region}/token-usage${query ? `?${query}` : ""}`, {
    method: "GET",
  });
}

export interface UsageStats {
  total_tokens_used: number;
  total_token_quota: number;
  daily_messages_used: number;
  daily_message_limit: number;
  ads_enabled: boolean;
}

export async function getUsageStats(): Promise<UsageStats> {
  const region = getUserRegion();
  return apiFetch<UsageStats>(`/${region}/token-usage/stats`, { method: "GET" });
}

export interface DailyUsage {
  date: string;
  tokens: number;
  messages: number;
}

export async function getDailyUsage(): Promise<DailyUsage[]> {
  const region = getUserRegion();
  return apiFetch<DailyUsage[]>(`/${region}/token-usage/daily`, { method: "GET" });
}

export interface WeeklyUsage {
  week: string;
  tokens: number;
  messages: number;
}

export async function getWeeklyUsage(): Promise<WeeklyUsage[]> {
  const region = getUserRegion();
  return apiFetch<WeeklyUsage[]>(`/${region}/token-usage/weekly`, { method: "GET" });
}

export interface MonthlyUsage {
  month: string;
  tokens: number;
  messages: number;
}

export async function getMonthlyUsage(): Promise<MonthlyUsage[]> {
  const region = getUserRegion();
  return apiFetch<MonthlyUsage[]>(`/${region}/token-usage/monthly`, { method: "GET" });
}

export interface UsageAnalytics {
  total_tokens: number;
  total_messages: number;
  average_tokens_per_message: number;
  peak_usage_day: string;
  trend: "increasing" | "decreasing" | "stable";
  projected_monthly_usage: number;
}

export async function getUsageAnalytics(): Promise<UsageAnalytics> {
  const region = getUserRegion();
  return apiFetch<UsageAnalytics>(`/${region}/token-usage/analytics`, { method: "GET" });
}

export interface QuotaStatus {
  tokens_used: number;
  max_tokens: number;
  tokens_remaining: number;
  percentage_used: number;
  daily_messages_used: number;
  daily_message_limit: number;
  days_remaining: number;
  status_message: string;
  is_quota_exceeded: boolean;
}

export async function getQuotaStatus(): Promise<QuotaStatus> {
  const region = getUserRegion();
  return apiFetch<QuotaStatus>(`/${region}/token-usage/quota-status`, { method: "GET" });
}

export async function exportUsageData(opts?: {
  format?: "csv" | "json";
  date_from?: string;
  date_to?: string;
}): Promise<Blob | unknown> {
  const region = getUserRegion();
  const params = new URLSearchParams();
  if (opts?.format) params.append("format", opts.format);
  if (opts?.date_from) params.append("date_from", opts.date_from);
  if (opts?.date_to) params.append("date_to", opts.date_to);
  const query = params.toString();
  return apiFetch(`/${region}/token-usage/export${query ? `?${query}` : ""}`, {
    method: "GET",
    rawBody: true,
  });
}

// ==================== BILLING ====================

export interface BillingHistoryItem {
  id: number;
  plan: {
    name: string;
    monthly_price: number;
  };
  start_date: string;
  end_date: string;
  is_active: boolean;
}

export interface BillingHistory {
  history: BillingHistoryItem[];
}

export async function getCurrentBilling(): Promise<Subscription> {
  const region = getUserRegion();
  return apiFetch<Subscription>(`/${region}/billing/current`, { method: "GET" });
}

export async function getBillingHistory(): Promise<BillingHistory> {
  const region = getUserRegion();
  return apiFetch<BillingHistory>(`/${region}/billing/history`, { method: "GET" });
}

export interface UsageSummary {
  plan: string;
  tokens_used: number;
  tokens_limit: number;
  remaining: number;
}

export async function getUsageSummary(): Promise<UsageSummary> {
  const region = getUserRegion();
  return apiFetch<UsageSummary>(`/${region}/billing/usage`, { method: "GET" });
}

export async function toggleAutoRenew(): Promise<{ message: string; auto_renew: boolean }> {
  const region = getUserRegion();
  return apiFetch<{ message: string; auto_renew: boolean }>(`/${region}/billing/toggle-renew`, { method: "POST" });
}

// ==================== INVOICES ====================

export async function getInvoices(opts?: { per_page?: number; page?: number }): Promise<PaginatedResponse<Payment>> {
  const region = getUserRegion();
  const params = new URLSearchParams();
  if (opts?.per_page) params.append("per_page", opts.per_page.toString());
  if (opts?.page) params.append("page", opts.page.toString());
  const query = params.toString();
  return apiFetch<PaginatedResponse<Payment>>(`/${region}/billing/invoices${query ? `?${query}` : ""}`, {
    method: "GET",
  });
}

export async function getInvoice(invoiceId: number): Promise<Payment> {
  const region = getUserRegion();
  return apiFetch<Payment>(`/${region}/billing/invoices/${invoiceId}`, { method: "GET" });
}

export interface UpcomingCharge {
  next_charge_date: string;
  amount: number;
  currency: string;
  plan_name: string;
}

export async function getUpcomingCharges(): Promise<UpcomingCharge> {
  const region = getUserRegion();
  return apiFetch<UpcomingCharge>(`/${region}/billing/upcoming-charges`, { method: "GET" });
}

// ==================== PAYMENT METHODS ====================

export interface PaymentMethod {
  id: number;
  type: string;
  last4: string;
  brand: string;
  exp_month: number;
  exp_year: number;
  is_default: boolean;
}

export interface PaymentMethodsResponse {
  payment_methods: PaymentMethod[];
}

export async function getPaymentMethods(): Promise<PaymentMethodsResponse> {
  const region = getUserRegion();
  return apiFetch<PaymentMethodsResponse>(`/${region}/billing/payment-methods`, { method: "GET" });
}

export async function addPaymentMethod(payload: {
  provider: string;
  payment_method_id: string;
  is_default?: boolean;
}): Promise<{ message: string; payment_method: PaymentMethod }> {
  const region = getUserRegion();
  return apiFetch<{ message: string; payment_method: PaymentMethod }>(`/${region}/billing/payment-methods`, {
    method: "POST",
    body: payload,
  });
}

export async function removePaymentMethod(paymentMethodId: number): Promise<{ message: string }> {
  const region = getUserRegion();
  return apiFetch<{ message: string }>(`/${region}/billing/payment-methods/${paymentMethodId}`, {
    method: "DELETE",
  });
}

export async function setDefaultPaymentMethod(paymentMethodId: number): Promise<{ message: string }> {
  const region = getUserRegion();
  return apiFetch<{ message: string }>(`/${region}/billing/payment-methods/${paymentMethodId}/default`, {
    method: "PUT",
  });
}

// ==================== BILLING ADDRESS ====================

export interface BillingAddress {
  address_line1: string;
  address_line2?: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
}

export async function getBillingAddress(): Promise<BillingAddress> {
  const region = getUserRegion();
  return apiFetch<BillingAddress>(`/${region}/billing/address`, { method: "GET" });
}

export async function updateBillingAddress(address: BillingAddress): Promise<{ message: string }> {
  const region = getUserRegion();
  return apiFetch<{ message: string }>(`/${region}/billing/address`, {
    method: "PUT",
    body: address,
  });
}

// ==================== TAX INFORMATION ====================

export interface TaxInformation {
  tax_id: string;
  tax_name: string;
  rate?: number;
}

export async function getTaxInformation(): Promise<TaxInformation> {
  const region = getUserRegion();
  return apiFetch<TaxInformation>(`/${region}/billing/tax-information`, { method: "GET" });
}

export async function updateTaxInformation(taxInfo: { tax_id: string; tax_name: string }): Promise<{ message: string }> {
  const region = getUserRegion();
  return apiFetch<{ message: string }>(`/${region}/billing/tax-information`, {
    method: "PUT",
    body: taxInfo,
  });
}

// ==================== PAYMENTS ====================

export interface Payment {
  id: number;
  reference: string;
  user_id?: number;
  amount: number;
  currency: string;
  provider: string;
  status: "pending" | "success" | "failed" | "refunded";
  transaction_id?: string;
  checkout_url?: string;
  metadata?: Record<string, unknown>;
  created_at: string;
  updated_at?: string;
}

export interface CreatePaymentPayload {
  plan_id?: number;
  amount?: number;
  currency?: string;
  provider?: string;
  description?: string;
  success_url?: string;
  cancel_url?: string;
  return_url?: string;
}

export interface CreatePaymentResponse {
  message: string;
  payment: Payment;
}

export async function createPayment(payload: CreatePaymentPayload): Promise<CreatePaymentResponse> {
  const region = getUserRegion();
  return apiFetch<CreatePaymentResponse>(`/${region}/payments/create`, {
    method: "POST",
    body: payload,
  });
}

export async function getPaymentStatus(reference: string): Promise<{ payment: Payment }> {
  const region = getUserRegion();
  return apiFetch<{ payment: Payment }>(`/${region}/payments/status?reference=${encodeURIComponent(reference)}`, {
    method: "GET",
  });
}

export async function verifyPayment(reference: string): Promise<{ message: string; payment: Payment }> {
  const region = getUserRegion();
  return apiFetch<{ message: string; payment: Payment }>(`/${region}/payments/verify`, {
    method: "POST",
    body: { reference },
  });
}

export async function getPaymentHistory(opts?: {
  status?: "pending" | "success" | "failed" | "refunded";
  provider?: string;
  date_from?: string;
  date_to?: string;
  amount_min?: number;
  amount_max?: number;
  per_page?: number;
  page?: number;
}): Promise<PaginatedResponse<Payment>> {
  const region = getUserRegion();
  const params = new URLSearchParams();
  if (opts?.status) params.append("status", opts.status);
  if (opts?.provider) params.append("provider", opts.provider);
  if (opts?.date_from) params.append("date_from", opts.date_from);
  if (opts?.date_to) params.append("date_to", opts.date_to);
  if (opts?.amount_min) params.append("amount_min", opts.amount_min.toString());
  if (opts?.amount_max) params.append("amount_max", opts.amount_max.toString());
  if (opts?.per_page) params.append("per_page", opts.per_page.toString());
  if (opts?.page) params.append("page", opts.page.toString());
  const query = params.toString();
  return apiFetch<PaginatedResponse<Payment>>(`/${region}/payments/history${query ? `?${query}` : ""}`, {
    method: "GET",
  });
}

export async function getPayment(paymentId: number): Promise<Payment> {
  const region = getUserRegion();
  return apiFetch<Payment>(`/${region}/payments/${paymentId}`, { method: "GET" });
}

export async function retryPayment(paymentId: number): Promise<{ message: string }> {
  const region = getUserRegion();
  return apiFetch<{ message: string }>(`/${region}/payments/${paymentId}/retry`, { method: "POST" });
}

export async function cancelPayment(paymentId: number): Promise<{ message: string }> {
  const region = getUserRegion();
  return apiFetch<{ message: string }>(`/${region}/payments/${paymentId}/cancel`, { method: "POST" });
}

export async function requestRefund(paymentId: number, opts?: { amount?: number; reason?: string }): Promise<{
  message: string;
  refund: {
    id: number;
    amount: number;
    status: string;
  };
}> {
  const region = getUserRegion();
  return apiFetch<{ message: string; refund: { id: number; amount: number; status: string } }>(
    `/${region}/payments/${paymentId}/refund`,
    {
      method: "POST",
      body: opts || {},
    }
  );
}

export async function getRefundStatus(paymentId: number): Promise<{
  refunded: boolean;
  refund_amount: number;
  refund_date: string;
  status: string;
}> {
  const region = getUserRegion();
  return apiFetch<{ refunded: boolean; refund_amount: number; refund_date: string; status: string }>(
    `/${region}/payments/${paymentId}/refund-status`,
    { method: "GET" }
  );
}

export async function downloadReceipt(paymentId: number): Promise<Blob> {
  const region = getUserRegion();
  return apiFetch<Blob>(`/${region}/payments/${paymentId}/receipt`, {
    method: "GET",
    rawBody: true,
  });
}

export interface PaymentSummary {
  total_payments: number;
  total_amount: number;
  successful_payments: number;
  failed_payments: number;
  pending_payments: number;
  total_refunded: number;
}

export async function getPaymentSummary(): Promise<PaymentSummary> {
  const region = getUserRegion();
  return apiFetch<PaymentSummary>(`/${region}/payments/summary`, { method: "GET" });
}

export interface UpcomingPayment {
  date: string;
  amount: number;
  currency: string;
  plan_name: string;
  auto_renew: boolean;
}

export interface UpcomingPaymentsResponse {
  upcoming: UpcomingPayment[];
}

export async function getUpcomingPayments(): Promise<UpcomingPaymentsResponse> {
  const region = getUserRegion();
  return apiFetch<UpcomingPaymentsResponse>(`/${region}/payments/upcoming`, { method: "GET" });
}
