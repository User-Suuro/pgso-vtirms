import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import logo from "/assets/logo/favicon/favicon.ico"
import { Toaster } from "@/components/ui/sonner";
import { ProgressiveLoadingBar } from "@/components/layout/progressive-loading-bar";
// Global styles
import "@/styles/globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "PGSO-VTIRMS | Provincial General Services Office",
  description:
    "Vehicle Trip Ticket, Insurance and Registration Monitoring System - Provincial Government of Camarines Norte",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "PGSO Driver",
    statusBarStyle: "default",
  },
  icons: {
    icon: logo.src
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${plusJakartaSans.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans bg-background text-foreground">
        <ProgressiveLoadingBar />
        {children}
        <Toaster position="bottom-right" richColors={false} closeButton={false} />
      </body>
    </html>
  );
}
