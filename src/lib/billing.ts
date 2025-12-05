/**
 * Billing, Plans, Subscriptions, Usage, and Payments API
 */

import { apiFetch, getStoredUser, getAccessToken } from "./api-client";
import { getUserRegion, buildApiUrl } from "./config";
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
  user_id?: number;
  plan_id?: number;
  start_date: string;
  end_date: string;
  tokens_used: number;
  is_active: boolean;
  auto_renew?: boolean;
  tokens_available: number;
  days_left?: number;
  is_expired?: boolean;
  plan?: Plan;
  engine?: {
    name: string;
    provider: string;
    max_tokens: number;
    price_per_1k: number;
    is_vision_support: boolean;
  };
}

// Response for free plan subscription
export interface FreeSubscriptionResponse {
  message: string;
  subscription: Subscription;
}

// Response for paid plan subscription
export interface PaidSubscriptionResponse {
  payment_method: string;
  payment_id: number;
  reference: string;
  checkout_url: string;
  subscription_id: number;
  status: string;
}

export type CreateSubscriptionResponse = FreeSubscriptionResponse | PaidSubscriptionResponse;

export async function createSubscription(planId: number, paymentMethod?: string): Promise<CreateSubscriptionResponse> {
  const region = getUserRegion();
  const response = await apiFetch<FreeSubscriptionResponse | PaidSubscriptionResponse>(`/${region}/subscribe`, {
    method: "POST",
    body: {
      plan_id: planId,
      ...(paymentMethod && { payment_method: paymentMethod }),
    },
  });
  
  // Type guard to check if it's a paid subscription response
  if ("payment_method" in response && "checkout_url" in response) {
    return response as PaidSubscriptionResponse;
  }
  return response as FreeSubscriptionResponse;
}

export interface CurrentSubscriptionResponse {
  subscription: Subscription | null;
  plan?: Plan & { is_guest_mode?: boolean };
}

export async function getCurrentSubscription(): Promise<Subscription | null> {
  const region = getUserRegion();
  const response = await apiFetch<Subscription | CurrentSubscriptionResponse>(`/${region}/subscription`, { method: "GET" });
  
  // Handle case where API returns subscription directly (active subscription)
  if ("id" in response && "start_date" in response) {
    return response as Subscription;
  }
  
  // Handle case where API returns { subscription: null, plan: {...} } (no active subscription)
  if ("subscription" in response) {
    return response.subscription;
  }
  
  return null;
}

export interface HasSubscriptionResponse {
  has_active_subscription: boolean;
  is_vision_support: boolean;
}

