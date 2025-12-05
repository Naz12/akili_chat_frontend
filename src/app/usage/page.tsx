"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  getQuotaStatus,
  getUsageStats,
  getDailyUsage,
  getUsageAnalytics,
  type QuotaStatus,
  type UsageStats,
  type DailyUsage,
  type UsageAnalytics,
} from "@/lib/billing";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getStoredUser } from "@/lib/auth";
import { Badge } from "@/components/ui/badge";

export default function UsagePage() {
  const router = useRouter();
  const [quotaStatus, setQuotaStatus] = React.useState<QuotaStatus | null>(null);
  const [usageStats, setUsageStats] = React.useState<UsageStats | null>(null);
  const [dailyUsage, setDailyUsage] = React.useState<DailyUsage[]>([]);
  const [analytics, setAnalytics] = React.useState<UsageAnalytics | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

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
      const [quota, stats, daily, analyticsData] = await Promise.allSettled([
        getQuotaStatus().catch(() => null),
        getUsageStats().catch(() => null),
        getDailyUsage().catch(() => []),
        getUsageAnalytics().catch(() => null),
      ]);

      if (quota.status === "fulfilled") setQuotaStatus(quota.value);
      if (stats.status === "fulfilled") setUsageStats(stats.value);
      if (daily.status === "fulfilled") setDailyUsage(daily.value);
      if (analyticsData.status === "fulfilled") setAnalytics(analyticsData.value);
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Failed to load usage data";
      setError(message);
    } finally {
      setLoading(false);
    }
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
            </CardHeader>
            <CardContent>
              <Skeleton className="h-32 w-full" />
            </CardContent>
          </Card>
        </div>
      </main>
    );
  }

  return (
    <main className="container mx-auto flex-1 p-3 sm:p-4 md:p-6">
      <div className="mx-auto max-w-4xl space-y-4 sm:space-y-6">
        <div className="mb-4 sm:mb-6">
          <h1 className="text-xl sm:text-2xl md:text-3xl font-bold">Usage & Analytics</h1>
          <p className="text-muted-foreground mt-1 text-xs sm:text-sm md:text-base">Track your token usage and message limits.</p>
        </div>

        {error && (
          <div className="p-4 rounded-lg bg-destructive/10 border border-destructive/20 text-sm text-destructive">
            {error}
          </div>
        )}

        {/* Quota Status */}
        {quotaStatus && (
          <Card>
            <CardHeader>
              <CardTitle>Quota Status</CardTitle>
              <CardDescription>{quotaStatus.status_message || "Your current usage and limits"}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-muted-foreground">Tokens</span>
                  <span className="font-medium">
                    {(quotaStatus.tokens_used || 0).toLocaleString()} / {(quotaStatus.max_tokens || 0).toLocaleString()}
                  </span>
                </div>
                <div className="w-full bg-muted rounded-full h-3">
                  <div
                    className={`h-3 rounded-full transition-all ${
                      quotaStatus.is_quota_exceeded
                        ? "bg-destructive"
                        : (quotaStatus.percentage_used || 0) > 80
                        ? "bg-yellow-500"
                        : "bg-primary"
                    }`}
                    style={{
                      width: `${Math.min(quotaStatus.percentage_used || 0, 100)}%`,
                    }}
                  />
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  {(quotaStatus.tokens_remaining || 0).toLocaleString()} tokens remaining ({(quotaStatus.percentage_used || 0)}% used)
                </div>
              </div>

              <div>
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-muted-foreground">Daily Messages</span>
                  <span className="font-medium">
                    {quotaStatus.daily_messages_used || 0} / {quotaStatus.daily_message_limit || 0}
                  </span>
                </div>
                <div className="w-full bg-muted rounded-full h-3">
                  <div
                    className="bg-primary h-3 rounded-full transition-all"
                    style={{
                      width: `${Math.min((quotaStatus.daily_message_limit || 0) > 0 ? ((quotaStatus.daily_messages_used || 0) / (quotaStatus.daily_message_limit || 1)) * 100 : 0, 100)}%`,
                    }}
                  />
                </div>
              </div>

              {quotaStatus.days_remaining > 0 && (
                <div className="text-sm text-muted-foreground">
                  {quotaStatus.days_remaining} days remaining in current billing period
                </div>
              )}

              {quotaStatus.is_quota_exceeded && (
                <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-sm text-destructive">
                  Quota exceeded. Please upgrade your plan to continue.
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Usage Stats */}
        {usageStats && (
          <Card>
            <CardHeader>
              <CardTitle>Usage Statistics</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 text-xs sm:text-sm">
                <div>
                  <div className="text-muted-foreground mb-1">Total Tokens Used</div>
                  <div className="font-medium text-base sm:text-lg">{usageStats.total_tokens_used.toLocaleString()}</div>
                </div>
                <div>
                  <div className="text-muted-foreground mb-1">Token Quota</div>
                  <div className="font-medium text-base sm:text-lg">{usageStats.total_token_quota.toLocaleString()}</div>
                </div>
                <div>
                  <div className="text-muted-foreground mb-1">Daily Messages Used</div>
                  <div className="font-medium text-base sm:text-lg">{usageStats.daily_messages_used}</div>
                </div>
                <div>
                  <div className="text-muted-foreground mb-1">Daily Message Limit</div>
                  <div className="font-medium text-base sm:text-lg">{usageStats.daily_message_limit}</div>
                </div>
              </div>
              {usageStats.ads_enabled && (
                <div className="mt-4 pt-4 border-t">
                  <Badge variant="secondary">Ads Enabled</Badge>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Analytics */}
        {analytics && (
          <Card>
            <CardHeader>
              <CardTitle>Analytics</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 text-xs sm:text-sm">
                <div>
                  <div className="text-muted-foreground mb-1">Total Messages</div>
                  <div className="font-medium text-base sm:text-lg">{analytics.total_messages || 0}</div>
                </div>
                <div>
                  <div className="text-muted-foreground mb-1">Avg Tokens per Message</div>
                  <div className="font-medium text-base sm:text-lg">{analytics.average_tokens_per_message ? analytics.average_tokens_per_message.toFixed(2) : "0.00"}</div>
                </div>
                <div>
                  <div className="text-muted-foreground mb-1">Peak Usage Day</div>
                  <div className="font-medium text-base sm:text-lg">{analytics.peak_usage_day ? new Date(analytics.peak_usage_day).toLocaleDateString() : "N/A"}</div>
                </div>
                <div>
                  <div className="text-muted-foreground mb-1">Trend</div>
                  <div className="font-medium text-base sm:text-lg capitalize">{analytics.trend || "stable"}</div>
                </div>
                <div className="sm:col-span-2">
                  <div className="text-muted-foreground mb-1">Projected Monthly Usage</div>
                  <div className="font-medium text-base sm:text-lg">{analytics.projected_monthly_usage ? analytics.projected_monthly_usage.toLocaleString() : "0"} tokens</div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Daily Usage Chart */}
        {dailyUsage.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Daily Usage (Last 30 Days)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {dailyUsage.slice(0, 10).map((day) => (
                  <div key={day.date} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-2 rounded-lg border border-border/50">
                    <div className="text-xs sm:text-sm font-medium">{new Date(day.date).toLocaleDateString()}</div>
                    <div className="text-xs sm:text-sm text-muted-foreground">
                      <span className="block sm:inline">{day.tokens.toLocaleString()} tokens</span>
                      <span className="hidden sm:inline"> • </span>
                      <span className="block sm:inline">{day.messages} messages</span>
                    </div>
                  </div>
                ))}
                {dailyUsage.length > 10 && (
                  <div className="text-xs text-muted-foreground text-center pt-2">
                    Showing 10 of {dailyUsage.length} days
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        <div className="flex flex-col sm:flex-row gap-2">
          <Button onClick={() => router.push("/pricing")} variant="outline" className="flex-1 sm:flex-initial text-xs sm:text-sm">
            Upgrade Plan
          </Button>
          <Button onClick={() => router.push("/billing")} variant="outline" className="flex-1 sm:flex-initial text-xs sm:text-sm">
            View Billing
          </Button>
        </div>
      </div>
    </main>
  );
}

