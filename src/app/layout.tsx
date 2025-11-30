import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { AuthProvider } from "@/components/auth-provider";
import { NavigationProvider } from "@/hooks/use-navigation";
import { ConditionalLayout } from "@/components/conditional-layout";
import { I18nProvider } from "@/lib/i18n/context";
import { GlobalErrorHandler } from "@/components/global-error-handler";
import { QueryProvider } from "@/components/providers/query-provider";
import { VisitorTracker } from "@/components/visitor-tracker";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Akili",
  description: "Akili – a clean, modern ChatGPT-style UI",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Akili",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#2563eb" },
    { media: "(prefers-color-scheme: dark)", color: "#3b82f6" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased mobile-full-height safe-area-inset-all`}>
        <GlobalErrorHandler />
        <VisitorTracker />
        <QueryProvider>
          <I18nProvider>
            <ThemeProvider>
              <AuthProvider>
                <NavigationProvider>
                  <ConditionalLayout>
                    {children}
                  </ConditionalLayout>
                </NavigationProvider>
              </AuthProvider>
            </ThemeProvider>
          </I18nProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
