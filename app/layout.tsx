import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import logo from "/assets/logo/favicon/favicon.ico"
import { Toaster } from "@/components/ui/sonner";
import { ProgressiveLoadingBar } from "@/components/layout/progressive-loading-bar";
// Global styles
import "@/styles/globals.css";

const STRIP_EXTENSION_ATTRS_SCRIPT = `(function(){var A=["fdprocessedid","data-lt-tmp-id","data-gramm","data-gramm_editor","data-enable-grammarly","bis_skin_checked"];var M={};for(var i=0;i<A.length;i++)M[A[i]]=true;var S=A.map(function(a){return"["+a+"]"}).join(",");function clean(el){if(!el||el.nodeType!==1)return;for(var i=0;i<A.length;i++){var a=A[i];if(el.hasAttribute(a))el.removeAttribute(a)}}function sweep(root){if(!root)return;clean(root);if(root.querySelectorAll){var list=root.querySelectorAll(S);for(var i=0;i<list.length;i++)clean(list[i])}}if(typeof Element!=="undefined"&&Element.prototype&&Element.prototype.setAttribute){var origSet=Element.prototype.setAttribute;Element.prototype.setAttribute=function(name,val){if(typeof name==="string"&&M[name.toLowerCase()])return;return origSet.apply(this,arguments)}}sweep(document.documentElement);if(document.readyState==="loading"){document.addEventListener("DOMContentLoaded",function(){sweep(document.documentElement)},{once:true})}if(typeof MutationObserver!=="undefined"){var obs=new MutationObserver(function(ms){for(var i=0;i<ms.length;i++){if(ms[i].type==="attributes")clean(ms[i].target);else if(ms[i].addedNodes){for(var j=0;j<ms[i].addedNodes.length;j++)sweep(ms[i].addedNodes[j])}}});obs.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:A})}})();`;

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
    icon: [
      { url: "/favicon-96x96.png", sizes: "96x96", type: "image/png" },
      { url: "/web-app-manifest-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/web-app-manifest-512x512.png", sizes: "512x512", type: "image/png" },
      { url: logo.src },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
    shortcut: [logo.src],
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
      suppressHydrationWarning
      className={`${plusJakartaSans.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <head>
        <script
          id="strip-extension-hydration-attrs"
          dangerouslySetInnerHTML={{ __html: STRIP_EXTENSION_ATTRS_SCRIPT }}
        />
      </head>
      <body
        suppressHydrationWarning
        className="min-h-full flex flex-col font-sans bg-background text-foreground"
      >
        <ProgressiveLoadingBar />
        {children}
        <Toaster position="bottom-right" richColors={false} closeButton={false} />
      </body>
    </html>
  );
}