export async function hasSubscription(): Promise<HasSubscriptionResponse> {
  const region = getUserRegion();
  return apiFetch<HasSubscriptionResponse>(`/${region}/user/has-subscription`, { method: "GET" });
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

export interface CancelSubscriptionResponse {
  message: string;
  subscription: Subscription;
}

export async function cancelSubscription(subscriptionId: number): Promise<CancelSubscriptionResponse> {
  const region = getUserRegion();
  return apiFetch<CancelSubscriptionResponse>(`/${region}/subscriptions/${subscriptionId}`, { method: "DELETE" });
}

export interface RenewalStatus {
  subscription_id: number;
  auto_renew: boolean;
  next_renewal_date: string;
  days_until_renewal: number;
  payment_method: string;
  payment_method_status: string;
  grace_period_ends_at: string | null;
  payment_failure_count: number;
}

export async function getRenewalStatus(): Promise<RenewalStatus> {
  const region = getUserRegion();
  return apiFetch<RenewalStatus>(`/${region}/subscriptions/renewal-status`, { method: "GET" });
}

export interface RenewSubscriptionResponse {
  message: string;
  subscription: Subscription;
}

export async function renewSubscription(subscriptionId: number): Promise<RenewSubscriptionResponse> {
  const region = getUserRegion();
  return apiFetch<RenewSubscriptionResponse>(`/${region}/subscriptions/${subscriptionId}/renew`, { method: "POST" });
}

export interface UpgradeOptionsResponse {
  current_plan: {
    id: number;
    name: string;
    monthly_price: number;
  };
  upgrade_options: Plan[];
}

export interface DowngradeOptionsResponse {
  current_plan: {
    id: number;
    name: string;
    monthly_price: number;
  };
  downgrade_options: Plan[];
}

export async function getUpgradeOptions(): Promise<UpgradeOptionsResponse> {
  const region = getUserRegion();
  return apiFetch<UpgradeOptionsResponse>(`/${region}/subscriptions/upgrade-options`, { method: "GET" });
}

export async function getDowngradeOptions(): Promise<DowngradeOptionsResponse> {
  const region = getUserRegion();
  return apiFetch<DowngradeOptionsResponse>(`/${region}/subscriptions/downgrade-options`, { method: "GET" });
}

export interface PaymentFailureHistory {
  subscription_id: number;
  payment_failure_count: number;
  grace_period_ends_at: string | null;
  is_in_grace_period: boolean;
  has_grace_period_expired: boolean;
}

export async function getPaymentFailureHistory(): Promise<PaymentFailureHistory> {
  const region = getUserRegion();
  return apiFetch<PaymentFailureHistory>(`/${region}/subscriptions/payment-failure-history`, { method: "GET" });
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

export interface DailyUsageItem {
  date: string;
  tokens_used: number;
  messages_count: number;
}

export interface DailyUsageResponse {
  daily_usage: DailyUsageItem[];
}

export interface DailyUsage {
  date: string;
  tokens: number;
  messages: number;
}

export async function getDailyUsage(): Promise<DailyUsage[]> {
  const region = getUserRegion();
  const response = await apiFetch<DailyUsageResponse>(`/${region}/token-usage/daily`, { method: "GET" });
  // Transform API response to match existing interface for backward compatibility
  return response.daily_usage.map((item) => ({
    date: item.date,
    tokens: item.tokens_used,
    messages: item.messages_count,
  }));
}

export interface WeeklyUsageItem {
  week_start: string;
  week_end: string;
  tokens_used: number;
  messages_count: number;
}

export interface WeeklyUsageResponse {
  weekly_usage: WeeklyUsageItem[];
}

export interface WeeklyUsage {
  week: string;
  tokens: number;
  messages: number;
}

export async function getWeeklyUsage(): Promise<WeeklyUsage[]> {
  const region = getUserRegion();
  const response = await apiFetch<WeeklyUsageResponse>(`/${region}/token-usage/weekly`, { method: "GET" });
  // Transform API response to match existing interface for backward compatibility
  return response.weekly_usage.map((item) => ({
    week: `${item.week_start} - ${item.week_end}`,
    tokens: item.tokens_used,
    messages: item.messages_count,
  }));
}

export interface MonthlyUsageItem {
  month: string;
  month_name: string;
  tokens_used: number;
  messages_count: number;
}

export interface MonthlyUsageResponse {
  monthly_usage: MonthlyUsageItem[];
}

export interface MonthlyUsage {
  month: string;
  tokens: number;
  messages: number;
}

export async function getMonthlyUsage(): Promise<MonthlyUsage[]> {
  const region = getUserRegion();
  const response = await apiFetch<MonthlyUsageResponse>(`/${region}/token-usage/monthly`, { method: "GET" });
  // Transform API response to match existing interface for backward compatibility
  return response.monthly_usage.map((item) => ({
    month: item.month,
    tokens: item.tokens_used,
    messages: item.messages_count,
  }));
}

export interface TokensOverTime {
  date: string;
  tokens: number;
}

export interface PeakHour {
  hour: number;
  messages_count: number;
}

export interface UsageAnalyticsResponse {
  tokens_over_time: TokensOverTime[];
  peak_hours: PeakHour[];
}

export interface UsageAnalytics {
  total_tokens: number;
  total_messages: number;
  average_tokens_per_message: number;
  peak_usage_day: string;
  trend: "increasing" | "decreasing" | "stable";
  projected_monthly_usage: number;
  // Add API response fields
  tokens_over_time?: TokensOverTime[];
  peak_hours?: PeakHour[];
}

export async function getUsageAnalytics(): Promise<UsageAnalytics> {
  const region = getUserRegion();
  const response = await apiFetch<UsageAnalyticsResponse>(`/${region}/token-usage/analytics`, { method: "GET" });
  
  // Ensure arrays exist and are not null/undefined
  const tokensOverTime = response.tokens_over_time || [];
  const peakHours = response.peak_hours || [];
  
  // Calculate aggregated stats from tokens_over_time
  const totalTokens = tokensOverTime.reduce((sum, item) => sum + (item?.tokens || 0), 0);
  const totalMessages = peakHours.reduce((sum, item) => sum + (item?.messages_count || 0), 0);
  const avgTokensPerMessage = totalMessages > 0 ? totalTokens / totalMessages : 0;
  
  // Find peak usage day
  const peakDay = tokensOverTime.length > 0
    ? tokensOverTime.reduce((max, item) => 
        (item?.tokens || 0) > (max?.tokens || 0) ? item : max, 
        tokensOverTime[0] || { date: "", tokens: 0 }
      )
    : { date: "", tokens: 0 };
  
  // Calculate trend (simplified - compare first half vs second half)
  let trend: "increasing" | "decreasing" | "stable" = "stable";
  if (tokensOverTime.length > 1) {
    const midPoint = Math.floor(tokensOverTime.length / 2);
    const firstHalf = tokensOverTime.slice(0, midPoint).reduce((sum, item) => sum + (item?.tokens || 0), 0);
    const secondHalf = tokensOverTime.slice(midPoint).reduce((sum, item) => sum + (item?.tokens || 0), 0);
    trend = 
      firstHalf > 0 && secondHalf > firstHalf * 1.1 ? "increasing" :
      firstHalf > 0 && secondHalf < firstHalf * 0.9 ? "decreasing" : "stable";
  }
  
  // Project monthly usage (average daily * 30)
  const avgDaily = tokensOverTime.length > 0 
    ? totalTokens / tokensOverTime.length 
    : 0;
  const projectedMonthly = avgDaily * 30;
  
  return {
    total_tokens: totalTokens,
    total_messages: totalMessages,
    average_tokens_per_message: avgTokensPerMessage,
    peak_usage_day: peakDay?.date || "",
    trend,
    projected_monthly_usage: projectedMonthly,
    tokens_over_time: tokensOverTime,
    peak_hours: peakHours,
  };
}

export interface QuotaStatusResponse {
  subscription_id: number;
  plan: {
    id: number;
    name: string;
    max_tokens: number;
    daily_message_limit: number;
  };
  tokens: {
    used: number;
    quota: number;
    remaining: number;
    percentage_used: number;
    percentage_remaining: number;
  };
  messages: {
    used_today: number;
    limit: number;
    remaining: number;
    percentage_used: number;
    percentage_remaining: number;
  };
  subscription: {
    days_remaining: number;
    is_active: boolean;
    is_expired: boolean;
  };
  warnings: string[];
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
  // Additional fields from API
  subscription_id?: number;
  plan?: {
    id: number;
    name: string;
    max_tokens: number;
    daily_message_limit: number;
  };
  warnings?: string[];
}

export async function getQuotaStatus(): Promise<QuotaStatus> {
  const region = getUserRegion();
  const response = await apiFetch<QuotaStatusResponse>(`/${region}/token-usage/quota-status`, { method: "GET" });
  
  // Ensure nested objects exist with safe defaults
  const tokens = response.tokens || { used: 0, quota: 0, remaining: 0, percentage_used: 0, percentage_remaining: 100 };
  const messages = response.messages || { used_today: 0, limit: 0, percentage_used: 0 };
  const subscription = response.subscription || { days_remaining: 0 };
  const warnings = response.warnings || [];
  
  // Transform nested structure to flat structure for backward compatibility
  const isQuotaExceeded = (tokens.percentage_used || 0) >= 100 || (messages.percentage_used || 0) >= 100;
  const statusMessage = isQuotaExceeded 
    ? "Quota exceeded. Please upgrade your plan."
    : warnings.length > 0
    ? warnings.join(". ")
    : "Quota status normal";
  
  return {
    tokens_used: tokens.used || 0,
    max_tokens: tokens.quota || 0,
    tokens_remaining: tokens.remaining || 0,
    percentage_used: tokens.percentage_used || 0,
    daily_messages_used: messages.used_today || 0,
    daily_message_limit: messages.limit || 0,
    days_remaining: subscription.days_remaining || 0,
    status_message: statusMessage,
    is_quota_exceeded: isQuotaExceeded,
    subscription_id: response.subscription_id,
    plan: response.plan,
    warnings: warnings,
  };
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
  meta?: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number;
    to: number;
  };
}

export async function getCurrentBilling(): Promise<Subscription> {
  const region = getUserRegion();
  return apiFetch<Subscription>(`/${region}/billing/current`, { method: "GET" });
}

export async function getBillingHistory(opts?: { per_page?: number; page?: number }): Promise<PaginatedResponse<BillingHistoryItem> | BillingHistory> {
  const region = getUserRegion();
  const params = new URLSearchParams();
  if (opts?.per_page) params.append("per_page", opts.per_page.toString());
  if (opts?.page) params.append("page", opts.page.toString());
  const query = params.toString();
  const response = await apiFetch<PaginatedResponse<BillingHistoryItem> | BillingHistory>(`/${region}/billing/history${query ? `?${query}` : ""}`, { method: "GET" });
  
  // Handle API response format: { history: [...], meta: {...} }
  if ('history' in response && Array.isArray(response.history)) {
    // If meta exists in response, use it; otherwise create default meta for backward compatibility
    if (response.meta) {
      return {
        data: response.history,
        links: {
          first: null,
          last: null,
          prev: null,
          next: null,
        },
        meta: response.meta,
      };
    } else {
      // Backward compatibility: no meta means all items on one page
      return {
        data: response.history,
        links: {
          first: null,
          last: null,
          prev: null,
          next: null,
        },
        meta: {
          current_page: 1,
          from: 1,
          last_page: 1,
          per_page: response.history.length,
          to: response.history.length,
          total: response.history.length,
        },
      };
    }
  }
  
  return response as PaginatedResponse<BillingHistoryItem>;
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

export interface InvoiceLineItem {
  description: string;
  quantity: number;
  unit_price: number;
  total: number;
}

export interface Invoice {
  id: number;
  bill_id: number | null;
  subscription_id: number | null;
  invoice_number: string;
  plan_name: string;
  amount: number;
  currency: string;
  status: "paid" | "pending" | "cancelled" | "overdue";
  payment_status: "succeeded" | "pending" | "failed" | "unknown";
  due_date: string;
  paid_at: string | null;
  period_start: string;
  period_end: string;
  created_at: string;
  line_items?: InvoiceLineItem[];
}

export interface InvoiceListResponse {
  invoices: Invoice[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number;
    to: number;
  };
}

export async function getInvoices(opts?: { per_page?: number; page?: number }): Promise<InvoiceListResponse> {
  const region = getUserRegion();
  const params = new URLSearchParams();
  if (opts?.per_page) params.append("per_page", opts.per_page.toString());
  if (opts?.page) params.append("page", opts.page.toString());
  const query = params.toString();
  return apiFetch<InvoiceListResponse>(`/${region}/billing/invoices${query ? `?${query}` : ""}`, {
    method: "GET",
  });
}

export async function getInvoice(invoiceId: number): Promise<Invoice> {
  const region = getUserRegion();
  return apiFetch<Invoice>(`/${region}/billing/invoices/${invoiceId}`, { method: "GET" });
}

export async function downloadInvoice(invoiceId: number): Promise<Blob> {
  const region = getUserRegion();
  const token = getAccessToken();
  if (!token) {
    throw new Error("No access token available");
  }
  
  const apiUrl = buildApiUrl(`/${region}/billing/invoices/${invoiceId}/download`, region);
  
  const response = await fetch(apiUrl, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error(`Invoice not found. The invoice may have been deleted or you may not have permission to access it.`);
    }
    const errorText = await response.text().catch(() => response.statusText);
    throw new Error(`Failed to download invoice: ${errorText || response.statusText}`);
  }

  return response.blob();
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
  is_default: boolean;
  last_four: string | null;
  provider: string;
  // Optional fields that may be present for card-based methods
  last4?: string; // Legacy field for backward compatibility
  brand?: string;
  exp_month?: number;
  exp_year?: number;
}

export interface PaymentMethodsResponse {
  payment_methods: PaymentMethod[];
}

export async function getPaymentMethods(): Promise<PaymentMethodsResponse> {
  const region = getUserRegion();
  return apiFetch<PaymentMethodsResponse>(`/${region}/billing/payment-methods`, { method: "GET" });
}

export async function addPaymentMethod(payload: {
  payment_method: string; // "stripe", "chapa", or "telebirr"
  payment_details?: {
    card_last_four?: string;
    [key: string]: unknown;
  };
}): Promise<{ message: string; payment_method: string }> {
  const region = getUserRegion();
  return apiFetch<{ message: string; payment_method: string }>(`/${region}/billing/payment-methods`, {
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

export interface PollPaymentStatusOptions {
  maxAttempts?: number;
  interval?: number;
}

export interface PollPaymentStatusResult {
  success: boolean;
  payment: Payment;
  attempts: number;
}

/**
 * Poll payment status until it's no longer pending or max attempts reached
 */
export async function pollPaymentStatus(
  reference: string,
  options: PollPaymentStatusOptions = {}
): Promise<PollPaymentStatusResult> {
  const { maxAttempts = 15, interval = 2000 } = options;
  let attempts = 0;

  while (attempts < maxAttempts) {
    try {
      const { payment } = await getPaymentStatus(reference);
      
      // If payment is successful or failed, return immediately
      if (payment.status === "success" || payment.status === "failed") {
        return {
          success: payment.status === "success",
          payment,
          attempts: attempts + 1,
        };
      }
      
      // If still pending, wait and try again
      if (payment.status === "pending") {
        attempts++;
        if (attempts < maxAttempts) {
          await new Promise((resolve) => setTimeout(resolve, interval));
          continue;
        }
        // Max attempts reached, return pending status
        return {
          success: false,
          payment,
          attempts,
        };
      }
      
      // For any other status, return immediately
      return {
        success: payment.status === "success",
        payment,
        attempts: attempts + 1,
      };
    } catch (error) {
      attempts++;
      if (attempts >= maxAttempts) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, interval));
    }
  }

  // Should not reach here, but return error state
  throw new Error("Max polling attempts reached");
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

export interface RequestRefundResponse {
  message: string;
  payment: {
    id: number;
    status: string;
    refund_amount: number;
  };
}

export interface RequestRefundResult {
  message: string;
  refund: {
    id: number;
    amount: number;
    status: string;
  };
}

export async function requestRefund(paymentId: number, opts?: { amount?: number; reason?: string }): Promise<RequestRefundResult> {
  const region = getUserRegion();
  const response = await apiFetch<RequestRefundResponse>(`/${region}/payments/${paymentId}/refund`, {
    method: "POST",
    body: opts || {},
  });
  
  // Transform to match existing interface for backward compatibility
  return {
    message: response.message,
    refund: {
      id: response.payment.id,
      amount: response.payment.refund_amount,
      status: response.payment.status,
    },
  };
}

export interface RefundStatusResponse {
  payment_id: number;
  is_refunded: boolean;
  refund_status: string;
  refund_details: {
    amount: number;
    refunded_at: string;
    reason?: string;
  };
}

export interface RefundStatus {
  refunded: boolean;
  refund_amount: number;
  refund_date: string;
  status: string;
  // Additional fields from API
  payment_id?: number;
  reason?: string;
}

export async function getRefundStatus(paymentId: number): Promise<RefundStatus> {
  const region = getUserRegion();
  const response = await apiFetch<RefundStatusResponse>(`/${region}/payments/${paymentId}/refund-status`, {
    method: "GET",
  });
  
  // Transform to match existing interface for backward compatibility
  return {
    refunded: response.is_refunded,
    refund_amount: response.refund_details.amount,
    refund_date: response.refund_details.refunded_at,
    status: response.refund_status,
    payment_id: response.payment_id,
    reason: response.refund_details.reason,
  };
}

export interface PaymentReceipt {
  receipt_number: string;
  payment_id: number;
  reference: string;
  transaction_id?: string;
  amount: number;
  currency: string;
  provider: string;
  date: string;
  user: {
    name: string;
    email: string;
  };
}

export async function downloadReceipt(paymentId: number): Promise<PaymentReceipt> {
  const region = getUserRegion();
  return apiFetch<PaymentReceipt>(`/${region}/payments/${paymentId}/receipt`, {
    method: "GET",
  });
}

export interface PaymentSummary {
  total_spent: number;
  successful_count: number;
  failed_count: number;
  pending_count: number;
  last_payment_date: string;
  // Legacy fields for backward compatibility
  total_payments?: number;
  total_amount?: number;
  successful_payments?: number;
  failed_payments?: number;
  pending_payments?: number;
  total_refunded?: number;
}

export async function getPaymentSummary(): Promise<PaymentSummary> {
  const region = getUserRegion();
  const response = await apiFetch<{
    total_spent: number;
    successful_count: number;
    failed_count: number;
    pending_count: number;
    last_payment_date: string;
  }>(`/${region}/payments/summary`, { method: "GET" });
  
  // Add backward compatibility fields
  return {
    ...response,
    total_payments: response.successful_count + response.failed_count + response.pending_count,
    total_amount: response.total_spent,
    successful_payments: response.successful_count,
    failed_payments: response.failed_count,
    pending_payments: response.pending_count,
    total_refunded: 0, // Not provided by API, default to 0
  };
}

export interface UpcomingPaymentItem {
  subscription_id: number;
  plan_name: string;
  amount: number;
  currency: string;
  payment_date: string;
  payment_method: string;
  days_until_payment: number;
}

export interface UpcomingPaymentsResponse {
  upcoming_payments: UpcomingPaymentItem[];
}

export interface UpcomingPayment {
  date: string;
  amount: number;
  currency: string;
  plan_name: string;
  auto_renew: boolean;
  subscription_id?: number;
  payment_method?: string;
  days_until_payment?: number;
}

export async function getUpcomingPayments(): Promise<UpcomingPayment[]> {
  const region = getUserRegion();
  const response = await apiFetch<UpcomingPaymentsResponse>(`/${region}/payments/upcoming`, { method: "GET" });
  // Transform API response to match existing interface for backward compatibility
  return response.upcoming_payments.map((item) => ({
    date: item.payment_date,
    amount: item.amount,
    currency: item.currency,
    plan_name: item.plan_name,
    auto_renew: true, // Assume true if there's an upcoming payment
    subscription_id: item.subscription_id,
    payment_method: item.payment_method,
    days_until_payment: item.days_until_payment,
  }));
}

// ==================== BILLS ====================

export interface Bill {
  id: number;
  type: "renewal" | "renewal_failed";
  status: "pending" | "paid" | "overdue" | "cancelled";
  amount: number;
  currency: string;
  due_date: string;
  paid_at?: string | null;
  description: string;
  plan_name: string;
  subscription_id?: number;
  payment_id?: number | null;
  is_overdue: boolean;
  can_pay: boolean;
  days_until_due?: number;
  metadata?: {
    plan_id?: number;
    plan_name?: string;
    payment_method?: string;
    billing_cycle?: string;
    [key: string]: unknown;
  };
  created_at: string;
  updated_at?: string;
}

export interface PendingBillsResponse {
  pending_bills: Bill[];
}

export interface BillsResponse {
  bills: Bill[];
}

export interface BillResponse {
  bill: Bill;
}

export interface PayBillResponse {
  message: string;
  payment_id: number;
  payment_reference: string;
  checkout_url: string;
  bill_id: number;
}

/**
 * Get all pending bills that need payment
 */
export async function getPendingBills(): Promise<Bill[]> {
  const region = getUserRegion();
  const response = await apiFetch<PendingBillsResponse>(`/${region}/bills/pending`, {
    method: "GET",
    auth: true,
  });
  return response.pending_bills;
}

/**
 * Get all bills with optional status filter
 */
export async function getAllBills(status?: "pending" | "paid" | "overdue" | "cancelled"): Promise<Bill[]> {
  const region = getUserRegion();
  const params = new URLSearchParams();
  if (status) params.append("status", status);
  const query = params.toString();
  const response = await apiFetch<BillsResponse>(`/${region}/bills${query ? `?${query}` : ""}`, {
    method: "GET",
    auth: true,
  });
  return response.bills;
}

/**
 * Get detailed information about a specific bill
 */
export async function getBill(billId: number): Promise<Bill> {
  const region = getUserRegion();
  const response = await apiFetch<BillResponse>(`/${region}/bills/${billId}`, {
    method: "GET",
    auth: true,
  });
  return response.bill;
}

/**
 * Initiate payment for a bill
 */
export async function payBill(
  billId: number,
  paymentMethod?: string
): Promise<PayBillResponse> {
  const region = getUserRegion();
  const response = await apiFetch<PayBillResponse>(`/${region}/bills/${billId}/pay`, {
    method: "POST",
    body: paymentMethod ? { payment_method: paymentMethod } : {},
    auth: true,
  });
  return response;
}
