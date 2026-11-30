import type { Metadata, Viewport } from "next";
import { DM_Sans, Outfit, Space_Grotesk } from "next/font/google";
import { AudioProvider } from "@/components/audio";
import { themeScript } from "@/components/theme";
import { ToastProvider } from "@/components/toast";
import { siteUrl } from "@/lib/site";
import "./globals.css";
import "./brand.css";

const dm = DM_Sans({ subsets: ["latin", "latin-ext"], variable: "--font-dm", display: "swap" });
const outfit = Outfit({ subsets: ["latin", "latin-ext"], variable: "--font-logo", weight: ["600", "700"], display: "swap" });
const grotesk = Space_Grotesk({ subsets: ["latin", "latin-ext"], variable: "--font-grotesk", weight: ["500", "700"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "ContentVoice — Every voice deserves to be heard", template: "%s · ContentVoice" },
  description:
    "Turn text into powerful speech. Natural-sounding Nigerian, Yorùbá, Hausa and global voices — paste a script, preview voices, and download studio-quality audio in seconds.",
  openGraph: { title: "ContentVoice", description: "Every voice deserves to be heard.", type: "website" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#1a1022" },
    { media: "(prefers-color-scheme: light)", color: "#f5f0e8" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" className={`${dm.variable} ${grotesk.variable} ${outfit.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <ToastProvider>
          <AudioProvider>{children}</AudioProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
