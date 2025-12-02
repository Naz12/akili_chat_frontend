"use client";

import Link from "next/link";
import Image from "next/image";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { forgotPassword, resetPassword } from "@/lib/auth";
import { Mail, Lock, ArrowRight, ArrowLeft, KeyRound, Eye, EyeOff } from "lucide-react";

type Step = "email" | "reset";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = React.useState<Step>("email");
  const [email, setEmail] = React.useState("");
  const [code, setCode] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [passwordConfirmation, setPasswordConfirmation] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [showPasswordConfirmation, setShowPasswordConfirmation] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);
  const [isPasswordResetSuccess, setIsPasswordResetSuccess] = React.useState(false);

  // Clear success message when transitioning to reset step
  React.useEffect(() => {
    if (step === "reset" && !isPasswordResetSuccess) {
      setSuccess(null);
    }
  }, [step, isPasswordResetSuccess]);

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setIsPasswordResetSuccess(false);
    setIsSubmitting(true);
    try {
      const response = await forgotPassword({ email });
      if (response.success) {
        // Show success message briefly, then transition to reset step
        setSuccess(response.message);
        setTimeout(() => {
          setStep("reset");
          setSuccess(null); // Clear success when moving to reset step
        }, 2000);
      } else {
        setError(response.message || "Failed to send reset code");
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to send reset code";
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    // Validation
    if (code.length !== 6 || !/^\d+$/.test(code)) {
      setError("Reset code must be exactly 6 digits");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }

    if (password !== passwordConfirmation) {
      setError("Passwords do not match");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await resetPassword({
        email,
        code,
        password,
        password_confirmation: passwordConfirmation,
      });
      if (response.success) {
        setIsPasswordResetSuccess(true);
        setSuccess(response.message);
        // Redirect to login after 2 seconds
        setTimeout(() => {
          router.push("/auth/login");
        }, 2000);
      } else {
        setError(response.message || "Failed to reset password");
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to reset password";
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBackToEmail = () => {
    setStep("email");
    setCode("");
    setPassword("");
    setPasswordConfirmation("");
    setError(null);
    setSuccess(null);
    setIsPasswordResetSuccess(false);
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    // Only navigate if clicking the backdrop, not the card
    if (e.target === e.currentTarget) {
      router.push("/auth/login");
    }
  };

  // Validate form for reset password step
  const isResetFormValid = React.useMemo(() => {
    if (step !== "reset") return false;
    return (
      code.length === 6 &&
      /^\d+$/.test(code) &&
      password.length >= 6 &&
      passwordConfirmation.length >= 6 &&
      password === passwordConfirmation
    );
  }, [step, code, password, passwordConfirmation]);

  return (
    <div 
      className="min-h-screen bg-gradient-hero dark:bg-gradient-to-br dark:from-secondary-900 dark:to-secondary-800 flex items-center justify-center fixed inset-0 z-50"
      onClick={handleBackdropClick}
    >
      <div 
        className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 relative safe-area-inset-all"
        onClick={(e) => e.stopPropagation()}
      >
        <Link href="/" className="absolute left-4 top-4 flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 transition-colors z-10">
          <Image
            src="/logo 1.jpg"
            alt="Akili"
            width={32}
            height={32}
            className="block dark:hidden rounded"
            priority
          />
          <Image
            src="/logo 2.jpg"
            alt="Akili"
            width={32}
            height={32}
            className="hidden dark:block rounded"
            priority
          />
          Akili
        </Link>
        
        <Card className="w-full max-w-2xl card-polished glass elevation-2xl animate-fade-in relative z-10">
          <CardHeader className="space-y-2 text-center">
            <CardTitle className="text-display-sm bg-gradient-to-r from-primary-600 to-accent-600 bg-clip-text text-transparent">
              {step === "email" ? "Reset your password" : "Enter reset code"}
            </CardTitle>
            <CardDescription className="text-body-md text-muted-foreground">
              {step === "email"
                ? "Enter your email address and we'll send you a reset code"
                : "Enter the 6-digit code sent to your email and your new password"}
            </CardDescription>
          </CardHeader>
          
          <CardContent>
            {step === "email" ? (
              <form className="space-y-6" onSubmit={handleRequestCode}>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-label-lg text-foreground">
                      Email address
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 h-4 w-4" />
                      <Input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        required
                        disabled={isSubmitting}
                        className="pl-10 touch-target input-polished mobile-focus"
                      />
                    </div>
                  </div>
                </div>

                {error && (
                  <div className="p-3 radius-lg bg-error-subtle border border-destructive/20 animate-slide-in">
                    <p className="text-body-sm text-error">{error}</p>
                  </div>
                )}

                {success && (
                  <div className="p-3 radius-lg bg-success-subtle border border-success/20 animate-slide-in">
                    <p className="text-body-sm text-success">{success}</p>
                  </div>
                )}

                <Button 
                  className="w-full touch-target bg-gradient-primary text-white text-button-md elevation-sm interactive-button radius-lg mobile-focus" 
                  type="submit" 
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Sending code...
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      Send reset code
                      <ArrowRight className="h-4 w-4" />
                    </div>
                  )}
                </Button>
              </form>
            ) : (
              <form className="space-y-6" onSubmit={handleResetPassword}>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-label-lg text-foreground">
                      Reset code
                    </label>
                    <div className="relative">
                      <KeyRound className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 h-4 w-4" />
                      <Input
                        type="text"
                        value={code}
                        onChange={(e) => {
                          const value = e.target.value.replace(/\D/g, "").slice(0, 6);
                          setCode(value);
                        }}
                        placeholder="123456"
                        required
                        disabled={isSubmitting}
                        maxLength={6}
                        className="pl-10 touch-target input-polished mobile-focus text-center text-2xl tracking-widest"
                      />
                    </div>
                    <p className="text-body-xs text-muted-foreground">
                      Enter the 6-digit code sent to {email}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <label className="text-label-lg text-foreground">
                      New password
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 h-4 w-4" />
                      <Input
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        required
                        disabled={isSubmitting}
                        minLength={6}
                        className="pl-10 pr-10 touch-target input-polished mobile-focus"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                        disabled={isSubmitting}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-label-lg text-foreground">
                      Confirm new password
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 h-4 w-4" />
                      <Input
                        type={showPasswordConfirmation ? "text" : "password"}
                        value={passwordConfirmation}
                        onChange={(e) => setPasswordConfirmation(e.target.value)}
                        placeholder="••••••••"
                        required
                        disabled={isSubmitting}
                        minLength={6}
                        className="pl-10 pr-10 touch-target input-polished mobile-focus"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasswordConfirmation(!showPasswordConfirmation)}
                        className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                        disabled={isSubmitting}
                      >
                        {showPasswordConfirmation ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                {error && (
                  <div className="p-3 radius-lg bg-error-subtle border border-destructive/20 animate-slide-in">
                    <p className="text-body-sm text-error">{error}</p>
                  </div>
                )}

                {success && isPasswordResetSuccess && (
                  <div className="p-3 radius-lg bg-success-subtle border border-success/20 animate-slide-in">
                    <p className="text-body-sm text-success">{success}</p>
                    <p className="text-body-xs text-muted-foreground mt-2">
                      Redirecting to login page...
                    </p>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleBackToEmail}
                    disabled={isSubmitting}
                    className="touch-target mobile-focus"
                  >
                    <ArrowLeft className="h-4 w-4 mr-2" />
                    Back
                  </Button>
                  <Button 
                    className="flex-1 touch-target bg-gradient-primary text-white text-button-md elevation-sm interactive-button radius-lg mobile-focus" 
                    type="submit" 
                    disabled={isSubmitting || isPasswordResetSuccess || !isResetFormValid}
                  >
                    {isSubmitting ? (
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Resetting password...
                      </div>
                    ) : isPasswordResetSuccess ? (
                      "Password reset successful!"
                    ) : (
                      <div className="flex items-center gap-2">
                        Reset password
                        <ArrowRight className="h-4 w-4" />
                      </div>
                    )}
                  </Button>
                </div>
              </form>
            )}

            <div className="mt-6 text-center">
              <p className="text-body-sm text-muted-foreground">
                Remember your password?{" "}
                <Link 
                  href="/auth/login" 
                  className="text-link text-primary hover:text-primary-700 transition-colors"
                >
                  Log in
                </Link>
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

