import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import logo from "/assets/logo/favicon/favicon.ico"
import { Toaster } from "@/components/ui/sonner";
import { ProgressiveLoadingBar } from "@/components/layout/progressive-loading-bar";
// Global styles
import "@/styles/globals.css";

const STRIP_EXTENSION_ATTRS_SCRIPT = `(function(){var A=["fdprocessedid","data-lt-tmp-id","data-gramm","data-gramm_editor","data-enable-grammarly","bis_skin_checked"];var S=A.map(function(a){return"["+a+"]"}).join(",");var seen=typeof WeakMap!=="undefined"?new WeakMap():null;function clean(el){if(!el||el.nodeType!==1)return;for(var i=0;i<A.length;i++){var a=A[i];if(el.hasAttribute(a)){if(seen){var c=(seen.get(el)||0)+1;if(c>5)continue;seen.set(el,c)}el.removeAttribute(a)}}}function sweep(root){if(!root)return;clean(root);if(root.querySelectorAll){var list=root.querySelectorAll(S);for(var i=0;i<list.length;i++)clean(list[i])}}sweep(document.documentElement);if(typeof MutationObserver!=="undefined"){var obs=new MutationObserver(function(ms){for(var i=0;i<ms.length;i++){if(ms[i].type==="attributes")clean(ms[i].target)}});obs.observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:A});var stop=function(){setTimeout(function(){obs.disconnect()},10000)};if(document.readyState==="complete")stop();else window.addEventListener("load",stop,{once:true})}})();`;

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
