import { apiFetch, getStoredUser } from "./api-client";

export type Plan = {
  id: number | string;
  name: string;
  monthly_price: number;
  currency: string;
  region: string;
  max_tokens: number;
  daily_message_limit: number;
  ads_enabled: boolean;
  is_default: boolean;
  description: string;
  image_url?: string;
  tag?: string;
  trial_days: number;
  engine_id: number;
  badge?: string;
  engine?: {
    name: string;
    provider: string;
    max_tokens: number;
    price_per_1k: number;
    is_vision_support: boolean;
  };
};

export type PlansResponse = {
  region: "local" | "intl" | string;
  currency: string;
  plans: Plan[];
};

export type Subscription = {
  id: number | string;
  start_date: string;
  end_date: string;
  tokens_used: string | number;
  is_active: boolean;
  tokens_available: number;
  days_left: number;
  is_expired: boolean;
  plan: {
    name: string;
    monthly_price: string | number;
    max_tokens: string | number;
    daily_message_limit: string | number;
    ads_enabled: boolean;
  };
  engine: {
    name: string;
    provider: string;
    max_tokens: string | number;
    price_per_1k: string | number;
    is_vision_support: string | boolean;
  };
};

export async function listPlans(regionParam?: "local" | "intl" | string): Promise<PlansResponse> {
  const preferredRegion = (regionParam || getStoredUser()?.region || "local") as string;
  const tryRegions = Array.from(new Set([preferredRegion, "local", "intl"]));
  let lastErr: unknown = null;
  for (const region of tryRegions) {
    try {
      return await apiFetch<PlansResponse>(`/${region}/plans`, { method: "GET" });
    } catch (e: any) {
      lastErr = e;
      const msg = String(e?.message || "").toLowerCase();
      if (!msg.includes("invalid region")) {
        break;
      }
      // else fall through to next region
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Failed to load plans");
}

export async function createCheckoutSession(payload: {
  plan_id: string;
  success_url?: string;
  cancel_url?: string;
}): Promise<{ url: string }> {
  return apiFetch<{ url: string }, typeof payload>("/billing/checkout", {
    method: "POST",
    body: payload,
  });
}

export async function getSubscription(regionParam?: "local" | "intl" | string): Promise<Subscription | null> {
  const preferredRegion = (regionParam || getStoredUser()?.region || "local") as string;
  const tryRegions = Array.from(new Set([preferredRegion, "local", "intl"]));
  let lastErr: unknown = null;
  for (const region of tryRegions) {
    try {
      const res = await apiFetch<{ data: Subscription }>(`/${region}/subscription`, { method: "GET" });
      return res?.data ?? null;
    } catch (e: any) {
      lastErr = e;
      const msg = String(e?.message || "").toLowerCase();
      if (!msg.includes("invalid region")) {
        break;
      }
    }
  }
  if (String((lastErr as any)?.message || "").toLowerCase().includes("not found")) return null;
  throw lastErr instanceof Error ? lastErr : new Error("Failed to load subscription");
}

export async function openBillingPortal(payload?: {
  return_url?: string;
}): Promise<{ url: string }> {
  return apiFetch<{ url: string }, typeof payload>("/billing/portal", {
    method: "POST",
    body: payload || {},
  });
}

// Payment types
export type PaymentProvider = "stripe" | "chapa";
export type PaymentStatus = "pending" | "success" | "failed" | "refunded";

export type Payment = {
  id: number;
  reference: string;
  amount: number;
  currency: string;
  provider: PaymentProvider;
  status: PaymentStatus;
  checkout_url?: string;
  transaction_id?: string | null;
  created_at: string;
  updated_at?: string;
};

export type CreatePaymentRequest = {
  plan_id?: number | string;
  amount?: number;
  currency: string;
  provider: PaymentProvider;
  description?: string;
  success_url?: string;
  cancel_url?: string;
  return_url?: string;
};

export type CreatePaymentResponse = {
  message: string;
  payment: Payment;
};

export type PaymentStatusResponse = {
  payment: Payment;
};

export type VerifyPaymentRequest = {
  reference: string;
  provider?: PaymentProvider;
};

export type VerifyPaymentResponse = {
  verified: boolean;
  payment: Payment;
};

export type PaymentHistoryFilters = {
  status?: PaymentStatus;
  provider?: PaymentProvider;
  date_from?: string;
  date_to?: string;
};

export type PaymentHistoryResponse = {
  data: Payment[];
};

/**
 * Get the payment provider based on currency
 * USD -> stripe, ETB -> chapa
 */
function getProviderForCurrency(currency: string): PaymentProvider {
  const upperCurrency = currency.toUpperCase();
  if (upperCurrency === "ETB") {
    return "chapa";
  }
  return "stripe";
}

/**
 * Get the user's region, defaulting to "local"
 */
function getUserRegion(): string {
  return getStoredUser()?.region || "local";
}

/**
 * Create a new payment for a subscription or one-time payment
 */
export async function createPayment(
  payload: CreatePaymentRequest,
  regionParam?: "local" | "intl" | string
): Promise<CreatePaymentResponse> {
  const region = regionParam || getUserRegion();
  
  // Determine provider if not provided
  const provider = payload.provider || getProviderForCurrency(payload.currency);
  
  const requestBody: CreatePaymentRequest = {
    ...payload,
    provider,
  };

  return apiFetch<CreatePaymentResponse, CreatePaymentRequest>(
    `/${region}/payments/create`,
    {
      method: "POST",
      body: requestBody,
    }
  );
}

/**
 * Get payment status by reference
 */
export async function getPaymentStatus(
  reference: string,
  regionParam?: "local" | "intl" | string
): Promise<PaymentStatusResponse> {
  const region = regionParam || getUserRegion();
  
  return apiFetch<PaymentStatusResponse>(
    `/${region}/payments/status?reference=${encodeURIComponent(reference)}`,
    {
      method: "GET",
    }
  );
}

/**
 * Verify a payment with the payment gateway
 */
export async function verifyPayment(
  reference: string,
  regionParam?: "local" | "intl" | string,
  provider?: PaymentProvider
): Promise<VerifyPaymentResponse> {
  const region = regionParam || getUserRegion();
  
  const requestBody: VerifyPaymentRequest = { reference };
  if (provider) {
    requestBody.provider = provider;
  }
  
  return apiFetch<VerifyPaymentResponse, VerifyPaymentRequest>(
    `/${region}/payments/verify`,
    {
      method: "POST",
      body: requestBody,
    }
  );
}

/**
 * Get payment history for the authenticated user
 */
export async function getPaymentHistory(
  filters?: PaymentHistoryFilters,
  regionParam?: "local" | "intl" | string
): Promise<PaymentHistoryResponse> {
  const region = regionParam || getUserRegion();
  
  const queryParams = new URLSearchParams();
  if (filters?.status) queryParams.append("status", filters.status);
  if (filters?.provider) queryParams.append("provider", filters.provider);
  if (filters?.date_from) queryParams.append("date_from", filters.date_from);
  if (filters?.date_to) queryParams.append("date_to", filters.date_to);
  
  const queryString = queryParams.toString();
  const url = `/${region}/payments/history${queryString ? `?${queryString}` : ""}`;
  
  return apiFetch<PaymentHistoryResponse>(url, {
    method: "GET",
  });
}

/**
 * Poll payment status until it's no longer pending
 * Returns the final payment status
 */
export async function pollPaymentStatus(
  reference: string,
  options?: {
    maxAttempts?: number;
    interval?: number;
    region?: "local" | "intl" | string;
  }
): Promise<{ success: boolean; payment: Payment; message?: string }> {
  const maxAttempts = options?.maxAttempts ?? 30;
  const interval = options?.interval ?? 2000;
  const region = options?.region || getUserRegion();

  for (let i = 0; i < maxAttempts; i++) {
    try {
      const { payment } = await getPaymentStatus(reference, region);

      if (payment.status === "success") {
        return { success: true, payment };
      }

      if (payment.status === "failed") {
        return { success: false, payment };
      }

      // If still pending, wait before next check
      if (payment.status === "pending") {
        await new Promise((resolve) => setTimeout(resolve, interval));
        continue;
      }

      // For refunded or other statuses
      return { success: false, payment };
    } catch (error) {
      // On error, wait and retry
      if (i < maxAttempts - 1) {
        await new Promise((resolve) => setTimeout(resolve, interval));
        continue;
      }
      throw error;
    }
  }

  return {
    success: false,
    payment: {} as Payment,
    message: "Payment check timeout",
  };
}


