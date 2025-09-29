"use client";

import Link from "next/link";
import Image from "next/image";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { signup } from "@/lib/auth";
import { useAuth } from "@/components/auth-provider";
import { Eye, EyeOff, Mail, Lock, User, MapPin, ArrowRight } from "lucide-react";

export default function SignupPage() {
  const router = useRouter();
  const { login: updateAuthState } = useAuth();
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [region, setRegion] = React.useState("local");
  const [showPassword, setShowPassword] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const response = await signup({ name, email, password, region });
      if (response.user) {
        updateAuthState(response.user);
      }
      router.push("/chat");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to sign up";
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-hero dark:bg-gradient-to-br dark:from-secondary-900 dark:to-secondary-800 flex items-center justify-center">
      <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 relative safe-area-inset-all">
        <Link href="/" className="absolute left-4 top-4 flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 transition-colors">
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
        
        <Card className="w-full max-w-2xl card-polished glass elevation-2xl animate-fade-in">
          <CardHeader className="space-y-2 text-center">
            <CardTitle className="text-display-sm bg-gradient-to-r from-primary-600 to-accent-600 bg-clip-text text-transparent">
              Create your account
            </CardTitle>
            <CardDescription className="text-body-md text-muted-foreground">
              Join Akili and start your AI journey
            </CardDescription>
          </CardHeader>
          
          <CardContent>
            <form className="space-y-6" onSubmit={onSubmit}>
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-label-lg text-foreground">
                    Full name
                  </label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 h-4 w-4" />
                    <Input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your full name"
                      required
                      disabled={isSubmitting}
                      className="pl-10 touch-target input-polished mobile-focus"
                    />
                  </div>
                </div>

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
                
                <div className="space-y-2">
                  <label className="text-label-lg text-foreground">
                    Password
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
                    Region
                  </label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 h-4 w-4" />
                    <Input
                      type="text"
                      value={region}
                      onChange={(e) => setRegion(e.target.value)}
                      placeholder="local"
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

              <Button 
                className="w-full touch-target bg-gradient-primary text-white text-button-md elevation-sm interactive-button radius-lg mobile-focus" 
                type="submit" 
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Creating account...
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    Create account
                    <ArrowRight className="h-4 w-4" />
                  </div>
                )}
              </Button>
            </form>

            <div className="mt-6 text-center">
              <p className="text-body-sm text-muted-foreground">
                Already have an account?{" "}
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


