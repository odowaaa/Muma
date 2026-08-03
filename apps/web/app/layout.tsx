import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Muma — AI Social Media Automation",
  description: "An autonomous AI employee that researches, creates, schedules, publishes, and analyzes content.",
};

// Every route needs a live Clerk session and/or DB access — nothing here
// is safe to statically prerender (and ClerkProvider's context isn't
// available during Next's static-export pass for framework fallback
// pages like /404, /500, /_not-found without this).
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider>
      <html lang="en" suppressHydrationWarning>
        <body>
          <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
            {children}
          </ThemeProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
