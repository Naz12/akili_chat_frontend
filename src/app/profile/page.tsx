"use client";

import * as React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { logout, changePassword } from "@/lib/auth";
import { UserAvatar } from "@/components/user-avatar";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getCurrentSubscription, getQuotaStatus, type Subscription, type QuotaStatus } from "@/lib/billing";
import { Skeleton } from "@/components/ui/skeleton";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAuth } from "@/components/auth-provider";
import { Input } from "@/components/ui/input";
import { Eye, EyeOff, Lock } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { LanguageSelector } from "@/components/language-selector";
import { cn } from "@/lib/utils";

export default function ProfilePage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const { t } = useI18n();
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [subscription, setSubscription] = React.useState<Subscription | null>(null);
  const [quotaStatus, setQuotaStatus] = React.useState<QuotaStatus | null>(null);
  const [subLoading, setSubLoading] = React.useState(true);
  const [subError, setSubError] = React.useState<string | null>(null);
  
  // Change password state
  const [showChangePassword, setShowChangePassword] = React.useState(false);
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showCurrentPassword, setShowCurrentPassword] = React.useState(false);
  const [showNewPassword, setShowNewPassword] = React.useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false);
  const [passwordError, setPasswordError] = React.useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = React.useState<string | null>(null);
  const [isChangingPassword, setIsChangingPassword] = React.useState(false);

  React.useEffect(() => {
    if (!user) return;
    let mounted = true;
    (async () => {
      try {
        const [sub, quota] = await Promise.allSettled([
          getCurrentSubscription().catch(() => null),
          getQuotaStatus().catch(() => null),
        ]);
        if (mounted) {
          if (sub.status === "fulfilled") setSubscription(sub.value);
          if (quota.status === "fulfilled") setQuotaStatus(quota.value);
        }
      } catch (e: unknown) {
        const message = e instanceof Error ? e.message : "";
        if (mounted) setSubError(message);
      } finally {
        if (mounted) setSubLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [user]);

  const handleLogout = async () => {
    setIsSubmitting(true);
    try {
      await logout();
      router.push("/auth/login");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);
    
    if (newPassword !== confirmPassword) {
      setPasswordError(t.profile.passwordMismatch);
      return;
    }
    
    if (newPassword.length < 8) {
      setPasswordError(t.profile.passwordTooShort);
      return;
    }
    
    setIsChangingPassword(true);
    try {
      await changePassword({
        current_password: currentPassword,
        password: newPassword,
        password_confirmation: confirmPassword,
      });
      setPasswordSuccess(t.profile.passwordChanged);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setShowChangePassword(false);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : t.profile.passwordError;
      setPasswordError(message);
    } finally {
      setIsChangingPassword(false);
    }
  };

  // Show loading state during hydration to prevent mismatch
  if (isLoading) {
    return (
      <main className="h-full overflow-y-auto">
        <div className="container mx-auto p-4 sm:p-6 max-w-6xl">
          <Card className="radius-xl border-border/50 shadow-lg">
            <CardHeader>
              <CardTitle>{t.profile.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <Skeleton className="h-4 w-32" />
            </CardContent>
          </Card>
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="h-full overflow-y-auto">
        <div className="container mx-auto p-4 sm:p-6 max-w-6xl">
          <Card className="radius-xl border-border/50 shadow-lg">
            <CardHeader>
              <CardTitle>{t.profile.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">You are not logged in.</p>
              <Button className="mt-4" onClick={() => router.push("/auth/login")}>Log in</Button>
            </CardContent>
          </Card>
        </div>
      </main>
    );
  }

  return (
    <main className="h-full overflow-y-auto">
      <div className="container mx-auto p-4 sm:p-6 lg:p-8 max-w-6xl">
        <div className="space-y-4 sm:space-y-6 pb-8">
          {/* Header Section */}
          <div className="flex items-center justify-between mb-2">
            <h1 className="text-2xl sm:text-3xl font-bold">{t.profile.yourProfile}</h1>
          </div>

          {/* User Profile Card */}
          <Card className={cn(
            "radius-xl border-border/50",
            "shadow-lg",
            "bg-card/95 backdrop-blur-sm"
          )}>
            <CardHeader className="pb-4">
              <CardTitle className="text-xl font-semibold">{t.profile.account}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* User Info Section */}
              <div className={cn(
                "flex items-center gap-4 p-5",
                "radius-lg bg-gradient-to-br from-muted/40 to-muted/20",
                "border border-border/30",
                "shadow-sm"
              )}>
                <UserAvatar name={user.name} size={64} />
                <div className="flex-1 min-w-0">
                  <div className="text-xl font-bold truncate mb-1">{user.name}</div>
                  <div className="text-sm text-muted-foreground truncate">{user.email}</div>
                </div>
              </div>

              {/* Account Information Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <Info label={t.profile.region} value={user.region ?? "—"} />
                <Info label={t.profile.role} value={user.role ?? "user"} />
                <Info label={t.profile.verified} value={user.email_verified_at ? t.profile.yes : t.profile.no} />
                <Info label={t.profile.created} value={user.created_at ? new Date(user.created_at).toLocaleDateString() : "—"} />
                {subLoading ? (
                  <>
                    <div className="rounded-lg border border-border/50 p-4 bg-muted/20">
                      <div className="text-xs uppercase text-muted-foreground mb-2">{t.profile.currentPlan}</div>
                      <Skeleton className="h-4 w-28" />
                    </div>
                    <div className="rounded-lg border border-border/50 p-4 bg-muted/20">
                      <div className="text-xs uppercase text-muted-foreground mb-2">{t.profile.planStatus}</div>
                      <Skeleton className="h-4 w-20" />
                    </div>
                  </>
                ) : (
                  <>
                    <Info 
                      label={t.profile.currentPlan} 
                      value={subscription ? subscription.plan?.name : t.profile.none} 
                    />
                    <Info 
                      label={t.profile.planStatus} 
                      value={
                        subscription 
                          ? (subscription.is_active ? t.profile.active : subscription.is_expired ? t.profile.expired : t.profile.inactive)
                          : "—"
                      } 
                    />
                  </>
                )}
              </div>
              
              {subError && (
                <div className="p-4 rounded-lg bg-destructive/10 border border-destructive/20 text-sm text-destructive">
                  {subError}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Preferences Section */}
          <Card className={cn(
            "radius-xl border-border/50",
            "shadow-lg",
            "bg-card/95 backdrop-blur-sm"
          )}>
            <CardHeader className="pb-4">
              <CardTitle className="text-xl font-semibold">{t.profile.preferences}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Language Selector */}
              <div className={cn(
                "p-5 rounded-xl border-2 border-border/60 dark:border-border/40",
                "bg-gradient-to-br from-muted/40 to-muted/20",
                "transition-all duration-200",
                "hover:border-primary/30 hover:shadow-md",
                "ring-1 ring-border/20"
              )}>
                <div className="mb-4">
                  <div className="text-base font-semibold mb-1.5 text-foreground">{t.profile.language}</div>
                  <div className="text-sm text-muted-foreground">{t.profile.selectLanguage}</div>
                </div>
                <LanguageSelector />
              </div>

              {/* Theme Toggle */}
              <div className={cn(
                "flex items-center justify-between p-5 rounded-lg border border-border/50",
                "bg-muted/20",
                "transition-all duration-200",
                "hover:bg-muted/30 hover:shadow-sm"
              )}>
                <div>
                  <div className="text-sm font-semibold mb-1">{t.profile.theme}</div>
                  <div className="text-xs text-muted-foreground">{t.profile.themeDescription}</div>
                </div>
                <ThemeToggle />
              </div>
              
              {/* Password Change */}
              <div className={cn(
                "flex items-center justify-between p-5 rounded-lg border border-border/50",
                "bg-muted/20",
                "transition-all duration-200",
                "hover:bg-muted/30 hover:shadow-sm"
              )}>
                <div>
                  <div className="text-sm font-semibold mb-1">{t.profile.password}</div>
                  <div className="text-xs text-muted-foreground">{t.profile.passwordDescription}</div>
                </div>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => setShowChangePassword(!showChangePassword)}
                  className="radius-lg"
                >
                  {showChangePassword ? t.common.cancel : t.profile.changePassword}
                </Button>
              </div>
            </CardContent>
          </Card>
            
          {/* Change Password Section */}
          {showChangePassword && (
            <Card className={cn(
              "radius-xl border-border/50",
              "shadow-lg",
              "bg-card/95 backdrop-blur-sm"
            )}>
              <CardHeader className="pb-4">
                <CardTitle className="text-xl font-semibold">{t.profile.changePassword}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <form onSubmit={handleChangePassword} className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">{t.profile.currentPassword}</label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4 z-10" />
                      <Input
                        type={showCurrentPassword ? "text" : "password"}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder={t.profile.currentPassword}
                        required
                        disabled={isChangingPassword}
                        className={cn(
                          "pl-10 pr-10",
                          "radius-lg",
                          "border-border/60 dark:border-border/40",
                          "focus:border-primary/60 focus:ring-2 focus:ring-primary/20"
                        )}
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                        className="absolute right-3 top-1/2 transform -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                        disabled={isChangingPassword}
                      >
                        {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <label className="text-sm font-medium">{t.profile.newPassword}</label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4 z-10" />
                      <Input
                        type={showNewPassword ? "text" : "password"}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder={t.profile.newPassword}
                        required
                        disabled={isChangingPassword}
                        className={cn(
                          "pl-10 pr-10",
                          "radius-lg",
                          "border-border/60 dark:border-border/40",
                          "focus:border-primary/60 focus:ring-2 focus:ring-primary/20"
                        )}
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        className="absolute right-3 top-1/2 transform -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                        disabled={isChangingPassword}
                      >
                        {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <label className="text-sm font-medium">{t.profile.confirmPassword}</label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4 z-10" />
                      <Input
                        type={showConfirmPassword ? "text" : "password"}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder={t.profile.confirmPassword}
                        required
                        disabled={isChangingPassword}
                        className={cn(
                          "pl-10 pr-10",
                          "radius-lg",
                          "border-border/60 dark:border-border/40",
                          "focus:border-primary/60 focus:ring-2 focus:ring-primary/20"
                        )}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute right-3 top-1/2 transform -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                        disabled={isChangingPassword}
                      >
                        {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  
                  {passwordError && (
                    <div className={cn(
                      "p-3 rounded-lg",
                      "bg-destructive/10 border border-destructive/20",
                      "text-sm text-destructive"
                    )}>
                      {passwordError}
                    </div>
                  )}
                  
                  {passwordSuccess && (
                    <div className={cn(
                      "p-3 rounded-lg",
                      "bg-green-50 dark:bg-green-900/20",
                      "border border-green-200 dark:border-green-800",
                      "text-sm text-green-600 dark:text-green-400"
                    )}>
                      {passwordSuccess}
                    </div>
                  )}
                  
                  <div className="flex gap-2 pt-2">
                    <Button 
                      type="submit" 
                      disabled={isChangingPassword}
                      className="radius-lg"
                    >
                      {isChangingPassword ? t.common.loading : t.profile.changePassword}
                    </Button>
                    <Button 
                      type="button" 
                      variant="outline" 
                      onClick={() => {
                        setShowChangePassword(false);
                        setCurrentPassword("");
                        setNewPassword("");
                        setConfirmPassword("");
                        setPasswordError(null);
                        setPasswordSuccess(null);
                      }}
                      disabled={isChangingPassword}
                      className="radius-lg"
                    >
                      {t.common.cancel}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}
          
          {/* Actions Section */}
          <Card className={cn(
            "radius-xl border-border/50",
            "shadow-lg",
            "bg-card/95 backdrop-blur-sm"
          )}>
            <CardHeader className="pb-4">
              <CardTitle className="text-xl font-semibold">{t.profile.settings}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-3">
                <Button variant="secondary" asChild className="radius-lg flex-1 sm:flex-initial">
                  <Link href="/pricing">{t.profile.upgradePlan}</Link>
                </Button>
                <Button variant="secondary" asChild className="radius-lg flex-1 sm:flex-initial">
                  <Link href="/billing">{t.profile.billing}</Link>
                </Button>
                <Button 
                  onClick={handleLogout} 
                  disabled={isSubmitting}
                  variant="outline"
                  className="radius-lg flex-1 sm:flex-initial"
                >
                  {isSubmitting ? t.profile.loggingOut : t.profile.logout}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}

function Info({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className={cn(
      "rounded-lg border border-border/50 p-4 sm:p-5",
      "bg-muted/20",
      "transition-all duration-200",
      "hover:bg-muted/30 hover:shadow-sm",
      "min-h-[80px] flex flex-col justify-center"
    )}>
      <div className="text-xs uppercase text-muted-foreground mb-2 font-semibold tracking-wide">{label}</div>
      <div className="text-sm sm:text-base font-medium break-words">{value}</div>
    </div>
  );
}


