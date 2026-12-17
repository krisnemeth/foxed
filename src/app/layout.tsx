import type { Metadata, Viewport } from "next";
import { Toaster } from "@/components/ui/sonner";
import { BRAND } from "@/lib/brand";
import { pairCss } from "@/lib/pairs";
import { themeCss, themeScript } from "@/lib/themes";
import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: `${BRAND}: read in Hungarian, keep the words`, template: `%s · ${BRAND}` },
  description: "An e-reader for learning Hungarian. Upload an EPUB, MOBI or PDF, hold any word for its English meaning, and save the ones you want to keep.",
  applicationName: BRAND,
  appleWebApp: { capable: true, title: BRAND, statusBarStyle: "default" },
  // iOS still reads the prefixed name when deciding to open without browser chrome.
  other: { "apple-mobile-web-app-capable": "yes" },
  formatDetection: { telephone: false, date: false, address: false, email: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: `${themeCss}\n${pairCss}` }} />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        {children}
        <div aria-hidden className="status-bar" suppressHydrationWarning />
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
